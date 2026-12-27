import { lazy, Suspense, type ReactNode } from 'react'
import type { Copy } from './Directory'

const Editorial = import.meta.env.DEV ? lazy(() => import('./Editorial')) : null

export function Preview({ t, id, compact, children }: {
  t:Copy, id?:string, compact?:boolean, children?:ReactNode
}) {
  if (!Editorial || typeof window === 'undefined') return children
  return <Suspense fallback={children ?? <p>{t.loadingBirds}</p>}>
    <Editorial t={t} id={id} compact={compact}/>
  </Suspense>
}
