import { loadV08 } from '../infrastructure/v08'
import { V07Panel } from './V07Panel'
import { usePreference } from './usePreference'
import { restoreExpanded, restoreMorphology, storePackage } from '../infrastructure/researchPackages'
import { eligible } from '../infrastructure/traitDrafts'
import { RetrievalPanel } from './RetrievalPanel'
import { CharacteristicComparison } from './CharacteristicComparison'
import { PromptLab } from './PromptLab'
import { Attributes, useAttributes } from './Attributes'
import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { readWeights, rememberWeights, downloadCase, loadResearch, loadRefined, type ResearchData } from '../infrastructure/research'
import { findBirds, initialFilters, type Bird } from '../modules/bird/catalogue'
import type { Crop } from '../modules/identification/crop'
import { hybridPlan, type Architecture, type Policy, type Evidence, counts, displayRows, measure, rerank, type Column, type Method, type Prediction, type Representation } from '../modules/identification/research'
import { cascade, cascades, type Cascade, type Run } from '../modules/identification/cascade'
import { BirdNames } from '../shared/BirdNames'
import { BirdSummary } from './BirdSummary'
import type { State } from './runtime'
import { TraitEditor } from './TraitEditor'
import { BundleLoader, MorphologyPanel, useMorphology } from './MorphologyPanel'
import './research.css'

