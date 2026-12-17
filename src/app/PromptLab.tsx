import { Scoreboard } from './Scoreboard'
import type { Bird } from '../modules/bird/catalogue'
import type { Crop } from '../modules/identification/crop'
import { useState } from 'react'
import { encodePrompts, exportSet, parseSet, savedSets, saveSet, type Encoded, type PromptSet } from '../infrastructure/prompts'
import { similarity } from '../modules/identification/attributes'
import sets from './promptSets.json'

const labels = {
  en: {
    title: 'Text Prompt Laboratory', help: 'Only text goes to the local encoder. Identify once per photo or applied crop. Scores are raw cosine similarities.',
    sets: ['Colour', 'Colour placement', 'Part associations', 'Anatomical vocabulary', 'Progressive descriptions', 'Male Bar-bellied Pitta'],
    load: 'Open prompt set', name: 'Set name', add: 'Add prompt', copy: 'Duplicate', remove: 'Remove',
    save: 'Save set', saved: 'Saved locally', export: 'Export prompts', import: 'Import prompts', sort: 'Highest cosine first',
    prompt: 'Prompt', encode: 'Encode', all: 'Encode all', busy: 'Encoding locally… First use loads BioCLIP 2.',
    failed: 'Encoding failed. Check the local Python environment and checkpoint, then retry.',
    invalid: 'Check the set name, prompt list (1–64 nonempty prompts) and local storage.',
    tokens: 'tokens', long: 'Over limit. Shorten to encode. No score.', pending: 'Identify a photo for scores.',
    discard: 'Replace unsaved prompts?', overwrite: 'Replace this saved set?', restore: 'Starter sets',
    variant: 'Experimental contrasts include deliberately changed attributes.',
  },
  km: {
    title: 'មន្ទីរពិសោធន៍ឃ្លាពិពណ៌នា', help: 'ផ្ញើតែអត្ថបទទៅឧបករណ៍ក្នុងកុំព្យូទ័រ។ សម្គាល់ម្តងក្នុងមួយរូប ឬរូបកាត់។ ពិន្ទុជាភាពស្រដៀងកូស៊ីនុស។',
    sets: ['ពណ៌', 'ទីតាំងពណ៌', 'ផ្នែកនិងពណ៌', 'ពាក្យកាយវិភាគ', 'ការពិពណ៌នាបន្ថែម', 'Bar-bellied Pitta ឈ្មោល'],
    load: 'បើកសំណុំឃ្លា', name: 'ឈ្មោះសំណុំ', add: 'បន្ថែមឃ្លា', copy: 'ចម្លង', remove: 'លុប',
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
  return { id: crypto.randomUUID(), text, encoded: undefined as Encoded | undefined }
}

export function PromptLab({ image, language, birds, file, crop }: {
  birds: Map<string, Bird>, file?: File, crop?: Crop, image?: Float32Array, language: 'en' | 'km' }) {
  const t = labels[language]
  const [library, setLibrary] = useState(() => {
    try { return savedSets() } catch { return [] }
  })
  const [name, setName] = useState('A')
  const [items, setItems] = useState(() => sets.A.map(entry))
  const [sort, setSort] = useState(false)
  const [busy, setBusy] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [notice, setNotice] = useState<'saved' | 'invalid' | 'failed'>()
  const display = items.map((item, index) => ({ ...item, index,
    score: item.encoded?.vector && image ? similarity(image, item.encoded.vector) : null }))
  if (sort) display.sort((a, b) => (b.score ?? -Infinity) - (a.score ?? -Infinity))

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
      if (download) return exportSet(set)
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
      setItems(items.map(i => ({ ...i, encoded: updates.get(i.id) ?? i.encoded })))
    } catch { setNotice('failed') } finally { setBusy(false) }
  }
  const full = items.length >= 64
  return <details className="prompt-lab">
    <summary>V05.3 · {t.title}</summary>
    <p>{t.help} {t.variant}</p>
    {!image && <p>{t.pending}</p>}
    <p role="status">{busy ? t.busy : notice && t[notice]}</p>
    <fieldset disabled={busy}>
      <label>{t.load}<select className="input" value="" onChange={event => {
        const key = event.target.value
        open(key in sets ? { name: key, prompts: sets[key as keyof typeof sets] } : library[Number(key)])
      }}>
        <option disabled value="">{t.load}</option>
        <optgroup label={t.restore}>{Object.keys(sets).map((key, i) =>
          <option key={key} value={key}>{key} · {t.sets[i]}</option>)}</optgroup>
        {library.map((s, i) => <option key={s.name} value={i}>{s.name}</option>)}
      </select></label>
      <label>{t.name}<input className="input" maxLength={100} value={name}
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
      <button className="button primary" disabled={!items.length || items.some(i => !i.text.trim())}
        onClick={() => void encode(items)}>{t.all}</button>
      {display.map(({ id, index, text, encoded, score }) => <div key={id} className="prompt-row">
        <label>{t.prompt} {index + 1}
          <textarea className="input" rows={3} maxLength={2048} value={text} onChange={e =>
            change(items.map(i => i.id === id ? { ...i, text: e.target.value, encoded: undefined } : i))} />
        </label>
        <output>{score?.toFixed(6) ?? '—'}</output>
        {encoded && <span> · {encoded.tokens}/77 {t.tokens} {!encoded.vector && t.long}</span>}
        <div className="crop-actions">
          <button className="button" disabled={!text.trim()} onClick={() => void encode([items[index]])}>{t.encode}</button>
          <button className="button" disabled={full} onClick={() =>
            change([...items.slice(0, index + 1), entry(text), ...items.slice(index + 1)])}>{t.copy}</button>
          <button className="button" onClick={() => change(items.filter(i => i.id !== id))}>{t.remove}</button>
        </div>
      </div>)}
      <button className="button" disabled={full} onClick={() => change([...items, entry('')])}>{t.add}</button>
    </fieldset>
    <Scoreboard language={language} birds={birds} file={file} crop={crop}
      scores={display.flatMap(({ id, text, index, encoded, score }) => encoded && score !== null
        ? [{ id, number: index + 1, prompt: text, tokens: encoded.tokens, cosine: score }] : [])} />
  </details>
}
