const headlines = [
  "Builds Systems. Scales Teams. Ships Products.",
  "Debugs Code. Debugs Teams. Debugs Everything.",
  "Firefighter. Code Writer. Team Builder.",
  "Five Years Coding. Two Years Leading. Forever Learning.",
  "Trainee to PM. Coder to Leader. Maker to Manager.",
]

// Server-rendered, one headline per day: the page is rebuilt daily (revalidate), so server and browser always agree
export default function RandomHeadline() {
  const day = Math.floor(Date.now() / 86_400_000)
  const headline = headlines[day % headlines.length]
  const parts = headline.split('. ')
  const lastPart = parts.pop()
  const firstParts = parts.length > 0 ? parts.join('. ') + '.' : ''

  return (
    <h1 style={{ fontFamily: '"Bodoni Moda", serif', fontSize: 'clamp(24px, 5.5vw, 54px)', fontWeight: 900, lineHeight: 1.0, letterSpacing: '-0.02em', color: 'var(--fg)', margin: '0 0 16px', borderBottom: '2px solid var(--fg)', paddingBottom: '16px' }}>
      {/* Fixed name inside the H1 so name searches match the main heading every day */}
      <span style={{ display: 'block', fontFamily: '"Barlow Condensed", sans-serif', fontSize: 'clamp(12px, 1.4vw, 15px)', fontWeight: 600, letterSpacing: '0.18em', textTransform: 'uppercase', lineHeight: 1.2, marginBottom: '10px' }}>
        Prasanna Rajendran
      </span>
      {firstParts && <>{firstParts}<br /></>}
      <span style={{ color: 'var(--accent)' }}>{lastPart}</span>
    </h1>
  )
}
