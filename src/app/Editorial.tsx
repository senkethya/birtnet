import { useEffect, useState } from 'react'
import { loadWorkspace, type Workspace } from '../infrastructure/editorial'
import { fields, sections, statuses, type Account, type Human } from '../modules/bird/editorial'
import { BirdSummary } from './BirdSummary'
import { BirdNames } from '../shared/BirdNames'
import { Review } from './Review'
import type { Copy } from './Directory'
import './editorial.css'

type Props = { t: Copy, id?: string, compact?: boolean }
const headings: Record<string,string> = {
  'Appearance details':'លក្ខណៈរូបរាង', Male:'ឈ្មោល', Female:'ញី', Juvenile:'បក្សីវ័យក្មេង',
  'Plumage and age':'សម្បុរ និងអាយុ', 'Seasonal notes':'កំណត់ចំណាំតាមរដូវ',
  'Identification note':'កំណត់ចំណាំសម្គាល់', Habitat:'ទីជម្រក', Behaviour:'ឥរិយាបថ', Voice:'សំឡេង',
}

export function Status({ human, t }:{human:Human, t:Copy}) {
  const key = human.fullSpeciesAccountStatus
  return <span className={'badge ' + key}>{statuses[key][t.en ? 0 : 1]}</span>
}

export function AccountView({account, data, t, compact}:Props & {account:Account, data:Workspace}) {
  const h = account.human
  const l = t.en ? 0 : 1
  const tips = h.identificationTips.map(v => [v.whatToLookFor,v.whyItMatters].filter(Boolean).join(' '))
  const limits = [...new Set([...(h.identificationLimitations ?? []),h.identificationCaution].filter(Boolean))]
  const blocks = sections(h).filter(b => !tips.includes(b.text))
  const variants = h.plumageVariants
  const comparisons = h.similarSpecies ?? []
  const others = h.comparisonCandidates.filter(c => !comparisons.some(item => item.speciesId === c.speciesId))
  function comparison(id:string, note?:string) {
    const bird = data.byId.get(id)
    return bird && <div key={id} className="review-pair">
      <BirdSummary bird={bird}>
        <a href={'#directory/'+id}><BirdNames bird={bird}/></a>
        {note && <p lang="en">{note}</p>}
      </BirdSummary>
    </div>
  }
  function paragraph({title,text}:{title:string,text:string}) {
    return <section key={title}>
      <h2>{title ? t.en ? title : headings[title] ?? title : t.overview}</h2>
      {title === 'Plumage and age' && variants?.join(' ') === text
        ? variants.map(line => <p lang="en" key={line}>{line}</p>)
        : <p lang="en">{text}</p>}
    </section>
  }
  const last = ['Habitat','Behaviour','Voice']
  return <div className="account">
    <div><Status human={h} t={t}/> {!t.en && <span className="badge">English</span>}</div>
    {compact && h.description && <section className="selected-description">
      <h2>{t.overview}</h2><p lang="en">{h.description}</p>
    </section>}
    {!compact && blocks.filter(b => !b.title).map(paragraph)}
    {!!tips.length && <section className={compact ? 'selected-tips' : undefined}><h2>{t.keyFeatures}</h2>
      <ul lang="en">{tips.map(tip => <li key={tip}>{tip}</li>)}</ul>
    </section>}
    {!!limits.length && <section><h2>{fields.identificationLimitations[l]}</h2>
      {limits.map(v => <p lang="en" key={v}>{v}</p>)}</section>}
    {!compact && blocks.filter(b => b.title && !last.includes(b.title)).map(paragraph)}
    {!!comparisons.length && <section><h2>{fields.similarSpecies[l]}</h2>
      {comparisons.map(c => comparison(c.speciesId,c.comparison))}
    </section>}
    {!compact && <>
      {[false,true].map(history => {
        const list = others.filter(c => (c.basis === 'observed_historical_confusion') === history)
        return list.length > 0 && <details key={String(history)}>
          <summary>{history ? (t.en ? 'Historical AI confusions' : 'ការច្រឡំរបស់ AI ពីមុន')
            : (t.en ? 'Suggested comparisons · unverified' : 'សំណើប្រៀបធៀបមិនទាន់ផ្ទៀងផ្ទាត់')} ({list.length})</summary>
          {list.map(c => comparison(c.speciesId))}
        </details>
      })}
      {blocks.filter(b => last.includes(b.title)).map(paragraph)}
      {!!account.sources.length && <section><h2>{fields.sourceRefs[l]}</h2>
        {account.sources.map(ref => <p key={ref.id}><a href={ref.url} rel="noreferrer" target="_blank">
          {ref.id} · {ref.title}</a></p>)}
      </section>}
    </>}
  </div>
}

export default function Editorial({id,compact,t}:Props) {
  const [data,setData] = useState<Workspace>()
  const [failed,setFailed] = useState(false)
  useEffect(() => {
    void loadWorkspace().then(setData).catch(() => setFailed(true))
  },[])
  if (failed) return <p role="alert">{t.en ? 'Editorial content unavailable' : 'មិនអាចផ្ទុកខ្លឹមសារបានទេ'}</p>
  if (!data) return <p>{t.loadingBirds}</p>
  if (!id) return <Review data={data} t={t}/>
  if (!data.accounts[id]) return <p>{t.noTips}</p>
  return <AccountView key={id} data={data} t={t} account={data.accounts[id]} compact={compact}/>
}