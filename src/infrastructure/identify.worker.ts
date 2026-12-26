import { reliability, type Reliability } from '../modules/identification/reliability'
import { revision } from './release'
import type { Crop } from '../modules/identification/crop'
import { IdentificationService, type Match } from '../modules/identification/service'
import { classify, type OfficialData } from '../modules/identification/official'
import { officialPreprocess, photoTensor } from '../modules/identification/preprocess'
import { installedAssets } from './assets'
import { createEncoder, type Provider } from './onnx'

export type Request = { type: 'load', provider: Provider } | { type: 'identify', file: File, includePotential: boolean | 'all', crop?: Crop, research?: boolean, official?: boolean }
export type Response =
  | { type: 'ready' }
  | { type: 'result', matches: Match[], bioClipReliability?: Reliability, image?: Float32Array, treeImage?: Float32Array, treeMs?: number, inferenceMs: number, totalMs: number }
  | { type: 'error', reason: 'assets' | 'runtime' | 'photo' }

let service: IdentificationService | undefined
let tree: OfficialData | undefined
let researchEncoder: Awaited<ReturnType<typeof createEncoder>> | undefined

async function handle(request: Request): Promise<Response> {
  if (request.type === 'load') {
    if (service) return { type: 'ready' }
    const { data, bytes } = await installedAssets()
    try {
      tree = data.official
      const encoder = await createEncoder(bytes, request.provider)
      if (import.meta.env.DEV) researchEncoder = encoder
      service = new IdentificationService(encoder, data)
      return { type: 'ready' }
    } catch {
      return { type: 'error', reason: 'runtime' }
    }
  }
  const start = performance.now()
  const research = import.meta.env.DEV && request.research
  const official = request.official && !research ? tree : undefined
  if (!research && (!official || official.version !== 'R15.5' || official.coverage?.all.count !== 711)) return { type: 'error', reason: 'assets' }
  const pixels = await photoTensor(request.file, request.crop, official ? officialPreprocess : undefined)
  if (!service) return { type: 'error', reason: 'runtime' }
  try {
    let bioClipReliability: Reliability | undefined
    const result = await service.identify(pixels, request.includePotential === true, research,
      official ? image => {
        const { species } = classify(image, official, 'all')
        bioClipReliability = reliability(species.map(row => row.score), false, revision)
        return species
      } : undefined)
    if (import.meta.env.DEV && research && researchEncoder) {
      const input = await photoTensor(request.file, request.crop, officialPreprocess)
      const before = performance.now()
      const treeImage = await researchEncoder.encode(input)
      return { type: 'result', ...result, treeImage, treeMs: performance.now() - before, totalMs: performance.now() - start }
    }
    return { type: 'result', ...result, bioClipReliability, totalMs: performance.now() - start }
  } catch {
    return { type: 'error', reason: 'runtime' }
  }
}

self.onmessage = async function receive({ data }: MessageEvent<Request>) {
  try {
    self.postMessage(await handle(data))
  } catch {
    self.postMessage({ type: 'error', reason: data.type === 'load' ? 'assets' : 'photo' })
  }
}
