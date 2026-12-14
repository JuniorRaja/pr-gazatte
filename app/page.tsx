import NewsSplash from '@/components/NewsSplash'
import StickyNav from '@/components/StickyNav'
import SectionTracker from '@/components/SectionTracker'
import BackToTop from '@/components/BackToTop'
import Flyover from '@/components/flyover/Flyover'
import FlySection from '@/components/flyover/FlySection'
import Masthead from '@/components/sections/Masthead'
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

export const revalidate = 86400

// No page-level robots: "/" uses the site-wide index/follow from the layout.
// Smooth scroll (Lenis) stays off here: the flyover eases the scroll itself.

const SECTION_IDS = [
  'op-ed',
  'tech',
  'career',
  'lab',
  'photos',
  'books',
  'travel',
  'hobbies',
  'contact',
  'footer',
]

// CMYK process colours, the same accents the sections already use.
const C = '#00AFEC'
const M = '#EC008C'
const Y = '#D4A500'
const K = '#C1272D'

export default function Home() {
  return (
    <main className="fly-home">
      <NewsSplash />
      <SectionTracker sectionIds={SECTION_IDS} />
      <BackToTop />
      <StickyNav />
      <Flyover homeHref="/flat">
        <FlySection title="The PR Gazette" kicker="P.1 · Front Page" dek="Seven years inside FinTech, written up as a broadsheet." object="press" accent={K}>
          <Masthead />
        </FlySection>
        <FlySection title="Op-Ed" kicker="P.2 · Opinion" dek="A person, not a résumé." object="quill" accent={C}>
          <OpEd />
        </FlySection>
        <FlySection title="Tech Desk" kicker="P.3 · Technology" dek=".NET, gRPC, Redis, YARP. The stack report." object="chart" accent={M}>
          <TechDesk />
        </FlySection>
        <FlySection title="Career" kicker="P.4 · Business" dek="Seven-plus years on the career beat." object="briefcase" accent={Y}>
          <BusinessPages />
        </FlySection>
        <FlySection title="Lab Report" kicker="P.5 · Self-hosting" dek="Servers, homelabs and infrastructure." object="rack" accent={K}>
          <LabReport />
        </FlySection>
        <FlySection title="Photo Desk" kicker="P.6 · Photography" dek="Patterns, doors and nine countries." object="camera" accent={C}>
          <PhotoDesk />
        </FlySection>
        <FlySection title="Books" kicker="P.7 · Reviews" dek="A bookshelf with opinions." object="books" accent={M}>
          <BooksReview />
        </FlySection>
        <FlySection title="Travel" kicker="P.8 · Dispatches" dek="Stamps in the passport." object="airliner" accent={Y}>
          <Travel />
        </FlySection>
        <FlySection title="Off-Duty" kicker="P.9 · Curiosities" dek="A cabinet of curiosities." object="coins" accent={K}>
          <OffDuty />
        </FlySection>
        <FlySection title="Classifieds" kicker="P.10 · Contact" dek="Hire, wanted, lost and found." object="envelope" accent={C}>
          <Classifieds />
        </FlySection>
        <FlySection title="" kicker="Colophon" dek="" accent={K}>
          <Footer />
        </FlySection>
      </Flyover>
    </main>
  )
}
