export const statuses = {
  owner_reviewed_account: ['Owner-reviewed account', 'ម្ចាស់បានពិនិត្យ'],
  reference_checked_draft: ['Reference-checked draft', 'សេចក្ដីព្រាងបានផ្ទៀងផ្ទាត់ឯកសារ'],
  compiled_existing_source_informed_draft: ['Compiled source-informed draft', 'សេចក្ដីព្រាងចងក្រងពីឯកសារ'],
  compiled_existing_unverified_draft: ['Compiled unverified draft', 'សេចក្ដីព្រាងមិនទាន់ផ្ទៀងផ្ទាត់'],
}
export interface Human {
  fullSpeciesAccount: string
  fullSpeciesAccountStatus: keyof typeof statuses
  description: string
  identificationTips: { whatToLookFor: string, whyItMatters?: string, sourceRefs: string[] }[]
  identificationLimitations: string[] | null
  identificationCaution: string | null
  additionalIdentificationNote: string | null
  seasonalPlumage: string[] | null
  seasonalNote: string | null
  plumageVariants: string[] | null
  similarSpecies: { speciesId:string, comparison:string, sourceRefs:string[] }[] | null
  comparisonCandidates: { speciesId:string, basis:string }[]
  habitat: string | null
  behaviour: string | null
  voice: string | null
  foundationRefs: string[] | null
  sourceRefs: string[]
}
export interface Account {
  human: Human
  earlier: Record<string,unknown>
  sources: {id:string, url:string, title:string}[]
}
export interface Preview { version:string, accounts:Record<string,Account> }
export const fields = {
  fullSpeciesAccount:['Full account','អត្ថបទទាំងមូល'], description:['Description','ការពិពណ៌នា'],
  identificationTips:['Key features','លក្ខណៈសម្គាល់'], identificationLimitations:['Identification limits','កម្រិតនៃការកំណត់អត្តសញ្ញាណ'],
  plumageVariants:['Plumage and age','សម្បុរ និងអាយុ'], seasonalNote:['Seasonal notes','កំណត់ចំណាំតាមរដូវ'],
  similarSpecies:['Similar species','ប្រភេទស្រដៀងគ្នា'], habitat:['Habitat','ទីជម្រក'],
  behaviour:['Behaviour','ឥរិយាបថ'], voice:['Voice','សំឡេង'],
  sourceRefs:['References','ឯកសារយោង'],
}
export type Field = keyof typeof fields
export const keys = Object.keys(fields) as Field[]
export const gaps = {
  ...fields, male:['Male appearance','រូបរាងឈ្មោល'], female:['Female appearance','រូបរាងញី'],
  juvenile:['Juvenile appearance','រូបរាងបក្សីវ័យក្មេង'], seasonalPlumage:['Seasonal plumage evidence','សម្បុរតាមរដូវ'],
}
export type Gap = keyof typeof gaps
export function missing(account:Account, field:Gap) {
  if (field === 'male' || field === 'female' || field === 'juvenile') {
    const h = account.human
    const role = new RegExp('\\b'+field+'s?\\b','i')
    return !sections(h).some(b => role.test(b.title)) && !h.plumageVariants?.some(s => role.test(s))
  }
  if (field === 'sourceRefs') return !account.sources.length
  const value = account.human[field]
  return !value?.length
}

export function sections(h:Human) {
  // The supplied accounts assemble these fields in labelled paragraphs.
  const blocks = h.fullSpeciesAccount.split('\n\n').map((part,i) => {
    const split = i ? part.indexOf(': ') : -1
    return { title: split < 0 ? '' : part.slice(0,split), text: part.slice(split < 0 ? 0 : split+2) }
  })
  const variants = h.plumageVariants?.filter(s => !h.fullSpeciesAccount.includes(s))
  if (variants?.length) blocks.push({title:'Plumage and age',text:variants.join(' ')})
  return blocks
}