type Language = 'en' | 'km'
const copy = {
  en: {
    need: 'Load the encoded V06.3 package using Load V06 bundle.', packageMissing: 'Selected package unavailable. Reload it or choose another dataset.',
    storage: 'Package could not be saved. Reload it next time.', coverage: 'Eligible characteristic coverage',
    discard: 'Discard unsaved characteristic changes?', dataset: 'Characteristic dataset', unavailable: 'Refined data unavailable. Check the local AI-A06.1 package and retry.',
    C01: 'Independent · images first', C02: 'Independent · characteristics first',
    C03: 'Cumulative · images first', C04: 'Cumulative · characteristics first',
    middle: 'Keep after stage 2', final: 'Keep after stage 3', retained: 'Requested → actual',
    stage: 'Stage', kept: 'Kept', decision: 'Outcome', survived: 'Retained',
    retrievalCut: 'Stage 1 · outside retrieval', middleCut: 'Stage 2 · below cutoff', finalCut: 'Stage 3 · below cutoff',
    independent: 'Rank by each source alone. Missing scores (—) keep their slots and can exceed the requested count.',
    cumulative: 'Average all available evidence so far, including taxonomy. — means unavailable.',
    rankScore: 'Rank / score', finalRank: 'Final rank',
    H01: 'Characteristics → Images', H02: 'Images → Characteristics', H03: 'Joint hybrid',
    policy: 'Scoring policy', P01: 'Fixed positions', P02: 'Available-evidence average',
    P03: 'Additive points', P04: 'Baseline-relative adjustment', coefficient: 'Shared C and R coefficient',
    available: 'Available weight', displaced: 'Displaced', channels: 'Sources',
    global: 'All shortlisted species can move. — means unavailable. Outside the shortlist the original rank and cosine stay unchanged.',
    points: 'Combined scores inside the shortlist are points. Missing terms add no points.',
    imageScore: 'Image cosine', image: 'Reference images', effective: 'Effective weights', joint: 'Relative weights',
    raw: 'Raw cosines', weighted: 'Weighted contributions', intermediateRank: 'Stage 1 rank', intermediate: 'Stage 1 score',
    settings: 'Research settings', method: 'Identification method', jointHint: 'Select to use Joint hybrid (H03)', taxonomy: 'Original BioCLIP', characteristic: 'Characteristics', reference: 'One-shot',
    three: 'Three-shot', five: 'Five-shot', representation: 'Reference representation', prototype: 'Normalized mean prototype',
    maximum: 'Maximum similarity', mean: 'Mean similarity', photo: 'Reference photo',
    weight: 'Enhancement weight', retrieval: 'Retrieve', display: 'Display', all: 'All', top: 'Top',
    original: 'Original', enhanced: 'Enhanced', movement: 'Move', combined: 'Combined', species: 'Species',
    covered: 'Coverage', shortlist: 'Shortlist', yes: 'Yes', no: 'No', changed: 'First choice changed',
    eligible: 'Eligible', inference: 'Inference', timing: 'Reranking', expected: 'Expected species',
    selected: 'Selected species', search: 'Search all 711 species', clear: 'Clear', notes: 'Research notes',
    conditions: 'Plumage or photo conditions', save: 'Export JSON', failure: 'Unable to export this case.',
    missing: 'Reference preview unavailable', excluded: 'Excluded by the default identification policy. No rank.',
    outside: 'Outside the shortlist. Reranking cannot move this species.', predictions: 'Prediction comparison',
    help: 'Cosine similarity · — means unavailable. Only covered shortlist positions can move. Combined scores do not determine global order.',
    ready: 'Ready for a photo', cached: 'Scores cached', profiles: 'Research species',
    setup: 'Check the local catalogue and run a03_ui.py, then reload.', loading: 'Checking research assets…',
    general: 'General', male: 'Male', female: 'Female', juvenile: 'Juvenile', none: 'No matches',
  },
  km: {
    need: 'សូមផ្ទុកកញ្ចប់ V06.3 ដែលបានបម្លែងតាមរយៈប៊ូតុងផ្ទុកកញ្ចប់ V06។', packageMissing: 'រកមិនឃើញកញ្ចប់ដែលបានជ្រើស។ សូមផ្ទុកឡើងវិញ ឬជ្រើសសំណុំផ្សេង។',
    storage: 'រក្សាទុកកញ្ចប់មិនបាន។ សូមផ្ទុកឡើងវិញលើកក្រោយ។', coverage: 'ប្រភេទមានសិទ្ធិដែលមានលក្ខណៈ',
    discard: 'បោះបង់ការកែប្រែ?', dataset: 'សំណុំទិន្នន័យលក្ខណៈ', unavailable: 'គ្មានទិន្នន័យកែលម្អ។ សូមពិនិត្យ AI-A06.1 រួចសាកឡើងវិញ។',
    C01: 'ឯករាជ្យ · រូបយោងមុន', C02: 'ឯករាជ្យ · លក្ខណៈមុន',
    C03: 'បូកបញ្ចូល · រូបយោងមុន', C04: 'បូកបញ្ចូល · លក្ខណៈមុន',
    middle: 'រក្សាក្រោយដំណាក់កាលទី២', final: 'រក្សាក្រោយដំណាក់កាលទី៣', retained: 'ស្នើ → ជាក់ស្ដែង',
    stage: 'ដំណាក់កាលទី', kept: 'រក្សា', decision: 'លទ្ធផល', survived: 'បានរក្សាទុក',
    retrievalCut: 'ទី១ · ក្រៅបញ្ជី', middleCut: 'ទី២ · ក្រោមកម្រិតកំណត់', finalCut: 'ទី៣ · ក្រោមកម្រិតកំណត់',
    independent: 'ចាត់លំដាប់តាមប្រភពនីមួយៗ។ ពិន្ទុខ្វះ (—) រក្សាទីតាំង ហើយអាចលើសចំនួនស្នើ។',
    cumulative: 'មធ្យមនៃទិន្នន័យដែលមាន រួមទាំងចំណាត់ថ្នាក់ដើម។ — គ្មានទិន្នន័យ។',
    rankScore: 'លំដាប់ / ពិន្ទុ', finalRank: 'លំដាប់ចុងក្រោយ',
    H01: 'លក្ខណៈ → រូបយោង', H02: 'រូបយោង → លក្ខណៈ', H03: 'បញ្ចូលរួម',
    policy: 'វិធីគណនាពិន្ទុ', P01: 'ទីតាំងថេរ', P02: 'មធ្យមតាមទិន្នន័យដែលមាន',
    P03: 'បូកពិន្ទុ', P04: 'កែតម្រូវធៀបនឹងពិន្ទុដើម', coefficient: 'មេគុណរួម C និង R',
    available: 'ទម្ងន់ដែលមាន', displaced: 'ត្រូវបានរុញចុះ', channels: 'ប្រភព',
    global: 'គ្រប់ប្រភេទក្នុងបញ្ជីខ្លីអាចផ្លាស់ប្តូរលំដាប់។ — គ្មានទិន្នន័យ។ ក្រៅបញ្ជីខ្លីរក្សាលំដាប់និងកូស៊ីនុសដើម។',
    points: 'ពិន្ទុរួមក្នុងបញ្ជីខ្លីជាផលបូកពិន្ទុ។ ប្រភពដែលខ្វះមិនបន្ថែមពិន្ទុទេ។',
    imageScore: 'កូស៊ីនុសរូប', image: 'រូបយោង', effective: 'ទម្ងន់ចុងក្រោយ', joint: 'ទម្ងន់ធៀប',
    raw: 'កូស៊ីនុសដើម', weighted: 'ពិន្ទុតាមទម្ងន់', intermediateRank: 'លំដាប់ដំណាក់កាលទី១', intermediate: 'ពិន្ទុដំណាក់កាលទី១',
    settings: 'ការកំណត់ការស្រាវជ្រាវ', method: 'វិធីសាស្ត្រកំណត់អត្តសញ្ញាណ', jointHint: 'ជ្រើសរើសដើម្បីប្រើវិធីចម្រុះ (H03)', taxonomy: 'BioCLIP ដើម', characteristic: 'លក្ខណៈ', reference: 'រូបយោងមួយ',
    three: 'រូបយោងបី', five: 'រូបយោងប្រាំ', representation: 'វិធីបញ្ចូលរូបយោង', prototype: 'វ៉ិចទ័រមធ្យមប្រវែងមួយ',
    maximum: 'ភាពស្រដៀងអតិបរមា', mean: 'ភាពស្រដៀងមធ្យម', photo: 'រូបយោង',
    weight: 'ទម្ងន់បន្ថែម', retrieval: 'ទាញយក', display: 'បង្ហាញ', all: 'ទាំងអស់', top: 'កំពូល',
    original: 'ដើម', enhanced: 'ក្រោយកែ', movement: 'បម្រែបម្រួល', combined: 'ពិន្ទុរួម', species: 'ប្រភេទ',
    covered: 'មានទិន្នន័យ', shortlist: 'បញ្ជីខ្លី', yes: 'បាទ/ចាស', no: 'ទេ', changed: 'ជម្រើសដំបូងបានផ្លាស់ប្តូរ',
    eligible: 'មានសិទ្ធិ', inference: 'ពេលវិភាគ', timing: 'ពេលរៀបចំណាត់ថ្នាក់', expected: 'ប្រភេទរំពឹងទុក',
    selected: 'ប្រភេទដែលបានជ្រើស', search: 'ស្វែងរកទាំង ៧១១ ប្រភេទ', clear: 'សម្អាត', notes: 'កំណត់ត្រាស្រាវជ្រាវ',
    conditions: 'សម្បុររោម ឬលក្ខខណ្ឌរូបថត', save: 'នាំចេញ JSON', failure: 'មិនអាចនាំចេញបានទេ។',
    missing: 'គ្មានរូបយោង', excluded: 'មិនស្ថិតក្នុងបញ្ជីកំណត់។ គ្មានចំណាត់ថ្នាក់។',
    outside: 'នៅក្រៅបញ្ជីខ្លី។ មិនអាចផ្លាស់ប្តូរចំណាត់ថ្នាក់បានទេ។', predictions: 'ប្រៀបធៀបលទ្ធផល',
    help: 'ភាពស្រដៀងកូស៊ីនុស · — គ្មានទិន្នន័យ។ ផ្លាស់ប្ដូរតែប្រភេទមានទិន្នន័យក្នុងបញ្ជីខ្លី។ ពិន្ទុរួមមិនកំណត់លំដាប់ទាំងមូលទេ។',
    ready: 'រង់ចាំរូបថត', cached: 'រក្សាពិន្ទុរួច', profiles: 'ប្រភេទស្រាវជ្រាវ',
    setup: 'ពិនិត្យបញ្ជី និងដំណើរការ a03_ui.py រួចផ្ទុកឡើងវិញ។', loading: 'កំពុងពិនិត្យទិន្នន័យ…',
    general: 'ទូទៅ', male: 'ឈ្មោល', female: 'ញី', juvenile: 'មិនទាន់ពេញវ័យ', none: 'រកមិនឃើញ',
  },
}
type Labels = typeof copy.en
function contributions(row: Prediction) {
  const c = row.contributions
  if (!c) return '—'
  const trait = row.characteristic === null ? '—' : c.characteristic.toFixed(5)
  const image = row.imageScore === null ? '—' : c.image.toFixed(5)
  return `B ${c.taxonomy.toFixed(5)} · C ${trait} · R ${image}`
}

