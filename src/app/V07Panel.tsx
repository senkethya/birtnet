import { useMemo, useState } from 'react'
import { loadV07, vocabulary, type Package } from '../infrastructure/v07'
import { eligible } from '../infrastructure/traitDrafts'
import { adaptiveRanking, type Adaptive, methods, allMethods, scoreMethod, familyMembers, type Method, type Ranked } from '../modules/identification/v07'
import type { ResearchData } from '../infrastructure/research'
import type { Scores } from '../modules/identification/research'
import type { Match } from '../modules/identification/service'
import { BirdNames } from '../shared/BirdNames'
import './v07.css'

const labels = {
  en: {
    formats: ['Family', 'Common group', 'Family + group', 'Order + family + group', 'Genus',
      'Family + genus', 'Family + context + genus', 'Order + family + context + groups + genus',
      'Order + family + genus type + genus', 'Family + genus type + genus',
      'Order + family + genus + genus type', 'Mean of G02 and G06'],
    mean: 'Mean', unavailable: 'V07.1 unavailable. Check the local extra.json package.',
    title: 'V07 · Family and genus recognition', method: 'V07 representation', families: 'Family ranking',
    genera: 'Genus ranking', members: 'Eligible species', family: 'Family', name: 'Genus', score: 'Cosine',
    tokens: 'Tokens', prompt: 'Exact prompt', rank: 'Rank', species: 'Species', top: 'Select top family',
    copy: 'Copy Results', download: 'Export V07 JSON', copied: 'Copied', error: 'Clipboard unavailable',
    help: 'F scores 93 families directly. G scores 352 genera and takes the highest cosine per family.',
    note: 'C = active characteristic similarity · B = original BioCLIP · — = unavailable',
    failure: 'V07 unavailable. Check the generated local package and retry.', retry: 'Retry', loading: 'Loading…',
  },
  km: {
    formats: ['អំបូរ', 'ក្រុមទូទៅ', 'អំបូរ + ក្រុម', 'លំដាប់ + អំបូរ + ក្រុម', 'ពួក',
      'អំបូរ + ពួក', 'អំបូរ + បរិបទ + ពួក', 'លំដាប់ + អំបូរ + បរិបទ + ក្រុម + ពួក',
      'លំដាប់ + អំបូរ + ក្រុមពួក + ពួក', 'អំបូរ + ក្រុមពួក + ពួក',
      'លំដាប់ + អំបូរ + ពួក + ក្រុមពួក', 'មធ្យម G02 និង G06'],
    mean: 'មធ្យម', unavailable: 'គ្មាន V07.1។ ពិនិត្យកញ្ចប់ extra.json ក្នុងកុំព្យូទ័រ។',
    title: 'V07 · ការសម្គាល់អំបូរ និងពួក', method: 'ទម្រង់ V07', families: 'ចំណាត់ថ្នាក់អំបូរ',
    genera: 'ចំណាត់ថ្នាក់ពួក', members: 'ប្រភេទមានសិទ្ធិ', family: 'អំបូរ', name: 'ពួក', score: 'កូស៊ីនុស',
    tokens: 'ថូខិន', prompt: 'ឃ្លាដែលបានប្រើ', rank: 'ចំណាត់ថ្នាក់', species: 'ប្រភេទ', top: 'ជ្រើសអំបូរលេខមួយ',
    copy: 'ចម្លងលទ្ធផល', download: 'នាំចេញ V07 JSON', copied: 'បានចម្លង', error: 'មិនអាចចម្លងបាន',
    help: 'F គណនាអំបូរ ៩៣ ដោយផ្ទាល់។ G គណនាពួក ៣៥២ ហើយយកពិន្ទុខ្ពស់បំផុតក្នុងអំបូរនីមួយៗ។',
    note: 'C = ភាពស្រដៀងនៃលក្ខណៈ · B = BioCLIP ដើម · — = គ្មានទិន្នន័យ',
    failure: 'គ្មាន V07។ សូមពិនិត្យកញ្ចប់មូលដ្ឋាន រួចព្យាយាមម្ដងទៀត។', retry: 'ព្យាយាមម្ដងទៀត', loading: 'កំពុងផ្ទុក…',
  },
}
type Choice = Method | 'adaptive'
type Props = { adaptive?: Adaptive, data: ResearchData, image: Float32Array, matches: Match[], scores?: Scores, language: keyof typeof labels }
type Order = { key: string, descending: boolean }
type Cell = string | number | null | undefined
function ordered<T extends Record<string, Cell>>(rows: T[], order?: Order) {
  if (!order) return rows
  return [...rows].sort((a,b) => {
    const x = a[order.key], y = b[order.key]
    if (x == null || y == null) return Number(x == null) - Number(y == null)
    const diff = typeof x === 'number' ? x - Number(y) : x.localeCompare(String(y), 'en')
    return order.descending ? -diff : diff
  })
}

