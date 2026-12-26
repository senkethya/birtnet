import { active, cacheName, key, sha256, source, url, validateRelease, type Asset, type Release } from './release'
import type { Coverage } from '../modules/identification/official'
import { repository } from './assets'

export type Phase = 'checking' | 'downloading' | 'verifying' | 'removing'
export type Problem = 'storage' | 'quota' | 'download' | 'corrupt' | 'unavailable'
export interface Installation {
  coverage?: Coverage
  installed?: Release
  available?: Release
  retained?: boolean
  phase?: Phase
  error?: Problem
  received: number
  total: number
  stored?: boolean
}

export const initialInstall: Installation = { phase: 'checking', received: 0, total: 0 }

export function changed(current: Release, next: Release) {
  return next.files.some(file => !current.files.some(old =>
    old.path === file.path && old.sha256 === file.sha256 && old.bytes === file.bytes))
}

export function remaining(release: Release, verified: Set<string>) {
  return release.files.reduce((sum, file) => sum + (verified.has(file.sha256) ? 0 : file.bytes), 0)
}

export async function verify(cache: Cache, file: Asset) {
  const response = await cache.match(key(file.sha256))
  if (!response) return false
  const bytes = await response.arrayBuffer().catch(() => undefined)
  return !!bytes && bytes.byteLength === file.bytes && await sha256(bytes) === file.sha256
}

function mime(path: string) {
  if (path.endsWith('.wasm')) return 'application/wasm'
  if (path.endsWith('.js') || path.endsWith('.mjs')) return 'text/javascript'
  return 'application/octet-stream'
}

export async function download(cache: Cache, file: Asset, signal: AbortSignal, count: (n: number) => void) {
  const response = await fetch(url(file.path) + '?install', {
    cache: 'no-store', mode: 'same-origin', redirect: 'error', signal,
  })
  if (!response.ok || !response.body) throw new Error('download')
  let bytes = 0
  const body = response.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      bytes += chunk.byteLength
      if (bytes > file.bytes) throw new Error('download')
      count(chunk.byteLength)
      controller.enqueue(chunk)
    },
    flush() {
      if (bytes !== file.bytes) throw new Error('download')
    },
  }), { signal })
  const headers = {
    'Content-Type': mime(file.path),
    'Cross-Origin-Embedder-Policy': 'require-corp',
    'Cross-Origin-Resource-Policy': 'same-origin',
  }
  await cache.put(key(file.sha256), new Response(body, { headers }))
}

export async function checkSpace(total: number) {
  const { usage, quota } = await navigator.storage?.estimate?.() ?? {}
  if (usage !== undefined && quota !== undefined && quota - usage < total) throw new Error('quota')
}

async function onlineRelease(signal: AbortSignal) {
  const response = await fetch(url('ai-release.json'), {
    cache: 'no-store', mode: 'same-origin', redirect: 'error', signal,
  })
  if (!response.ok) throw new Error('unavailable')
  return validateRelease(await response.json())
}

export async function activate(cache: Cache, release: Release, signal: AbortSignal) {
  const data = await repository(source(cache, release), release.protocol).load()
  const present = new Set((await cache.keys()).map(request => request.url))
  if (release.files.some(file => !present.has(key(file.sha256)))) throw new Error('corrupt')
  signal.throwIfAborted()
  // One atomic Cache.put is the only commit point. Until then the old package stays live.
  await cache.put(key('active'), Response.json(release))
  return data.official?.coverage
}

async function exclusive(action: () => Promise<void>) {
  if (navigator.locks) await navigator.locks.request(cacheName, action)
  else await action()
}

export class Installer {
  private state = initialInstall
  private verified = new Set<string>()
  private controller?: AbortController

  constructor(private update: (state: Installation) => void) {}

  private publish(changes: Partial<Installation>) {
    this.state = { ...this.state, ...changes }
    this.update(this.state)
  }

  cancel() {
    this.controller?.abort()
    if (this.state.phase === 'checking') this.controller = undefined
  }

