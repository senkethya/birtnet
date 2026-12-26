import { useEffect, useMemo, useState } from 'react'
import { comparison, formatScore, loadSources, markdown, type Archive, type Context } from '../infrastructure/characteristicComparison'
import { findBirds, initialFilters, type Bird } from '../modules/bird/catalogue'
import { BirdNames } from '../shared/BirdNames'
import './characteristicComparison.css'

const copy = {
  en: {
    title: 'Compare characteristics', expected: 'Expected species', other: 'Comparison species',
    auto: 'Follow top prediction', none: 'No matches', choose: 'Choose the expected species to compare.',
    retrieved: 'Retrieved', diagnostic: 'Outside retrieval · diagnostic evidence only', excluded: 'Outside eligible set',
    source: 'Source descriptions', prompts: 'Encoded prompts', details: 'Anatomy and bird types',
    copy: 'Copy Markdown', json: 'Copy JSON', copied: 'Copied', failed: 'Clipboard access failed',
    help: 'Δ = A minus B. — = unavailable. Regions, individual traits and separate bird types are diagnostic.',
    missing: 'Source archive unavailable. See comparison_prompts.py.',
    tokens: 'tokens', final: 'Final', raw: 'Read-only JSON', fallback: 'Five-shot maximum · diagnostic',
    general: 'General', specific: 'Narrower', male: 'Male', female: 'Female', juvenile: 'Juvenile',
    'Bird type': 'Bird type', 'General type': 'General type', 'Narrower type': 'Narrower type', Characteristic: 'Characteristic', 'Few-shot': 'Few-shot', 'Final hybrid': 'Final hybrid',
    head: 'Head and bill', upper: 'Upperparts and wings', under: 'Underparts', tail: 'Tail and legs', overall: 'Overall shape',
  },
  km: {
    title: 'ប្រៀបធៀបលក្ខណៈ', expected: 'ប្រភេទដែលរំពឹងទុក', other: 'ប្រភេទសម្រាប់ប្រៀបធៀប',
    auto: 'តាមលទ្ធផលទីមួយ', none: 'រកមិនឃើញ', choose: 'ជ្រើសប្រភេទដែលរំពឹងទុកដើម្បីប្រៀបធៀប។',
    retrieved: 'បានជ្រើសចូលបញ្ជី', diagnostic: 'ក្រៅបញ្ជី · សម្រាប់ពិនិត្យតែប៉ុណ្ណោះ', excluded: 'ក្រៅបញ្ជីមានសិទ្ធិ',
    source: 'សេចក្ដីពិពណ៌នាដើម', prompts: 'ឃ្លាដែលបានបំប្លែង', details: 'កាយវិភាគ និងក្រុមបក្សី',
    copy: 'ចម្លង Markdown', json: 'ចម្លង JSON', copied: 'បានចម្លង', failed: 'មិនអាចចម្លង',
    help: 'Δ = A ដក B។ — គ្មានទិន្នន័យ។ ផ្នែករាងកាយ លក្ខណៈ និងក្រុមបក្សីសម្រាប់ពិនិត្យ។',
    missing: 'មិនមានឯកសារពិពណ៌នា។ សូមមើល comparison_prompts.py។',
    tokens: 'ថូខិន', final: 'ចុងក្រោយ', raw: 'JSON សម្រាប់អាន', fallback: 'តម្លៃខ្ពស់បំផុតនៃរូបប្រាំ · សម្រាប់ពិនិត្យ',
    general: 'ទូទៅ', specific: 'ក្រុមតូច', male: 'ឈ្មោល', female: 'ញី', juvenile: 'វ័យក្មេង',
    'Bird type': 'ក្រុមបក្សី', 'General type': 'ក្រុមទូទៅ', 'Narrower type': 'ក្រុមតូច', Characteristic: 'លក្ខណៈ', 'Few-shot': 'រូបយោង', 'Final hybrid': 'ពិន្ទុចម្រុះ',
    head: 'ក្បាលនិងចំពុះ', upper: 'ផ្នែកខាងលើនិងស្លាប', under: 'ផ្នែកខាងក្រោម', tail: 'កន្ទុយនិងជើង', overall: 'រូបរាង',
  },
}
type Labels = typeof copy.en
type Side = ReturnType<typeof comparison>['expected']

export function ExpectedSpecies({ birds, language, bird, choose }: {
  birds: Bird[], language: keyof typeof copy, bird?: Bird, choose: (bird?: Bird) => void
}) {
  const t = copy[language]
  return <>
    <Search label={language === 'en' ? 'Correct Photo Species' : 'ប្រភេទបក្សីពិតក្នុងរូបថត'} bird={bird} birds={birds} choose={choose} t={t} />
    {bird && <button className="button" onClick={() => choose()}>{language === 'en' ? 'Clear' : 'សម្អាត'}</button>}
  </>
}

function Search({ birds, label, bird, choose, t }: {
  birds: Bird[], label: string, bird?: Bird, choose: (bird: Bird) => void, t: Labels
}) {
  const [query, setQuery] = useState('')
  const matches = useMemo(() => query.trim() ? findBirds(birds, { ...initialFilters, query }) : [], [birds, query])
  return <div>
    <label>{label}<input className="input" type="search" value={query}
      onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') setQuery('') }} /></label>
    {query.trim() && <div className="pair-options">{matches.length ? matches.map(b =>
      <button key={b.id} onClick={() => { choose(b); setQuery('') }}><BirdNames bird={b} /></button>) : t.none}</div>}
    {bird && <BirdNames bird={bird} />}
  </div>
}

