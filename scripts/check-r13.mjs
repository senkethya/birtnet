/* global window, document */
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import console from 'node:console'
import { createHash } from 'node:crypto'

const read = path => JSON.parse(readFileSync(path))
const photo = read('tools/ai/outputs/r12/private/reference.json')[0]
const server = await createServer({ server:{ host:'127.0.0.1', port:5199, watch:null } })
await server.listen()
const browser = await chromium.launchPersistentContext('',{channel:'chrome', permissions:['clipboard-read','clipboard-write']})
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror',e => {console.log(e.message); errors.push(e.message)})

  page.on('request',req => { if (req.method() !== 'GET') errors.push(req.method()) })
  page.setDefaultTimeout(120000)
  await page.addInitScript(() => {
    window.images = 0
    window.Worker = class extends window.Worker {
      constructor(...args) {
        super(...args)
        this.addEventListener('message',({data}) => {
          if (data.type === 'result') {
            window.images++
            window.features = [Array.from(data.image),Array.from(data.treeImage)]
          }
        })
      }
    }
  })
  await page.goto(server.resolvedUrls.local[0] + 'research/identify')
  console.log('Loading')
  await page.getByRole('button',{name:/^Install model/}).click({timeout:15000})
  console.log('Installing')
  await page.locator('[data-status=installed],.runtime [role=alert]').first().waitFor({timeout:45000})
  assert.equal(await page.locator('.runtime [role=alert]').count(),0)
  await page.getByText(/^Installed/).first().waitFor()
  await page.locator('input[type=file][accept^="image/"]').setInputFiles(photo.path)
  await page.locator('button.identify').click()
  console.log('Submitted')
  await page.locator('[data-status=ready]').waitFor({timeout:30000})
  console.log('Ready')
  const scope = page.getByLabel('Official scope')
  const section = page.locator('.birdnet-panel .research-block').last()
  async function report() {
    const save = page.waitForEvent('download')
    await section.getByText('Export JSON',{exact:true}).click()
    return read(await (await save).path())
  }
  await page.locator('.official-panel tbody tr').first().waitFor({timeout:15000})
  console.log("Ranked")
  const features = await page.evaluate(() => window.features)
  assert.notDeepEqual(features[0],features[1])
  assert.equal(await scope.inputValue(),'baseline')
  const frozen = await report()
  const members = frozen.officialRankings.species.rows
  assert.equal(members.length,625)
  assert.equal(members.filter(r=>r.source==='generated_canonical').length,24)
  assert.ok(!members.some(r=>r.id==='843a6303-2035-4e5f-a724-cfe2e1df3eb9'))
  assert.ok(members.some(r=>r.source==='VERIFIED_SYNONYM'))
  await scope.selectOption('recorded')
  await page.locator('.official-panel tbody tr').nth(541).waitFor()
  await page.waitForFunction(()=>document.querySelectorAll('.official-panel tbody tr').length===542)
  const initial = await report()
  assert.equal(initial.officialRankings.species.count,542)
  for (const level of ['species','family','order','genus']) {
    const rows = initial.officialRankings[level].rows
    photo.wasm[level].forEach((row,i) => {
      assert.equal(row[level],rows[i].name)
      assert.ok(Math.abs(row.score-rows[i].probability)<1e-4)
    })
  }
  console.log('R12 reference matched')
  await scope.selectOption('baseline')
  await page.locator('.official-panel tbody tr').nth(624).waitFor()
  assert.deepEqual((await report()).officialRankings,frozen.officialRankings)
  const label = page.getByLabel('Correct Photo Species')
  let baseline
  for (const name of [null,'Banded Kingfisher','Blue Pitta',null]) {
    if (name) {
      await label.fill(name)
      await page.locator('.research-context .pair-options button').filter({hasText:name}).first().click()
    } else if (baseline) await page.locator('.research-context').getByText('Clear',{exact:true}).click()
    const r = await report()
    assert.equal(r.comparison.expectedSpecies?.englishName ?? null,name)
    const digest = createHash('sha256').update(JSON.stringify([r.rows,r.selection,r.officialRankings])).digest('hex')
    baseline ??= digest
    assert.equal(digest,baseline)
  }
  await scope.selectOption('catalogue')
  await page.waitForFunction(()=>document.querySelectorAll('.official-panel tbody tr').length===604)
  assert.equal((await report()).officialRankings.species.count,604)
  await scope.selectOption('matched')
  const matched = await report()
  assert.deepEqual(matched.rows.map(r => r.id).sort(),matched.officialRankings.species.rows.map(r => r.id).sort())
  console.log('Matched',matched.rows.length)
  await page.getByText('Record comparison',{exact:true}).click()
  assert.match(await page.locator('.scoreboard').textContent(),/Official BioCLIP × BirdNet \(1\)/)
  await section.getByText('Copy Markdown',{exact:true}).click()
  await section.getByText('Copied',{exact:true}).waitFor()
  const csv = page.waitForEvent('download')
  await section.getByText('Export CSV',{exact:true}).click()
  assert.match(readFileSync(await (await csv).path(),'utf8'),/Official Softmax/)
  for (const width of [375,1320]) {
    await page.setViewportSize({width,height:850})
    assert.equal(await page.evaluate(() => document.body.scrollWidth),width)
  }
  await scope.selectOption('global')
  await page.locator('.tree-summary').getByText(/867455/).first().waitFor()
  const global = await report()
  assert.equal(global.officialRankings.species.count,867455)
  const top = global.officialRankings.species.rows[0].name
  assert.equal(top,read('tools/ai/outputs/r12/private/global.json').species[0].species)
  console.log('Global',top)
  await scope.selectOption('recorded')
  await page.getByLabel('Official ranking').selectOption('family')
  await page.locator('.official-panel th button').last().click()
  await page.locator('.official-panel th button').last().click()
  assert.deepEqual((await report()).officialRankings,initial.officialRankings)
  assert.equal(await page.evaluate(() => window.images),1)
  assert.deepEqual(await page.evaluate(() => window.features),features)
  assert.deepEqual(errors,[])
  console.log('Comparison, independence, exports, scoreboard and layouts passed')
} finally {
  await browser.close()
  await server.close()
}
