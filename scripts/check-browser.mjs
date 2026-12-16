/* global window, document, crossOriginIsolated, navigator, fetch, btoa */
import { Buffer } from 'node:buffer'
import console from 'node:console'
import process from 'node:process'
import { URL } from 'node:url'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createServer, preview } from 'vite'

const built = process.argv.includes('--built')
const gpu = process.argv.includes('--gpu')
const files = process.argv.slice(2).filter(arg => !arg.startsWith('--'))
assert.ok(files.length, 'Supply local photos')
const compare = process.argv.includes('--reference')
const reference = compare ? JSON.parse(execFileSync('tools/ai/.venv/Scripts/python.exe',
  ['-B', 'tools/ai/browser_reference.py', ...files], { maxBuffer: 6000000 })) : []

async function comparePixels(input) {
  const base64 = await input.evaluate(async function readPixels(element) {
    const { photoTensor } = await import('/src/modules/identification/preprocess.ts')
    const blob = await (await fetch(element.src)).blob()
    const values = new Uint8Array((await photoTensor(blob)).buffer)
    let bytes = ''
    for (let i = 0; i < values.length; i += 8192) {
      bytes += String.fromCharCode(...values.subarray(i, i + 8192))
    }
    return btoa(bytes)
  })
  return Buffer.from(base64, 'base64')
}

function reportParity(actual, expected, names, scores) {
  assert.deepEqual(names, expected.names)
  const scoreError = Math.max(...scores.map((x, i) => Math.abs(x - expected.scores[i])))
  assert.ok(Number.isFinite(scoreError))
  if (!actual) {
    console.log({ scoreError })
    return
  }
  const native = Buffer.from(expected.tensor, 'base64')
  assert.equal(actual.length, native.length)
  let total = 0
  let max = 0
  for (let i = 0; i < actual.length; i += 4) {
    const error = Math.abs(actual.readFloatLE(i) - native.readFloatLE(i))
    total += error
    max = Math.max(max, error)
  }
  assert.ok(Number.isFinite(max))
  console.log({ meanTensorError: total * 4 / actual.length, maxTensorError: max, scoreError })
}

const server = built ? await preview({ preview: { host: '127.0.0.1', port: 4186 } })
  : await createServer({ server: { host: '127.0.0.1', port: 5186, watch: null } })
if (!built) await server.listen()
const origin = new URL(server.resolvedUrls.local[0]).origin
let browser
try {
  browser = await chromium.launchPersistentContext('', { channel: 'chrome', viewport: { width: 390, height: 844 } })
  const page = await browser.newPage()
  page.setDefaultTimeout(260000)
  const errors = []
  const violations = []
  let models = 0
  await page.context().route('**/*', function restrict(route) {
    const request = route.request()
    const url = new URL(request.url())
    if (url.origin !== origin || request.method() !== 'GET') {
      violations.push(url.protocol)
      return route.abort()
    }
    if (url.pathname.endsWith('/encoder.onnx')) models++
    return route.continue()
  })
  page.on('pageerror', error => errors.push(error.name))
  page.on('console', msg => {
    if (['warning', 'error'].includes(msg.type())) console.error(msg.text().slice(0, 240))
  })
  // Check the worker's original ordered scores without exposing them in the UI.
  await page.addInitScript(() => {
    window.Worker = class extends window.Worker {
      constructor(...args) {
        super(...args)
        this.addEventListener('message', ({ data }) => {
          if (data?.type === 'result') window.lastMatches = data.matches
        })
      }
    }
  })
  await page.goto(origin)
  const load = page.getByRole('button', { name: /^Install model/ })
  await load.waitFor()
  assert.equal(models, 0)
  console.log(browser.browser()?.version(), { built, gpu }, await page.evaluate(() => ({
    isolated: crossOriginIsolated, gpu: !!navigator.gpu, width: document.body.scrollWidth,
  })))
  if (gpu) await page.getByRole('checkbox', { name: 'WebGPU' }).check()
  await load.click()
  await page.waitForFunction(() => document.querySelector('[role=alert]') ||
    document.querySelector('[role=status]')?.innerText.startsWith('Installed'))
  console.log(await page.locator('.runtime').innerText())
  const alert = page.getByRole('alert')
  if (await alert.count()) throw Error(await alert.innerText())
  const picker = page.locator('input[type=file]')
  await picker.setInputFiles({ name: 'invalid.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('bad') })
  await alert.waitFor()
  const identify = page.getByRole('button', { name: 'Identify', exact: true })
  for (const [index, file] of files.entries()) {
    await picker.setInputFiles(file)
    await alert.waitFor({ state: 'hidden' })
    await identify.click()
    await page.locator('li').first().or(alert).waitFor()
    if (await alert.count()) throw Error(await alert.innerText())
    const raw = await page.evaluate(() => window.lastMatches)
    assert.equal(raw.length, 5)
    const links = page.locator('.suggestions .species-link')
    const ids = () => links.evaluateAll(items => items.map(a => a.hash.split('/')[1]))
    assert.deepEqual(await ids(), raw.slice(0, 3).map(m => m.id))
    await page.locator('.more-matches').click()
    assert.deepEqual(await ids(), raw.map(m => m.id))
    const names = await page.locator('li em').allTextContents()
    const scores = raw.map(m => m.score)
    assert.deepEqual(await page.locator('li output').allTextContents(),
      scores.map(score => score < 0 ? 'Negative similarity' : (score * 100).toFixed(1) + '%'))
    assert.equal(names.length, 5)
    assert.equal(scores.length, 5)
    assert.equal(await page.evaluate(() => document.body.scrollWidth), 390)
    if (compare) {
      const tensor = built ? undefined : await comparePixels(page.locator('.picker img'))
      reportParity(tensor, reference[index], names, scores)
    }
    console.log(await page.locator('.runtime [role=status]').innerText(), names, scores, await page.locator('.timings').innerText())
  }
  assert.deepEqual(errors, [])
  assert.deepEqual(violations, [])
  assert.equal(models, 1)
  console.log({ models, violations })
  await page.getByRole('button', { name: 'Remove model' }).click()
  await load.waitFor()
  await page.route('**/local-ai/embeddings.json?install', route => route.fulfill({ json: { corrupt: true } }))
  await load.click()
  assert.match(await alert.innerText(), /interrupted|damaged/)
  await page.getByRole('button', { name: /^Retry/ }).waitFor()
} finally {
  await browser?.close()
  await server.close()
}