function Head({ columns, order, change }: {
  columns: Record<string, string>, order?: Order, change: (order: Order) => void
}) {
  return <thead><tr>{Object.entries(columns).map(([key, label]) => {
    const active = order?.key === key
    return <th scope="col" key={key} aria-sort={active ? order.descending ? 'descending' : 'ascending' : undefined}>
      <button onClick={() => change({ key, descending: active ? !order.descending : ['score','g02','g06','C','B'].includes(key) })}>
        {label}<span aria-hidden="true">{active ? order.descending ? ' ↓' : ' ↑' : ' ↕'}</span>
      </button>
    </th>
  })}</tr></thead>
}

function resultsText(method: Choice, dataset: string, family: string, families: Ranked[], genera: Ranked[],
  members: ReturnType<typeof familyMembers>) {
  const lines = ['## ' + vocabulary + ' · ' + method + ' · ' + dataset]
  for (const [i, rows] of [families, genera].entries()) {
    if (!rows.length) continue
    if (method === 'G08') {
      lines.push('', i ? '### Genera' : '### Families', '',
        '| Rank | Family | Genus | Mean | G02 | G06 | G02 prompt | Tokens | G06 prompt | Tokens |',
        '|---:|---|---|---:|---:|---:|---|---:|---|---:|')
      for (const r of rows) lines.push('| ' + [r.rank, r.family, r.name, r.score, r.g02, r.g06,
        r.prompt, r.tokens, r.prompt06, r.tokens06].join(' | ') + ' |')
      continue
    }
    lines.push('', i ? '### Genera' : '### Families', '', '| Rank | Family | Genus | Cosine | Exact prompt | Tokens |',
      '|---:|---|---|---:|---|---:|')
    for (const r of rows) lines.push('| ' + [r.rank, r.family, genera.length ? r.name : '—', r.score,
      [r.profile, r.prompt, r.prompt06].filter(Boolean).join(' · ').replaceAll('|','\\|'), r.tokens].join(' | ') + ' |')
  }
  lines.push('', '### ' + family, '', '| Species | C (characteristic) | B (BioCLIP) |', '|---|---:|---:|')
  for (const r of members) lines.push('| ' + [[r.name,r.khmerName,r.scientificName].filter(Boolean).join(' · '),
    r.C ?? '—', r.B ?? '—'].join(' | ') + ' |')
  return lines.join('\n')
}

