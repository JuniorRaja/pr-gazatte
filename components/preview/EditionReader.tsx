'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { track } from '@/lib/analytics'

export type StoryKey = 'story' | 'career' | 'tech' | 'lab' | 'hobbies' | 'photos' | 'travel' | 'books'

export const STORY_ORDER: { key: StoryKey; page: string; title: string }[] = [
  { key: 'story', page: 'P.1', title: "The Editor's Letter" },
  { key: 'career', page: 'P.2', title: 'Career Beat' },
  { key: 'tech', page: 'P.2', title: 'The Stack Report' },
  { key: 'lab', page: 'P.3', title: 'Lab Report' },
  { key: 'hobbies', page: 'P.4', title: 'Off-Duty' },
  { key: 'photos', page: 'P.5', title: 'Photo Desk' },
  { key: 'travel', page: 'P.5', title: 'Travel Dispatches' },
  { key: 'books', page: 'P.5', title: 'Books' },
]

const isKey = (v: string | null): v is StoryKey => !!v && STORY_ORDER.some(s => s.key === v)

/**
 * The inside pages. Every full section is already on the page (hidden).
 * A "Read the full story" link with data-read opens one as a page turn over
 * the short front page. The URL carries ?read=<key>, so a page can be shared
 * and the browser back button closes it.
 */
export default function EditionReader({ pages }: { pages: Record<StoryKey, ReactNode> }) {
  const [open, setOpen] = useState<StoryKey | null>(null)
  const scroller = useRef<HTMLDivElement>(null)

  const show = useCallback((key: StoryKey | null, push = true) => {
    setOpen(key)
    if (push) {
      const url = new URL(window.location.href)
      if (key) url.searchParams.set('read', key)
      else url.searchParams.delete('read')
      history.pushState({ read: key }, '', url)
    }
    if (key) track('story_open', { story: key })
  }, [])

  // Open from the URL on first load, and follow the back button.
  useEffect(() => {
    const fromUrl = () => {
      const v = new URL(window.location.href).searchParams.get('read')
      setOpen(isKey(v) ? v : null)
    }
    fromUrl()
    window.addEventListener('popstate', fromUrl)
    return () => window.removeEventListener('popstate', fromUrl)
  }, [])

  // Any link with data-read on the page opens that story.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest?.('[data-read]')
      if (!a) return
      const key = a.getAttribute('data-read')
      if (!isKey(key)) return
      e.preventDefault()
      show(key)
    }
    // A mouse press focuses the link, and the flyover scrolls focused links into
    // view. That moves the sheet before the click lands. Skip focus on press.
    const onDown = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest?.('[data-read]')) e.preventDefault()
    }
    document.addEventListener('click', onClick)
    document.addEventListener('mousedown', onDown)
    return () => {
      document.removeEventListener('click', onClick)
      document.removeEventListener('mousedown', onDown)
    }
  }, [show])

  // Lock the front page while a story is open. Esc closes.
  useEffect(() => {
    const html = document.documentElement
    if (!open) return
    html.classList.add('er-locked')
    const el = scroller.current
    if (el) {
      // Replay the page-turn each time a story opens.
      el.classList.remove('er-turn')
      void el.offsetWidth
      el.classList.add('er-turn')
      el.scrollTo({ top: 0 })
    }
    scroller.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') show(null)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      html.classList.remove('er-locked')
      window.removeEventListener('keydown', onKey)
    }
  }, [open, show])

  const idx = open ? STORY_ORDER.findIndex(s => s.key === open) : -1
  const cur = idx >= 0 ? STORY_ORDER[idx] : null
  const next = idx >= 0 ? STORY_ORDER[(idx + 1) % STORY_ORDER.length] : null

  const toContact = () => {
    show(null)
    track('story_contact', { story: open ?? '' })
    setTimeout(() => {
      const a = document.createElement('a')
      a.href = '#sum-contact'
      document.body.appendChild(a)
      a.click()
      a.remove()
    }, 80)
  }

  return (
    <div className={`er-root${open ? ' er-open' : ''}`} aria-hidden={!open}>
      <div className="er-shade" onClick={() => show(null)} />
      <div
        ref={scroller}
        className="er-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={cur ? `${cur.title}, full story` : undefined}
        tabIndex={-1}
      >
        <div className="er-bar">
          <button type="button" className="er-btn" onClick={() => show(null)}>
            ← Front page
          </button>
          <span className="er-where">
            {cur && (
              <>
                <b>{cur.page}</b> · {cur.title}
              </>
            )}
          </span>
          {next && (
            <button type="button" className="er-btn er-next" onClick={() => show(next.key)}>
              <span className="er-hide-sm">Next: </span>
              {next.title} →
            </button>
          )}
        </div>

        {STORY_ORDER.map(s => (
          <div key={s.key} hidden={open !== s.key}>
            {pages[s.key]}
          </div>
        ))}

        <div className="er-end">
          <div className="er-end-rule">◆ &nbsp; End of story &nbsp; ◆</div>
          <p className="er-end-line">Something here made you curious? That&apos;s the whole point of this paper.</p>
          <div className="er-end-btns">
            <button type="button" className="er-cta" onClick={toContact}>
              Write to the Editor →
            </button>
            {next && (
              <button type="button" className="er-btn" onClick={() => show(next.key)}>
                Turn the page: {next.title} →
              </button>
            )}
            <button type="button" className="er-btn" onClick={() => show(null)}>
              ← Back to the front page
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
