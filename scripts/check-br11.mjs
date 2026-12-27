/* global console, document, window */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const {species,version} = JSON.parse(readFileSync('data/species-knowledge/V1.0.0-alpha.2/species.json','utf8'))
const sample = ['Common Kingfisher','Banded Kingfisher','Blue-eared Kingfisher','Pied Avocet',
  'Asian Brown Flycatcher','Lesser Whistling-Duck'].map(name => species.find(b => b.englishName === name))
const server = await createServer({ server:{host:'127.0.0.1',port:5199,watch:null} })
await server.listen()
let browser
try {
  browser = await chromium.launch({channel:'chrome'})
  const page = await browser.newPage()
  page.setDefaultTimeout(30000)
  page.setDefaultNavigationTimeout(60000)
  const url = server.resolvedUrls.local[0]
  const errors = []
  page.on('pageerror',e=>{ errors.push(e.message); console.error(e.message) })
  page.on('response',r=>{ if(r.status()>=400) console.error(r.status(), r.url()) })
  await page.route('**/favicon.ico',route => route.fulfill({status:204}))
  page.on('request',r=>{if (/encoder\.onnx|\.f32|_research/.test(r.url())) errors.push(r.url())})
  async function fits() {
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth),page.url())
  }
  const account = page.locator('.account')
  const title = page.locator('.identity h1')
  for (const [i,bird] of sample.entries()) {
    await page.goto(url+'#directory/'+bird.id)
    await title.filter({hasText:bird.englishName}).waitFor().catch(async e=>{
      console.error((await page.locator('body').innerText()).slice(0,400)); throw e
    })
    await account.locator('.'+bird.human.fullSpeciesAccountStatus).waitFor()
    assert.ok((await account.innerText()).includes(bird.human.description))
    if (i===0) {
      await page.locator('nav select').selectOption('light')
      assert.ok(await account.locator('a[href^="https:"]').count() > 0)
      await account.locator('.review-pair a').first().click()
      await title.filter({hasText:sample[2].englishName}).waitFor()
    }
    if (i===2) {
      await page.setViewportSize({width:360,height:780})
      await page.locator('nav select').selectOption('dark')
      await page.locator('.language').click()
      await account.getByText('English',{exact:true}).waitFor()
    }
    if (i===3) assert.match(await page.locator('.identity').innerText(),/ជើងទៀនចំពុះង/)
    await fits()
  }
  await page.goto(url+'#review')
  await page.locator('.review-list').waitFor()
  await fits()
  await page.locator('.language').click()
  const picker = page.locator('.review-filters select')
  const king = sample[0]
  const genus = alphaGenus(king.genusId)
  function alphaGenus(id) {
    const file = 'data/species-knowledge/V1.0.0-alpha.2/species.json'
    return JSON.parse(readFileSync(file,'utf8')).taxonomy.genera.find(g=>g.id === id)
  }
  await picker.nth(0).selectOption(genus.familyId)
  assert.equal(await page.locator('.review-list button').count(),12)
  await picker.nth(1).selectOption(genus.id)
  assert.equal(await page.locator('.review-list button').count(),3)
  await picker.nth(0).selectOption('')
  const status = page.getByLabel('Account status')
  for (const [key,n] of Object.entries({owner_reviewed_account:6,reference_checked_draft:6,
    compiled_existing_source_informed_draft:14,compiled_existing_unverified_draft:685})) {
    await status.selectOption(key)
    assert.equal(await page.locator('.review-list button').count(),n)
  }
  await status.selectOption('')
  await page.getByLabel('Missing section').selectOption('voice')
  assert.equal(await page.locator('.review-list button').count(),704)
  await page.getByLabel('Missing section').selectOption('')
  await page.locator('.review input[type=search]').fill('Common Kingfisher')
  await page.getByLabel('Field to review').selectOption('description')
  await page.getByLabel('Suggested correction').fill('<b>test</b>')
  await page.getByLabel('Review notes').fill('Local test')
  await page.locator('input[name=later]').check()
  await page.getByText('Save draft locally').click()
  await page.getByText('Saved locally').waitFor()
  await page.reload()
  await page.locator('.review-filters input[type=checkbox]').check()
  await page.getByLabel('Field to review').selectOption('description')
  assert.equal(await page.getByLabel('Suggested correction').inputValue(),'<b>test</b>')
  const download = page.waitForEvent('download')
  await page.getByText('Export feedback',{exact:false}).click()
  const rows = JSON.parse(readFileSync(await (await download).path(),'utf8'))
  assert.deepEqual(rows,[{speciesId:sample[0].id,field:'description',proposedValue:'<b>test</b>',
    originalValue:sample[0].human.description,reviewNotes:'Local test',later:true,datasetVersion:version}])
  // Fixed display fixtures only. No photograph, model or recognition run.
  const matches = [...sample,...species.slice(10,14)].map(({id,englishName,scientificName,occurrenceStatus},i)=>
    ({id,englishName,scientificName,occurrenceStatus,score:0.8-i/100}))
  await page.route('**/app/runtime.ts*',async route=>{
    const response = await route.fetch()
    await route.fulfill({response,body:await response.text()+'\ninitial.result='+JSON.stringify({matches})+';'})
  })
  await page.goto(url+'#identify')
  await page.reload()
  const buttons = page.locator('button.compare')
  await buttons.first().waitFor()
  await account.getByText(sample[0].human.identificationTips[0].whatToLookFor).waitFor()
  await buttons.nth(1).click()
  await account.getByText(sample[1].human.identificationTips[0].whatToLookFor).waitFor()
  for (const n of [2,5,10]) {
    assert.deepEqual(await buttons.evaluateAll(nodes=>nodes.map(b=>b.getAttribute('aria-label'))),
      matches.slice(0,n).map(b=>'Compare '+b.englishName))
    await fits()
    if (n!==10) await page.locator('.more-matches').click()
  }
  assert.deepEqual(errors,[])
  console.log('BR-11.3 passed: six detail views, comparison, filters, feedback reload/export and fixed Identify order')
} finally {
  await browser?.close()
  await server.close()
}