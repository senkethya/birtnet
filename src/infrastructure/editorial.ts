import { catalogue } from './catalogue'
import { keys, statuses, type Field, type Preview } from '../modules/bird/editorial'

async function fetchPreview() {
  const [response,birds] = await Promise.all([fetch('/_editorial/accounts', {
    mode:'same-origin', redirect:'error', cache:'no-store',
  }), catalogue.load()])
  if (!response.ok) throw Error('Review package unavailable')
  const data:Preview = await response.json()
  const byId = new Map(birds.map(b => [b.id,b]))
  if (data.version !== 'V1.0.0-alpha.2' || byId.size !== 711 ||
      !birds.every(b => Object.hasOwn(statuses,data.accounts[b.id]?.human.fullSpeciesAccountStatus))) {
    throw Error('Incompatible review package')
  }
  return { ...data, birds, byId }
}
export type Workspace = Awaited<ReturnType<typeof fetchPreview>>
let pending:Promise<Workspace> | undefined
export function loadWorkspace() {
  return pending ??= fetchPreview().catch(error => {
    pending = undefined
    throw error
  })
}

export interface Feedback {
  speciesId:string
  datasetVersion:string
  field:Field
  originalValue:unknown
  proposedValue:string
  reviewNotes:string
  later:boolean
}
const storageKey = 'birdnet.editorial.V1.0.0-alpha.2'

export function readFeedback(data:Preview):Feedback[] {
  const rows = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
  if (!Array.isArray(rows) || !rows.every(r => r && r.datasetVersion === data.version &&
    Object.hasOwn(data.accounts,r.speciesId) && keys.includes(r.field) &&
    typeof r.proposedValue === 'string' && typeof r.reviewNotes === 'string' && typeof r.later === 'boolean')) {
    throw Error('Invalid local feedback')
  }
  return rows
}

export function saveFeedback(data:Preview, input:Omit<Feedback,'originalValue'|'datasetVersion'>) {
  const {speciesId,field} = input
  const rows = readFeedback(data).filter(r => r.speciesId !== speciesId || r.field !== field)
  rows.push({...input, datasetVersion:data.version, originalValue:data.accounts[speciesId].human[field]})
  localStorage.setItem(storageKey,JSON.stringify(rows))
  return rows
}

export function exportFeedback(rows:Feedback[]) {
  const link = document.createElement('a')
  link.download = 'BirdNet-editorial-feedback.json'
  link.href = URL.createObjectURL(new Blob([JSON.stringify(rows,null,2)], { type:'application/json' }))
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href),1000)
}