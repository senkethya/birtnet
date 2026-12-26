import { reliability } from '../modules/identification/reliability'
import { useEffect, useMemo, useState } from 'react'
import { encodePrompts, parseSet, type Encoded } from '../infrastructure/prompts'
import { revision } from '../infrastructure/release'
import { vector } from '../infrastructure/research'
import { frozenPins, useTree } from '../infrastructure/useTree'
import { candidates, inspectNative, nativeCosine, scopes, type NativeData, type Scope } from '../modules/identification/nativePrompt'
import { saveComparison } from './Comparison'
import type { Context } from './researchContext'
import type { PromptLabHandle } from './PromptLab'

type Props = { context: Context, send: PromptLabHandle['append'] }
type TextFeature = Encoded & { source: string }
const names = ['B','BN-0','BN-1']
const titles = {
  'N2-common':'corrected common name', 'N2-historical':'historical genus', N1:'source name',
} as Record<string,string>

export function NativePromptResearch(props: Props) {
  const [opened, setOpened] = useState(false)
  const [data, setData] = useState<NativeData>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!opened) return
    let live = true
    async function load() {
      const response = await fetch('/_research/tree/native.json')
      if (!response.ok) throw Error()
      const asset: NativeData = await response.json()
      if (asset.model !== revision || asset.presets.length !== 6) throw Error()
      if (live) setData(asset)
    }
    load().catch(() => { if (live) setFailed(true) })
    return () => { live = false }
  }, [opened])
  return <details className="research-block native" onToggle={e => { if (e.currentTarget.open) setOpened(true) }}>
    <summary>Native Prompt Research</summary>
    {failed ? <p role="alert">R16.4 package unavailable. Run tools/ai/r16_4.py and reload.</p> :
      data ? <Experiment {...props} data={data} /> : <p>Loading presets…</p>}
  </details>
}

