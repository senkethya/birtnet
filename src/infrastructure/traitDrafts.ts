import region from '../../data/occurrence/cambodia.json'
import { sha256 } from './release'
import { vector, type ResearchData } from './research'
import type { Bird } from '../modules/bird/catalogue'

export const groups = ['general', 'male', 'female', 'juvenile'] as const
export const fields = [...groups, 'sources'] as const
export type Entry = Pick<Bird, 'id' | 'englishName' | 'scientificName'> &
  Record<typeof fields[number], string[]> & { status: 'draft' | 'approved' }
export type Revision = { entry: Entry, notes: string, time: string }
export type Seed = { base: Record<string, string>, entries: Entry[] }
export type Backup = Seed & { history: Record<string, Revision[]> }
export const eligible = new Set(region.verifiedRecorded)
const json = JSON.stringify
const hash = (text: string) => sha256(new TextEncoder().encode(text).buffer)
const requireValid = (value: unknown) => { if (!value) throw Error('Invalid research data') }

export function blank({ id, englishName, scientificName }: Bird): Entry {
  return { id, englishName, scientificName, status: 'draft', general: [], male: [], female: [], juvenile: [], sources: [] }
}

export function validateEntry(row: Entry, data: ResearchData) {
  const bird = data.byId.get(row.id)
  if (!bird || bird.englishName !== row.englishName || bird.scientificName !== row.scientificName ||
      !['approved', 'draft'].includes(row.status) || Object.keys(row).length !== Object.keys(blank(bird)).length)
    throw Error('Invalid identity')
  for (const field of fields) {
    const lines = row[field]
    requireValid(Array.isArray(lines) && lines.every(s => typeof s === 'string' && s.trim()) &&
      new Set(lines).size === lines.length)
  }
  if (row.status === 'approved') {
    requireValid(row.sources.length && row.sources.every(s => /\p{L}/u.test(s)) &&
      groups.some(g => row[g].some(s => (s.match(/\p{L}/gu)?.length ?? 0) >= 3)))
  }
}

export function backup(seed: Seed, history: Backup['history']): Backup {
  const rows = new Map(seed.entries.map(e => [e.id, e]))
  for (const [id, list] of Object.entries(history)) rows.set(id, list[list.length - 1].entry)
  return { base: seed.base, entries: [...rows.values()], history }
}

export function parseBackup(raw: string, seed: Seed, data: ResearchData) {
  const value: Backup = JSON.parse(raw)
  requireValid(value.history && typeof value.history === 'object' && !Array.isArray(value.history))
  for (const [id, list] of Object.entries(value.history)) {
    requireValid(Array.isArray(list) && list.length)
    for (const rev of list) {
      requireValid(rev.entry.id === id && typeof rev.notes === 'string' && typeof rev.time === 'string' &&
        Number.isFinite(Date.parse(rev.time)) && Object.keys(rev).length === 3)
      validateEntry(rev.entry, data)
    }
  }
  const checked = backup(seed, value.history)
  requireValid(json(checked) === json(value))
  return checked
}

export const storageKey = (seed: Seed) => 'birdnet.research.V02.' + seed.base.version + '.' + seed.base.source

export async function loadStage(data: ResearchData) {
  const res = await fetch('/_research/stage.json', { cache: 'no-store', redirect: 'error', mode: 'same-origin' })
  const raw = await res.text()
  requireValid(res.ok && await hash(raw) === '0ad9bb3967bcab4f6bdff83e1804413a49fea54503c3632a1666d4f078af65d6')
  const seed: Seed = JSON.parse(raw)
  requireValid(seed.base.master === data.meta.master && seed.base.vectors === data.characteristics.checksum)
  seed.entries.forEach(row => validateEntry(row, data))
  return seed
}

export async function activate(raw: string, original: ResearchData, seed: Seed, snapshot: Backup) {
  const { payload, checksum } = JSON.parse(raw)
  requireValid(typeof payload === 'string' && await hash(payload) === checksum)
  const pkg = JSON.parse(payload)
  const source = await hash(json(snapshot))
  requireValid(pkg.source === source && pkg.version === 'V02-' + source.slice(0, 16) &&
    pkg.revision === original.meta.revision && pkg.model === 'b7b2bf6fbc95799e42630e394cf95803892ab447c1a8ab629dbc82fbeaf7dfef')
  const updates = new Map(snapshot.entries.filter(e => e.status === 'approved' && eligible.has(e.id) &&
    json(e) !== json(seed.entries.find(s => s.id === e.id))).map(e => [e.id, e]))
  requireValid(Array.isArray(pkg.rows) && updates.size && pkg.rows.length === updates.size)
  const profiles = new Map(original.profiles)
  for (const row of pkg.rows) {
    const entry = updates.get(row.id)
    if (!entry) throw Error('Unexpected species')
    updates.delete(entry.id)
    const descriptions = Object.fromEntries(groups.map(g => [g, entry[g]]))
    profiles.set(entry.id, { id: entry.id, scientificName: entry.scientificName, descriptions,
      references: profiles.get(entry.id)?.references ?? [], characteristic: vector(row.characteristic) })
  }
  return { ...original, profiles, characteristics: { version: String(pkg.version), review: source,
    checksum: String(checksum), asset: await hash(raw) } }
}
