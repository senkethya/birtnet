/* global self, caches, fetch, URL, Response */
// Build injects only the app shell and directory. AI downloads require approval in Identify.
const shell = 'birdnet-shell-__VERSION__'
const files = /*FILES*/[]
const root = self.registration.scope

async function ensureShell() {
  const cache = await caches.open(shell)
  const present = new Set((await cache.keys()).map(request => request.url))
  const missing = files.map(file => new URL(file, root).href).filter(url => !present.has(url))
  if (missing.length) await cache.addAll(missing)
}

self.addEventListener('install', event => event.waitUntil(ensureShell()))
self.addEventListener('message', event => {
  if (event.data === 'check-shell') {
    event.waitUntil(ensureShell().then(() => event.ports[0].postMessage(true),
      () => event.ports[0].postMessage(false)))
  }
})

async function activate() {
  for (const name of await caches.keys()) {
    if (name.startsWith('birdnet-shell-') && name !== shell) await caches.delete(name)
  }
  await self.clients.claim()
}
self.addEventListener('activate', event => event.waitUntil(activate()))

async function runtimeFile(path) {
  const cache = await caches.open('birdnet-ai-v1')
  const pointer = await cache.match(new URL('_ai/active', root))
  if (!pointer) return Response.error()
  const { files } = await pointer.json()
  // A compatible installed worker remains usable while a replacement is pending.
  const file = files.find(item => item.path === path ||
    (path.startsWith('assets/identify.worker-') && item.path.startsWith('assets/identify.worker-')))
  if (!file) return Response.error()
  return await cache.match(new URL('_ai/' + file.sha256, root)) || Response.error()
}

self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET' || !request.url.startsWith(root)) return
  const path = request.url.slice(root.length).split('?')[0] || 'index.html'
  if (files.includes(path)) {
    event.respondWith(caches.open(shell).then(async cache =>
      await cache.match(new URL(path, root)) || fetch(request)))
  } else if (/^assets\/(identify\.worker-|ort-wasm-)/.test(path) && !request.url.endsWith('?install')) {
    event.respondWith(runtimeFile(path))
  }
})
