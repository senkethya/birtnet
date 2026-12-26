import { similarity } from '../modules/identification/attributes'
import type { Run } from '../modules/identification/cascade'
import type { Prediction, Scores } from '../modules/identification/research'
import { groups, type Morphology, type Probe } from './morphology'
import type { ResearchData } from './research'
import { sha256 } from './release'

type Prompt = { text: string, tokens: number }
type Source = { descriptions: Record<string, string[]>, prompts: Record<string, Prompt[]> }
export type Archive = Record<string, Record<string, Source>>
export async function loadSources(): Promise<Archive> {
  const response = await fetch('/_research/comparison.json', { cache: 'no-store', mode: 'same-origin', redirect: 'error' })
  if (!response.ok) throw Error('Missing prompt archive')
  const bytes = await response.arrayBuffer()
  if (await sha256(bytes) !== 'c57fc1aa72532fc631f77529c868043b69f56936faa24d44a6b435d776bfc581') {
    throw Error('Unexpected prompt archive')
  }
  return JSON.parse(new TextDecoder().decode(bytes))
}

export interface Context {
  image: Float32Array
  data: ResearchData
  rows: Prediction[]
  scores: Scores
  run?: Run
  pack?: Morphology
  probe?: Probe
  archive?: Archive
  method: string
  retrieval: number
  references: string
  diagnosticReferences: boolean
}

export function inspectEvidence(ctx: Context, id: string) {
  const { image, data, pack, probe, archive, run } = ctx
  const bird = data.byId.get(id)!
  const row = ctx.rows.find(r => r.id === id)
  const profile = data.profiles.get(id)
  const source = archive?.[data.characteristics.review]?.[id]
  const anatomy = pack?.rows[id]
  const vocabulary = pack?.birdTypes?.[id]
  const template = probe?.mode && probe.mode !== 'anatomy' ? probe.template : 'bareGroup'
  const general = vocabulary?.general[template]
  const specific = vocabulary?.specific[template]
  const term = probe?.mode !== 'anatomy' && probe?.level === 'specific' && specific ? specific : general
  const prompt = (text: string) => ({ text, tokens: pack!.tokens[text], score: similarity(image, pack!.vectors[text]) })
  const regions = groups.map(region => {
    const text = anatomy?.prompts.D[anatomy.regions.indexOf(region)]
    return { region, evidence: text ? prompt(text) : null }
  })
  const atoms = anatomy?.atoms.map(a => ({ ...a, ...prompt(a.prompt) })) ?? []
  const active = profile?.encodedPrompt ? [{ ...profile.encodedPrompt, score: row?.characteristic ?? null }] : pack ? profile?.descriptions.general.map(prompt) :
    source && Object.entries(source.prompts).flatMap(([appearance, lines]) => lines.map(p => ({ ...p, appearance })))
  const reference = ctx.diagnosticReferences
    ? ctx.scores.find(r => r.id === id)?.fiveAnalysis?.maximum : row?.imageScore
  const hybrid = row?.shortlist && row.hybrid && (row.policy !== 'P01' || row.covered)
    ? row.combined : run?.scoring === 'cumulative' ? run.traces[id]?.third?.score : null
  return {
    id, englishName: bird.englishName, khmerName: bird.khmerName, scientificName: bird.scientificName,
    status: !row ? 'excluded' : row.shortlist ? 'retrieved' : 'diagnostic',
    originalRank: row?.original ?? null, finalRank: run ? run.traces[id]?.finalRank : row?.enhanced,
    taxonomy: row?.taxonomy ?? null, characteristic: row?.characteristic ?? null,
    birdType: term ? prompt(term) : null, general: general ? prompt(general) : null,
    specific: specific ? prompt(specific) : null, vocabulary, reference: reference ?? null, hybrid: hybrid ?? null,
    regions, atoms, active: active ?? [], descriptions: source?.descriptions ?? (!pack ? profile?.descriptions : undefined),
  } as const
}

type Side = ReturnType<typeof inspectEvidence>
export function differences(left: Side, right: Side) {
  const rows: { name: string, a: number | null, b: number | null, delta: number | null }[] = []
  function add(name: string, a: number | null = null, b: number | null = null) {
    rows.push({ name, a, b, delta: a === null || b === null ? null : a - b })
  }
  add('BioCLIP', left.taxonomy, right.taxonomy)
  add('Characteristic', left.characteristic, right.characteristic)
  add('Bird type', left.birdType?.score, right.birdType?.score)
  add('General type', left.general?.score, right.general?.score)
  add('Narrower type', left.specific?.score, right.specific?.score)
  add('Few-shot', left.reference, right.reference)
  add('Final hybrid', left.hybrid, right.hybrid)
  for (const [i, item] of left.regions.entries()) add(item.region, item.evidence?.score, right.regions[i].evidence?.score)
  // Match only unambiguous anatomy slots. Multiple traits of a part are still shown individually.
  const key = (a: Side['atoms'][number]) => a.appearance + ' · ' + a.part
  for (const name of new Set([...left.atoms, ...right.atoms].map(key))) {
    const a = left.atoms.filter(x => key(x) === name)
    const b = right.atoms.filter(x => key(x) === name)
    if (a.length === 1 && b.length === 1) add(name, a[0].score, b[0].score)
  }
  return rows
}

export function formatScore(n: number | null) {
  return n === null ? '—' : n.toFixed(6)
}

export function comparison(ctx: Context, expected: string, comparison: string) {
  const left = inspectEvidence(ctx, expected)
  const right = inspectEvidence(ctx, comparison)
  return { dataset: ctx.data.characteristics, method: ctx.method, retrieval: ctx.retrieval,
    references: ctx.references, diagnosticReferences: ctx.diagnosticReferences, expected: left, comparison: right, differences: differences(left, right) }
}

export function markdown(report: ReturnType<typeof comparison>) {
  const lines = ['## ' + report.dataset.version + ' · ' + report.method + ' · Top ' + report.retrieval,
    report.references, 'A = inspected species, B = comparison. Δ = A − B. — = unavailable.',
    'Outside retrieval, evidence is diagnostic. Individual and regional probes are diagnostic.',
    '', '| Evidence | A | B | Δ |', '|---|---:|---:|---:|']
  for (const { name, a, b, delta } of report.differences) {
    lines.push('| ' + [name, formatScore(a), formatScore(b), formatScore(delta)].join(' | ') + ' |')
  }
  for (const [label, side] of [['A', report.expected], ['B', report.comparison]] as const) {
    lines.push('', '### ' + [label, side.englishName, side.khmerName, '*' + side.scientificName + '*'].filter(Boolean).join(' · '),
      side.status + ' · BioCLIP #' + (side.originalRank ?? '—') + ' · Final #' + (side.finalRank ?? '—'))
    for (const [group, descriptions] of Object.entries(side.descriptions ?? {})) {
      if (descriptions.length) lines.push('- ' + group + ' — ' + descriptions.join(' '))
    }
    for (const p of side.active) lines.push('- Encoded · ' + ('appearance' in p ? p.appearance + ' · ' : '') +
      p.text + ' (' + p.tokens + ' tokens)' + ('score' in p ? ' · ' + formatScore(p.score) : ''))
    for (const p of [side.general, side.specific, ...side.regions.map(r => r.evidence)]) {
      if (p) lines.push('- ' + p.text + ' · ' + p.tokens + ' tokens · ' + formatScore(p.score))
    }
    for (const a of side.atoms) lines.push('- ' + a.appearance + ' · ' + a.prompt + ' · ' + a.tokens + ' tokens · ' + formatScore(a.score))
  }
  return lines.join('\n')
}
