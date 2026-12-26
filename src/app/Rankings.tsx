import { PredictionReliability } from './Confidence'
import { inScope } from '../modules/identification/official'
import { frozenScope } from '../modules/identification/treeResearch'
import { useTree, localTree } from '../infrastructure/useTree'
import { evaluateTree, matchedRows, type TreeScope } from '../modules/identification/treeResearch'
import { P9Helper } from './P9Helper'
import { OfficialPanel } from './OfficialPanel'
import { comparison, ComparisonSummary, type Comparison } from './Comparison'
import { retrieve, summarize, type Pipeline, type Scope } from '../modules/identification/pipeline'
import { pipelineText, scopes, SelectionInfo, Summaries } from './RecognitionSummary'
import { recognitionCsv, recognitionMarkdown } from './recognitionReport'
import { useMemo, useState, type ReactNode } from 'react'
import type { Bird } from '../modules/bird/catalogue'
import type { Context } from './researchContext'
import { BirdNames } from '../shared/BirdNames'
import { allMethods } from '../modules/identification/v07'
import { orderRows, taxonomicRows, type Recognition, type Row } from '../modules/identification/recognition'
import type { loadV08 } from '../infrastructure/v08'
import type { Package } from '../infrastructure/v07'

const labels = {
  en: {
    families: 'Family ranking', genera: 'Genus ranking', species: 'Species ranking', name: 'Name',
    inspect: 'Inspect prompts', family: 'Family', auto: 'Automatic', all: 'All eligible', size: 'Candidates',
    method: 'Family retrieval method', scope: 'Species retrieval', independent: 'Independent',
    copy: 'Copy Markdown', export: 'Export JSON', copied: 'Copied', failed: 'Clipboard unavailable',
    pending: 'Identify a photo to see scores.', missing: '— unavailable', tokens: 'tokens',
    help: 'F · Direct family     G · Genus     G08 · Mean of G02 and G06     Adaptive · Configured profiles',
    coverage: 'Eligible coverage', choose: 'Select at least one column.', use: 'Use family',
  },
  km: {
    families: 'ចំណាត់ថ្នាក់អំបូរ', genera: 'ចំណាត់ថ្នាក់ពួក', species: 'ចំណាត់ថ្នាក់ប្រភេទ', name: 'ឈ្មោះ',
    inspect: 'ពិនិត្យឃ្លា', family: 'អំបូរ', auto: 'ស្វ័យប្រវត្តិ', all: 'គ្រប់ប្រភេទមានសិទ្ធិ', size: 'ចំនួន',
    method: 'វិធីជ្រើសអំបូរ', scope: 'ការជ្រើសប្រភេទ', independent: 'ឯករាជ្យ',
    copy: 'ចម្លង Markdown', export: 'នាំចេញ JSON', copied: 'បានចម្លង', failed: 'មិនអាចចម្លង', use: 'ជ្រើសអំបូរ',
    pending: 'សម្គាល់រូបថតដើម្បីមើលពិន្ទុ។', missing: '— គ្មានទិន្នន័យ', tokens: 'ថូខិន',
    help: 'F · អំបូរ   G · ពួក   G08 · មធ្យម G02 និង G06   Adaptive · ទម្រង់កំណត់',
    coverage: 'ប្រភេទមានសិទ្ធិ', choose: 'ជ្រើសរើសយ៉ាងហោចណាស់មួយជួរ។',
  },
}
const methods: Recognition[] = [...allMethods, 'Adaptive', 'R11 priority-expanded']
const display = (key: string) => key === 'B' ? 'BioCLIP B' : key

function Columns<T extends string>({ choices, selected, change, disabled = [] }: {
  choices: readonly T[], selected: T[], change: (next: T[]) => void, disabled?: T[]
}) {
  return <div className="research-choices">{choices.map(key => <label key={key}>
    <input type="checkbox" checked={selected.includes(key)} disabled={disabled.includes(key) || (selected.length === 1 && selected.includes(key))}
      onChange={e => change(e.target.checked ? [...selected,key] : selected.filter(k => k !== key))} />
    {display(key)}
  </label>)}</div>
}

type TableProps = {
  pipeline: Pipeline & { comparison?: Comparison, officialRankings?: import('../modules/identification/treeResearch').Ranking }, primary: string
  context: Context, title: string, rows: Row[], keys: string[], expected?: string, settings: object,
  action?: (row: Row) => void, actionName?: string
}

