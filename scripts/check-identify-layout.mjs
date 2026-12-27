/* global console, document, window */
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const server = await createServer({server:{host:'127.0.0.1',port:5204,watch:null}})
await server.listen()
const base = server.resolvedUrls.local[0]
const output = 'tools/ai/outputs/identify-crop-dialog'
let browser
try {
  browser = await chromium.launch({channel:'chrome'})
  const page = await browser.newPage({viewport:{width:1366,height:940}})
  page.setDefaultTimeout(20000)
  page.setDefaultNavigationTimeout(60000)
  const errors = []
  page.on('pageerror',e=>{console.error(e.message); errors.push(e.message)})
  const birds = await (await page.request.get(base+'directory/birds.json')).json()
  const names = ['Common Kingfisher','Blue-eared Kingfisher','Banded Kingfisher','Pied Avocet',
    'Asian Brown Flycatcher','Pied Kingfisher','Collared Kingfisher','Crested Kingfisher',
    'Stork-billed Kingfisher','Ruddy Kingfisher']
  const selected = names.map(name=>birds.find(b=>b.englishName===name))
  const matches = selected.map(({id,englishName,scientificName,khmerName,occurrence},i)=>({
    id,englishName,scientificName,khmerName,occurrenceStatus:occurrence,score:(525-i*16)/1000,
  }))
  const { reliability } = await server.ssrLoadModule('/src/modules/identification/reliability.ts')
  const result = {matches, bioClipReliability:reliability(matches.map(m=>m.score),false,'fixture')}
  // Inject display fixtures only in this browser. No model installation or inference.
  await page.route('**/app/runtime.ts*',async route=>{
    const response = await route.fetch()
    await route.fulfill({response,body:await response.text()+
      '\nRuntime.prototype.identify=function(){window.runs=(window.runs||0)+1;this.publish({status:"loading",provider:"wasm"});window.advance=()=>{this.publish({status:"running",provider:"wasm"});window.advance=()=>this.publish({status:"ready",provider:"wasm",result:'+JSON.stringify(result)+'})}}'})
  })
  await page.route('**/infrastructure/installer.ts*',async route=>{
    const response = await route.fetch()
    await route.fulfill({response,body:await response.text()+
      '\nObject.assign(initialInstall,{phase:undefined,installed:{protocol:3},coverage:{all:{count:711}}});Installer.prototype.inspect=function(){}'})
  })
  // Synthetic portrait and square references exercise geometry without changing any assets.
  const examples = new Map()
  function fixture(bird,width,height) {
    const file = String(examples.size+1).repeat(64)+'.webp'
    examples.set(file,[width,height])
    bird.gallery = [{id:bird.id,preview:file,thumbnail:file,large:file,
      rights:{photographer:'Layout fixture',copyright:'Test',license:'Test'}}]
    bird.thumbnail = file
  }
  fixture(selected[2],360,640)
  fixture(selected[3],480,480)
  selected[3].gallery.push(selected[2].gallery[0])
  selected[4].gallery = []
  delete selected[4].thumbnail
  if (selected[0].gallery.length < 2) {
    fixture(selected[0],800,533)
    selected[0].gallery.push(selected[2].gallery[0])
  }
  await page.route('**/directory/birds.json', route=>route.fulfill({json:birds}))
  await page.route('**/directory/*.webp', route=>{
    const size = examples.get(route.request().url().split('/').pop())
    if (!size) return route.continue()
    return route.fulfill({contentType:'image/svg+xml',body:
      '<svg xmlns="http://www.w3.org/2000/svg" width="'+size[0]+'" height="'+size[1]+'"><rect width="100%" height="100%" fill="gray"/></svg>'})
  })
  await page.route('**/_editorial/accounts',async route=>{
    const response = await route.fetch()
    const body = await response.json()
    // The supplied accounts all contain tips. Simulate a missing optional section in memory.
    body.accounts[selected[4].id].human.identificationTips = []
    await route.fulfill({response,json:body})
  })
  await page.goto(base)
  await page.locator('.reference-frame').waitFor()
  const shortcuts = page.locator('.photo-actions button')
  assert.equal(await shortcuts.count(),0)
  const initial = await geometry()
  assert.equal(await page.locator('.photo-status').count(),0)
  const second = selected[0].gallery[1].preview
  const input = page.locator('input[type=file]').first()
  if (examples.has(second)) {
    const buffer = await page.locator('.picker').screenshot()
    await input.setInputFiles({name:'layout.png',mimeType:'image/png',buffer})
  } else {
    const buffer = await (await page.request.get(base+'directory/'+second)).body()
    await input.setInputFiles({name:'sample.webp',mimeType:'image/webp',buffer})
  }
  await page.locator('.picker.selected img').waitFor()
  assert.deepEqual(await geometry(),initial)
  const ref = page.locator('.reference .photo-preview')
  const rows = page.locator('.suggestions .compare')
  const more = page.locator('.more-matches')
  const info = page.locator('.selected-info')
  const estimate = page.locator('.estimate')
  async function ready() {
    await info.locator('.selected-description').waitFor()
    await ref.waitFor()
    await page.evaluate(async()=>{
      await document.fonts.ready
      await Promise.all(Array.from(document.querySelectorAll('.reference img,.picker img'), img=>img.decode()))
    })
  }
  async function measure() {
    return page.evaluate(()=>{
      const box = selector=>{
        const {x,y,width,height}=document.querySelector(selector).getBoundingClientRect()
        return [x+window.scrollX,y+window.scrollY,width,height]
      }
      return {upload:box('.picker'),reference:box('.reference .photo-preview'),
        guidance:box('.guidance'), list:document.querySelector('.results') && box('.results').slice(0,2), overflow:document.documentElement.scrollWidth-window.innerWidth}
    })
  }
  async function overlay(multiple) {
    const frame = await page.locator('.reference-frame').boundingBox()
    const bar = await page.locator('.photo-status').boundingBox()
    assert.equal(bar.x,frame.x)
    assert.equal(bar.width,frame.width)
    assert.equal(bar.y+bar.height,frame.y+frame.height)
    assert.ok(bar.height < frame.height/2,JSON.stringify({bar,frame}))
    assert.equal(await page.locator('.photo-count').count(),multiple ? 1 : 0)
    const value = await estimate.boundingBox()
    const button = await page.locator('.estimate-info').boundingBox()
    assert.ok(value.x+value.width <= button.x)
    assert.ok(button.width >= 44 && button.height >= 44)
    for (const selector of ['.photo-prev','.photo-next']) {
      const arrow = multiple ? await page.locator(selector).boundingBox() : null
      if (!multiple) assert.equal(await page.locator(selector).count(),0)
      else {
        assert.equal(arrow.y+arrow.height/2,frame.y+frame.height/2)
        assert.ok(arrow.y+arrow.height<=bar.y)
      }
    }
    if (multiple) {
      const count = await page.locator('.photo-count').boundingBox()
      assert.ok(count.x>=button.x+button.width || count.y>=button.y+button.height)
      console.log('overlay width, height, bottom delta',bar.width,bar.height,bar.y+bar.height-frame.y-frame.height)
    }
  }
  async function geometry() {
    const {upload,reference,guidance,overflow} = await measure()
    assert.equal(overflow,0)
    return {upload,reference,guidance}
  }
  async function checkShortcuts() {
    assert.equal(await shortcuts.count(),2)
    const source = await page.locator('.picker').boundingBox()
    const bar = await page.locator('.photo-actions').boundingBox()
    assert.equal(bar.y+bar.height,source.y+source.height)
    assert.equal(bar.x,source.x)
    assert.equal(bar.width,source.width)
    const identify = await shortcuts.last().boundingBox()
    assert.equal(identify.x+identify.width,bar.x+bar.width-8)
    const background = el=>window.getComputedStyle(el).backgroundColor
    assert.match(await page.locator('.photo-actions').evaluate(background),/^rgba\(/)
    if (await shortcuts.last().isEnabled()) {
      assert.equal(await shortcuts.last().evaluate(background),await page.locator('.guidance').evaluate(background))
      assert.match(await shortcuts.first().evaluate(background),/^rgba\(/)
    }
    const top = page.locator('.comparison-actions button')
    for (const i of [0,1]) {
      const shortcut = shortcuts.nth(i)
      const box = await shortcut.boundingBox()
      assert.ok(box.height>=24 && box.height<=32 && box.width>=24 && box.x>=bar.x && box.x+box.width<=bar.x+bar.width)
      assert.equal(await shortcut.isDisabled(),await top.nth(i===0 ? 1 : 3).isDisabled())
    }
  }
  async function recognize(quick=false) {
    const before = await geometry()
    await checkShortcuts()
    await (quick ? shortcuts.last() : page.locator('.identify')).click()
    for (const phase of ['loading','running']) {
      await page.locator('[data-status='+phase+']').waitFor()
      await checkShortcuts()
      assert.ok(await shortcuts.first().isDisabled() && await shortcuts.last().isDisabled())
      assert.equal(await estimate.count(),0)
      assert.deepEqual(await geometry(),before)
      await page.evaluate(()=>window.advance())
    }
    await ready()
    assert.deepEqual(await geometry(),before)
    console.log('upload, loading, processing, completion',before)
  }
  async function navigation(name) {
    const header = page.locator('header')
    const guide = page.locator('.guidance')
    const height = (await header.boundingBox()).height
    async function visibleBelow(selector) {
      const item = page.locator(selector).first()
      await item.waitFor()
      assert.ok((await item.boundingBox()).y >= height-1,selector)
    }
    async function checkPinned() {
      assert.ok(await page.evaluate(()=>window.scrollY>0))
      assert.equal((await header.boundingBox()).y,0)
      for (const control of ['nav select','.language','.pages a']) {
        assert.ok(await page.locator(control).first().evaluate(el=>{
          const rect = el.getBoundingClientRect()
          return el.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2))
        }))
      }
    }
    const surface = await header.evaluate(el=>window.getComputedStyle(el).backgroundColor)
    assert.ok(['rgb(255, 255, 255)','rgb(21, 21, 21)'].includes(surface))
    const panel = await guide.evaluate(el=>window.getComputedStyle(el).backgroundColor)
    assert.notEqual(panel,surface)
    assert.ok(panel.startsWith('rgb('))
    await guide.evaluate(el=>el.scrollIntoView({block:'start'}))
    await checkPinned()
    await visibleBelow('.guidance')
    await page.screenshot({path:output+'/'+name+'-scrolled.png'})
    await page.locator('nav a[href="#directory"]').click()
    await visibleBelow('.directory h1')
    const link = page.locator('.species-link').nth(14)
    await link.evaluate(el=>el.scrollIntoView({block:'start'}))
    await checkPinned()
    assert.ok((await link.boundingBox()).y >= height-1)
    await link.click()
    await visibleBelow('.directory .back')
    await page.locator('nav a[href="/about"]').click()
    await visibleBelow('.about-page h1')
    await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight))
    await checkPinned()
    await page.locator('nav a[href="/#identify"]').click()
    await visibleBelow('.official-identify h1')
    await ready()
    assert.equal(await rows.count(),2)
    console.log(name,'sticky height',height,'guidance',panel,'navigation passed')
  }
  async function snapshot(name) {
    await ready()
    await page.evaluate(()=>window.scrollTo(0,0))
    mkdirSync(output,{recursive:true})
    await page.screenshot({path:output+'/'+name+'.png',fullPage:true})
    await navigation(name)
  }
  async function verify(mobile) {
    await ready()
    await checkShortcuts()
    const original = await measure()
    console.log(mobile?'mobile':'desktop',original)
    assert.ok(original.overflow<=0)
    assert.deepEqual(original.upload.slice(1),original.reference.slice(1))
    const prediction = await estimate.innerText()
    await overlay(true)
    await page.locator('.estimate-info').click()
    const dialog = page.locator('.estimate-details')
    await page.keyboard.press('ArrowRight')
    assert.equal(await page.locator('.photo-count').innerText(),'1/'+selected[0].gallery.length)
    const details = await dialog.innerText()
    for (const expected of ['Common Kingfisher','0.525','0.509','0.016','17 / 21','80.95%']) assert.ok(details.includes(expected),details)
    await page.keyboard.press('Escape')
    assert.deepEqual(await measure(),original)
    assert.match(prediction,/81\.0%/)
    assert.equal(await rows.count(),2)
    const frame = await ref.elementHandle()
    await more.click()
    assert.equal(await rows.count(),5)
    const scores = await page.locator('.score output').allTextContents()
    assert.deepEqual(scores,matches.slice(0,5).map(m=>(m.score*100).toFixed(1)+'%'))
    for (const i of [1,2,3,4,0]) {
      const button = rows.nth(i)
      await button.focus()
      const before = await page.evaluate(()=>window.scrollY)
      await page.keyboard.press('Enter')
      await info.locator('strong').first().filter({hasText:names[i]}).waitFor()
      await ready()
      assert.ok(await button.evaluate(el=>el===document.activeElement))
      assert.equal(await page.evaluate(()=>window.scrollY),before)
      assert.equal(await button.getAttribute('aria-pressed'),'true')
      assert.deepEqual(await measure(),original)
      assert.ok(await frame.evaluate(el=>el===document.querySelector('.reference .photo-preview')))
      assert.equal(await estimate.innerText(),prediction)
      await overlay(selected[i].gallery.length>1)
      if (i!==0) assert.match(await page.locator('.estimate-target').innerText(),/Common Kingfisher/)
      if (selected[i].gallery.length) assert.equal(await ref.locator('img').getAttribute('alt'),names[i])
      assert.deepEqual(await page.locator('.score output').allTextContents(),scores)
      if (i===4) {
        assert.ok(await ref.isDisabled())
        assert.equal(await info.locator('.selected-tips').count(),0)
      } else assert.equal(await info.locator('.selected-tips').count(),1)
      if (i===0) assert.equal(await page.locator('.photo-count').innerText(),'1/'+selected[0].gallery.length)
      if (i===2 || i===3) {
        const image = await ref.locator('img').evaluate(img=>[img.naturalWidth,img.naturalHeight])
        assert.deepEqual(image,i===2?[360,640]:[480,480])
      }
    }
    await more.click()
    assert.equal(await rows.count(),10)
    await more.click()
    assert.equal(await rows.count(),2)
    const left = await info.boundingBox()
    const right = await page.locator('.results').boundingBox()
    if (mobile) {
      assert.ok(left.y>=right.y+right.height)
      assert.ok((await info.locator('.selected-tips').boundingBox()).y<(await info.locator('.selected-description').boundingBox()).y)
    } else {
      assert.equal(left.y,right.y)
      assert.equal(left.x,original.upload[0])
      assert.equal(right.x,original.reference[0])
    }
    const count = page.locator('.photo-count')
    const total = selected[0].gallery.length
    const primary = await ref.locator('img').getAttribute('src')
    await ref.press('ArrowLeft')
    assert.equal(await count.innerText(),total+'/'+total)
    await ref.press('ArrowRight')
    assert.equal(await count.innerText(),'1/'+total)
    await page.locator('.photo-next').click()
    assert.equal(await count.innerText(),'2/'+total)
    assert.notEqual(await ref.locator('img').getAttribute('src'),primary)
    await ready()
    assert.deepEqual(await measure(),original)
    await ref.click()
    await page.locator('.viewer-controls button').nth(2).click()
    await page.locator('.stage .zoomed').waitFor()
    await page.keyboard.press('Escape')
    await page.locator('.photo-prev').click()
    assert.equal(await ref.locator('img').getAttribute('src'),primary)
    await page.locator('.photo-next').click()
    await rows.nth(1).click()
    await rows.first().click()
    assert.equal(await count.innerText(),'1/'+total)
    assert.equal(await ref.locator('img').getAttribute('src'),primary)
    await ready()
    assert.deepEqual(await measure(),original)
  }
  async function cropPopup(trigger,action,name) {
    await trigger.scrollIntoViewIfNeeded()
    await trigger.focus()
    const before = await measure()
    const scroll = await page.evaluate(()=>window.scrollY)
    const preview = await page.locator('.picker img').getAttribute('style')
    const scores = await page.locator('.score output').allTextContents()
    await trigger.press('Enter')
    const modal = page.locator('.crop-dialog:modal')
    await modal.waitFor()
    await modal.locator('img').evaluate(img=>img.decode())
    assert.deepEqual(await measure(),before)
    assert.equal(await page.evaluate(()=>window.scrollY),scroll)
    assert.ok(await modal.evaluate(el=>el.contains(document.activeElement) && el.scrollWidth<=el.clientWidth))
    const size = modal.locator('.crop-size')
    const original = await size.innerText()
    for (let i=0;i<10;i++) await modal.locator('.crop-handle.nw').press('Shift+ArrowRight')
    assert.notEqual(await size.innerText(),original)
    await page.screenshot({path:output+'/'+name+'.png'})
    const buttons = modal.locator('.crop-actions button')
    if (action==='apply') await buttons.first().click()
    else if (action==='escape') await page.keyboard.press('Escape')
    else {
      await buttons.nth(1).click()
      await buttons.last().click()
    }
    await modal.waitFor({state:'detached'})
    assert.ok(await trigger.evaluate(el=>el===document.activeElement))
    assert.deepEqual(await geometry(),{upload:before.upload,reference:before.reference,guidance:before.guidance})
    const maxScroll = await page.evaluate(()=>document.documentElement.scrollHeight-window.innerHeight)
    if (action==='apply') {
      // Applying a changed crop removes stale results and can shorten the document.
      assert.equal(await rows.count(),0)
      assert.equal(await page.evaluate(()=>window.scrollY),Math.min(scroll,maxScroll))
    } else {
      assert.equal(await page.evaluate(()=>window.scrollY),scroll)
      assert.equal(await page.locator('.picker img').getAttribute('style'),preview)
      assert.deepEqual(await page.locator('.score output').allTextContents(),scores)
    }
    console.log(name,action,'focus and frame geometry preserved, scroll checked')
  }
  await page.locator('nav select').selectOption('light')
  assert.deepEqual(await shortcuts.allTextContents(),['Crop','Identify'])
  await recognize(true)
  await snapshot('desktop')
  const toolbarCrop = page.locator('.comparison-actions .crop-actions button').first()
  await cropPopup(toolbarCrop,'escape','desktop-popup')
  await verify(false)
  await page.setViewportSize({width:390,height:844})
  await snapshot('mobile')
  await verify(true)
  await page.setViewportSize({width:320,height:740})
  await verify(true)
  await page.setViewportSize({width:390,height:844})
  await cropPopup(shortcuts.first(),'apply','mobile-popup')
  await recognize(true)
  await page.locator('.crop-preview').waitFor()
  await page.locator('nav select').selectOption('dark')
  await page.locator('.language').click()
  await snapshot('mobile-khmer-dark')
  await cropPopup(shortcuts.first(),'cancel','mobile-popup-khmer')
  await verify(true)
  await page.setViewportSize({width:320,height:740})
  await verify(true)
  await recognize()
  await page.setViewportSize({width:1366,height:940})
  await verify(false)
  const last = await geometry()
  await page.locator('.none').click()
  await page.locator('.photo-status').waitFor({state:'detached'})
  assert.deepEqual(await geometry(),last)
  assert.equal(await page.evaluate(()=>window.runs),3)
  assert.deepEqual(errors,[])
  console.log('All switches preserved positions, focus, scroll, scores and reliability.')
} finally {
  await browser?.close()
  await server.close()
}
