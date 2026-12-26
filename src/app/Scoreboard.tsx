import { ComparisonHistory } from './Comparison'
import { revision } from '../infrastructure/release'
import { identity } from './researchContext'
import { useState } from 'react'
import { appearances, backup, capture, downloadBoard, expectations, markdown, mergeBoard,
  parseBoard, persist, readBoard, type Evaluation, type Labels, type Measurement } from '../infrastructure/scoreboard'
import type { Bird } from '../modules/bird/catalogue'
import type { Crop } from '../modules/identification/crop'
import { BirdNames } from '../shared/BirdNames'
import './scoreboard.css'

const copy = {
  en: {
    title: 'Evaluation scoreboard', experiment: 'Experiment name', species: 'Photograph species',
    appearance: 'Appearance', target: 'Target species or bird group', expected: 'Expected match', notes: 'Notes (optional)',
    male: 'Male', female: 'Female', juvenile: 'Juvenile', unknown: 'Unknown', positive: 'Positive', negative: 'Negative',
    original: 'Original', cropped: 'Cropped', result: 'Scored prompt', one: 'Record result', all: 'Record all scored prompts',
    local: 'Stored in this browser. Exports include filenames and notes. Photographs stay on this device.',
    pending: 'Identify a photograph and encode a prompt to record a score.',
    search: 'Filter records', filter: 'All experiments', sort: 'Sort records', newest: 'Newest first',
    high: 'Highest cosine', low: 'Lowest cosine', select: 'Select visible',
    edit: 'Edit labels', save: 'Save labels', cancel: 'Cancel edit', remove: 'Delete selected',
    confirm: 'Delete selected evaluations from this browser?', clip: 'Copy selected as Markdown',
    csv: 'Filtered CSV', json: 'Filtered JSON', backup: 'Back up all (JSON)', restore: 'Merge scoreboard JSON',
    failed: 'Unable to save. Check browser storage or reload if another tab changed the records.',
    invalid: 'Invalid or conflicting backup. No records changed.', copied: 'Table copied.', denied: 'Clipboard unavailable.',
    saved: 'Scoreboard saved.', tokens: 'tokens', importDone: 'Merged. Identical records skipped.',
  },
  km: {
    title: 'តារាងពិន្ទុវាយតម្លៃ', experiment: 'ឈ្មោះពិសោធន៍', species: 'ប្រភេទបក្សីក្នុងរូបថត',
    appearance: 'លក្ខណៈ', target: 'ប្រភេទ ឬក្រុមបក្សីគោលដៅ', expected: 'ការផ្គូផ្គងរំពឹងទុក', notes: 'កំណត់សម្គាល់ (ស្រេចចិត្ត)',
    male: 'ឈ្មោល', female: 'ញី', juvenile: 'វ័យក្មេង', unknown: 'មិនដឹង', positive: 'ត្រូវ', negative: 'ខុស',
    original: 'រូបដើម', cropped: 'រូបកាត់', result: 'ឃ្លាមានពិន្ទុ', one: 'កត់ត្រាលទ្ធផល', all: 'កត់ត្រាឃ្លាមានពិន្ទុទាំងអស់',
    local: 'រក្សាទុកក្នុងកម្មវិធីរុករកនេះ។ នាំចេញឈ្មោះឯកសារ និងកំណត់សម្គាល់។ រូបថតនៅក្នុងឧបករណ៍។',
    pending: 'សម្គាល់រូបថត និងបំប្លែងឃ្លាដើម្បីកត់ពិន្ទុ។',
    search: 'ត្រងកំណត់ត្រា', filter: 'ពិសោធន៍ទាំងអស់', sort: 'តម្រៀប', newest: 'ថ្មីបំផុតមុន',
    high: 'កូស៊ីនុសខ្ពស់មុន', low: 'កូស៊ីនុសទាបមុន', select: 'ជ្រើសអ្វីដែលបង្ហាញ',
    edit: 'កែស្លាក', save: 'រក្សាទុកស្លាក', cancel: 'បោះបង់ការកែ', remove: 'លុបជម្រើស',
    confirm: 'លុបកំណត់ត្រាដែលបានជ្រើស?', clip: 'ចម្លងជម្រើសជា Markdown',
    csv: 'នាំចេញ CSV តាមតម្រង', json: 'នាំចេញ JSON តាមតម្រង', backup: 'បម្រុងទុកទាំងអស់ (JSON)', restore: 'បញ្ចូលតារាង JSON',
    failed: 'មិនអាចរក្សាទុក។ សូមពិនិត្យទំហំផ្ទុក ឬផ្ទុកទំព័រឡើងវិញ។',
    invalid: 'ឯកសារមិនត្រឹមត្រូវ ឬមានទិន្នន័យផ្ទុយគ្នា។ គ្មានការផ្លាស់ប្ដូរ។', copied: 'បានចម្លងតារាង។', denied: 'មិនអាចចម្លង។',
    saved: 'បានរក្សាទុកតារាង។', tokens: 'ថូខិន', importDone: 'បានបញ្ចូល និងរំលងកំណត់ត្រាដូចគ្នា។',
  },
}

