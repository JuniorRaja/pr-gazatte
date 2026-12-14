import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Page Not Found',
  robots: { index: false },
}

const label = {
  fontFamily: '"Barlow Condensed", sans-serif',
  fontSize: '11px',
  letterSpacing: '.15em',
  textTransform: 'uppercase',
} as const

export default function NotFound() {
  return (
    <main style={{ minHeight: '80vh', display: 'grid', placeItems: 'center', padding: 'clamp(32px, 8vw, 96px) 20px' }}>
      <div style={{ maxWidth: '640px', width: '100%', textAlign: 'center' }}>
        <p style={{ ...label, color: 'var(--accent)', borderBottom: '1px solid var(--accent)', paddingBottom: '6px', margin: '0 0 28px' }}>
          Correction · Error 404
        </p>
        <h1 style={{ fontFamily: '"Bodoni Moda", serif', fontSize: 'clamp(40px, 9vw, 88px)', fontWeight: 900, lineHeight: 0.95, letterSpacing: '-0.03em', color: 'var(--fg)', margin: '0 0 24px' }}>
          Stop the presses.
        </h1>
        <p style={{ fontFamily: '"Source Serif 4", serif', fontSize: 'clamp(17px, 2.4vw, 20px)', fontStyle: 'italic', lineHeight: 1.5, color: 'var(--fg)', margin: '0 0 32px' }}>
          This page was never printed. The link may be old, or the typesetter had a long night.
        </p>
        <div style={{ borderTop: '2px solid var(--fg)', borderBottom: '1px solid var(--fg)', padding: '14px 0', display: 'flex', justifyContent: 'center', gap: '28px', flexWrap: 'wrap' }}>
          <Link href="/" style={{ ...label, fontSize: '13px', fontWeight: 700, color: 'var(--fg)', textDecoration: 'none' }}>
            ← Today&apos;s edition
          </Link>
          <Link href="/flat" style={{ ...label, fontSize: '13px', fontWeight: 700, color: 'var(--fg)', textDecoration: 'none' }}>
            Read it flat →
          </Link>
        </div>
      </div>
    </main>
  )
}
