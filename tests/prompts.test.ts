import { expect, test, vi } from 'vitest'
import { encodePrompts, parseSet } from '../src/infrastructure/prompts'
import { revision } from '../src/infrastructure/release'
import sets from '../src/app/promptSets.json'

test('starter sets preserve prompt order, duplicates, and single-attribute contrasts', () => {
  expect(Object.values(sets).map(s => s.length)).toEqual([5, 4, 6, 6, 8, 5])
  expect(sets.F[3]).toBe(sets.F[0].replace('green back', 'red back'))
  expect(sets.F[4]).toBe(sets.F[0].replace('black bars', 'black spots'))
  const set = { name: 'test', prompts: ['bird', 'bird', 'បក្សី'] }
  expect(parseSet(JSON.stringify(set))).toEqual(set)
  for (const prompts of [[], [null], ['  '], ['x'.repeat(2049)], Array(65).fill('bird')]) {
    expect(() => parseSet(JSON.stringify({ name: 'test', prompts }))).toThrow()
  }
})

test('send only text and reject truncated vectors, incompatible encoders and missing rows', async () => {
  const post = vi.fn()
  vi.stubGlobal('fetch', post)
  try {
    const prompts = ['bird '.repeat(80)]
    const record = { revision, context: 77, rows: [{ tokens: 82, vector: null }] }
    post.mockResolvedValueOnce(Response.json(record))
    expect(await encodePrompts(prompts)).toEqual(record.rows)
    expect(post).toHaveBeenCalledWith('/_research/prompts', expect.objectContaining({
      body: JSON.stringify(prompts), method: 'POST', mode: 'same-origin',
    }))
    for (const patch of [{ revision: 'other' }, { context: 128 }, { rows: [] },
      { rows: [{ tokens: 82, vector: 'invalid' }] }, { rows: [{ tokens: 77, vector: null }] }]) {
      post.mockResolvedValueOnce(Response.json({ ...record, ...patch }))
      await expect(encodePrompts(prompts)).rejects.toThrow()
    }
  } finally { vi.unstubAllGlobals() }
})
