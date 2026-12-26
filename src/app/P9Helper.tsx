import { reliability } from '../modules/identification/reliability'
import { FinalSelection, PromptInspection } from './FinalSelection'
import { promptsFor, scoreTexts, decide, type Decision } from '../modules/identification/finalSelection'
import { useEffect, useMemo, useState } from 'react'
import { compareP9, outcome, p9Prompt, type Diagnostic, type Feature, type P9Result } from '../modules/identification/p9'
import { frozenScope, type Ranking, type TreeScope } from '../modules/identification/treeResearch'
import { loadP9, shortlistFeatures, prepareTexts, type Library } from '../infrastructure/p9'
import { sha256 } from '../infrastructure/release'
import { frozenPins } from '../infrastructure/useTree'
import { saveComparison } from './Comparison'
import { BirdNames } from '../shared/BirdNames'
import type { Bird } from '../modules/bird/catalogue'
import type { PromptLabHandle } from './PromptLab'
import type { Context } from './researchContext'

type Props = { context: Context, scope: TreeScope, ranking?: Ranking,
  birds: ReadonlyMap<string,Bird>, send: PromptLabHandle['append'] }
type Ready = Props & { ranking: Ranking, image: Float32Array, library: Library }

export function P9Helper(props: Props) {
  const [edits,setEdits] = useState(new Map<string,Feature>())
  const [opened,setOpened] = useState(false)
  const [library,setLibrary] = useState<Library>()
  const [failed,setFailed] = useState('')
  const image = props.context.result?.treeImage
  useEffect(()=>{
    if (!opened || library) return
    let active = true
    loadP9().then(map=>{
      if (active) setLibrary(map)
    },error=>{ if (active) setFailed(error instanceof Error ? error.message : 'Invalid diagnostics') })
    return ()=>{ active=false }
  },[opened,library])
  return <details className="research-block p9" onToggle={e=>{if(e.currentTarget.open) setOpened(true)}}>
    <summary>BN Final Selection Helper — P1–P9 Baseline</summary>
    {!frozenScope(props.scope) ? <p>Select an R15.5 scope in Official BioCLIP.</p>
      : !image || !props.ranking ? <p>Identify a photograph using the shared controls above.</p>
      : failed ? <p role="alert">{failed} · Check the research files and reload.</p>
      : library ? <Shortlist {...props} edits={edits} setEdits={setEdits} library={library} ranking={props.ranking} image={image}/> : <p>Loading P1–P9…</p>}
  </details>
}

type SessionProps = Ready & {
  edits: Map<string,Feature>, setEdits: React.Dispatch<React.SetStateAction<Map<string,Feature>>>,
}

function Shortlist(props:SessionProps) {
  const {library,ranking}=props
  const ids=ranking.species.rows.slice(0,5).map(r=>r.id).join(',')
  const [state,setState]=useState<{ids:string,features?:Map<string,Feature>,error?:string}>()
  const [attempt,retry]=useState(0)
  useEffect(()=>{
    let active=true
    shortlistFeatures(library,ids.split(',')).then(features=>{
      if(active) setState({ids,features})
    },error=>{
      if(active) setState({ids,error:error instanceof Error ? error.message : 'Unable to prepare diagnostics'})
    })
    return ()=>{active=false}
  },[library,ids,attempt])
  if (state?.ids!==ids) return <p role="status">Preparing P1–P9 for the official Top-5…</p>
  if (!state.features) return <p role="alert">{state.error} · Evaluation incomplete. BioCLIP unchanged.
    <button className="button" onClick={()=>{setState(undefined);retry(n=>n+1)}}>Retry</button></p>
  return <Session {...props} features={state.features}/>
}

