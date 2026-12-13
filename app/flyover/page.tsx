import { permanentRedirect } from 'next/navigation'

// The flyover moved to the home page.
export default function FlyoverPage() {
  permanentRedirect('/')
}
