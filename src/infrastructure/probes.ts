import { checksum, type Probes } from '../modules/identification/attributes'
import { vector, type ResearchData } from './research'
import { sha256 } from './release'

export async function loadProbes(file: Blob, data: ResearchData): Promise<Probes> {
  const raw = await file.arrayBuffer()
  if (await sha256(raw) !== checksum) throw Error('Wrong V05 package')
  const pack = JSON.parse(new TextDecoder().decode(raw))
  if (pack.asset !== data.characteristics.asset || pack.review !== data.characteristics.review ||
      pack.version !== data.characteristics.version || Object.keys(pack.rows).length !== data.profiles.size ||
      Object.keys(pack.rows).some(id => !data.profiles.get(id)?.characteristic)) {
    throw Error('Wrong V02 version')
  }
  for (const key in pack.vectors) pack.vectors[key] = vector(pack.vectors[key])
  return pack
}
