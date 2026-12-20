import { createServer } from 'node:http'
import { pathToFileURL } from 'node:url'
import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import config from './openai-research.json' with { type: 'json' }
import {
  askLocalResearch,
  draftLocalProposal,
  hasLocalResearchModel,
  stopLocalModel,
  warmLocalModel,
} from './localResearch.mjs'

const host = '127.0.0.1'
const port = 4317
const origins = new Set(['http://tauri.localhost', 'https://tauri.localhost'])
for (const devHost of ['localhost', '127.0.0.1']) {
  for (const devPort of [1420, 5173, 4173]) origins.add(`http://${devHost}:${devPort}`)
}

function send(res, status, body) {
  if (res.destroyed) return
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(body))
}

async function readJson(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > 128 * 1024) {
      req.resume()
      return null
    }
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    return null
  }
}

function researchInput(payload) {
  const { question, passages } = payload ?? {}
  if (typeof question !== 'string' || !question.trim() || question.length > 2000) return null
  if (!Array.isArray(passages) || !passages.length || passages.length > 12) return null
  const ids = new Set()
  for (const passage of passages) {
    if (
      typeof passage?.id !== 'string' ||
      !/^p[1-9][0-9]?$/.test(passage.id) ||
      ids.has(passage.id) ||
      typeof passage.text !== 'string' ||
      !passage.text.trim() ||
      (passage.group !== undefined &&
        (!Number.isInteger(passage.group) || passage.group < 1 || passage.group > 12)) ||
      passage.text.length > 1800
    )
      return null
    ids.add(passage.id)
  }
  return {
    question,
    passages: passages.map(({ id, text, group }) => ({ id, text, ...(group && { group }) })),
  }
}

function proposalInput(payload) {
  const { topic, section, notes, titles, text, action = 'draft' } = payload ?? {}
  if (action === 'humanize') {
    if (typeof text !== 'string' || !text.trim() || text.length > 5000) return null
    return { action, text }
  }
  if (action === 'estimate') {
    if (typeof text !== 'string' || !text.trim() || text.length > 5000) return null
    return { action, text }
  }
  if (
    typeof topic !== 'string' ||
    !topic.trim() ||
    topic.length > 240 ||
    typeof section !== 'string' ||
    !section.trim() ||
    section.length > 80 ||
    typeof notes !== 'string' ||
    notes.length > 1600 ||
    !Array.isArray(titles) ||
    titles.length > 6 ||
    titles.some((title) => typeof title !== 'string' || title.length > 240)
  )
    return null
  return { action, topic, section, notes, titles }
}

