import { calibration, type Reliability } from '../modules/identification/reliability'
import type { Hit } from '../modules/identification/treeResearch'

export const km = { Low: 'ទាប', Moderate: 'មធ្យម', Good: 'ល្អ', High: 'ខ្ពស់' }

export function Confidence({ value, en, fullCatalogue }: { value: Reliability, en: boolean, fullCatalogue?: boolean }) {
  const { classification, estimatedConfidence, calibrationApplicable, winningGap } = value
  return <div className="reliability">
    <strong>{fullCatalogue ? (en ? 'Experimental reference estimate' : 'ការប៉ាន់ស្មានសម្រាប់ជាឯកសារយោង (សាកល្បង)')
      : en ? 'Estimated confidence (experimental)' : 'កម្រិតទំនុកចិត្តប៉ាន់ស្មាន (សាកល្បង)'}</strong>{' '}
    {classification && estimatedConfidence !== null
      ? <span className="badge" data-band={classification}>{estimatedConfidence.toFixed(1)}% · {en ? classification : km[classification]}</span>
      : en ? 'Unavailable' : 'មិនមានទិន្នន័យ'}
    {!calibrationApplicable && <div><strong>{fullCatalogue ? (en ? 'Not yet validated for the full catalogue' : 'មិនទាន់បានផ្ទៀងផ្ទាត់សម្រាប់បញ្ជីបក្សីទាំងមូលទេ')
      : en ? 'Unvalidated for this configuration' : 'មិនទាន់បានផ្ទៀងផ្ទាត់សម្រាប់ការកំណត់នេះ'}</strong>
      {' · '}{en ? 'Gap' : 'គម្លាត'} {winningGap ?? '—'}</div>}
    <div>{en ? 'Based on observed accuracy for similar BioCLIP score gaps in our photos. It does not guarantee a correct identification.'
      : 'ផ្អែកលើភាពត្រឹមត្រូវដែលបានសង្កេតក្នុងរូបថតរបស់យើងដែលមានគម្លាតពិន្ទុ BioCLIP ស្រដៀងគ្នា។ វាមិនធានាថាការកំណត់អត្តសញ្ញាណត្រឹមត្រូវទេ។'}</div>
  </div>
}

export function PredictionReliability({ value, rows, scope, revision, en }: {
  value: Reliability, rows: Hit[], scope: string, revision: string, en: boolean
}) {
  const index = calibration.bands.findIndex(b => b.classification === value.classification)
  const next = calibration.bands[index + 1]
  const count = value.calibrationSampleCount
  return <details className="panel prediction-reliability">
    <summary>BioCLIP Prediction Reliability · {value.estimatedConfidence?.toFixed(1) ?? '—'}{count && '%'}
      {!value.calibrationApplicable && (en ? ' · Unvalidated' : ' · មិនទាន់បានផ្ទៀងផ្ទាត់')}</summary>
    <Confidence value={value} en={en} />
    {[value.top1Cosine, value.top2Cosine].map((score,i) => <div key={i}>
      Top-{i+1} · {rows[i]?.common} <i>{rows[i]?.name}</i> · cosine {score ?? '—'}
    </div>)}
    <div>Top-1 − Top-2 · {value.winningGap ?? '—'}</div>
    {count && index >= 0 && <div>{calibration.bands[index].min.toFixed(3)} ≤ gap {next && '< ' + next.min.toFixed(3)}
      {' · '}{value.calibrationCorrectCount} correct · {value.calibrationIncorrectCount} incorrect · {count} photos
      {' · '}{(100 * calibration.bands[index].correct / count).toFixed(2)}% observed accuracy</div>}
    <div>{scope === 'baseline' ? 'R15.5 recorded' : scope} · {value.calibrationApplicable ? 'Matches evaluation configuration' : 'Unvalidated configuration'}
      {' · '}{value.estimatorVersion} · {value.sourceEvaluation} · BioCLIP 2 {revision}</div>
    <div>Diagnostic gaps only · Top-1 − Top-3 {value.gapToThird ?? '—'} · Top-1 − Top-5 {value.gapToFifth ?? '—'} · Top-1 − Top-10 {value.gapToTenth ?? '—'}</div>
  </details>
}
