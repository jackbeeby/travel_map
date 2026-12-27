import { redirect } from 'next/navigation'
import SignIn from '../../components/SignIn.js'
import { getUser } from '../../lib/session.js'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Sign in' }

// ?next= is the page to open afterwards. Only pages of our own: a link could name any.
export default async function SignInPage({ searchParams }) {
  const wanted = String((await searchParams).next || '')
  const next = /^\/[A-Za-z0-9_-]*(\/settings)?$/.test(wanted) ? wanted : '/'
  if (await getUser()) redirect(next)
  return <SignIn next={next} />
}
