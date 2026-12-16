import { useEffect, useState } from 'react'
import type { Bird } from '../modules/bird/catalogue'
import type { Match } from '../modules/identification/service'
import { catalogue } from '../infrastructure/catalogue'
import { BirdNames } from '../shared/BirdNames'
import { BirdSummary } from './BirdSummary'
import type { Copy } from './Directory'
import { matchScore } from './format'

interface Props {
  matches: Match[]
  t: Copy
  onOpen: (link: HTMLAnchorElement) => void
  onReject: () => void
}

export function Suggestions({ matches, t, onOpen, onReject }: Props) {
  const [expanded, setExpanded] = useState(false)
  const [birds, setBirds] = useState<Bird[]>([])
  useEffect(() => {
    // Keep matches usable even if the offline directory is unavailable.
    void catalogue.load().then(setBirds).catch(() => {})
  }, [])
  const best = matches.findIndex(match =>
    match.occurrenceStatus === 'RECORDED' && match.taxonomyStatus === 'MATCHED')
  return <>
    <p>{t.note}</p>
    <ol className="suggestions" id="suggestions">
      {matches.slice(0, expanded ? 5 : 3).map((match, index) => {
        const score = matchScore(match.score)
        const warning = match.taxonomyStatus === 'PENDING_REVIEW' ? t.unresolved
          : match.occurrenceStatus === 'POTENTIAL' ? t.potential : undefined
        return <li key={match.id} className={index === best && score.endsWith('%') ? 'best' : undefined}>
          <BirdSummary bird={birds.find(bird => bird.id === match.id)}>
            <a className="species-link" href={'#directory/' + match.id} onClick={event => onOpen(event.currentTarget)}>
              <BirdNames bird={match} />
            </a>
            <div className="score">{t.score} <output>
              {score === 'negative' ? t.negativeScore : score === 'unavailable' ? t.noScore : score}
            </output></div>
            {warning && <span className="badge potential">{warning} · {t.expert}</span>}
          </BirdSummary>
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
  </>
}
