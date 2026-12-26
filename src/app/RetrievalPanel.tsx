import { useMemo, useState } from 'react'
import type { Bird } from '../modules/bird/catalogue'
import type { Scores } from '../modules/identification/research'
import { eligible } from '../infrastructure/traitDrafts'
import { characteristicCandidates, compareRetrieval } from '../modules/identification/retrieval'
import type { ResearchData } from '../infrastructure/research'
import { BirdNames } from '../shared/BirdNames'
import { CandidateTable } from './CandidateTable'
import './retrieval.css'

const labels = {
  en: {
    title: 'Independent retrieval', traits: 'Characteristics only', matched: 'BioCLIP · same species',
    full: 'BioCLIP · all eligible', export: 'Export retrieval JSON', species: 'Species ranking',
    family: 'Family ranking', count: 'Species', peak: 'Maximum', ranks: 'Species rank / first family member / family rank',
    help: 'All eligible species with characteristics compete before any shortlist. Families are ordered by their highest score.',
    metric: 'Species recall / family purity / family hit', pick: 'Choose an expected species in Compare characteristics for metrics.',
    meaning: 'Purity is the fraction of the first K species in the expected family. A hit means at least one. A dash means unavailable.',
    accuracy: 'Top family correct', tie: 'Equal scores share evidence. Species rank range', contributors: 'Contributors',
  },
  km: {
    title: 'ការស្វែងរកឯករាជ្យ', traits: 'តែលក្ខណៈ', matched: 'BioCLIP · ប្រភេទដូចគ្នា',
    full: 'BioCLIP · គ្រប់ប្រភេទមានសិទ្ធិ', export: 'នាំចេញលទ្ធផលស្វែងរក JSON', species: 'ចំណាត់ថ្នាក់ប្រភេទ',
    family: 'ចំណាត់ថ្នាក់អំបូរ', count: 'ប្រភេទ', peak: 'អតិបរមា', ranks: 'ថ្នាក់ប្រភេទ / សមាជិកអំបូរដំបូង / ថ្នាក់អំបូរ',
    help: 'ប្រភេទមានសិទ្ធិដែលមានលក្ខណៈទាំងអស់ចូលរួមមុនការជ្រើសរើស។ តម្រៀបអំបូរតាមពិន្ទុខ្ពស់បំផុត។',
    metric: 'រកឃើញប្រភេទ / សមាមាត្រអំបូរ / រកឃើញអំបូរ', pick: 'ជ្រើសប្រភេទរំពឹងទុកនៅផ្នែកប្រៀបធៀបលក្ខណៈ។',
    meaning: 'សមាមាត្រនៃប្រភេទ K ដំបូងដែលស្ថិតក្នុងអំបូររំពឹងទុក។ រកឃើញបើមានយ៉ាងតិចមួយ។ សញ្ញា — គឺគ្មានទិន្នន័យ។',
    accuracy: 'អំបូរដំបូងត្រឹមត្រូវ', tie: 'ពិន្ទុស្មើគ្នា។ ចន្លោះចំណាត់ថ្នាក់', contributors: 'សមាជិក',
  },
}
const modes = ['traits', 'matched', 'full'] as const
type Mode = typeof modes[number]

export function RetrievalPanel({ data, image, scores, expected, language }: {
  data: ResearchData, image: Float32Array, scores: Scores, expected?: Bird, language: keyof typeof labels
}) {
  const t = labels[language]
  const [open, setOpen] = useState(true)
  const [mode, setMode] = useState<Mode>('traits')
  const candidates = useMemo(() => characteristicCandidates(data.profiles, image, eligible, data.byId), [data, image])
  const rankings = useMemo(() => compareRetrieval(candidates, scores, data.byId, expected),
    [candidates, scores, data, expected])
  const view = rankings[mode]
  function download() {
    const catalogue = scores.map(({ id }) => {
      const { englishName, scientificName, khmerName } = data.byId.get(id)!
      return { id, englishName, scientificName, khmerName }
    })
    const result = { dataset: data.characteristics, model: data.meta.revision, taxonomy: data.meta.embeddings,
      expected: expected?.id ?? null, catalogue, rankings }
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' }))
    link.download = 'birdnet-retrieval.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
  }
  return <section className="retrieval">
    <details open={open} onToggle={e => setOpen(e.currentTarget.open)}>
      <summary>{t.title} · {data.characteristics.version}</summary>
      {open && <>
        <CandidateTable eligibleCount={eligible.size} ranked={rankings.traits.species} scores={scores} data={data} language={language} />
        <p>{t.help}</p>
        {expected ? <>
          <BirdNames bird={expected} />

          <div className="retrieval-metrics">{modes.map(key => {
            const m = rankings[key].metrics!
            return <div key={key}>
              <strong>{t[key]} ({rankings[key].species.length})</strong>
              <p>{t.ranks}<br />{m.rank ?? '—'} / {m.first ?? '—'} / {m.familyRank ?? '—'}</p>
              {m.best !== m.worst && <p>{t.tie} {m.best}–{m.worst}</p>}
              <p>{t.accuracy} · {m.familyAccuracy ?? '—'}</p>
              <strong>{t.metric}</strong>
              {m.at.map(item => <div key={item.k}>Top {item.k} · {item.recall ?? '—'} / {
                item.purity === null ? '—' : (100 * item.purity).toFixed(1) + '%'} / {item.familyHit ?? '—'}</div>)}
            </div>
          })}</div>
          <p>{t.meaning}</p>
        </> : <p>{t.pick}</p>}
        <div className="crop-actions">
          {modes.map(key => <button className="button" aria-pressed={mode === key} key={key}
            onClick={() => setMode(key)}>{t[key]} ({rankings[key].species.length})</button>)}
          <button className="button" onClick={download}>{t.export}</button>
        </div>
        <div className="retrieval-lists">
          <div><h3>{t.species}</h3>
            <ol>{view.species.map(item => <li key={item.id}>
              <BirdNames bird={data.byId.get(item.id)!} />
              {item.family} · {item.score.toFixed(6)}
            </li>)}</ol>
          </div>
          <div><h3>{t.family}</h3>
            <ol>{view.families.map(f => <li key={f.family}>
              <strong>{f.family}</strong> · {t.peak} {f.maximum.toFixed(6)}
              <div>{t.count} {f.count} · Top 5 / 10 / 20 · {f.top.join(' / ')}</div>
              <details><summary>{t.contributors}</summary>
                {f.ids.map(id => <BirdNames key={id} bird={data.byId.get(id)!} />)}
              </details>
            </li>)}</ol>
          </div>
        </div>
      </>}
    </details>
  </section>
}
