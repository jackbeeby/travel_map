import { useContext } from 'react'
import { CircleAlert, Clapperboard, LoaderCircle, Play } from 'lucide-react'
import { MapApi } from '../lib/mapApi.js'

// The still picture of a photo or video, or how far it is.
export default function MediaThumb({ item }) {
  const base = useContext(MapApi)
  if (item.status === 'failed') {
    return <span className="thumb" title={item.error}><CircleAlert size={22} aria-label="Something went wrong" /></span>
  }
  // Only on Instagram, so there is no picture of it here.
  if (item.status === 'linked') {
    return <span className="thumb"><Clapperboard size={26} aria-label="Reel on Instagram" /></span>
  }
  if (item.status !== 'ready') {
    return <span className="thumb"><LoaderCircle className="spin" size={22} aria-label="Converting" /></span>
  }
  return (
    <span className="thumb">
      <img src={`${base}/media/${item.id}/thumb`} alt="" loading="lazy" draggable={false} />
      {item.kind === 'video' && <Play className="thumb-play" size={16} aria-label="Video" />}
    </span>
  )
}
