import { existsSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { activate, backup, blank, parseBackup, validateEntry, type Seed } from '../src/infrastructure/traitDrafts'
import { validateResearch } from '../src/infrastructure/research'
import { hybridPlan, measure, rerank, type Profile } from '../src/modules/identification/research'
import { sha256 } from '../src/infrastructure/release'

const unit = new Float32Array(768)
unit[0] = 1

test('P02 averages only available evidence across all four coverage combinations', () => {
  const references = Array.from({ length: 5 }, (_, index) => ({ referenceId: String(index), index, vector: unit }))
  const profiles = new Map<string, Profile>([
    ['text', { id: 'text', scientificName: '', descriptions: {}, characteristic: unit, references: [] }],
    ['photo', { id: 'photo', scientificName: '', descriptions: {}, characteristic: null, references }],
    ['both', { id: 'both', scientificName: '', descriptions: {}, characteristic: unit, references }],
  ])
  const scores = measure(['none', 'text', 'photo', 'both'].map((id, i) => ({
    id, score: .5 - .1 * i, englishName: id, scientificName: id, taxonomyStatus: 'MATCHED', occurrenceStatus: 'RECORDED',
  })), unit, profiles)
  const plan = hybridPlan('H03', { taxonomy: 1, characteristic: 1, image: 1 })
  const rows = rerank(scores, 'five', 20, 0, 'maximum', plan, 'P02')
  expect(rows.map(r => r.id)).toEqual(['both', 'text', 'photo', 'none'])
  expect(rows.map(r => r.availableWeight)).toEqual([1, 2 / 3, 2 / 3, 1 / 3])
  expect(rows[0].combined).toBeCloseTo((.2 + 1 + 1) / 3)
  expect(rows[1].combined).toBeCloseTo(.7)
  expect(rows[2].combined).toBeCloseTo(.65)
  expect(rows[3].combined).toBe(.5)
  expect(rows[1].imageScore).toBeNull()
  expect(rows[2].characteristic).toBeNull()
  expect(rerank(scores, 'five', 20, 0, 'maximum', plan).every(r => !r.movement)).toBe(true)
})

const root = 'tools/ai/outputs/ai-a06-2a/private/'
const bytes = (path: string) => Uint8Array.from(readFileSync(path)).buffer
test.skipIf(!existsSync(root + 'stage.json'))('stage identity, approval, backup and package guards', async () => {
  const seed: Seed = JSON.parse(readFileSync(root + 'stage.json', 'utf8'))
  const data = await validateResearch(bytes('tools/ai/outputs/ai-a03-3/private/vectors.json'),
    JSON.parse(readFileSync('public/local-ai/birds.json', 'utf8')).species)
  seed.entries.forEach(row => validateEntry(row, data))
  const bird = data.byId.get('b3f45ec6-a2a6-4841-ac56-c1c74ac3fcb1')!
  const entry = { ...blank(bird), status: 'approved' as const, general: ['Synthetic fixture'], sources: ['Test only'] }
  expect(() => validateEntry({ ...entry, general: [] }, data)).toThrow()
  expect(() => validateEntry({ ...entry, sources: [] }, data)).toThrow()
  expect(() => validateEntry({ ...entry, englishName: 'Wrong' }, data)).toThrow()
  const value = backup(seed, { [entry.id]: [{ entry, notes: '', time: new Date().toISOString() }] })
  const raw = JSON.stringify(value)
  expect(parseBackup(raw, seed, data)).toEqual(value)
  expect(() => parseBackup(raw.replace(entry.id, 'unknown'), seed, data)).toThrow()
  const hash = (s: string) => sha256(new TextEncoder().encode(s).buffer)
  const source = await hash(raw)
  const payload = JSON.stringify({ source, version: 'V02-' + source.slice(0, 16), revision: data.meta.revision,
    model: 'b7b2bf6fbc95799e42630e394cf95803892ab447c1a8ab629dbc82fbeaf7dfef',
    rows: [{ id: entry.id, characteristic: Buffer.from(unit.buffer).toString('base64') }] })
  const pkg = JSON.stringify({ payload, checksum: await hash(payload) })
  const expanded = await activate(pkg, data, seed, value)
  expect(expanded.profiles.get(entry.id)?.references).toEqual([])
  expect(data.profiles.size).toBe(6)
  await expect(activate(pkg, data, seed, backup(seed, {}))).rejects.toThrow()
  await expect(activate(pkg.replace('V02-', 'bad-'), data, seed, value)).rejects.toThrow()
})