const standard: Column[] = ['original', 'enhanced', 'taxonomy', 'characteristic', 'reference', 'combined', 'movement']

function columnsFor(rows: Prediction[]): Column[] {
  if (rows[0]?.hybrid) {
    const middle: Column[] = rows[0].intermediateRank === null ? [] : ['intermediateRank', 'intermediate']
    return ['original', 'enhanced', 'taxonomy', 'characteristic', 'imageScore', ...middle, 'combined', 'movement']
  }
  const column = rows.some(r => r.five !== null) ? 'five' : rows.some(r => r.three !== null) ? 'three' : null
  return column ? [...standard.slice(0, 5), column, 'combined', 'movement'] : standard
}

function value(row: Prediction, column: Column) {
  const n = row[column]
  if (n === null) return '—'
  if (column === 'combined' && row.shortlist && row.policy === 'P03') return n.toFixed(5) + ' / 100'
  if (column === 'movement') return n > 0 ? '+' + n : n
  return column === 'intermediateRank' || column === 'original' || column === 'enhanced' ? n : n.toFixed(5)
}

function Preview({ id, t }: { id?: string, t: Labels }) {
  const [failed, setFailed] = useState(false)
  return id && !failed ? <img loading="lazy" src={'/_research/' + id + '.webp'} alt={t.photo}
    onError={() => setFailed(true)} /> : <p>{t.missing}</p>
}

function Investigation({ bird, data, rows, t, run, selected = false }: {
  bird: Bird, data: ResearchData, rows: Prediction[], t: Labels, run?: Run, selected?: boolean
}) {
  const columns: Column[] = run ? ['original', 'taxonomy', 'characteristic', 'imageScore'] : columnsFor(rows)
  const row = rows.find(r => r.id === bird.id)
  const profile = data.profiles.get(bird.id)
  return <div className="investigation">
    <BirdNames bird={bird} />
    {row ? <>
      <p>{t.eligible} · {t.shortlist} {row.shortlist ? t.yes : t.no} · {t.covered} {row.covered ? t.yes : t.no}</p>
      {run && <p><strong>{t[run.traces[row.id].reason]}</strong> · {t.finalRank} {run.traces[row.id].finalRank ?? '—'}</p>}
      <dl>{columns.map(col => <div key={col}><dt>{t[col]}</dt><dd>{value(row, col)}</dd></div>)}</dl>
      {row.contributions && <p>{t.weighted} · {contributions(row)}</p>}
      {!row.shortlist && <p>{t.outside}</p>}
    </> : rows.length ? <p>{t.excluded}</p> : null}
    {selected && <>
      {row?.analysis ? <div className="lab-references">
        {row.analysis.individual.slice(0, row.five !== null ? 5 : row.three !== null ? 3 : 1).map(ref =>
          <figure key={ref.referenceId}>
            <Preview id={ref.referenceId} t={t} />
            <figcaption>{t.photo} #{ref.index} · <strong>{ref.score.toFixed(5)}</strong>
              <details><summary>SHA-256</summary>{ref.referenceId}</details>
            </figcaption>
          </figure>)}
      </div> : <p>{t.missing}</p>}
      {(profile?.characteristic || profile?.encodedPrompt) && <>
        <details><summary>{t.characteristic} · {data.characteristics.version}</summary>
          {profile.encodedPrompt && <p lang="en">{profile.encodedPrompt.text} · {profile.encodedPrompt.tokens}/77</p>}
          {Object.entries(profile.descriptions).map(([group, lines]) =>
            <div key={group}><strong>{t[group as keyof Labels]}</strong><p lang="en">{lines.join(' ')}</p></div>)}
        </details>
      </>}
    </>}
  </div>
}

