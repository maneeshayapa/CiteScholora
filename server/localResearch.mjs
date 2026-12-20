import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { delimiter, resolve } from 'node:path'
import { createInterface } from 'node:readline'

const directory = resolve('.cache/local-ai')
const model = resolve(directory, 'lfm.gguf')
const tokenizer = resolve(directory, 'tokenizer')
const libraries = resolve(directory, 'python')
let worker
let idle
let job

export const hasLocalResearchModel = () =>
  [
    model,
    resolve(tokenizer, 'tokenizer.json'),
    resolve(tokenizer, 'chat_template.jinja'),
    resolve(libraries, 'gguf'),
    resolve(libraries, 'accelerate'),
  ].every(existsSync)

function finish(error, output) {
  const current = job
  if (!current) return
  job = undefined
  current.signal.removeEventListener('abort', current.abort)
  if (error) current.reject(error)
  else current.resolve(output)
}

function idleShutdown() {
  clearTimeout(idle)
  idle = setTimeout(stopLocalModel, 5 * 60_000)
  idle.unref()
}

function modelWorker() {
  if (worker) return worker
  const child = spawn('python', ['-X', 'utf8', 'server/generateResearch.py', model, tokenizer], {
    windowsHide: true,
    env: {
      ...process.env,
      HF_HUB_OFFLINE: '1',
      HF_HUB_DISABLE_PROGRESS_BARS: '1',
      PYTHONPATH: [libraries, process.env.PYTHONPATH].filter(Boolean).join(delimiter),
    },
  })
  worker = child
  child.stderr.resume()
  const disconnect = () => {
    if (worker !== child) return
    worker = undefined
    finish(new Error('The local AI process stopped.'))
  }
  child.once('error', disconnect)
  child.once('close', disconnect)
  child.stdin.on('error', disconnect)
  createInterface({ input: child.stdout }).on('line', (line) => {
    if (worker !== child) return
    finish(null, line)
    idleShutdown()
  })
  idleShutdown()
  return child
}

export function stopLocalModel() {
  const child = worker
  worker = undefined
  clearTimeout(idle)
  child?.kill()
  finish(new Error('The local AI process stopped.'))
}

process.once('exit', stopLocalModel)

export function warmLocalModel() {
  if (hasLocalResearchModel()) modelWorker()
}

async function generate(input, signal) {
  signal.throwIfAborted()
  if (job) throw new Error('The local model is already answering. Wait for its reply and try again.')
  const child = modelWorker()
  clearTimeout(idle)
  const line = await new Promise((resolve, reject) => {
    const abort = () => {
      worker = undefined
      child.kill()
      finish(signal.reason)
    }
    job = { resolve, reject, signal, abort }
    signal.addEventListener('abort', abort, { once: true })
    child.stdin.write(JSON.stringify(input) + '\n')
  })
  const { answer, error } = JSON.parse(line)
  if (typeof answer !== 'string') throw new Error(error || 'Invalid local model reply.')
  return answer
}

const statedSections = [
  {
    question: /\b(?:research question|research objective|study aim|purpose of (?:the|this) study)\b/i,
    primary: /\bresearch question(?:s)?\s*(?:is|are|was|were|:)\s*\S/i,
    extra:
      /\b(?:this (?:study|paper) (?:aims to|investigates|examines)|(?:research|study) objective\s*:)\s+\S/i,
  },
  {
    question:
      /^(?:summari[sz]e the method and sample|what (?:methodology|methods?|study design) (?:did|was|were|does))/i,
    primary: /\b(?:we|this study) (?:used|conducted|adopted|employed) (?:a|an)\b/i,
    extra: /\b(?:participants were|the sample (?:included|consisted of|comprised)|we recruited)\b/i,
  },
  {
    question: /^what (?:were|are) the (?:main |key )?(?:results|findings)\b/i,
    primary:
      /\b(?:our results (?:show|showed|indicate|indicated)|we found that|the findings (?:show|showed|indicate|indicated))\b/i,
  },
  {
    question: /^what limitations (?:do|did) the authors report/i,
    primary:
      /\b(?:a (?:major |main |key |potential )?limitation (?:is|was|of)|(?:our|this) study (?:has|had) (?:several|some) limitations)\b/i,
    extra: /\blimited by\b/i,
  },
]

