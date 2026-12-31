import { useEffect, useRef, useState } from 'react'
import { isAccepted } from '../lib/uploads.js'

// Opens the file picker and uploads what is chosen, one after the other. Files can also be
// dropped anywhere on the panel or window that the button is in. `onError` gets what went
// wrong, or '' when starting again.
export default function UploadButton({ className, accept, icon, label, onUpload, onError }) {
  const button = useRef(null)
  const dropTimer = useRef(null)
  const [progress, setProgress] = useState('')
  const [dropping, setDropping] = useState(false)

  async function upload(files) {
    const accepted = files.filter((file) => isAccepted(file, accept))
    onError('')
    try {
      for (const [index, file] of accepted.entries()) {
        setProgress(accepted.length > 1 ? `Uploading ${index + 1} of ${accepted.length}…` : 'Uploading…')
        await onUpload(file)
      }
      if (accepted.length < files.length) {
        onError(`Only ${[accept.includes('image') && 'photos', accept.includes('video') && 'videos'].filter(Boolean).join(' and ')} can be added here.`)
      }
    } catch (problem) {
      onError(problem.message)
    }
    setProgress('')
  }

  function handleFiles(event) {
    const files = [...event.target.files]
    event.target.value = '' // so that the same file can be chosen again
    upload(files)
  }

  // No list of dependencies, so that a drop always goes to the place that is open now.
  useEffect(() => {
    const area = button.current.closest('.panel, .dialog, .planner')

    function handleDrag(event) {
      if (!event.dataTransfer.types.includes('Files')) return
      if (event.target.type === 'file') return // the import window takes files itself
      const isHere = area.contains(event.target) && !progress
      if (isHere) event.dataTransfer.dropEffect = 'copy'
      else if (!event.defaultPrevented) event.dataTransfer.dropEffect = 'none' // unless another button takes it
      event.preventDefault() // the browser would open the file, and leave the map

      clearTimeout(dropTimer.current)
      setDropping(isHere && event.type === 'dragover')
      // Browsers repeat `dragover` all the time, but do not all tell when the file is gone.
      if (event.type === 'dragover') dropTimer.current = setTimeout(() => setDropping(false), 500)
      else if (isHere) upload([...event.dataTransfer.files])
    }

    window.addEventListener('dragover', handleDrag)
    window.addEventListener('drop', handleDrag)
    return () => {
      window.removeEventListener('dragover', handleDrag)
      window.removeEventListener('drop', handleDrag)
    }
  })

  useEffect(() => () => clearTimeout(dropTimer.current), [])

  return (
    <label ref={button} className={`${className} upload ${dropping ? 'dropping' : ''}`}>
      {icon} <span>{progress || (dropping ? 'Drop to add' : label)}</span>
      <input type="file" accept={accept} multiple disabled={Boolean(progress)} onChange={handleFiles} />
    </label>
  )
}
