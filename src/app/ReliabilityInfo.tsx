import { useRef } from 'react'
import type { Match } from '../modules/identification/service'
import type { Reliability } from '../modules/identification/reliability'
import { BirdNames } from '../shared/BirdNames'
import { Confidence, km } from './Confidence'
import type { Copy } from './Directory'

interface Props {
  original: Match
  alternative: boolean
  value: Reliability
  t: Copy
}

export function ReliabilityInfo({ original, alternative, value, t }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { classification, estimatedConfidence, calibrationCorrectCount, calibrationSampleCount } = value
  const title = t.en ? 'Prediction reliability' : 'ភាពជឿជាក់នៃការព្យាករណ៍'
  const label = t.en ? 'Original prediction' : 'ការព្យាករណ៍ដើម'
  return <>
    <div className="estimate">
      <strong>{classification && estimatedConfidence !== null
        ? estimatedConfidence.toFixed(1) + '% · ' + (t.en ? classification : km[classification])
        : t.en ? 'Unavailable' : 'មិនមានទិន្នន័យ'}</strong>
      <small>{t.en ? 'Experimental estimate' : 'ការប៉ាន់ស្មានសាកល្បង'}</small>
    </div>
    {alternative && <span className="estimate-target">
      <span>{label} · </span><b lang="en">#1 · {original.englishName}</b></span>}
    <button className="estimate-info" aria-label={title + ' · ' + original.englishName}
      aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
      <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="10"/><path d="M12 11v6M12 7v1"/>
      </svg>
    </button>
    <dialog className="estimate-details" ref={dialog} aria-label={title}>
      <h2>{title}</h2>
      <p>{label}</p>
      <BirdNames bird={original}/>
      <dl>
        <dt>Top-1 · cosine</dt><dd>{value.top1Cosine ?? '—'}</dd>
        <dt>Top-2 · cosine</dt><dd>{value.top2Cosine ?? '—'}</dd>
        <dt>Top-1 − Top-2</dt><dd>{value.winningGap ?? '—'}</dd>
        <dt>{t.en ? 'Observed accuracy' : 'ភាពត្រឹមត្រូវដែលបានសង្កេត'} · {value.sourceEvaluation}</dt>
        <dd>{calibrationSampleCount && calibrationCorrectCount != null
          ? calibrationCorrectCount + ' / ' + calibrationSampleCount + (t.en ? ' photos' : ' រូប') +
            ' (' + (100 * calibrationCorrectCount / calibrationSampleCount).toFixed(2) + '%)'
          : '—'}</dd>
      </dl>
      <Confidence value={value} en={t.en} fullCatalogue />
      <button className="button" onClick={() => dialog.current?.close()}>{t.close}</button>
    </dialog>
  </>
}
