import { useRef, useState } from 'react'
import type { Bird } from '../modules/bird/catalogue'
import { common, directoryLink, groupName, matchesGroup, type Group, type Level, type relatives } from '../modules/bird/taxonomy'
import { BirdNames } from '../shared/BirdNames'
import { BirdSummary } from './BirdSummary'
import type { Copy } from './Directory'

export function counts(group: Group, t: Copy) {
  return group.members.length + ' ' + t.species + ' · ' + group.recorded + ' ' + t.recorded + ' · ' + group.potential + ' ' + t.potential
}

export function TaxonLink({ group, level, t, detailed }: { group: Group, level: Level, t: Copy, detailed?: boolean }) {
  return <a className="taxon-link" href={directoryLink({ [level]: group.id })}>
    {groupName(group, t.en ? 'en' : 'km')}
    {detailed && <small>{counts(group,t)}</small>}
  </a>
}

export function TaxonPicker({ groups, level, value, t, change }: {
  groups: Group[], level: Level, value: string, t: Copy, change: (id: string) => void
}) {
  const [query,setQuery] = useState('')
  const menu = useRef<HTMLDetailsElement>(null)
  const language = t.en ? 'en' : 'km'
  const label = level === 'family' ? t.family : t.genus
  const selected = groups.find(group => group.id === value)
  const options = groups.filter(group => matchesGroup(group,query)).sort((a,b) => a.scientific.localeCompare(b.scientific))
  function close() {
    if (menu.current) {
      menu.current.open = false
      menu.current.querySelector('summary')?.focus()
    }
  }
  function choose(id: string) {
    close()
    change(id)
  }
  function option(group: Group) {
    return groupName(group,language) + ' · ' + group.members.length + ' ' + t.species
  }
  return <details className={'taxon-picker ' + level + '-picker'} ref={menu}
    onToggle={e => {
      if (e.currentTarget.open) e.currentTarget.querySelector('input')?.focus()
      else setQuery('')
    }}
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false }}
    onKeyDown={e => { if (e.key === 'Escape') close() }}>
    <summary className="input" aria-label={label + (selected ? ' · ' + option(selected) : '')}>{selected ? option(selected) : label}</summary>
    <div className="taxon-options">
      <input className="input" type="search" placeholder={t.searchTaxon} aria-label={label + ' · ' + t.searchTaxon}
        value={query} onChange={e => setQuery(e.target.value)} />
      <button aria-pressed={!value} onClick={() => choose('')}>{label}</button>
      {options.map(group => <button key={group.id} aria-pressed={group.id === value}
        onClick={() => choose(group.id)}>{option(group)}</button>)}
      {!options.length && <p role="status">{t.noBirds}</p>}
    </div>
  </details>
}

export function Related({ data, t, search }: { data: ReturnType<typeof relatives>, t: Copy, search: string }) {
  function list(rows: Bird[]) {
    return <ul className="birds">{rows.map(bird => <li key={bird.id}>
      <BirdSummary bird={bird}>
        <a className="species-link" href={'#directory/' + bird.id + search}><BirdNames bird={bird} /></a>
        <span className={bird.occurrence === 'POTENTIAL' ? 'badge potential' : 'badge'}>
          {bird.occurrence === 'POTENTIAL' ? t.potential : t.recorded}
        </span>
      </BirdSummary>
    </li>)}</ul>
  }
  return <aside className="related">
    <h2>{t.related}</h2><p>{t.relatedIntro}</p>
    <h3>{t.sameGenus}</h3>
    {data.sameGenus.length ? list(data.sameGenus) : <p>{t.onlyGenus}</p>}
    {!!data.otherFamilyMembers.length && <><h3>{t.sameFamily}</h3>{list(data.otherFamilyMembers)}</>}
    <a className="taxon-link" href={directoryLink({ family: data.family.id })}>
      {t.allRelated} · {common(data.family,t.en ? 'en' : 'km')} · {data.family.members.length} {t.species}
    </a>
  </aside>
}
