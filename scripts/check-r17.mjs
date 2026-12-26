/* global window, fetch, Worker, console */
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import process from 'node:process'
import assert from 'node:assert/strict'

const server = await createServer({ server: { host:'127.0.0.1', port:5198, watch:null } })
await server.listen()
const browser = await chromium.launchPersistentContext('', { channel:'chrome' })
try {
  const windowRef = new Map()
  const page = await browser.newPage()
  page.setDefaultTimeout(120000)
  page.on('requestfailed',r=>console.log(r.url().slice(-50),r.failure()))
  page.on('pageerror',e=>console.log(e.message))
  await page.addInitScript(() => {
    window.Worker = class extends Worker {
      constructor(...args) {
        super(...args)
        this.addEventListener('message', ({data}) => {
          if (data.type === 'result') window.latest = data
        })
      }
    }
  })
  await page.goto(server.resolvedUrls.local[0])
  await page.locator('.model-actions .primary').click()
  await page.locator('[data-status=installed]').or(page.locator('.runtime [role=alert]')).waitFor({state:'attached',timeout:240000})
  console.log(await page.locator('.runtime').innerText())
  assert.equal(await page.locator('.runtime [role=alert]').count(),0)
  await page.locator('input[type=file]').first().setInputFiles(process.argv[2])
  for (const crop of [false,true]) {
    if (crop) {
      await page.getByRole('button',{name:'Crop photo'}).click()
      await page.locator('.crop-handle.se').press('Shift+ArrowLeft')
      await page.getByRole('button',{name:'Apply crop'}).click()
    }
    for (const scope of ['recorded','potential','all']) {
      await page.locator('.scope select').selectOption(scope)
      await page.evaluate(()=>{window.latest=null})
      await page.locator('.identify').click()
      await page.waitForFunction(()=>window.latest)
      const result = await page.evaluate(()=>window.latest.matches.map(r=>[r.id,r.score,r.probability]))
      console.log(scope,crop,result.length)
      if (!windowRef.has(scope)) windowRef.set(scope,[])
      windowRef.get(scope).push(result)
    }
  }
  await page.goto(server.resolvedUrls.local[0]+'research/identify')
  await page.locator('[data-status=installed]').or(page.locator('.runtime [role=alert]')).waitFor({state:'attached',timeout:240000})
  console.log(await page.locator('.runtime').innerText())
  assert.equal(await page.locator('.runtime [role=alert]').count(),0)
  await page.locator('.picker input[type=file]').setInputFiles(process.argv[2])
  for (const crop of [false,true]) {
    if (crop) {
      await page.getByRole('button',{name:'Crop photo'}).click()
      await page.locator('.crop-handle.se').press('Shift+ArrowLeft')
      await page.getByRole('button',{name:'Apply crop'}).click()
    }
    await page.evaluate(()=>{window.latest=null})
    await page.locator('.identify').click()
    await page.waitForFunction(()=>window.latest?.treeImage)
    for (const scope of ['recorded','potential','all']) {
      await page.locator('.official-panel select').first().selectOption(scope==='recorded'?'baseline':scope)
      const actual = await page.evaluate(async scope=>{
        const {localTree}=await import('/src/infrastructure/useTree.ts')
        const {inScope}=await import('/src/modules/identification/official.ts')
        const pack=await (await fetch('/_research/tree/baseline.json')).json()
        const vectors=new Float32Array(await (await fetch('/_research/tree/baseline.f32')).arrayBuffer())
        const scores=new Map(pack.rows.map((r,i)=>[r.id,window.latest.treeImage.reduce((s,x,j)=>s+x*vectors[i*768+j],0)]))
        const ranking=localTree(pack.rows.filter(r=>inScope(r.policy,scope)),scores,new Map(),pack.scale)
        return ranking.species.rows.slice(0,5).map(r=>[r.id,r.cosine,r.probability])
      },scope)
      const expected = windowRef.get(scope)[Number(crop)]
      assert.deepEqual(actual.map(row=>row.slice(0,2)),expected.map(row=>row.slice(0,2)))
      const delta = Math.max(...actual.map((row,i)=>Math.abs(row[2]-expected[i][2])))
      assert.ok(delta<1e-12)
      await page.locator('.official-panel tbody tr').first().waitFor()
      assert.deepEqual(await page.locator('.official-panel tbody tr:nth-child(-n+5) td:nth-child(3)').allTextContents(),
        expected.map(row=>row[1].toFixed(6)))
      console.log('Exact Top-5 cosine parity',scope,crop?'crop':'original','softmax delta',delta)
    }
  }
} finally {
  await browser.close()
  await server.close()
}
