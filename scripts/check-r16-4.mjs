/* global window, document */
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import console from 'node:console'

const photo = JSON.parse(readFileSync('tools/ai/outputs/r12/private/reference.json'))[0]
const server = await createServer({ server:{ host:'127.0.0.1', port:5198, watch:null } })
await server.listen()
const browser = await chromium.launchPersistentContext('',{channel:'chrome'})
try {
  const page = await browser.newPage()
  const errors = []
  let encodes = 0
  page.on('pageerror', e => { console.log(e.message); errors.push(e.message) })
  page.on('request', req => { if (req.url().endsWith('/_research/prompts')) encodes++ })
  page.setDefaultTimeout(30000)
  await page.addInitScript(() => {
    window.images = 0
    window.Worker = class extends window.Worker {
      constructor(...args) {
        super(...args)
        this.addEventListener('message',({data}) => {
          if (data.type === 'result') window.images++
        })
      }
    }
  })
  await page.goto(server.resolvedUrls.local[0]+'research/identify')
  await page.getByRole('button',{name:/^Install model/}).click({timeout:90000}).catch(async error => {
    console.log((await page.locator('body').innerText()).slice(0,400))
    throw error
  })
  console.log('Installing in temporary profile')
  await page.locator('[data-status=installed]').waitFor({timeout:60000})
  await page.locator('input[type=file][accept^="image/"]').setInputFiles(photo.path)
  await page.getByRole('button',{name:'Crop photo'}).click()
  await page.locator('.crop-handle.nw').press('Shift+ArrowRight')
  await page.getByRole('button',{name:'Apply crop'}).click()
  await page.locator('button.identify').click()
  await page.locator('[data-status=ready]').waitFor({timeout:60000})
  console.log('Crop identified')
  const panel = page.locator('.native')
  await panel.locator('summary').first().click()
  await panel.getByText('Native JSON input and results').click()
  const output = panel.getByLabel('Native JSON results')
  const snapshot = async () => JSON.parse(await output.inputValue())
  const preset = panel.getByLabel('R16.3 preset')
  for (let i=0;i<6;i++) {
    await preset.selectOption(String(i))
    const {results} = await snapshot()
    assert.ok(results.every(r => r.result.rank && r.result.rival.cosine === results[0].result.rival.cosine))
  }
  const scope = panel.getByLabel('Native scope')
  await scope.selectOption('Recorded Cambodia')
  assert.equal((await snapshot()).candidates.length,625)
  await scope.selectOption('Official Top-10')
  assert.equal((await snapshot()).candidates.length,10)
  await scope.selectOption('Same genus')
  assert.ok((await snapshot()).candidates.length)
  await scope.selectOption('Manual')
  const target = (await snapshot()).target
  await panel.locator('select[multiple]').selectOption([target])
  assert.equal((await snapshot()).results[0].result.rival,null)
  await scope.selectOption('Same family')
  const before = await snapshot()
  assert.ok(before.crop?.x > 0)
  for (const name of ['Banded Kingfisher','Blue Pitta']) {
    await page.getByLabel('Correct Photo Species').fill(name)
    await page.locator('.research-context .pair-options button').filter({hasText:name}).first().click()
    const now = await snapshot()
    assert.deepEqual(now.results,before.results)
    assert.deepEqual(now.candidates,before.candidates)
    assert.equal(now.expectedInScope,name === 'Blue Pitta')
  }
  assert.equal(encodes,0)
  await panel.getByText('Send both to Prompt Laboratory',{exact:true}).click()
  await page.locator('[data-prompt-id]').last().waitFor()
  assert.match(await page.locator('[data-prompt-id]').nth(-2).inputValue(),/Blue Pitta/)
  await panel.getByLabel('BN-1 prompt').fill(before.prompts[0]+' ')
  assert.equal((await snapshot()).results[2].result,null)
  await panel.getByText('Evaluate BN-1',{exact:true}).click()
  await page.waitForFunction(() => JSON.parse(document.querySelector('[aria-label="Native JSON results"]').value)
    .results[2].result !== null, null, { timeout:180000 })
  const edited = await snapshot()
  assert.equal(edited.results[2].result.rival.cosine,before.results[0].result.rival.cosine)
  assert.equal(encodes,1)
  await panel.getByText('Save native comparison').click()
  assert.ok((await page.locator('.scoreboard').textContent()).includes(edited.nativeTarget))
  const input = panel.getByLabel(/JSON input ·/)
  await input.fill('{')
  await panel.getByText('Load native JSON').click()
  assert.deepEqual(await snapshot(),edited)
  await input.fill(JSON.stringify(before))
  await panel.getByText('Load native JSON').click()
  assert.deepEqual((await snapshot()).results,before.results)
  for (const width of [375,1320]) {
    await page.setViewportSize({width,height:850})
    assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth+1))
  }
  assert.equal(await page.evaluate(() => window.images),1)
  await page.reload()
  await page.locator('.scoreboard').waitFor({state:'attached'})
  assert.ok((await page.locator('.scoreboard').textContent()).includes(edited.nativeTarget))
  assert.deepEqual(errors,[])
  console.log('Six presets, five scopes, metadata independence, editing, lab, history, JSON, mobile and desktop passed.')
} finally {
  await browser.close()
  await server.close()
}
