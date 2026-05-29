import { useRef, useState } from 'react'
import { uploadPdf } from '../api'
import LoadingSpinner from './LoadingSpinner'

const MAX_MB = 25

// Drag-and-drop PDF uploader. Calls `onUploaded(result)` on success.
export default function FileUpload({ onUploaded }) {
  const inputRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  function validate(file) {
    if (!file) return 'No file selected.'
    if (!file.name.toLowerCase().endsWith('.pdf')) return 'Only PDF files are allowed.'
    if (file.type && file.type !== 'application/pdf') return 'File is not a valid PDF.'
    if (file.size > MAX_MB * 1024 * 1024) return `File exceeds ${MAX_MB} MB limit.`
    if (file.size === 0) return 'File is empty.'
    return ''
  }

  async function handleFile(file) {
    const validationError = validate(file)
    if (validationError) {
      setError(validationError)
      return
    }
    setError('')
    setUploading(true)
    try {
      const result = await uploadPdf(file)
      onUploaded(result)
    } catch (err) {
      setError(err.message || 'Upload failed. Please try again.')
    } finally {
      setUploading(false)
    }
  }

  function onDrop(e) {
    e.preventDefault()
    setDragging(false)
    if (uploading) return
    const file = e.dataTransfer.files?.[0]
    handleFile(file)
  }

  return (
    <div className="mx-auto w-full max-w-xl">
      <div
        role="button"
        tabIndex={0}
        onClick={() => !uploading && inputRef.current?.click()}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !uploading)
            inputRef.current?.click()
        }}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`group relative flex cursor-pointer select-none flex-col items-center justify-center gap-3 overflow-hidden rounded-2xl border-2 border-dashed p-10 text-center transition-all duration-200
          ${
            dragging
              ? 'border-brand-400 bg-brand-500/10 shadow-glow'
              : 'border-ink-line bg-ink-800/50 hover:border-brand-500/60 hover:bg-ink-700/50'
          }
          ${uploading ? 'pointer-events-none opacity-80' : ''}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />

        {uploading ? (
          <div className="flex flex-col items-center gap-3 text-brand-300">
            <LoadingSpinner size={34} />
            <p className="font-semibold text-slate-200">Processing your document…</p>
            <p className="text-sm text-slate-400">
              Extracting text and generating embeddings.
            </p>
          </div>
        ) : (
          <>
            <div className="rounded-2xl bg-gradient-to-br from-brand-500/20 to-fuchsia-500/20 p-4 text-brand-300 transition-transform group-hover:scale-105">
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 16V4m0 0L8 8m4-4l4 4M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <p className="text-lg font-semibold text-slate-100">
              Drop your PDF here
            </p>
            <p className="text-sm text-slate-400">
              or <span className="font-medium text-brand-300">browse files</span> ·
              max {MAX_MB} MB
            </p>
          </>
        )}
      </div>

      {error && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          <svg
            className="mt-0.5 shrink-0"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
          >
            <path
              d="M12 8v5M12 16h.01M10.3 3.9 2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>{error}</span>
        </div>
      )}
    </div>
  )
}
