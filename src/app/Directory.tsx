import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { findBirds, initialFilters, type Bird, type BirdRepository } from '../modules/bird/catalogue'
import type { labels } from './labels'
import { BirdNames } from '../shared/BirdNames'
import { PerchedBird } from './PerchedBird'
import { SpeciesDetail } from './SpeciesDetail'
import './directory.css'

export type Copy = typeof labels[keyof typeof labels]
interface Screen { t: Copy, language: 'en' | 'km', detailId?: string }

function BirdRow({ bird, t, remember }: { bird: Bird, t: Copy, remember: () => void }) {
  const [failed, setFailed] = useState(false)
  const photo = bird.thumbnail && !failed
  return (
    <li>
      <div className="thumbnail">
        {photo ? <img loading="lazy" decoding="async" alt=""
          src={import.meta.env.BASE_URL + 'directory/' + bird.thumbnail} onError={() => setFailed(true)} />
          : <PerchedBird />}
      </div>
      <div className="names">
        <a className="species-link" href={'#directory/' + bird.id} onClick={remember}>
          <BirdNames bird={bird} />
        </a>
        {photo && bird.credit && <small>{bird.credit}</small>}
      </div>
      <span className="family" lang="la">{bird.family}</span>
      <div className="statuses">
        {bird.occurrence === 'RECORDED'
          ? <span className="badge">{t.recorded}</span>
          : <span className="badge potential">{t.potential}</span>}
        {bird.iucn && <span className="badge">IUCN {bird.iucn}</span>}
      </div>
    </li>
  )
}

const pageSize = 40

function BirdList({ birds, t, detailId, language }: Screen & { birds: Bird[] }) {
  const savedScroll = useRef(0)
  function remember() {
    savedScroll.current = window.scrollY
  }
  useLayoutEffect(() => {
    if (detailId === undefined) window.scrollTo(0, savedScroll.current)
  }, [detailId])
  const [filters, setFilters] = useState(initialFilters)
  const [limit, setLimit] = useState(pageSize)
  if (detailId !== undefined) {
    const bird = birds.find(row => row.id === detailId)
    return <SpeciesDetail key={detailId} bird={bird} language={language} t={t} />
  }
  const families = [...new Set(birds.map(bird => bird.family))].sort()
  const matches = findBirds(birds, filters)

  function change(key: keyof typeof filters, value: string) {
    setFilters({ ...filters, [key]: value })
    setLimit(pageSize)
  }

  function reset() {
    setFilters(initialFilters)
    setLimit(pageSize)
  }

  return (
    <>
      <h1>{t.directoryTitle}</h1>
      <div className="search">
        <svg viewBox="0 0 24 24" aria-hidden="true" className="icon">
          <circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>
        </svg>
        <input className="input" type="search" aria-label={t.search} placeholder={t.search}
          value={filters.query} onChange={e => change('query', e.target.value)} />
      </div>
      <div className="filters">
        <select className="input" aria-label={t.family} value={filters.family}
          onChange={e => change('family', e.target.value)}>
          <option value="">{t.family}</option>
          {families.map(name => <option key={name} lang="la">{name}</option>)}
        </select>
        <select className="input" aria-label={t.occurrence} value={filters.occurrence}
          onChange={e => change('occurrence', e.target.value)}>
          <option value="">{t.occurrence}</option>
          <option value="RECORDED">{t.recorded}</option>
          <option value="POTENTIAL">{t.potential}</option>
        </select>
        <select className="input" aria-label={t.photos} value={filters.photos}
          onChange={e => change('photos', e.target.value)}>
          <option value="">{t.photos}</option>
          <option value="with">{t.withPhoto}</option>
          <option value="without">{t.withoutPhoto}</option>
        </select>
        <select className="input" aria-label={t.sort} value={filters.sort}
          onChange={e => change('sort', e.target.value)}>
          <option value="taxonomy">{t.taxonomic}</option>
          <option value="alphabetical">{t.alphabetical}</option>
        </select>
      </div>
      <div className="summary">
        <strong role="status">{matches.length} {t.species}</strong>
        <button className="button" onClick={reset}>{t.resetFilters}</button>
      </div>
      {matches.length ? <ul className="birds">
        {matches.slice(0, limit).map(bird => <BirdRow key={bird.id} bird={bird} t={t} remember={remember} />)}
      </ul> : <div className="panel empty"><PerchedBird /><p>{t.noBirds}</p></div>}
      {limit < matches.length && <button className="button more"
        onClick={() => setLimit(limit + pageSize)}>{t.more}</button>}
    </>
  )
}

export function Directory({ repository, t, language, detailId }: Screen & { repository: BirdRepository }) {
  const [birds, setBirds] = useState<Bird[]>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    repository.load().then(rows => {
      if (active) setBirds(rows)
    }).catch(() => {
      if (active) setFailed(true)
    })
    return () => { active = false }
  }, [repository, attempt])

  function retry() {
    setFailed(false)
    setAttempt(attempt + 1)
  }

  return (
    <section className="directory">
      {failed ? <div role="alert">{t.directoryError} <button className="button" onClick={retry}>{t.retry}</button></div>
        : birds ? <BirdList birds={birds} t={t} language={language} detailId={detailId} /> : <p role="status">{t.loadingBirds}</p>}
    </section>
  )
}
