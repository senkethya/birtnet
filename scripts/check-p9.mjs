/* global window, Worker, console, localStorage */
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import process from 'node:process'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const server=await createServer({server:{host:'127.0.0.1',port:5199,watch:null}})
await server.listen()
const browser=await chromium.launchPersistentContext('',{channel:'chrome',permissions:['clipboard-read','clipboard-write']})
const page=await browser.newPage()
const helper=page.locator('.p9')
try {
  page.setDefaultTimeout(90000)
  const batches=[]
  page.on('request',r=>{if(r.url().endsWith('/_research/prompts')) batches.push(r.postDataJSON())})
  page.on('pageerror',e=>console.log(e.message))
  await page.addInitScript(()=>{
    window.runs=0
    window.Worker=class extends Worker {
      constructor(...args){
        super(...args)
        this.addEventListener('message',({data})=>{if(data.type==='result') window.runs++})
      }
    }
  })
  await page.goto(server.resolvedUrls.local[0]+'research/identify')
  await page.locator('.model-actions .primary').click()
  await page.locator('[data-status=installed]').waitFor({state:'attached',timeout:240000})
  await page.locator('.picker input[type=file]').setInputFiles(process.argv[2])
  for(const crop of [false,true]){
    if(crop){
      await page.getByRole('button',{name:'Crop photo'}).click()
      await page.locator('.crop-handle.se').press('Shift+ArrowLeft')
      await page.getByRole('button',{name:'Apply crop'}).click()
    }
    await page.locator('.identify').click()
    await page.locator('.official-panel tbody tr').first().waitFor()
    if(!await helper.evaluate(el=>el.open)) await helper.locator(':scope > summary').click()
    await helper.locator('.p9-row').nth(4).waitFor({timeout:120000})
    const official=page.locator('.official-panel tbody tr:nth-child(-n+5) td:nth-child(3)')
    const scores=await official.allTextContents()
    const matrix=helper.locator('.bn-selection tbody')
    await matrix.waitFor()
    assert.equal(await matrix.locator('tr').count(),14)
    const before=await matrix.innerText()
    const table=helper.locator('table[aria-label="P9 shortlist"] tbody')
    const order=await helper.locator('.bn-item').evaluateAll(items=>items.map(i=>i.dataset.id))
    assert.deepEqual(order.slice(0,5).sort(),order.slice(5).sort())
    assert.equal(batches.length,crop?2:1)
    assert.equal(batches[0].length,18)
    const frozen=await table.innerText()
    console.log(crop?'Crop':'Original',batches.map(batch=>batch.length))
    assert.deepEqual(await table.locator('td:nth-child(3)').evaluateAll(cells=>cells.map(c=>Number(c.textContent).toFixed(6))),scores)
    assert.match(await helper.innerText(),/2\/5 shortlisted drafts/)
    assert.match(await helper.innerText(),/5\/5 supported/)
    assert.equal(await helper.locator('.p9-row > summary').filter({hasText:'Draft'}).count(),2)
    if(!crop){
      for(const name of ['Blue Pitta','Malaysian Plover']){
        await page.getByLabel('Correct Photo Species').fill(name)
        await page.locator('.research-context .pair-options button').filter({hasText:name}).first().click()
        assert.equal(await table.innerText(),frozen)
        assert.equal(await matrix.innerText(),before)
      }
      const row=helper.locator('.p9-row').first()
      await row.locator(':scope > summary').click()
      await row.locator('.bn-prompts summary').click()
      assert.equal(await row.locator('.bn-prompts code').count(),9)
      await row.getByText('Copy Prompt').first().click()
      await helper.getByText('Copied',{exact:true}).waitFor()
      await row.locator('input').nth(2).fill('')
      await row.getByText('Apply session edit').click()
      await helper.getByText('Session edit applied.').waitFor()
      assert.equal(batches.length,2)
      assert.equal(batches[1].length,6)
      assert.deepEqual(await official.allTextContents(),scores)
      await row.getByText('Restore baseline').click()
      assert.equal(await table.innerText(),frozen)
      await row.locator('.bn-prompts').getByText(/Send to Prompt/).first().click({timeout:5000})
      assert.equal(batches.length,2)
      assert.equal(batches[1].length,6)
      await helper.getByText('Prompt Laboratory: added').waitFor({timeout:5000})
      assert.ok(await page.getByText('Native Prompt Research',{exact:true}).count())
      const scope=page.locator('.official-panel select').first()
      await scope.selectOption('recorded')
      await helper.getByText(/Select an R15.5 scope/).waitFor()
      await page.locator('.official-panel tbody tr').first().waitFor()
      await scope.selectOption('baseline')
      await helper.locator('.p9-row').nth(4).waitFor()
      assert.equal(await table.innerText(),frozen)
    }
    assert.equal(await matrix.innerText(),before)
    await helper.getByText('Save P1–P9 to Evaluation scoreboard').click()
    await helper.getByText('Saved to Evaluation scoreboard').waitFor()
    assert.equal(await page.evaluate(()=>window.runs),crop?2:1)
  }
  await page.setViewportSize({width:375,height:800})
  assert.ok(await helper.evaluate(el=>el.getBoundingClientRect().right<=375))
  assert.ok(await helper.locator('.bn-selection').evaluate(el=>el.getBoundingClientRect().right<=375))
  await page.reload()
  const records=await page.evaluate(()=>JSON.parse(localStorage.getItem('birdnet.research.comparisons.v1')))
  assert.equal(records.length,2)
  for(const r of records){
    assert.equal(r.official.population.length,625)
    assert.deepEqual(r.decision.original,r.official.population.slice(0,5))
    assert.deepEqual([...r.decision.final].sort(),[...r.decision.original].sort())
    assert.ok(r.decision.complete && r.current.complete)
    for(const [i,c] of r.decision.candidates.entries()){
      assert.equal(c.prompts.length,9)
      assert.equal(c.prompts[8].cosine,r.current.rows[i].p9)
      assert.equal(c.prompts.filter(p=>p.cosine!==null).length,9)
    }
    assert.deepEqual(r.current.rows.map(x=>x.id),r.official.population.slice(0,5))
    assert.deepEqual(r.current.rows.map(x=>x.cosine),r.official.cosines.slice(0,5))
  }
  assert.ok(records[0].crop && !records[1].crop)
  assert.equal(records[0].sourceId,records[1].sourceId)
  assert.equal(records[1].expectedSpecies.englishName,'Malaysian Plover')
  for(const format of ['JSON','CSV']){
    const btn=page.getByRole('button',{name:'P9 '+format,includeHidden:true})
    await btn.first().waitFor({state:'attached',timeout:12000})
    await btn.first().evaluate(b=>{for(let p=b.parentElement;p;p=p.parentElement) if(p.tagName==='DETAILS') p.open=true})
    const download=page.waitForEvent('download')
    await btn.first().click()
    const text=await readFile(await (await download).path(),'utf8')
    if(format==='JSON') assert.deepEqual(JSON.parse(text),records)
    else {
      assert.equal(text.split('\r\n').length,21)
      assert.ok(text.includes('P1_cosine') && text.includes('methodVotes') && text.includes('P9_tokens'))
    }
  }
  console.log('P9 checks passed')
} catch(e){
  console.log(await helper.allInnerTexts().then(t=>t.join('').slice(0,600)))
  throw e
} finally {
  await browser.close()
  await server.close()
}