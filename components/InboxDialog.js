import { useState } from 'react'
import { Plus, Trash2, X } from 'lucide-react'
import Dialog from './Dialog.js'
import MediaThumb from './MediaThumb.js'
import UploadButton from './UploadButton.js'

// The reels that are not on a place yet. Choose one to add its places.
export default function InboxDialog({ reels, hasStorage, leaving, onChoose, onUpload, onDelete, onClose }) {
  const [error, setError] = useState('')

  async function handleDelete(id) {
    setError('')
    try {
      await onDelete(id)
    } catch (problem) {
      setError(problem.message)
    }
  }

  return (
    <Dialog label="Reels" leaving={leaving} onClose={onClose}>
      <div className="panel-header">
        <h2>Reels</h2>
        <button className="icon-button" aria-label="Close" onClick={onClose}><X size={20} /></button>
      </div>

      <div className="panel-body">
        <p className="muted">
          {reels.length > 0
            ? 'Choose a reel to add its places to the map.'
            : 'Nothing waiting. Reels sent to your Instagram account appear here, and you can add videos yourself.'}
        </p>
        {!hasStorage && <p className="muted">Videos cannot be uploaded here yet, because storage is not set up. See docs/STORAGE.md.</p>}
        <ul className="reels">
          {reels.map((reel) => (
            <li key={reel.id}>
              {reel.status === 'failed' ? (
                <div className="reel">
                  <MediaThumb item={reel} />
                  <span className="error">{reel.error}</span>
                  <button className="button" onClick={() => handleDelete(reel.id)}>
                    <Trash2 size={16} aria-hidden="true" /> Remove
                  </button>
                </div>
              ) : (
                <button className="reel" onClick={() => onChoose(reel.id)}>
                  <MediaThumb item={reel} />
                  <span className="reel-caption">{reel.caption || 'No caption'}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>

      <div className="panel-footer">
        {error && <p className="error" role="alert">{error}</p>}
        {hasStorage && <UploadButton
          className="button"
          accept="video/*"
          icon={<Plus size={16} aria-hidden="true" />}
          label="Add a video"
          onUpload={onUpload}
          onError={setError}
        />}
      </div>
    </Dialog>
  )
}