function researchHandler(settings, request = fetch) {
  return async (req, res) => {
    const { apiKey, model = config.model } = settings()
    const provider = apiKey ? 'openai' : hasLocalResearchModel() ? 'local-ai' : null
    const origin = req.headers.origin
    res.setHeader('Vary', 'Origin')
    const sameOriginStatus = !origin && req.method === 'GET' && req.url === '/status'
    if (!sameOriginStatus && !origins.has(origin)) return send(res, 403, { error: 'Origin is not allowed.' })
    if (origin) res.setHeader('Access-Control-Allow-Origin', origin)
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Methods': 'GET, POST',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Private-Network': 'true',
      })
      return res.end()
    }
    if (req.method === 'GET' && req.url === '/status')
      return send(res, 200, { configured: Boolean(provider), provider })
    if (req.method === 'POST' && req.url === '/warm') {
      if (provider === 'local-ai') warmLocalModel()
      return send(res, 200, { ready: Boolean(provider) })
    }
    if (req.method !== 'POST' || !['/ask', '/proposal'].includes(req.url))
      return send(res, 404, { error: 'Route not found.' })
    if (!provider) return send(res, 503, { error: 'Set OPENAI_API_KEY or install the local AI model.' })
    if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') {
      return send(res, 415, { error: 'Expected a JSON request.' })
    }

    const stop = new AbortController()
    res.once('close', () => stop.abort())
    try {
      const proposal = req.url === '/proposal'
      const body = await readJson(req)
      const input = proposal ? proposalInput(body) : researchInput(body)
      if (!input)
        return send(res, 400, {
          error: proposal ? 'Invalid proposal details.' : 'Invalid research question or passages.',
        })
      if (provider === 'local-ai') {
        const signal = AbortSignal.any([stop.signal, AbortSignal.timeout(120_000)])
        if (proposal) return send(res, 200, { draft: await draftLocalProposal(input, signal) })
        return send(res, 200, await askLocalResearch(input, signal))
      }
      const reply = await request('https://api.openai.com/v1/responses', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        signal: AbortSignal.any([stop.signal, AbortSignal.timeout(60_000)]),
        body: JSON.stringify({
          model,
          store: false,
          instructions: proposal
            ? input.action === 'humanize'
              ? 'Edit the supplied proposal text to sound clear, natural, and specific in an academic voice. Preserve its meaning, uncertainty, and factual claims; do not add evidence, citations, results, or details. Return only the revised text. This is an editing aid, not a way to evade AI detection.'
              : input.action === 'estimate'
                ? 'Assess how formulaic or generic the writing sounds, not who wrote it. Give a rough 0–100 estimate of AI-like wording and one short reason. State that text alone cannot reliably establish AI authorship. Return concise plain text.'
                : 'Draft the requested section of a proposed research study in English. Use future tense for planned work. Keep it to one concise paragraph. The source titles are optional reading suggestions, not evidence. Do not invent citations, findings, or completed work.'
            : config.instructions,
          input: JSON.stringify(input),
          max_output_tokens: proposal ? 900 : 2200,
          ...(!proposal && {
            text: {
              format: {
                type: 'json_schema',
                name: 'research_findings',
                strict: true,
                schema: config.answerSchema,
              },
            },
          }),
        }),
      })
      if (!reply.ok) {
        await reply.body?.cancel()
        const error =
          reply.status === 401 || reply.status === 403
            ? 'OpenAI rejected the API key or project access. Check the local configuration.'
            : reply.status === 429
              ? 'OpenAI is rate limited or the API project is out of quota.'
              : 'OpenAI could not complete the request. Try again.'
        return send(res, 502, { error })
      }
      const result = await reply.json()
      if (result.status !== 'completed') {
        return send(res, 502, { error: 'OpenAI returned an incomplete answer. Try a narrower question.' })
      }
      const output = result.output.filter((item) => item.type === 'message').flatMap((item) => item.content)
      if (output.some((item) => item.type === 'refusal')) {
        return send(res, 422, { error: 'OpenAI declined to answer this question.' })
      }
      const answer = output
        .filter((item) => item.type === 'output_text')
        .map((item) => item.text)
        .join('')
      return send(res, 200, proposal ? { draft: answer } : JSON.parse(answer))
    } catch (error) {
      if (stop.signal.aborted) return
      if (provider === 'local-ai') {
        return send(res, 502, {
          error:
            error?.name === 'TimeoutError'
              ? 'The local AI model took too long to answer.'
              : 'The local AI model could not generate an answer. Retry the question.',
        })
      }
      return send(res, 502, {
        error:
          error?.name === 'TimeoutError'
            ? 'OpenAI took too long to respond. Try again.'
            : 'The research service could not get a usable OpenAI response.',
      })
    }
  }
}

export function createResearchServer({ apiKey, model, request }) {
  return createServer(researchHandler(() => ({ apiKey, model }), request))
}

export function configureResearchMiddleware(server) {
  server.httpServer?.once('close', stopLocalModel)
  server.middlewares.use(
    '/_research',
    researchHandler(() => {
      let local = {}
      try {
        local = parseEnv(readFileSync('.env.research', 'utf8'))
      } catch {}
      return {
        apiKey: (process.env.OPENAI_API_KEY ?? local.OPENAI_API_KEY)?.trim(),
        model:
          (process.env.CITESCHOLORA_OPENAI_MODEL ?? local.CITESCHOLORA_OPENAI_MODEL)?.trim() || undefined,
      }
    }),
  )
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const apiKey = process.env.OPENAI_API_KEY?.trim()
  const model = process.env.CITESCHOLORA_OPENAI_MODEL?.trim() || undefined
  createResearchServer({ apiKey, model }).listen(port, host, () => {
    console.log(`CiteScholora research service listening on http://${host}:${port}`)
    if (!apiKey) console.log('Set OPENAI_API_KEY and restart this service to enable questions.')
  })
}
