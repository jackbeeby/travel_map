import { query } from './db.js'
import { Refused } from './refused.js'

// "Ada Lovelace" gives AL.
export function getInitials(name) {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const picked = words.length > 1 ? [words[0], words.at(-1)] : words
  return picked.map((word) => [...word][0]).join('').toUpperCase()
}

// Without initials, they come from the name.
export async function changeProfile(user, { name, initials }) {
  const cleanName = String(name ?? '').trim().slice(0, 60)
  if (!cleanName) throw new Refused(400, 'Fill in your name.')
  const cleanInitials = [...String(initials ?? '').trim().toUpperCase()].slice(0, 3).join('') || getInitials(cleanName)
  const [saved] = await query('UPDATE users SET name = $1, initials = $2 WHERE id = $3 RETURNING name, initials', [cleanName, cleanInitials, user.id])
  return saved
}
