// Run with node --experimental-strip-types scripts/check-v05.mjs <fresh-run-directory>
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { argv } from 'node:process'
import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import console from 'node:console'
import { defaults, scoreAttributes, similarity, checksum } from '../src/modules/identification/attributes.ts'

// Frozen before score inspection. Left and right visible alternatives respectively.
// Bare numbers are AI-A03 sheet IDs. B-prefixed IDs are inventory-2 controls.
// Unlisted observations are unknown, including tiny, obscured and ambiguous views.
const visible = [
  [[], []],
  [[6,7,8,9,16,17,19,20,26,27,30,31,32,34,35,36,42,43,48,52,53,54,56,57,58,59], [13,15,18]],
  [[62,63,64,68,72,74,79,80,82,83], [42,43,52,53,54,56,57,58,59,'B44']],
  [[], [0,2,6,7,8,9,31,34,35,36]],
  [[60,61,62,63,64,69,71], [0,7,8,9,19,28,74,75,76,77,80,83]],
  [[0,1,2,4,6,7,8,9,13,14,15,16,17,18,19,20,23,26,28,31,34,35,36],
    [38,39,42,43,48,49,50,51,52,53,56,57,58,59,60,61,62,63,64,68,69,71,72,74,75,79,80,82,83]],
  [[13,15,16,17,19,20,26,27], [7,8,30,35,52,53,54,56,57,58,59,62,68,74]],
  [[38,39,42,43,48,49,50,51,52,53,56,57,58,59,61,62,63,64,68,71,72,74,75,79,80,82,83], []],
]
const file = name => join(argv[2], name + '.json')
const bytes = readFileSync(file('v05'))
assert.equal(createHash('sha256').update(bytes).digest('hex'), checksum)
const pack = JSON.parse(bytes)
const { cases, baseline, families, names } = JSON.parse(readFileSync(file('inputs')))
function decode(value) {
  const array = new Float32Array(Uint8Array.from(Buffer.from(value, 'base64')).buffer)
  assert.ok(array.length === 768 && Math.abs(similarity(array, array) - 1) < 1e-5)
  return array
}
for (const key in pack.vectors) pack.vectors[key] = decode(pack.vectors[key])
assert.deepEqual(Object.keys(baseline).sort(), Object.keys(pack.rows).sort())
const settings = { A: defaults, B: { ...defaults, mode: 'V05-B' },
  equal: { ...defaults, mode: 'V05-C' }, colour: { ...defaults, mode: 'V05-C', colour: true } }
const results = cases.filter(row => row.image).map(({ image, ...row }) => {
  const id = row.role === 'control' ? 'B' + row.index : row.index
  const vector = decode(image)
  const ranking = Object.entries(baseline).map(([id, value]) => ({ id, combined: similarity(vector, decode(value)) }))
    .sort((a,b) => b.combined - a.combined || a.id.localeCompare(b.id))
  const methods = { V02: ranking }
  const { pairs } = scoreAttributes(pack, vector, defaults)
  for (const [key, config] of Object.entries(settings)) methods[key] = scoreAttributes(pack, vector, config).ranking
  assert.deepEqual(methods.equal, methods.B)
  const attributes = pairs.map((pair, i) => {
    const side = visible[i].findIndex(list => list.includes(id))
    return { pair, side: side < 0 ? null : side, margin: side < 0 ? null : pair[side].score - pair[1-side].score }
  })
  return { ...row, id, methods, attributes }
})

function summary(rows) {
  const stats = {}
  for (const method of ['V02','A','B','equal','colour']) {
    const ranks = rows.map(r => r.methods[method].findIndex(s => s.id === r.target) + 1)
    const family = rows.filter(r => families[r.methods[method][0].id] === families[r.target]).length
    const changes = hit => rows.filter((r,i) => (r.methods.V02[0].id === r.target) !== hit && (ranks[i] === 1) === hit).map(r => r.id)
    stats[method] = { hits: [1,3,5].map(k => ranks.filter(rank => rank <= k).length),
      family, cross: rows.length - family, gain: changes(true), loss: changes(false) }
  }
  const pairs = pack.pairs.map((pair,i) => {
    const checked = rows.map(r => r.attributes[i]).filter(a => a.margin !== null)
    return { pair, n: checked.length, wins: checked.filter(a => a.margin > 0).length,
      mean: checked.length ? checked.reduce((s,a) => s+a.margin,0)/checked.length : null }
  })
  return { n: rows.length, stats, pairs }
}
const report = {}
for (const role of ['held','control','reference']) {
  const rows = results.filter(r => r.role === role)
  report[role] = summary(rows)
  for (const key of new Set(rows.map(r => r.target))) {
    report[role + ' ' + names[key]] = summary(rows.filter(r => r.target === key))
  }
  console.log(role, rows.length, report[role].stats)
  console.log(report[role].pairs.map(p => [p.wins,p.n,p.mean?.toFixed(5)]))
}
writeFileSync(file('results'), JSON.stringify({ checksum, settings, report, results }), { flag: 'wx' })
