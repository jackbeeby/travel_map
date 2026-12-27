// The initials of who added something, always in the same colour for the same person.
// `person` is { key, name, initials }, or null for places from before there were accounts.
export default function Initials({ person }) {
  if (!person) return null
  const hue = [...person.key].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 360, 0)
  return (
    <span className="initials" style={{ '--color': `hsl(${hue} 45% 36%)` }} title={`Added by ${person.name}`}>
      {person.initials}
    </span>
  )
}
