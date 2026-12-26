import { reliability } from '../modules/identification/reliability'
import { frozenScope } from '../modules/identification/treeResearch'
import { exportP9, type SavedP9 } from '../infrastructure/p9Export'
import type { Pipeline } from '../modules/identification/pipeline'
import type { Ranking, TreeSummary, TreeScope, Package } from '../modules/identification/treeResearch'
import type { Context } from './researchContext'
import { frozenPins } from '../infrastructure/useTree'
import { hashes, legacyHashes } from '../infrastructure/release'
import { pipelineText } from './RecognitionSummary'
import { useState, useSyncExternalStore } from 'react'

export function comparison(context: Context, pipeline: Pipeline, scope: TreeScope, pack: Package, ranking: Ranking,
  summaries: TreeSummary[], settings: object, retained: boolean) {
  const target = context.expected
  const id = target?.id
  return {
    ...context.metadata, expectedOrder: target?.order, precision:'INT8', encoder: hashes['encoder.onnx'],
    bioClipReliability: reliability(ranking.species.rows.map(r => r.cosine), scope === 'baseline', pack.model),
    official: {
      scope, candidates:ranking.species.count, inferenceMs:context.result?.treeMs, dataset:pack.tree,
      scale:pack.scale, mapping:frozenScope(scope) ? frozenPins.mapping : legacyHashes['official.json'], preprocessing:'RGB tensor bilinear antialias 224x224',
      embeddings:frozenScope(scope) ? frozenPins.embeddings : scope === 'global' ? 'TreeOfLife-200M txt_emb_species.npy' : legacyHashes['official.f32'],
      retained:id ? ranking.species.rows.some(row => row.id === id) : null,
      summaries:summaries.map(({top,...s}) => ({ ...s, top:top && { name:top.name, score:top.probability, cosine:top.cosine } })),
    },
    birdnet: { ...pipeline, settings, inferenceMs:context.result?.inferenceMs, embeddings:hashes['text.f32'],
      preprocessing:'RGB bicubic shortest edge 224, center crop', retained:id ? retained : null },
  }
}

export type Comparison = ReturnType<typeof comparison>
const key = 'birdnet.research.comparisons.v1'
function snapshots(): string {
  try { return localStorage.getItem(key) ?? '[]' } catch { return '[]' }
}
function subscribe(callback: () => void) {
  window.addEventListener(key,callback)
  return () => window.removeEventListener(key,callback)
}
function save(rows: unknown[]) {
  localStorage.setItem(key,JSON.stringify(rows))
  window.dispatchEvent(new Event(key))
}

export function saveComparison(value: object) {
  save([{ ...value, time:new Date().toISOString() }, ...JSON.parse(snapshots())])
}

export function ComparisonHistory({ en }: { en: boolean }) {
  const stored = useSyncExternalStore(subscribe, snapshots, () => '[]')
  const [failed,setFailed] = useState(false)
  let records: (Pick<Comparison, 'photo' | 'expectedSpecies'> & {
    time: string, helper?: string, nativeTarget?: string, official: { scope: string }
  })[]
  try { records = JSON.parse(stored) } catch { return <p role="alert">R13 · JSON</p> }
  const helpers = records.filter((r): r is typeof r & SavedP9 => !!r.helper)
  return <details><summary>Official BioCLIP × BirdNet ({records.length}){helpers.length>0 && ' · P9'}{records.some(r => r.nativeTarget) && ' · Native'}</summary>
    {helpers.length>0 && <div className="crop-actions">
      <button className="button" onClick={()=>exportP9(helpers,'json')}>P9 JSON ({helpers.length})</button>
      <button className="button" onClick={()=>exportP9(helpers,'csv')}>P9 CSV</button>
    </div>}
    {records.map((record,i) => <details key={i}>
      <summary>{record.time} · {record.photo?.name} · {record.helper ? (['R17.1','R17.3'].includes(record.helper)?'P1–P9 · ':'P9 · ')+record.official.scope : record.nativeTarget ?? record.official.scope} · {record.expectedSpecies?.englishName}</summary>
      <pre>{JSON.stringify(record,null,2)}</pre>
      <button className="button" onClick={() => {
        try { save(records.filter((_,j) => j !== i)) } catch { setFailed(true) }
      }}>{en ? 'Delete comparison' : 'លុបការប្រៀបធៀប'}</button>
    </details>)}
    {failed && <p role="alert">{en ? 'Storage unavailable' : 'មិនអាចរក្សាទុក'}</p>}
  </details>
}

export function ComparisonSummary({ value, language }: { value: Comparison, language: Context['language'] }) {
  const [status,setStatus] = useState('')
  const en = language === 'en'
  const t = { ...pipelineText[language], order: en ? 'Order' : 'លំដាប់' }
  const { official, birdnet } = value
  function record() {
    try {
      saveComparison(value)
      setStatus(en ? 'Saved to Evaluation scoreboard' : 'បានរក្សាទុកក្នុងតារាងពិន្ទុ')
    } catch { setStatus(en ? 'Unable to save' : 'មិនអាចរក្សាទុក') }
  }
  function retention(value: boolean | null) {
    if (value === null) return ''
    return ' · ' + (value ? (en ? 'Target retained' : 'មានប្រភេទគោលដៅ') : (en ? 'Target absent' : 'គ្មានប្រភេទគោលដៅ'))
  }
  return <div className="tree-summary">
    <p>{en ? 'Two cached INT8 features · TreeOfLife full resize · BirdNet center crop' : 'វ៉ិចទ័រ INT8 ពីរ · TreeOfLife ប្តូរទំហំ · BirdNet កាត់កណ្ដាល'}</p>
    <strong>Official BioCLIP · {official.scope} · {official.candidates} {t.retained} · {official.inferenceMs?.toFixed(0)} ms · Softmax{retention(official.retained)}</strong>
    {official.summaries.map(s => <div key={s.level}>
      {t[s.level]} · <i>{s.top?.name ?? '—'}</i> {s.top?.score.toPrecision(5)}
      {s.status && <> · {s.target} · #{s.rank ?? '—'} · <b>{t[s.status]}</b></>}
    </div>)}
    <button className="button" onClick={record}>{en ? 'Record comparison' : 'កត់ត្រាការប្រៀបធៀប'}</button>
    <span role="status">{status}</span>
    <p><strong>BirdNet Research · {t.modes[birdnet.selection.scope]} · {birdnet.selection.retained} {t.retained} · {birdnet.inferenceMs?.toFixed(0)} ms{retention(birdnet.retained)}</strong></p>
  </div>
}
