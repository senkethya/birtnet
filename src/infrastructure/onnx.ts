import * as ort from 'onnxruntime-web/webgpu'
import moduleUrl from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs?url'
import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url'
import type { ImageEncoder } from '../modules/identification/service'

export type Provider = 'wasm' | 'webgpu'

export async function createEncoder(bytes: Uint8Array, provider: Provider): Promise<ImageEncoder> {
  // Give ORT threads their own entry point in both Vite dev and the bundled worker.
  ort.env.wasm.wasmPaths = {
    mjs: new URL(moduleUrl, location.origin).href,
    wasm: new URL(wasm, location.origin).href,
  }
  ort.env.wasm.numThreads = crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1
  if (provider === 'webgpu' && !navigator.gpu) throw new Error('WebGPU unavailable')
  const session = await ort.InferenceSession.create(bytes, { executionProviders: [provider] })
  return {
    async encode(pixels) {
      const input = new ort.Tensor('float32', pixels, [1, 3, 224, 224])
      try {
        const { embedding } = await session.run({ pixels: input })
        try {
          if (embedding.type !== 'float32' || embedding.dims.join() !== '1,768') {
            throw new Error('Unexpected image encoder output')
          }
          return (embedding.data as Float32Array).slice()
        } finally {
          embedding.dispose()
        }
      } finally {
        input.dispose()
      }
    },
  }
}
