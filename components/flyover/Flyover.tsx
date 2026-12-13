'use client'

import { useLayoutEffect, useRef, type ReactNode } from 'react'
import './flyover.css'

/**
 * Client island for the 3D flyover. The sheet's children are the real
 * Gazette sections (server-rendered), so the page stays plain readable HTML.
 * Three.js and the engine load after hydration.
 */
export default function Flyover({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    let alive = true
    let destroy: (() => void) | undefined
    ;(async () => {
      const [THREE, { createFlyover }] = await Promise.all([import('three'), import('./engine.js')])
      if (!alive || !rootRef.current) return
      const fly = createFlyover({ root: rootRef.current, THREE, homeHref: '/' })
      destroy = () => fly.destroy()
    })()
    return () => {
      alive = false
      destroy?.()
    }
  }, [])

  return (
    <div ref={rootRef} className="fly">
      <canvas className="fly-world" aria-hidden="true" />
      <div className="fly-stage">
        <div className="fly-plate">
          <div className="fly-bed" aria-hidden="true" />
          <article className="fly-sheet">{children}</article>
          <div className="fly-type" aria-hidden="true" />
        </div>
      </div>
      <div className="fly-spacer" aria-hidden="true" />
    </div>
  )
}