function Experiment({ context, send, data }: Props & { data: NativeData }) {
  const image = context.result?.treeImage
  const { pack, scores, failed } = useTree(image, false, true)
  const { rows, presets } = data
  const [preset, setPreset] = useState('0')
  const [target, setTarget] = useState(presets[0].id)
  const [texts, setTexts] = useState(presets[0].prompts)
  const [scope, setScope] = useState<Scope>('Same family')
  const [manual, setManual] = useState<string[]>([])
  const [json, setJson] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [cache, setCache] = useState(() => new Map<string, TextFeature>(
    Object.entries(data.encoded).map(([text, item]) => [text, { ...item, vector:vector(item.vector) }])))
  const bird = rows[target]
  const expected = context.expected?.id
  const list = useMemo(() => (pack?.rows ?? []).filter(r => r.policy === 'verifiedRecorded')
    .map(r => r.id).sort((a,b) => rows[a].name.localeCompare(rows[b].name)), [pack, rows])
  const pool = useMemo(() => pack && scores ? candidates(pack.rows, scores, data, target, scope, manual) : [],
    [pack,scores,data,target,scope,manual])
  if (failed) return <p role="alert">R15.5 frozen scores unavailable.</p>
  if (!image || !scores || !pack) return <p>{image ? 'Loading R15.5…' : 'Identify a photograph first.'}</p>
  const included = pool.some(r => r.id === target)
  const results = names.map((label,i) => {
    const text = i ? texts[i-1] : bird.index === null ? bird.prompt : null
    const feature = i === 0 || text === null ? undefined : cache.get(text)
    const score = i === 0 ? scores.get(target) : feature?.vector ? nativeCosine(image,feature.vector) : undefined
    const result = score === undefined ? null : inspectNative(pool,target,score)
    const source = i === 0 ? (bird.index === null ? 'R15.5 generated' : 'R15.5 ' + bird.source + ' · column ' + bird.index)
      : feature?.source ?? 'Unevaluated'
    return { label, text, source, tokens:i === 0 ? bird.tokens : feature?.tokens ?? null, result,
      competitor:result?.rival ? rows[result.rival.id].name : null }
  })
  const rival = results[0].result?.rival?.id
  const complete = results.every(r => r.result)
  const original = pack.rows.filter(r => r.policy === 'verifiedRecorded').map(r => scores.get(r.id)!)
  const report = { ...context.metadata, bioClipReliability: reliability(original.sort((a,b) => b-a), true, pack.model),
    tree:pack.tree, targetScientific:bird.scientific, nativeTarget:'Native · ' + bird.name,
    name:'R16.4 ' + bird.name, prompts:texts, target, scope, manual, candidates:pool.map(r => r.id),
    official:{scope:'R15.5', ...frozenPins, preprocessing:'INT8 RGB bilinear antialias 224'},
    expectedInScope:expected ? pool.some(r => r.id === expected) : null, results }
  function choose(id:string, index = '') {
    setTarget(id)
    setPreset(index)
    setTexts(index ? presets[Number(index)].prompts : [rows[id].prompt, rows[id].prompt])
    setMessage('')
  }
  async function evaluate(requested:string[]) {
    const missing = [...new Set(requested.filter(text => !cache.has(text)))]
    if (!missing.length) return
    setBusy(true)
    setMessage('')
    try {
      const encoded = await encodePrompts(missing)
      setCache(prev => {
        const next = new Map(prev)
        missing.forEach((text,i) => next.set(text,{ ...encoded[i], source:'Local Prompt Lab · FP32' }))
        return next
      })
    } catch { setMessage('Local text encoder unavailable. Check the research environment and retry.') }
    finally { setBusy(false) }
  }
  function loadJson() {
    try {
      const set = parseSet(json)
      const input = JSON.parse(json)
      if (set.prompts.length !== 2 || (input.target !== undefined && !list.includes(input.target)) ||
          (input.scope !== undefined && !scopes.includes(input.scope)) ||
          (input.manual !== undefined && (!Array.isArray(input.manual) ||
            !input.manual.every((id:string) => list.includes(id))))) throw Error()
      setTarget(input.target ?? target)
      setScope(input.scope ?? scope)
      setManual(input.manual ?? manual)
      setTexts(set.prompts)
      setPreset('')
      setMessage('Loaded prompts. Saved scores and photo metadata were ignored.')
    } catch { setMessage('Invalid JSON. Use a name and two prompts, with valid optional scope and recorded IDs.') }
  }
  function transfer(ids:string[]) {
    const state = send(ids.map(id => rows[id].prompt))
    setMessage(state === 'added' ? 'Appended to Prompt Laboratory.' : 'Prompt Laboratory is ' + state)
  }
  const options = list.map(id => <option key={id} value={id}>{rows[id].name} · {rows[id].scientific}</option>)
  return <>
    <p>R15.5 · Official image feature · {context.file?.name} · {context.crop ? 'Cropped' : 'Original'}</p>
    <div className="research-grid">
      <label>R16.3 preset<select className="input" value={preset} onChange={e => {
        const index = e.target.value
        choose(presets[Number(index)].id, index)
      }}>
        <option disabled value="">Custom</option>
        {presets.map((p,i) => <option key={i} value={i}>{rows[p.id].name} · {p.base === 'N1' && !rows[p.id].index ? 'current genus' : titles[p.base]}</option>)}
      </select></label>
      <label>Experimental target<select className="input" value={target}
        onChange={e => choose(e.target.value)}>{options}</select></label>
      <label>Native scope<select className="input" value={scope} onChange={e => setScope(e.target.value as Scope)}>
        {scopes.map(s => <option key={s}>{s}</option>)}</select></label>
    </div>
    {scope === 'Manual' && <label>Included species (select the target too)
      <select multiple className="input" size={6} value={manual}
        onChange={e => setManual(Array.from(e.target.selectedOptions, o => o.value))}>{options}</select></label>}
    <p>{bird.name} · <i>{bird.scientific}</i> · {pool.length} candidates
      {preset && ' · ' + presets[Number(preset)].scope}</p>
    {!included && <p role="status">Target outside scope. Cosines and margins are diagnostic only. No rank assigned.</p>}
    {expected && <p>Correct Photo Species · {context.expected?.englishName} · {report.expectedInScope ? 'In scope' : 'Outside scope'}</p>}
    <p>Published original prompts and token counts are unknown. BN-0 starts from a local reconstruction or naming control.
      BN-1 is experimental. Edits invalidate only the changed text.</p>
    <div className="research-grid">
      {results.map(({label,source,text,tokens,result,competitor},i) => <section className="native-card" key={label}>
        <strong>{label}</strong>
        <p>{source} · Tokens {tokens ?? '—'}</p>
        {i === 0 ? <pre>{text ?? 'Original published prompt unavailable'}</pre> :
          <textarea aria-label={label+' prompt'} className="input" rows={6} maxLength={2048} value={text ?? ''}
            onChange={e => {
              setTexts(texts.map((t,j) => j === i-1 ? e.target.value : t))
              setPreset('')
              setMessage('')
            }} />}
        {i !== 0 && <button className="button" disabled={busy || !text?.trim() || !!tokens}
          onClick={() => void evaluate([texts[i-1]])}>Evaluate {label}</button>}
        {tokens && tokens > 77 && <p role="alert">Over 77 tokens. Shorten the prompt.</p>}
        <p>Cosine {result?.cosine.toFixed(8) ?? '—'} · Rank {result?.rank ?? '—'}</p>
        <p>Strongest competitor · {competitor ?? '—'}<br />
          Cosine {result?.rival?.cosine.toFixed(8) ?? '—'} · Margin {result?.margin?.toFixed(8) ?? '—'}</p>
      </section>)}
    </div>
    <div className="crop-actions">
      <button className="button" disabled={busy || complete || texts.some(t => !t.trim())}
        onClick={() => void evaluate(texts)}>{busy ? 'Encoding text…' : 'Evaluate both'}</button>
      <button className="button" disabled={!complete} onClick={() => {
        try { saveComparison(report); setMessage('Saved to Evaluation scoreboard.') }
        catch { setMessage('Could not save to local storage.') }
      }}>Save native comparison</button>
    </div>
    <p>Send native reconstructions to Prompt Laboratory. Its image preprocessing differs from this panel.</p>
    <div className="crop-actions">
      <button className="button" disabled={!expected} onClick={() => expected && transfer([expected])}>Send expected</button>
      <button className="button" disabled={!rival} onClick={() => rival && transfer([rival])}>Send competitor</button>
      <button className="button" disabled={!expected || !rival}
        onClick={() => expected && rival && transfer([expected,rival])}>Send both to Prompt Laboratory</button>
      <button className="button" disabled={texts.some(t => !t.trim())} onClick={() => setMessage(send(texts))}>Send edited pair</button>
    </div>
    <details><summary>Native JSON input and results</summary>
      <label>JSON input · name and prompts [BN-0, BN-1]
        <textarea className="input" rows={4} value={json} onChange={e => setJson(e.target.value)} /></label>
      <button className="button" onClick={loadJson}>Load native JSON</button>
      <textarea className="input" aria-label="Native JSON results" readOnly rows={8} value={JSON.stringify(report,null,2)} />
      <button className="button" onClick={async () => {
        try { await navigator.clipboard.writeText(JSON.stringify(report,null,2)); setMessage('Copied JSON.') }
        catch { setMessage('Clipboard unavailable. Select the results manually.') }
      }}>Copy native JSON</button>
    </details>
    <p role="status">{message}</p>
  </>
}
