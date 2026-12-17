import { expect, it, vi } from 'vitest'
import { backup, capture, csv, markdown, mergeBoard, parseBoard, persist, readBoard } from '../src/infrastructure/scoreboard'

const birds = new Map([['test', { englishName: 'Synthetic' }]])
const labels = { experiment: 'A', speciesId: 'test', species: 'Synthetic', appearance: 'male',
  target: 'Test group', expected: 'negative', notes: '=1+1' } as const
const score = { prompt: '  "Green", blue | red\nខ្មែរ ', cosine: -0.12345678901234, tokens: 14 }
const rows = capture(labels, 'test.png', undefined, [score])

it('snapshots only scalar measurements and copied crop coordinates', () => {
  const crop = { x: 5, y: 10, width: 99, height: 120 }
  const item = { ...score, vector: [1], id: 'transient' }
  const result = capture(labels, 'test.png', crop, [item, item])
  crop.x = 0
  item.prompt = 'changed'
  item.cosine = 0
  expect(result[0]).toMatchObject({ ...score, crop: { x: 5 } })
  expect(result[0].id).not.toBe(result[1].id)
  expect(result[0].id).not.toBe(item.id)
  expect(result[0]).not.toHaveProperty('vector')
  expect(parseBoard(backup(result), birds)).toEqual(result)
})

it('rejects invalid backups before merging', () => {
  for (const change of [{ speciesId: 'other' }, { tokens: 78 }, { cosine: null }, { crop: {} },
    { expected: 'maybe' }, { timestamp: 'yesterday' }, { image: 'data:' }, { notes: [] }]) {
    expect(() => parseBoard(backup([{ ...rows[0], ...change } as typeof rows[number]]), birds)).toThrow()
  }
  expect(() => parseBoard(backup([...rows, ...rows]), birds)).toThrow()
  expect(mergeBoard(rows, parseBoard(backup(rows), birds))).toEqual(rows)
  expect(() => mergeBoard(rows, [{ ...rows[0], notes: 'changed' }])).toThrow()
})

it('preserves negative cosine precision and protects spreadsheet cells and Markdown delimiters', () => {
  expect(csv(rows)).toContain('"  ""Green"", blue | red\nខ្មែរ ","-0.12345678901234"')
  expect(csv(rows)).toContain("'=1+1")
  expect(markdown(rows)).toContain('blue \\| red<br>ខ្មែរ')
  expect(markdown(rows).split('\n')).toHaveLength(3)
})

it('rejects stale writes and reports quota errors', () => {
  const store = new Map()
  vi.stubGlobal('localStorage', { getItem: store.get.bind(store), setItem: store.set.bind(store) })
  try {
    const before = readBoard()
    persist(before, backup(rows))
    expect(() => persist(before, backup([]))).toThrow()
    expect(parseBoard(readBoard(), birds)).toEqual(rows)
    vi.stubGlobal('localStorage', { getItem: store.get.bind(store), setItem() { throw Error('quota') } })
    expect(() => persist(readBoard(), backup([]))).toThrow('quota')
  } finally { vi.unstubAllGlobals() }
})
