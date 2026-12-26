/* global navigator, document, caches, atob, crypto, Response */
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { mkdtemp, rm, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import process from 'node:process'
import console from 'node:console'
import { URL } from 'node:url'
import assert from 'node:assert/strict'

const file = process.argv[2]
assert.ok(file, 'Supply one local bird photo after building with staged AI assets')
const release = JSON.parse(await readFile('dist/ai-release.json', 'utf8'))
const expected = release.files.reduce((sum, f) => sum + f.bytes, 0)
const folder = await mkdtemp(join(tmpdir(), 'birdnet-offline-'))
const server = await preview({ preview: { host: '127.0.0.1', port: 4196 } })
const origin = new URL(server.resolvedUrls.local[0]).origin
let context
let stopped = false
const errors = []
const downloads = []

async function open(offline) {
  context = await chromium.launchPersistentContext(folder, {
    channel: 'chrome', offline, viewport: { width: 390, height: 844 },
  })
  const page = context.pages()[0]
  page.setDefaultTimeout(150000)
  context.on('request', request => {
    const url = new URL(request.url())
    if (url.protocol === 'blob:' || url.protocol === 'data:') return
    if (url.origin !== origin || request.method() !== 'GET') errors.push('Unexpected network request')
  })
  page.on('request', request => {
    if (request.url().endsWith('?install')) downloads.push(new URL(request.url()).pathname)
  })
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    if (message.type() === 'error' && !message.location().url.endsWith('/favicon.ico')) {
      console.log('Browser error', message.location().url.slice(0, 100), message.text().slice(0, 140))
    }
  })
  return page
}

async function waitStatus(page, status) {
  await page.locator('[data-status="' + status + '"]').or(page.locator('[role=alert]').first()).first().waitFor()
  if (await page.locator('[role=alert]').count()) throw Error(await page.locator('[role=alert]').allTextContents())
}

function mib(bytes) {
  return (bytes / 2 ** 20).toFixed(1)
}

async function identify(page) {
  await page.locator('input[type=file]').setInputFiles(file)
  await page.locator('.identify').click()
  await waitStatus(page, 'ready')
  await page.locator('ol li').first().waitFor()
  assert.equal(await page.locator('ol li').count(), 3)
  await page.locator('.more-matches').click()
  assert.equal(await page.locator('ol li').count(), 5)
  console.log(await page.locator('.runtime [role=status]').innerText(), await page.locator('.timings').innerText(),
    await page.locator('ol li em').first().innerText())
  return page.locator('ol li').allTextContents()
}

async function usage(page) {
  return page.evaluate(async () => (await navigator.storage.estimate()).usage)
}

