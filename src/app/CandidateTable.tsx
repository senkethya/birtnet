import { usePreference } from './usePreference'
import { useMemo, useState } from 'react'
import type { ResearchData } from '../infrastructure/research'
import type { Scores } from '../modules/identification/research'
import type { Candidate } from '../modules/identification/retrieval'
import { candidateMarkdown, columns, headings, initialSort, orderCandidates, selectCandidates, sizes,
  type Size, type Sort } from '../modules/identification/candidateTable'
import { BirdNames } from '../shared/BirdNames'

const labels = {
  en: {
    ...headings, title: 'Characteristic candidates', eligible: 'Eligible', scored: 'Scored', shown: 'Shown', size: 'Characteristic retrieval size', all: 'All',
    help: 'Characteristics select the species. Sorting changes only the display order.',
    copy: 'Copy Results as Markdown', copied: 'Copied', failed: 'Clipboard unavailable',
  },
  km: {
    title: 'បេក្ខភាពតាមលក្ខណៈ', eligible: 'មានសិទ្ធិ', scored: 'បានពិន្ទុ', shown: 'បង្ហាញ', size: 'ចំនួនប្រភេទតាមលក្ខណៈ', all: 'ទាំងអស់',
    help: 'ជ្រើសប្រភេទតាមលក្ខណៈ។ ការតម្រៀបប្ដូរតែលំដាប់បង្ហាញ។',
    rank: 'ចំណាត់ថ្នាក់តាមលក្ខណៈ', name: 'ប្រភេទ', family: 'អំបូរ', characteristic: 'ភាពស្រដៀងតាមលក្ខណៈ',
    taxonomy: 'ភាពស្រដៀង BioCLIP', local: 'ថ្នាក់ BioCLIP ក្នុងជម្រើស', global: 'ថ្នាក់ BioCLIP សរុប',
    copy: 'ចម្លងលទ្ធផលជា Markdown', copied: 'បានចម្លង', failed: 'មិនអាចចម្លងបាន',
  },
}

export function CandidateTable({ eligibleCount, ranked, scores, data, language }: {
  eligibleCount: number, ranked: Candidate[], scores: Scores, data: ResearchData, language: keyof typeof labels
}) {
  const t = labels[language]
  const [size, setSize] = usePreference<Size>('independentSize', 'all', sizes)
  const [sort, setSort] = useState(initialSort)
  const [notice, setNotice] = useState<{ rows: typeof rows, key: 'copied' | 'failed' }>()
  const selected = useMemo(() => selectCandidates(ranked, scores, data.byId, size), [ranked, scores, data, size])
  const rows = useMemo(() => orderCandidates(selected, sort), [selected, sort])

  function changeOrder(column: Sort['column']) {
    const descending = column === sort.column ? !sort.descending : column === 'characteristic' || column === 'taxonomy'
    setSort({ column, descending })
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(candidateMarkdown(rows, data.characteristics.version, size, sort))
      setNotice({ rows, key: 'copied' })
    } catch { setNotice({ rows, key: 'failed' }) }
  }

  return <div className="candidate-table">
    <h3>{t.title} · {data.characteristics.version}</h3>
    <strong>{t.scored} {ranked.length}/{data.profiles.size} · {t.eligible} {eligibleCount} · {t.shown} {rows.length}</strong>
    <p>{t.help}</p>
    <div className="crop-actions">
      <label>{t.size}<select className="input" value={size} onChange={e => setSize(sizes[e.target.selectedIndex])}>
        {sizes.map(n => <option key={n} value={n}>{n === 'all' ? t.all : 'Top ' + n}</option>)}
      </select></label>
      <button className="button" disabled={!rows.length} onClick={copy}>{t.copy}</button>
      <span role="status">{notice?.rows === rows && t[notice.key]}</span>
    </div>
    <div className="table-scroll" role="region" aria-label={t.title} tabIndex={0}>
      <table aria-label={t.title}>
        <thead><tr>{columns.map(column => {
          const active = sort.column === column
          return <th key={column} scope="col" aria-sort={active ? sort.descending ? 'descending' : 'ascending' : undefined}>
            <button onClick={() => changeOrder(column)}>{t[column]}
              <span aria-hidden="true">{active ? sort.descending ? ' ↓' : ' ↑' : ' ↕'}</span>
            </button>
          </th>
        })}</tr></thead>
        <tbody>{rows.map(row => <tr key={row.id} data-id={row.id}>
          <td>{row.rank}</td><td><BirdNames bird={data.byId.get(row.id)!} /></td><td>{row.family}</td>
          <td>{row.characteristic.toFixed(6)}</td><td>{row.taxonomy?.toFixed(6) ?? '—'}</td>
          <td>{row.local ?? '—'}</td><td>{row.global ?? '—'}</td>
        </tr>)}</tbody>
      </table>
    </div>
  </div>
}