function SideData({ side, section, t }: { side: Side, section: 'source' | 'prompts' | 'details', t: Labels }) {
  if (section === 'source') return <div>{side.descriptions ?
    (['general', 'male', 'female', 'juvenile'] as const).map(group => <div key={group}>
      <strong>{t[group]}</strong><p lang="en">{side.descriptions?.[group]?.join(' ') || '—'}</p></div>) : '—'}</div>
  if (section === 'prompts') return <div>{side.active.length ? side.active.map((p,i) =>
    <p key={i} lang="en">{'appearance' in p && String(p.appearance) + ' · '}{p.text} · {p.tokens} {t.tokens}
      {'score' in p && ' · ' + formatScore(p.score)}</p>) : '—'}</div>
  return <div>
    {(['general', 'specific'] as const).map(level => <p key={level}><strong>{t[level]}</strong>{side[level]?.text !== side.vocabulary?.[level].bareGroup && ' · ' + side.vocabulary?.[level].bareGroup}
      {!side[level] && ' · —'}
      {side[level] && <> · {side[level].text} · {side[level].tokens} {t.tokens} · {formatScore(side[level].score)}</>}</p>)}
    {side.regions.map(({ region, evidence }) => <p key={region}><strong>{t[region]}</strong> · {evidence
      ? <>{evidence.text} · {evidence.tokens} {t.tokens} · {formatScore(evidence.score)}</> : '—'}</p>)}
    {side.atoms.map((a,i) => <p key={i}>{t[a.appearance]} · {a.part} · {a.prompt} · {a.tokens} {t.tokens} · {formatScore(a.score)}</p>)}
  </div>
}

export function CharacteristicComparison({ context, language, expected, inspected, choose, winner, metadata }: {
  context: Context, language: keyof typeof copy, expected?: Bird, inspected?: Bird, choose?: (b: Bird) => void, winner: string, metadata?: object
}) {
  const t = copy[language]
  const { data } = context
  const [manual, setManual] = useState<string>()
  const [archive, setArchive] = useState<Archive | null>()
  const [notice, setNotice] = useState<{ text: string, result: 'copied' | 'failed' }>()
  const other = data.byId.get(manual ?? winner)!
  useEffect(() => {
    let live = true
    loadSources().then(value => { if (live) setArchive(value) }, () => { if (live) setArchive(null) })
    return () => { live = false }
  }, [])
  // The legacy picker supplies its own left side. Global photo labels only enter exports.
  const left = inspected ?? expected
  const report = useMemo(() => left && comparison({ ...context, archive: archive ?? undefined }, left.id, other.id),
    [context, archive, left, other.id])
  const json = JSON.stringify(inspected && report
    ? { ...metadata, ...report, inspected: report.expected, expected: undefined }
    : { ...metadata, ...report }, null, 2)
  async function write(value: string) {
    try { await navigator.clipboard.writeText(value); setNotice({ text: json, result: 'copied' }) }
    catch { setNotice({ text: json, result: 'failed' }) }
  }
  return <section className="pair">
    <h2>{t.title}</h2>
    <div className="pair-columns">
      {choose ? <Search label={t.expected} bird={expected} birds={data.birds} choose={choose} t={t} /> : <div>{left && <><strong>{language === 'en' ? 'Inspected species' : 'ប្រភេទកំពុងពិនិត្យ'}</strong><BirdNames bird={left} /></>}</div>}
      <Search label={t.other} bird={other} birds={data.birds} choose={b => setManual(b.id)} t={t} />
    </div>
    <button className="button" disabled={!manual} onClick={() => setManual(undefined)}>{t.auto}</button>
    {!report ? <p>{t.choose}</p> : <>
      <p>{report.dataset.version} · {report.method} · Top {report.retrieval} · {context.diagnosticReferences ? t.fallback : report.references}</p>
      <div className="pair-columns">{[report.expected, report.comparison].map((side,i) => <div key={i}>
        <strong>{i ? 'B' : 'A'} · {t[side.status]}</strong>
        <p>BioCLIP #{side.originalRank ?? '—'} · {t.final} #{side.finalRank ?? '—'}</p>
      </div>)}</div>
      <p>{t.help}</p>
      <div className="pair-scores" role="table" aria-label={t.title}>
        <div role="row">{['', 'A', 'B', 'Δ'].map(h => <strong role="columnheader" key={h}>{h}</strong>)}</div>
        {report.differences.map(r => <div role="row" key={r.name}>
          <span role="rowheader">{t[r.name as keyof Labels] ?? r.name}</span>
          {[r.a, r.b, r.delta].map((n,i) => <span role="cell" key={i}>{formatScore(n)}</span>)}
        </div>)}
      </div>
      {archive === null && <p role="status">{t.missing}</p>}
      {(['source', 'prompts', 'details'] as const).map(section => <details key={section}>
        <summary>{t[section]}</summary>
        <div className="pair-columns">
          <SideData side={report.expected} section={section} t={t} />
          <SideData side={report.comparison} section={section} t={t} />
        </div>
      </details>)}
      <details><summary>{t.raw}</summary><pre>{json}</pre></details>
      <div className="crop-actions">
        <button className="button primary" onClick={() => write((metadata ? JSON.stringify(metadata) + '\n\n' : '') + markdown(report))}>{t.copy}</button>
        <button className="button" onClick={() => write(json)}>{t.json}</button>
      </div>
      <span role="status">{notice && notice.text === json && t[notice.result]}</span>
    </>}
  </section>
}
