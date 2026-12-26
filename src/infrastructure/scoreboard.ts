import type { Crop } from '../modules/identification/crop'
import { hashes, revision } from './release'

export const appearances = ['unknown', 'male', 'female', 'juvenile'] as const
export const expectations = ['unknown', 'positive', 'negative'] as const
export interface Labels {
  experiment: string
  speciesId: string
  species: string
  appearance: typeof appearances[number]
  target: string
  expected: typeof expectations[number]
  notes: string
}
export interface Measurement { prompt: string, cosine: number, tokens: number }
export interface Evaluation extends Labels, Measurement {
  id: string
  photo: string
  crop: Crop | null
  model: string
  timestamp: string
  scientificName?: string
  family?: string
  genus?: string
  revision?: string
}

const key = 'birdnet.research.scoreboard.v1'
const model = 'imageomics/bioclip-2@' + revision + ' INT8 sha256:' + hashes['encoder.onnx']

export function capture(labels: Labels, photo: string, crop: Crop | undefined, scores: Measurement[]): Evaluation[] {
  const timestamp = new Date().toISOString()
  return scores.map(({ prompt, cosine, tokens }) => ({
    ...labels, photo, crop: crop ? { ...crop } : null, model, timestamp,
    id: crypto.randomUUID(), prompt, cosine, tokens,
  }))
}

const original: (keyof Evaluation)[] = ['experiment', 'species', 'photo', 'appearance', 'crop', 'target',
  'prompt', 'cosine', 'tokens', 'expected', 'notes', 'model', 'timestamp', 'speciesId', 'id']

const columns: (keyof Evaluation)[] = [...original, 'scientificName', 'family', 'genus', 'revision']

function validText(value: unknown, max = 2048) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= max
}

function validCrop(c: Crop | null) {
  return c === null || (c && Object.keys(c).length === 4 &&
    [c.x, c.y, c.width, c.height].every(Number.isSafeInteger) &&
    c.x >= 0 && c.y >= 0 && c.width > 0 && c.height > 0)
}

export function parseBoard(raw: string, birds: ReadonlyMap<string, { englishName: string, scientificName?: string, family?: string }>): Evaluation[] {
  const data = JSON.parse(raw)
  if (data.version !== key || !Array.isArray(data.records)) throw Error('Unknown backup')
  const ids = new Set<string>()
  for (const r of data.records as Evaluation[]) {
    const bird = birds.get(r.speciesId)
    const current = Object.hasOwn(r, 'revision')
    const fields = current ? columns : original
    if (Object.keys(r).length !== fields.length || !fields.every(k => Object.hasOwn(r, k)) ||
        (current && (!validText(r.revision) || r.family !== (bird?.family ?? '') ||
          r.scientificName !== (bird?.scientificName ?? '') || r.genus !== (bird?.scientificName?.split(' ')[0] ?? ''))) ||
        typeof r.id !== 'string' || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(r.id) || ids.has(r.id) ||
        (!(current && r.speciesId === '' && r.species === '') && (!validText(r.species) || bird?.englishName !== r.species)) ||
        !validText(r.experiment, 120) || (!(current && r.target === '') && !validText(r.target, 256)) ||
        !validText(r.prompt) || !validText(r.photo) || !validText(r.model) ||
        typeof r.notes !== 'string' || r.notes.length > 4096 || !validCrop(r.crop) ||
        !appearances.includes(r.appearance) || !expectations.includes(r.expected) ||
        !Number.isFinite(r.cosine) || Math.abs(r.cosine) > 1.00001 ||
        !Number.isInteger(r.tokens) || r.tokens < 2 || r.tokens > 77 ||
        new Date(r.timestamp).toISOString() !== r.timestamp) throw Error('Invalid evaluation')
    ids.add(r.id)
  }
  return data.records
}

export function mergeBoard(current: Evaluation[], incoming: Evaluation[]) {
  const rows = new Map(current.map(r => [r.id, r]))
  for (const row of incoming) {
    const previous = rows.get(row.id)
    if (previous && columns.some(k => JSON.stringify(previous[k]) !== JSON.stringify(row[k]))) {
      throw Error('Conflicting evaluation')
    }
    rows.set(row.id, row)
  }
  return [...rows.values()]
}

export function backup(records: Evaluation[]) {
  return JSON.stringify({ version: key, records })
}

export function readBoard() {
  return localStorage.getItem(key) ?? backup([])
}

export function persist(previous: string, next: string) {
  if (readBoard() !== previous) throw Error('Reload changed scoreboard')
  localStorage.setItem(key, next)
}

function cells(row: Evaluation) {
  return columns.map(k => k === 'crop' ? row.crop ? JSON.stringify(row.crop) : 'original' : String(row[k] ?? ''))
}

export function csv(rows: Evaluation[]) {
  return [columns, ...rows.map(cells)].map((line, i) => line.map((value, j) => {
    const protect = i && columns[j] !== 'cosine' && /^\s*[=+@-]/.test(value)
    return '"' + (protect ? "'" : '') + value.replaceAll('"', '""') + '"'
  }).join(',')).join('\r\n')
}

export function markdown(rows: Evaluation[]) {
  return [columns, columns.map(() => '---'), ...rows.map(cells)].map(line =>
    '| ' + line.map(s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
      .replaceAll('\\', '\\\\').replaceAll('|', '\\|').replace(/\r\n?|\n/g, '<br>')).join(' | ') + ' |'
  ).join('\n')
}

export function downloadBoard(rows: Evaluation[], format: 'csv' | 'json') {
  const link = document.createElement('a')
  const blob = format === 'csv' ? new Blob(['\ufeff', csv(rows)], { type: 'text/csv;charset=utf-8' })
    : new Blob([backup(rows)], { type: 'application/json' })
  link.href = URL.createObjectURL(blob)
  link.download = 'birdnet-scoreboard.' + format
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
