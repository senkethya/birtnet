import type { Crop } from '../modules/identification/crop'
import type { Provider } from '../infrastructure/onnx'
import type { Request, Response } from '../infrastructure/identify.worker'

export type Status = 'idle' | 'loading' | 'retrying' | 'ready' | 'running'
export interface State {
  status: Status
  provider: Provider
  fallback?: boolean
  loadMs?: number
  error?: 'assets' | 'runtime' | 'photo'
  result?: Extract<Response, { type: 'result' }>
}

export const initial: State = { status: 'idle', provider: 'wasm' }

function newWorker() {
  return new Worker(new URL('../infrastructure/identify.worker.ts', import.meta.url), { type: 'module' })
}

export class Runtime {
  private worker?: Worker
  private started = 0
  private pending?: Extract<Request, { type: 'identify' }>
  private state = initial
  private timer?: number

  constructor(private update: (state: State) => void, private create = newWorker) {}

  private publish(state: State) {
    this.state = state
    this.update(state)
  }

  private send(request: Request) {
    this.timer = window.setTimeout(() => this.failed(), 120000)
    if (import.meta.env.DEV && request.type === 'identify' && window.location?.pathname === '/research/identify') {
      request.research = true
    }
    this.worker!.postMessage(request)
  }

  load(provider: Provider) {
    if (this.worker) return
    this.started = performance.now()
    this.start(provider, false)
  }

  private start(provider: Provider, fallback: boolean) {
    this.publish({ provider, fallback, status: fallback ? 'retrying' : 'loading' })
    try {
      const worker = this.create()
      this.worker = worker
      worker.onerror = worker.onmessageerror = () => {
        if (worker === this.worker) this.failed()
      }
      worker.onmessage = (event: MessageEvent<Response>) => {
        if (worker === this.worker) this.receive(event.data)
      }
      this.send({ type: 'load', provider })
    } catch {
      this.failed()
    }
  }

  private receive(message: Response) {
    window.clearTimeout(this.timer)
    if (message.type === 'ready') {
      this.publish({ ...this.state, status: 'ready', loadMs: performance.now() - this.started })
      if (this.pending) this.identify(this.pending.file, this.pending.includePotential, this.pending.crop, this.state.provider, this.pending.official)
    } else if (message.type === 'result') {
      this.pending = undefined
      this.publish({ ...this.state, status: 'ready', result: message })
    } else if (message.reason === 'photo') {
      this.pending = undefined
      this.publish({ ...this.state, status: 'ready', error: 'photo' })
    } else {
      this.failed(message.reason)
    }
  }

  private failed(reason: 'runtime' | 'assets' = 'runtime') {
    const retry = this.state.provider === 'webgpu' && reason === 'runtime'
    this.stop()
    if (retry) {
      this.started = performance.now()
      this.start('wasm', true)
    } else {
      this.pending = undefined
      this.publish({ ...initial, error: reason })
    }
  }

  identify(file: File, includePotential: boolean | 'all' = false, crop?: Crop, provider: Provider = 'wasm', official = false) {
    if (this.state.status === 'idle') {
      this.pending = { type: 'identify', file, includePotential, crop, official }
      this.load(provider)
      return
    }
    if (this.state.status !== 'ready' || !this.worker) return
    this.pending = { type: 'identify', file, includePotential, crop, official }
    this.publish({ ...this.state, status: 'running', error: undefined, result: undefined })
    this.send(this.pending)
  }

  clearResult() {
    if (this.state.status === 'ready') this.publish({ ...this.state, result: undefined, error: undefined })
  }

  private stop() {
    window.clearTimeout(this.timer)
    this.worker?.terminate()
    this.worker = undefined
  }

  reset() {
    this.stop()
    this.pending = undefined
    this.publish(initial)
  }
}
