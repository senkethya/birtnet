import { useEffect, useMemo, useState } from 'react'
import type { Bird } from '../modules/bird/catalogue'
import { checkUnit, dimensions } from '../modules/identification/service'
import { treeRanking, type Label, type Mapping, type Package, type Ranking } from '../modules/identification/treeResearch'
import { legacyHashes as hashes, revision, sha256 } from './release'

async function load() {
  const [metadata, binary] = await Promise.all(['official.json','official.f32'].map(name => fetch('/_research/tree/' + name)))
  const pack: Package = await metadata.json()
  const bytes = await binary.arrayBuffer()
  if (pack.model !== revision || pack.rows.length * dimensions * 4 !== bytes.byteLength ||
      await sha256(new TextEncoder().encode(JSON.stringify(pack)).buffer) !== hashes['official.json'] ||
      await sha256(bytes) !== hashes['official.f32']) throw Error('Incompatible R12 assets')
  return { pack, vectors: new Float32Array(bytes) }
}

export const frozenPins = {
  mapping:'b112d57ed8799a553b92bc2760e4ab158bdc7df9cef77a3e372475c6920cf303',
  embeddings:'df4e169ce6b2a8cd5dbda7768e53ea7a3014a3b64baa91c5cdd6120412443d89',
}

async function loadFrozen() {
  const [metadata, bytes] = await Promise.all(['json','f32'].map(async ext => {
    const response = await fetch('/_research/tree/baseline.' + ext)
    if (!response.ok) throw Error('R15.5 unavailable')
    return response.arrayBuffer()
  }))
  if (await sha256(metadata) !== frozenPins.mapping || await sha256(bytes) !== frozenPins.embeddings)
    throw Error('R15.5 checksum mismatch')
  const pack: Package = JSON.parse(new TextDecoder().decode(metadata))
  if (pack.model !== revision || pack.rows.length * dimensions * 4 !== bytes.byteLength)
    throw Error('Incompatible R15.5 package')
  return { pack, vectors:new Float32Array(bytes) }
}

type GlobalState = { image?: Float32Array, dimension?: number, ranking?: Ranking, failed?: boolean }
export function useTree(image: Float32Array | undefined, global: boolean, frozen = false) {
  const [packages,setPackages] = useState<Record<string, Awaited<ReturnType<typeof load>> | null>>({})
  const key = frozen ? 'baseline' : 'original'
  const assets = packages[key]
  const [state, setState] = useState<GlobalState>({})
  useEffect(() => {
    if (!image || assets !== undefined) return
    let active = true
    const request = frozen ? loadFrozen() : load()
    request.catch(() => null).then(data => {
      if (active) setPackages(previous => ({ ...previous, [key]:data }))
    })
    return () => { active = false }
  }, [image, assets, frozen, key])
  const scores = useMemo(() => {
    if (!assets || !image) return
    checkUnit(image)
    const { pack, vectors } = assets
    return new Map(pack.rows.map((r,i) => {
      let dot = 0
      for (let j=0; j<dimensions; j++) dot += image[j] * vectors[i*dimensions+j]
      return [r.id, dot]
    }))
  }, [image, assets])
  const cached = state.image === image ? state.ranking : undefined
  useEffect(() => {
    if (!global || !assets || !image || cached) return
    const worker = new Worker(new URL('./tree.global.worker.ts', import.meta.url), { type:'module' })
    worker.onmessage = ({data}) => setState({ image, ...data })
    worker.onerror = () => setState({ image, failed:true })
    worker.postMessage({ image, pack: assets.pack })
    return () => worker.terminate()
  }, [assets, image, global, cached])
  return { pack: assets?.pack, scores, cached, failed: assets === null || (global && state.image === image && state.failed),
    dimension: state.image === image && state.dimension }
}

export function localTree(rows: Mapping[], scores: Map<string,number>, birds: ReadonlyMap<string,Bird>, scale: number) {
  const labels: Label[] = rows.map(r => [r.lineage, birds.get(r.id)?.englishName ?? ''])
  return treeRanking(Float64Array.from(rows, r => scores.get(r.id)!), labels, rows, scale)
}
