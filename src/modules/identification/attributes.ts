export const checksum = '28b9a126d462f8fc274014fdef1f81b8112cc38042c80053cca6a0f61cf301aa'
export const features = ['c', 'p', 's', 'b'] as const
export const regions = ['h', 'u', 'w', 'b', 't'] as const
export type Group = typeof features[number] | typeof regions[number]
export type Mode = 'V05-A' | 'V05-B' | 'V05-C'
export type Settings = { mode: Mode, colour: boolean, weights: Record<Group, number> }
export const defaults: Settings = { mode: 'V05-A', colour: false, weights: { c: 1, p: 1, s: 1, b: 1, h: 1, u: 1, w: 1, t: 1 } }

type Attribute = {
  appearance: 'general' | 'male' | 'female' | 'juvenile'
  feature: Group
  region: Group | null
  text: string
  span: string
}
export interface Probes {
  version: string
  asset: string
  mapping: string
  rows: Record<string, Attribute[]>
  pairs: [string, string][]
  vectors: Record<string, Float32Array>
}

export function similarity(image: Float32Array, vector: Float32Array) {
  let sum = 0
  for (let i = 0; i < image.length; i++) sum += image[i] * vector[i]
  return sum
}

function average(items: [number, number][]) {
  let sum = 0, total = 0
  for (const [value, weight] of items) {
    sum += value * weight
    total += weight
  }
  return total ? sum / total : null
}

export function scoreAttributes(pack: Probes, image: Float32Array, settings: Settings) {
  const { mode, colour, weights } = settings
  const keys = mode === 'V05-A' ? features : regions
  const scores = new Map(Object.entries(pack.vectors).map(([text, vector]) => [text, similarity(image, vector)]))
  const pairs = pack.pairs.map(pair => pair.map(text => ({ text, score: scores.get(text)! })))
  const ranking = Object.entries(pack.rows).map(([id, attributes]) => {
    const appearances = [...new Set(attributes.map(a => a.appearance))].map(appearance => {
      const items = attributes.filter(a => a.appearance === appearance ||
        (appearance !== 'juvenile' && a.appearance === 'general'))
      const groups = keys.map(key => {
        const members = items.filter(a => (mode === 'V05-A' ? a.feature : a.region) === key)
        const score = average(members.map(a => [scores.get(a.text)!,
          mode === 'V05-C' && colour && a.feature === 'c' ? 3 : 1]))
        return { key, score, weight: mode === 'V05-C' ? weights[key] : 1 }
      })
      const present = groups.flatMap(({ score, weight }): [number, number][] => score === null ? [] : [[score, weight]])
      return { appearance, groups, combined: average(present) }
    })
    // Never assemble a winner from the best individual parts of different appearances.
    appearances.sort((a, b) => (b.combined ?? -Infinity) - (a.combined ?? -Infinity))
    return { id, appearances, combined: appearances[0].combined }
  })
  ranking.sort((a, b) => (b.combined ?? -Infinity) - (a.combined ?? -Infinity) || a.id.localeCompare(b.id))
  return { settings, pairs, ranking: ranking.map((r, i) => ({ ...r, rank: r.combined === null ? null : i + 1 })) }
}