function Rankings({ adaptive, data, image, matches, scores, language, pack, method }: Props & { pack: Package, method: Choice }) {
  const t = labels[language]
  const [selection, choose] = useState<{ image: Float32Array, family: string }>()
  const [orders, setOrders] = useState<Record<string, Order>>({})
  const [notice, setNotice] = useState('')
  const ranking = useMemo(() => method === 'adaptive' ? adaptiveRanking(image, pack, adaptive!)
    : scoreMethod(image, pack, method), [image, pack, method, adaptive])
  const family = selection?.image === image ? selection.family : ranking.families[0].family
  const families = ordered(ranking.families, orders.families)
  const genera = ordered(ranking.genera, orders.genera)
  const members = ordered(familyMembers(family, data.byId, eligible, matches, scores ?? []), orders.members)
  const dataset = scores ? data.characteristics.version : '—'
  const paired = method === 'G08'
  const columns = { rank: t.rank, ...(method === 'adaptive' ? { profile: language === 'en' ? 'Profile' : 'ទម្រង់' } : {}), family: t.family, ...(genera.length ? { name: t.name } : {}),
    ...(paired ? { score: t.mean, g02: 'G02', g06: 'G06', prompt: 'G02 · ' + t.prompt,
      tokens: 'G02 · ' + t.tokens, prompt06: 'G06 · ' + t.prompt, tokens06: 'G06 · ' + t.tokens }
      : { score: t.score, prompt: t.prompt, tokens: t.tokens }) }
  async function copy() {
    try {
      await navigator.clipboard.writeText(resultsText(method, dataset, family, families, genera, members))
      setNotice(t.copied)
    } catch { setNotice(t.error) }
    setTimeout(() => setNotice(''), 1800)
  }
  function download() {
    const report = { vocabulary, method, dataset, revision: data.meta.revision, family, families, genera, members }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(report)], { type: 'application/json' }))
    a.download = 'birdnet-v07-' + method + '.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 30000)
  }
  return <>
    <div className="crop-actions">
      <button className="button" onClick={copy}>{t.copy}</button>
      <button className="button" onClick={download}>{t.download}</button>
      <span role="status">{notice}</span>
    </div>
    {(['families','genera'] as const).map(key => {
      const rows = key === 'families' ? families : genera
      if (!rows.length) return null
      return <div key={key}>
        <h3>{t[key]} · {rows.length}</h3>
        <div className="table-scroll" tabIndex={0}>
          <table aria-label={t[key]}>
            <Head columns={columns} order={orders[key]} change={o => setOrders({ ...orders, [key]: o })} />
            <tbody>{rows.map(r => <tr key={r.id} data-selected={r.family === family}>
              <td>{r.rank}</td>{method === 'adaptive' && <td>{r.profile}</td>}<td><button aria-pressed={r.family === family}
                onClick={() => choose({ image, family: r.family })}>{r.family}</button></td>
              {!!genera.length && <td>{r.name}</td>}
              <td>{r.score.toFixed(6)}</td>
              {paired && <><td>{r.g02?.toFixed(6)}</td><td>{r.g06?.toFixed(6)}</td></>}
              <td className="phrase">{r.prompt}{!paired && r.prompt06 && <><br />{r.prompt06}</>}</td><td>{r.tokens}{!paired && r.tokens06 && <><br />{r.tokens06}</>}</td>
              {paired && <><td className="phrase">{r.prompt06}</td><td>{r.tokens06}</td></>}
            </tr>)}</tbody>
          </table>
        </div>
      </div>
    })}
    <button className="button" onClick={() => choose(undefined)}>{t.top}</button>
    <h3>{family} · {t.members} ({members.length})</h3>
    <p>{t.note} · {dataset}</p>
    <div className="table-scroll" tabIndex={0}>
      <table aria-label={t.members}>
        <Head columns={{name: t.species, C: 'C', B: 'B'}} order={orders.members}
          change={o => setOrders({ ...orders, members: o })} />
        <tbody>{members.map(r => <tr key={r.id}>
          <td className="phrase"><BirdNames bird={data.byId.get(r.id)!} /></td>
          <td>{r.C?.toFixed(6) ?? '—'}</td><td>{r.B?.toFixed(6) ?? '—'}</td>
        </tr>)}</tbody>
      </table>
    </div>
  </>
}

export function V07Panel(props: Props) {
  const t = labels[props.language]
  const [pack, setPack] = useState<Package>()
  const [status, setStatus] = useState<'idle' | 'loading' | 'failed'>('idle')
  const [method, setMethod] = useState<Choice>('adaptive')
  async function load() {
    setStatus('loading')
    try { setPack(await loadV07()) }
    catch { setStatus('failed') }
  }
  return <section className="v07">
    <details onToggle={event => { if (event.currentTarget.open && !pack && status === 'idle') void load() }}>
      <summary>{t.title}</summary>
      <p>{t.help}</p>
      {pack ? <>
        <label>{t.method}<select className="input" value={method} onChange={e => setMethod(e.target.value as Choice)}>
          <option value="adaptive">{props.language === 'en' ? 'Adaptive Taxonomic Recognition' : 'ការសម្គាល់តាមចំណាត់ថ្នាក់បត់បែន'} · V07.2</option>
          {(pack.G06 ? allMethods : methods).map((id,i) => <option key={id} value={id}>{id} · {t.formats[i]}</option>)}
        </select></label>
        {!pack.G06 && <p role="status">{t.unavailable}</p>}
        {method === 'adaptive' && (!props.adaptive || !pack.G06)
          ? <p role="alert">{props.language === 'en' ? 'Adaptive requires V08 and V07.1.' : 'ត្រូវការ V08 និង V07.1។'}</p>
          : <Rankings key={method} {...props} pack={pack} method={method} />}
      </> : status === 'failed' ? <p role="alert">{t.failure} <button className="button" onClick={load}>{t.retry}</button></p>
        : <p role="status">{t.loading}</p>}
    </details>
  </section>
}
