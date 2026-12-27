import { redirect } from 'next/navigation'
import AccountSettings from '../../components/AccountSettings.js'
import { query } from '../../lib/db.js'
import { getMapsOf } from '../../lib/maps.js'
import { getUser } from '../../lib/session.js'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Your account' }

export default async function AccountPage() {
  const user = await getUser()
  if (!user) redirect('/signin?next=/settings')
  const passkeys = await query('SELECT id, created_at FROM passkeys WHERE user_id = $1 ORDER BY created_at', [user.id])
  return (
    <AccountSettings
      user={{ email: user.email, name: user.name, initials: user.initials }}
      maps={await getMapsOf(user)}
      passkeys={passkeys.map(({ id, created_at }) => ({ id, added: created_at.toLocaleDateString('en-GB', { dateStyle: 'medium' }) }))}
    />
  )
}
