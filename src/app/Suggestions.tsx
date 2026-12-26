import { Confidence } from './Confidence'
import type { Reliability } from '../modules/identification/reliability'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Bird } from '../modules/bird/catalogue'
import type { Match } from '../modules/identification/service'
import { catalogue } from '../infrastructure/catalogue'
import { BirdNames } from '../shared/BirdNames'
import { PhotoGallery } from './PhotoGallery'
import { PerchedBird } from './PerchedBird'
import { BirdSummary } from './BirdSummary'
import type { Copy } from './Directory'
import { matchScore } from './format'

interface Props {
  reliability?: Reliability
  matches: Match[]
  editing?: boolean
  children?: ReactNode
  t: Copy
  onOpen: (link: HTMLAnchorElement) => void
  onReject: () => void
}

export function Suggestions({ reliability, matches, t, editing, children, onOpen, onReject }: Props) {
  const [limit, setLimit] = useState(2)
  const complete = limit >= Math.min(10, matches.length)
  const [selectedId, setSelectedId] = useState(matches[0]?.id)
  const [birds, setBirds] = useState<Bird[] | null>()
  const panel = useRef<HTMLElement>(null)
  const selected = matches.find(match => match.id === selectedId)
  const reference = birds?.find(bird => bird.id === selectedId)

  function changeLimit() {
    if (complete && !matches.slice(0, 2).some(row => row.id === selectedId)) setSelectedId(matches[0]?.id)
    setLimit(complete ? 2 : limit === 2 ? 5 : 10)
  }

  function compare(id: string) {
    setSelectedId(id)
    if (panel.current && panel.current.getBoundingClientRect().top < 0) {
      panel.current.scrollIntoView({ block: 'start' })
    }
  }

  useEffect(() => {
    // Keep matches usable even if the offline directory is unavailable.
    void catalogue.load().then(setBirds).catch(() => setBirds(null))
  }, [])
  return <>
    {selected && <section className="selected-info panel" ref={panel} hidden={editing} aria-live="polite">
      <div>
        <BirdNames bird={selected} />
        <span className="badge">{selected.occurrenceStatus === 'POTENTIAL' ? t.potential : t.recorded}</span>
        {['unsupported', 'unresolved'].includes(selected.policy ?? '') && <span className="badge potential">{t.unconfirmed}</span>}
      </div>
      <div>
        <h2>{t.keyFeatures}</h2>
        <p>{reference?.overview[t.en ? 'en' : 'km'] || reference?.overview.en || t.noTips}</p>
        <a className="selected-detail-link" href={'#directory/' + selected.id} onClick={event => onOpen(event.currentTarget)}>{t.details}</a>
      </div>
    </section>}
    {children}
    {selected && <section className="reference" hidden={editing} aria-live="polite">
      <h2>{t.reference}</h2>
      {reference ? <PhotoGallery key={reference.id} bird={reference} t={t} comparison />
        : <div className="gallery panel empty"><PerchedBird />
          <p>{birds === undefined ? t.loadingBirds : t.directoryError}</p>
        </div>}
    </section>}
    <section className="results" hidden={editing} aria-live="polite">
      <h2>{t.results}</h2>
      <p>{t.note}</p>
      <ol className="suggestions" id="suggestions">
        {matches.slice(0, limit).map((match, index) => {
          const score = matchScore(match.score)
          const warning = match.policy === 'unsupported' || match.policy === 'unresolved' ? t.unconfirmed
            : match.taxonomyStatus === 'PENDING_REVIEW' ? t.unresolved
            : match.occurrenceStatus === 'POTENTIAL' ? t.potential : undefined
          return <li key={match.id} className={index === 0 && !warning && score.endsWith('%') ? 'best' : undefined}>
            <BirdSummary bird={birds?.find(bird => bird.id === match.id)}>
              <button className="compare" aria-pressed={match.id === selectedId}
                aria-label={t.compare + ' ' + match.englishName} onClick={() => compare(match.id)} />
              <BirdNames bird={match} />
              <div className="score">{t.score} <output>
                {score === 'negative' ? t.negativeScore : score === 'unavailable' ? t.noScore : score}
              </output></div>
              {index === 0 && reliability && <Confidence fullCatalogue value={reliability} en={t.en} />}
              {match.source === 'generated_canonical' && <span className="badge">{t.experimental}</span>}
              {warning && <span className="badge potential">{warning} · {t.expert}</span>}
            </BirdSummary>
            <a className="details-link" href={'#directory/' + match.id}
              aria-label={t.details + ' · ' + match.englishName} onClick={event => onOpen(event.currentTarget)}>
              {t.details}
            </a>
          </li>
        })}
      </ol>
      <div className="result-actions">
        {matches.length > 2 && <button className="button more-matches" aria-expanded={limit > 2}
          aria-controls="suggestions" onClick={changeLimit}>
          {complete ? t.fewerMatches : t.moreMatches}
        </button>}
        <button className="button none" onClick={onReject}>{t.none}</button>
      </div>
    </section>
  </>
}
