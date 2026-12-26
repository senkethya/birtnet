import type { Adaptive, Override, Probe, Probes } from '../modules/identification/v07'
import { encodePrompts } from './prompts'

// No explicit field list means the original frozen probe, even if descriptions exist.
export function adaptivePrompt(rule: Override, probe: Probe) {
  if (!rule.fields) return probe.prompt
  if (rule.representation === 'G08') throw Error('G08 requires its two frozen components')
  const fields = { order: rule.order, family: probe.family, familyContext: rule.familyContext,
    commonGroup: rule.commonGroup, genusCommonGroups: rule.genusCommonGroups,
    genus: rule.representation === 'F01' ? undefined : probe.name, groupDescription: rule.groupDescription }
  const pieces = rule.fields.flatMap(key => {
    if (!Object.hasOwn(fields, key)) throw Error('Unknown profile field')
    const value = fields[key]
    return Array.isArray(value) ? value : [value]
  })
  const prompt = pieces.map(s => s?.trim()).filter(Boolean).join(', ')
  if (!prompt) throw Error('Empty profile prompt')
  return prompt
}

export async function prepareAdaptive(config: Adaptive, pack: Probes, encode = encodePrompts): Promise<Adaptive> {
  const family = new Map(config.familyOverrides.map(rule => [rule.familyId, rule]))
  const genus = new Map(config.genusOverrides.map(rule => [rule.genusId, rule]))
  const parents = new Map(pack.F01?.map(p => [p.family, p.id]))
  const prepared: Probes = {}
  const pending: { probe: Probe, prompt: string }[] = []
  for (const method of ['F01','G04','G06'] as const) {
    prepared[method] = pack[method]?.map(probe => {
      const parent = family.get(parents.get(probe.family) ?? '')
      const rule = method === 'F01' ? parent : genus.get(probe.id) ?? parent
      if (!rule?.fields || rule.representation !== method) return probe
      const prompt = adaptivePrompt(rule, probe)
      if (prompt === probe.prompt) return probe
      const copy = { ...probe }
      pending.push({ probe: copy, prompt })
      return copy
    })
  }
  if (!pending.length) return config
  for (let i = 0; i < pending.length; i += 64) {
    const batch = pending.slice(i, i + 64)
    const encoded = await encode(batch.map(p => p.prompt))
    batch.forEach(({ probe, prompt }, index) => {
      const { tokens, vector } = encoded[index]
      if (!vector || tokens > 77) throw Error('Profile exceeds 77 tokens')
      Object.assign(probe, { prompt, tokens, vector })
    })
  }
  return { ...config, prepared: { ...pack, ...prepared } }
}
