import { notFound, redirect } from 'next/navigation'

// Catches every address that is not a real page, such as /840439, and opens the map.
// Real pages, files and API routes are found first, so they never get here.
export default async function UnknownPage({ params }) {
  const { path } = await params
  // Programs ask for these, and need a clear "not found" instead of a web page.
  if (path[0] === 'api' || path[0] === '_next') notFound()
  redirect('/')
}
