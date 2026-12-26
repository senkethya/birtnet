import { positions, type Decision } from '../modules/identification/finalSelection'
import type { P9Result } from '../modules/identification/p9'
import type { Bird } from '../modules/bird/catalogue'
import { BirdSummary } from './BirdSummary'
import { BirdNames } from '../shared/BirdNames'
import type { PromptLabHandle } from './PromptLab'

type Candidate=Decision['candidates'][number]
const score=(value:number|null)=>value===null?'Missing':value.toFixed(8)

export function FinalSelection({result,original,birds}:{
  result:Decision,original:P9Result,birds:ReadonlyMap<string,Bird>
}) {
  const bird=birds.get(result.selected)
  const chosen=result.candidates.find(c=>c.id===result.selected)!
  const retained=chosen.originalRank===1
  const name=(id:string|null)=>id ? birds.get(id)?.englishName ?? id : result.complete?'Abstain':'Incomplete'
  const summaries = [
    ['Maximum',result.maximum],['Average',result.average],['Prompt voting',result.voting],
    ['Standalone P9',result.p9],['Majority (2/3)',result.majority],['Unanimous (3/3)',result.unanimous],
  ]
  return <section className="bn-selection">
    <h3>Final selected species</h3>
    <div className="bn-answer">
      <BirdSummary key={result.selected} bird={bird}>
        {bird && <BirdNames bird={bird}/>}
        <strong>{retained?'BioCLIP retained':'Alternative suggested'} · original #{chosen.originalRank}</strong>
      </BirdSummary>
    </div>
    <p>{result.complete?'Complete':'Incomplete evaluation'} · {result.reason}.
      {result.fallback?' Keeping the original five in BioCLIP order.':
        ' Selected by '+chosen.methodVotes+'/3 methods. Remaining species follow method votes, then BioCLIP rank.'}</p>
    <div className="bn-lists">
      <div><h4>Original BioCLIP</h4>
        {original.rows.map(r=><div className="bn-item" key={r.id} data-id={r.id}>
          <span>#{r.rank} {name(r.id)}</span>
          <small>{score(r.cosine)} · {r.source==='generated_canonical'?'Experimental generated':r.source}</small>
        </div>)}
      </div>
      <div><h4>BN Final Selection</h4>
        {result.final.map((id,i)=>{
          const c=result.candidates.find(row=>row.id===id)!
          return <div className="bn-item" key={id} data-id={id}>
            <span>#{i+1} {name(id)} · originally #{c.originalRank}</span>
            <small>Prompts {c.votes ?? '—'} · methods {c.methodVotes ?? '—'} · P9 {score(c.prompts[8].cosine)}</small>
          </div>
        })}
      </div>
    </div>
    <h4>Decision methods</h4>
    <div className="bn-lists">{summaries.map(([label,id])=><div key={label}>{label} · <strong>{name(id)}</strong></div>)}</div>
    <p>Maximum, average and prompt voting each cast one vote. Exact ties abstain.
      P9 votes once within the nine prompts. Total has no vote. This provisional ordering does not measure confidence.</p>
    <h4>P1–P9 score matrix</h4>
    <p>Only fully scored rows can have a winner. Missing evidence prevents the combined decision.</p>
    <div className="table-scroll" tabIndex={0}>
      <table aria-label="P1–P9 scores"><thead><tr><th>Format</th>
        {result.candidates.map(c=><th key={c.id}>#{c.originalRank} {name(c.id)}</th>)}
      </tr></thead><tbody>
        {positions.map((label,i)=><tr key={label}><th scope="row">{label}</th>
          {result.candidates.map(c=>{
            const won=result.positionsWon[i]===c.id
            return <td key={c.id} data-win={won}>{won?'✓ ':''}{score(c.prompts[i].cosine)}</td>
          })}
        </tr>)}
        {(['maximum','average','total','votes','methodVotes'] as const).map((key,i)=>
          <tr key={key}><th scope="row">{['Maximum','Average','Total','Prompt votes','Method votes'][i]}</th>
            {result.candidates.map(c=><td key={c.id}>{i<3?score(c[key]):c[key] ?? 'Incomplete'}
              {key==='total' && result.complete && ' · #'+c.totalRank}</td>)}
          </tr>)}
      </tbody></table>
    </div>
  </section>
}

export function PromptInspection({candidate,send,notify}:{
  candidate:Candidate,send:PromptLabHandle['append'],notify:(s:string)=>void
}) {
  return <details className="bn-prompts"><summary>Inspect P1–P9 prompts</summary>
    <p>P1 is the native reconstruction. Ranks compare available scores only.</p>
    {candidate.prompts.map(({text,tokens,cosine,rank},i)=><div key={i}>
      <strong>{positions[i]} · {tokens ?? '—'} tokens · {score(cosine)} · {rank?'#'+rank:'Unranked'}</strong>
      {text ? <>
        <p><code>{text}</code></p>
        <div className="crop-actions">
          <button className="button" onClick={()=>navigator.clipboard.writeText(text).then(()=>notify('Copied'),()=>notify('Clipboard unavailable'))}>Copy Prompt</button>
          <button className="button" onClick={()=>notify('Prompt Laboratory: '+send([text]))}>Send to Prompt Laboratory</button>
        </div>
      </>:<p>Missing diagnostic characteristics</p>}
    </div>)}
  </details>
}
