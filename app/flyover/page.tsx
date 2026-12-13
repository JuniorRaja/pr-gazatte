import { permanentRedirect } from 'next/navigation'

// The flyover is the home page now. Old links to /flyover land on "/".
export default function FlyoverRedirect() {
  permanentRedirect('/')
}