function statedAnswer(question, passages) {
  const section = statedSections.find(({ question: pattern }) => pattern.test(question))
  if (!section) return null
  const statements = passages
    .flatMap(({ id, text, group }) =>
      text.split(/(?<=[.!?])\s+/u).map((quote) => ({ id, group, quote: quote.trim() })),
    )
    .filter(({ quote }) => quote.length >= 25 && quote.length <= 650)
  const groups = [...new Set(passages.map((passage) => passage.group))]
  const matches = groups.flatMap((group) => {
    const rows = statements.filter((statement) => statement.group === group)
    const primary = rows.find(({ quote }) => section.primary.test(quote))
    const alternate =
      section.extra && rows.find(({ quote }) => quote !== primary?.quote && section.extra.test(quote))
    return groups.length > 1 || section === statedSections[0] ? [primary ?? alternate] : [primary, alternate]
  })
  const findings = matches
    .filter(Boolean)
    .slice(0, 6)
    .map(({ id, quote }) => ({
      text: quote.replace(/\[\s*\d+\s*\]/gu, '').trim(),
      citations: [{ id, quote }],
    }))
  return findings.length ? { findings } : null
}

export async function askLocalResearch({ question, passages }, signal) {
  signal.throwIfAborted()
  const stated = statedAnswer(question, passages)
  if (stated) return stated
  const context = passages
    .slice(0, 6)
    .map(({ id, text, group }) => ({ id, group, text: text.slice(0, 1000) }))
  const synthesis = question.startsWith(
    'Compare the findings or methods across these studies in a literature review paragraph.',
  )
  const answer = await generate(
    { question, passages: context, ...(synthesis && { kind: 'synthesis' }) },
    signal,
  )
  const ids = new Set([...answer.matchAll(/\bp[1-9]\d?\b/giu)].map(([id]) => id.toLowerCase()))
  const citations = context
    .filter(({ id, text }) => ids.has(id) && text.length >= 12)
    .map(({ id, text }) => ({ id, quote: text.slice(0, 420).trim() }))
  const text = answer.replace(/\[\s*(?:p\d+|\d+)(?:\s*,\s*p?\d+)*\s*\]/giu, '').trim()
  const usable = text && !/INSUFFICIENT_EVIDENCE|\*{4,}/i.test(text) && citations.length
  if (synthesis) {
    const citedGroups = new Set(context.filter(({ id }) => ids.has(id)).map(({ group }) => group))
    if (!usable || citedGroups.size < 2) {
      const byGroup = new Map()
      for (const passage of context) {
        if (passage.group && passage.text.length >= 12 && !byGroup.has(passage.group))
          byGroup.set(passage.group, passage)
      }
      const findings = [...byGroup.values()].slice(0, 6).map(({ id, text }) => ({
        text: `“${text.replace(/\[\s*\d+\s*\]/gu, '').trim()}”`,
        citations: [{ id, quote: text }],
      }))
      return { findings: findings.length >= 2 ? findings : [], evidenceSummary: true }
    }
  }
  return {
    findings: usable ? [{ text, citations }] : [],
  }
}

export function draftLocalProposal(input, signal) {
  if (input.action === 'humanize' || input.action === 'estimate') {
    const estimating = input.action === 'estimate'
    return generate({
      kind: 'proposal',
      prompt: [
        estimating
          ? 'Assess how formulaic or generic this writing sounds, not who wrote it. Give a rough 0–100 estimate of AI-like wording and one short reason. Say that text alone cannot reliably establish AI authorship. Return concise plain text.'
          : 'Edit this proposal text so it reads clearly and naturally in an academic voice.',
        ...(!estimating && ['Preserve its meaning, uncertainty, and factual claims. Do not add evidence, citations, results, or details.', 'Return only the revised text.']),
        `Text: ${input.text}`,
      ].join('\n'),
    }, signal)
  }
  const prompt = [
    'Help plan a proposed research study. Write three concise sentences for the requested section in English.',
    'Use future tense for planned work. Do not invent results, citations, approvals, or funding.',
    `Topic: ${input.topic}`,
    `Section: ${input.section}`,
    input.notes && `Researcher's notes: ${input.notes}`,
    input.titles.length && `Possible reading (titles only, not evidence): ${input.titles.join(' | ')}`,
  ]
    .filter(Boolean)
    .join('\n')
  return generate({ kind: 'proposal', prompt }, signal)
}
