import { useState } from 'react'
import { Download, LoaderCircle } from 'lucide-react'

// Saves our own copy of a reel that is only on Instagram so far.
export default function DownloadButton({ item, onDownload }) {
  const [error, setError] = useState('')
  if (!item.link || item.status === 'ready') return null
  const isBusy = item.status !== 'linked'

  async function handleClick() {
    setError('')
    try {
      await onDownload(item.id)
    } catch (problem) {
      setError(problem.message)
    }
  }

  return (
    <div className="download">
      <button className="button" disabled={isBusy} onClick={handleClick}>
        {isBusy ? <LoaderCircle className="spin" size={16} aria-hidden="true" /> : <Download size={16} aria-hidden="true" />}
        {isBusy ? 'Downloading…' : 'Download'}
      </button>
      {(error || item.error) && <p className="error" role="alert">{error || item.error}</p>}
    </div>
  )
}