function Session({library, ranking, scope, context, image, birds, send, edits, setEdits, features}:SessionProps & {
  features:Map<string,Feature>
}) {
  const [busy,setBusy] = useState(false)
  const [notice,setNotice] = useState('')
  const hits = ranking.species.rows
  const baseline = useMemo(()=>compareP9(hits,image,features),[hits,image,features])
  const current = useMemo(()=>compareP9(hits,image,new Map([...features,...edits])),[hits,image,features,edits])
  const ids=current.rows.map(r=>r.id).join(',')
  const plans=useMemo(()=>ids.split(',').map(id=>({
    id, texts:promptsFor(library.native[id].prompt,edits.get(id) ?? features.get(id)),
  })),[ids,edits,features,library])
  const decision=useMemo(()=>decide(plans.map(p=>({
    id:p.id,prompts:scoreTexts(image,p.texts,library.encoded),
  }))),[plans,image,library])
  async function applyEdit(id:string,input:Diagnostic) {
    setBusy(true)
    try {
      const text=p9Prompt(input)
      if (text===features.get(id)?.text) return replace(id)
      const texts=promptsFor(library.native[id].prompt,input)
      await prepareTexts(library,texts)
      const row=library.encoded.get(text)
      if (!row?.vector || texts.some(s=>s && !library.encoded.get(s)?.vector))
        throw Error('Prompt exceeds the 77-token limit. Shorten the characteristics.')
      replace(id,{...input,text,tokens:row.tokens,vector:row.vector,version:'R17.3 session',
        review:'unreviewed',source:['Session edit']})
    } catch(error) {setNotice(error instanceof Error ? error.message : 'Text encoder unavailable')}
    finally {setBusy(false)}
  }
  const name = (id?: string|null)=>id ? birds.get(id)?.englishName ?? id : '—'
  const edited = current.rows.some(r=>edits.has(r.id))
  const file = context.file
  function summary(value:P9Result) {
    return <p>{value.covered}/5 supported · {value.complete
      ? <>P9 winner: {name(value.winner)} · {value.agreement===null ? 'Tie' : value.agreement ? 'Agree' : 'Disagree'} · P9 margin {value.margin?.toFixed(8)}</>
      : 'Incomplete characteristic coverage · supported ranks only · no P9 winner'}</p>
  }
  function replace(id:string, feature?:Feature) {
    setEdits(previous=>{
      const next=new Map(previous)
      if (feature) next.set(id,feature)
      else next.delete(id)
      return next
    })
    setNotice(feature ? 'Session edit applied.' : 'Frozen prompt restored.')
  }
  return <>
    <p>R15.5 · {scope==='baseline'?'recorded':scope==='potential'?'recorded and potential':'all catalogue'} · {hits.length} candidates · R17.3 · {library.version}</p>
    <p>{library.profiles.size} profiles · {library.features.size} research approved · {library.profiles.size-library.features.size} drafts pending biological review.
      {' '}{current.rows.filter(r=>r.review==='draft_pending_biological_review').length}/5 shortlisted drafts. Research only.</p>
    <p>{file?.name} · {context.crop ? JSON.stringify(context.crop) : 'Original image'} · shared official INT8 embedding</p>
    <p>BioCLIP winner: {name(current.officialWinner)} · cosine margin {current.officialMargin?.toFixed(8)}. Cosines measure similarity, not confidence.</p>
    <p>Only the official Top-5 are compared. Edits stay in this workspace until reset or reload.
      Prompt Laboratory uses different image preprocessing.</p>
    <FinalSelection result={decision} original={current} birds={birds}/>
    <h4>Independent P9 comparison</h4>
    <strong>Baseline P9</strong>{summary(baseline)}
    {edited && <><strong>Session P9</strong>{summary(current)}</>}
    <p role="status">{notice}</p>
    <div className="table-scroll" tabIndex={0}>
      <table aria-label="P9 shortlist"><thead><tr><th>BioCLIP #</th><th>Species / representation</th><th>BioCLIP cosine</th>
        <th>Baseline P9 # / cosine</th>{edited && <th>Session P9 # / cosine</th>}</tr></thead>
        <tbody>{current.rows.map((r,i)=>{
          const bird=birds.get(r.id)
          const cell=(x:typeof r)=>x.p9===null?'Missing': '#'+x.p9Rank+' · '+x.p9.toFixed(8)
          return <tr key={r.id} data-id={r.id}><td>{r.rank}</td>
            <td>{bird && <BirdNames bird={bird}/>}<br/>{r.source==='generated_canonical'?'Experimental generated':r.source}</td>
            <td>{r.cosine.toFixed(8)}</td><td>{cell(baseline.rows[i])}</td>{edited && <td>{cell(r)}</td>}</tr>
        })}</tbody></table>
    </div>
    {current.rows.map((r,i)=>{
      const active=edits.get(r.id) ?? features.get(r.id)
      return <details key={r.id} className="p9-row">
        <summary>#{r.rank} {name(r.id)} · {r.review==='draft_pending_biological_review'?'Draft':r.review} · {r.version ?? 'Missing'} · {r.tokens ?? '—'} tokens</summary>
        {edits.has(r.id) && <p>Baseline: {baseline.rows[i].prompt ?? 'Missing'} · {baseline.rows[i].tokens ?? '—'} tokens</p>}
        <p>Applied: {r.prompt ?? 'No approved diagnostic prompt'} · {active?.review}</p>
        {active && <p>{active.characteristics.join(' · ')} · {active.source.join(' · ')}</p>}
        {decision && <PromptInspection candidate={decision.candidates[i]} notify={setNotice} send={send}/>}
        <Editor key={r.prompt} feature={active} busy={busy} reset={()=>replace(r.id)}
          notify={setNotice} send={send} edited={edits.has(r.id)}
          apply={input=>applyEdit(r.id,input)}/>
      </details>
    })}
    <RecordCase decision={decision} key={JSON.stringify([context.metadata.photo,context.crop])} context={context} scope={scope}
      baseline={baseline} current={current} hits={hits} busy={busy}/>
  </>
}

