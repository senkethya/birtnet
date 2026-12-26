import type { Adaptive } from '../modules/identification/v07'
import { eligible } from './traitDrafts'
import { sha256 } from './release'
import { vector, type ResearchData } from './research'

type Entry = {
  scientificName: string, eligible: boolean, descriptions: Record<string, string[]>,
  prompt: string, anatomy: string
}
type Bundle = {
  version: string, source: string, revision: string, profiles: Adaptive,
  rows: Record<string, Entry>, tokens: Record<string, number>, vectors: Record<string, string>
}

export async function decodeV08(bytes: ArrayBuffer, base: ResearchData) {
  const asset = await sha256(bytes)
  if (asset !== 'a2b0118902811fbdf8b0c5c4bdc6b5d1a367127e53b5eeecd034d6fa7cf8c9bd') throw Error('V08 checksum')
  const pack: Bundle = JSON.parse(new TextDecoder().decode(bytes))
  if (pack.revision !== base.meta.revision || Object.keys(pack.rows).length !== 450) throw Error('V08 compatibility')
  function view(key: 'anatomy' | 'prompt'): ResearchData {
    const profiles: ResearchData['profiles'] = new Map()
    for (const [id, row] of Object.entries(pack.rows)) {
      const text = row[key]
      const tokens = pack.tokens[text]
      if (base.byId.get(id)?.scientificName !== row.scientificName || row.eligible !== eligible.has(id) ||
          !Number.isInteger(tokens) || tokens < 3 || tokens > 77) throw Error('V08 identity or prompt')
      const characteristic = vector(pack.vectors[text])
      profiles.set(id, { id, scientificName: row.scientificName, descriptions: row.descriptions,
        encodedPrompt: { text, tokens }, characteristic: row.eligible ? characteristic : null,
        references: base.profiles.get(id)?.references ?? [] })
    }
    const version = pack.version + (key === 'prompt' ? ' · B + bareGroup' : ' · B')
    return { ...base, profiles, characteristics: { version, asset, checksum: asset, review: pack.source } }
  }
  return { combined: view('prompt'), anatomy: view('anatomy'), adaptive: pack.profiles }
}

export async function loadV08(base: ResearchData) {
  const response = await fetch('/_research/v08.json', { cache: 'no-store', mode: 'same-origin', redirect: 'error' })
  if (!response.ok) throw Error('Missing V08')
  return decodeV08(await response.arrayBuffer(), base)
}
