import { useState } from 'react'
import { findBirds, initialFilters } from '../modules/bird/catalogue'
import { fields, gaps, keys, missing, statuses, type Field, type Gap } from '../modules/bird/editorial'
import { exportFeedback, readFeedback, saveFeedback, type Workspace, type Feedback } from '../infrastructure/editorial'
import { BirdNames } from '../shared/BirdNames'
import type { Copy } from './Directory'

type Props = { data:Workspace, t:Copy }

function display(value:unknown) {
  return typeof value === 'string' ? value : JSON.stringify(value,null,2) ?? '—'
}

function Editor({data,t,id,field,rows,onSave}:Props & {
  id:string, field:Field, rows:Feedback[], onSave:(rows:Feedback[])=>void
}) {
  const account = data.accounts[id]
  const row = rows.find(r => r.speciesId === id && r.field === field)
  const [message,setMessage] = useState('')
  const original = account.human[field]
  const previous = Object.hasOwn(account.earlier,field) ? account.earlier[field] : original
  return <form className="review-form" onChange={() => setMessage('')} onSubmit={event => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    try {
      onSave(saveFeedback(data,{speciesId:id,field,proposedValue:String(form.get('proposal')),
        reviewNotes:String(form.get('notes')),later:form.has('later')}))
      setMessage(t.en ? 'Saved locally' : 'បានរក្សាទុកក្នុងឧបករណ៍')
    } catch {
      setMessage(t.en ? 'Could not save. Check browser storage.' : 'មិនអាចរក្សាទុកបានទេ')
    }
  }}>
    <details><summary>{t.en ? 'Previous knowledge · alpha.1' : 'ទិន្នន័យមុន · alpha.1'}</summary>
      <pre lang="en">{display(previous)}</pre>
      {field === 'fullSpeciesAccount' && <pre lang="en">{display(account.earlier.description ?? account.human.description)}</pre>}
    </details>
    <strong>{t.en ? 'Current value · alpha.2' : 'តម្លៃបច្ចុប្បន្ន · alpha.2'}</strong>
    <pre lang="en">{display(original)}</pre>
    {field === 'sourceRefs' && <pre lang="en">{display(account.sources)}</pre>}
    <label>{t.en ? 'Suggested correction' : 'សំណើកែតម្រូវ'}
      <textarea name="proposal" className="input" rows={4} defaultValue={row?.proposedValue}/></label>
    <label>{t.en ? 'Review notes' : 'កំណត់ចំណាំ'}
      <textarea name="notes" className="input" rows={3} defaultValue={row?.reviewNotes}/></label>
    <label><input name="later" type="checkbox" defaultChecked={row?.later}/> {t.en ? 'Review later' : 'ពិនិត្យពេលក្រោយ'}</label>
    <button className="button primary">{t.en ? 'Save draft locally' : 'រក្សាទុកសេចក្ដីព្រាង'}</button>
    <span role="status">{message}</span>
  </form>
}

