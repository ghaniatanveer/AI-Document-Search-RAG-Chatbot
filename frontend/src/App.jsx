import { useEffect, useState } from 'react'
import Chat from './components/Chat'
import FileUpload from './components/FileUpload'
import { checkHealth } from './api'

const STORAGE_KEY = 'rag_active_document'

function Logo() {
  return (
    <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-fuchsia-500 shadow-glow">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <path
          d="M5 3h9l5 5v13H5z"
          stroke="white"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M14 3v5h5" stroke="white" strokeWidth="1.8" strokeLinejoin="round" />
        <path
          d="M8 13h8M8 16.5h5"
          stroke="white"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    </div>
  )
}

export default function App() {
  // Persist the active document across page reloads (session persistence).
  const [doc, setDoc] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })
  const [health, setHealth] = useState(null) // null = checking, object = online, false = offline

  useEffect(() => {
    checkHealth()
      .then((h) => setHealth(h))
      .catch(() => setHealth(false))
  }, [])

  function handleUploaded(result) {
    const next = {
      document_id: result.document_id,
      filename: result.filename,
      num_pages: result.num_pages,
      num_chunks: result.num_chunks,
    }
    setDoc(next)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  }

  function reset() {
    setDoc(null)
    localStorage.removeItem(STORAGE_KEY)
  }

  const online = health && typeof health === 'object'
  const provider = online ? health.provider : null

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-ink-line/70 bg-ink-850/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <Logo />
            <div>
              <h1 className="text-[15px] font-bold leading-tight text-slate-100">
                DocuMind <span className="text-gradient">AI</span>
              </h1>
              <p className="text-xs text-slate-400">
                Chat with your PDFs · powered by RAG
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <StatusPill health={health} provider={provider} />
            {doc && (
              <button
                onClick={reset}
                className="inline-flex items-center gap-1.5 rounded-lg border border-ink-line bg-ink-700/60 px-3 py-1.5 text-sm font-medium text-slate-300 transition-colors hover:border-brand-500/60 hover:text-white"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M12 5v14M5 12h14"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
                New
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Body */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col overflow-hidden px-4">
        {!doc ? (
          <div className="flex flex-1 flex-col items-center justify-center py-10">
            <div className="mb-9 max-w-xl text-center">
              <span className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-brand-500/30 bg-brand-500/10 px-3 py-1 text-xs font-medium text-brand-300">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-400" />
                AI-powered document intelligence
              </span>
              <h2 className="text-3xl font-extrabold tracking-tight text-slate-100 sm:text-4xl">
                Turn any PDF into a <span className="text-gradient">conversation</span>
              </h2>
              <p className="mt-3 text-slate-400">
                Upload a document and ask anything. Get precise answers with
                page-level citations, grounded in your file's content.
              </p>
            </div>
            <FileUpload onUploaded={handleUploaded} />

            <div className="mt-10 grid w-full max-w-xl grid-cols-1 gap-3 sm:grid-cols-3">
              <Feature
                title="Semantic search"
                desc="Finds the most relevant passages, not just keywords."
              />
              <Feature
                title="Cited answers"
                desc="Every answer links back to the source page."
              />
              <Feature
                title="Private & local"
                desc="Your files are processed on your own machine."
              />
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col overflow-hidden">
            <div className="my-3 flex items-center gap-3 rounded-xl border border-ink-line bg-ink-800/70 px-4 py-2.5 shadow-card">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-500/15 text-brand-300">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M5 3h9l5 5v13H5z"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-200">
                  {doc.filename}
                </p>
                <p className="text-xs text-slate-500">
                  {doc.num_pages} pages · {doc.num_chunks} indexed chunks
                </p>
              </div>
              <span className="hidden items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-400 sm:inline-flex">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Ready
              </span>
            </div>
            <div className="flex-1 overflow-hidden">
              <Chat documentId={doc.document_id} filename={doc.filename} />
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

function StatusPill({ health, provider }) {
  if (health === null) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-ink-line bg-ink-700/60 px-2.5 py-1 text-xs text-slate-400">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-slate-500" />
        Connecting…
      </span>
    )
  }
  if (health === false) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-xs font-medium text-red-400">
        <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
        Backend offline
      </span>
    )
  }
  const keyOk = health.openai_configured
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
        keyOk
          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
          : 'border-amber-500/30 bg-amber-500/10 text-amber-400'
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          keyOk ? 'bg-emerald-400' : 'bg-amber-400'
        }`}
      />
      {keyOk ? `Online · ${provider}` : 'API key missing'}
    </span>
  )
}

function Feature({ title, desc }) {
  return (
    <div className="rounded-xl border border-ink-line bg-ink-800/50 p-3.5 text-left transition-colors hover:border-brand-500/40">
      <p className="text-sm font-semibold text-slate-200">{title}</p>
      <p className="mt-1 text-xs leading-relaxed text-slate-400">{desc}</p>
    </div>
  )
}
