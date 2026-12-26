import assert from 'node:assert/strict'
import console from 'node:console'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const server = await createServer({ server: { host: '127.0.0.1', port: 5198, watch: null } })
await server.listen()
const origin = server.resolvedUrls.local[0]
const profile = mkdtempSync(join(tmpdir(), 'birdnet-research-test-'))
let browser, page
const errors = []
async function start(blockBundle) {
  browser = await chromium.launchPersistentContext(profile, { channel: 'chrome' })
  await browser.route('**/*', route => {
    const url = route.request().url()
    if (!url.startsWith(origin) || route.request().method() !== 'GET') {
      errors.push('Unexpected request')
      return route.abort()
    }
    if (blockBundle && url.endsWith('/_research/v08.json')) return route.fulfill({ status: 404 })
    return route.continue()
  })
  page = await browser.newPage()
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(origin + 'research/identify')
  await page.locator('.experiment').waitFor()
}
const field = name => page.getByLabel(name)
const dataset = () => field('Characteristic dataset')
const controls = () => page.locator('.lab-controls select')
async function verify() {
  assert.equal(await dataset().inputValue(), 'v06')
  assert.equal(await field('V06 evidence').inputValue(), 'mean')
  assert.equal(await field('Group vocabulary').inputValue(), 'specific')
  assert.equal(await field('Bird type template').inputValue(), 'bodied')
  assert.equal(await field('Scoring policy').inputValue(), 'P02')
  assert.equal(await controls().first().inputValue(), 'H03')
  assert.equal(await controls().nth(1).inputValue(), '10')
  assert.equal(await page.locator('.hybrid input').first().inputValue(), '51')
  await page.getByText(/V06.3 mean\/specific\/bodied · Eligible characteristic coverage 28\/623/).waitFor()
}
try {
  await start(true)
  await page.getByText(/V08 failed to load/).waitFor()
  assert.equal(await dataset().inputValue(), 'v08')
  assert.equal(await page.locator('.lab-version strong').count(), 0)
  await browser.close()
  await start(false)
  assert.equal(await dataset().inputValue(), 'v08')
  await page.getByText(/Eligible characteristic coverage 405\/623/).waitFor()
  await dataset().selectOption('v06')
  await field('V06 representation').selectOption('D-pool')
  await field('V06 evidence').selectOption('mean')
  await field('Group vocabulary').selectOption('specific')
  await field('Bird type template').selectOption('bodied')
  await page.locator('.experiment input[type=range]').first().press('ArrowRight')
  await field('Scoring policy').selectOption('P02')
  await controls().nth(1).selectOption('10')
  await page.locator('.hybrid input').first().press('ArrowRight')
  await page.reload()
  assert.equal(await dataset().inputValue(), 'v08')
  await dataset().selectOption('v06')
  await verify()
  await browser.close()
  await start(false)
  assert.equal(await dataset().inputValue(), 'v08')
  await dataset().selectOption('v06')
  await verify()
  await field('V06 evidence').selectOption('anatomy')
  assert.equal(await field('V06 representation').inputValue(), 'D-pool')
  await field('V06 evidence').selectOption('mean')
  await controls().first().selectOption('characteristic')
  assert.equal(await page.locator('.experiment input[type=range]').first().inputValue(), '51')
  await controls().first().selectOption('H03')
  const photos = JSON.parse(readFileSync('tools/ai/outputs/ai-a03-1/split.json'))
  for (const index of [16, 38]) {
    await page.locator('input[type=file]:not([accept=".json"])').setInputFiles(photos[index].path)
    await page.getByRole('button', { name: 'Crop photo' }).click()
    await page.getByRole('button', { name: 'Apply crop' }).click()
    await verify()
  }
  await field('Load V06 bundle').setInputFiles('tools/ai/outputs/v06-1/private/run-3/v06.json')
  await page.getByText(/V06.1 A · Eligible/).waitFor()
  for (const choice of ['v061', 'original', 'refined', 'v06']) {
    await dataset().selectOption(choice)
    if (choice === 'refined') await page.locator('.lab-version strong').filter({ hasText: 'Refined' }).waitFor()
    assert.equal(await dataset().inputValue(), choice)
    await page.reload()
    assert.equal(await dataset().inputValue(), 'v08')
    await dataset().selectOption(choice)
    await page.locator('.lab-version strong').waitFor()
  }
  await verify()
  assert.deepEqual(errors, [])
  console.log('Missing package, default, reload, Chrome restart, saved controls, two crops and manual datasets passed')
} finally {
  await browser?.close()
  await server.close()
  rmSync(profile, { recursive: true, force: true, maxRetries: 3 })
}