function StageTable({ run, rows, data, display, t, selected, select }: {
  run: Run, rows: Prediction[], data: ResearchData, display: number, t: Labels, selected: string, select: (id: string) => void
}) {
  const cumulative = run.scoring === 'cumulative'
  const second = (cumulative ? 'B + ' : '') + run.order[0]
  const third = cumulative ? 'B + C + R' : run.order[1]
  return <section className="lab-table">
    <h2>{t.predictions}</h2>
    <p>{t[run.scoring]} B = {t.taxonomy} · C = {t.characteristic} · R = {t.imageScore}</p>
    <p>{t.retained} · {run.requested.map((n, i) => n + ' → ' + run.actual[i]).join(' · ')}</p>
    <div className="table-scroll" tabIndex={0}>
      <table aria-label={t.predictions}>
        <thead><tr>
          <th>{t.original}</th><th>{t.species}</th><th>B</th><th>C</th><th>R</th>
          <th>{t.stage} 2 · {second} · {t.rankScore}</th><th>{t.kept}</th>
          <th>{t.stage} 3 · {third} · {t.rankScore}</th><th>{t.kept}</th>
          <th>{t.finalRank}</th><th>{t.decision}</th>
        </tr></thead>
        <tbody>{rows.slice(0, display).map(row => {
          const { second, third, finalRank, reason } = run.traces[row.id]
          return <tr key={row.id} data-selected={selected === row.id} onClick={() => select(row.id)}>
            <td>{row.original}</td>
            <td><button className="inspect" aria-pressed={selected === row.id}>
              <BirdNames bird={data.byId.get(row.id)!} />
            </button></td>
            <td>{value(row, 'taxonomy')}</td><td>{value(row, 'characteristic')}</td><td>{value(row, 'imageScore')}</td>
            <td>{second ? second.rank + ' / ' + (second.score?.toFixed(5) ?? '—') : '—'}</td>
            <td>{second ? second.kept ? t.yes : t.no : '—'}</td>
            <td>{third ? third.rank + ' / ' + (third.score?.toFixed(5) ?? '—') : '—'}</td>
            <td>{third ? third.kept ? t.yes : t.no : '—'}</td>
            <td>{finalRank ?? '—'}</td><td>{t[reason]}</td>
          </tr>
        })}</tbody>
      </table>
    </div>
  </section>
}

const Comparison = memo(function Comparison({ rows, data, display, t, selected, select }: {
  rows: Prediction[], data: ResearchData, display: number, t: Labels, selected: string, select: (id: string) => void
}) {
  const [sort, setSort] = useState<{ key: Column, asc: boolean }>({ key: 'enhanced', asc: true })
  const columns = columnsFor(rows)
  const current = columns.includes(sort.key) ? sort : { key: 'enhanced' as const, asc: true }
  const visible = displayRows(rows, display, current.key, current.asc)
  function heading(key: Column) {
    const active = current.key === key
    return <th key={key} aria-sort={active ? (current.asc ? 'ascending' : 'descending') : undefined}>
      <button onClick={() => setSort({ key, asc: active ? !current.asc : key === 'original' || key === 'enhanced' })}>
        {t[key]} {active ? current.asc ? '↑' : '↓' : '↕'}
      </button>
    </th>
  }
  return <section className="lab-table">
    <h2>{t.predictions} · {visible.length} / {rows.length}</h2>
    {rows[0]?.hybrid && <p>{t.raw} · B = {t.taxonomy} · C = {t.characteristic} · R = {t.imageScore}</p>}
    <p>{!rows[0]?.policy || rows[0].policy === 'P01' ? t.help : t.global} {rows[0]?.policy === 'P03' && t.points}</p>
    <div className="table-scroll" tabIndex={0}>
      <table aria-label={t.predictions}>
        <thead><tr>{columns.slice(0, 2).map(heading)}<th>{t.species}</th>{columns.slice(2).map(heading)}
          <th>{t.covered}</th><th>{t.shortlist}</th>
          {rows[0]?.hybrid && <><th>{t.weighted}</th><th>{rows[0].policy === 'P04' ? t.channels : t.available}</th><th>{t.displaced}</th></>}</tr></thead>
        <tbody>{visible.map(row => {
          const bird = data.byId.get(row.id)!
          return <tr key={row.id} data-selected={selected === row.id} onClick={() => select(row.id)}>
            <td>{row.original}</td><td>{row.enhanced}</td>
            <td><button className="inspect" aria-pressed={selected === row.id}>
              <BirdSummary bird={bird}><BirdNames bird={bird} /></BirdSummary>
            </button></td>
            {columns.slice(2).map(key => <td key={key}>{value(row, key)}</td>)}
            <td>{row.covered ? t.yes : t.no}</td><td>{row.shortlist ? t.yes : t.no}</td>
            {row.hybrid && <>
              <td>{contributions(row)}</td>
              <td>{row.availableWeight === null ? (row.shortlist ? row.sources + '/3' : '—') : (100 * row.availableWeight).toFixed(2) + '%'}</td>
              <td>{row.displaced ? t.yes : t.no}</td>
            </>}
          </tr>
        })}</tbody>
      </table>
    </div>
  </section>
})

