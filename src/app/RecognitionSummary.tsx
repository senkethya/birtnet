import { PromptInspection, type Inspection } from './PromptInspection'
import type { Pipeline, Scope, Summary } from '../modules/identification/pipeline'
import type { Bird } from '../modules/bird/catalogue'
import { BirdNames } from '../shared/BirdNames'

export const pipelineText = {
  en: {
    family: 'Family', genus: 'Genus', species: 'Species', prediction: 'Top-1', answer: 'Correct answer',
    correct: 'Correct', incorrect: 'Incorrect', unavailable: 'Evidence unavailable', excluded: 'Excluded by retrieval',
    rank: 'Rank', retained: 'retained', active: 'Active', k: 'Global K', useGenus: 'Use genus',
    genusMethod: 'Genus retrieval method', speciesMethod: 'Species ranking method',
    modes: { family: 'All in family (F)', genus: 'All in genus (G)', union: 'Family + genus (F+G)', global: 'Global Top-K', all: 'All eligible' },
  },
  km: {
    family: 'អំបូរ', genus: 'ពួក', species: 'ប្រភេទ', prediction: 'លេខ១', answer: 'ចម្លើយត្រឹមត្រូវ',
    correct: 'ត្រឹមត្រូវ', incorrect: 'មិនត្រឹមត្រូវ', unavailable: 'គ្មានភស្តុតាង', excluded: 'ក្រៅបញ្ជីជ្រើសរើស',
    rank: 'ចំណាត់ថ្នាក់', retained: 'បានជ្រើស', active: 'កំពុងប្រើ', k: 'ចំនួន K', useGenus: 'ជ្រើសពួក',
    genusMethod: 'វិធីជ្រើសពួក', speciesMethod: 'វិធីចាត់ថ្នាក់ប្រភេទ',
    modes: { family: 'ទាំងអស់ក្នុងអំបូរ (F)', genus: 'ទាំងអស់ក្នុងពួក (G)', union: 'អំបូរ និងពួក (F+G)', global: 'កំពូល K សរុប', all: 'គ្រប់ប្រភេទមានសិទ្ធិ' },
  },
}
type Language = keyof typeof pipelineText
export const scopes: Scope[] = ['family','genus','union','global','all']

export function SelectionInfo({ selection: s, language }: { selection: Pipeline['selection'], language: Language }) {
  const t = pipelineText[language]
  return <p className="selection-info">{[t.modes[s.scope], s.scope === 'global' ? s.limit : null,
    s.family, s.genus, s.retained + '/' + s.eligible + ' ' + t.retained].filter(Boolean).join(' · ')}</p>
}

export function Summaries({ summaries, language, birds, inspection, global = false }: {
  summaries: Summary[], language: Language, birds: ReadonlyMap<string,Bird>, global?: boolean, inspection?: Inspection
}) {
  const t = pipelineText[language]
  return <div className="recognition-summary">
    {summaries.map(row => {
      const { level, method, top, correct, status } = row
      const answer = correct?.id && birds.get(correct.id)
      const winner = level === 'species' && top && birds.get(top.id)
      return <div className="summary-row" key={level + method} data-level={level} data-method={method} data-active={row.active}>
        <strong>{global ? t[level] + ' · ' : ''}{method}{row.active && !global && <small> · {t.active}</small>}</strong>
        <div><small>{t.prediction}</small> {winner ? <BirdNames bird={winner} /> : top?.name ?? '—'}
          {top && <span> · {top.score.toFixed(6)}</span>}</div>
        {correct && status && <div><small>{t.answer}</small> {answer ? <BirdNames bird={answer} /> : correct.name}
          {correct.score !== null && <span> · {correct.score.toFixed(6)}</span>}
          <div>{t.rank} {correct.rank ?? '—'} · <strong>{t[status]}</strong></div></div>}
        {inspection && row.active && top && <PromptInspection key={correct?.name}
          summary={row} inspection={inspection} language={language} />}
      </div>
    })}
  </div>
}
