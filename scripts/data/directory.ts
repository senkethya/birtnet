import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import type { Plugin } from 'vite'
import { normalizeName, type Bird } from '../../src/modules/bird/catalogue.ts'
import { khmerNames, type LocalName } from '../../src/modules/bird/names.ts'

interface Master {
  datasetVersion: string
  species: Array<Pick<Bird, 'id' | 'englishName' | 'scientificName'> & {
    genusId: string
    occurrenceStatus: string
    externalReferences: { sequence: number }
    legacyReferences: Array<{ englishName?: string, sourceId: string, decision?: string, relationship?: string }>
  }>
  genera: Array<{ id: string, familyId: string }>
  families: Array<{ id: string, scientificName: string }>
  taxonomyHistory: Array<{ id: string, englishName: string, scientificName: string, relationship: string }>
  unresolved: Array<{ englishName: string }>
  names: LocalName[]
  conservation?: Array<{ speciesId: string, authority: string, category: string, reviewStatus: string, sourceId: string }>
}

export function projectBirds(master: Master): Bird[] {
  const families = new Map(master.families.map(f => [f.id, f.scientificName]))
  const genera = new Map(master.genera.map(g => [g.id, families.get(g.familyId)]))
  const aliases = new Map<string, string | null>()
  function add(name: string, id: string | null) {
    const key = normalizeName(name)
    aliases.set(key, aliases.has(key) && aliases.get(key) !== id ? null : id)
  }
  for (const old of master.taxonomyHistory) {
    const id = old.relationship === 'SAME_CONCEPT' ? old.id : null
    add(old.englishName, id)
    add(old.scientificName, id)
  }
  for (const old of master.unresolved) add(old.englishName, null)
  const localized = khmerNames(master.names)
  const rows = master.species.map(function project(bird): Bird {
    const family = genera.get(bird.genusId)
    if (!family) throw new Error('Missing family')
    if (bird.occurrenceStatus !== 'RECORDED' && bird.occurrenceStatus !== 'POTENTIAL') {
      throw new Error('Unknown occurrence')
    }
    add(bird.englishName, bird.id)
    add(bird.scientificName, bird.id)
    for (const ref of bird.legacyReferences) {
      if (ref.sourceId === 'owner-v6' && ref.englishName && !ref.decision && !ref.relationship) {
        add(ref.englishName, bird.id)
      }
    }
    const khmer = localized.get(bird.id)
    const assessment = master.conservation?.find(c => c.speciesId === bird.id && c.authority === 'IUCN'
      && c.reviewStatus === 'VERIFIED' && c.sourceId)
    return {
      id: bird.id, englishName: bird.englishName, scientificName: bird.scientificName,
      family, occurrence: bird.occurrenceStatus, sequence: bird.externalReferences.sequence,
      khmerName: khmer?.primary,
      khmerAlternatives: khmer?.alternatives, aliases: [], iucn: assessment?.category,
    }
  })
  const byId = new Map(rows.map(row => [row.id, row]))
  for (const [name, id] of aliases) {
    const bird = id && byId.get(id)
    if (bird && name !== normalizeName(bird.englishName) && name !== normalizeName(bird.scientificName)) {
      bird.aliases.push(name)
    }
  }
  return rows
}

interface Photo {
  speciesId: string
  primary: boolean
  type: string
  reviewStatus: string
  rights: { photographer: string | null, copyright: string | null, license: string | null }
  variants: { thumbnail: { path: string, sha256: string, bytes: number } }
}

export function allowedPhoto(photo: Photo, local: boolean) {
  if (photo.primary !== true || photo.type !== 'PHOTOGRAPH') return false
  if (local && photo.reviewStatus === 'PENDING_REVIEW') return true
  const { photographer, copyright, license } = photo.rights
  return photo.reviewStatus === 'APPROVED'
    && [photographer, copyright, license].every(field => typeof field === 'string' && field.trim())
}

function hash(data: string | Buffer) {
  return createHash('sha256').update(data).digest('hex')
}

function sortedKeys(_key: string, value: unknown) {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : 1))
  }
  return value
}

const mediaRoot = 'private/bird-media/'
const directory = 'directory/'

function directoryFiles(local: boolean) {
  const master: Master = JSON.parse(readFileSync('data/master/birds.json', 'utf8'))
  const release = JSON.parse(readFileSync('data/master/manifest.json', 'utf8'))
  const rows = projectBirds(master)
  if (hash(JSON.stringify(master, sortedKeys)) !== release.masterSha256 ||
      release.datasetVersion !== master.datasetVersion || rows.length !== release.speciesCount) {
    throw new Error('Directory catalogue does not match the release')
  }
  const files = new Map<string, Buffer>()
  const manifest = mediaRoot + 'manifest.json'
  if (existsSync(manifest)) {
    try {
      const { mediaVersion, ...body } = JSON.parse(readFileSync(manifest, 'utf8'))
      if (body.schemaVersion !== '1.0.0' || body.masterSha256 !== release.masterSha256 ||
          body.datasetVersion !== release.datasetVersion || !Array.isArray(body.media) ||
          hash(JSON.stringify(body, sortedKeys, 2) + '\n') !== mediaVersion) {
        throw new Error('Incompatible media manifest')
      }
      const byId = new Map(rows.map(row => [row.id, row]))
      for (const photo of body.media as Photo[]) {
        const bird = byId.get(photo.speciesId)
        if (!bird || !allowedPhoto(photo, local)) continue
        const { path, sha256, bytes } = photo.variants.thumbnail
        if (!/^[a-f0-9]{64}$/.test(sha256) || path !== 'assets/' + sha256 + '.webp') continue
        if (!existsSync(mediaRoot + path)) continue
        const data = readFileSync(mediaRoot + path)
        if (data.length !== bytes || hash(data) !== sha256) continue
        bird.thumbnail = sha256 + '.webp'
        bird.credit = [photo.rights.photographer, photo.rights.copyright, photo.rights.license].filter(Boolean).join(' · ') || undefined
        files.set(directory + bird.thumbnail, data)
      }
    } catch {
      files.clear()
      for (const bird of rows) {
        delete bird.thumbnail
        delete bird.credit
      }
      console.warn('Directory media unavailable. Check the BETA-03A package.')
    }
  }
  files.set(directory + 'birds.json', Buffer.from(JSON.stringify(rows)))
  return files
}

export function directoryPlugin(): Plugin {
  return {
    name: 'birdnet-directory',
    configureServer(server) {
      let files: Map<string, Buffer> | undefined
      server.middlewares.use(function serveDirectory(req, res, next) {
        const file = req.url?.split('?')[0].slice(1)
        if (!file?.startsWith(directory)) return next()
        if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')) {
          res.writeHead(403).end()
          return
        }
        files ??= directoryFiles(true)
        const data = files.get(file)
        if (!data) {
          res.writeHead(404).end()
          return
        }
        res.setHeader('Cache-Control', 'no-store')
        res.setHeader('Content-Type', file.endsWith('.json') ? 'application/json' : 'image/webp')
        res.end(data)
      })
    },
    generateBundle() {
      for (const [fileName, source] of directoryFiles(false)) {
        this.emitFile({ type: 'asset', fileName, source })
      }
    },
  }
}
