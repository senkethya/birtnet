/* global window, getComputedStyle, document, fetch, OffscreenCanvas, Blob */
import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import console from 'node:console'
import process from 'node:process'
import { URL } from 'node:url'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const file = process.argv[2]
const server = await createServer({ server: { host: '127.0.0.1', port: 5194, watch: null } })
await server.listen()
const origin = new URL(server.resolvedUrls.local[0]).origin
let browser
try {
  browser = await chromium.launchPersistentContext('', { channel: 'chrome', viewport: { width: 390, height: 844 }, hasTouch: true })
  const page = await browser.newPage()
  const session = await page.context().newCDPSession(page)
  const errors = []
  let loads = 0
  page.on('pageerror', error => errors.push(error.name))
  await page.context().route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin !== origin || route.request().method() !== 'GET') {
      errors.push('Unexpected network request')
      return route.abort()
    }
    if (url.pathname.endsWith('/encoder.onnx')) loads++
    return route.continue()
  })
  await page.addInitScript(() => {
    window.aiCalls = []
    window.Worker = class extends window.Worker {
      postMessage(message, ...rest) {
        if (['load', 'identify'].includes(message?.type)) window.aiCalls.push(message.type)
        super.postMessage(message, ...rest)
      }
    }
  })
  await page.goto(origin)
  const button = name => page.getByRole('button', { name, exact: true })
  const picker = page.locator('input[type=file]')
  const size = page.locator('.crop-size')
  const frame = page.locator('.crop-frame')

  async function drag(handle, x, y, touch = false) {
    await frame.evaluate(el => el.scrollIntoView({ block: 'center' }))
    const area = await frame.boundingBox()
    const box = await page.locator('.crop-handle.' + handle).boundingBox()
    const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    const end = { x: start.x + area.width * x, y: start.y + area.height * y }
    if (touch) {
      for (const [type, touchPoints] of [['touchStart', [start]], ['touchMove', [end]], ['touchEnd', []]]) {
        await session.send('Input.dispatchTouchEvent', { type, touchPoints })
      }
    } else {
      await page.mouse.move(start.x, start.y)
      await page.mouse.down()
      await page.mouse.move(end.x, end.y, { steps: 5 })
      await page.mouse.up()
    }
  }

  async function fixture(width, height, rotate) {
    const jpeg = await page.evaluate(([w, h]) => {
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const context = canvas.getContext('2d')
      context.fillStyle = '#fff'
      context.fillRect(0, 0, w / 2, h / 2)
      return canvas.toDataURL('image/jpeg').split(',')[1]
    }, [width, height])
    const bytes = Buffer.from(jpeg, 'base64')
    // Minimal JPEG APP1 segment with EXIF orientation 6 (90 degrees clockwise).
    const exif = Buffer.from('ffe100224578696600004d4d002a00000008000101120003000000010006000000000000', 'hex')
    const buffer = rotate ? Buffer.concat([bytes.subarray(0, 2), exif, bytes.subarray(2)]) : bytes
    await picker.setInputFiles({ name: 'synthetic.jpg', mimeType: 'image/jpeg', buffer })
    await button('Crop photo').click()
  }

  await fixture(800, 600, true)
  assert.equal(await size.innerText(), '600 × 800 px')
  // Compare a non-central area of the oriented worker input with direct display-image pixels.
  const equal = await frame.locator('img').evaluate(async image => {
    const { photoTensor, preprocess } = await import('/src/modules/identification/preprocess.ts')
    const canvas = new OffscreenCanvas(600, 800)
    const context = canvas.getContext('2d')
    context.drawImage(image, 0, 0)
    const reference = preprocess(context.getImageData(170, 40, 340, 290))
    const bytes = await (await fetch(image.src)).arrayBuffer()
    const actual = await photoTensor(new Blob([bytes], { type: 'image/jpeg' }), { x: 170, y: 40, width: 340, height: 290 })
    return actual.every((value, i) => value === reference[i])
  })
  assert.ok(equal, 'EXIF tensor mismatch')
  await drag('se', -0.25, -0.5, true)
  assert.equal(await size.innerText(), '450 × 400 px')
  await drag('move', 0.2, 0.25, true)
  const moved = await page.locator('.crop-selection').boundingBox()
  const bounds = await frame.boundingBox()
  assert.ok(Math.abs(moved.x - bounds.x - 0.2 * bounds.width) < 1)
  assert.ok(Math.abs(moved.y - bounds.y - 0.25 * bounds.height) < 1)
  await button('Reset crop').click()
  assert.equal(await size.innerText(), '600 × 800 px')
  await button('Cancel').click()
  await fixture(720, 720, false)
  await drag('nw', 0.25, 0.5)
  assert.equal(await size.innerText(), '540 × 360 px')
  await button('Top left corner').press('ArrowRight')
  assert.equal(await size.innerText(), '539 × 360 px')
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 })
    for (const mode of ['light', 'dark', 'system']) {
      await page.locator('nav select').selectOption(mode)
      for (let i = 0; i < 2; i++) {
        await page.locator('.language').click()
        assert.equal(await page.evaluate(() => document.body.scrollWidth), width)
        assert.equal(await size.innerText(), '539 × 360 px')
      }
    }
  }
  await button('Apply crop').click()
  await button('Edit crop').click()
  await button('Reset crop').click()
  await page.keyboard.press('Escape')
  await button('Edit crop').click()
  assert.equal(await size.innerText(), '539 × 360 px')
  await button('Cancel').click()
  await button('Use original').click()
  await fixture(800, 400, false)
  await drag('se', -0.95, -0.9)
  const small = await size.innerText()
  await drag('move', 0.25, 0.25)
  assert.equal(await size.innerText(), small)
  assert.ok((await page.locator('.crop-selection').boundingBox()).x > (await frame.boundingBox()).x + 40)
  await button('Reset crop').click()
  await drag('se', -0.5, -0.25)
  assert.equal(await size.innerText(), '400 × 300 px')
  await drag('move', 0.25, 0.25)
  await button('Apply crop').click()
  const preview = await page.locator('.crop-preview').boundingBox()
  const source = await page.locator('.crop-preview img').boundingBox()
  assert.ok(Math.abs(source.width / source.height - 2) < 0.001)
  assert.ok(Math.abs(preview.x - source.x - source.width / 4) < 1)
  assert.ok(Math.abs(preview.y - source.y - source.height / 4) < 1)
  assert.equal(loads, 0)
  console.log('EXIF tensor, portrait touch, square, landscape mouse, keyboard, reset, cancel, EN/KM and themes passed')

  if (file) {
    page.setDefaultTimeout(180000)
    await page.setViewportSize({ width: 390, height: 844 })
    await picker.setInputFiles(file)
    await button('Crop photo').waitFor()
    await page.getByRole('button', { name: /^Install model/ }).click()
    await page.locator('[data-status="installed"], [role=alert]').first().waitFor()
    assert.equal(await page.locator('[role=alert]').count(), 0, await page.locator('.runtime').innerText())
    const results = page.locator('ol li')
    async function identify() {
      await button('Identify').click()
      await results.first().or(page.getByRole('alert')).waitFor()
      assert.equal(await results.count(), 3)
      await page.locator('.more-matches').click()
      assert.equal(await results.count(), 5)
      const thumbnails = results.locator('.thumbnail img')
      const placeholders = results.locator('.thumbnail .perched')
      assert.equal(await thumbnails.count() + await placeholders.count(), 5)
      for (const img of await thumbnails.all()) {
        await img.scrollIntoViewIfNeeded()
        await img.evaluate(el => el.decode())
        assert.equal(await img.evaluate(el => getComputedStyle(el).objectFit), 'scale-down')
      }
      console.log('Reference photos', await thumbnails.count(), 'placeholders', await placeholders.count())
      console.log(await results.first().locator('em').innerText(), await page.locator('.timings').innerText())
      return results.locator('.bird-names, output').allTextContents()
    }
    const original = await identify()
    const calls = () => page.evaluate(() => window.aiCalls)
    assert.deepEqual(await calls(), ['load', 'identify'])
    const reference = page.locator('.reference')
    const first = results.first().locator('.compare')
    const names = results.locator('.bird-names')
    assert.equal(await first.getAttribute('aria-pressed'), 'true')
    assert.equal(await reference.locator('.bird-names').textContent(), await names.first().textContent())
    const picture = reference.locator('.photo-preview img')
    const position = reference.locator('.photo-steps span')
    const missing = results.filter({ has: page.locator('.perched') }).first()
    if (await position.count()) {
      const primary = await picture.getAttribute('src')
      assert.match(await position.innerText(), /^1\//)
      await button('Next photo').click()
      assert.match(await position.innerText(), /^2\//)
      const second = await picture.getAttribute('src')
      assert.notEqual(second, primary)
      await button('Previous photo').click()
      assert.equal(await picture.getAttribute('src'), primary)
      await button('View full screen').click()
      await page.locator('.viewer .stage img').evaluate(img => img.decode())
      await page.locator('.viewer').getByRole('button', { name: 'Next photo' }).click()
      await page.keyboard.press('Escape')
      assert.equal(await picture.getAttribute('src'), second)
      await picture.evaluate(img => img.decode())
      assert.ok(await reference.locator('.credit').innerText())
      for (const width of [320, 768, 1280, 390]) {
        await page.setViewportSize({ width, height: 844 })
        for (let i = 0; i < 2; i++) {
          await page.locator('.language').click()
          const left = await page.locator('.picker').boundingBox()
          const right = await reference.locator('.photo-preview').boundingBox()
          assert.ok(Math.abs(left.y - right.y) < 1 && Math.abs(left.width - right.width) < 1)
          assert.equal(await page.evaluate(() => document.body.scrollWidth), width)
        }
      }
      await results.last().locator('.details-link').press('Enter')
      await page.locator('.species-detail').waitFor()
      await page.locator('.back').click()
      assert.equal(await first.getAttribute('aria-pressed'), 'true')
      assert.equal(await picture.getAttribute('src'), second)
      console.log('Gallery navigation, full screen, credit and independent details passed')
    }
    if (await missing.count()) {
      await missing.locator('.compare').click()
      assert.equal(await reference.locator('img').count(), 0)
      assert.ok(await reference.getByText('No photograph available yet.').isVisible())
      await first.press('Enter')
      if (await position.count()) assert.match(await position.innerText(), /^1\//)
    }
    assert.deepEqual(await calls(), ['load', 'identify'])
    await button('Crop photo').click()
    await drag('nw', 0.2, 0.15)
    await drag('se', -0.1, -0.25)
    console.log('Selected pixels', await size.innerText())
    await button('Apply crop').click()
    assert.equal(await results.count(), 0)
    const cropped = await identify()
    assert.notDeepEqual(original, cropped)
    await button('Edit crop').click()
    await button('Reset crop').click()
    await button('Cancel').click()
    assert.deepEqual(await results.locator('.bird-names, output').allTextContents(), cropped)
    await button('Use original').click()
    assert.equal(await results.count(), 0)
    assert.deepEqual(await identify(), original)
    for (const [w, h] of [[320, 640], [640, 320], [400, 400]]) {
      await fixture(w, h, false)
      assert.equal(await reference.count(), 0)
      await button('Cancel').click()
      await identify()
      const source = await page.locator('.picker img').boundingBox()
      const panel = await reference.locator('.photo-preview, .empty').boundingBox()
      assert.ok(Math.abs(source.width / source.height - w / h) < 0.01)
      assert.ok(source.height <= panel.height + 1 && source.x + source.width < panel.x)
      assert.equal(await first.getAttribute('aria-pressed'), 'true')
    }
    assert.equal(loads, 1)
    console.log('One model load, cropped scores changed, original matches and scores restored')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await server.close()
}
