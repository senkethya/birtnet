import { candidates, orderRows, type Row } from './recognition'

export type Scope = 'family' | 'genus' | 'union' | 'global' | 'all'
export type Selection = {
  scope: Scope, limit: number, manualFamily: string, manualGenus: string,
  familyMethod: string, genusMethod: string, speciesMethod: string
}
type Tables = { families: Row[], genera: Row[] }
type Target = { id: string, englishName: string, family: string, genus: string }

function ranked(rows: Row[], method: string) {
  return orderRows(rows.filter(row => row.values[method]), method)
}

// Selection deliberately has no access to the photo label or presentation order.
export function retrieve(tax: Tables, rows: Row[], selection: Selection, datasets: string[]) {
  const { scope, limit, familyMethod, genusMethod, speciesMethod, manualFamily, manualGenus } = selection
  const family = manualFamily || ranked(tax.families, familyMethod)[0]?.name || ''
  const genus = manualGenus || ranked(tax.genera, genusMethod)[0]?.name || ''
  const visible = candidates(rows, scope === 'global' ? speciesMethod : scope, family, limit, genus)
  const coverage = Object.fromEntries(datasets.map(key => [key, visible.filter(r => r.values[key]).length]))
  return { visible, selection: {
    ...selection, family: ['family','union'].includes(scope) ? family : null,
    genus: ['genus','union'].includes(scope) ? genus : null,
    retained: visible.length, eligible: rows.length, coverage,
  } }
}

export type Level = 'family' | 'genus' | 'species'
export type Status = 'correct' | 'incorrect' | 'excluded' | 'unavailable'
export type Summary = {
  level: Level, method: string, active: boolean,
  top: { id: string, name: string, score: number } | null,
  correct: { id?: string, name: string, score: number | null, rank: number | null } | null,
  status: Status | null
}

export function summarize(tax: Tables, rows: Row[], retrieval: ReturnType<typeof retrieve>,
  methods: Record<Level, string[]>, expected?: Target | null): Summary[] {
  const { visible, selection } = retrieval
  const target = expected && rows.find(r => r.id === expected.id)
  function section(level: Level, source: Row[], active: string): Summary[] {
    return methods[level].map(method => {
      const order = ranked(source, method)
      const first = order[0]
      const top = first ? { id: first.id, name: first.name, score: first.values[method].score } : null
      const base = { level, method, top, active: method === active }
      if (!expected) return { ...base, correct: null, status: null }
      const species = level === 'species'
      const name = species ? expected.englishName : expected[level]
      const index = order.findIndex(row => species ? row.id === expected.id : row.name === name)
      const rank = index < 0 ? null : index + 1
      const score = (species ? target : order[index])?.values[method]?.score ?? null
      const excluded = species && !visible.some(row => row.id === expected.id) &&
        !(selection.scope === 'global' && target && score === null && !target.values[selection.speciesMethod])
      const status = excluded ? 'excluded' : rank === null ? 'unavailable' : rank === 1 ? 'correct' : 'incorrect'
      return { ...base, correct: { id: species ? expected.id : undefined, name, score, rank }, status }
    })
  }
  return [...section('family',tax.families,selection.familyMethod),
    ...section('genus',tax.genera,selection.genusMethod),
    ...section('species',visible,selection.speciesMethod)]
}

export type Pipeline = { selection: ReturnType<typeof retrieve>['selection'], summaries: Summary[] }
