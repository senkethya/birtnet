import type { Crop } from '../modules/identification/crop'
import { IdentificationService, type Match } from '../modules/identification/service'
import { photoTensor } from '../modules/identification/preprocess'
import { installedAssets } from './assets'
import { createEncoder, type Provider } from './onnx'

export type Request = { type: 'load', provider: Provider } | { type: 'identify', file: File, includePotential: boolean, crop?: Crop, research?: boolean }
export type Response =
  | { type: 'ready' }
  | { type: 'result', matches: Match[], image?: Float32Array, inferenceMs: number, totalMs: number }
  | { type: 'error', reason: 'assets' | 'runtime' | 'photo' }

let service: IdentificationService | undefined

async function handle(request: Request): Promise<Response> {
  if (request.type === 'load') {
    if (service) return { type: 'ready' }
    const { data, bytes } = await installedAssets()
    try {
      service = new IdentificationService(await createEncoder(bytes, request.provider), data)
      return { type: 'ready' }
    } catch {
      return { type: 'error', reason: 'runtime' }
    }
  }
  const start = performance.now()
  const pixels = await photoTensor(request.file, request.crop)
  if (!service) return { type: 'error', reason: 'runtime' }
  try {
    const result = await service.identify(pixels, request.includePotential, import.meta.env.DEV && request.research)
    return { type: 'result', ...result, totalMs: performance.now() - start }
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
