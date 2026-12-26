/* global window, document */
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { URL } from 'node:url'
import console from 'node:console'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const root = 'tools/ai/outputs/'
const photos = JSON.parse(readFileSync(root + 'ai-a03-1/split.json'))
const server = await createServer({ server: { host: '127.0.0.1', port: 5196, watch: null } })
await server.listen()
const origin = new URL(server.resolvedUrls.local[0]).origin
let browser, page, errors
try {
  browser = await chromium.launchPersistentContext('', { channel: 'chrome', viewport: { width: 1366, height: 900 } })
  page = await browser.newPage()
  page.setDefaultTimeout(30000)
  errors = []
  page.on('pageerror', e => errors.push(e.message))
  await browser.route('**/*', route => {
    const request = route.request()
    if (new URL(request.url()).origin === origin && request.method() === 'GET') return route.continue()
    errors.push('Unexpected outbound request')
    return route.abort()
  })
  await page.addInitScript(() => {
    window.runs = 0
    window.Worker = class extends window.Worker {
      postMessage(data, ...args) {
        if (data.type === 'identify') window.runs++
        super.postMessage(data, ...args)
      }
    }
  })
  await page.goto(origin)
  await page.getByText('AI Research', { exact: true }).click()
  await page.locator('.experiment').waitFor()
  const controls = page.locator('.lab-controls select')
  const panel = page.locator('.pair')
  const dataset = page.getByLabel('Characteristic dataset')
  const loader = page.getByLabel('Load V06 bundle')
  assert.equal(await dataset.inputValue(), 'v08')
  await page.getByText(/Eligible characteristic coverage 405\/623/).waitFor()
  await controls.first().selectOption('taxonomy')
  await page.getByRole('button', { name: /^Install model/ }).click()
  await page.getByText(/^Installed/).first().waitFor({ timeout: 240000 })
  await page.evaluate(() => Object.defineProperty(window.navigator, 'clipboard', {
    value: { async writeText(text) { window.copied = text } },
  }))
  async function choose(label, text) {
    await panel.getByLabel(label).fill(text)
    await panel.locator('.pair-options button').filter({ hasText: text }).first().click()
  }
  async function report() {
    await panel.getByText('Copy JSON', { exact: true }).click()
    return JSON.parse(await page.evaluate(() => window.copied))
  }
  async function verifyV07(photo) {
    const v07 = page.locator('.v07')
    await v07.locator('summary').click()
    const select = v07.locator('select')
    const family = v07.getByRole('table', { name: 'Family ranking' })
    const genus = v07.getByRole('table', { name: 'Genus ranking' })
    const members = v07.getByRole('table', { name: 'Eligible species' })
    assert.equal(await select.inputValue(), 'adaptive')
    assert.equal(await genus.locator('tbody tr').filter({ hasText: 'G06' }).count(), 2)
    assert.equal(await genus.locator('tbody tr').filter({ hasText: 'G04' }).count(), 350)
    for (const id of ['F01','F02','F03','F04','G01','G02','G03','G04']) {
      await select.selectOption(id)
      assert.equal(await family.locator('tbody tr').count(), 93)
      assert.equal(await genus.locator('tbody tr').count(), id.startsWith('G') ? 352 : 0)
      const top = await family.locator('tbody button').first().innerText()
      assert.ok((await v07.locator('h3').last().innerText()).includes(top))
    }
    await family.getByRole('button', { name: 'Cosine', exact: true }).click()
    await family.getByRole('button', { name: 'Cosine', exact: true }).click()
    assert.equal(await family.locator('tbody td').first().innerText(), '93')
    await genus.getByRole('button', { name: 'Tokens', exact: true }).click()
    await family.getByRole('button', { name: 'Pittidae', exact: true }).click()
    assert.equal(await members.locator('tbody tr').count(), 7)
    await v07.getByText('Select top family').click()
    await v07.getByText('Copy Results').click()
    assert.match(await page.evaluate(() => window.copied), /G04/)
    const download = page.waitForEvent('download')
    await v07.getByText('Export V07 JSON').click()
    const result = JSON.parse(readFileSync(await (await download).path()))
    assert.equal(result.families[0].rank, 93)
    assert.equal(result.family, result.families.at(-1).family)
    assert.ok(result.genera.every(x => x.prompt && x.tokens <= 77))
    assert.equal(result.members.length, 10)
    assert.ok(result.members.every(x => Number.isFinite(x.B) && Number.isFinite(x.C)))
    const replay = JSON.parse(readFileSync(root + 'v07/private/run-1/held.json'))
    const expected = replay.rankings.G04[replay.photos.indexOf(photo.sha256)]
    assert.equal(result.family, expected.families[0][0])
    const replayScores = new Map(expected.genera)
    const delta = Math.max(...result.genera.map(x => Math.abs(x.score - replayScores.get(x.name))))
    assert.ok(delta < .015)
    if (existsSync(root + 'v07/private/v071/extra.json')) {
      for (const id of ['G05','G06','G07','G08']) {
        await select.selectOption(id)
        assert.equal(await family.locator('tbody tr').count(), 93)
        assert.equal(await genus.locator('tbody tr').count(), 352)
      }
      await genus.getByRole('button', { name: 'G06', exact: true }).click()
      await family.getByRole('button', { name: 'Phasianidae', exact: true }).click()
      await v07.getByText('Copy Results').click()
      const markdown = await page.evaluate(() => window.copied)
      assert.ok(markdown.includes('Phasianidae, Coturnix') && markdown.includes('Phasianidae, quail, Coturnix'))
      const pending = page.waitForEvent('download')
      await v07.getByText('Export V07 JSON').click()
      const paired = JSON.parse(readFileSync(await (await pending).path()))
      assert.equal(paired.method, 'G08')
      assert.equal(paired.family, 'Phasianidae')
      assert.equal(paired.members.length, 13)
      const profiles = JSON.parse(readFileSync(root + 'v06-3/private/run-1/v06.json')).rows
      assert.ok(paired.members.every(x => Number.isFinite(x.B) && (profiles[x.id] ? Number.isFinite(x.C) : x.C === null)))
      assert.equal(paired.members.filter(x => x.C === null).length, 12)
      assert.ok(paired.genera.every((x,i) => !i || x.g06 <= paired.genera[i-1].g06))
      for (const row of [...paired.genera, ...paired.families]) {
        assert.equal(row.score, (row.g02 + row.g06) / 2)
        assert.ok(row.prompt && row.prompt06 && row.tokens > 0 && row.tokens06 > 0)
      }
      for (const row of paired.families) {
        assert.equal(row.score, Math.max(...paired.genera.filter(g => g.family === row.family).map(g => g.score)))
      }
      await v07.getByText('Select top family').click()
      console.log('Focused prompts, G08 arithmetic, family maxima, missing C, sorting and exports passed')
    }
    await page.setViewportSize({ width: 375, height: 812 })
    await page.locator('.language').click()
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    await page.locator('.language').click()
    await page.setViewportSize({ width: 1366, height: 900 })
    assert.equal(await page.evaluate(() => window.runs), 1)
    await v07.locator('summary').click()
    console.log('V07 rankings, sorting, members, exports, mobile, cached inference. Max browser delta', delta)
  }
  for (const index of [16, 38, 11]) {
    const photo = photos[index]
    await page.locator('input[type=file]:not([accept=".json"])').setInputFiles(photo.path)
    await page.locator('button.identify').click()
    await panel.waitFor({ timeout: 200000 })
    if (index === 16) {
      const rows = page.locator('.candidate-table tbody tr')
      await rows.nth(404).waitFor()
      const scores = await rows.evaluateAll(list => list.map(r => [...r.cells].slice(3,5).map(c => Number(c.textContent))))
      assert.equal(scores.length, 405)
      assert.ok(scores.every(([c,b],i) => Number.isFinite(b) && (!i || c <= scores[i-1][0])))
      await page.getByLabel('V08 evidence').selectOption('anatomy')
      await dataset.selectOption('v06')
    }
    assert.equal(await dataset.inputValue(), 'v06')
    await page.locator('.candidate-table tbody tr').nth(27).waitFor()
    if (index === 16 && existsSync(root + 'v07/private/run-1/held.json')) await verifyV07(photo)
    await dataset.selectOption('original')
    await choose('Expected species', photo.english)
    const r = await report()
    console.log(index, r.expected.englishName, r.expected.originalRank, r.comparison.englishName, r.expected.status)
    assert.equal(r.expected.id, photo.id)
    assert.equal(r.comparison.id === photo.id, index === 16)
    assert.ok(r.expected.active[0].tokens > 0)
    if (index === 11) assert.equal(r.expected.status, 'diagnostic')
    else await dataset.selectOption('v06')
  }
  await choose('Comparison species', 'Blue Pitta')
  await page.getByLabel('Scoring policy').selectOption('P02')
  for (const path of ['v06-1/private/run-3/', 'v06-3/private/run-1/']) {
    await loader.setInputFiles(root + path + 'v06.json')
    await page.locator('.lab-version').filter({ hasText: path.startsWith('v06-1') ? 'V06.1' : 'V06.3' }).waitFor()
    const r = await report()
    assert.equal(r.expected.id, photos[11].id)
    assert.ok(r.expected.atoms.length && r.expected.descriptions.general.length)
    assert.equal(r.expected.hybrid, null)
    assert.equal(r.comparison.englishName, 'Blue Pitta')
  }
  await page.getByLabel('V06 evidence').selectOption('mean')
  await page.getByLabel('Group vocabulary').selectOption('specific')
  const r = await report()
  assert.equal(r.expected.active.length, 2)
  assert.equal(r.expected.birdType.text, 'tree kingfisher')
  assert.equal(r.comparison.birdType.text, 'pitta')
  assert.equal(r.expected.status, 'diagnostic')
  const retrieval = page.locator('.retrieval')
  await retrieval.getByText(/Independent retrieval/).waitFor()
  const lists = retrieval.locator('ol')
  await lists.first().waitFor()
  assert.equal(await lists.first().locator('li').count(), 28)
  assert.equal(await lists.last().locator('li').count(), 10)
  await lists.last().locator('summary').first().click()
  assert.ok(await lists.last().locator('.bird-names').first().isVisible())
  async function downloadRanks() {
    const pending = page.waitForEvent('download')
    await retrieval.getByText('Export retrieval JSON').click()
    return JSON.parse(readFileSync(await (await pending).path())).rankings
  }
  const ranks = await downloadRanks()
  const table = retrieval.locator('.candidate-table')
  const rows = () => table.locator('tbody tr').evaluateAll(items => items.map(row => ({
    id: row.dataset.id, cells: [...row.cells].map(cell => cell.innerText),
  })))
  const bundle = JSON.parse(readFileSync(root + 'v06-3/private/run-1/v06.json'))
  const all = await rows()
  assert.equal(await table.locator('select').inputValue(), 'all')
  assert.match(await table.innerText(), /Scored 28\/28 · Eligible 623 · Shown 28/)
  assert.deepEqual(all.map(s => s.id).sort(), Object.keys(bundle.rows).sort())
  assert.ok(all.every(({ cells }, i) => Number.isFinite(Number(cells[3])) &&
    (!i || Number(cells[3]) <= Number(all[i - 1].cells[3]))))
  const pittas = all.filter(s => s.cells[2] === 'Pittidae')
  assert.equal(pittas.length, 7)
  for (const name of ['Eared', 'Blue-rumped', 'Blue', 'Bar-bellied', 'Blue-winged', 'Fairy', 'Western Hooded']) {
    assert.ok(pittas.some(s => s.cells[1].includes(name + ' Pitta')))
  }
  console.log('V06.3 All verified against bundle UUIDs. Pitta characteristic and global ranks',
    pittas.map(s => [s.cells[0], s.cells[6]]))
  for (const size of [5, 10, 15, 20, 'all']) {
    await table.locator('select').selectOption(String(size))
    const selected = await rows()
    const top = ranks.traits.species.slice(0, size === 'all' ? 28 : size)
    assert.deepEqual(selected.map(s => s.id), top.map(s => s.id))
    const local = ranks.full.species.filter(s => top.some(t => t.id === s.id))
    selected.forEach(({ id, cells }, i) => {
      const global = ranks.full.species.findIndex(s => s.id === id)
      assert.equal(Number(cells[0]), i + 1)
      assert.deepEqual(cells.slice(3), [top[i].score.toFixed(6), ranks.full.species[global].score.toFixed(6),
        String(local.findIndex(s => s.id === id) + 1), String(global + 1)])
    })
  }
  const fixed = await rows()
  const sortBio = table.getByRole('button', { name: 'BioCLIP similarity', exact: true })
  for (const direction of [-1, 1]) {
    await sortBio.click()
    const sorted = await rows()
    assert.deepEqual(sorted, [...fixed].sort((a, b) => direction * (Number(a.cells[4]) - Number(b.cells[4]))))
    await table.getByText('Copy Results as Markdown').click()
    const markdown = await page.evaluate(() => window.copied)
    assert.match(markdown, /V06\.3/)
    assert.match(markdown, /mean\/specific/)
    assert.match(markdown, /All \(28 species\)/)
    assert.deepEqual(markdown.split('\n').slice(-28).map(line => line.split('|')[1].trim()), sorted.map(row => row.cells[0]))
  }
  console.log('All candidate sizes, both BioCLIP sorts, fixed ranks and Markdown passed')
  assert.equal(ranks.full.metrics.rank, 30)
  assert.ok(ranks.traits.metrics.rank > 0)
  assert.deepEqual(ranks.traits.species.map(s => s.id).sort(), ranks.matched.species.map(s => s.id).sort())
  assert.equal(ranks.traits.families.reduce((sum, f) => sum + f.top[2], 0), 20)
  await controls.nth(1).selectOption('5')
  assert.deepEqual((await rows()).map(s => s.id).sort(), Object.keys(bundle.rows).sort())
  assert.deepEqual(await downloadRanks(), ranks)
  await retrieval.getByRole('button', { name: /all eligible/ }).click()
  assert.equal(await lists.first().locator('li').count(), 623)
  await retrieval.getByRole('button', { name: /same species/ }).click()
  assert.equal(await lists.first().locator('li').count(), 28)
  await page.getByLabel('V06 evidence').selectOption('type')
  const changed = await downloadRanks()
  assert.notDeepEqual(changed.traits.species, ranks.traits.species)
  assert.deepEqual(changed.matched, ranks.matched)
  await page.setViewportSize({ width: 375, height: 812 })
  await page.locator('.language').click()
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  await page.locator('.language').click()
  console.log('V06.3 retrieval, family counts, matched controls, export and Top-K independence passed')
  await panel.getByText('Copy Markdown').click()
  assert.match(await page.evaluate(() => window.copied), /tree kingfisher/)
  await choose('Comparison species', 'Rufous-headed Robin')
  assert.equal((await report()).comparison.characteristic, null)
  await panel.getByText('Follow top prediction').click()
  await dataset.selectOption('original')
  assert.equal((await report()).expected.id, photos[11].id)
  await page.setViewportSize({ width: 375, height: 812 })
  for (const summary of await panel.locator('summary').all()) await summary.click()
  await page.locator('.language').click()
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
  assert.equal(await page.evaluate(() => window.runs), 3)
  assert.deepEqual(errors, [])
  console.log('Comparison data, selection, Markdown, JSON, mobile and cached images passed')
} finally {
  await browser?.close()
  await server.close()
}
