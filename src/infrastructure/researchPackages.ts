import { loadMorphology } from './morphology'
import type { ResearchData } from './research'
import { activate, backup, loadStage, parseBackup, storageKey } from './traitDrafts'

type Package = 'v06' | 'v061' | 'expanded'
const cacheName = 'birdnet-research-packages-v1'
const path = (key: Package) => '/_research/saved/' + key

export async function storePackage(key: Package, content: Blob | string) {
  const cache = await caches.open(cacheName)
  await cache.put(path(key), new Response(content))
}

async function saved(key: Package) {
  try { return await (await caches.open(cacheName)).match(path(key)) }
  catch { return undefined }
}

export async function restoreMorphology(base: ResearchData, key: 'v06' | 'v061') {
  const response = await saved(key)
  if (response) {
    try {
      const pack = await loadMorphology(await response.blob(), base)
      if (pack.version === (key === 'v06' ? 'V06.3' : 'V06.1')) return pack
    } catch { /* Retry stale V06.3 from the local development package. */ }
  }
  if (key === 'v061') return
  const local = await fetch('/_research/v063.json', { mode: 'same-origin', redirect: 'error', cache: 'no-store' })
  if (!local.ok) return
  const file = await local.blob()
  const pack = await loadMorphology(file, base)
  if (pack.version !== 'V06.3') return
  await storePackage(key, file).catch(() => undefined)
  return pack
}

export async function restoreExpanded(base: ResearchData) {
  const response = await saved('expanded')
  if (!response) return
  const seed = await loadStage(base)
  const raw = localStorage.getItem(storageKey(seed))
  const snapshot = raw === null ? backup(seed, {}) : parseBackup(raw, seed, base)
  return activate(await response.text(), base, seed, snapshot)
}
