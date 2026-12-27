import type { Metadata, Viewport } from 'next'
import '@astryxdesign/core/reset.css'
import '@astryxdesign/core/astryx.css'
import '../../journey/fonts.css'
import '../../journey/site.css'
import tunnel from '../../journey/tunnel/tunnel.webp'

const TITLE = 'Sujal Sharma, backend, full-stack and AI engineer'
const DESC =
  'Ride a 3D steam train through the work of Sujal Sharma, a backend, full-stack and AI engineer in Hyderabad: data sync at Fairground, a C++ order book, Sourced and Lanternhex.'

export const metadata: Metadata = {
  metadataBase: new URL('https://www.sujalsharma.com'),
  title: TITLE,
  description: DESC,
  alternates: { canonical: '/' },
  openGraph: { type: 'website', locale: 'en_US', url: '/', title: TITLE, description: DESC, siteName: 'Sujal Sharma' },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESC },
  robots: { index: true, follow: true },
}
export const viewport: Viewport = { themeColor: '#15131a', colorScheme: 'dark' }

export default function JourneyLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        {/* The loading picture, asked for before the styles that use it */}
        <link rel="preload" as="image" href={tunnel.src} fetchPriority="high" />
      </head>
      <body>{children}</body>
    </html>
  )
}
