import { readFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { expect, test } from 'vitest'
import { classify, officialData } from '../src/modules/identification/official'
import { hashes, revision } from '../src/infrastructure/release'

const path = 'public/local-ai/'
test.skipIf(!existsSync(path+'official.f32'))('staged R15.5 identity, provenance, scopes and Besra overlay', () => {
  const pack = JSON.parse(readFileSync(path+'official.json','utf8'))
  const matrix = readFileSync(path+'official.f32')
  expect(createHash('sha256').update(matrix).digest('hex')).toBe(hashes['official.f32'])
  expect(createHash('sha256').update(JSON.stringify(pack)).digest('hex')).toBe(hashes['official.json'])
  const data = officialData(pack, Uint8Array.from(matrix).buffer, JSON.parse(readFileSync(path+'birds.json','utf8')).species, revision)
  expect(data.coverage).toEqual({ recorded:{ count:625, experimental:24 }, potential:{count:675,experimental:28}, all:{count:711,experimental:36} })
  const image = data.vectors.slice(0,768)
  for (const [scope,size] of [[false,625],[true,675],['all',711]] as const) {
    const rows = classify(image,data,scope).species
    expect(new Set(rows.map(r=>r.id)).size).toBe(size)
    expect(rows.some(r=>r.englishName==='Besra')).toBe(scope!==false)
    expect(rows.find(r=>r.englishName==='Shikra')?.source).toBe('VERIFIED_SYNONYM')
    if (scope !== 'all') expect(rows.some(r=>r.policy==='unsupported'||r.policy==='unresolved')).toBe(false)
  }
})
