import { CircleAlert, LoaderCircle, Play } from 'lucide-react'

// The still picture of a photo or video, or how far it is.
export default function MediaThumb({ item }) {
  if (item.status === 'failed') {
    return <span className="thumb" title={item.error}><CircleAlert size={22} aria-label="Something went wrong" /></span>
  }
  if (item.status !== 'ready') {
    return <span className="thumb"><LoaderCircle className="spin" size={22} aria-label="Converting" /></span>
  }
  return (
    <span className="thumb">
      <img src={`/api/media/${item.id}/thumb`} alt="" loading="lazy" />
      {item.kind === 'video' && <Play className="thumb-play" size={16} aria-label="Video" />}
    </span>
  )
}
