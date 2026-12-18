import type { Metadata } from 'next'
import Script from 'next/script'
import localFont from 'next/font/local'
import './globals.css'

// Fonts ship with the repo (latin subset, woff2) so builds never download from Google Fonts
const bodoni = localFont({
  src: [
    { path: './fonts/bodoni-moda-latin.woff2', weight: '600 900', style: 'normal' },
    { path: './fonts/bodoni-moda-italic-latin.woff2', weight: '600 900', style: 'italic' },
  ],
  // Same family name Google used, so inline styles that name it still match
  declarations: [{ prop: 'font-family', value: "'Bodoni Moda'" }],
  variable: '--font-display',
  display: 'swap',
})

const sourceSerif = localFont({
  src: './fonts/source-serif-4-latin.woff2',
  weight: '200 900',
  style: 'normal',
  // Same family name Google used, so inline styles that name it still match
  declarations: [{ prop: 'font-family', value: "'Source Serif 4'" }],
  variable: '--font-source-serif',
  display: 'swap',
})

const barlow = localFont({
  src: [
    { path: './fonts/barlow-condensed-400-latin.woff2', weight: '400', style: 'normal' },
    { path: './fonts/barlow-condensed-600-latin.woff2', weight: '600', style: 'normal' },
    { path: './fonts/barlow-condensed-700-latin.woff2', weight: '700', style: 'normal' },
  ],
  // Same family name Google used, so inline styles that name it still match
  declarations: [{ prop: 'font-family', value: "'Barlow Condensed'" }],
  variable: '--font-condensed',
  display: 'swap',
})

const jetbrainsMono = localFont({
  src: './fonts/jetbrains-mono-400-latin.woff2',
  weight: '400',
  style: 'normal',
  // Same family name Google used, so inline styles that name it still match
  declarations: [{ prop: 'font-family', value: "'JetBrains Mono'" }],
  variable: '--font-mono',
  display: 'swap',
})

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://prasannar.com'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Prasanna Rajendran — Software Engineer & PM | The PR Gazette',
    template: '%s — The PR Gazette',
  },
  description:
    'Prasanna Rajendran — Chennai software engineer and project manager, 7+ years in FinTech. Projects, career and writing in The PR Gazette.',
  authors: [{ name: 'Prasanna Rajendran', url: SITE_URL }],
  robots: { index: true, follow: true },
  openGraph: {
    type: 'website',
    url: SITE_URL,
    siteName: 'The PR Gazette',
    title: 'The PR Gazette — Prasanna Rajendran',
    description:
      'Prasanna Rajendran — Chennai-based software engineer and project manager with 7+ years in FinTech. The PR Gazette is his personal portfolio.',
    images: [
      {
        url: '/pr-masthead-still-profes.webp',
        width: 1200,
        height: 630,
        alt: 'Prasanna Rajendran — The PR Gazette',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'The PR Gazette — Prasanna Rajendran',
    description:
      'Prasanna Rajendran — Chennai-based software engineer and project manager with 7+ years in FinTech.',
    images: ['/pr-masthead-still-profes.webp'],
  },
  alternates: {
    canonical: SITE_URL,
  },
}

const person = {
  '@type': 'Person',
  '@id': `${SITE_URL}/#person`,
  name: 'Prasanna Rajendran',
  alternateName: ['PR', 'Prasanna R', 'PRasync'],
  url: SITE_URL,
  image: `${SITE_URL}/pr-masthead-still-profes.webp`,
  jobTitle: 'Software Engineer & Project Manager',
  description:
    'Prasanna Rajendran is a Chennai-based software engineer and project manager with 7+ years in FinTech. Creator of The PR Gazette.',
  address: {
    '@type': 'PostalAddress',
    addressLocality: 'Chennai',
    addressCountry: 'IN',
  },
  sameAs: [
    'https://linkedin.com/in/rajendranprasanna',
    'https://github.com/PRasync',
    'https://instagram.com/prasanna.it.seems',
  ],
  knowsAbout: ['Software Engineering', 'Project Management', 'FinTech', 'TypeScript', '.NET', 'gRPC'],
}

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    person,
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: SITE_URL,
      name: 'The PR Gazette',
      inLanguage: 'en',
      publisher: { '@id': `${SITE_URL}/#person` },
    },
    {
      '@type': 'ProfilePage',
      '@id': `${SITE_URL}/#profile`,
      url: SITE_URL,
      name: 'Prasanna Rajendran — The PR Gazette',
      isPartOf: { '@id': `${SITE_URL}/#website` },
      mainEntity: { '@id': `${SITE_URL}/#person` },
    },
  ],
}

// The static light favicon links (data-fav="1") stay as React rendered them: changing their href makes
// React add them back on hydration. For the dark theme, dark copies (data-fav="js") go after them; browsers use the last icon.
const themeScript = `(function(){
  function fav(t){
    document.querySelectorAll('link[data-fav="js"]').forEach(function(el){el.remove()});
    if(t!=='ink')return;
    document.querySelectorAll('link[data-fav="1"]').forEach(function(el){
      var c=el.cloneNode();
      c.setAttribute('data-fav','js');
      c.setAttribute('href',el.getAttribute('href').replace('/favicon-light/','/favicon-dark/'));
      document.head.appendChild(c);
    });
  }
  try{var t=localStorage.getItem('theme')||'newsprint';document.documentElement.setAttribute('data-theme',t);fav(t);}catch(e){}
  // The favicon links parse after this script, so swap them once the document is parsed
  document.addEventListener('DOMContentLoaded',function(){fav(document.documentElement.getAttribute('data-theme')||'newsprint')});
  try{if(!localStorage.getItem('prg-intro'))document.documentElement.setAttribute('data-splash','')}catch(e){}
  new MutationObserver(function(ms){
    ms.forEach(function(m){if(m.attributeName==='data-theme')fav(document.documentElement.getAttribute('data-theme')||'newsprint')});
  }).observe(document.documentElement,{attributes:true});
})();`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-theme="aged"
      suppressHydrationWarning
      className={`${bodoni.variable} ${sourceSerif.variable} ${barlow.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://cdn.jsdelivr.net" />
        <link rel="dns-prefetch" href="https://flagcdn.com" />
        {/* Static light favicons so crawlers see them; themeScript points them at the active theme */}
        <link data-fav="1" rel="icon" type="image/x-icon" href="/favicon-light/favicon.ico" />
        <link data-fav="1" rel="icon" type="image/png" sizes="16x16" href="/favicon-light/favicon-16x16.png" />
        <link data-fav="1" rel="icon" type="image/png" sizes="32x32" href="/favicon-light/favicon-32x32.png" />
        <link data-fav="1" rel="apple-touch-icon" href="/favicon-light/apple-touch-icon.png" />
        <link rel="manifest" href="/site.webmanifest" />
        <meta name="theme-color" media="(prefers-color-scheme: light)" content="#F4EFE6" />
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0E0E0C" />
      </head>
      <body>
        <div className="max-w-[1400px] mx-auto bg-[var(--bg)] text-[var(--fg)] border-t-4 border-t-[var(--fg)] min-h-screen md:border md:border-[var(--fg)] md:border-t-4">
          {children}
        </div>
        {process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_UMAMI_URL && process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID && (
          <Script
            id="umami-analytics"
            strategy="afterInteractive"
            src={process.env.NEXT_PUBLIC_UMAMI_URL}
            data-website-id={process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID}
            data-auto-track="true"
          />
        )}
      </body>
    </html>
  )
}
