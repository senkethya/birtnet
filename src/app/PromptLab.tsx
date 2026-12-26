import { Scoreboard } from './Scoreboard'
import type { Bird } from '../modules/bird/catalogue'
import type { Crop } from '../modules/identification/crop'
import { researchContext, type Context } from './researchContext'
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react'
import { promptResults, promptResultsJson, encodePrompts, exportSet, parseSet, savedSets, saveSet, type Encoded, type PromptSet } from '../infrastructure/prompts'
import { similarity } from '../modules/identification/attributes'
import sets from './promptSets.json'

const labels = {
  en: {
    json: 'JSON Input', batch: 'Prompt set JSON', replace: 'Load Prompts', append: 'Append prompts',
    replaceEncode: 'Load and Encode All', jsonResults: 'Copy JSON',
    batchHelp: 'Loading replaces the current prompts and uses the JSON name. Appending keeps the current name.',
    batchError: 'Check the JSON, name and prompts. The resulting list must have 1–64 prompts, each up to 2,048 characters.',
    result: 'Copy Result', results: 'Copy All Results', copied: 'Copied', denied: 'Clipboard unavailable',
    title: 'Text Prompt Laboratory', help: 'Only text goes to the local encoder. Identify once per photo or applied crop. Scores are raw cosine similarities.',
    sets: ['Colour', 'Colour placement', 'Part associations', 'Anatomical vocabulary', 'Progressive descriptions', 'Male Bar-bellied Pitta'],
    load: 'Open prompt set', name: 'Experiment name', add: 'Add prompt', copy: 'Duplicate', remove: 'Remove',
    save: 'Save set', saved: 'Saved locally', export: 'Export prompts', import: 'Import prompts', sort: 'Highest cosine first',
    prompt: 'Prompt', encode: 'Encode', all: 'Encode all', busy: 'Encoding locally… First use loads BioCLIP 2.',
    failed: 'Encoding failed. Check the local Python environment and checkpoint, then retry.',
    invalid: 'Check the set name, prompt list (1–64 nonempty prompts) and local storage.',
    tokens: 'tokens', long: 'Over limit. Shorten to encode. No score.', pending: 'Identify a photo for scores.',
    discard: 'Replace unsaved prompts?', overwrite: 'Replace this saved set?', restore: 'Starter sets',
    variant: 'Experimental contrasts include deliberately changed attributes.',
  },
  km: {
    json: 'បញ្ចូល JSON', batch: 'សំណុំឃ្លា JSON', replace: 'ផ្ទុកឃ្លា', append: 'បន្ថែមឃ្លានៅចុងបញ្ជី',
    replaceEncode: 'ផ្ទុក និងបំប្លែងទាំងអស់', jsonResults: 'ចម្លង JSON',
    batchHelp: 'ការបន្ថែមរក្សាឈ្មោះបច្ចុប្បន្ន។ ការជំនួសប្រើឈ្មោះក្នុង JSON។',
    batchError: 'ពិនិត្យ JSON ឈ្មោះ និងឃ្លា។ បញ្ជីត្រូវមានពី ១ ដល់ ៦៤ ឃ្លា មួយឃ្លាមិនលើស ២ ០៤៨ តួអក្សរ។',
    result: 'ចម្លងលទ្ធផល', results: 'ចម្លងលទ្ធផលទាំងអស់', copied: 'បានចម្លង', denied: 'មិនអាចចម្លងបាន',
    title: 'មន្ទីរពិសោធន៍ឃ្លាពិពណ៌នា', help: 'ផ្ញើតែអត្ថបទទៅឧបករណ៍ក្នុងកុំព្យូទ័រ។ សម្គាល់ម្តងក្នុងមួយរូប ឬរូបកាត់។ ពិន្ទុជាភាពស្រដៀងកូស៊ីនុស។',
    sets: ['ពណ៌', 'ទីតាំងពណ៌', 'ផ្នែកនិងពណ៌', 'ពាក្យកាយវិភាគ', 'ការពិពណ៌នាបន្ថែម', 'Bar-bellied Pitta ឈ្មោល'],
    load: 'បើកសំណុំឃ្លា', name: 'ឈ្មោះពិសោធន៍', add: 'បន្ថែមឃ្លា', copy: 'ចម្លង', remove: 'លុប',
    save: 'រក្សាទុកសំណុំ', saved: 'បានរក្សាទុកក្នុងឧបករណ៍', export: 'នាំចេញឃ្លា', import: 'នាំចូលឃ្លា', sort: 'ពិន្ទុខ្ពស់មុន',
    prompt: 'ឃ្លា', encode: 'បំប្លែង', all: 'បំប្លែងទាំងអស់', busy: 'កំពុងបំប្លែងក្នុងឧបករណ៍… ដំបូងត្រូវផ្ទុក BioCLIP 2។',
    failed: 'បំប្លែងមិនបាន។ ពិនិត្យ Python និងម៉ូដែល រួចព្យាយាមម្ដងទៀត។',
    invalid: 'ពិនិត្យឈ្មោះ បញ្ជីឃ្លា (១–៦៤) និងទំហំផ្ទុក។',
    tokens: 'ថូខិន', long: 'វែងពេក។ សូមកាត់ឱ្យខ្លី។ គ្មានពិន្ទុ។', pending: 'សម្គាល់រូបថតដើម្បីទទួលពិន្ទុ។',
    discard: 'ជំនួសឃ្លាដែលមិនទាន់រក្សាទុក?', overwrite: 'ជំនួសសំណុំដែលបានរក្សាទុក?', restore: 'សំណុំដើម',
    variant: 'ឃ្លាខ្លះមានការផ្លាស់ប្ដូរលក្ខណៈដោយចេតនាសម្រាប់ពិសោធន៍។',
  },
}

