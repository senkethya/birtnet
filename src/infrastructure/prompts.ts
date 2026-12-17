import { revision } from './release'
import { vector } from './research'

export interface PromptSet { name: string, prompts: string[] }
export interface Encoded { tokens: number, vector: Float32Array | null }
const storage = 'birdnet.research.promptSets.v1'

export function parseSet(raw: string): PromptSet {
  const { name, prompts } = JSON.parse(raw)
  if (typeof name !== 'string' || !name.trim() || name.length > 100 ||
    !Array.isArray(prompts) || !prompts.length || prompts.length > 64 ||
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

export function exportSet(set: PromptSet) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([JSON.stringify(set, null, 2)], { type: 'application/json' }))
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
