import type { Summary } from '../modules/identification/pipeline'
import type { Row } from '../modules/identification/recognition'

// Family rows already carry the winning hit, which can differ from the photo's genus.
export function promptEvidence(rows: Row[], summary: Summary, name: string) {
  const hit = rows.find(row => row.name === name)?.values[summary.method]
  if (!hit?.prompt) return
  const profile = hit.profile ?? summary.method
  const genus = summary.level === 'family' && hit.name !== name ? hit.name : undefined
  if (profile === 'G08' || hit.prompt06 !== undefined) {
    if (!hit.prompt06 || hit.g02 === undefined || hit.g06 === undefined) return
    return { profile, genus, prompts: [
      { label: 'G02', text: hit.prompt, score: hit.g02 },
      { label: 'G06', text: hit.prompt06, score: hit.g06 },
    ] }
  }
  return { profile, genus, prompts: [{ label: profile, text: hit.prompt, score: hit.score }] }
}
