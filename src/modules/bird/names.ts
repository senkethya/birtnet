export interface LocalName {
  speciesId: string
  languageCode: string
  name: string
  reviewStatus: string
  preferred?: boolean
}

interface KhmerNames {
  primary?: string
  alternatives: string[]
}

export function khmerNames(names: LocalName[]) {
  const byId = new Map<string, KhmerNames>()
  for (const row of names) {
    if (row.languageCode !== 'km' || row.reviewStatus !== 'VERIFIED') continue
    const entry: KhmerNames = byId.get(row.speciesId) ?? { alternatives: [] }
    if (row.preferred) entry.primary = row.name
    else entry.alternatives.push(row.name)
    byId.set(row.speciesId, entry)
  }
  return byId
}
