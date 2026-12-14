import Link from 'next/link'
import './edition-bar.css'

/** The edition toolbar on the flat page, so readers can go back to the 3D paper. */
export default function FlatBar() {
  return (
    <nav className="fly-hud" aria-label="Edition">
      <div className="fly-hud-row">
        <span className="fly-hud-brand">The PR Gazette · Flat Edition</span>
      </div>
      <div className="fly-hud-row fly-hud-btns">
        <Link href="/">← Read it in 3D</Link>
      </div>
    </nav>
  )
}
