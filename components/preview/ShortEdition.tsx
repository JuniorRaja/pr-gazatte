import { Suspense, type ReactNode } from 'react'
import Image from 'next/image'
import NpImage from '@/components/NpImage'
import WeatherWidget from '@/components/WeatherWidget'
import MastheadDate from '@/components/MastheadDate'
import { stocks } from '@/content/skills.mdx'
import { projects, services } from '@/content/lab.mdx'
import { columns } from '@/content/hobbies.mdx'
import { countries, upcomingCountries } from '@/content/travel'
import { currentlyReading } from '@/content/books.mdx'
import { albums } from '@/content/photoAlbums'
import { albumThumbnail } from '@/utils/cdn'
import type { StoryKey } from './EditionReader'

/* ── Shared bits ─────────────────────────────────────────── */

function ReadMore({ to, children = 'Read the full story' }: { to: StoryKey; children?: ReactNode }) {
  return (
    <a href={`?read=${to}`} data-read={to} className="se-more">
      {children} <span aria-hidden="true">→</span>
    </a>
  )
}

function Flag({ left, right }: { left: string; right?: string }) {
  return (
    <div className="se-flag section-padding-x">
      <span>{left}</span>
      {right && <span className="se-flag-r">{right}</span>}
    </div>
  )
}

function Kicker({ children, color }: { children: ReactNode; color?: string }) {
  return (
    <div className="se-kicker" style={color ? { color, borderColor: color } : undefined}>
      {children}
    </div>
  )
}

const DAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']
const MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER']

/* ── P.1 Front page ──────────────────────────────────────── */

const inside = [
  { p: '2', hed: 'Promoted to manager. Git blame still points to me.', href: '#sum-work' },
  { p: '3', hed: "The password manager I built because I didn't trust yours.", href: '#sum-lab' },
  { p: '4', hed: 'Why a project manager commissions his own perfume.', href: '#sum-offduty' },
  { p: '5', hed: 'Nine countries, five albums, one phone camera.', href: '#sum-dispatches' },
  { p: '6', hed: 'Wanted: good conversations. Apply within.', href: '#sum-contact' },
]

export function FrontPage() {
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }))
  const dateStr = `${DAYS[now.getDay()]}, ${MONTHS[now.getMonth()]} ${now.getDate()}, ${now.getFullYear()}`

  return (
    <header id="sum-front" className="se-front">
      <div className="se-mast section-padding-x">
        <div className="se-mast-title">THE PR GAZETTE</div>
        <div className="se-mast-tag" id="masthead-tagline">◆ &nbsp; Independent · Opinionated · Occasionally Correct &nbsp; ◆</div>
        <div className="se-mast-meta">
          <div>
            <b><MastheadDate serverDate={dateStr} /></b>
            <div>Vol. PR · No. 1 · Short Edition</div>
          </div>
          <Suspense fallback={<span>Chennai</span>}>
            <WeatherWidget />
          </Suspense>
        </div>
      </div>
      <div className="se-rule-red" />
      <div className="se-rule" />

      <div className="se-lead">
        <div className="se-lead-hed section-padding-x">
          <Kicker>Lead Story · Chennai</Kicker>
          <h1 className="se-hed-xl">
            By Day, He Moves Real Money.
            <br />
            <span className="se-red">By Night, He Ships Experiments.</span>
          </h1>
        </div>
        <div className="se-lead-story section-padding-x">
          <p className="se-lede drop-cap">
            Seven-plus years ago I started writing lending software at a Chennai fintech. Today I lead the
            team that keeps it running. After hours I build my own tools and run my own servers. On weekends
            I hunt every ₹5 coin India ever minted.
          </p>
          <p className="se-pull">&ldquo;Same operating system, different tabs.&rdquo;</p>
          <div className="se-cta-row">
            <a href="#sum-contact" className="se-cta">Write to the Editor →</a>
            <span className="se-status">
              <i /> Open to a good conversation
            </span>
          </div>
          <div className="se-lead-foot">
            <ReadMore to="story">Read the Editor&apos;s letter</ReadMore>
            <span className="se-meta">3 min read · p.1</span>
          </div>
        </div>

        <div className="se-lead-photo">
          <Image
            src="/pr-masthead-still-profes.webp"
            alt="Prasanna Rajendran"
            fill
            priority
            sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 34vw"
            style={{ objectFit: 'cover', objectPosition: 'center 20%', filter: 'grayscale(0.9) sepia(0.45) contrast(1.1) brightness(0.85)' }}
          />
          <span className="se-photo-cap">Prasanna Rajendran · The Editor · Chennai</span>
        </div>

        <nav className="se-inside section-padding-x section-padding-y" aria-label="Inside this edition">
          <Kicker>Inside Today</Kicker>
          {inside.map(i => (
            <a key={i.p} href={i.href} className="se-inside-row">
              <span className="se-inside-p">p.{i.p}</span>
              <span className="se-inside-hed">{i.hed}</span>
            </a>
          ))}
          <div className="se-facts">
            <div><span>Years in fintech</span><b>7+</b></div>
            <div><span>Engineers led</span><b>8</b></div>
            <div><span>Things self-hosted</span><b>{services.length}</b></div>
            <div><span>Countries</span><b>{countries.length}</b></div>
          </div>
          <div className="se-wire">
            <div><span>Filed from</span><b>Chennai · IST</b></div>
            <div><span>Speaks</span><b>English, Tamil, Hindi, Telugu</b></div>
            <div><span>Best wire</span><b>hello@prasannar.com</b></div>
          </div>
        </nav>
      </div>
    </header>
  )
}

