import type { Metadata } from 'next'
import NewsSplash from '@/components/NewsSplash'
import StickyNav from '@/components/StickyNav'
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
import SectionTracker from '@/components/SectionTracker'
import SmoothScroll from '@/components/SmoothScroll'
import BackToTop from '@/components/BackToTop'

export const revalidate = 86400

// The classic flat broadsheet. The flyover at / is the home page now,
// so keep this copy out of search and point it back at /.
export const metadata: Metadata = {
  title: 'Flat Edition',
  robots: { index: false, follow: true },
  alternates: { canonical: '/' },
}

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

export default function FlatEdition() {
  return (
    <main>
      <NewsSplash />
      <SmoothScroll />
      <SectionTracker sectionIds={SECTION_IDS} />
      <BackToTop />
      <StickyNav />
      <Masthead />
      <OpEd />
      <TechDesk />
      <BusinessPages />
      <LabReport />
      <PhotoDesk />
      <BooksReview />
      <Travel />
      <OffDuty />
      <Classifieds />
      <Footer />
    </main>
  )
}
