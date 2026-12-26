import { afterEach, expect, test, vi } from 'vitest'
import { Runtime, initial, type State } from '../src/app/runtime'
import type { Response } from '../src/infrastructure/identify.worker'

function fixture() {
  vi.stubGlobal('window', globalThis)
  const workers: Worker[] = []
  let state: State = initial
  function create() {
    const worker = { postMessage: vi.fn(), terminate: vi.fn() } as unknown as Worker
    workers.push(worker)
    return worker
  }
  function reply(data: Response, worker = workers.at(-1)!) {
    worker.onmessage?.(new MessageEvent('message', { data }))
  }
  const runtime = new Runtime(next => { state = next }, create)
  return { runtime, workers, reply, current: () => state }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

test('one model load, recoverable photo errors and cancellation discard stale replies', () => {
  const { runtime, workers, reply, current } = fixture()
  runtime.load('wasm')
  runtime.load('wasm')
  expect(workers.length).toBe(1)
  reply({ type: 'ready' })
  runtime.identify(new File([], 'test'))
  reply({ type: 'error', reason: 'photo' })
  expect(current()).toMatchObject({ status: 'ready', error: 'photo' })
  runtime.identify(new File([], 'second'))
  expect(workers[0].postMessage).toHaveBeenCalledTimes(3)
  runtime.reset()
  reply({ type: 'ready' })
  expect(current()).toEqual(initial)
  expect(workers[0].terminate).toHaveBeenCalledOnce()
})

test('WebGPU failure retries pending photo once on a fresh WASM worker', () => {
  const { runtime, workers, reply, current } = fixture()
  runtime.load('webgpu')
  reply({ type: 'ready' })
  const file = new File([], 'test')
  const crop = { x: 2, y: 5, width: 111, height: 85 }
  runtime.identify(file, true, crop)
  reply({ type: 'error', reason: 'runtime' })
  expect(current()).toMatchObject({ status: 'retrying', provider: 'wasm' })
  reply({ type: 'ready' })
  expect(workers[1].postMessage).toHaveBeenLastCalledWith({ type: 'identify', file, includePotential: true, crop, official: false })
  reply({ type: 'error', reason: 'runtime' })
  expect(current()).toMatchObject({ status: 'idle', error: 'runtime' })
  expect(workers).toHaveLength(2)
})

test('asset mismatch stops loading and a hung runtime can retry', () => {
  vi.useFakeTimers()
  const { runtime, workers, reply, current } = fixture()
  runtime.load('webgpu')
  reply({ type: 'error', reason: 'assets' })
  expect(current().error).toBe('assets')
  expect(workers).toHaveLength(1)
  runtime.load('wasm')
  vi.advanceTimersByTime(120000)
  expect(current().error).toBe('runtime')
  expect(workers[1].terminate).toHaveBeenCalledOnce()
})

test('first request initializes once, queues its crop and reuses the ready worker', () => {
  const { runtime, workers, reply } = fixture()
  const file = new File([], 'first')
  const crop = { x: 0, y: 17, width: 100, height: 80 }
  runtime.identify(file, true, crop)
  runtime.identify(new File([], 'duplicate'))
  expect(workers).toHaveLength(1)
  expect(workers[0].postMessage).toHaveBeenCalledOnce()
  reply({ type: 'ready' })
  expect(workers[0].postMessage).toHaveBeenLastCalledWith({ type: 'identify', file, includePotential: true, crop, official: false })
  reply({ type: 'result', matches: [], inferenceMs: 10, totalMs: 20 })
  runtime.identify(file)
  expect(workers).toHaveLength(1)
  expect(workers[0].postMessage).toHaveBeenCalledTimes(3)
  runtime.reset()
})