/* ── P.2 The Work ────────────────────────────────────────── */

const ladder = [
  ['2019', 'Engineer'],
  ['2021', 'Senior'],
  ['2021', 'Asst. PM'],
  ['2023', 'Deputy PM'],
  ['2025', 'PM'],
]

export function TheWork() {
  const blue = stocks.filter(s => s.level === 'Expert').slice(0, 4)
  const ipo = stocks.filter(s => s.level === 'Learning').slice(0, 3)
  return (
    <section id="sum-work" className="se-sec">
      <Flag left="P.2 · Business & Markets" right="The Work" />
      <div className="se-two">
        <article className="se-col section-padding-x section-padding-y">
          <Kicker color="#D4A500">Career Beat</Kicker>
          <h2 className="se-hed">Promoted to Manager. <span className="se-red">Git Blame Still Points to Me.</span></h2>
          <p className="se-body">
            Five titles at one fintech. The titles say management. The days are still architecture calls,
            production debugging and backend code.
          </p>
          <ol className="se-ladder">
            {ladder.map(([y, t], i) => (
              <li key={i} className={i === ladder.length - 1 ? 'on' : ''}>
                <b>{y}</b>
                <span>{t}</span>
              </li>
            ))}
          </ol>
          <div className="se-stats">
            <div><b>7+</b><span>Years, one fintech</span></div>
            <div><b>8</b><span>Engineers led</span></div>
            <div><b>6+</b><span>Certifications</span></div>
          </div>
          <ReadMore to="career" />
        </article>

        <article className="se-col section-padding-x section-padding-y">
          <Kicker color="#EC008C">The Stack Report</Kicker>
          <h2 className="se-hed">Deep Over Broad. <span className="se-red">Currently Undervalued.</span></h2>
          <div className="se-tape">
            <div className="se-tape-h">Blue chips</div>
            {blue.map(s => (
              <div key={s.sym} className="se-tape-row">
                <b>{s.sym}</b>
                <span>{s.name}</span>
                <em className="up">▲ {s.pctChg.toFixed(2)}%</em>
              </div>
            ))}
            <div className="se-tape-h">New listings · learning now</div>
            {ipo.map(s => (
              <div key={s.sym} className="se-tape-row">
                <b>{s.sym}</b>
                <span>{s.name}</span>
                <em className="up">▲ {s.pctChg.toFixed(2)}%</em>
              </div>
            ))}
          </div>
          <ReadMore to="tech">See all {stocks.length} listings</ReadMore>
        </article>
      </div>
    </section>
  )
}

/* ── P.3 The Lab ─────────────────────────────────────────── */

export function TheLab() {
  const hush = projects[0]
  const bench = projects.slice(1, 3)
  return (
    <section id="sum-lab" className="se-sec">
      <Flag left="P.3 · Lab Report" right="Self-hosting · Side projects" />
      <div className="se-lab section-padding-x section-padding-y">
        <div>
          <Kicker>Built by One</Kicker>
          <h2 className="se-hed-lg">No Agency. No Team. <span className="se-red">Just a Terminal.</span></h2>
          <div className="se-feature">
            <div className="se-feature-top">
              <b>{hush.name}</b>
              <span className="se-badge" style={{ background: hush.statusColor }}>{hush.status}</span>
            </div>
            <p className="se-body">
              A zero-knowledge password manager. I built it because trusting a SaaS with my secrets felt like
              a contradiction.
            </p>
            <div className="se-links">
              {hush.links.map(l => (
                <a key={l.href} href={l.href} target="_blank" rel="noreferrer">{l.label} ↗</a>
              ))}
            </div>
          </div>
        </div>
        <div className="se-lab-side">
          <div className="se-mini-h">Also on the bench</div>
          {bench.map(p => (
            <div key={p.name} className="se-bench">
              <b>{p.name}</b>
              <span className="se-badge" style={{ background: p.statusColor }}>{p.status}</span>
              <div>{p.subtitle}</div>
            </div>
          ))}
          <div className="se-mini-h">Running on my own server, right now</div>
          <div className="se-chips">
            {services.map(s => <span key={s.name}>▶ {s.name}</span>)}
          </div>
          <ReadMore to="lab" />
        </div>
      </div>
    </section>
  )
}