function CaseForm({ data, rows, t, run, save, attributes, expected, setExpected }: {
  expected?: Bird, setExpected: (bird?: Bird) => void
  attributes: ReturnType<typeof useAttributes>['result']
  run?: Run,
  data: ResearchData, rows: Prediction[], t: Labels,
  save: (expected: string | null, notes: string, conditions: string) => Promise<void>
}) {
  const [query, setQuery] = useState('')
  const [notes, setNotes] = useState('')
  const [conditions, setConditions] = useState('')
  const [error, setError] = useState(false)
  const matches = useMemo(() => query.trim() ? findBirds(data.birds, { ...initialFilters, query }) : [], [data, query])
  async function submit() {
    setError(false)
    try { await save(expected?.id ?? null, notes, conditions) } catch { setError(true) }
  }
  return <section>
    <h2>{t.expected}</h2>
    {expected ? <>
      <button className="button" onClick={() => setExpected(undefined)}>{t.clear}</button>
      {attributes && <p>V05 · # {attributes.ranking.find(r => r.id === expected.id)?.rank ?? '—'}</p>}
      <Investigation bird={expected} run={run} rows={rows} data={data} t={t} />
    </> : <>
      <input type="search" className="input" aria-label={t.search} placeholder={t.search} value={query}
        onChange={e => setQuery(e.target.value)} />
      {query && <div className="lab-search">{matches.length ? matches.map(b =>
        <button key={b.id} onClick={() => { setExpected(b); setQuery('') }}><BirdNames bird={b} /></button>) : t.none}</div>}
    </>}
    <label>{t.conditions}<input className="input" value={conditions} onChange={e => setConditions(e.target.value)} /></label>
    <label>{t.notes}<textarea className="input" rows={2} value={notes} onChange={e => setNotes(e.target.value)} /></label>
    <button className="button primary" onClick={submit}>{t.save}</button>
    {error && <p role="alert">{t.failure}</p>}
  </section>
}

function validEvidence(value: Evidence) {
  return !!value && [value.taxonomy, value.characteristic, value.image].every(x => Number.isFinite(x) && x >= 0 && x <= 1)
}

interface Props { file?: File, crop?: Crop, result?: State['result'], language: Language }

export default function Research({ file, crop, result, language }: Props) {
  const t = copy[language]
  const [target, setTarget] = useState<{ image?: Float32Array, bird?: Bird }>()
  const expected = target?.image === result?.image ? target?.bird : undefined
  function setExpected(bird?: Bird) { setTarget({ image: result?.image, bird }) }
  const [original, setOriginal] = useState<ResearchData>()
  const [refined, setRefined] = useState<ResearchData>()
  const [dataset, setDataset] = useState<'original' | 'refined' | 'expanded' | 'v06' | 'v061' | 'v08'>('v08')
  const [v08, setV08] = useState<Awaited<ReturnType<typeof loadV08>>>()
  const [v08Mode, setV08Mode] = useState<'combined' | 'anatomy'>('combined')
  const [storageError, setStorageError] = useState(false)
  const [overlayState, setOverlayState] = useState<'idle' | 'loading' | 'failed'>('idle')
  const [expanded, setExpanded] = useState<ResearchData>()
  const [dirty, setDirty] = useState(false)
  const [reset, setReset] = useState(0)
  const [loadingBundle, setLoadingBundle] = useState(false)
  const anatomy = useMorphology(original)
  const birdTypes = useMorphology(original, 'B')
  const morphology = dataset === 'v061' ? anatomy : birdTypes
  const data = dataset === 'v08' ? v08?.[v08Mode] : dataset === 'v06' || dataset === 'v061' ? morphology.view : dataset === 'expanded' ? expanded : dataset === 'refined' ? refined : original
  async function chooseDataset(next: typeof dataset) {
    if (!original) return
    setOverlayState('idle')
    if (next === 'refined' && !refined) {
      setOverlayState('loading')
      try {
        setRefined(await loadRefined(original))
        setOverlayState('idle')
      } catch {
        setOverlayState('failed')
        return
      }
    }
    setDataset(next)
  }
  const [failed, setFailed] = useState(false)
  const [mode, setMode] = usePreference<Method | Architecture | Cascade>('method', 'characteristic',
    ['taxonomy', 'characteristic', 'reference', 'three', 'five', 'H01', 'H02', 'H03', ...cascades])
  const [shots, setShots] = usePreference<'reference' | 'three' | 'five'>('shots', 'five', ['reference', 'three', 'five'])
  const [layers, setLayers] = usePreference<Evidence>('layers', { taxonomy: 0, characteristic: .5, image: .5 }, validEvidence)
  const [choice, setPolicy] = usePreference<Policy>('policy', 'P01', ['P01', 'P02', 'P03', 'P04'])
  const [coefficient, setCoefficient] = usePreference<number>('coefficient', .25, [.25, .5, .75])
  const policy = mode === 'H03' ? choice : 'P01'
  const [joint, setJoint] = usePreference<Evidence>('joint', { taxonomy: .5, characteristic: .5, image: .5 },
    value => validEvidence(value) && value.taxonomy + value.characteristic + value.image > 0)
  const [imageMode, setImageMode] = usePreference<Representation>('hybridRepresentation', 'maximum', ['maximum', 'prototype', 'mean'])
  const hybrid = mode === 'H01' || mode === 'H02' || mode === 'H03'
  const plan = useMemo(() => hybrid ? hybridPlan(mode, mode === 'H03' ? joint : layers) : undefined,
    [mode, hybrid, joint, layers])
  const isCascade = mode === 'C01' || mode === 'C02' || mode === 'C03' || mode === 'C04'
  const method = hybrid || isCascade ? shots : mode
  const multiple = method === 'three' || method === 'five'
  const [singleMode, setSingleMode] = usePreference<Representation>('singleRepresentation', 'prototype', ['maximum', 'prototype', 'mean'])
  const representation = hybrid || isCascade ? imageMode : singleMode
  const setRepresentation = hybrid || isCascade ? setImageMode : setSingleMode
  const [weights, setWeights] = useState(readWeights)
  const [k, setK] = usePreference<number>('k', 20, counts)
  const [middle, setMiddle] = usePreference<number>('middle', 10, [2, 3, ...counts])
  const [end, setEnd] = usePreference<number>('end', 5, [2, 3, ...counts])
  const m = Math.min(middle, k)
  const n = Math.min(end, m)
  const [display, setDisplay] = usePreference<number>('display', 50, counts)
  const [selection, setSelection] = useState<{ input?: Float32Array, id: string }>()
  const investigation = useRef<HTMLElement>(null)
  useEffect(() => rememberWeights(weights), [weights])
  useEffect(() => {
    let active = true
    loadResearch().then(async base => {
      if (!active) return
      const [current, previous, overlay, latest] = await Promise.all([
        restoreMorphology(base, 'v06').catch(() => undefined),
        restoreMorphology(base, 'v061').catch(() => undefined),
        restoreExpanded(base).catch(() => undefined),
        loadV08(base).catch(() => undefined),
      ])
      if (!active) return
      birdTypes.setLoaded(current)
      anatomy.setLoaded(previous)
      setExpanded(overlay)
      setV08(latest)
      setOriginal(base)
    }, () => { if (active) setFailed(true) })
    return () => { active = false }
  }, [])
  const scores = useMemo(() => result?.image && data && measure(result.matches, result.image, data.profiles), [result, data])
  const weight = isCascade || method === 'taxonomy' ? 0 : weights[method]
  const experiment = useMemo(() => {
    if (!scores) return
    const start = performance.now()
    const rows = rerank(scores, method, k, weight / 100, representation, plan, policy, coefficient)
    const run = isCascade ? cascade(rows, mode, [k, m, n]) : undefined
    return { rows, run, ms: performance.now() - start }
  }, [scores, method, k, weight, representation, plan, policy, coefficient, isCascade, mode, m, n])
  const attributes = useAttributes(data, result?.image)
  if (failed) return <p role="alert">{t.setup}</p>
  if (!original) return <p role="status">{t.loading}</p>
  const coverage = data && [...data.profiles.values()].filter(p => p.characteristic && eligible.has(p.id)).length
  const catalogue = data ?? original
  const rows = experiment?.rows
  const run = experiment?.run
  const winner = run ? rows?.find(row => row.id === run.populations[2][0]) : rows?.[0]
  const first = rows?.find(row => row.original === 1)
  const selected = selection && (dirty || selection.input === result?.image) ? selection.id : winner?.id
  const active = catalogue.byId.get(selected ?? '') ?? catalogue.birds[0]
  function inspect(id: string) {
    if (dirty) {
      if (!window.confirm(t.discard)) return
      setDirty(false)
      setReset(reset + 1)
    }
    setSelection({ input: result?.image, id })
    investigation.current?.focus()
  }
  function count(label: string, n: number, change: (value: number) => void, options = counts) {
    return <label>{label}<select className="input" value={n} onChange={e => change(Number(e.target.value))}>
      {options.map(v => <option key={v} value={v}>{v === 623 ? t.all : t.top} {v}</option>)}
    </select></label>
  }
  function control(key: keyof Evidence) {
    const jointMode = mode === 'H03'
    const settings = jointMode ? joint : layers
    function change(value: number) {
      const next = { ...settings, [key]: value }
      if (jointMode && Object.values(next).every(n => n === 0)) return
      if (jointMode) setJoint(next)
      else setLayers(next)
    }
    return <label>{t[key]} · {Math.round(settings[key] * 100)}{jointMode ? '' : '%'}
      <input type="range" aria-label={t[key]} value={Math.round(settings[key] * 100)}
        onChange={e => change(Number(e.target.value) / 100)} />
    </label>
  }
  async function save(expected: string | null, notes: string, conditions: string) {
    if (!file || !rows || !data) throw Error('Missing result')
    await downloadCase(file, { assets: data.meta, characteristics: data.characteristics, crop: crop ?? null, method: mode, retrieval: k, policy: plan ? policy : null,
      hybrid: policy === 'P04' ? { architecture: 'H03', sequence: ['joint'],
        configured: { taxonomy: 1, characteristic: coefficient, image: coefficient } } : plan,
      referenceCount: method === 'five' ? 5 : method === 'three' ? 3 : method === 'reference' ? 1 : 0,
      representation: multiple ? representation : null,
      weightsPercent: weights, activeWeightPercent: hybrid || isCascade ? null : weight, expectedSpeciesId: expected,
      v05: attributes.result && { ...attributes.result, selected: active.id,
        expectedRank: attributes.result.ranking.find(r => r.id === expected)?.rank ?? null },
      expectedEligible: expected ? rows.some(row => row.id === expected) : null,
      cascade: run && { ...run, expected: expected ? run.traces[expected] ?? null : null },
      notes, conditions, candidates: run ? rows.map(({ id, original, taxonomy, characteristic, imageScore, analysis }) =>
        ({ id, original, taxonomy, characteristic, imageScore, analysis, ...run.traces[id] })) : rows, inferenceMs: result?.inferenceMs, rerankingMs: experiment?.ms })
  }
  return <>
    <section className="experiment">
      <h2>{t.settings} <span className="badge" role="status">{rows ? t.cached : t.ready}</span></h2>
      <div className="lab-controls">
        <label>{t.method}<select className="input" value={mode} onChange={e => setMode(e.target.value as Method | Architecture | Cascade)}>
          <option value="taxonomy">{t.taxonomy}</option>
          <option value="characteristic">{t.characteristic}</option>
          <option value="reference">{t.reference}</option>
          <option value="three">{t.three}</option>
          <option value="five">{t.five}</option>
          <option value="H01">H01 · {t.H01}</option>
          <option value="H02">H02 · {t.H02}</option>
          <option value="H03">H03 · {t.H03}</option>
          {cascades.map(id => <option key={id} value={id}>{id} · {t[id]}</option>)}
        </select></label>
        {count(t.retrieval, k, setK)}
        {isCascade && <>
          {count(t.middle, m, setMiddle, [2, 3, ...counts].filter(x => x <= k))}
          {count(t.final, n, setEnd, [2, 3, ...counts].filter(x => x <= m))}
        </>}
        {count(t.display, display, setDisplay)}
      </div>
      <div>
        <label>{t.policy}
          <select className="input" value={mode === 'H03' ? choice : ''} onChange={e => {
            setPolicy(e.target.value as Policy)
            setMode('H03')
          }}>
            <option value="" disabled>{t.jointHint}</option>
            {(['P01', 'P02', 'P03', 'P04'] as const).map(p => <option key={p} value={p}>{p} · {t[p]}</option>)}
          </select>
        </label>
      </div>
      <div>
        <label>{t.dataset}
          <select className="input" disabled={dirty || loadingBundle || overlayState === 'loading'} value={dataset}
            onChange={e => void chooseDataset(e.target.value as typeof dataset)}>
            <option value="v08">V08</option>
            <option value="v06">V06.3</option>
            {(anatomy.pack || dataset === 'v061') && <option value="v061">V06.1</option>}
            {(expanded || dataset === 'expanded') && <option value="expanded">{expanded?.characteristics.version ?? 'Expanded V02'}</option>}
            <option value="original">Original V02</option>
            <option value="refined">Refined Kingfishers V1</option>
          </select>
        </label>
        {dataset === 'v08' && !v08 && <p role="alert">{language === 'en'
          ? 'V08 failed to load. Check the local encoded v08.json package and reload, or select another dataset.'
          : 'មិនអាចផ្ទុក V08 បានទេ។ ពិនិត្យ v08.json ហើយផ្ទុកឡើងវិញ ឬជ្រើសសំណុំទិន្នន័យផ្សេង។'}</p>}
        {dataset === 'v08' && v08 && <p>{language === 'en'
          ? 'Experimental descriptions · biological review pending'
          : 'ការពិពណ៌នាសាកល្បង · រង់ចាំការផ្ទៀងផ្ទាត់'}</p>}
        {dataset === 'v08' && v08 && <label>{language === 'en' ? 'V08 evidence' : 'ភស្តុតាង V08'}
          <select className="input" value={v08Mode} onChange={e => setV08Mode(e.target.value as typeof v08Mode)}>
            <option value="combined">B + bareGroup</option>
            <option value="anatomy">{language === 'en' ? 'B · Anatomy only' : 'B · តែកាយវិភាគ'}</option>
          </select>
        </label>}
        {dataset === 'v06' && !birdTypes.pack && <p role="alert">{t.need}</p>}
        {!data && dataset !== 'v08' && dataset !== 'v06' && <p role="alert">{t.packageMissing}</p>}
        {storageError && <p role="alert">{t.storage}</p>}
        <BundleLoader base={original} language={language} locked={dirty} loading={loadingBundle}
          busy={setLoadingBundle} activate={async (pack, file) => {
            const newer = pack.version === 'V06.3'
            const target = newer ? birdTypes : anatomy
            setStorageError(false)
            await storePackage(newer ? 'v06' : 'v061', file).catch(() => setStorageError(true))
            target.setLoaded(pack)
            setDataset(newer ? 'v06' : 'v061')
            setOverlayState('idle')
          }} />
        {(dataset === 'v06' || dataset === 'v061') &&
          <MorphologyPanel state={morphology} expanded={expanded} language={language}
            id={active.id} image={result?.image} />}
        {overlayState === 'loading' && <p role="status">{t.loading}</p>}
        {overlayState === 'failed' && <p role="alert">{t.unavailable}</p>}
      </div>
      {(plan || isCascade) && <label>{t.image}
        <select className="input" value={shots} onChange={e => setShots(e.target.value as typeof shots)}>
          <option value="reference">{t.reference}</option>
          <option value="three">{t.three}</option>
          <option value="five">{t.five}</option>
        </select>
      </label>}
      {multiple && <label>{t.representation}
        <select className="input" value={representation} onChange={e => setRepresentation(e.target.value as Representation)}>
          <option value="prototype">{t.prototype}</option>
          <option value="maximum">{t.maximum}</option>
          <option value="mean">{t.mean}</option>
        </select>
      </label>}
      {plan && <div className="hybrid">
        {policy === 'P04' ? <label>{t.coefficient}
          <select className="input" value={coefficient} onChange={e => setCoefficient(Number(e.target.value))}>
            {[.25, .5, .75].map(x => <option key={x} value={x}>{x.toFixed(2)}</option>)}
          </select>
        </label> : <>
          <strong>{mode === 'H03' ? t.joint : t.weight}</strong>
          <div>
            {mode === 'H03' && control('taxonomy')}
            {control('characteristic')}
            {control('image')}
          </div>
          <p>{t.effective} · B {+(100 * plan.effective.taxonomy).toFixed(4)}% · C {+(100 * plan.effective.characteristic).toFixed(4)}% · R {+(100 * plan.effective.image).toFixed(4)}%</p>
        </>}
        <p>B = {t.taxonomy} · C = {t.characteristic} · R = {t.image}</p>
      </div>}
      {!hybrid && !isCascade && method !== 'taxonomy' && <label>{t.weight} · {weight}%
        <input type="range" min="0" max="100" value={weight}
          onChange={e => setWeights({ ...weights, [method]: Number(e.target.value) })} />
      </label>}
      {data && <p className="lab-version"><strong>{data.characteristics.version} · {t.coverage} {coverage}/{eligible.size}</strong> · {t.profiles} {data.profiles.size}
        {rows && <> · {t.shortlist} {rows.filter(r => r.covered && r.shortlist).length}/{k}</>}
      </p>}
      {data && rows && first && winner && <div className="lab-leaders">
        <div>{t.original}<BirdNames bird={data.byId.get(first.id)!} /></div>
        <div>{t.enhanced}<BirdNames bird={data.byId.get(winner.id)!} /></div>
        <p>{t.changed} · {first.id === winner.id ? t.no : t.yes}</p>
        <p>{t.inference} {result?.inferenceMs.toFixed(1)} ms · {t.timing} {experiment?.ms.toFixed(3)} ms</p>
      </div>}
      <PromptLab expected={expected} birds={catalogue.byId} file={file} crop={crop} image={result?.image} language={language} />
      {data && <Attributes model={attributes} data={data} language={language} selected={active.id} select={inspect} />}
      <p className="lab-version">BioCLIP 2 · {original.meta.revision} · {original.meta.dataset}</p>
    </section>
    {result?.image && <V07Panel adaptive={v08?.adaptive} image={result.image} data={catalogue} matches={result.matches} scores={scores} language={language} />}
    {data && (dataset === 'v06' || dataset === 'v08') && scores && result?.image && <RetrievalPanel key={dataset} data={data} image={result.image} scores={scores} expected={expected} language={language} />}
    {data && rows && scores && winner && result?.image && <CharacteristicComparison expected={expected} choose={setExpected}
      winner={winner.id} language={language} context={{
        data, rows, scores, image: result.image, run, retrieval: k,
        method: plan ? mode + ' · ' + policy : mode,
        pack: dataset === 'v06' || dataset === 'v061' ? morphology.pack : undefined,
        probe: morphology.probe,
        diagnosticReferences: method === 'taxonomy' || method === 'characteristic',
        references: multiple ? method + ' · ' + representation : method === 'reference' ? 'one' : 'five · maximum (diagnostic)',
      }} />}
    {data && rows && <>
      {run ? <StageTable run={run} rows={rows} data={data} t={t} display={display} selected={active.id} select={inspect} />
        : <Comparison rows={rows} data={data} t={t} display={display} selected={active.id} select={inspect} />}
    </>}
    <section ref={investigation} tabIndex={-1}>
      <h2>{t.selected}</h2>
      {data && <Investigation run={run} bird={active} rows={rows ?? []} data={data} t={t} selected />}
      <TraitEditor key={reset} id={active.id} language={language} original={original} data={data ?? { ...original, profiles: new Map(), characteristics: { ...original.characteristics, version: '—' } }}
        rows={rows ?? []} select={inspect} apply={async (next, encoded) => {
          setStorageError(false)
          await storePackage('expanded', encoded).catch(() => setStorageError(true))
          setExpanded(next)
          setDataset('expanded')
          setOverlayState('idle')
        }} editing={value => {
          if (value) setSelection({ input: result?.image, id: active.id })
          setDirty(value)
        }} />
    </section>
    {data && rows && <CaseForm expected={expected} setExpected={setExpected} attributes={attributes.result} run={run} data={data} rows={rows} t={t} save={save} />}
  </>
}
