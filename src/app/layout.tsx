import type { Metadata, Viewport } from 'next'
import '../index.css'
import './portal.css'

export const metadata: Metadata = {
  title: {
    default: 'OEM Engineering Services',
    template: '%s | OEM Engineering Services',
  },
  description:
    'Vehicle accident inspection, damage assessment and technical reporting services to support insurance motor claims.',
  icons: { icon: '/favicon.svg' },
  openGraph: {
    title: 'OEM Engineering Services',
    description:
      'Independent vehicle damage assessment and technical reporting.',
    type: 'website',
  },
}
export const viewport: Viewport = { themeColor: '#102941' }
export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
