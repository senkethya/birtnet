import { counts, TaxonLink, TaxonPicker } from './Taxonomy'
import { directoryLink, matchesGroup, readFilters, taxonomy, type Taxonomy } from '../modules/bird/taxonomy'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { findBirds, initialFilters, type Bird, type BirdRepository } from '../modules/bird/catalogue'
import type { labels } from './labels'
import { BirdNames } from '../shared/BirdNames'
import { PerchedBird } from './PerchedBird'
import { BirdSummary } from './BirdSummary'
import { SpeciesDetail } from './SpeciesDetail'
import './directory.css'

export type Copy = typeof labels[keyof typeof labels]
interface Screen { search: string, onFilter: (hash: string, replace: boolean) => void, t: Copy, language: 'en' | 'km', detailId?: string, fromResults?: boolean }

function BirdRow({ bird, t, remember, index, search }: { index: Taxonomy, search: string, bird: Bird, t: Copy, remember: () => void }) {
  return (
    <li>
      <BirdSummary bird={bird}>
        <a className="species-link" href={'#directory/' + bird.id + search} onClick={remember}>
          <BirdNames bird={bird} />
        </a>
      </BirdSummary>
      <div className="taxon-links">
        <TaxonLink level="family" group={index.family.get(bird.familyId!)!} t={t} />
        <TaxonLink level="genus" group={index.genus.get(bird.genusId!)!} t={t} />
      </div>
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

function BirdList({ search, onFilter, birds, t, detailId, language, fromResults }: Screen & { birds: Bird[] }) {
  const index = useMemo(() => taxonomy(birds), [birds])
  const filters = readFilters(search,index)
  const [limits,setLimits] = useState<Record<string,number>>({})
  const limit = limits[search] ?? pageSize
  const saved = useRef(new Map<string,number>())
  function remember() {
    saved.current.set(search, window.scrollY)
  }
  useLayoutEffect(() => {
    if (!detailId) window.scrollTo(0, saved.current.get(search) ?? 0)
  }, [detailId, search])
  if (detailId !== undefined) {
    const bird = birds.find(row => row.id === detailId)
    return <SpeciesDetail key={detailId} search={search} index={index} bird={bird} language={language} t={t} fromResults={fromResults} />
  }
  const families = [...index.family.values()]
  const genera = [...index.genus.values()].filter(g => !filters.family || filters.family === g.familyId)
  const matching = filters.query.trim() ? new Set([...families,...genera].filter(g => matchesGroup(g,filters.query)).map(g => g.id)) : undefined
  const matches = findBirds(birds, filters, matching)
  const active = index.genus.get(filters.genus) ?? index.family.get(filters.family)

  function change(key: keyof typeof filters, value: string) {
    const next = { ...filters, [key]: value }
    if (key === 'family' && value && index.genus.get(filters.genus)?.familyId !== value) next.genus = ''
    onFilter(directoryLink(next), key === 'query' && !!filters.query)
  }

  function reset() {
    onFilter(directoryLink(initialFilters), false)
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
        <TaxonPicker level="family" groups={families} value={filters.family} t={t} change={id => change('family',id)} />
        <TaxonPicker level="genus" groups={genera} value={filters.genus} t={t} change={id => change('genus',id)} />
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
      {active && <p>{counts(active,t)}</p>}
      <div className="summary">
        <strong role="status">{matches.length} {t.species}</strong>
        <button className="button" onClick={reset}>{t.resetFilters}</button>
      </div>
      {matches.length ? <ul className="birds">
        {matches.slice(0, limit).map(bird => <BirdRow index={index} search={search} key={bird.id} bird={bird} t={t} remember={remember} />)}
      </ul> : <div className="panel empty"><PerchedBird /><p>{t.noBirds}</p></div>}
      {limit < matches.length && <button className="button more"
        onClick={() => setLimits({ ...limits, [search]: limit + pageSize })}>{t.more}</button>}
    </>
  )
}

export function Directory({ search, onFilter, repository, t, language, detailId, fromResults }: Screen & { repository: BirdRepository }) {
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
        : birds ? <BirdList search={search} onFilter={onFilter} birds={birds} t={t} language={language} detailId={detailId} fromResults={fromResults} /> : <p role="status">{t.loadingBirds}</p>}
    </section>
  )
}
