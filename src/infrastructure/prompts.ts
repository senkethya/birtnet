import { revision } from './release'
import { vector } from './research'

export interface PromptSet { name: string, prompts: string[] }
export interface Encoded { tokens: number, vector: Float32Array | null }
const storage = 'birdnet.research.promptSets.v1'

export function parseSet(raw: string, existingCount = 0): PromptSet {
  const { name, prompts } = JSON.parse(raw)
  if (typeof name !== 'string' || !name.trim() || name.length > 100 ||
    !Array.isArray(prompts) || !prompts.length || prompts.length + existingCount > 64 ||
    prompts.some(p => typeof p !== 'string' || !p.trim() || p.length > 2048)) throw Error('Invalid set')
  return { name: name.trim(), prompts }
}

export function savedSets(): PromptSet[] {
  const list = JSON.parse(localStorage.getItem(storage) ?? '[]')
  if (!Array.isArray(list)) throw Error('Invalid library')
  return list.map(item => parseSet(JSON.stringify(item)))
}

export function saveSet(set: PromptSet) {
  const next = [...savedSets().filter(s => s.name !== set.name), set]
  localStorage.setItem(storage, JSON.stringify(next))
  return next
}

export function exportSet(set: PromptSet, metadata?: object) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([JSON.stringify({ ...set, ...metadata }, null, 2)], { type: 'application/json' }))
  link.download = 'birdnet-prompts.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

export async function encodePrompts(prompts: string[]): Promise<Encoded[]> {
  const response = await fetch('/_research/prompts', {
    method: 'POST', mode: 'same-origin', redirect: 'error', cache: 'no-store',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(prompts),
  })
  if (!response.ok) throw Error('Encoder unavailable')
  const data = await response.json()
  if (data.revision !== revision || data.context !== 77 || !Array.isArray(data.rows) ||
      data.rows.length !== prompts.length) throw Error('Wrong encoder')
  return data.rows.map(({ tokens, vector: raw }: { tokens: number, vector: string | null }) => {
    if (!Number.isInteger(tokens) || tokens < 2 ||
        (tokens > 77 ? raw !== null : typeof raw !== 'string')) throw Error('Invalid encoding')
    return { tokens, vector: raw === null ? null : vector(raw) }
  })
}

interface PromptResult {
  index: number
  text: string
  score: number | null
  encoded?: Encoded
  stale: boolean
}

export function promptResultsJson(name: string, rows: PromptResult[],
  expected?: { id: string, englishName: string, scientificName: string }, metadata?: object) {
  return JSON.stringify({
    name, expectedSpecies: expected ? {
      id: expected.id, englishName: expected.englishName, scientificName: expected.scientificName,
    } : null,
    modelVersion: 'imageomics/bioclip-2', revision, ...metadata,
    results: rows.map(({ index, text, score, encoded, stale }) => ({
      number: index + 1, prompt: text,
      cosine: !stale && encoded?.vector && Number.isFinite(score) ? score : null,
      tokens: stale ? null : encoded?.tokens ?? null,
    })),
  }, null, 2)
}

// Fence each prompt verbatim, including whitespace, line breaks and Markdown syntax.
export function promptResults(rows: PromptResult[], language: 'en' | 'km') {
  const labels = language === 'en'
    ? { prompt: 'Prompt', score: 'Cosine similarity', tokens: 'Tokens', stale: 'Stale — prompt edited',
        missing: 'Unevaluated', long: 'Unevaluated — over token limit' }
    : { prompt: 'ឃ្លា', score: 'ភាពស្រដៀងកូស៊ីនុស', tokens: 'ថូខិន', stale: 'ពិន្ទុចាស់ — ឃ្លាបានកែប្រែ',
        missing: 'មិនទាន់វាយតម្លៃ', long: 'មិនទាន់វាយតម្លៃ — លើសចំនួនថូខិន' }
  return rows.map(({ index, text, score, encoded, stale }) => {
    const fence = '~'.repeat(Math.max(2, ...Array.from(text.matchAll(/~+/g), m => m[0].length)) + 1)
    const value = stale ? labels.stale : encoded?.vector === null ? labels.long :
      encoded && score !== null && Number.isFinite(score) ? String(score) : labels.missing
    return ['### ' + labels.prompt + ' ' + (index + 1), '', fence, text, fence, '',
      '- ' + labels.score + ' · ' + value, '- ' + labels.tokens + ' · ' + (stale ? '—' : encoded?.tokens ?? '—')].join('\n')
  }).join('\n\n')
}
