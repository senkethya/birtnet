import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import type { Entry } from '../infrastructure/traitDrafts'
import { findBirds, initialFilters, type Bird } from '../modules/bird/catalogue'
import { BirdNames } from '../shared/BirdNames'

const labels = {
  en: {
    filter: 'Review status', all: 'All', with: 'With characteristics', draft: 'Draft', approved: 'Reviewed',
    missing: 'Not available', matches: 'Matching species', search: 'Search English, Khmer or scientific names',
  },
  km: {
    filter: 'ស្ថានភាពពិនិត្យ', all: 'ទាំងអស់', with: 'មានលក្ខណៈ', draft: 'ព្រាង', approved: 'បានពិនិត្យ',
    missing: 'មិនទាន់មាន', matches: 'ប្រភេទដែលត្រូវគ្នា', search: 'ស្វែងរកតាមឈ្មោះអង់គ្លេស ខ្មែរ ឬវិទ្យាសាស្ត្រ',
  },
}
const filters = ['all', 'with', 'draft', 'approved'] as const
type Filter = typeof filters[number]

interface Props {
  birds: Bird[]
  entries: Entry[]
  selected: Bird
  language: keyof typeof labels
  label: string
  disabled: boolean
  select: (id: string) => void
}

export function TraitSpeciesPicker({ birds, entries, selected, language, label, disabled, select }: Props) {
  const t = labels[language]
  const id = useId()
  const toggle = useRef<HTMLButtonElement>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState(0)
  const statuses = useMemo(() => new Map(entries.map(e => [e.id, e.status])), [entries])
  const { matches, counts } = useMemo(() => {
    const found = findBirds(birds, { ...initialFilters, query })
    const counts = { all: found.length, with: 0, draft: 0, approved: 0 }
    const matches = found.filter(bird => {
      const status = statuses.get(bird.id)
      if (status) {
        counts.with++
        counts[status]++
      }
      return filter === 'all' || (filter === 'with' ? !!status : status === filter)
    })
    return { matches, counts }
  }, [birds, filter, query, statuses])

  const current = matches[cursor] ?? matches[0]
  const activeId = current && id + current.id
  useEffect(() => {
    if (open && activeId) document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' })
  }, [activeId, open, matches])

  function close() {
    setOpen(false)
    setQuery('')
    setCursor(0)
  }
  function choose(bird: Bird) {
    close()
    select(bird.id)
  }
  function keyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Escape') {
      close()
      toggle.current?.focus()
    } else if (event.key === 'Enter' && current) choose(current)
    else if (event.key === 'ArrowDown') setCursor(Math.max(0, Math.min(cursor + 1, matches.length - 1)))
    else if (event.key === 'ArrowUp') setCursor(Math.max(0, cursor - 1))
    else return
    event.preventDefault()
  }
  function badge(bird: Bird) {
    const status = statuses.get(bird.id) ?? 'missing'
    return <span className="badge" data-status={status}>{t[status]}</span>
  }

  return <div className="trait-picker" onBlur={e => {
    if (!e.currentTarget.contains(e.relatedTarget)) close()
  }}>
    <label>{t.filter}
      <select className="input" disabled={disabled} value={filter} onChange={e => {
        setFilter(e.target.value as Filter)
        setCursor(0)
      }}>
        {filters.map(f => <option value={f} key={f}>{t[f]} ({counts[f]})</option>)}
      </select>
    </label>
    <span id={id + '-label'}>{label}</span>
    <button type="button" ref={toggle} className="input trait-choice" disabled={disabled}
      aria-labelledby={id + '-label ' + id + '-current'} id={id + '-current'}
      aria-expanded={open} aria-controls={open ? id + '-panel' : undefined}
      onClick={() => {
        if (open) close()
        else {
          setCursor(Math.max(0, matches.findIndex(b => b.id === selected.id)))
          setOpen(true)
        }
      }}>
      <BirdNames bird={selected} />{badge(selected)}<span aria-hidden="true">▾</span>
    </button>
    <p role="status">{t.matches} · {matches.length}</p>
    {open && <div id={id + '-panel'}>
      <input className="input" autoFocus role="combobox" aria-label={t.search} placeholder={t.search}
        aria-expanded="true" aria-autocomplete="list" aria-controls={id} aria-activedescendant={activeId}
        value={query} onKeyDown={keyDown} onChange={e => { setQuery(e.target.value); setCursor(0) }} />
      <div className="trait-options" id={id} role="listbox" aria-label={label}>
        {matches.map(bird => <div key={bird.id} role="option" id={id + bird.id} aria-selected={current === bird}
          onMouseDown={e => e.preventDefault()} onClick={() => choose(bird)}>
          <BirdNames bird={bird} />{badge(bird)}
        </div>)}
      </div>
    </div>}
  </div>
}
