import { adaptivePrompt, prepareAdaptive } from './adaptive'
import { vector } from './research'
import { revision } from './release'
import type { Adaptive, AdaptiveField, Probes } from '../modules/identification/v07'

type Trial = 'manual-only' | 'priority-expanded'
type Rule = {
  genusId: string, familyId: string, genus: string, representation: 'custom',
  order: string, familyContext: string, familyCommonGroup: string, genusCommonGroups: string[],
  fields: (Exclude<AdaptiveField, 'commonGroup'> | 'familyCommonGroup')[],
  groupDescription: string | null, expectedPrompt: string
}
type Bundle = {
  version: string, revision: string, source: string, control: Adaptive,
  trials: Record<Trial, string[]>, rules: Rule[],
  vectors: Record<string, { tokens: number, vector: string }>
}

export async function prepareR11(data: Bundle, pack: Probes, trial: Trial) {
  const ids = new Set(data.trials[trial])
  const rules = data.rules.filter(r => ids.has(r.genusId))
  const size = trial === 'manual-only' ? 6 : 15
  if (data.version !== 'V07.2-adaptive-profiles-draft-2-R11' || data.revision !== revision ||
      data.source !== 'fb15d6869fb6dee181670c65acf87ff6d225e1ad5fc0c6c6b58ae2adf072c5d2' ||
      ids.size !== size || rules.length !== size || new Set(rules.map(r => r.genusId)).size !== size ||
      data.control.familyOverrides.length || data.control.genusOverrides.length !== 2 ||
      !data.control.genusOverrides.every(r => r.representation === 'G06' && !r.fields &&
        ['Coturnix','Turnix'].includes(r.genus) && !ids.has(r.genusId))) throw Error('Invalid R11 trial')

  // Each custom prompt occupies only its own genus slot in a private copy of G04.
  const custom = rules.map(r => {
    const probe = pack.G04?.find(g => g.id === r.genusId)
    if (!probe || r.representation !== 'custom' || probe.name !== r.genus ||
        !pack.F01?.some(f => f.id === r.familyId && f.family === probe.family)) throw Error('R11 identity')
    const rule = { ...r, representation: 'G04' as const, commonGroup: r.familyCommonGroup,
      fields: r.fields.map((key): AdaptiveField => key === 'familyCommonGroup' ? 'commonGroup' : key),
      groupDescription: r.groupDescription ? [r.groupDescription] : [] }
    if (adaptivePrompt(rule, probe) !== r.expectedPrompt) throw Error('R11 prompt mismatch for ' + r.genus)
    return rule
  })
  return prepareAdaptive({ version: data.version + '/' + trial, familyOverrides: [],
    genusOverrides: [...data.control.genusOverrides, ...custom] }, pack, async prompts =>
    prompts.map(prompt => {
      const row = data.vectors[prompt]
      if (!row || !Number.isInteger(row.tokens) || row.tokens < 3 || row.tokens > 77) throw Error('R11 encoding')
      return { tokens: row.tokens, vector: vector(row.vector) }
    }))
}

export async function loadR11(pack: Probes) {
  const response = await fetch('/_research/r11.json', { cache: 'no-store', mode: 'same-origin', redirect: 'error' })
  if (!response.ok) throw Error('R11 unavailable')
  return prepareR11(await response.json(), pack, 'priority-expanded')
}