export function Review({data,t}:Props) {
  const l = t.en ? 0 : 1
  const [rows,setRows] = useState(() => {
    try { return readFeedback(data) } catch { return null }
  })
  const [filters,setFilters] = useState(initialFilters)
  const [status,setStatus] = useState('')
  const [gap,setGap] = useState<Gap|''>('')
  const [later,setLater] = useState(false)
  const [chosen,setChosen] = useState('')
  const [field,setField] = useState<Field>('fullSpeciesAccount')
  const flagged = new Set(rows?.filter(r => r.later).map(r => r.speciesId))
  const results = findBirds(data.birds,filters).filter(b => {
    const a = data.accounts[b.id]
    return (!status || a.human.fullSpeciesAccountStatus === status) && (!gap || missing(a,gap)) &&
      (!later || flagged.has(b.id))
  })
  const bird = results.find(b => b.id === chosen) ?? results[0]
  const account = bird && data.accounts[bird.id]
  const options = keys.map(k => <option key={k} value={k}>{fields[k][l]}</option>)
  function group(level:'family'|'genus') {
    const groups = new Map<string,string>()
    for (const b of data.birds) {
      if (level === 'family' || !filters.family || b.familyId === filters.family)
        groups.set(level === 'family' ? b.familyId! : b.genusId!, b[level]!)
    }
    return <label>{level === 'family' ? t.familyLabel : t.genusLabel}
      <select className="input" value={filters[level]} onChange={e =>
        setFilters({...filters,genus:'',[level]:e.target.value})}>
        <option value="">{t[level]}</option>
        {[...groups].sort((a,b) => a[1].localeCompare(b[1])).map(([id,name]) =>
          <option key={id} value={id}>{name}</option>)}
      </select></label>
  }
  return <section className="review">
    <h1>{t.en ? 'Editorial review' : 'ពិនិត្យខ្លឹមសារ'}</h1>
    <p>{data.version} · {t.en ? 'Private drafts. Save each field before switching. No publication approval.'
      : 'សេចក្ដីព្រាងឯកជន។ រក្សាទុកមុនពេលប្ដូរ។ មិនទាន់អនុម័តការផ្សព្វផ្សាយ។'}</p>
    <div className="review-filters">
      <label>{t.search}<input className="input" type="search" value={filters.query}
        onChange={e => setFilters({...filters,query:e.target.value})}/></label>
      {group('family')}{group('genus')}
      <label>{t.en ? 'Account status' : 'ស្ថានភាព'}<select className="input" value={status} onChange={e => setStatus(e.target.value)}>
        <option value="">{t.en ? 'All statuses' : 'ទាំងអស់'}</option>
        {Object.entries(statuses).map(([key,name]) => <option key={key} value={key}>{name[l]}</option>)}
      </select></label>
      <label>{t.en ? 'Missing section' : 'ផ្នែកដែលខ្វះ'}<select className="input" value={gap} onChange={e => setGap(e.target.value as Gap|'')}>
        <option value="">{t.en ? 'Any' : 'ទាំងអស់'}</option>
        {Object.entries(gaps).map(([k,v]) => <option key={k} value={k}>{v[l]}</option>)}
      </select></label>
      <label><input type="checkbox" checked={later} onChange={e => setLater(e.target.checked)}/> {t.en ? 'Review later' : 'ពិនិត្យពេលក្រោយ'} ({flagged.size})</label>
    </div>
    <div className="review-grid">
      <div>
        <strong>{results.length} / {data.birds.length}</strong>
        {rows ? <button className="button" disabled={!rows.length} onClick={() => exportFeedback(rows)}>
          {t.en ? 'Export feedback' : 'នាំចេញមតិ'} JSON ({rows.length})</button> :
          <p role="alert">{t.en ? 'Local feedback unavailable' : 'មិនអាចអានមតិបានទេ'}</p>}
        <div className="review-list">
          {results.map(b => <button key={b.id} aria-pressed={b.id === bird.id} onClick={() => setChosen(b.id)}>
            <BirdNames bird={b}/>
            <small>{statuses[data.accounts[b.id].human.fullSpeciesAccountStatus][l]}</small>
          </button>)}
        </div>
      </div>
      {bird && <article>
        <BirdNames bird={bird}/>
        <span className={'badge '+account.human.fullSpeciesAccountStatus}>{statuses[account.human.fullSpeciesAccountStatus][l]}</span>
        <a className="button" href={'#directory/'+bird.id}>{t.details}</a>
        <label>{t.en ? 'Field to review' : 'ផ្នែកត្រូវពិនិត្យ'}
          <select className="input" value={field} onChange={e => setField(e.target.value as Field)}>{options}</select>
        </label>
        <Editor key={bird.id+field} data={data} t={t} id={bird.id} field={field} rows={rows ?? []} onSave={setRows}/>
      </article>}
    </div>
  </section>
}