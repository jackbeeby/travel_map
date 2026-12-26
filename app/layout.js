import { Figtree } from 'next/font/google'
import './globals.css'

// Downloaded when the app is built, and served by the app itself.
const font = Figtree({ subsets: ['latin'], variable: '--font' })

export const metadata = {
  title: 'Travel Map',
  description: 'Places we want to go.',
  appleWebApp: { capable: true, title: 'Travel Map', statusBarStyle: 'default' },
}

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0a564e',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={font.variable}>
      <body>{children}</body>
    </html>
  )
}
