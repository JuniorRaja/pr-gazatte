import { MetadataRoute } from 'next'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://prasannar.com'

// Update when page content changes. A build-time `new Date()` tells search engines nothing.
const LAST_UPDATED = '2026-12-18'

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: SITE_URL,
      lastModified: LAST_UPDATED,
      changeFrequency: 'monthly',
      priority: 1,
    },
  ]
}
