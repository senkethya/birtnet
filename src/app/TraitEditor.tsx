import { TraitSpeciesPicker } from './TraitSpeciesPicker'
import { useEffect, useState } from 'react'
import { activate, backup, blank, eligible, fields, loadStage, parseBackup, storageKey, validateEntry,
  type Backup, type Entry, type Revision, type Seed } from '../infrastructure/traitDrafts'
import type { ResearchData } from '../infrastructure/research'
import type { Prediction } from '../modules/identification/research'

const labels = {
  en: {
    title: 'Characteristic review', bird: 'Catalogue species', edit: 'Edit traits', add: 'Add', remove: 'Remove',
    general: 'General', male: 'Male', female: 'Female', juvenile: 'Juvenile', sources: 'Source URL or owner attribution',
    notes: 'Personal observations · excluded from encoding', include: 'Copy observation to General',
    save: 'Save draft', cancel: 'Cancel', approve: 'Mark reviewed', saved: 'Draft saved',
    reviewed: 'Reviewed — embedding not generated', encoded: 'Encoded — active version', draft: 'Unreviewed draft',
    none: 'No staged description', missing: 'No active characteristic evidence', rank: 'Characteristic rank',
    unavailable: 'Outside default identification', details: 'View details', staged: 'Staged text · Original V02 base',
    bound: 'Bound', eligible: 'Eligible', approved: 'Reviewed', vectors: 'Encoded', history: 'Earlier versions',
    export: 'Export complete backup', restore: 'Import backup', load: 'Load and activate encoded package',
    conflict: 'Existing edits conflict. Export a backup first or reload to check other changes.',
    v06: 'Use Load V06 bundle below Characteristic dataset for v06.json.',
    draftFile: 'Source draft detected. Use the generated v06.json under Load V06 bundle.',
    invalid: 'Backup validation failed. Check the catalogue, species and revision history.',
    mismatch: 'V02 package validation failed. Check its checksum and matching reviewed backup revision.',
    malformed: 'Cannot parse JSON. Select a complete file.', imported: 'Backup imported',
    problem: 'Check for blank or repeated lines. Review requires descriptive text and a source or attribution.',
    failed: 'Cannot open stage. Check storage and run a06_editor.py.', discard: 'Discard unsaved changes?',
    info: 'Saving and reviewing do not update scores. Export, encode locally and activate the new package.',
    storage: 'Could not save locally. Check browser storage.',
  },
  km: {
    title: 'ពិនិត្យលក្ខណៈ', bird: 'ប្រភេទក្នុងបញ្ជី', edit: 'កែលក្ខណៈ', add: 'បន្ថែម', remove: 'លុប',
    general: 'ទូទៅ', male: 'ឈ្មោល', female: 'ញី', juvenile: 'វ័យក្មេង', sources: 'តំណប្រភព ឬឈ្មោះម្ចាស់',
    notes: 'ការសង្កេតផ្ទាល់ខ្លួន · មិនបញ្ចូលក្នុងការគណនា', include: 'ចម្លងទៅផ្នែកទូទៅ',
    save: 'រក្សាទុកព្រាង', cancel: 'បោះបង់', approve: 'បានពិនិត្យ', saved: 'បានរក្សាទុកព្រាង',
    reviewed: 'បានពិនិត្យ — មិនទាន់បង្កើតវ៉ិចទ័រ', encoded: 'បានបង្កើត — កំណែកំពុងប្រើ', draft: 'ព្រាងមិនទាន់ពិនិត្យ',
    none: 'មិនមានសេចក្ដីព្រាង', missing: 'មិនមានលក្ខណៈសកម្ម', rank: 'លំដាប់លក្ខណៈ',
    unavailable: 'ក្រៅបញ្ជីសម្គាល់លំនាំដើម', details: 'មើលលម្អិត', staged: 'ព្រាងផ្អែកលើ Original V02',
    bound: 'បានផ្គូផ្គង', eligible: 'អាចប្រើ', approved: 'បានពិនិត្យ', vectors: 'បានបង្កើត', history: 'កំណែមុន',
    export: 'នាំចេញទិន្នន័យទាំងអស់', restore: 'នាំចូលទិន្នន័យ', load: 'បើកនិងប្រើកញ្ចប់ដែលបានគណនា',
    conflict: 'ទិន្នន័យខុសគ្នា។ សូមនាំចេញទុកសិន ឬបើកទំព័រឡើងវិញ។',
    v06: 'សូមប្រើ ផ្ទុកកញ្ចប់ V06 ក្រោមសំណុំទិន្នន័យលក្ខណៈសម្រាប់ v06.json។',
    draftFile: 'នេះជាសេចក្ដីព្រាង។ ប្រើ v06.json ដែលបានបង្កើតក្នុងផ្នែកផ្ទុកកញ្ចប់ V06។',
    invalid: 'សូមពិនិត្យបញ្ជីបក្សី និងប្រវត្តិកំណែឯកសារបម្រុង។',
    mismatch: 'សូមពិនិត្យលេខផ្ទៀងផ្ទាត់ និងកំណែឯកសារបម្រុង V02។',
    malformed: 'មិនអាចអាន JSON។ សូមជ្រើសឯកសារពេញលេញ។', imported: 'បាននាំចូល',
    problem: 'ពិនិត្យបន្ទាត់ទទេ ឬស្ទួន។ ត្រូវការអត្ថបទនិងប្រភពដើម្បីអនុម័ត។',
    failed: 'សូមពិនិត្យការផ្ទុក និងដំណើរការ a06_editor.py', discard: 'បោះបង់ការកែប្រែ?',
    info: 'ការរក្សានិងពិនិត្យមិនប្តូរពិន្ទុទេ។ សូមនាំចេញ គណនានិងបើកកញ្ចប់ថ្មី។',
    storage: 'មិនអាចរក្សាទុកក្នុងឧបករណ៍',
  },
}

