import { reliability } from '../src/modules/identification/reliability'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { Suggestions } from '../src/app/Suggestions'
import { labels } from '../src/app/labels'
import { downloadProgress, downloadSize, matchScore } from '../src/app/format'
import type { Match } from '../src/modules/identification/service'

test('cosine display preserves scale and distinguishes invalid and negative values', () => {
  expect([0, -0, 0.734, 0.7346, 1].map(matchScore)).toEqual(['0.0%', '0.0%', '73.4%', '73.5%', '100.0%'])
  expect(matchScore(-0.00001)).toBe('negative')
  expect(matchScore(-1)).toBe('negative')
  for (const score of [NaN, Infinity, -Infinity, 1.1, -1.1]) expect(matchScore(score)).toBe('unavailable')
})

test('download units and whole percentages reflect exact bytes and never round up to completion', () => {
  expect(downloadSize(343476107)).toBe('327.6 MiB')
  expect(downloadSize(2048)).toBe('2.0 KiB')
  expect(downloadSize(100)).toBe('100 B')
  expect(downloadProgress(171738053, 343476106)).toEqual({ amount: '163.8 / 327.6 MiB', percentage: '50%' })
  expect(downloadProgress(9999, 10000)?.percentage).toBe('99%')
  expect(downloadProgress(10000, 10000)?.percentage).toBe('100%')
  expect(downloadProgress(0, 0)).toBeUndefined()
  expect(downloadProgress(10, NaN)).toBeUndefined()
  expect(downloadProgress(101, 100)).toBeUndefined()
})

const matches = [0.91, 0.70, 0.6999, 0.6, 0.5].map((score, i): Match => ({
  id: '00000000-0000-4000-8000-00000000000' + i,
  englishName: 'Bird ' + i, scientificName: 'Genus species', khmerName: 'បក្សី',
  taxonomyStatus: 'MATCHED', occurrenceStatus: i === 0 ? 'POTENTIAL' : 'RECORDED', score,
}))

function render(items: Match[], t = labels.en) {
  return renderToStaticMarkup(<Suggestions matches={items} t={t} onOpen={() => {}} onReject={() => {}} />)
}

test('both languages show two ordered suggestions, UUID links, local fallback and expert notice', () => {
  const before = structuredClone(matches)
  for (const t of [labels.en, labels.km]) {
    const html = render(matches, t)
    expect(html).toContain(t.reference)
    expect(html).toContain('aria-pressed="true" aria-label="' + t.compare + ' Bird 0"')
    expect(html.match(/aria-pressed="false"/g)).toHaveLength(1)
    expect(html.match(/class="details-link"/g)).toHaveLength(2)
    expect(html).toContain(t.moreMatches)
    expect(html).toContain(t.none)
    expect(html).toContain(t.expert)
    expect(html).toContain(t.potential)
    expect(html).toContain(t.note)
    expect(html.match(/class="perched"/g)).toHaveLength(3)
    // A potential winner never transfers its highlight to a recorded runner-up.
    expect(html).not.toContain('class="best"')
    for (const match of matches.slice(0, 2)) {
      expect(html).toContain('#directory/' + match.id)
      expect(html).toContain(match.englishName)
      expect(html).toContain(match.scientificName)
      expect(html).toContain('បក្សី')
      expect(html).toContain(matchScore(match.score))
    }
    expect(html).not.toContain('Bird 2')
    expect(html).not.toContain(t.keyFeatures)
    expect(html).not.toContain(t.noTips)
    expect(html).toContain('class="selected-detail-link"')
  }
  expect(matches).toEqual(before)
})

test('short lists, unresolved and invalid suggestions do not imply verification', () => {
  const html = render([{ ...matches[0], taxonomyStatus: 'PENDING_REVIEW', score: NaN },
    { ...matches[1], score: -0.3 }])
  expect(html).toContain(labels.en.unresolved)
  expect(html).toContain(labels.en.noScore)
  expect(html).toContain(labels.en.negativeScore)
  expect(html).not.toContain('class="best"')
  expect(html).not.toContain(labels.en.moreMatches)
})

test('the original estimate is inside the reference frame and never belongs to a selectable row', () => {
  const value = reliability(matches.map(m => m.score), false, 'test')
  const html = renderToStaticMarkup(<Suggestions matches={matches} t={labels.en} reliability={value}
    onOpen={() => {}} onReject={() => {}}><div id="upload" /></Suggestions>)
  expect(html).toContain('aria-label="Prediction reliability · Bird 0"')
  expect(html).toContain(value.estimatedConfidence!.toFixed(1) + '%')
  expect(html).toMatch(/class="reference-frame".*class="photo-status".*class="estimate-details".*class="comparison-info"/)
  expect(html).toContain('Not yet validated for the full catalogue')
  expect(html).toContain('Top-1 − Top-2')
  expect(html).toContain('Observed accuracy')
  expect(html).not.toContain('class="photo-count"')
  expect(html.indexOf('class="reference"')).toBeLessThan(html.indexOf('class="comparison-info"'))
  expect(html.match(/class="reliability"/g)).toHaveLength(1)
})
