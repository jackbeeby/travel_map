import { useContext, useState } from 'react'
import { ChevronLeft, ChevronRight, MapPinPlus, Trash2, X } from 'lucide-react'
import { MapApi } from '../lib/mapApi.js'
import Dialog from './Dialog.js'
import DownloadButton from './DownloadButton.js'
import HoldButton from './HoldButton.js'

// Shows the photos and videos of a place, one at a time and large.
// Without `canEdit` there are no buttons to change anything.
export default function MediaViewer({ location, itemId, canEdit, leaving, onShow, onRemove, onDownload, onUseReel, onClose }) {
  const [error, setError] = useState('')
  const { media } = location
  const index = media.findIndex((item) => item.id === itemId)
  const item = media[index]
  if (!item) return null
  const previous = media[index - 1]
  const next = media[index + 1]

  async function handleRemove() {
    try {
      await onRemove(item)
      const neighbour = next || previous
      if (neighbour) onShow(neighbour.id)
      else onClose()
    } catch (problem) {
      setError(problem.message)
    }
  }

  function handleKeyDown(event) {
    if (event.target.tagName === 'VIDEO') return // there, the arrows jump in time
    if (event.key === 'ArrowLeft' && previous) onShow(previous.id)
    if (event.key === 'ArrowRight' && next) onShow(next.id)
  }

  return (
    <Dialog className="viewer" label={location.name} leaving={leaving} onClose={onClose} onKeyDown={handleKeyDown}>
      <div className="panel-header">
        <h2>{location.name}</h2>
        <button className="icon-button" aria-label="Close" onClick={onClose}><X size={20} /></button>
      </div>

      <div className="viewer-stage">
        <MediaPlayer key={item.id} item={item} autoPlay />
        {previous && (
          <button className="icon-button previous" aria-label="Previous" onClick={() => onShow(previous.id)}><ChevronLeft /></button>
        )}
        {next && (
          <button className="icon-button next" aria-label="Next" onClick={() => onShow(next.id)}><ChevronRight /></button>
        )}
      </div>

      {canEdit && <DownloadButton key={`download-${item.id}`} item={item} onDownload={onDownload} />}
      {item.caption && <p className="notes caption">{item.caption}</p>}

      {canEdit && <div className="panel-footer">
        {error && <p className="error" role="alert">{error}</p>}
        <HoldButton
          key={item.id}
          label={item.is_reel ? 'Hold to take off' : 'Hold to delete'}
          readyLabel={item.is_reel ? 'Let go to take off' : 'Let go to delete'}
          icon={<Trash2 size={16} aria-hidden="true" />}
          onHeld={handleRemove}
        />
        {item.is_reel && (
          <button className="button primary" onClick={() => onUseReel(item.id)}>
            <MapPinPlus size={16} aria-hidden="true" /> Add more places
          </button>
        )}
      </div>}
    </Dialog>
  )
}

export function MediaPlayer({ item, autoPlay }) {
  const base = useContext(MapApi)
  if (item.link && item.status !== 'ready') {
    return <iframe className="instagram" src={`${item.link}embed/`} title="Reel on Instagram" allow="encrypted-media; fullscreen" />
  }
  if (item.status === 'failed') return <p className="media-message">{item.error}</p>
  if (item.status !== 'ready') return <p className="media-message">Being converted. It appears here when it is done.</p>
  const address = `${base}/media/${item.id}`
  if (item.kind === 'image') return <img src={`${address}/file`} alt="" />
  return <video src={`${address}/file`} poster={`${address}/thumb`} controls playsInline loop autoPlay={autoPlay} />
}
