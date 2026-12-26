import { treeRanking, type Label, type Package } from '../modules/identification/treeResearch'
import { checkUnit } from '../modules/identification/service'

async function run(image: Float32Array, data: Package) {
  checkUnit(image)
  const count = 867455
  const response = await fetch('/_research/tree/npy')
  if (!response.ok || !response.body) throw Error('Missing matrix')
  const reader = response.body.getReader()
  const scores = new Float64Array(count)
  // NPY is feature-major. A single row buffer handles arbitrary stream boundaries.
  const row = new Float32Array(count)
  const bytes = new Uint8Array(row.buffer)
  let offset = 0, dimension = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    for (let start = 0; start < value.length;) {
      const n = Math.min(value.length-start, bytes.length-offset)
      bytes.set(value.subarray(start,start+n),offset)
      start += n
      offset += n
      if (offset !== bytes.length) continue
      const factor = image[dimension++]
      for (let i=0; i<count; i++) scores[i] += row[i] * factor
      offset = 0
      if (dimension % 32 === 0) self.postMessage({ dimension })
    }
  }
  if (dimension !== image.length || offset) throw Error('Incomplete matrix')
  const labels: Label[] = await (await fetch('/_research/tree/json')).json()
  if (labels.length !== count || data.rows.some(r => r.index === null || labels[r.index][0].join(' ') !== r.lineage.join(' '))) {
    throw Error('Incompatible labels')
  }
  return treeRanking(scores, labels, data.rows, data.scale, true)
}

self.onmessage = ({ data }) => {
  run(data.image, data.pack).then(ranking => self.postMessage({ ranking }), () => self.postMessage({ failed: true }))
}