try {
  const page = await open(false)
  await page.goto(origin + '/#directory')
  await page.locator('.summary').waitFor()
  assert.equal(downloads.length, 0)
  await page.locator('a[href="#identify"]').click()
  await waitStatus(page, 'idle')
  const install = page.locator('.model-actions .primary')
  assert.ok((await install.innerText()).includes(mib(expected) + ' MiB'))
  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 })
    for (const mode of ['light', 'dark', 'system']) {
      await page.locator('nav select').selectOption(mode)
      for (let i = 0; i < 2; i++) {
        await page.locator('.language').click()
        assert.equal(await page.evaluate(() => document.body.scrollWidth), width)
      }
    }
  }
  await page.setViewportSize({ width: 390, height: 844 })
  const before = await usage(page)
  console.log('Before', before, 'advertised', expected)
  // Stop the first encoder request after the smaller assets have finished.
  const pattern = '**/local-ai/encoder.onnx?install'
  let releaseRequest
  const pending = new Promise(resolve => { releaseRequest = resolve })
  await page.route(pattern, async route => {
    await pending
    await route.abort()
  }, { times: 1 })
  const first = page.waitForRequest(request => request.url().includes('encoder.onnx?install'))
  await install.click()
  await first
  await page.locator('[data-status=downloading]').waitFor()
  await page.locator('progress').waitFor()
  const partial = await page.locator('progress').evaluate(bar => bar.value)
  assert.ok(partial > 0 && partial < expected)
  const transfer = await page.locator('.transfer').innerText()
  assert.equal(transfer, Math.floor(partial * 100 / expected) + '% ' + mib(partial) + ' / ' + mib(expected) + ' MiB')
  console.log('Displayed progress', transfer)
  await page.getByRole('button', { name: 'Cancel' }).click()
  releaseRequest()
  await waitStatus(page, 'idle')
  assert.equal(await page.evaluate(async () => !!await (await caches.open('birdnet-ai-v1')).match('/_ai/active')), false)
  assert.ok((await install.innerText()).includes(mib(expected - partial) + ' MiB'))
  console.log('Cancellation passed after', partial, 'bytes. Retrying only missing files')
  assert.equal(downloads.at(-1), '/local-ai/encoder.onnx')
  await install.click()
  await waitStatus(page, 'installed')
  console.log('Installed', new Set(downloads).size, 'usage', await usage(page), 'persistent',
    await page.evaluate(() => navigator.storage.persisted()))
  assert.equal(downloads.length, release.files.length + 1)
  assert.equal(new Set(downloads).size, release.files.length)
  // Recreate the previous installed mapping without downloading the encoder again.
  const prior = await Promise.all(['official.json','official.f32'].map(async name =>
    [name, (await readFile('tools/ai/outputs/r12/' + name)).toString('base64')]))
  await page.evaluate(async prior => {
    const cache = await caches.open('birdnet-ai-v1')
    const active = await (await cache.match('/_ai/active')).json()
    active.protocol = 2
    for (const [name,base64] of prior) {
      const file = active.files.find(f => f.path === 'local-ai/' + name)
      await cache.delete('/_ai/' + file.sha256)
      const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0))
      file.sha256 = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
        b => b.toString(16).padStart(2, '0')).join('')
      file.bytes = bytes.length
      await cache.put('/_ai/' + file.sha256, new Response(bytes))
    }
    await cache.put('/_ai/active', Response.json(active))
  }, prior)
  await page.reload()
  await install.waitFor()
  assert.match(await page.locator('.scope .count').innerText(), /R12.*542/)
  const start = downloads.length
  await install.click()
  await page.locator('.scope select').waitFor()
  assert.deepEqual(downloads.slice(start), ['/local-ai/official.json','/local-ai/official.f32'])
  console.log('R12 update reused encoder, activated R15.5')
  const matches = await identify(page)
  await page.locator('a[href="#directory"]').click()
  await page.locator('.birds .species-link').first().click()
  await page.locator('.species-detail').waitFor()
  await page.locator('a[href="#identify"]').click()
  await waitStatus(page, 'ready')
  assert.deepEqual(await page.locator('ol li').allTextContents(), matches)
  await context.close()
  await server.close()
  stopped = true
  console.log('Chrome closed and server stopped')
  const reopened = await open(true)
  await reopened.goto(origin)
  await waitStatus(reopened, 'installed')
  assert.equal(await reopened.evaluate(() => navigator.onLine), false)
  console.log('Offline restart usage', await usage(reopened))
  assert.deepEqual(await identify(reopened), matches)
  const loaded = await reopened.locator('.runtime [role=status]').innerText()
  await reopened.getByRole('button', { name: 'Crop photo' }).click()
  await reopened.locator('.crop-handle.se').press('Shift+ArrowLeft')
  await reopened.getByRole('button', { name: 'Apply crop' }).click()
  await reopened.locator('.identify').click()
  await waitStatus(reopened, 'ready')
  assert.equal(await reopened.locator('.runtime [role=status]').innerText(), loaded)
  const rows = reopened.locator('.suggestions li')
  assert.equal(await rows.count(), 3)
  await reopened.locator('.more-matches').click()
  const cropped = await rows.allTextContents()
  assert.equal(cropped.length, 5)
  const names = await rows.locator('.bird-names').allTextContents()
  const preview = reopened.locator('.crop-preview img')
  const photo = await preview.getAttribute('src')
  const geometry = await preview.getAttribute('style')
  const selected = rows.nth(1).locator('.compare')
  await selected.press('Space')
  assert.equal(await selected.getAttribute('aria-pressed'), 'true')
  const link = rows.last().locator('.details-link')
  const hash = await link.getAttribute('href')
  assert.match(hash, /^#directory\/[\da-f-]{36}$/)
  await link.click()
  await reopened.locator('.species-detail').waitFor()
  assert.ok(reopened.url().endsWith(hash))
  await reopened.locator('.back[href="#identify"]').click()
  await waitStatus(reopened, 'ready')
  assert.equal(await reopened.locator('.runtime [role=status]').innerText(), loaded)
  assert.deepEqual(await rows.allTextContents(), cropped)
  assert.equal(await selected.getAttribute('aria-pressed'), 'true')
  assert.deepEqual(await reopened.locator('.reference .bird-names').allTextContents(), [names[1]])
  assert.equal(await preview.getAttribute('src'), photo)
  assert.equal(await preview.getAttribute('style'), geometry)
  assert.ok(await link.evaluate(el => document.activeElement === el))
  for (const width of [320, 768, 1280, 390]) {
    await reopened.setViewportSize({ width, height: 844 })
    for (const mode of ['light', 'dark', 'system']) {
      await reopened.locator('nav select').selectOption(mode)
      for (let i = 0; i < 2; i++) {
        await reopened.locator('.language').click()
        const left = await reopened.locator('.picker').boundingBox()
        const right = await reopened.locator('.reference .empty, .reference .photo-preview').boundingBox()
        const crop = await reopened.locator('.crop-preview').boundingBox()
        assert.ok(Math.abs(left.width - right.width) < 1 && left.x + left.width <= right.x)
        assert.ok(Math.abs(left.y - right.y) < 1 && crop.height <= right.height + 1)
        assert.deepEqual(await rows.locator('.bird-names').allTextContents(), names)
        assert.equal(await reopened.evaluate(() => document.body.scrollWidth), width)
      }
    }
  }
  await reopened.locator('.more-matches').click()
  assert.equal(await rows.count(), 3)
  await reopened.getByRole('button', { name: 'None of these match' }).click()
  assert.equal(await rows.count(), 0)
  assert.equal(await preview.getAttribute('src'), photo)
  assert.ok(await reopened.getByRole('button', { name: 'Edit crop' }).isEnabled())
  assert.equal(downloads.length, release.files.length + 3)
  assert.equal(new Set(downloads).size, release.files.length)
  assert.equal(await reopened.evaluate(() => document.body.scrollWidth), 390)
  const tree = reopened.getByRole('checkbox', { name: 'Use BioCLIP 2 TreeOfLife' })
  assert.ok(await tree.isChecked())
  assert.match(await reopened.locator('.scope .count').innerText(), /^625 /)
  await tree.uncheck()
  assert.match(await reopened.locator('.scope .count').innerText(), /^623 /)
  await identify(reopened)
  await tree.check()
  await reopened.locator('.scope select').selectOption('potential')
  assert.match(await reopened.locator('.scope .count').innerText(), /^675 /)
  await identify(reopened)
  await reopened.locator('.scope select').selectOption('all')
  assert.match(await reopened.locator('.scope .count').innerText(), /^711 /)
  await identify(reopened)
  assert.equal(await reopened.locator('.runtime [role=status]').innerText(), loaded)
  await reopened.getByRole('button', { name: 'Remove model' }).click()
  await reopened.locator('[data-status=idle]').waitFor()
  assert.equal(await reopened.evaluate(() => caches.has('birdnet-ai-v1')), false)
  assert.deepEqual(errors, [])
  console.log('Offline matches identical, cropped inference, session reuse and removal passed')
} finally {
  await context?.close()
  if (!stopped) await server.close()
  if (dirname(folder) === tmpdir()) await rm(folder, { recursive: true, force: true, maxRetries: 3 })
}