  async inspect() {
    if (this.controller) return
    const task = new AbortController()
    this.controller = task
    this.publish({ phase: 'checking', error: undefined })
    try {
      if (import.meta.env.PROD) await ensureShell()
      const cache = await caches.open(cacheName)
      const pointer = await cache.match(key('active'))
      const local = await active(cache).catch(() => undefined)
      const known = new Set<string>()
      const check = async (release: Release) => {
        for (const file of release.files) {
          task.signal.throwIfAborted()
          if (!known.has(file.sha256) && await verify(cache, file)) known.add(file.sha256)
        }
      }
      if (local) await check(local)
      const data = local && !remaining(local, known)
        ? await repository(source(cache, local), local.protocol).load().catch(() => null) : undefined
      const installed = data ? local : undefined
      const stored = (await cache.keys()).length > 0
      const retained = await navigator.storage?.persisted?.().catch(() => false)
      task.signal.throwIfAborted()
      this.publish({ installed, coverage: data?.official?.coverage, retained, stored, available: undefined })
      const available = navigator.onLine
        ? await onlineRelease(AbortSignal.any([task.signal, AbortSignal.timeout(12000)])).catch(() => undefined)
        : undefined
      if (available) await check(available)
      if (task.signal.aborted) return
      this.verified = known
      this.publish({
        installed, available, phase: undefined, received: 0,
        total: available ? remaining(available, known) : 0,
        error: installed ? undefined : pointer ? 'corrupt' : !available ? 'unavailable' : undefined,
      })
    } catch {
      if (!task.signal.aborted) this.publish({ phase: undefined, installed: undefined, available: undefined, error: 'storage' })
    } finally {
      if (this.controller === task) this.controller = undefined
    }
  }

  async install() {
    const release = this.state.available
    if (this.controller || !release) return
    const task = new AbortController()
    this.controller = task
    const { signal } = task
    this.publish({ phase: 'downloading', error: undefined, received: 0 })
    try {
      await exclusive(async () => {
        const cache = await caches.open(cacheName)
        const retained = await navigator.storage?.persist?.().catch(() => false)
        this.publish({ retained })
        await checkSpace(this.state.total)
        let received = 0
        for (const file of release.files) {
          signal.throwIfAborted()
          if (await verify(cache, file)) {
            this.verified.add(file.sha256)
            continue
          }
          if (this.verified.has(file.sha256)) {
            this.verified.delete(file.sha256)
            throw new Error('corrupt')
          }
          this.publish({ phase: 'downloading' })
          await download(cache, file, signal, n => {
            received += n
            this.publish({ received })
          })
          this.publish({ phase: 'verifying', stored: true })
          if (!await verify(cache, file)) {
            await cache.delete(key(file.sha256))
            throw new Error('corrupt')
          }
          this.verified.add(file.sha256)
        }
        this.publish({ phase: 'verifying' })
        const coverage = await activate(cache, release, signal)
        const keep = new Set([key('active'), ...release.files.map(file => key(file.sha256))])
        for (const request of await cache.keys().catch(() => [])) {
          if (!keep.has(request.url)) await cache.delete(request).catch(() => false)
        }
        this.publish({ installed: release, coverage, stored: true, total: 0, phase: undefined })
      })
    } catch (error) {
      const reason = error instanceof Error ? error : new Error()
      const problem = reason.name === 'QuotaExceededError' || reason.message === 'quota' ? 'quota'
        : ['UnknownError', 'SecurityError', 'InvalidStateError'].includes(reason.name) ? 'storage'
        : reason.message === 'corrupt' || this.state.phase === 'verifying' ? 'corrupt' : 'download'
      this.publish({ phase: undefined, received: 0, total: remaining(release, this.verified),
        error: signal.aborted ? undefined : problem })
    } finally {
      this.controller = undefined
    }
  }

  async remove() {
    if (this.controller) return
    this.controller = new AbortController()
    this.publish({ phase: 'removing' })
    try {
      await exclusive(async () => { await caches.delete(cacheName) })
      this.verified.clear()
      const available = this.state.available
      this.publish({ installed: undefined, coverage: undefined, stored: false, phase: undefined, received: 0,
        total: available ? remaining(available, this.verified) : 0, error: available ? undefined : 'unavailable' })
    } catch {
      this.publish({ phase: undefined, error: 'storage' })
    } finally {
      this.controller = undefined
    }
  }
}

async function ensureShell() {
  if (!navigator.serviceWorker.controller) await navigator.serviceWorker.register(url('sw.js'))
  else if (navigator.onLine) void navigator.serviceWorker.register(url('sw.js')).catch(() => undefined)
  if (!navigator.serviceWorker.controller) {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(reject, 15000)
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        clearTimeout(timer)
        resolve()
      }, { once: true })
    })
  }
  const controller = navigator.serviceWorker.controller
  if (!controller) throw new Error('storage')
  await new Promise<void>((resolve, reject) => {
    const channel = new MessageChannel()
    const timer = setTimeout(reject, 15000)
    channel.port1.onmessage = event => {
      clearTimeout(timer)
      channel.port1.close()
      if (event.data === true) resolve()
      else reject(new Error('storage'))
    }
    controller.postMessage('check-shell', [channel.port2])
  })
}
