import { useState } from 'react'

// Opens the file picker and uploads what is chosen, one after the other.
export default function UploadButton({ className, accept, icon, label, onUpload }) {
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')

  async function handleFiles(event) {
    const files = [...event.target.files]
    event.target.value = '' // so that the same file can be chosen again
    setError('')
    try {
      for (const [index, file] of files.entries()) {
        setProgress(files.length > 1 ? `Uploading ${index + 1} of ${files.length}…` : 'Uploading…')
        await onUpload(file)
      }
    } catch (problem) {
      setError(problem.message)
    }
    setProgress('')
  }

  return (
    <>
      <label className={`${className} upload`}>
        {icon} <span>{progress || label}</span>
        <input type="file" accept={accept} multiple disabled={Boolean(progress)} onChange={handleFiles} />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  )
}