type Props = {
  original: ResearchData, data: ResearchData, language: 'en' | 'km', id: string,
  rows: Prediction[], select: (id: string) => void, apply: (data: ResearchData) => void,
  editing: (dirty: boolean) => void,
}

export function TraitEditor({ original, data, id, language, rows, select, apply, editing }: Props) {
  const t = labels[language]
  const [stage, setStage] = useState<{ seed: Seed, snapshot: Backup, raw: string | null }>()
  const [work, setWork] = useState<Revision>()
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let live = true
    loadStage(original).then(seed => {
      const raw = localStorage.getItem(storageKey(seed))
      const snapshot = raw === null ? backup(seed, {}) : parseBackup(raw, seed, original)
      if (live) setStage({ seed, snapshot, raw })
    }).catch(() => { if (live) setNotice(t.failed) })
    return () => { live = false }
  }, [original, t.failed])
  useEffect(() => {
    if (!work) return
    function warn(event: BeforeUnloadEvent) { event.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [work])

  if (!stage) return <p role="status">{notice}</p>
  const { snapshot, seed, raw } = stage
  const bird = data.byId.get(id)!
  const entry = snapshot.entries.find(e => e.id === id)
  const initial = seed.entries.find(e => e.id === id)
  const history = snapshot.history[id] ?? []
  const notes = history.at(-1)?.notes ?? ''
  const profile = data.profiles.get(id)
  const candidate = rows.find(row => row.id === id)
  const score = candidate?.characteristic
  const rank = score == null ? null : 1 + rows.filter(row => row.characteristic !== null && (row.characteristic > score ||
    (row.characteristic === score && row.original < (candidate?.original ?? 0)))).length
  const key = storageKey(seed)
  const active = profile?.characteristic && entry?.status === 'approved' &&
    fields.every(g => g === 'sources' || entry[g].join(' ') === (profile.descriptions[g] ?? []).join(' '))

  function change(next?: Revision) {
    setWork(next)
    editing(!!next)
    setNotice('')
  }
  function persist(next: Backup) {
    try {
      if (localStorage.getItem(key) !== raw) { setNotice(t.conflict); return false }
      const text = JSON.stringify(next)
      localStorage.setItem(key, text)
      setStage({ seed, snapshot: next, raw: text })
      return true
    } catch { setNotice(t.storage); return false }
  }
  function save(status: Entry['status']) {
    if (!work) return
    const row = { ...work.entry, status }
    try { validateEntry(row, original) } catch { setNotice(t.problem); return }
    const revision = { ...work, entry: row, time: new Date().toISOString() }
    if (persist(backup(seed, { ...snapshot.history, [id]: [...history, revision] }))) change()
  }
  function download() {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([JSON.stringify(snapshot)], { type: 'application/json' }))
    link.download = 'birdnet-traits.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
  }
  async function readFile(file: File, encoded: boolean) {
    setBusy(true)
    setNotice('')
    try {
      const text = await file.text()
      const header = JSON.parse(text)
      if (String(header?.version).startsWith('V06')) return setNotice(header.species ? t.draftFile : t.v06)
      if (encoded) {
        const next = await activate(text, original, seed, snapshot)
        if (localStorage.getItem(key) !== raw) return setNotice(t.conflict)
        apply(next)
      } else {
        const next = parseBackup(text, seed, original)
        for (const [uuid, list] of Object.entries(snapshot.history)) {
          if (JSON.stringify(next.history[uuid]) !== JSON.stringify(list)) return setNotice(t.conflict)
        }
        if (persist(next)) setNotice(t.imported)
      }
    } catch (error) { setNotice(error instanceof SyntaxError ? t.malformed : encoded ? t.mismatch : t.invalid) } finally { setBusy(false) }
  }
  function update(field: typeof fields[number], values: string[]) {
    if (work) change({ ...work, entry: { ...work.entry, [field]: values } })
  }
  function include() {
    if (!work) return
    const item = work.entry
    change({ ...work, entry: { ...item, general: [...item.general, work.notes.trim()],
      sources: [...new Set([...item.sources, 'Owner observation'])] } })
  }
  return <div className="trait-editor">
    <h3>{t.title} · {data.characteristics.version}</h3>
    <p>{seed.base.version} · {t.bound} {snapshot.entries.length} · {t.eligible} {snapshot.entries.filter(e => eligible.has(e.id)).length}
      {' · '}{t.approved} {snapshot.entries.filter(e => e.status === 'approved').length}
      {' · '}{t.vectors} {[...data.profiles.values()].filter(p => p.characteristic).length}</p>
    <TraitSpeciesPicker birds={data.birds} selected={bird} entries={snapshot.entries}
      language={language} label={t.bird} disabled={!!work || busy} select={select} />
    <a href={'/#directory/' + id} target="_blank" rel="noreferrer">{t.details}</a>
    {!eligible.has(id) && <p>{t.unavailable}</p>}
    <p>{profile?.characteristic ? t.encoded : t.missing}
      {rank && score != null && <> · {t.rank} {rank} · {score.toFixed(5)}</>}</p>
    <h4>{t.staged}</h4>
    <p role="status">{!entry ? t.none : entry.status === 'draft' ? history.length ? t.saved : t.draft :
      active ? t.encoded : t.reviewed}</p>
    {fields.map(g => <div key={g}>
      <strong>{t[g]}</strong>
      {work ? <>
        {work.entry[g].map((line, i) => <div className="trait-line" key={i}>
          <textarea className="input" aria-label={t[g] + ' ' + (i + 1)} value={line}
            onChange={e => update(g, work.entry[g].map((v, j) => j === i ? e.target.value : v))} />
          <button className="button" aria-label={t.remove + ' ' + t[g] + ' ' + (i + 1)}
            onClick={() => update(g, work.entry[g].filter((_, j) => j !== i))}>{t.remove}</button>
        </div>)}
        <button className="button" onClick={() => update(g, [...work.entry[g], ''])}>{t.add} {t[g]}</button>
      </> : entry?.[g].length ? <ul>{entry[g].map(line => <li key={line}>
        {g === 'sources' && /^https?:\/\//i.test(line)
          ? <a href={line} target="_blank" rel="noreferrer">{line}</a> : line}
      </li>)}</ul> : <p>—</p>}
    </div>)}
    {work ? <>
      <label>{t.notes}<textarea className="input" value={work.notes} onChange={e => change({ ...work, notes: e.target.value })} /></label>
      <button className="button" disabled={!work.notes.trim()} onClick={include}>{t.include}</button>
      <div>
        <button className="button primary" onClick={() => save('draft')}>{t.save}</button>
        <button className="button" onClick={() => save('approved')}>{t.approve}</button>
        <button className="button" onClick={() => { if (window.confirm(t.discard)) change() }}>{t.cancel}</button>
      </div>
    </> : <>
      {notes && <p>{t.notes} · {notes}</p>}
      <button className="button" disabled={busy} onClick={() => change({ entry: entry ?? blank(bird), notes, time: '' })}>{t.edit}</button>
      {!!history.length && <details><summary>{t.history}</summary>
        <pre>{JSON.stringify({ initial, revisions: history.slice(0, -1) }, null, 2)}</pre></details>}
      <button className="button" onClick={download}>{t.export}</button>
      {[false, true].map(encoded => <label key={String(encoded)}>{encoded ? t.load : t.restore}
        <input type="file" accept=".json" disabled={busy} onChange={e => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) void readFile(file, encoded)
        }} />
      </label>)}
    </>}
    <p>{t.info}</p>
    {notice && <p role="alert">{notice}</p>}
  </div>
}
