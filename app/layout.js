import './globals.css'

export const metadata = {
  title: 'Travel Map',
  description: 'Places we want to go.',
  appleWebApp: { capable: true, title: 'Travel Map', statusBarStyle: 'default' },
}

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#ffffff',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
