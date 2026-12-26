import type { Bird } from '../bird/catalogue'
import type { Scores } from './research'
import type { Candidate } from './retrieval'

export const sizes = [5, 10, 15, 20, 'all'] as const
export type Size = typeof sizes[number]
export const columns = ['rank', 'name', 'family', 'characteristic', 'taxonomy', 'local', 'global'] as const
export type Sort = { column: typeof columns[number], descending: boolean }
export const initialSort: Sort = { column: 'characteristic', descending: true }

type Names = Pick<Bird, 'englishName' | 'scientificName' | 'khmerName'>

export function selectCandidates(ranked: readonly Candidate[], scores: Pick<Scores[number], 'id' | 'original' | 'taxonomy'>[],
  birds: ReadonlyMap<string, Names>, size: Size) {
  // Freeze membership in characteristic order before looking up any BioCLIP score.
  const selected = ranked.slice(0, size === 'all' ? ranked.length : size)
  const ids = new Set(selected.map(item => item.id))
  const original = scores.filter(item => ids.has(item.id)).sort((a,b) => a.original - b.original)
  const lookup = new Map(original.map((item, i) => [item.id, { taxonomy: item.taxonomy, local: i + 1, global: item.original }]))
  return selected.map(({ id, family, score }, i) => {
    const bird = birds.get(id)
    const ranks = lookup.get(id)
    if (!bird) throw Error('Missing retrieval identity')
    return { id, rank: i + 1, name: bird.englishName, family, characteristic: score,
      taxonomy: ranks?.taxonomy, local: ranks?.local, global: ranks?.global,
      scientificName: bird.scientificName, khmerName: bird.khmerName }
  })
}

type Row = ReturnType<typeof selectCandidates>[number]

export function orderCandidates(selected: readonly Row[], { column, descending }: Sort) {
  return [...selected].sort((a,b) => {
    const left = a[column], right = b[column]
    if (left === undefined || right === undefined) return Number(left === undefined) - Number(right === undefined) || a.rank - b.rank
    const diff = typeof left === 'string' ? left.localeCompare(String(right), 'en') : left - Number(right)
    return (descending ? -diff : diff) || a.rank - b.rank
  })
}

export const headings = {
  rank: 'Characteristic rank', name: 'Species', family: 'Family', characteristic: 'Characteristic similarity',
  taxonomy: 'BioCLIP similarity', local: 'BioCLIP rank in selection', global: 'BioCLIP global rank',
}

export function candidateMarkdown(rows: readonly Row[], version: string, size: Size, sort: Sort) {
  const [dataset, ...representation] = version.split(' ')
  const lines = ['## Characteristic candidates', '', '- Dataset · ' + dataset,
    '- Representation · ' + representation.join(' '),
    '- Retrieval · ' + (size === 'all' ? 'All' : 'Top ' + size) + ' (' + rows.length + ' species)',
    '- Order · ' + headings[sort.column] + (sort.descending ? ' descending' : ' ascending'), '',
    '| ' + columns.map(key => headings[key]).join(' | ') + ' |', '|---:|---|---|---:|---:|---:|---:|']
  for (const row of rows) {
    const names = [row.name, row.khmerName, '*' + row.scientificName + '*'].filter(Boolean).join(' · ')
    const cells = columns.map(key => String(key === 'name' ? names : row[key] ?? '—').replaceAll('|', '\\|').replace(/[\r\n]+/g, ' '))
    lines.push('| ' + cells.join(' | ') + ' |')
  }
  return lines.join('\n')
}
