import { useState, type ReactNode } from 'react'
import type { Bird } from '../modules/bird/catalogue'
import { PerchedBird } from './PerchedBird'

export function BirdSummary({ bird, children }: { bird?: Bird, children: ReactNode }) {
  const [failed, setFailed] = useState(false)
  const photo = bird?.thumbnail && !failed
  return <>
    <div className="thumbnail">
      {photo ? <img loading="lazy" decoding="async" alt=""
        src={import.meta.env.BASE_URL + 'directory/' + bird.thumbnail} onError={() => setFailed(true)} />
        : <PerchedBird />}
    </div>
    <div className="names">
      {children}
      {photo && bird.credit && <small>{bird.credit}</small>}
    </div>
  </>
}
