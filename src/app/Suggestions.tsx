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
  matches: Match[]
  editing?: boolean
  children?: ReactNode
  t: Copy
  onOpen: (link: HTMLAnchorElement) => void
  onReject: () => void
}

export function Suggestions({ matches, t, editing, children, onOpen, onReject }: Props) {
  const [expanded, setExpanded] = useState(false)
  const [selectedId, setSelectedId] = useState(matches[0]?.id)
  const [birds, setBirds] = useState<Bird[] | null>()
  const panel = useRef<HTMLElement>(null)
  const selected = matches.find(match => match.id === selectedId)
  const reference = birds?.find(bird => bird.id === selectedId)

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
  const best = matches.findIndex(match =>
    match.occurrenceStatus === 'RECORDED' && match.taxonomyStatus === 'MATCHED')
  return <>
    {selected && <section className="reference" ref={panel} hidden={editing} aria-live="polite">
      <h2>{t.reference}</h2>
      {reference ? <PhotoGallery key={reference.id} bird={reference} t={t} comparison />
        : <div className="gallery panel empty"><PerchedBird />
          <p>{birds === undefined ? t.loadingBirds : t.directoryError}</p>
        </div>}
      <BirdNames bird={selected} />
    </section>}
    <section className="results" hidden={editing} aria-live="polite">
      <h2>{t.results}</h2>
      <p>{t.note}</p>
      <ol className="suggestions" id="suggestions">
        {matches.slice(0, expanded ? 5 : 3).map((match, index) => {
          const score = matchScore(match.score)
          const warning = match.taxonomyStatus === 'PENDING_REVIEW' ? t.unresolved
            : match.occurrenceStatus === 'POTENTIAL' ? t.potential : undefined
          return <li key={match.id} className={index === best && score.endsWith('%') ? 'best' : undefined}>
            <BirdSummary bird={birds?.find(bird => bird.id === match.id)}>
              <button className="compare" aria-pressed={match.id === selectedId}
                aria-label={t.compare + ' ' + match.englishName} onClick={() => compare(match.id)} />
              <BirdNames bird={match} />
              <div className="score">{t.score} <output>
                {score === 'negative' ? t.negativeScore : score === 'unavailable' ? t.noScore : score}
              </output></div>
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
        {matches.length > 3 && <button className="button more-matches" aria-expanded={expanded}
          aria-controls="suggestions" onClick={() => setExpanded(!expanded)}>
          {expanded ? t.fewerMatches : t.moreMatches}
        </button>}
        <button className="button none" onClick={onReject}>{t.none}</button>
      </div>
      {children}
    </section>
  </>
}
