import type { Metadata } from 'next'
import NewsSplash from '@/components/NewsSplash'
import BackToTop from '@/components/BackToTop'
import Flyover from '@/components/flyover/Flyover'
import FlySection from '@/components/flyover/FlySection'
import OpEd from '@/components/sections/OpEd'
import TechDesk from '@/components/sections/TechDesk'
import BusinessPages from '@/components/sections/BusinessPages'
import LabReport from '@/components/sections/LabReport'
import PhotoDesk from '@/components/sections/PhotoDesk'
import BooksReview from '@/components/sections/BooksReview'
import Travel from '@/components/sections/Travel'
import OffDuty from '@/components/sections/OffDuty'
import Classifieds from '@/components/sections/Classifieds'
import Footer from '@/components/sections/Footer'
import EditionReader from '@/components/preview/EditionReader'
import { FrontPage, TheWork, TheLab, OffDutyShort, Dispatches } from '@/components/preview/ShortEdition'
import '@/components/preview/short-edition.css'

export const revalidate = 86400

// Prototype of the short edition. Hidden from search engines until we finalize it.
export const metadata: Metadata = {
  title: 'Short Edition (Preview)',
  robots: { index: false, follow: false },
}

const C = '#00AFEC'
const M = '#EC008C'
const Y = '#D4A500'
const K = '#C1272D'

export default function PreviewEdition() {
  return (
    <main className="fly-home">
      <NewsSplash />
      <BackToTop />
      <Flyover homeHref="/flat">
        <FlySection title="The PR Gazette" kicker="P.1 · Front Page" dek="Who is this, and why should you care?" object="press" accent={K}>
          <FrontPage />
        </FlySection>
        <FlySection title="The Work" kicker="P.2 · Business" dek="Promoted to manager. Still writing code." object="briefcase" accent={Y}>
          <TheWork />
        </FlySection>
        <FlySection title="The Lab" kicker="P.3 · Self-hosting" dek="What does one person build alone?" object="rack" accent={M}>
          <TheLab />
        </FlySection>
        <FlySection title="Off-Duty" kicker="P.4 · Curiosities" dek="₹5 coins, perfume, and a trained palate." object="coins" accent={K}>
          <OffDutyShort />
        </FlySection>
        <FlySection title="Dispatches" kicker="P.5 · Photos · Travel · Books" dek="Nine countries on a phone camera." object="camera" accent={C}>
          <Dispatches />
        </FlySection>
        <FlySection title="Classifieds" kicker="P.6 · Contact" dek="Read this far? Say hello." object="envelope" accent={C}>
          <div id="sum-contact">
            <Classifieds />
          </div>
        </FlySection>
        <FlySection title="" kicker="Colophon" dek="" accent={K}>
          <Footer />
        </FlySection>
      </Flyover>

      <EditionReader
        pages={{
          story: <OpEd />,
          career: <BusinessPages />,
          tech: <TechDesk />,
          lab: <LabReport />,
          hobbies: <OffDuty />,
          photos: <PhotoDesk />,
          travel: <Travel />,
          books: <BooksReview />,
        }}
      />
    </main>
  )
}