type Birds = Map<string, Bird>
type Text = typeof copy.en
interface Props {
  expectedBird?: Bird
  experiment: string
  birds: Birds
  language: keyof typeof copy
  file?: File
  crop?: Crop
  scores: (Measurement & { id: string, number: number })[]
}

function Fields({ birds, t, value, change, current }: {
  current?: boolean, birds: Birds, t: Text, value: Labels, change: (labels: Labels) => void
}) {
  const bird = birds.get(value.speciesId)
  return <div className="score-fields">
    {!current && <><label>{t.experiment}<input className="input" list="score-experiments" maxLength={120} value={value.experiment}
      onChange={e => change({ ...value, experiment: e.target.value })} /></label>
    <label>{t.species}<select className="input" value={value.speciesId} onChange={e =>
      change({ ...value, speciesId: e.target.value, species: birds.get(e.target.value)?.englishName ?? '' })}>
      <option value="">—</option>
      {[...birds.values()].sort((a,b) => a.englishName.localeCompare(b.englishName)).map(b =>
        <option key={b.id} value={b.id}>{[b.englishName, b.khmerName, b.scientificName].filter(Boolean).join(' · ')}</option>)}
    </select></label></>}
    {current && <strong>{value.experiment}</strong>}
    {bird && <BirdNames bird={bird} />}
    <label>{t.appearance}<select className="input" value={value.appearance} onChange={e =>
      change({ ...value, appearance: e.target.value as Labels['appearance'] })}>
      {appearances.map(k => <option key={k} value={k}>{t[k]}</option>)}</select></label>
    <label>{t.target}<input className="input" maxLength={256} value={value.target}
      onChange={e => change({ ...value, target: e.target.value })} /></label>
    <label>{t.expected}<select className="input" value={value.expected} onChange={e =>
      change({ ...value, expected: e.target.value as Labels['expected'] })}>
      {expectations.map(k => <option key={k} value={k}>{t[k]}</option>)}</select></label>
    <label>{t.notes}<textarea className="input" rows={2} maxLength={4096} value={value.notes}
      onChange={e => change({ ...value, notes: e.target.value })} /></label>
  </div>
}

const empty: Labels = { experiment: '', speciesId: '', species: '', target: '', appearance: 'unknown', expected: 'unknown', notes: '' }
function complete(value: Labels) {
  return Boolean(value.experiment.trim() && value.speciesId && value.target.trim())
}

function initialBoard(birds: Birds) {
  try {
    const raw = readBoard()
    return { raw, rows: parseBoard(raw, birds) }
  } catch { return { raw: null, rows: [] } }
}

