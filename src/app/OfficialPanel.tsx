import { frozenScope } from '../modules/identification/treeResearch'
import { useState } from 'react'
import { levels, type Level, type Ranking, type TreeScope, type TreeSummary } from '../modules/identification/treeResearch'
import type { Bird } from '../modules/bird/catalogue'
import { BirdNames } from '../shared/BirdNames'
import { pipelineText } from './RecognitionSummary'

export function OfficialPanel({ scope, change, ranking, summaries, birds, language, failed, dimension, ready }: {
  scope: TreeScope, change: (scope: TreeScope) => void, ranking?: Ranking, summaries: TreeSummary[],
  birds: ReadonlyMap<string,Bird>, language: 'en' | 'km', failed?: boolean, dimension?: number | false, ready: boolean
}) {
  const [level,setLevel] = useState<Level>('species')
  const [sort,setSort] = useState({ key:'rank', desc:false })
  const en = language === 'en'
  const t = { ...pipelineText[language], order: en ? 'Order' : 'លំដាប់' }
  const scopes = en ? { baseline:'R15.5 · recorded · Besra potential', potential:'R15.5 · recorded and potential', all:'R15.5 · All Catalogue', recorded:'R12 · Cambodia · recorded', catalogue:'R12 · Cambodia · all mapped', matched:'Matched Cambodia', global:'Global · 2.48 GiB' }
    : { baseline:'R15.5 · បានកត់ត្រា · Besra អាចមាន', potential:'R15.5 · បានកត់ត្រា និងអាចមាន', all:'R15.5 · បញ្ជីទាំងមូល', recorded:'R12 · កម្ពុជា · បានកត់ត្រា', catalogue:'កម្ពុជា · ទាំងអស់', matched:'កម្ពុជា · បញ្ជីដូចគ្នា', global:'សកល · 2.48 GiB' }
  const list = ranking?.[level]
  const rows = [...list?.rows ?? []].sort((a,b) => (sort.desc ? -1 : 1) *
    (sort.key === 'name' ? a.name.localeCompare(b.name) : sort.key === 'probability' ? a.probability-b.probability :
      sort.key === 'cosine' ? (a.cosine! - b.cosine!) : a.rank-b.rank))
  function header(key: string, label: string) {
    return <th aria-sort={sort.key !== key ? 'none' : sort.desc ? 'descending' : 'ascending'}>
      <button onClick={() => setSort({key,desc:sort.key===key ? !sort.desc : ['probability','cosine'].includes(key)})}>{label}
        {sort.key === key ? sort.desc ? ' ↓' : ' ↑' : ' ↕'}</button></th>
  }
  return <section className="official-panel">
    <h2>Official BioCLIP</h2>
    <label>{en ? 'Official scope' : 'វិសាលភាព'}<select className="input" value={scope} onChange={e => change(e.target.value as TreeScope)}>
      {Object.entries(scopes).map(([key,name]) => <option key={key} value={key}>{name}</option>)}
    </select></label>
    <p>{en ? 'Cosine measures image–text similarity. Softmax depends on the selected population. Neither is calibrated confidence.' :
      'Cosine បង្ហាញភាពស្រដៀង។ Softmax អាស្រ័យលើបញ្ជីដែលជ្រើស។ ទាំងពីរមិនមែនជាកម្រិតទំនុកចិត្តដែលបានផ្ទៀងផ្ទាត់ទេ។'}</p>
    {frozenScope(scope) && ranking && <p>R15.5 · {ranking.species.rows.filter(r => r.source === 'generated_canonical').length} {en ? 'experimental generated' : 'បង្កើតសម្រាប់ពិសោធន៍'}</p>}
    {scope === 'matched' && <p>{en ? 'Both species lists use the mapped BirdNet candidates with active scoring evidence.' : 'បញ្ជីទាំងពីរប្រើប្រភេទដូចគ្នាដែលមានពិន្ទុ។'}</p>}
    {scope === 'global' && <p>{en ? 'All taxa scored. Showing top 100 plus mapped taxa and up to 25 leading contributors per group.' : 'គណនាទាំងអស់។ បង្ហាញ ១០០ ដំបូង និងក្រុមដែលបានផ្គូផ្គង ព្រមទាំង ២៥ ប្រភេទដំបូងក្នុងក្រុម។'}</p>}
    {failed ? <p role="alert">{frozenScope(scope) ? (en ? 'R15.5 package missing or invalid.' : 'កញ្ចប់ R15.5 បាត់ ឬមិនត្រឹមត្រូវ។') : en ? 'R12 assets missing or invalid. Check the local snapshot and staged files.' : 'ឯកសារ R12 បាត់ ឬមិនត្រឹមត្រូវ។'}</p>
      : !list ? <p role="status">{ready ? (dimension ? dimension + '/768' : '…') : en ? 'Identify a photo first.' : 'សម្គាល់រូបថតជាមុន។'}</p> : <>
        <label>{en ? 'Official ranking' : 'ចំណាត់ថ្នាក់'}<select className="input" value={level} onChange={e => {
          setLevel(e.target.value as Level)
          setSort({key:'rank',desc:false})
        }}>{levels.map(key => <option key={key} value={key}>{t[key]} · {ranking![key].count}</option>)}</select></label>
        <p>{list.count} {t[level]} · {ranking!.species.count} {t.species}</p>
        <div className="table-scroll" tabIndex={0}><table aria-label={'Official ' + level}>
          <thead><tr>{header('rank','#')}{header('name',t[level])}{level === 'species' && header('cosine','Cosine')}{header('probability','Softmax')}</tr></thead>
          <tbody>{rows.map(hit => {
            const bird = hit.id && birds.get(hit.id)
            return <tr key={hit.rank} data-selected={summaries.find(s => s.level === level)?.rank === hit.rank}>
              <td>{hit.rank}</td><td>
                {bird ? <BirdNames bird={frozenScope(scope) ? bird : { ...bird, scientificName: hit.name }} /> : <>{hit.common && <strong>{hit.common}<br /></strong>}<i>{hit.name}</i></>}
                {hit.source === 'generated_canonical' && <small>{en ? 'Experimental generated' : 'បង្កើតសម្រាប់ពិសោធន៍'}</small>}
                {hit.contributors && <details><summary>{hit.contributors.length}/{hit.count} {t.species}</summary>
                  {hit.contributors.map((entry,i) => <div key={i}><i>{entry.name}</i> · {entry.probability.toPrecision(6)}</div>)}</details>}
              </td>
              {level === 'species' && <td>{hit.cosine?.toFixed(6)}</td>}<td>{hit.probability.toPrecision(6)}</td>
            </tr>
          })}</tbody></table></div>
      </>}
  </section>
}
