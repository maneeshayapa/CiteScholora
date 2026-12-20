import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'
import { createResearchServer } from '../server/research.mjs'
import { askLocalResearch } from '../server/localResearch.mjs'

const evidenceSource = await readFile(new URL('../src/services/researchEvidence.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(evidenceSource, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
})
const { formatResearchFindings, isAbstractSummaryRequest, rankResearchPassages, abstractSummaryQuestion } =
  await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)

const quote = 'The trial enrolled 48 participants.'
const passages = new Map([['p1', { paperId: 'trial', page: 3, text: quote }]])
const finding = { text: 'The trial used a sample of 48.', citations: [{ id: 'p1', quote }] }

test('a citation resolves to the supplied paper, page, and verbatim quote', () => {
  assert.deepEqual(formatResearchFindings({ findings: [finding] }, passages), {
    text: 'The trial used a sample of 48. [1]',
    sources: [{ paperId: 'trial', page: 3, quote }],
  })
})

test('invented passage IDs, changed quotes, and uncited findings are rejected', () => {
  for (const citations of [[], [{ id: 'p2', quote }], [{ id: 'p1', quote: quote.replace('48', '50') }]]) {
    assert.equal(formatResearchFindings({ findings: [{ ...finding, citations }] }, passages), null)
  }
  assert.deepEqual(formatResearchFindings({ findings: [] }, passages).sources, [])
})

test('local retrieval prioritizes a relevant passage and retains its PDF page', () => {
  const ranker = rankResearchPassages('How many participants enrolled?')
  ranker.add({ paperId: 'trial', page: 1, text: 'University copyright declaration.' })
  ranker.add({ paperId: 'trial', page: 3, text: quote })
  assert.equal(ranker.take()[0].page, 3)
})

test('a missing-abstract summary request requires generated evidence-based output', () => {
  assert.equal(isAbstractSummaryRequest(abstractSummaryQuestion), true)
  assert.equal(isAbstractSummaryRequest('Summarize the study.'), false)
})

test('a common multi-paper question uses one directly cited finding from each study', async () => {
  const statements = [
    {
      id: 'p1',
      group: 1,
      text: 'Our results showed that weekly retrieval practice improved student retention.',
    },
    {
      id: 'p2',
      group: 2,
      text: 'Our results showed that delayed feedback improved quiz scores across three sites.',
    },
  ]
  const answer = await askLocalResearch(
    { question: 'What are the main findings?', passages: statements },
    new AbortController().signal,
  )
  assert.deepEqual(
    answer.findings,
    statements.map(({ id, text }) => ({
      text,
      citations: [{ id, quote: text }],
    })),
  )
})

test('the local service sends scoped excerpts through the Responses API', async (t) => {
  let upstream
  const server = createResearchServer({
    apiKey: 'test-key',
    request: async (url, options) => {
      upstream = { url, ...JSON.parse(options.body) }
      return Response.json({
        status: 'completed',
        output: [
          {
            type: 'message',
            content: [{ type: 'output_text', text: JSON.stringify({ findings: [finding] }) }],
          },
        ],
      })
    },
  }).listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  const url = `http://127.0.0.1:${server.address().port}/ask`
  const payload = { question: 'How many enrolled?', passages: [{ id: 'p1', text: quote, paperId: 'trial' }] }
  const send = (origin, body) =>
    fetch(url, {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
  assert.equal((await send('https://example.org', payload)).status, 403)
  assert.equal((await send('http://localhost:1420', { ...payload, passages: [] })).status, 400)
  assert.equal(upstream, undefined)
  const response = await send('http://localhost:1420', payload)
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { findings: [finding] })
  assert.equal(upstream.url, 'https://api.openai.com/v1/responses')
  assert.equal(upstream.store, false)
  assert.equal(upstream.text.format.strict, true)
  assert.deepEqual(JSON.parse(upstream.input), {
    question: payload.question,
    passages: [{ id: 'p1', text: quote }],
  })
})

test('proposal wording estimate sends the estimate instruction to OpenAI', async (t) => {
  let upstream
  const server = createResearchServer({
    apiKey: 'test-key',
    request: async (_url, options) => {
      upstream = JSON.parse(options.body)
      return Response.json({
        status: 'completed',
        output: [{ type: 'message', content: [{ type: 'output_text', text: 'Rough estimate: 20/100.' }] }],
      })
    },
  }).listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  const response = await fetch(`http://127.0.0.1:${server.address().port}/proposal`, {
    method: 'POST',
    headers: { origin: 'http://localhost:5173', 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'estimate', text: 'A sample proposal paragraph.' }),
  })
  assert.equal(response.status, 200)
  assert.equal((await response.json()).draft, 'Rough estimate: 20/100.')
  assert.match(upstream.instructions, /Assess how formulaic or generic/)
  assert.doesNotMatch(upstream.instructions, /Draft the requested section/)
})
