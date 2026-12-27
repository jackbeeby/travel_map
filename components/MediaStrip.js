import { useState } from 'react'
import { ImagePlus } from 'lucide-react'
import MediaThumb from './MediaThumb.js'
import UploadButton from './UploadButton.js'

// The photos and videos of one place in a row, with a button to add more.
// Without `onUpload` there is no storage, so nothing can be added.
export default function MediaStrip({ media, onOpen, onUpload }) {
  const [error, setError] = useState('')
  if (!onUpload && media.length === 0) return null
  return (
    <>
      <div className="media-strip">
        {media.map((item, index) => (
          <button
            key={item.id}
            type="button"
            className="media-tile"
            aria-label={`${item.kind === 'video' ? 'Video' : 'Photo'} ${index + 1}`}
            onClick={() => onOpen(item.id)}
          >
            <MediaThumb item={item} />
          </button>
        ))}
        {onUpload && (
          <UploadButton
            className="media-tile add"
            accept="image/*,video/*"
            icon={<ImagePlus size={22} aria-hidden="true" />}
            label="Add photos"
            onUpload={onUpload}
            onError={setError}
          />
        )}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  )
}