function Editor({feature,reset,notify,send,apply,busy,edited}:{
  feature?:Feature, reset:()=>void, notify:(s:string)=>void, send:Props['send'],
  apply:(input:{birdType:string,characteristics:string[]})=>void,busy:boolean,edited:boolean
}) {
  const [birdType,type]=useState(feature?.birdType ?? '')
  const [first,setFirst]=useState(feature?.characteristics[0] ?? '')
  const [second,setSecond]=useState(feature?.characteristics[1] ?? '')
  const input={birdType:birdType.trim(),characteristics:[first.trim(),second.trim()].filter(Boolean)}
  const text=p9Prompt(input)
  return <div className="p9-editor">
    <label>Bird type<input className="input" value={birdType} onChange={e=>type(e.target.value)}/></label>
    <label>Characteristic 1<input className="input" value={first} onChange={e=>setFirst(e.target.value)}/></label>
    <label>Characteristic 2 (optional)<input className="input" value={second} onChange={e=>setSecond(e.target.value)}/></label>
    <p>Preview: <code>{text}</code></p>
    <div className="crop-actions">
      <button className="button" disabled={!text || busy || text===feature?.text} onClick={()=>apply(input)}>Apply session edit</button>
      <button className="button" disabled={busy} onClick={()=>{
        if (edited) reset()
        else { type(feature?.birdType ?? ''); setFirst(feature?.characteristics[0] ?? ''); setSecond(feature?.characteristics[1] ?? '') }
      }}>Restore baseline</button>
      <button className="button" disabled={!text} onClick={()=>navigator.clipboard.writeText(text).then(()=>notify('Copied'),()=>notify('Clipboard unavailable'))}>Copy Prompt</button>
      <button className="button" disabled={!text} onClick={()=>notify('Prompt Laboratory: '+send([text]))}>Send to Prompt Laboratory</button>
    </div>
  </div>
}

function RecordCase({context,scope,baseline,current,hits,busy,decision}:{
  context:Context,scope:TreeScope,baseline:P9Result,current:P9Result,hits:Ranking['species']['rows'],busy:boolean,decision?:Decision
}) {
  const [visibility,setVisibility]=useState('')
  const [resolved,setResolved]=useState('Unknown')
  const [uncertain,setUncertain]=useState(false)
  const [notes,setNotes]=useState('')
  const [message,setMessage]=useState('')
  const expected = uncertain ? undefined : context.expected?.id
  const result=outcome(current,expected)
  async function record() {
    if (!context.file || !decision) return
    try {
      const sourceId=await sha256(await context.file.arrayBuffer())
      saveComparison({ ...context.metadata, sourceId, helper:'R17.3', decision, finalCorrect:expected ? decision.selected===expected : null, visibility, notes, uncertain,
        cropResolved:context.crop ? resolved : 'Original', outcome:result, baselineOutcome:outcome(baseline,expected),
        bioClipReliability: reliability(hits.map(h => h.cosine), scope === 'baseline', context.metadata.revision),
        official:{scope:scope==='baseline'?'recorded':scope,version:'R15.5',...frozenPins,candidates:hits.length,
          population:hits.map(h=>h.id), cosines:hits.map(h=>h.cosine), probabilities:hits.map(h=>h.probability)}, baseline, current })
      setMessage('Saved to Evaluation scoreboard')
    } catch { setMessage('Save failed. Check local storage.') }
  }
  return <div className="p9-editor">
    <label>Quality / feature visibility<input className="input" value={visibility} onChange={e=>setVisibility(e.target.value)}/></label>
    {context.crop && <label>Did cropping resolve the original error?
      <select className="input" value={resolved} onChange={e=>setResolved(e.target.value)}>
        {['Unknown','Yes','No','Not applicable'].map(x=><option key={x}>{x}</option>)}
      </select></label>}
    <label>Reviewer notes<textarea className="input" value={notes} onChange={e=>setNotes(e.target.value)}/></label>
    <label><input type="checkbox" checked={uncertain} onChange={e=>setUncertain(e.target.checked)}/> Identification uncertain</label>
    <p>Standalone P9 · {result} · Only applied prompts are recorded.</p>
    <button className="button" disabled={busy || !decision} onClick={record}>Save P1–P9 to Evaluation scoreboard</button>
    <span role="status">{message}</span>
  </div>
}
