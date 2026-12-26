import type { Metadata } from 'next'
import { Hind } from 'next/font/google'
import './globals.css'

// Covers Latin and Devanagari in one design: customers write in both.
const hind = Hind({
  variable: '--font-hind',
  subsets: ['latin', 'devanagari'],
  weight: ['400', '500', '600'],
})

export const metadata: Metadata = {
  title: 'Relay',
  description: 'Answer customers on WhatsApp, with your team one step behind.',
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${hind.variable} h-full antialiased`}
    >
      <body className="min-h-full">{children}</body>
    </html>
  )
}
