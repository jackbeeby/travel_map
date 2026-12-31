import { useEffect, useState } from 'react'
import { ImagePlus, Trash2, X } from 'lucide-react'
import { useTask } from '../lib/useTask.js'
import ConfirmButton from './ConfirmButton.js'
import MediaThumb from './MediaThumb.js'
import TaskMessage from './TaskMessage.js'
import UploadButton from './UploadButton.js'

// A note on a trip: a title, and if you like a description, a link and photos. For flights,
// car hire, tickets, and anything else that is not a place. `note` has no id when it is new.
export default function NoteForm({ note, onSave, onAddPhoto, onRemovePhoto, onDelete, onOpenPhoto, onClose }) {
  const [id, setId] = useState(note.id)
  const [form, setForm] = useState({ title: '', notes: '', link: '', ...note })
  const [files, setFiles] = useState([]) // chosen, but not uploaded before Save
  const [photoError, setPhotoError] = useState('')
  const task = useTask()
  const field = (name) => ({ value: form[name], onChange: (event) => setForm({ ...form, [name]: event.target.value }) })

  // After a problem, pressing Save again only does what is left.
  const save = (event) => {
    event.preventDefault()
    task.run(async () => {
      const { title, notes, link, day, index } = form
      const saved = await onSave(id ? { id, title, notes, link } : { kind: 'note', title, notes, link, day, index })
      setId(saved.id)
      for (const file of files) {
        await onAddPhoto(saved.id, file).catch((problem) => {
          throw new Error(`The note is saved, but not every photo: ${problem.message}`)
        })
        setFiles((left) => left.filter((other) => other !== file))
      }
      onClose()
    })
  }

  return (
    <form className="planner-form" onSubmit={save}>
      <label>Title<input {...field('title')} placeholder="Flight to Tokyo" required maxLength={200} autoFocus={!note.id} /></label>
      <label>Description<textarea rows={4} {...field('notes')} placeholder="Times, booking number, anything to remember" /></label>
      <label>Link<input {...field('link')} inputMode="url" placeholder="airline.com/booking" maxLength={2000} /></label>
      <div className="media-strip">
        {(note.media || []).map((photo, index) => (
          <span key={photo.id} className="media-tile">
            <button type="button" className="photo-open" aria-label={`Photo ${index + 1}`} onClick={() => onOpenPhoto(photo.id)}><MediaThumb item={photo} /></button>
            <button type="button" className="photo-remove" aria-label={`Remove photo ${index + 1}`} onClick={() => task.run(() => onRemovePhoto(photo.id))}><X size={14} /></button>
          </span>
        ))}
        {files.map((file) => <NewPhoto key={`${file.name}-${file.lastModified}`} file={file} onRemove={() => setFiles(files.filter((other) => other !== file))} />)}
        <UploadButton
          className="media-tile add"
          accept="image/*"
          icon={<ImagePlus size={22} aria-hidden="true" />}
          label="Add photos"
          onUpload={(file) => setFiles((all) => [...all, file])}
          onError={setPhotoError}
        />
      </div>
      {photoError && <p className="error" role="alert">{photoError}</p>}
      <TaskMessage task={task} />
      <div className="planner-form-buttons">
        {note.id && <ConfirmButton iconOnly label="Delete" icon={<Trash2 size={18} aria-hidden="true" />} onConfirm={() => task.run(onDelete)} />}
        <button type="button" className="button" onClick={onClose}>Cancel</button>
        <button className="button primary" disabled={task.busy}>{task.busy ? 'Saving…' : 'Save'}</button>
      </div>
    </form>
  )
}

function NewPhoto({ file, onRemove }) {
  const [address, setAddress] = useState('')
  useEffect(() => {
    const made = URL.createObjectURL(file)
    setAddress(made)
    return () => URL.revokeObjectURL(made)
  }, [file])
  return (
    <span className="media-tile">
      <span className="thumb">{address && <img src={address} alt={file.name} />}</span>
      <button type="button" className="photo-remove" aria-label={`Leave out ${file.name}`} onClick={onRemove}><X size={14} /></button>
    </span>
  )
}
