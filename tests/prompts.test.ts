import { expect, test, vi } from 'vitest'
import { promptResults, promptResultsJson, encodePrompts, parseSet } from '../src/infrastructure/prompts'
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

test('JSON batch validation preserves exact text and enforces the combined list limit', () => {
  const text = '  A BLUE bird!\r\n\tបក្សី?  '
  const batch = { name: 'Trial', prompts: [text, 'Second', text] }
  const raw = JSON.stringify(batch)
  expect(parseSet(raw, 61)).toEqual(batch)
  expect(() => parseSet(raw, 62)).toThrow()
  for (const invalid of ['{', 'null', '[]', '{"name":"test"}', '{"prompts":["x"]}']) {
    expect(() => parseSet(invalid)).toThrow()
  }
})

test('JSON results keep precision, preserve duplicates and omit stale measurements', () => {
  const row = { index: 0, text: '  test\nBIRD. ', score: -.01234567890123456, stale: false,
    encoded: { vector: Float32Array.of(1), tokens: 9 } }
  const expected = { id: 'id', englishName: 'Bird', scientificName: 'Name' }
  const value = JSON.parse(promptResultsJson('Trial', [row, { ...row, index: 1, score: 0 },
    { ...row, index: 2, stale: true }, { ...row, index: 3, encoded: { tokens: 80, vector: null } },
    { ...row, index: 4, score: null }], expected))
  expect(value).toMatchObject({ name: 'Trial', expectedSpecies: expected, modelVersion: 'imageomics/bioclip-2', revision })
  expect(value.results).toEqual([row.score, 0, null, null, null].map((cosine, i) => ({
    number: i + 1, prompt: row.text, cosine, tokens: [9,9,null,80,9][i],
  })))
  expect(JSON.parse(promptResultsJson('Trial', [row])).expectedSpecies).toBeNull()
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

test('clipboard keeps display order, verbatim multiline prompts and full cosine precision', () => {
  const row = { index: 3, text: '  Bird | ខ្មែរ\n~~~\nblue  ', score: -0.1234567890123456,
    stale: false, encoded: { vector: Float32Array.of(1), tokens: 9 } }
  const result = promptResults([row, { ...row, index: 0, score: 0 }], 'en')
  expect(result.indexOf('Prompt 4')).toBeLessThan(result.indexOf('Prompt 1'))
  expect(result).toContain('~~~~\n' + row.text + '\n~~~~')
  expect(result).toContain('Cosine similarity · -0.1234567890123456')
  expect(result).toContain('Cosine similarity · 0\n- Tokens · 9')
})

test('clipboard suppresses stale scores, missing photos and over-limit prompts', () => {
  const row = { index: 0, text: 'Edited', score: 0.789, stale: false,
    encoded: { vector: Float32Array.of(1), tokens: 9 } }
  const result = promptResults([{ ...row, stale: true }, { ...row, score: null },
    { ...row, encoded: undefined }, { ...row, encoded: { vector: null, tokens: 81 } }], 'en')
  expect(result).not.toContain('0.789')
  expect(result).toContain('Stale — prompt edited\n- Tokens · —')
  expect(result).toContain('Unevaluated\n- Tokens · 9')
  expect(result).toContain('Unevaluated\n- Tokens · —')
  expect(result).toContain('over token limit\n- Tokens · 81')
})
