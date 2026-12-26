/* global window */
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { readFileSync } from 'node:fs'
import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import console from 'node:console'

const root = 'tools/ai/outputs/'
const read = path => JSON.parse(readFileSync(path))
const photo = read(root + 'ai-a03-1/split.json')[16]
assert.equal(photo.english, 'Banded Kingfisher')
const server = await createServer({ server: { host:'127.0.0.1', port:5197, watch:null } })
await server.listen()
const origin = server.resolvedUrls.local[0]
const browser = await chromium.launchPersistentContext('', { channel:'chrome' })
const errors = []
let texts = 0
try {
  const page = await browser.newPage()
  page.setDefaultTimeout(60000)
  page.on('pageerror', e => errors.push(e.message))
  await browser.route('**/*', route => {
    const req = route.request()
    if (req.url().startsWith(origin) && req.method() === 'GET') return route.continue()
    if (req.url() === origin + '_research/prompts' && req.method() === 'POST' &&
        req.postDataJSON().every(p => typeof p === 'string')) {
      texts++
      return route.continue()
    }
    errors.push('Unexpected request')
    return route.abort()
  })
  await page.addInitScript(() => {
    window.images = 0
    window.Worker = class extends window.Worker {
      constructor(...args) {
        super(...args)
        this.addEventListener('message', ({data}) => {
          if (data.type === 'result') window.vector = Array.from(data.image)
        })
      }
      postMessage(data,...args) {
        if (data.type === 'identify') window.images++
        super.postMessage(data,...args)
      }
    }
  })
  await page.goto(origin + 'research/identify')
  await page.getByRole('button',{ name:/^Install model/ }).click()
  await page.getByText(/^Installed/).first().waitFor({timeout:240000})
  await page.locator('input[type=file][accept^="image/"]').setInputFiles(photo.path)
  await page.locator('button.identify').click()
  const blocks = page.locator('.research-block')
  const [family,genus,species,editor,lab] = Array.from({length:5},(_,i) => blocks.nth(i))
  await species.locator('tbody tr').nth(404).waitFor({timeout:200000})
  const image = await page.evaluate(() => window.vector)
  assert.equal(image.length,768)
  console.log('Real image encoded')
  for (const section of [genus,editor,lab]) await section.locator(':scope > summary').click()
  const response = page.waitForResponse(r => r.url().endsWith('/_research/prompts'),{timeout:240000})
  await lab.getByText('Encode all',{exact:true}).click()
  const encoded = (await (await response).json()).rows
  await lab.locator('output').first().getByText(/-?\d+\.\d+/).waitFor()
  console.log('Local text batch encoded', encoded.length)
  for (const section of [family,genus,species]) {
    for (const box of await section.locator('.research-choices input').all()) await box.check()
  }
  const selection = species.getByLabel('Species retrieval')
  const label = page.getByLabel('Correct Photo Species')
  const readJson = async section => {
    const pending = page.waitForEvent('download')
    await section.getByText('Export JSON',{exact:true}).click()
    const report = read(await (await pending).path())
    return report
  }
  const digest = data => createHash('sha256').update(JSON.stringify(data)).digest('hex')
  const baseline = new Map()
  function identical(name, data) {
    const hash = digest(data)
    if (!baseline.has(name)) baseline.set(name,hash)
    assert.equal(hash,baseline.get(name),name)
  }
  function verifyVectorScores(f,g,s,labRows) {
    const dot = bytes => image.reduce((sum,x,i) => sum + x*bytes.readFloatLE(4*i),0)
    const cosine = str => dot(Buffer.from(str,'base64'))
    const vocab = read(root+'v07/private/v07.json').vectors
    for (const { scores } of f.rows) assert.equal(scores.F01.score, cosine(vocab[scores.F01.prompt].vector))
    for (const { scores } of g.rows) assert.equal(scores.G04.score, cosine(vocab[scores.G04.prompt].vector))
    const v8 = read(root+'v08/private/v08.json').vectors
    const v6 = read(root+'v06-3/private/run-1/v06.json').vectors
    const matrix = readFileSync('public/local-ai/text.f32')
    const index = new Map(read('public/local-ai/embeddings.json').rows.map((r,i)=>[r.speciesId,i]))
    for (const {id,scores} of s.rows) {
      assert.equal(scores.B.score,dot(matrix.subarray(index.get(id)*3072)))
      for (const [key,vectors] of [['C-V08',v8],['C-V06.3',v6]]) {
        const c = scores[key]
        if (c) assert.equal(c.score,cosine(vectors[c.prompt]))
      }
    }
    assert.equal(labRows.length,encoded.length)
    labRows.forEach((r,i)=>assert.equal(r.cosine,cosine(encoded[i].vector)))
  }
  for (const name of [null,photo.english,'Blue Pitta',null]) {
    if (name) {
      await label.fill(name)
      await page.locator('.research-context .pair-options button').filter({hasText:name}).first().click()
    } else if (baseline.size) await page.locator('.research-context').getByText('Clear',{exact:true}).click()
    await selection.selectOption('global')
    const active = species.getByLabel('Species ranking method')
    await active.selectOption('C-V08')
    const f = await readJson(family), g = await readJson(genus)
    const reports = [f,g]
    for (const mode of ['all','C-V08','C-V06.3','family']) {
      await selection.selectOption(mode.startsWith('C-') ? 'global' : mode)
      if (mode.startsWith('C-')) await active.selectOption(mode)
      reports.push(await readJson(species))
    }
    const prompts = JSON.parse(await lab.locator('pre').textContent())
    const pair = JSON.parse(await editor.locator('.pair pre').textContent())
    assert.ok(pair.inspected.id)
    assert.ok(!Object.hasOwn(pair,'expected'))
    for (const report of [...reports,prompts,pair]) {
      assert.equal(report.expectedSpecies?.englishName ?? null,name)
      if (report.officialRankings) {
        assert.equal(report.comparison.expectedSpecies?.englishName ?? null,name)
        // Both complete ranking arrays remain in the digest. The comparison repeats the evaluation labels.
        delete report.comparison
      }
      delete report.expectedSpecies
      // Only evaluation annotations may vary with ground truth.
      for (const summary of report.summaries ?? []) {
        delete summary.correct
        delete summary.status
      }
    }
    assert.deepEqual(reports.slice(0,5).map(r=>r.rows.length),[93,352,623,405,28])
    const r11 = Number(f.columns.includes('R11 priority-expanded'))
    assert.equal(g.columns.includes('R11 priority-expanded'),Boolean(r11))
    assert.deepEqual(reports.slice(0,3).map(r=>r.columns.length),[13+r11,9+r11,3])
    assert.ok(reports[5].rows.length)
    if (!baseline.size) verifyVectorScores(f,g,reports[2],prompts.results)
    reports.forEach((r,i)=>identical(r.title + i,r))
    identical('inspection',pair)
    identical('lab',prompts)
    assert.deepEqual(await page.evaluate(()=>window.vector),image)
    assert.equal(await page.evaluate(()=>window.images),1)
    assert.equal(texts,1)
    console.log(name ?? 'Unlabelled', reports[5].settings.family, reports[5].rows.length, digest(reports))
  }
  assert.deepEqual(errors,[])
  console.log('Four states identical. One identification with two transforms, one initial text batch.')
} finally {
  await browser.close()
  await server.close()
}
