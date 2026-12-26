/* global document, fetch, performance */
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { readFile, writeFile } from 'node:fs/promises'
import process from 'node:process'
import console from 'node:console'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'

const folder = 'tools/ai/outputs/r12/'
const photos = process.argv.slice(2)
const server = await createServer({ server: { host: '127.0.0.1', port: 4197 } })
let browser
try {
  await server.listen()
  browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage()
  await page.goto(server.resolvedUrls.local[0])
  const json = async name => JSON.parse(await readFile(folder + name + '.json', 'utf8'))
  if (photos.length) {
    const input = await page.evaluateHandle(() => document.createElement('input'))
    await input.evaluate(el => { el.type = 'file' })
    const encoder = await page.evaluateHandle(async () => {
      const { createEncoder } = await import('/src/infrastructure/onnx.ts')
      const bytes = new Uint8Array(await (await fetch('/local-ai/encoder.onnx')).arrayBuffer())
      return createEncoder(bytes, 'wasm')
    })
    const images = []
    for (const path of photos) {
      await input.asElement().setInputFiles(path)
      const result = await page.evaluate(async ({ encoder, input }) => {
        const { photoTensor, officialPreprocess } = await import('/src/modules/identification/preprocess.ts')
        const pixels = await photoTensor(input.files[0], undefined, officialPreprocess)
        const start = performance.now()
        const features = await encoder.encode(pixels)
        return { ms: performance.now() - start, features: Array.from(features) }
      }, { encoder, input })
      console.log('Chrome WASM ms', result.ms)
      images.push({ ...result, sha256: createHash('sha256').update(await readFile(path)).digest('hex') })
    }
    await writeFile(folder + 'private/browser.json', JSON.stringify(images))
  } else {
    const samples = await json('private/reference')
    const manifest = await json('official')
    const vectors = [...new Float32Array(Uint8Array.from(await readFile(folder + 'official.f32')).buffer)]
    const results = await page.evaluate(async ({ manifest, vectors, samples }) => {
      const { officialData, classify } = await import('/src/modules/identification/official.ts')
      const { revision } = await import('/src/infrastructure/release.ts')
      const catalogue = await (await fetch('/local-ai/birds.json')).json()
      const data = officialData(manifest, new Float32Array(vectors).buffer, catalogue.species, revision)
      return samples.flatMap(sample => ['recorded', 'potential', 'wasm'].map(key => {
        const ref = sample[key]
        const result = classify(new Float32Array(ref.features), data, key === 'potential')
        const ids = result.species.map(b => b.id)
        const maxDelta = (a, b) => Math.max(...a.map((x, i) => Math.abs(x - b[i])))
        const ranks = ['order', 'family', 'genus']
        return {
          key, count: ids.length,
          membership: ids.length === ref.ids.length && ref.ids.every(id => ids.includes(id)),
          scores: maxDelta(result.species.map(b => b.score), ids.map(id => ref.scores[ref.ids.indexOf(id)])),
          probabilities: maxDelta(result.species.map(b => b.probability), ids.map(id => ref.probabilities[ref.ids.indexOf(id)])),
          top: result.species.slice(0, 5).every((b, i) => data.taxonomy.get(b.id).slice(-2).join(' ') === ref.species[i].species),
          groups: ranks.every(rank => ref[rank].every((item, i) =>
            result[rank][i].name === [item.kingdom, item.phylum, item.class, item.order, item.family, item.genus].filter(Boolean).join(' ') &&
            Math.abs(result[rank][i].score - item.score) < 0.0001)),
        }
      }))
    }, { manifest, vectors, samples })
    console.table(results)
    await writeFile(folder + 'private/parity.json', JSON.stringify(results))
    assert.ok(results.length && results.every(r => r.membership && r.top && r.groups && r.scores < 1e-5 && r.probabilities < 1e-4))
  }
} finally {
  await browser?.close()
  await server.close()
}