function Table({ pipeline, primary, context, title, rows, keys, expected, settings, action, actionName }: TableProps) {
  const t = labels[context.language]
  const [sort, setSort] = useState({ key: '', desc: true })
  const [inspect, setInspect] = useState('')
  const [status, setStatus] = useState('')
  const active = keys.includes(sort.key) ? sort : { key: primary, desc: true }
  const ordered = useMemo(() => orderRows(rows, active.key, active.desc), [rows, active.key, active.desc])
  const selected = rows.find(r => r.id === inspect)
  if (!keys.length) return <p>{t.choose}</p>
  if (!context.image) return <p>{t.pending}</p>
  function report() {
    return { ...context.metadata, ...pipeline, title, settings, sort: active, columns: keys,
      rows: ordered.map(({ id, name, family, values, bird }) => ({ id, name, family,
        scientificName: bird?.scientificName, khmerName: bird?.khmerName,
        scores: Object.fromEntries(keys.map(key => [key, values[key] ?? null])) })) }
  }
  function download(csv = false) {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([csv ? recognitionCsv(report()) : JSON.stringify(report(), null, 2)],
      { type: csv ? 'text/csv;charset=utf-8' : 'application/json' }))
    link.download = title + (csv ? '.csv' : '.json')
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(recognitionMarkdown(report()))
      setStatus(t.copied)
    } catch { setStatus(t.failed) }
  }
  return <>
    <div className="crop-actions">
      <strong>{ordered.length} · {t.missing}</strong>
      <button className="button" onClick={copy}>{t.copy}</button>
      <button className="button" onClick={() => download()}>{t.export}</button>
      <button className="button" onClick={() => download(true)}>{context.language === 'en' ? 'Export CSV' : 'នាំចេញ CSV'}</button>
      <span role="status">{status}</span>
    </div>
    {selected && <div className="panel probe-detail">
      <button className="button" aria-label={context.language === 'en' ? 'Close' : 'បិទ'} onClick={() => setInspect('')}>×</button>
      {selected.bird ? <BirdNames bird={selected.bird} /> : <strong>{selected.name}</strong>}
      {keys.map(key => {
        const e = selected.values[key]
        return <p key={key}><b>{key} {e?.profile !== key && e?.profile}</b> · {e?.score ?? '—'}
          {e?.name && e.name !== selected.name && ' · ' + e.name}
          {e?.prompt && <><br />{e.prompt} {e.tokens && ' · ' + e.tokens + ' ' + t.tokens}</>}
          {e?.prompt06 && <><br />{e.prompt06} · {e.tokens06} {t.tokens}<br />G02 {e.g02} · G06 {e.g06}</>}
        </p>
      })}
    </div>}
    <div className="table-scroll" tabIndex={0}>
      <table aria-label={title}><thead><tr><th>#</th><th>{t.name} · {t.inspect}</th>
        {keys.map(key => <th key={key} aria-sort={active.key === key ? active.desc ? 'descending' : 'ascending' : 'none'}>
          <button onClick={() => setSort({ key, desc: active.key !== key || !active.desc })}>{display(key)}
            {active.key === key ? active.desc ? ' ↓' : ' ↑' : ' ↕'}</button></th>)}
        {action && <th>{actionName}</th>}
      </tr></thead><tbody>{ordered.map((row,i) => {
        const match = (row.bird ? row.id : row.name) === expected
        return <tr key={row.id} data-selected={match} data-id={row.id}>
          <td>{match && '★ '}{i+1}</td><td><button onClick={() => setInspect(row.id)}>
            {row.bird ? <BirdNames bird={row.bird} /> : row.name}
          </button></td>
          {keys.map(k => <td key={k}>{row.values[k]?.score.toFixed(6) ?? '—'}</td>)}
          {action && <td><button onClick={() => action(row)}>{actionName}</button></td>}
        </tr>
      })}</tbody></table>
    </div>
  </>
}

type Props = { children: (summary: ReactNode) => ReactNode, birds: ReadonlyMap<string,Bird>,
  sendPrompts: import('./PromptLab').PromptLabHandle['append']
  priority?: import('../modules/identification/v07').Adaptive,
  adaptive?: import('../modules/identification/v07').Adaptive, context: Context, probes?: Package, latest?: Awaited<ReturnType<typeof loadV08>>,
  rows: Row[], coverage: Record<string, number>, settings: object, inspect: (id: string) => void }

