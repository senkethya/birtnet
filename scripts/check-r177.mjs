/* global window, Worker, console */
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const photos = JSON.parse(execFileSync('tools/ai/.venv/Scripts/python.exe',['-X','utf8','-c',`
import csv,json,pathlib
root=pathlib.Path('D:/birdnet-photos')
rows=[r for r in csv.DictReader(open('tools/ai/outputs/r17.5/cases.csv',encoding='utf-8-sig')) if r['population']=='current' and r['uuid'] and (root/r['photo']).exists()]
def fixture(g):
 return str(root/min((r for r in rows if g<.02 or (r['expected']=='Collared Owlet' and r['BioCLIP']!=r['expected'])),key=lambda r:abs(float(r['margin'])-g))['photo'])
print(json.dumps(list(map(fixture,[.004,.0125,.0175,.073]))))
`]))
const server = await createServer({ server:{ host:'127.0.0.1',port:5198,watch:null } })
await server.listen()
const browser = await chromium.launchPersistentContext('', { channel:'chrome' })
try {
  const page = await browser.newPage()
  page.setDefaultTimeout(30000)
  page.on('pageerror',e=>console.log(e.message))
  await page.addInitScript(()=>{
    window.Worker=class extends Worker {
      constructor(...args){
        super(...args)
        this.addEventListener('message',({data})=>{ if(data.type==='result') { window.latest=data; window.runs=(window.runs??0)+1 } })
      }
    }
  })
  const results=[]
  const section=page.locator('.birdnet-panel .research-block').last()
  async function report(){
    const save=page.waitForEvent('download')
    await section.getByText('Export JSON',{exact:true}).click()
    return JSON.parse(readFileSync(await (await save).path(),'utf8'))
  }
  for(const research of [false,true]){
    await page.goto(server.resolvedUrls.local[0]+(research?'research/identify':''))
    if(!research) await page.locator('.model-actions .primary').click()
    await page.locator('[data-status=installed]').waitFor({state:'attached',timeout:240000})
    if(!research) assert.equal(await page.locator('.scope, .settings select, .settings .check:not(.gpu)').count(),0)
    const panel=page.locator('.prediction-reliability')
    for(let i=0;i<5;i++){
      if(i===4){
        await page.getByRole('button',{name:'Crop photo'}).click()
        await page.locator('.crop-handle.se').press('Shift+ArrowLeft')
        await page.getByRole('button',{name:'Apply crop'}).click()
      } else await page.locator('input[type=file][accept^="image/"]').first().setInputFiles(photos[i])
      await page.evaluate(()=>{window.latest=null})
      await page.locator('.identify').click()
      await page.waitForFunction(()=>window.latest)
      if(research){
        const scope=page.getByLabel('Official scope')
        if(i===0){
          await panel.waitFor()
          assert.equal(await scope.inputValue(),'baseline')
          assert.equal((await report()).bioClipReliability.calibrationApplicable,true)
          await scope.selectOption('all')
        }
        await panel.waitFor()
        if(!await panel.evaluate(el=>el.open)) await panel.locator('summary').click()
      }
      const result=research?await report():await page.evaluate(()=>window.latest)
      const r=result.bioClipReliability
      const top=research?result.officialRankings.species.rows.map(h=>[h.id,h.cosine]):result.matches.map(h=>[h.id,h.score])
      console.log(research,i,r?.classification,r?.winningGap,top[0][0])
      assert.equal(r.winningGap,top[0][1]-top[1][1])
      assert.equal(r.calibrationApplicable,false)
      assert.equal(top.length,711)
      assert.equal(new Set(top.map(t=>t[0])).size,711)
      if(i<4 && research) assert.equal(r.classification,results[i].r.classification)
      if(i===3 && !research) assert.notEqual(result.matches[0].englishName,'Collared Owlet')
      if(i===4) assert.notEqual(r.winningGap,results[3].r.winningGap)
      if(research) assert.deepEqual({r,top},results[i])
      else results.push({r,top})
      const badge=page.locator('.reliability')
      assert.match(await badge.innerText(),/does not guarantee/)
      if(!research){
        assert.ok(result.matches.some(m=>m.occurrenceStatus==='POTENTIAL'))
        assert.ok(result.matches.every((m,j)=>Number.isFinite(m.score) && (!j || result.matches[j-1].score>=m.score)))
        const items=page.locator('.compare')
        const more=page.locator('.more-matches')
        const info=page.locator('.selected-info')
        assert.equal(await items.count(),2)
        assert.equal(await items.first().getAttribute('aria-pressed'),'true')
        assert.ok((await info.innerText()).includes(result.matches[0].englishName))
        assert.ok((await badge.innerText()).includes(String(r.winningGap)))
        assert.match(await badge.innerText(),/Not yet validated for the full catalogue/)
        const runs=await page.evaluate(()=>window.runs)
        await more.press('Enter')
        assert.equal(await items.count(),5)
        await more.press('Space')
        assert.equal(await items.count(),10)
        assert.equal(await more.innerText(),'Show less')
        for(const j of [0,1,9]){
          await items.nth(j).press('Enter')
          const bird=result.matches[j]
          assert.ok((await info.innerText()).includes(bird.englishName))
          assert.equal(await info.locator('a').getAttribute('href'),'#directory/'+bird.id)
          assert.equal(await page.locator('.suggestions li:first-child .reliability').count(),1)
          assert.equal(await badge.count(),1)
          const ref=page.locator('.reference .photo-preview img')
          if(await ref.count()){
            assert.equal(await ref.getAttribute('alt'),bird.englishName)
            assert.ok(await page.locator('.reference .credit').innerText())
            console.log('reference and credit',j)
          } else {
            assert.ok(await page.locator('.reference .empty').count())
            assert.match(await page.locator('.reference .empty').innerText(),/No photograph/)
          }
        }
        await more.press('Enter')
        assert.equal(await items.count(),2)
        assert.equal(await items.first().getAttribute('aria-pressed'),'true')
        if(i<4) {
          await more.click()
          await items.nth(3).click()
        }
        assert.equal(await page.evaluate(()=>window.runs),runs)
      }
      if(i===3){
        await page.setViewportSize({width:375,height:800})
        await page.locator('select:has(option[value=dark])').selectOption('dark')
        await page.locator('.language').click()
        if(!research){
          for(const width of [360,768,1280,375]){
            await page.setViewportSize({width,height:850})
            const left=await page.locator('.picker').boundingBox()
            const right=await page.locator('.reference .gallery').boundingBox()
            assert.ok(left.x+left.width<=right.x && right.x+right.width<=width)
            assert.ok((await page.locator('.results').boundingBox()).y>=right.y+right.height)
            assert.ok((await page.locator('.selected-info').boundingBox()).y<left.y)
          }
        }
        assert.match(await badge.innerText(),/ខ្ពស់/)
        assert.ok(await badge.evaluate(el=>el.scrollWidth<=el.clientWidth && el.getBoundingClientRect().right<=375))
        await page.locator('.language').click()
        await page.locator('select:has(option[value=dark])').selectOption('light')
        await page.setViewportSize({width:1280,height:900})
      }
    }
    if(research){
      await page.getByLabel('Correct Photo Species').fill('Blue Pitta')
      await page.locator('.research-context .pair-options button').filter({hasText:'Blue Pitta'}).first().click()
      assert.deepEqual((await report()).bioClipReliability,results[4].r)
      await page.getByText('Record comparison',{exact:true}).click()
      assert.deepEqual(await page.evaluate(()=>JSON.parse(window.localStorage.getItem('birdnet.research.comparisons.v1'))[0].bioClipReliability),results[4].r)
      await page.getByLabel('Official scope').selectOption('potential')
      assert.equal((await report()).bioClipReliability.calibrationApplicable,false)
    }
  }
  console.log('BR-09 and R17.7 verified')
} finally {
  await browser.close()
  await server.close()
}
