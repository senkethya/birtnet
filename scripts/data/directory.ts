import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import type { Plugin } from 'vite'
import { normalizeName, type Bird, type GalleryPhoto } from '../../src/modules/bird/catalogue.ts'
import { khmerNames, type LocalName } from '../../src/modules/bird/names.ts'

interface Release {
  datasetVersion: string
  taxonomyVersion: string
  schemaVersion: string
  masterSha256: string
}

interface Assessment {
  speciesId: string
  authority: string
  category: string
  assessmentDate: string
  reviewStatus: string
  sourceId: string
  scientificName: string
  avibaseId: string
}

interface Master extends Omit<Release, 'masterSha256'> {
  sources: Array<{ id: string }>
  species: Array<Pick<Bird, 'id' | 'englishName' | 'scientificName'> & {
    genusId: string
    occurrenceStatus: string
    externalReferences: { sequence: number, avibaseId: string }
    legacyReferences: Array<{ englishName?: string, sourceId: string, decision?: string, relationship?: string }>
  }>
  genera: Array<{ id: string, familyId: string, scientificName: string }>
  families: Array<{ id: string, scientificName: string, orderId: string }>
  orders: Array<{ id: string, scientificName: string }>
  descriptions: Array<{ speciesId: string, languageCode: string, overview?: string | null, reviewStatus: string }>
  taxonomyHistory: Array<{ id: string, englishName: string, scientificName: string, relationship: string }>
  unresolved: Array<{ englishName: string }>
  names: LocalName[]
  conservation?: Assessment[]
}

interface Knowledge extends Release {
  contentVersion: string
  sources: Master['sources']
  descriptions: Array<Master['descriptions'][number] & { sourceIds: string[] }>
  conservation: Assessment[]
  identificationProfiles: unknown[]
  referenceTerms: unknown[]
}

// Only the reviewed read model enters the browser. Keep profile data and provenance in the master.
export function withKnowledge(master: Master, release: Release, knowledge: Knowledge): Master {
  const { contentVersion, ...body } = knowledge
  if (body.masterSha256 !== release.masterSha256 || body.datasetVersion !== master.datasetVersion ||
      body.schemaVersion !== master.schemaVersion || body.taxonomyVersion !== master.taxonomyVersion ||
      contentVersion !== hash(JSON.stringify(body, sortedKeys)) ||
      master.descriptions.length || master.conservation?.length) {
    throw new Error('Incompatible or modified catalogue knowledge')
  }
  const sources = new Set([...master.sources, ...body.sources].map(s => s.id))
  const species = new Map(master.species.map(b => [b.id, b]))
  for (const row of body.descriptions) {
    if (!species.has(row.speciesId) || !row.sourceIds.length || !row.sourceIds.every(id => sources.has(id))) {
      throw new Error('Invalid description reference')
    }
  }
  for (const row of body.conservation) {
    const bird = species.get(row.speciesId)
    if (!bird || bird.scientificName !== row.scientificName || bird.externalReferences.avibaseId !== row.avibaseId ||
        !sources.has(row.sourceId) || !row.assessmentDate) {
      throw new Error('Invalid assessment reference')
    }
  }
  return { ...master, descriptions: body.descriptions, conservation: body.conservation }
}

export function projectBirds(master: Master): Bird[] {
  const orders = new Map(master.orders.map(o => [o.id, o.scientificName]))
  const families = new Map(master.families.map(f => [f.id, f]))
  const genera = new Map(master.genera.map(g => [g.id, g]))
  const aliases = new Map<string, string | null>()
  const spelling = new Map<string, string>()
  const scientific = new Set<string>()
  function add(name: string, id: string | null, latin = false) {
    const key = normalizeName(name)
    spelling.set(key, name)
    if (latin) scientific.add(key)
    aliases.set(key, aliases.has(key) && aliases.get(key) !== id ? null : id)
  }
  for (const old of master.taxonomyHistory) {
    const id = old.relationship === 'SAME_CONCEPT' ? old.id : null
    add(old.englishName, id)
    add(old.scientificName, id, true)
  }
  for (const old of master.unresolved) add(old.englishName, null)
  const assessments = new Map<string, Assessment>()
  for (const assessment of master.conservation ?? []) {
    if (assessment.authority !== 'IUCN' || assessment.reviewStatus !== 'VERIFIED' || !assessment.sourceId) continue
    const previous = assessments.get(assessment.speciesId)
    if (!previous || assessment.assessmentDate > previous.assessmentDate) {
      assessments.set(assessment.speciesId, assessment)
    }
  }
  const overviews = new Map<string, Bird['overview']>()
  for (const entry of master.descriptions) {
    const lang = entry.languageCode
    if ((lang === 'en' || lang === 'km') && entry.overview?.trim() &&
        ['APPROVED', 'VERIFIED', 'PUBLISHED'].includes(entry.reviewStatus)) {
      const overview = overviews.get(entry.speciesId) ?? {}
      overview[lang] = entry.overview.trim()
      overviews.set(entry.speciesId, overview)
    }
  }
  const localized = khmerNames(master.names)
  const rows = master.species.map(function project(bird): Bird {
    const genus = genera.get(bird.genusId)
    const family = genus && families.get(genus.familyId)
    const order = family && orders.get(family.orderId)
    if (!family || !order) throw new Error('Missing family or order')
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
    const overview = overviews.get(bird.id) ?? {}
    const assessment = assessments.get(bird.id)
    return {
      id: bird.id, englishName: bird.englishName, scientificName: bird.scientificName,
      familyId: family.id, genusId: bird.genusId, genus: genus.scientificName,
      family: family.scientificName, order, overview, gallery: [], historicalScientific: [],
      occurrence: bird.occurrenceStatus, sequence: bird.externalReferences.sequence,
      khmerName: khmer?.primary,
      khmerAlternatives: khmer?.alternatives, aliases: [], iucn: assessment?.category,
    }
  })
  const byId = new Map(rows.map(row => [row.id, row]))
  for (const [name, id] of aliases) {
    const bird = id && byId.get(id)
    if (bird && name !== normalizeName(bird.englishName) && name !== normalizeName(bird.scientificName)) {
      const list = scientific.has(name) ? bird.historicalScientific : bird.aliases
      list.push(spelling.get(name) ?? name)
    }
  }
  return rows
}