export function Rankings({ children, sendPrompts, birds, adaptive, priority, context, probes, latest, rows, coverage, settings, inspect }: Props) {
  const t = labels[context.language]
  const [familyKeys, setFamilies] = useState<Recognition[]>(['G04'])
  const [genusKeys, setGenera] = useState<Recognition[]>(['G04'])
  const [columns, setColumns] = useState<string[]>(latest ? ['C-V08','B'] : ['B'])
  const [scope, setScope] = useState<Scope>(latest ? 'global' : 'all')
  const [limit, setLimit] = useState(623)
  const [manualFamily, setFamily] = useState('')
  const [manualGenus, setGenus] = useState('')
  const [familyMethod, setFamilyMethod] = useState('G04')
  const [genusMethod, setGenusMethod] = useState('G04')
  const [speciesMethod, setSpeciesMethod] = useState(latest ? 'C-V08' : 'B')
  const { language, image } = context
  const p = pipelineText[language]
  const expected = context.metadata.expectedSpecies
  const tax = useMemo(() => image && probes ? taxonomicRows(image, probes, adaptive,
    [...new Set([...familyKeys, ...genusKeys])], priority) : { families: [], genera: [] },
    [image, probes, adaptive, priority, familyKeys, genusKeys])
  const disabled = methods.filter(k => k === 'R11 priority-expanded' ? !priority || !probes?.G06 :
    k === 'Adaptive' ? !adaptive || !probes?.G06 : k === 'G08' ? !probes?.G06 : !probes?.[k])
  const datasets = Object.keys(coverage)
  const choices = [...datasets,'B']
  const [treeScope, setTreeScope] = useState<TreeScope>('baseline')
  const tree = useTree(context.result?.treeImage, treeScope === 'global', frozenScope(treeScope))
  const base = useMemo(() => retrieve(tax, rows, {
    scope, limit, manualFamily, manualGenus, familyMethod, genusMethod, speciesMethod,
  }, Object.keys(coverage)), [tax, rows, scope, limit, manualFamily, manualGenus, familyMethod, genusMethod, speciesMethod, coverage])
  const retrieval = useMemo(() => {
    if (treeScope !== 'matched') return base
    const visible = matchedRows(base.visible,speciesMethod,tree.pack?.rows ?? [])
    const counts = Object.fromEntries(Object.keys(coverage).map(k => [k,visible.filter(r => r.values[k]).length]))
    return { visible, selection:{ ...base.selection, retained:visible.length, coverage:counts } }
  }, [treeScope,base,speciesMethod,tree.pack,coverage])
  const { selection, visible } = retrieval
  const officialRankings = useMemo(() => {
    if (treeScope === 'global') return tree.cached
    if (!tree.pack || !tree.scores) return
    const ids = new Set((treeScope === 'matched' ? visible : rows).map(r => r.id))
    const candidates = tree.pack.rows.filter(r => frozenScope(treeScope)
      ? inScope(r.policy, treeScope === 'baseline' ? 'recorded' : treeScope) : treeScope === 'catalogue' || ids.has(r.id))
    return localTree(candidates,tree.scores,birds,tree.pack.scale)
  }, [treeScope,tree.cached,tree.pack,tree.scores,visible,rows,birds])
  const evaluations = officialRankings && tree.pack ? evaluateTree(officialRankings,tree.pack.rows,context.expected) : []
  const summaries = useMemo(() => summarize(tax, rows, retrieval,
    { family: familyKeys, genus: genusKeys, species: columns }, expected),
    [tax, rows, retrieval, familyKeys, genusKeys, columns, expected])
  const combined = officialRankings && tree.pack ? comparison(context,{selection,summaries},treeScope,tree.pack,officialRankings,evaluations,settings,
    visible.some(row => row.id === expected?.id)) : undefined
  const pipeline = { selection, summaries, comparison:combined, officialRankings, bioClipReliability: combined?.bioClipReliability }
  const global = image && <>
    {combined && <ComparisonSummary value={combined} language={language} />}
    <SelectionInfo selection={selection} language={language} />
    <Summaries global language={language} birds={birds} summaries={summaries.filter(r => r.active)} />
  </>
  function activeMethod(label: string, keys: string[], value: string, change: (next: string) => void) {
    return <label>{label}<select className="input" aria-label={label} value={value} onChange={e => change(e.target.value)}>
      {keys.map(key => <option key={key} value={key}>{display(key)}</option>)}
    </select></label>
  }
  function manual(label: string, list: Row[], value: string, automatic: string | null, change: (next: string) => void) {
    return <label>{label}<select className="input" aria-label={label} value={value} onChange={e => change(e.target.value)}>
      <option value="">{t.auto}{!value && automatic && ' · ' + automatic}</option>
      {list.map(r => r.name).sort().map(name => <option key={name}>{name}</option>)}
    </select></label>
  }
  return <>
    {children(global)}
    {combined && officialRankings && <PredictionReliability value={combined.bioClipReliability}
      rows={officialRankings.species.rows} scope={treeScope} revision={combined.revision} en={language === 'en'} />}
    <P9Helper context={context} scope={treeScope} ranking={officialRankings} birds={birds} send={sendPrompts} />
    <div className="research-pair">
    <OfficialPanel scope={treeScope} change={setTreeScope} ranking={officialRankings} summaries={evaluations}
      birds={birds} language={language} failed={tree.failed} dimension={tree.dimension} ready={!!image} />
    <section className="birdnet-panel">
    <h2>BirdNet Research</h2>
    <details open className="research-block">
      <summary>{t.families}</summary>
      <p>{t.help}</p>
      <Columns choices={methods} selected={familyKeys} change={next => {
        setFamilies(next)
        if (!next.some(k => k === familyMethod)) setFamilyMethod(next[0])
      }} disabled={disabled} />
      {activeMethod(t.method, familyKeys, familyMethod, setFamilyMethod)}
      {image && <Summaries language={language} birds={birds} summaries={summaries.filter(r => r.level === 'family')}
        inspection={{ rows: tax.families, sendPrompts }} />}
      <Table pipeline={pipeline} primary={familyMethod} context={context} title={t.families} rows={tax.families} keys={familyKeys}
        expected={expected?.family} settings={{ methods: familyKeys }} action={row => {
          setFamily(row.family)
          if (scope !== 'union') setScope('family')
        }} actionName={t.use} />
    </details>
    <details className="research-block">
      <summary>{t.genera}</summary>
      <Columns choices={methods.filter(k => !k.startsWith('F'))} selected={genusKeys} change={next => {
        setGenera(next)
        if (!next.some(k => k === genusMethod)) setGenusMethod(next[0])
      }} disabled={disabled} />
      {activeMethod(p.genusMethod, genusKeys, genusMethod, setGenusMethod)}
      {image && <Summaries language={language} birds={birds} summaries={summaries.filter(r => r.level === 'genus')}
        inspection={{ rows: tax.genera, sendPrompts }} />}
      <Table pipeline={pipeline} primary={genusMethod} context={context} title={t.genera} rows={tax.genera} keys={genusKeys}
        expected={expected?.genus} settings={{ methods: genusKeys }} action={row => {
          setGenus(row.name)
          if (scope !== 'union') setScope('genus')
        }} actionName={p.useGenus} />
    </details>
    <details open className="research-block">
      <summary>{t.species}</summary>
      <Columns choices={choices} selected={columns} change={next => {
        setColumns(choices.filter(key => next.includes(key)))
        if (!next.includes(speciesMethod)) setSpeciesMethod(next[0])
      }} />
      <div className="research-grid">
        {activeMethod(p.speciesMethod, columns, speciesMethod, setSpeciesMethod)}
        <label>{t.scope}<select className="input" aria-label={t.scope} value={scope} onChange={e => setScope(e.target.value as Scope)}>
          {scopes.map(key => <option value={key} key={key}>{p.modes[key]}</option>)}
        </select></label>
        {selection.family !== null && manual(p.family,tax.families,manualFamily,selection.family,setFamily)}
        {selection.genus !== null && manual(p.genus,tax.genera,manualGenus,selection.genus,setGenus)}
        {scope === 'global' && <label>{p.k}<input className="input" type="number" min={1} max={623}
          defaultValue={limit} onChange={e => {
            if (e.target.validity.valid && e.target.value) setLimit(e.target.valueAsNumber)
          }} onBlur={e => { e.target.value = String(limit) }} /></label>}
      </div>
      {image && <SelectionInfo selection={selection} language={language} />}
      <p>{t.coverage} · {datasets.map(k => k + ' ' + (image ? selection.coverage[k] + '/' + visible.length : coverage[k] + '/623')).join(' · ')}</p>
      {image && <Summaries language={language} birds={birds} summaries={summaries.filter(r => r.level === 'species')} />}
      <Table pipeline={pipeline} primary={speciesMethod} context={context} title={t.species} rows={visible} keys={columns} expected={expected?.id}
        settings={{ ...settings, ...selection, coverage }}
        action={row => inspect(row.id)} actionName={t.inspect} />
    </details>
    </section></div>
  </>
}
