import type { Metadata } from 'next'
import './globals.css'
import RevealRoot from '@/components/notebook/RevealRoot'

export const metadata: Metadata = {
  metadataBase: new URL('https://sujalsharma.com'),
  title: 'Sujal Sharma — Backend & C++ Software Engineer',
  description:
    'Software engineer in Hyderabad, 2.5 years in. Backend data systems at work; a C++ order book at ~125 ns/order and Sourced, a RAG app with checked citations.',
  keywords: [
    'Sujal Sharma',
    'software engineer',
    'backend engineer',
    'C++',
    'order book',
    'matching engine',
    'RAG',
    'TypeScript',
    'Hyderabad',
  ],
  openGraph: {
    type: 'website',
    locale: 'en_US',
    title: 'Sujal Sharma — Backend & C++ Engineer',
    description:
      'C++ limit order book at ~125 ns per order, and Sourced: ask your documents, every quote checked.',
    siteName: 'Sujal Sharma',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Sujal Sharma — Backend & C++ Engineer',
    description:
      'C++ limit order book at ~125 ns per order, and Sourced: ask your documents, every quote checked.',
  },
  robots: { index: true, follow: true },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,opsz,wght@0,6..96,500;0,6..96,700;1,6..96,500&family=Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400&family=Geist+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased">
        <RevealRoot />
        {children}
      </body>
    </html>
  )
}