function entry(text: string) {
  return { id: crypto.randomUUID(), text, stale: false, encoded: undefined as Encoded | undefined }
}

export function CopyButton({ label, content, language, disabled }: {
  label: string, content: () => string, language: 'en' | 'km', disabled?: boolean
}) {
  const [feedback, setFeedback] = useState<{ message: 'copied' | 'denied' }>()
  useEffect(() => {
    if (!feedback) return
    const timer = window.setTimeout(() => setFeedback(undefined), 1800)
    return () => window.clearTimeout(timer)
  }, [feedback])
  async function copy() {
    try {
      await navigator.clipboard.writeText(content())
      setFeedback({ message: 'copied' })
    } catch { setFeedback({ message: 'denied' }) }
  }
  return <>
    <button className="button" type="button" disabled={disabled} onClick={copy}>{label}</button>
    <span role="status">{feedback && labels[language][feedback.message]}</span>
  </>
}

export type PromptLabHandle = { append: (texts: string[]) => 'busy' | 'full' | 'added' }

export function PromptLab({ image, language, birds, file, crop, expected, metadata, ref }: {
  ref?: Ref<PromptLabHandle>
  metadata?: Context['metadata'],
  expected?: Bird, birds: Map<string, Bird>, file?: File, crop?: Crop, image?: Float32Array, language: 'en' | 'km' }) {
  const t = labels[language]
  const [library, setLibrary] = useState(() => {
    try { return savedSets() } catch { return [] }
  })
  const [json, setJson] = useState('')
  const [invalidBatch, setInvalidBatch] = useState(false)
  const [name, setName] = useState('A')
  const [items, setItems] = useState(() => sets.A.map(entry))
  const [sort, setSort] = useState(false)
  const [busy, setBusy] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [notice, setNotice] = useState<'saved' | 'invalid' | 'failed'>()
  const [tab, setTab] = useState(0)
  const meta = metadata ?? researchContext({ file, crop, language }, expected).metadata
  const display = useMemo(() => {
    const rows = items.map((item, index) => ({ ...item, index,
    score: item.encoded?.vector && image ? similarity(image, item.encoded.vector) : null }))
    if (sort) rows.sort((a, b) => (b.score ?? -Infinity) - (a.score ?? -Infinity))
    return rows
  }, [items, image, sort])
  const output = promptResultsJson(name, display, expected, meta)
  const header = JSON.stringify({ name, ...meta }) + '\n\n'

  function open(set: PromptSet) {
    if (dirty && !window.confirm(t.discard)) return
    setName(set.name)
    setItems(set.prompts.map(entry))
    setDirty(false)
    setNotice(undefined)
  }
  function change(next: typeof items) {
    setItems(next)
    setDirty(true)
    setNotice(undefined)
  }
  function store(download: boolean) {
    try {
      const set = parseSet(JSON.stringify({ name, prompts: items.map(i => i.text) }))
      if (download) return exportSet(set, meta)
      if (savedSets().some(s => s.name === set.name) && !window.confirm(t.overwrite)) return
      setLibrary(saveSet(set))
      setDirty(false)
      setNotice('saved')
    } catch { setNotice('invalid') }
  }
  async function read(file: File) {
    setBusy(true)
    try {
      if (file.size > 1000000) throw Error()
      open(parseSet(await file.text()))
    } catch { setNotice('invalid') } finally { setBusy(false) }
  }
  async function encode(selected: typeof items) {
    setBusy(true)
    setNotice(undefined)
    try {
      const results = await encodePrompts(selected.map(i => i.text))
      const updates = new Map(selected.map((i, index) => [i.id, results[index]]))
      setItems(current => current.map(i => updates.has(i.id) ? { ...i, encoded: updates.get(i.id), stale: false } : i))
    } catch { setNotice('failed') } finally { setBusy(false) }
  }
  function applyBatch(action: 'replace' | 'append' | 'encode') {
    const append = action === 'append'
    let batch: PromptSet
    try {
      batch = parseSet(json, append ? items.length : 0)
    } catch {
      setInvalidBatch(true)
      return
    }
    setInvalidBatch(false)
    if (!append && dirty && !window.confirm(t.discard)) return
    const added = batch.prompts.map(entry)
    if (!append) setName(batch.name)
    setSort(false)
    change(append ? [...items, ...added] : added)
    if (action === 'encode') void encode(added)
  }
  const panel = useRef<HTMLDetailsElement>(null)
  useImperativeHandle(ref, () => ({
    append(texts) {
      if (busy) return 'busy'
      if (items.length + texts.length > 64) return 'full'
      const added = texts.map(entry)
      change([...items, ...added])
      setTab(0)
      if (panel.current) panel.current.open = true
      requestAnimationFrame(() => {
        panel.current?.querySelector<HTMLTextAreaElement>('[data-prompt-id="' + added[0].id + '"]')?.focus()
      })
      return 'added'
    },
  }))
  const full = items.length >= 64
  return <><details ref={panel} className="prompt-lab research-block">
    <summary>{t.title}</summary>
    <p>{t.help} {t.variant}</p>
    {!image && <p>{t.pending}</p>}
    <p role="status">{busy ? t.busy : notice && t[notice]}</p>
    <fieldset disabled={busy}>
      <section className="prompt-batch">
        <strong>{t.json}</strong>
        <p>{t.batchHelp}</p>
        <label>{t.batch}
          <textarea className="input" rows={8} spellCheck={false} value={json} aria-invalid={invalidBatch}
            placeholder={'{\n  "name": "Experiment name",\n  "prompts": ["First prompt", "Second prompt"]\n}'}
            onChange={e => { setJson(e.target.value); setInvalidBatch(false) }} />
        </label>
        {invalidBatch && <p role="alert">{t.batchError}</p>}
        <div className="crop-actions">
          <button type="button" className="button" onClick={() => applyBatch('replace')}>{t.replace}</button>
          <button type="button" className="button" onClick={() => applyBatch('append')}>{t.append}</button>
          <button type="button" className="button primary" onClick={() => applyBatch('encode')}>{t.replaceEncode}</button>
        </div>
      </section>
      <div role="tablist" className="crop-actions">
        {(language === 'en' ? ['Component View','JSON Results'] : ['ឃ្លានីមួយៗ','លទ្ធផល JSON']).map((text,i) =>
          <button className="button" role="tab" key={i} aria-selected={tab === i} aria-controls={'lab-pane-' + i}
            tabIndex={tab === i ? 0 : -1} id={'lab-tab-' + i} onClick={() => setTab(i)} onKeyDown={e => {
              if (['ArrowRight','ArrowLeft'].includes(e.key)) {
                setTab(1-i)
                document.getElementById('lab-tab-' + (1-i))?.focus()
              }
            }}>{text}</button>)}
      </div>
      <div role="tabpanel" id="lab-pane-1" hidden={tab !== 1} aria-labelledby="lab-tab-1">
        <CopyButton label={t.jsonResults} language={language} content={() => output} />
        <pre>{output}</pre>
      </div>
      <div role="tabpanel" id="lab-pane-0" hidden={tab !== 0} aria-labelledby="lab-tab-0">
      <label>{t.load}<select className="input" value="" onChange={event => {
        const key = event.target.value
        open(key in sets ? { name: key, prompts: sets[key as keyof typeof sets] } : library[Number(key)])
      }}>
        <option disabled value="">{t.load}</option>
        <optgroup label={t.restore}>{Object.keys(sets).map((key, i) =>
          <option key={key} value={key}>{key} · {t.sets[i]}</option>)}</optgroup>
        {library.map((s, i) => <option key={s.name} value={i}>{s.name}</option>)}
      </select></label>
      <label>{t.name}<input className="input" list="score-experiments" maxLength={100} value={name}
        onChange={e => { setName(e.target.value); setDirty(true); setNotice(undefined) }} /></label>
      <div className="crop-actions">
        <button className="button" onClick={() => store(false)}>{t.save}</button>
        <button className="button" onClick={() => store(true)}>{t.export}</button>
      </div>
      <label>{t.import}<input className="input" type="file" accept=".json" onChange={e => {
        const file = e.target.files?.[0]
        if (file) void read(file)
        e.target.value = ''
      }} /></label>
      <label>{t.sort}<input type="checkbox" checked={sort} onChange={e => setSort(e.target.checked)} /></label>
      <div className="crop-actions">
        <button className="button primary" disabled={!items.length || items.some(i => !i.text.trim())}
          onClick={() => void encode(items)}>{t.all}</button>
        <CopyButton label={t.results} language={language} disabled={!display.length}
          content={() => header + promptResults(display, language)} />
      </div>
      {display.map(row => {
        const { id, index, text, encoded, score } = row
        return <div key={id} className="prompt-row">
          <label>{t.prompt} {index + 1}
            <textarea data-prompt-id={id} className="input" rows={3} maxLength={2048} value={text} onChange={e =>
              change(items.map(i => i.id === id ? { ...i, text: e.target.value, stale: i.stale || !!i.encoded?.vector, encoded: undefined } : i))} />
          </label>
          <output>{score?.toFixed(6) ?? '—'}</output>
          {encoded && <span> · {encoded.tokens}/77 {t.tokens} {!encoded.vector && t.long}</span>}
          <div className="crop-actions">
            <button className="button" disabled={!text.trim()} onClick={() => void encode([items[index]])}>{t.encode}</button>
            <CopyButton label={t.result} language={language} content={() => header + promptResults([row], language)} />
            <button className="button" disabled={full} onClick={() =>
              change([...items.slice(0, index + 1), entry(text), ...items.slice(index + 1)])}>{t.copy}</button>
            <button className="button" onClick={() => change(items.filter(i => i.id !== id))}>{t.remove}</button>
          </div>
        </div>
      })}
      <button className="button" disabled={full} onClick={() => change([...items, entry('')])}>{t.add}</button>
      </div>
    </fieldset>
  </details>
    <Scoreboard expectedBird={expected} experiment={name} language={language} birds={birds} file={file} crop={crop}
      scores={display.flatMap(({ id, text, index, encoded, score }) => encoded && score !== null
        ? [{ id, number: index + 1, prompt: text, tokens: encoded.tokens, cosine: score }] : [])} />
  </>
}
