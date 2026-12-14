'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { track } from '@/lib/analytics'

const BODY_LINES = [
  'Somewhere in Chennai, a man named PR made a newspaper about himself.',
  'You\'re holding the first edition.',
  'He made this. For you.',
]

export default function NewsSplash() {
  const [visible, setVisible] = useState(false)
  const [exiting, setExiting] = useState(false)
  const exitingRef = useRef(false)
  const clothRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    let didLock = false
    try {
      if (!localStorage.getItem('prg-intro')) {
        setVisible(true)
        localStorage.setItem('prg-intro', '1')
        document.body.style.overflow = 'hidden'
        didLock = true
      }
    } catch {}
    // Always remove the pre-hydration CSS blocker set by the inline <script>
    document.documentElement.removeAttribute('data-splash')
    return () => {
      if (didLock) document.body.style.overflow = ''
    }
  }, [])

  // The cloth uses the npm three that the flyover also loads, so it is fetched once
  useEffect(() => {
    if (!visible) return
    let alive = true
    let stop: (() => void) | undefined
    ;(async () => {
      const [THREE, { startCloth }] = await Promise.all([import('three'), import('./wovenCloth.js')])
      if (!alive || !clothRef.current) return
      try {
        stop = startCloth(clothRef.current, THREE)
      } catch (err) {
        console.warn('[splash] cloth unavailable', err)
      }
    })()
    return () => {
      alive = false
      stop?.()
    }
  }, [visible])

  const dismiss = useCallback((method: 'button' | 'backdrop' | 'escape' = 'backdrop') => {
    if (exitingRef.current) return
    exitingRef.current = true
    track('splash_dismiss', { method })
    setExiting(true)
    setTimeout(() => {
      setVisible(false)
      document.body.style.overflow = ''
    }, 620)
  }, [])

  useEffect(() => {
    if (!visible) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismiss('escape')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [visible, dismiss])

  if (!visible) return null

  return (
    <div
      className={`splash-root${exiting ? ' splash-exit' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to The PR Gazette"
      onClick={() => dismiss('backdrop')}
    >
      <div className="splash-cloth" aria-hidden="true">
        <canvas ref={clothRef} />
      </div>

      <div className="splash-card">
        <h1 className="sr-only">THE PR GAZETTE</h1>
        <p className="splash-edition">◆ &nbsp; Delivered This Morning &nbsp; ◆</p>

        <div className="splash-body">
          {BODY_LINES.map((line, i) => (
            <p
              key={i}
              className="splash-line"
              style={{ animationDelay: `${750 + i * 175}ms` }}
            >
              {line}
            </p>
          ))}
        </div>

        <button
          className="splash-cta"
          onClick={(e) => { e.stopPropagation(); dismiss('button') }}
          aria-label="Enter The PR Gazette"
        >
          Open it &rarr;
        </button>

        <p className="splash-hint">
          <kbd>Esc</kbd> or click anywhere to enter
        </p>
      </div>
    </div>
  )
}