/* ── P.4 Off-Duty ────────────────────────────────────────── */

const tease: Record<string, string> = {
  'The Collector': 'Every ₹5 coin India ever minted. One of each design. A few came from very patient relatives.',
  'The Nose': 'Perfume built note by note with a perfumer. Woody, amber, oud. Nobody expects this from a project manager.',
  'The Palate': 'Eat a dish once, then reverse-engineer it. Useful at restaurants. Dangerous at potlucks.',
  'The Trails': 'Every hill station in Tamil Nadu. No summit flags. Just the walk and the view.',
}

export function OffDutyShort() {
  return (
    <section id="sum-offduty" className="se-sec">
      <Flag left="P.4 · Off-Duty" right="A Cabinet of Curiosities" />
      <div className="section-padding-x section-padding-y">
        <h2 className="se-hed-lg">The Hobbies <span className="se-red">Nobody Puts on a CV.</span></h2>
        <div className="se-four">
          {columns.map((c, i) => (
            <div key={c.slug} className="se-cab">
              <div className="se-cab-n">No. {i + 1}</div>
              <b>{c.slug}</b>
              <p>{tease[c.slug] ?? c.note}</p>
            </div>
          ))}
        </div>
        <ReadMore to="hobbies">Open the cabinet</ReadMore>
      </div>
    </section>
  )
}

/* ── P.5 Dispatches ──────────────────────────────────────── */

export function Dispatches() {
  return (
    <section id="sum-dispatches" className="se-sec">
      <Flag left="P.5 · Dispatches" right="Photos · Travel · Books" />
      <div className="se-three">
        <article className="se-col section-padding-x section-padding-y">
          <Kicker color="#00AFEC">Photo Desk</Kicker>
          <h3 className="se-hed-sm">Ninety Percent Shot on a Phone.</h3>
          <div className="se-thumbs">
            {albums.slice(0, 4).map(a => (
              <a key={a.slug} href="?read=photos" data-read="photos" className="se-thumb" aria-label={`${a.title} album`}>
                <NpImage src={albumThumbnail(a.slug, a.tnailExt)} alt="" fill sizes="(max-width: 1023px) 45vw, 12vw" />
                <span>{a.title}</span>
              </a>
            ))}
          </div>
          <ReadMore to="photos">See {albums.length} albums</ReadMore>
        </article>

        <article className="se-col section-padding-x section-padding-y">
          <Kicker color="#D4A500">Travel</Kicker>
          <h3 className="se-hed-sm">Stamps in the Passport.</h3>
          <div className="se-stamps">
            {countries.map((c, i) => (
              <span key={c.code} className="se-stamp" style={{ transform: `rotate(${((i * 37) % 13) - 6}deg)` }}>
                <b>{c.code}</b>
                <small>{c.year}</small>
              </span>
            ))}
            {upcomingCountries.map(c => (
              <span key={c.code} className="se-stamp se-stamp-next">
                <b>{c.code}</b>
                <small>{c.year}</small>
              </span>
            ))}
          </div>
          <p className="se-body se-small">The temples weren&apos;t the highlight in Sri Lanka. A roadside kottu at midnight was.</p>
          <ReadMore to="travel">Read the dispatches</ReadMore>
        </article>

        <article className="se-col section-padding-x section-padding-y">
          <Kicker color="#EC008C">Books</Kicker>
          <h3 className="se-hed-sm">A Bookshelf With Opinions.</h3>
          <div className="se-reading">
            <div className="se-mini-h">On the nightstand</div>
            {currentlyReading.map(b => (
              <div key={b.title} className="se-book">
                <b>{b.title}</b>
                <span>{b.author}</span>
                <div className="se-bar"><i style={{ width: `${b.pct}%` }} /></div>
              </div>
            ))}
          </div>
          <ReadMore to="books">Browse the shelf</ReadMore>
        </article>
      </div>
    </section>
  )
}
