import { env } from 'node:process'
/* global window, document, atob */
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { URL } from 'node:url'
import console from 'node:console'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const root = 'tools/ai/outputs/ai-a03-3/'
const fixture = JSON.parse(readFileSync(root + 'run-1/cases.json')).cases.find(c => c.photo.index === 38)
const query = JSON.parse(readFileSync(root + 'private/queries.json'))[fixture.photo.sha256]
const server = await createServer({ server: { host: '127.0.0.1', port: 5192, watch: null } })
await server.listen()
const origin = new URL(server.resolvedUrls.local[0]).origin
let browser
try {
  browser = await chromium.launchPersistentContext('', { channel: 'chrome', viewport: { width: 1366, height: 900 } })
  const page = await browser.newPage()
  page.setDefaultTimeout(45000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await browser.route('**/*', route => {
    const request = route.request()
    if (new URL(request.url()).origin === origin && request.method() === 'GET') return route.continue()
    errors.push('Unexpected outbound request')
    return route.abort()
  })
  await browser.addInitScript(() => {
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
  const slider = page.locator('input[type=range]')
  const table = page.locator('tbody tr')
  assert.deepEqual(await controls.evaluateAll(items => items.map(s => s.value)), ['characteristic', '20', '50'])
  assert.equal(await slider.inputValue(), '50')
  const parity = await page.evaluate(async ({ query, fixture }) => {
    const { loadResearch } = await import('/src/infrastructure/research.ts')
    const { measure, rerank } = await import('/src/modules/identification/research.ts')
    const { profiles } = await loadResearch()
    const image = new Float32Array(Uint8Array.from(atob(query), c => c.charCodeAt(0)).buffer)
    const scores = measure(fixture.order.map(id => ({ id, score: fixture.taxonomy[id] })), image, profiles)
    return [['characteristic', .5], ['reference', .75], ...['three', 'five'].flatMap(shot =>
      ['prototype', 'maximum', 'mean'].map(m => [shot, .75, m]))]
      .map(([method, w, m]) => rerank(scores, method, 10, w, m).slice(0, 10).map(r => r.id))
  }, { query, fixture })
  assert.deepEqual(parity, ['V02', 'E04', 'prototype-75', 'maximum-75', 'mean-75', 'five-prototype-75',
    'five-maximum-75', 'five-mean-75'].map(k => fixture.results[k].final))
  console.log('Browser fixture parity passed')
  await page.getByRole('button', { name: /^Install model/ }).click()
  await page.getByText(/^Installed/).first().waitFor({ timeout: 240000 })
  await page.locator('input[type=file]:not([accept=".json"])').setInputFiles(fixture.photo.path)
  const identify = page.locator('button.identify')
  await identify.click()
  await table.first().waitFor({ timeout: 200000 })
  assert.equal(await table.count(), 50)
  await controls.nth(0).selectOption('reference')
  assert.equal(await slider.inputValue(), '75')
  await slider.press('ArrowRight')
  await controls.nth(0).selectOption('taxonomy')
  assert.equal(await slider.count(), 0)
  await controls.nth(0).selectOption('characteristic')
  assert.equal(await slider.inputValue(), '50')
  await controls.nth(0).selectOption('reference')
  assert.equal(await slider.inputValue(), '76')
  await slider.press('ArrowLeft')
  await controls.nth(1).selectOption('10')
  await controls.nth(2).selectOption('623')
  await table.nth(622).waitFor()
  await page.locator('th button').first().click()
  assert.equal(await table.first().locator('td').first().innerText(), '1')
  await page.locator('.inspect').filter({ hasText: 'Blue Pitta' }).click()
  await page.locator('.investigation img').scrollIntoViewIfNeeded()
  await page.waitForFunction(() => document.querySelector('.investigation img')?.naturalWidth > 0)
  await page.getByText('Characteristics · Original V02').click()
  await page.locator('.inspect').filter({ hasText: 'Rufous-headed Robin' }).click()
  await page.getByText('Reference preview unavailable').waitFor()
  assert.equal(await page.locator('.investigation img').count(), 0)
  const search = page.locator('input[type=search]')
  const excluded = await page.evaluate(async () => {
    const { loadResearch } = await import('/src/infrastructure/research.ts')
    const { birds } = await loadResearch()
    return birds.find(b => b.occurrence === 'POTENTIAL').englishName
  })
  await search.fill(excluded)
  await page.locator('.lab-search button').filter({ hasText: excluded }).first().click()
  await page.getByText(/Excluded by/).waitFor()
  await page.getByText('Clear', { exact: true }).click()
  await search.fill('Blue Pitta')
  await page.locator('.lab-search button').first().click()
  await controls.nth(1).selectOption('5')
  await controls.nth(1).selectOption('10')
  await page.locator('textarea').fill('Local case')
  const download = page.waitForEvent('download')
  await page.getByText('Export JSON').click()
  const record = JSON.parse(readFileSync(await (await download).path()))
  assert.equal(record.photoSha256, fixture.photo.sha256)
  assert.equal(record.expectedSpeciesId, fixture.expected)
  assert.equal(record.notes, 'Local case')
  assert.equal(record.candidates.length, 623)
  assert.equal(record.activeWeightPercent, 75)
  assert.equal(record.referenceCount, 1)
  const selector = page.getByLabel('Reference representation')
  const referenceIds = []
  for (const [shot, count] of [['three', 3], ['five', 5]]) {
    await controls.first().selectOption(shot)
    await slider.press('ArrowLeft')
    await page.locator('.inspect').filter({ hasText: 'Blue Pitta' }).click()
    await page.locator('.lab-references').scrollIntoViewIfNeeded()
    await page.waitForFunction(n => [...document.querySelectorAll('.lab-references img')].filter(i => i.naturalWidth).length === n, count)
    for (const rep of ['prototype', 'maximum', 'mean']) {
      await selector.selectOption(rep)
      const pending = page.waitForEvent('download')
      await page.getByText('Export JSON').click()
      const exported = JSON.parse(readFileSync(await (await pending).path()))
      assert.equal(exported.referenceCount, count)
      assert.equal(exported.representation, rep)
      assert.equal(exported.activeWeightPercent, 74)
      const row = exported.candidates.find(r => r.id === fixture.expected)
      assert.equal(row.analysis.individual.length, count)
      assert.equal(row.analysis.individual[0].score, row.reference)
      const ids = row.analysis.individual.map(r => r.referenceId)
      assert.equal(new Set(ids).size, count)
      if (!referenceIds.length) referenceIds.push(...ids)
      assert.deepEqual(ids.slice(0, 3), referenceIds)
      assert.equal(row[shot], row.analysis[rep])
      assert.equal(row.taxonomy, record.candidates.find(r => r.id === row.id).taxonomy)
    }
  }
  console.log('Three representations, previews and exports passed')
  const saved = JSON.parse(readFileSync('tools/ai/outputs/ai-a04-1/run-1/cases.json'))
  const sample = saved.cases.find(c => c.sha256 === fixture.photo.sha256)
  const exact = await page.evaluate(async ({ sample, configs, query }) => {
    const { loadResearch } = await import('/src/infrastructure/research.ts')
    const { measure, rerank, hybridPlan } = await import('/src/modules/identification/research.ts')
    const { profiles } = await loadResearch()
    const image = new Float32Array(Uint8Array.from(atob(query), c => c.charCodeAt(0)).buffer)
    const scores = measure(sample.order.map(id => ({ id, score: sample.taxonomy[id] })), image, profiles)
    return Object.entries(configs).every(([key, config]) => {
      const [b, c, r] = config.weights
      const plan = hybridPlan(config.order, config.order === 'H03'
        ? { taxonomy: b, characteristic: c, image: r } : { taxonomy: 0, characteristic: config.c, image: config.r })
      const expected = sample.results[key]
      return rerank(scores, 'five', 10, 0, 'maximum', plan).slice(0, 10).every((row, i) =>
        row.id === expected.final[i] && Math.abs(row.combined - expected.combined[row.id]) < 1e-12)
    })
  }, { sample, configs: saved.configs, query })
  assert.ok(exact)
  await controls.nth(2).selectOption('50')
  for (const mode of ['H01', 'H02', 'H03']) {
    await controls.first().selectOption(mode)
    const refs = page.locator('.experiment > label select').first()
    for (const set of ['reference', 'three', 'five']) {
      await refs.selectOption(set)
      if (set !== 'reference') await selector.selectOption(set === 'three' ? 'mean' : 'maximum')
    }
    const sliders = page.locator('.hybrid input')
    assert.equal(await sliders.count(), mode === 'H03' ? 3 : 2)
    await sliders.last().press('ArrowRight')
    const pending = page.waitForEvent('download')
    await page.getByText('Export JSON').click()
    const item = JSON.parse(readFileSync(await (await pending).path()))
    assert.equal(item.hybrid.architecture, mode)
    assert.equal(item.referenceCount, 5)
    assert.equal(item.representation, 'maximum')
    const w = item.hybrid.effective
    assert.ok(Math.abs(w.taxonomy + w.characteristic + w.image - 1) < 1e-12)
    const row = item.candidates.find(r => r.id === fixture.expected)
    assert.equal(row.intermediateRank === null, mode === 'H03')
    assert.ok(Math.abs(row.combined - w.taxonomy * row.taxonomy - w.characteristic * row.characteristic
      - w.image * row.imageScore) < 1e-12)
  }
  console.log('Hybrid parity, weights, layouts and exports passed')
  const policySelect = page.getByLabel('Scoring policy')
  for (const policy of ['P02', 'P03', 'P04', 'P01']) {
    await policySelect.selectOption(policy)
    if (policy === 'P04') await page.locator('.hybrid select').last().selectOption('0.75')
    const pending = page.waitForEvent('download')
    await page.getByText('Export JSON').click()
    const item = JSON.parse(readFileSync(await (await pending).path()))
    assert.equal(item.policy, policy)
    if (policy === 'P04') assert.equal(item.hybrid.configured.image, .75)
    for (const r of item.candidates) {
      assert.equal(r.policy, policy)
      assert.equal(r.sources, r.covered ? 3 : 1)
      assert.equal(r.displaced, !r.covered && r.movement < 0)
      if (!r.shortlist) {
        assert.equal(r.enhanced, r.original)
        assert.equal(r.combined, r.taxonomy)
        continue
      }
      assert.equal(r.availableWeight === null, policy === 'P04')
      const w = r.contributions
      assert.ok(Math.abs(r.combined - w.taxonomy - w.characteristic - w.image) < 1e-12)
      if (policy === 'P03' && !r.covered) {
        assert.equal(r.characteristic, null)
        assert.ok(Math.abs(r.combined - 100 * item.hybrid.effective.taxonomy * r.taxonomy) < 1e-12)
      }
    }
  }
  console.log('Global policies, cached query and evidence exports passed')
  for (const mode of ['C01', 'C02', 'C03', 'C04']) {
    await controls.first().selectOption(mode)
    await controls.nth(1).selectOption('20')
    await controls.nth(2).selectOption('5')
    await controls.nth(3).selectOption('2')
    await page.getByText(/Requested → actual/).waitFor()
    const pending = page.waitForEvent('download')
    await page.getByText('Export JSON').click()
    const item = JSON.parse(readFileSync(await (await pending).path()))
    const run = item.cascade
    assert.equal(run.architecture, mode)
    assert.equal(item.referenceCount, 5)
    assert.equal(item.representation, 'maximum')
    assert.deepEqual(run.requested, [20, 5, 2])
    assert.deepEqual(run.populations.map(ids => ids.length), run.actual)
    assert.equal(run.eliminated.length, 623 - run.actual[2])
    assert.deepEqual(run.expected, run.traces[fixture.expected])
    if (mode === 'C03' || mode === 'C04') assert.deepEqual(run.actual, run.requested)
    else assert.ok(run.actual[2] > 2)
    for (const id of run.populations[2]) assert.ok(run.populations[1].includes(id))
    await table.nth(20).locator('button').click()
    await page.getByText('Stage 1 · outside retrieval', { exact: true }).last().waitFor()
  }
  assert.equal(await page.evaluate(() => window.runs), 1)
  await page.setViewportSize({ width: 375, height: 840 })
  await page.locator('.language').click()
  await page.getByText(/ស្នើ → ជាក់ស្ដែង/).waitFor()
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= window.innerWidth))
  await page.locator('.language').click()
  await controls.nth(1).selectOption('10')
  await controls.first().selectOption('H03')
  console.log('Cascade controls, counts, inspection, localization and exports passed')
  const dataset = page.getByLabel('Characteristic dataset')
  const original = record.characteristics
  assert.equal(original.version, 'Original V02')
  await controls.nth(2).selectOption('623')
  await page.locator('.inspect').filter({ hasText: 'Banded Kingfisher' }).first().click()
  await controls.nth(2).selectOption('50')
  for (const method of ['characteristic', 'H03', 'C03']) {
    await controls.first().selectOption(method)
    for (const version of ['refined', 'original']) {
      await dataset.selectOption(version)
      const title = version === 'refined' ? 'Refined Kingfishers V1' : 'Original V02'
      await page.locator('.lab-version').filter({ hasText: title }).waitFor()
      if (version === 'refined') {
        const summary = page.getByText('Characteristics · ' + title, { exact: true })
        await summary.evaluate(element => { element.parentElement.open = true })
        await page.getByText(/Medium-sized compact kingfisher/).first().waitFor()
      }
      const pending = page.waitForEvent('download')
      await page.getByText('Export JSON').click()
      const item = JSON.parse(readFileSync(await (await pending).path()))
      assert.equal(item.characteristics.version, title)
      assert.match(item.characteristics.checksum, /^[a-f0-9]{64}$/)
      assert.equal(item.characteristics.checksum === original.checksum, version === 'original')
      const baseline = new Map(record.candidates.map(r => [r.id, r.characteristic]))
      const changes = item.candidates.filter(r => r.characteristic !== baseline.get(r.id))
      assert.equal(changes.length, version === 'refined' ? 3 : 0)
    }
  }
  assert.equal(await page.evaluate(() => window.runs), 1)
  await controls.first().selectOption('H03')
  await controls.nth(2).selectOption('50')
  console.log('V02 switching, descriptions, checksums and cached inference passed')
  const editor = page.locator('.trait-editor')
  const picker = editor.locator('.trait-picker')
  const species = picker.getByRole('button')
  const filter = picker.getByLabel('Review status')
  async function chooseSpecies(panel, query) {
    const control = panel.locator('.trait-picker')
    await control.getByRole('button').click()
    const input = control.getByRole('combobox', { name: /Search English/ })
    await input.fill(query)
    assert.equal(await control.getByRole('option').filter({ hasText: query }).count(), 1)
    await input.press('Enter')
  }
  const eared = 'b3f45ec6-a2a6-4841-ac56-c1c74ac3fcb1'
  await editor.getByText(/Bound 30 · Eligible 28 · Reviewed 6 · Encoded 6/).waitFor()
  await controls.nth(2).selectOption('623')
  const earedRow = page.locator('.inspect').filter({ hasText: 'Eared Pitta' }).first()
  await earedRow.focus()
  await earedRow.press('Enter')
  assert.match(await species.innerText(), /Eared Pitta/)
  assert.equal(await filter.inputValue(), 'all')
  assert.deepEqual(await filter.locator('option').allTextContents(),
    ['All (711)', 'With characteristics (30)', 'Draft (24)', 'Reviewed (6)'])
  for (const [status, count] of [['with', 30], ['approved', 6], ['draft', 24]]) {
    await filter.selectOption(status)
    await picker.getByText('Matching species · ' + count, { exact: true }).waitFor()
    await species.click()
    const list = picker.getByRole('listbox')
    assert.equal(await list.getByRole('option').count(), count)
    if (status !== 'with') assert.equal(await list.locator('[data-status=' + status + ']').count(), count)
    const input = picker.getByRole('combobox', { name: /Search English/ })
    const khmer = await list.locator('[lang=km]').first().innerText()
    await input.fill(khmer)
    assert.ok(await list.getByRole('option').count() > 0)
    await input.fill('no such bird xyz')
    await picker.getByText('Matching species · 0', { exact: true }).waitFor()
    await input.press('Escape')
    assert.ok(await species.evaluate(button => document.activeElement === button))
  }
  await filter.selectOption('all')
  await editor.getByText('Unreviewed draft').waitFor()
  await editor.getByText('No active characteristic evidence').waitFor()
  const scoreBefore = await earedRow.locator('xpath=../..').innerText()
  await editor.getByText('Edit traits').click()
  await editor.getByLabel(/Personal observations/).fill('Synthetic observation only')
  await editor.getByText('Copy observation to General').click()
  await editor.getByText('Save draft').click()
  await editor.getByText('Draft saved').waitFor()
  assert.equal(await earedRow.locator('xpath=../..').innerText(), scoreBefore)
  await editor.getByText('Edit traits').click()
  await editor.getByText('Add Male').click()
  page.once('dialog', dialog => dialog.accept())
  await editor.getByText('Cancel').click()
  const backupEvent = page.waitForEvent('download')
  await editor.getByText('Export complete backup').click()
  const backupPath = await (await backupEvent).path()
  const backup = JSON.parse(readFileSync(backupPath))
  assert.equal(backup.entries.length, 30)
  assert.equal(backup.entries.find(r => r.id === eared).status, 'draft')
  await chooseSpecies(editor, 'Megaceryle lugubris')
  await editor.getByText('Outside default identification').waitFor()
  await controls.nth(2).selectOption('50')
  await dataset.selectOption('refined')
  await page.locator('.lab-version').filter({ hasText: 'Refined Kingfishers V1' }).waitFor()
  await dataset.selectOption('original')
  assert.equal(await page.evaluate(() => window.runs), 1)
  const outsider = record.candidates.find(row => !row.shortlist)
  const outsiderName = await page.evaluate(async id => {
    const { loadResearch } = await import('/src/infrastructure/research.ts')
    return (await loadResearch()).byId.get(id).englishName
  }, outsider.id)
  await page.getByText('Clear', { exact: true }).click()
  await search.fill(outsiderName)
  await page.locator('.lab-search button').filter({ hasText: outsiderName }).first().click()
  await page.getByText(/Outside the shortlist/).last().waitFor()
  assert.ok(!JSON.stringify(record).includes('data:image'))
  const delta = Math.max(...record.candidates.map(r => Math.abs(r.taxonomy - fixture.taxonomy[r.id])))
  console.log('Chrome', browser.browser()?.version(), 'inference ms', record.inferenceMs, 'max taxonomy delta', delta,
    'Top 10 agreement by position', record.candidates.slice(0, 10).filter((r, i) => r.id === fixture.results.E04.final[i]).length)
  for (const theme of ['light', 'dark']) {
    await page.locator('nav select').selectOption(theme)
    await page.setViewportSize({ width: theme === 'dark' ? 375 : 1366, height: 840 })
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), theme)
    assert.ok(await page.evaluate(() => document.body.scrollWidth <= window.innerWidth))
  }
  await page.locator('.language').click()
  await page.getByText('នាំចេញ JSON').waitFor()
  await page.locator('.language').click()
  assert.equal(await page.evaluate(() => window.runs), 1)
  await page.getByText('Crop photo', { exact: true }).click()
  await page.locator('.crop-handle.nw').press('Shift+ArrowRight')
  await page.getByText('Apply crop').click()
  await identify.click()
  await table.first().waitFor()
  await page.getByText('Use original').click()
  assert.equal(await table.count(), 0)
  assert.equal(await page.evaluate(() => window.runs), 2)
  await page.reload()
  await chooseSpecies(editor, 'Eared Pitta')
  await editor.getByText('Draft saved').waitFor()
  await editor.getByLabel('Import backup').setInputFiles(backupPath)
  await editor.getByText('Backup imported').waitFor()
  await editor.getByText('Edit traits').click()
  await editor.getByLabel(/Personal observations/).fill('A later local note')
  await editor.getByText('Save draft').click()
  await editor.getByLabel('Import backup').setInputFiles(backupPath)
  await editor.getByText(/Existing edits conflict/).waitFor()
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= window.innerWidth))
  await species.click()
  const missing = picker.getByRole('listbox').locator('[data-status=missing]')
  assert.equal(await missing.count(), 681)
  await picker.getByRole('combobox', { name: /Search English/ }).press('ArrowDown')
  assert.ok(await page.evaluate(() => document.body.scrollWidth <= window.innerWidth))
  await missing.first().click()
  await species.locator('[data-status=missing]').waitFor()
  console.log('Draft editing, keyboard selection, persistence, backup and conflict checks passed')
  // Optional synthetic fixture generated by the private encoder smoke test.
  const privateRoot = 'tools/ai/outputs/ai-a06-2a/private/'
  const synthetic = privateRoot + 'synthetic.json'
  const encoded = privateRoot + 'V02-7f3f81c25ab167f9.json'
  if (existsSync(synthetic) && existsSync(encoded)) {
    const testPage = await browser.newPage()
    // Use a different page after clearing this disposable test context's draft only.
    await page.evaluate(() => {
      for (const key of Object.keys(window.localStorage)) {
        if (key.startsWith('birdnet.research.V02.')) window.localStorage.removeItem(key)
      }
    })
    await testPage.goto(origin + '/research/identify')
    const panel = testPage.locator('.trait-editor')
    await chooseSpecies(panel, 'Eared Pitta')
    await panel.getByLabel('Import backup').setInputFiles(synthetic)
    await panel.getByText('Reviewed — embedding not generated').waitFor()
    const statusFilter = panel.getByLabel('Review status')
    assert.equal(await statusFilter.locator('option').last().innerText(), 'Reviewed (7)')
    await panel.locator('.trait-choice [data-status=approved]').waitFor()
    await panel.getByLabel('Load and activate encoded package').setInputFiles(encoded)
    await panel.getByText(/Encoded 7/).waitFor()
    const method = testPage.getByLabel('Identification method')
    const scoring = testPage.getByLabel('Scoring policy')
    const version = testPage.getByLabel('Characteristic dataset')
    assert.equal(await method.inputValue(), 'characteristic')
    await scoring.selectOption('P02')
    for (const value of ['original', 'refined', 'expanded']) {
      await version.selectOption(value)
      await testPage.waitForFunction(v => document.querySelector('.experiment option:checked[value="' + v + '"]'), value)
      assert.equal(await method.inputValue(), 'H03')
      assert.equal(await scoring.inputValue(), 'P02')
    }
    await testPage.locator('input[type=file]:not([accept=".json"])').setInputFiles(fixture.photo.path)
    await testPage.locator('button.identify').click()
    await testPage.locator('tbody tr').first().waitFor({ timeout: 200000 })
    const download = testPage.waitForEvent('download')
    await testPage.getByText('Export JSON').click()
    const result = JSON.parse(readFileSync(await (await download).path()))
    assert.deepEqual([result.method, result.policy, result.retrieval, result.referenceCount, result.representation],
      ['H03', 'P02', 20, 5, 'maximum'])
    assert.deepEqual(Object.values(result.hybrid.effective), [1/3, 1/3, 1/3])
    const head = result.candidates.filter(r => r.shortlist)
    assert.equal(head.length, 20)
    for (const row of head) {
      const values = [row.taxonomy, row.characteristic, row.imageScore].filter(x => x !== null)
      assert.ok(Math.abs(row.combined - values.reduce((a, b) => a + b, 0) / values.length) < 1e-8)
    }
    for (const id of ['taxonomy', 'characteristic', 'reference', 'three', 'five', 'H01', 'H02', 'H03', 'C01', 'C02', 'C03', 'C04']) {
      await method.selectOption(id)
      assert.equal(await method.inputValue(), id)
      assert.equal(await version.inputValue(), 'expanded')
      if (id === 'H03') assert.equal(await scoring.inputValue(), 'P02')
    }
    assert.equal(await testPage.evaluate(() => window.runs), 1)
    await chooseSpecies(panel, 'Eared Pitta')
    await panel.getByText('Edit traits').click()
    await panel.getByLabel(/Personal observations/).fill('A synthetic change')
    await panel.getByText('Save draft').click()
    await panel.locator('.trait-choice [data-status=draft]').waitFor()
    assert.equal(await statusFilter.locator('option').last().innerText(), 'Reviewed (6)')
    await panel.getByText('Edit traits').click()
    await panel.getByText('Mark reviewed', { exact: true }).click()
    await panel.locator('.trait-choice [data-status=approved]').waitFor()
    assert.equal(await statusFilter.locator('option').last().innerText(), 'Reviewed (7)')
    await panel.getByLabel('Load and activate encoded package').setInputFiles(encoded)
    await panel.getByText(/Invalid or stale file/).waitFor()
    console.log('Synthetic package activation and stale-package rejection passed')
  }
  if (env.V05_BACKUP) {
    const lab = await browser.newPage()
    lab.on('pageerror', e => errors.push(e.message))
    // Only this temporary Chrome profile. Keep the already installed local model.
    await page.evaluate(() => {
      for (const key of Object.keys(window.localStorage)) {
        if (key.startsWith('birdnet.research.V02.')) window.localStorage.removeItem(key)
      }
    })
    await lab.goto(origin + '/research/identify')
    await lab.getByLabel('Import backup').setInputFiles(env.V05_BACKUP)
    await lab.getByText('Backup imported').waitFor()
    await lab.getByLabel('Load and activate encoded package').setInputFiles(privateRoot + 'V02-cfe4afc3c6f84a3c.json')
    await lab.getByText('V05 · Attribute comparison').click()
    await lab.getByLabel('Load v05.json').setInputFiles('tools/ai/outputs/v05/run-2/v05.json')
    await lab.getByLabel('Scoring policy').selectOption('P02')
    await lab.locator('input[type=file]:not([accept=".json"])').setInputFiles(fixture.photo.path)
    await lab.locator('button.identify').click()
    await lab.getByText('Competing attributes').waitFor({ timeout: 200000 })
    const mode = lab.getByRole('combobox', { name: 'Representation', exact: true })
    await mode.selectOption('V05-B')
    await mode.selectOption('V05-C')
    await lab.getByLabel(/Colour dominant/).check()
    await lab.getByLabel(/Head and face/).press('ArrowRight')
    await lab.getByText('Competing attributes').click()
    await lab.getByText(/black head .*chestnut-brown head/).waitFor()
    await lab.getByLabel('Search all 711 species').fill('Blue Pitta')
    await lab.locator('.lab-search button').filter({ hasText: 'Blue Pitta' }).first().click()
    const download = lab.waitForEvent('download')
    await lab.getByText('Export JSON').click()
    const item = JSON.parse(readFileSync(await (await download).path()))
    assert.equal(item.policy, 'P02')
    assert.equal(item.v05.settings.mode, 'V05-C')
    assert.equal(item.v05.settings.colour, true)
    assert.equal(item.v05.settings.weights.h, 2)
    assert.equal(item.v05.ranking.length, 28)
    assert.equal(item.v05.expectedRank, item.v05.ranking.find(r => r.id === item.expectedSpeciesId).rank)
    assert.equal(item.v05.pairs.length, 8)
    await lab.getByLabel('Characteristic dataset').selectOption('original')
    assert.equal(await mode.count(), 0)
    await lab.getByLabel('Characteristic dataset').selectOption('expanded')
    await lab.getByText('V05 · Attribute comparison').click()
    assert.equal(await mode.inputValue(), 'V05-C')
    await lab.setViewportSize({ width: 375, height: 812 })
    await lab.getByText('Characteristic ranking').click()
    assert.ok(await lab.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    assert.equal(await lab.evaluate(() => window.runs), 1)
    console.log('V05 settings, pairs, rank, export, dataset isolation and cached inference passed')
  }
  assert.deepEqual(errors, [])
  console.log('Controls, cached inference, investigations, export, themes, mobile and crop passed')
} finally {
  await browser?.close()
  await server.close()
}
