// Lets a phone install the site to its home screen and open it full screen.
export default function manifest() {
  return {
    name: 'Travel Map',
    short_name: 'Travel Map',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#0a564e',
    icons: [{ src: '/icon-512.png', sizes: '512x512', type: 'image/png' }],
  }
}
