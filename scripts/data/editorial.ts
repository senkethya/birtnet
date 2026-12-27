import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'
import type { Account, Human, Preview } from '../../src/modules/bird/editorial'

type Row = { id: string, scientificName: string, human: Human, review: { publicationApproved: boolean } }
type Package = {
  version: string
  species: Row[]
  references: { draft: Record<string,string>, 'C-V09.1': { id: string, title: string, url: string }[] }
}

function checked(path: string, hash: string) {
  const bytes = readFileSync('data/species-knowledge/' + path)
  if (createHash('sha256').update(bytes).digest('hex') !== hash) throw Error('Editorial checksum mismatch ' + path)
  return JSON.parse(bytes.toString())
}

export function loadPreview(): Preview {
  const version = 'V1.0.0-alpha.2'
  const meta = JSON.parse(readFileSync('data/species-knowledge/' + version + '/manifest.json','utf8'))
  const data: Package = checked(version + '/species.json', meta.speciesSha256)
  checked(version + '/schema.json', meta.schemaSha256)
  const base: Package = checked('V1.0.0-alpha.1/species.json', meta.baseSha256)
  const originals = new Map(base.species.map(row => [row.id,row]))
  const sources = new Map(data.references['C-V09.1'].map(({id,title,url}) => [id,{title,url}]))
  for (const [id,url] of Object.entries(data.references.draft)) sources.set(id,{title:new URL(url).hostname,url})
  const accounts: Record<string,Account> = {}
  for (const row of data.species) {
    const old = originals.get(row.id)
    if (!old || old.scientificName !== row.scientificName || accounts[row.id] || row.review.publicationApproved !== false)
      throw Error('Invalid review identity or permission ' + row.id)
    const h = row.human
    const ids = new Set([...h.sourceRefs, ...h.foundationRefs ?? [],
      ...h.identificationTips.flatMap(t => t.sourceRefs), ...(h.similarSpecies ?? []).flatMap(s => s.sourceRefs)])
    const sourcesUsed = Array.from(ids, id => {
      const source = sources.get(id)
      if (!source || !/^https?:$/.test(new URL(source.url).protocol)) throw Error('Unknown source ' + id)
      return { id, ...source }
    })
    // Keep only changed prior fields for review. Never serve vector, prompt or experiment metadata.
    const earlier = Object.fromEntries(Object.entries(old.human).filter(([key,value]) =>
      JSON.stringify(value) !== JSON.stringify(h[key as keyof Human])))
    accounts[row.id] = { human: h, earlier, sources: sourcesUsed }
  }
  if (data.version !== version || Object.keys(accounts).length !== 711) throw Error('Invalid review package')
  return { version, accounts }
}

export function editorialPlugin(): Plugin {
  return {
    name: 'birdnet-editorial', apply: 'serve',
    configureServer(server) {
      let json: string
      server.middlewares.use('/_editorial/accounts', (req,res) => {
        if (!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')) {
          res.writeHead(403).end()
          return
        }
        json ??= JSON.stringify(loadPreview())
        res.writeHead(200, {'Content-Type':'application/json','Cache-Control':'no-store'}).end(json)
      })
    },
  }
}