interface Variant { path: string, sha256: string, bytes: number }
interface Photo {
  id: string
  speciesId: string
  primary: boolean
  type: string
  reviewStatus: string
  rights: GalleryPhoto['rights']
  variants: Record<'thumbnail' | 'preview' | 'large', Variant>
}

export function allowedPhoto(photo: Pick<Photo, 'type' | 'reviewStatus' | 'rights' | 'primary'>, local: boolean) {
  if (typeof photo.primary !== 'boolean' || photo.type !== 'PHOTOGRAPH') return false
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

type Files = Map<string, () => Buffer | undefined>

// Development resolves only requested variants. A production build verifies each emitted file.
function available(variant: Variant) {
  if (!variant) return false
  const { path, sha256, bytes } = variant
  return /^[a-f0-9]{64}$/.test(sha256) && path === 'assets/' + sha256 + '.webp' &&
    Number.isSafeInteger(bytes) && bytes > 0 && existsSync(mediaRoot + path)
}

function addVariant(files: Files, { sha256, path, bytes }: Variant) {
  const name = sha256 + '.webp'
  files.set(directory + name, function loadVariant() {
    try {
      const data = readFileSync(mediaRoot + path)
      return data.length === bytes && hash(data) === sha256 ? data : undefined
    } catch {
      return undefined
    }
  })
  return name
}

function directoryFiles(local: boolean) {
  const master: Master = JSON.parse(readFileSync('data/master/birds.json', 'utf8'))
  const release = JSON.parse(readFileSync('data/master/manifest.json', 'utf8'))
  if (hash(JSON.stringify(master, sortedKeys)) !== release.masterSha256 ||
      release.datasetVersion !== master.datasetVersion || master.species.length !== release.speciesCount) {
    throw new Error('Directory catalogue does not match the release')
  }
  const knowledge = JSON.parse(readFileSync('data/master/knowledge.json', 'utf8'))
  const rows = projectBirds(withKnowledge(master, release, knowledge))
  const files: Files = new Map()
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
        const variants = photo.variants
        if (!variants || ![variants.thumbnail, variants.preview, variants.large].every(available)) continue
        const thumbnail = addVariant(files, variants.thumbnail)
        const preview = addVariant(files, variants.preview)
        const large = addVariant(files, variants.large)
        const { photographer, copyright, license } = photo.rights
        const item = { id: photo.id, thumbnail, preview, large, rights: { photographer, copyright, license } }
        if (photo.primary) bird.gallery.unshift(item)
        else bird.gallery.push(item)
      }
      for (const bird of rows) {
        const first = bird.gallery[0]
        if (!first) continue
        bird.thumbnail = first.thumbnail
        bird.credit = Object.values(first.rights).filter(Boolean).join(' · ') || undefined
      }
    } catch {
      files.clear()
      for (const bird of rows) {
        bird.gallery = []
        delete bird.thumbnail
        delete bird.credit
      }
      console.warn('Directory media unavailable. Check the BETA-03A package.')
    }
  }
  const index = Buffer.from(JSON.stringify(rows))
  files.set(directory + 'birds.json', () => index)
  return files
}

export function directoryPlugin(): Plugin {
  return {
    name: 'birdnet-directory',
    configureServer(server) {
      let files: Files | undefined
      server.middlewares.use(function serveDirectory(req, res, next) {
        const file = req.url?.split('?')[0].slice(1)
        if (!file?.startsWith(directory)) return next()
        if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')) {
          res.writeHead(403).end()
          return
        }
        files ??= directoryFiles(true)
        const data = files.get(file)?.()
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
      for (const [fileName, load] of directoryFiles(false)) {
        const source = load()
        if (!source) throw new Error('Directory asset checksum mismatch')
        this.emitFile({ type: 'asset', fileName, source })
      }
    },
  }
}
