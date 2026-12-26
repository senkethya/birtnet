import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import type { ViteDevServer } from 'vite'
import library from '../../src/app/p9.json' with { type: 'json' }

// Historical rows are contiguous P1 through P9 even for archives with extra experiments.
export async function archivedPrompts() {
  return Promise.all(library.profiles.map(async profile => {
    const root = 'tools/ai/outputs/' + profile.version.replace(/^R/, 'r')
    const data = await readFile(root+'/text.npy')
    const provenance = JSON.parse(await readFile(root+'/prompt-provenance.json','utf8'))
    if (data[6] !== 1 || provenance.revision!=='2957b322090f9cb17ae72c71981c7218a28d81e0')
      throw Error('Incompatible research cache')
    return Array.from({length:9},(_,i)=>{
      const row = profile.row-8+i
      const {uuid,position,text,tokens,vectorSha256} = provenance.prompts[row]
      const start = 10 + data.readUInt16LE(8) + row * 768 * 4
      const bytes = data.subarray(start, start + 768 * 4)
      if (uuid!==profile.id || position!=='P'+(i+1) || !Number.isInteger(tokens) || tokens<2 || tokens>77 ||
          createHash('sha256').update(bytes).digest('hex')!==vectorSha256 ||
          (i===8 && vectorSha256!==profile.sha256)) throw Error('Invalid prompt row')
      return {text,tokens,vector:bytes.toString('base64')}
    })
  }))
}

export async function p9Vectors() {
  return (await archivedPrompts()).map(rows=>rows[8].vector)
}

export const filename = 'R17.2-species-knowledge-draft-711.json'

type Identity = {id:string,englishName:string,scientificName:string}
type RecordInput = {
  speciesId:string, englishName:string, scientificName:string, publicationApproved:boolean,
  diagnosticProfile:{ birdType:string, characteristics:string[], source:string, status:string, allowAutomaticOverride:boolean }
}

export function validateProfiles(input:{version:string,researchOnly:boolean,species:RecordInput[]}, catalogue:Identity[]) {
  if (!input?.researchOnly || input.version!=='R17.2-diagnostic-knowledge-draft-1' || !Array.isArray(input.species))
    throw Error('Invalid R17.2 dataset or version')
  const remaining=new Map(catalogue.map(b=>[b.id,b]))
  if (remaining.size!==711) throw Error('Expected 711 catalogue UUIDs')
  const approved=new Map(library.profiles.map(p=>[p.id,p]))
  const valid=(s:unknown)=>typeof s==='string' && !!s && s===s.trim() && !/[\r\n\uFFFD]/.test(s)
  const profiles=input.species.map((row,i)=>{
    const id=row?.speciesId
    const bird=remaining.get(id)
    if (!bird) throw Error('Unknown or duplicate species UUID at row '+(i+1)+' · '+id)
    remaining.delete(id)
    const p=row.diagnosticProfile
    if (bird.englishName!==row.englishName || bird.scientificName!==row.scientificName)
      throw Error('Species identity mismatch · '+id)
    if (!p || !valid(p.birdType) || !Array.isArray(p.characteristics) || ![1,2].includes(p.characteristics.length) ||
        !p.characteristics.every(valid) || !valid(p.source) || p.allowAutomaticOverride!==false || row.publicationApproved!==false)
      throw Error('Missing or invalid diagnostic data · '+bird.englishName+' · '+id)
    const fixed=approved.get(id)
    if (fixed ? p.status!=='existing_research_approved_preserved' || p.birdType!==fixed.birdType ||
        JSON.stringify(p.characteristics)!==JSON.stringify(fixed.characteristics) : p.status!=='draft_pending_biological_review')
      throw Error('Diagnostic status or frozen wording mismatch · '+bird.englishName)
    return {id,birdType:p.birdType,characteristics:p.characteristics,review:p.status,source:[p.source],version:input.version}
  })
  if (remaining.size) throw Error('Missing diagnostic profiles · '+[...remaining.values()].map(b=>b.englishName).join(', '))
  return {version:input.version,profiles}
}

export async function diagnosticData() {
  const [data,catalogue]=await Promise.all([filename,'data/master/birds.json'].map(f=>readFile(f,'utf8')))
  return validateProfiles(JSON.parse(data),JSON.parse(catalogue).species)
}

export function p9Cache(server: ViteDevServer) {
  server.middlewares.use('/_research/p9', async (req,res) => {
    if (req.method !== 'GET' || !['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')) {
      res.writeHead(404).end()
      return
    }
    try {
      const diagnostics=await diagnosticData()
      const rows = await archivedPrompts()
      res.writeHead(200, { 'Content-Type':'application/json', 'Cache-Control':'no-store' }).end(JSON.stringify({rows,diagnostics}))
    } catch(error) {
      const message=error instanceof Error && !('code' in error) && !(error instanceof SyntaxError)
        ? error.message : 'Missing or unreadable '+filename+' or R16.7 cache'
      res.writeHead(503,{'Content-Type':'text/plain'}).end(message)
    }
  })
}
