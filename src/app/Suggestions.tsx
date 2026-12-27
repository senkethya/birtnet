import { Preview } from './Preview'
import { ReliabilityInfo } from './ReliabilityInfo'
import type { Reliability } from '../modules/identification/reliability'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Bird } from '../modules/bird/catalogue'
import type { Match } from '../modules/identification/service'
import { catalogue } from '../infrastructure/catalogue'
import { BirdNames } from '../shared/BirdNames'
import { PhotoGallery } from './PhotoGallery'
import { BirdSummary } from './BirdSummary'
import type { Copy } from './Directory'
import { matchScore } from './format'

interface Props {
  reliability?: Reliability
  matches?: Match[]
  children?: ReactNode
  t: Copy
  onOpen: (link: HTMLAnchorElement) => void
  onReject: () => void
}

const emptyMatches: Match[] = []

export function Suggestions({ reliability, matches = emptyMatches, t, children, onOpen, onReject }: Props) {
  const [limit, setLimit] = useState(2)
  const complete = limit >= Math.min(10, matches.length)
  const [selectedId, setSelectedId] = useState(matches[0]?.id)
  const [previous, setPrevious] = useState(matches)
  if (previous !== matches) {
    setPrevious(matches)
    setSelectedId(matches[0]?.id)
    setLimit(2)
  }
  const [birds, setBirds] = useState<Bird[] | null>()
  const selected = matches.find(match => match.id === selectedId)
  const reference = birds?.find(bird => bird.id === selectedId)

  const descriptionLanguage = !t.en && reference?.overview.km ? 'km' : 'en'
  const description = reference?.overview[descriptionLanguage]

  const information = useRef<HTMLDivElement>(null)
  function compare(id: string) {
    const area = information.current
    if (area) {
      // A shorter account can otherwise clamp scrollY at the new end of the document.
      const visibleHeight = Math.max(0, window.innerHeight - area.getBoundingClientRect().top)
      area.style.minHeight = window.scrollY ? visibleHeight + 'px' : ''
    }
    setSelectedId(id)
  }

  function changeLimit() {
    if (information.current) information.current.style.minHeight = ''
    if (complete && !matches.slice(0, 2).some(row => row.id === selectedId)) setSelectedId(matches[0]?.id)
    setLimit(complete ? 2 : limit === 2 ? 5 : 10)
  }

  useEffect(() => {
    if (!matches.length) return
    // Keep matches usable even if the offline directory is unavailable.
    void catalogue.load().then(setBirds).catch(() => setBirds(null))
  }, [matches])
  return <>
    {children}
    <section className="reference" aria-live="polite">
      <h2>{t.reference}</h2>
      <PhotoGallery bird={reference} t={t} comparison
        placeholder={selected && !birds ? (birds === undefined ? t.loadingBirds : t.directoryError) : t.noPhoto}
        indicator={reliability && matches[0] && <ReliabilityInfo value={reliability} original={matches[0]}
          alternative={selectedId !== matches[0].id} t={t} />} />
    </section>
    {!!matches.length && <div className="comparison-info" ref={information}>
      <section className="results" aria-live="polite">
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
      {selected && <section className="selected-info panel" aria-live="polite">
        <div>
          <BirdNames bird={selected} />
          <span className="badge">{selected.occurrenceStatus === 'POTENTIAL' ? t.potential : t.recorded}</span>
          {['unsupported', 'unresolved'].includes(selected.policy ?? '') && <span className="badge potential">{t.unconfirmed}</span>}
        </div>
        <div>
          <Preview t={t} id={selected.id} compact>
            {description && <section><h2>{t.overview}</h2><p lang={descriptionLanguage}>{description}</p></section>}
          </Preview>
          <a className="selected-detail-link" href={'#directory/' + selected.id} onClick={event => onOpen(event.currentTarget)}>{t.en ? 'View full species account' : 'មើលព័ត៌មានពេញលេញអំពីប្រភេទបក្សី'}</a>
        </div>
      </section>}
    </div>}
  </>
}
