import { focused, methods, type Method, type Probe, type Probes } from '../modules/identification/v07'
import { revision } from './release'
import { vector } from './research'

export const vocabulary = 'V07-taxonomic-vocabulary-1'
export type Package = Record<typeof methods[number], Probe[]> & Probes
type Bundle = {
  version: string, revision: string, catalogue: string, context: number,
  sources: { family: string, genus: string },
  rows: Record<Method, Omit<Probe, 'vector' | 'tokens'>[]>,
  vectors: Record<string, { tokens: number, vector: string }>
}

type Extension = Pick<Bundle, 'rows' | 'vectors'> & { base: string, version: string }

export function decodeV07(bytes: ArrayBuffer, extra?: Extension) {
  const pack: Bundle = JSON.parse(new TextDecoder().decode(bytes))
  if (pack.version !== vocabulary || pack.revision !== revision || pack.context !== 77 ||
    pack.catalogue !== '523e859a8d0da6f50367590dc40934419c98dccaf58e6de5777bb4aa84d30cb6' ||
    pack.sources.family !== '7c376e8db2927ad1889c2a30e6e71c219b15910ce4700cc5b7de40aa345ffe27' ||
    pack.sources.genus !== 'c0b16e48e6aa66f3d143646139dbc98b34d1a8de26e5b1a9ddb0a08d6f8f3fe7') {
    throw Error('Incompatible V07 package')
  }
  const data = {} as Package
  const families = new Set(pack.rows.F01.map(row => row.name))
  if (extra && (extra.version !== 'V07.1' ||
    extra.base !== '3170f0841b8b5778546340d154f1586e25c3122445c65e0eeaf17faf3ae4880b')) throw Error('Stale V07.1')
  for (const method of extra ? [...methods, ...focused] : methods) {
    const direct = method.startsWith('F')
    const rows = pack.rows[method] ?? extra?.rows[method]
    if (!rows) throw Error('Missing representation')
    if (rows.length !== (direct ? 93 : 352) || new Set(rows.map(r => r.id)).size !== rows.length ||
        new Set(rows.map(r => r.family)).size !== 93) throw Error('Incomplete V07 coverage')
    data[method] = rows.map((row, i) => {
      const expected = pack.rows[direct ? 'F01' : 'G01'][i]
      const item = pack.vectors[row.prompt] ?? extra?.vectors[row.prompt]
      if (!item || !row.prompt || !families.has(row.family) || row.id !== expected.id || row.family !== expected.family ||
          row.name !== expected.name || (direct && row.name !== row.family) ||
          !Number.isInteger(item.tokens) || item.tokens < 3 || item.tokens > pack.context) throw Error('Invalid probe')
      return { ...row, tokens: item.tokens, vector: vector(item.vector) }
    })
  }
  return data
}

export async function loadV07() {
  const response = await fetch('/_research/v07.json', { cache: 'no-store', mode: 'same-origin', redirect: 'error' })
  if (!response.ok) throw Error('Missing V07 package')
  const bytes = await response.arrayBuffer()
  try {
    const extra = await fetch('/_research/v071.json', { cache: 'no-store', mode: 'same-origin', redirect: 'error' })
    if (extra.ok) return decodeV07(bytes, await extra.json())
  } catch { /* Keep the original panel available if the optional extension fails validation. */ }
  return decodeV07(bytes)
}