export function Scoreboard({ birds, file, crop, scores, language, expectedBird, experiment }: Props) {
  const t = copy[language]
  const [board, setBoard] = useState(() => initialBoard(birds))
  const [notice, setNotice] = useState<'saved' | 'failed' | 'invalid' | 'copied' | 'denied' | 'importDone'>()
  const [draft, setLabels] = useState(empty)
  const labels = { ...draft, experiment, speciesId: expectedBird?.id ?? '', species: expectedBird?.englishName ?? '' }
  const [source, setSource] = useState(file)
  const [prompt, setPrompt] = useState('')
  const [edit, setEdit] = useState<Evaluation>()
  const [filter, setFilter] = useState('')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('newest')
  const [ids, setIds] = useState<string[]>([])
  if (source !== file) {
    setSource(file)
    setLabels(empty)
  }
  const experiments = [...new Set(board.rows.map(row => row.experiment))].sort()
  const visible = board.rows.filter(r => (!filter || filter === r.experiment) &&
    Object.values(r).some(v => String(v).toLowerCase().includes(query.trim().toLowerCase())))
    .sort((a,b) => sort === 'newest' ? b.timestamp.localeCompare(a.timestamp) :
      sort === 'high' ? b.cosine - a.cosine : a.cosine - b.cosine)
  const selected = visible.filter(r => ids.includes(r.id))
  const current = scores.find(s => s.id === prompt) ?? scores[0]

  function save(next: Evaluation[], message: 'saved' | 'importDone' = 'saved') {
    try {
      const raw = backup(next)
      const rows = parseBoard(raw, birds)
      if (board.raw === null) throw Error()
      persist(board.raw, raw)
      setBoard({ raw, rows })
      setIds([])
      setEdit(undefined)
      if (!rows.some(r => r.experiment === filter)) setFilter('')
      setNotice(message)
    } catch { setNotice('failed') }
  }
  async function restore(file: File) {
    try {
      if (file.size > 16_000_000) throw Error()
      save(mergeBoard(board.rows, parseBoard(await file.text(), birds)), 'importDone')
    } catch { setNotice('invalid') }
  }
  async function copyTable() {
    try {
      await navigator.clipboard.writeText(markdown(selected))
      setNotice('copied')
    } catch { setNotice('denied') }
  }
  function record(items: Measurement[]) {
    if (!file) return
    const bird = identity(expectedBird)
    const added = capture({ ...labels, experiment: experiment.trim() }, file.name, crop, items)
    save([...board.rows, ...added.map(r => ({ ...r, revision, scientificName: bird?.scientificName ?? '',
      family: bird?.family ?? '', genus: bird?.genus ?? '' }))])
  }
  function remove() {
    if (window.confirm(t.confirm)) save(board.rows.filter(r => !ids.includes(r.id)))
  }
  if (board.raw === null) return <p role="alert">{t.failed}</p>
  return <details className="scoreboard research-block">
    <summary>{t.title} ({board.rows.length})</summary>
    <p>{t.local}</p>
    <ComparisonHistory en={language === 'en'} />
    <datalist id="score-experiments">{experiments.map(name => <option key={name} value={name} />)}</datalist>
    {file && current ? <>
      <p>{file.name} · {crop ? t.cropped : t.original}</p>
      <Fields current birds={birds} t={t} value={labels} change={setLabels} />
      <label>{t.result}<select className="input" value={current.id} onChange={e => setPrompt(e.target.value)}>
        {scores.map(s => <option key={s.id} value={s.id}>#{s.number} · {s.cosine.toFixed(6)} · {s.prompt}</option>)}
      </select></label>
      <div className="crop-actions">
        <button className="button primary" disabled={!experiment.trim()} onClick={() => record([current])}>{t.one}</button>
        <button className="button" disabled={!experiment.trim()} onClick={() => record(scores)}>{t.all} ({scores.length})</button>
      </div>
    </> : <p>{t.pending}</p>}
    <p role="status">{notice && t[notice]}</p>
    <div className="score-fields">
      <label>{t.filter}<select className="input" value={filter} onChange={e => { setIds([]); setFilter(e.target.value) }}>
        <option value="">{t.filter}</option>{experiments.map(name => <option key={name}>{name}</option>)}</select></label>
      <label>{t.search}<input className="input" type="search" value={query}
        onChange={e => { setIds([]); setQuery(e.target.value) }} /></label>
      <label>{t.sort}<select className="input" value={sort} onChange={e => setSort(e.target.value)}>
        {(['newest', 'high', 'low'] as const).map(k => <option key={k} value={k}>{t[k]}</option>)}</select></label>
    </div>
    <div className="crop-actions">
      <button className="button" disabled={!visible.length} onClick={() => downloadBoard(visible, 'csv')}>{t.csv}</button>
      <button className="button" disabled={!visible.length} onClick={() => downloadBoard(visible, 'json')}>{t.json}</button>
      <button className="button" onClick={() => downloadBoard(board.rows, 'json')}>{t.backup}</button>
    </div>
    <label>{t.restore}<input className="input" type="file" accept=".json" onChange={e => {
      const file = e.target.files?.[0]
      if (file) void restore(file)
      e.target.value = ''
    }} /></label>
    <div className="crop-actions">
      <label><input type="checkbox" checked={!!visible.length && selected.length === visible.length}
        onChange={e => setIds(e.target.checked ? visible.map(r => r.id) : [])} />{t.select} ({selected.length}/{visible.length})</label>
      <button className="button" disabled={!selected.length} onClick={copyTable}>{t.clip}</button>
      <button className="button" disabled={!selected.length} onClick={remove}>{t.remove}</button>
    </div>
    <div className="score-list">{visible.map(r => <article key={r.id}>
      <label><input type="checkbox" checked={ids.includes(r.id)} onChange={e =>
        setIds(e.target.checked ? [...ids, r.id] : ids.filter(id => id !== r.id))} />
        <strong>{r.cosine.toFixed(6)} · {r.tokens} {t.tokens} · {r.experiment}</strong>
      </label>
      <p>{r.prompt}</p>
      {r.speciesId && <BirdNames bird={birds.get(r.speciesId)!} />}
      <p>{r.photo} · {t[r.appearance]} · {r.crop ? t.cropped + ' ' + JSON.stringify(r.crop) : t.original}</p>
      <p>{t.target} · {r.target} · {t[r.expected]}</p>
      {r.notes && <p>{r.notes}</p>}
      <small>{r.timestamp} · {r.model}</small>
      {edit?.id === r.id ? <>
        <Fields birds={birds} t={t} value={edit} change={value => {
          const bird = identity(birds.get(value.speciesId))
          setEdit({ ...edit, ...value, ...(edit.revision ? { scientificName: bird?.scientificName ?? '',
            genus: bird?.genus ?? '', family: bird?.family ?? '' } : {}) })
        }} />
        <div className="crop-actions">
          <button className="button" disabled={edit.revision ? !edit.experiment.trim() : !complete(edit)} onClick={() =>
            save(board.rows.map(row => row.id === r.id ? edit : row))}>{t.save}</button>
          <button className="button" onClick={() => setEdit(undefined)}>{t.cancel}</button>
        </div>
      </> : <button className="button" onClick={() => setEdit(r)}>{t.edit}</button>}
    </article>)}</div>
  </details>
}
