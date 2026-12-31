import { Heart } from 'lucide-react'

// Your own heart on a place. Grey and filled means that only someone else likes it.
export default function HeartButton({ place, onChange }) {
  const isMine = place.heart === 'mine'
  return (
    <button
      className={`icon-button heart ${place.heart}`}
      aria-label="Favourite"
      aria-pressed={isMine}
      title={isMine ? 'Remove from your favourites' : 'Add to your favourites'}
      onClick={() => onChange(!isMine)}
    >
      <Heart size={20} />
    </button>
  )
}
