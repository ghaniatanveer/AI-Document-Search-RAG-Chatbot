import { useEffect, useRef, useState } from 'react'
import { askQuestion, summarizeDocument } from '../api'
import ChatMessage from './ChatMessage'
import LoadingSpinner from './LoadingSpinner'

// Clickable starter prompts shown on the empty state. Generic but applicable to
// almost any document, so users can get useful answers in one click.
const SUGGESTIONS = [
  { icon: '✦', text: 'What are the key takeaways from this document?' },
  { icon: '◷', text: 'Are there any important dates, names, or numbers?' },
  { icon: '◎', text: 'What are the main topics covered?' },
  { icon: '✎', text: 'Explain the most important concept in simple terms.' },
  { icon: '➤', text: 'What conclusions or recommendations are made?' },
  { icon: '?', text: 'What questions does this document answer?' },
]

// Chat surface for a single uploaded document. Holds message history locally
// and auto-scrolls to the newest message.
export default function Chat({ documentId, filename }) {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const bottomRef = useRef(null)
  const textareaRef = useRef(null)

  // Auto-scroll to the latest message whenever the list or loading changes.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  // Send a question. Accepts an optional explicit value (used by suggestion chips).
  async function send(explicit) {
    const question = (explicit ?? input).trim()
    if (!question || loading) return

    setMessages((prev) => [...prev, { role: 'user', content: question }])
    setInput('')
    setLoading(true)

    try {
      const res = await askQuestion(documentId, question)
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: res.answer, sources: res.sources || [] },
      ])
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: err.message || 'Something went wrong. Please try again.',
          error: true,
        },
      ])
    } finally {
      setLoading(false)
      textareaRef.current?.focus()
    }
  }

  // Summarize the whole document (covers all pages, not just retrieved chunks).
  async function summarize() {
    if (loading) return
    setMessages((prev) => [
      ...prev,
      { role: 'user', content: 'Summarize the entire document' },
    ])
    setLoading(true)
    try {
      const res = await summarizeDocument(documentId)
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: res.summary, sources: [] },
      ])
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: err.message || 'Failed to summarize. Please try again.',
          error: true,
        },
      ])
    } finally {
      setLoading(false)
      textareaRef.current?.focus()
    }
  }

  // Enter sends, Shift+Enter inserts a newline.
  function onKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send()
    }
  }

  const empty = messages.length === 0 && !loading

  return (
    <div className="flex h-full flex-col">
      {/* Message list */}
      <div className="flex-1 overflow-y-auto px-1 py-4">
        {empty ? (
          <div className="mx-auto max-w-2xl animate-fade-in py-6">
            <div className="text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500/20 to-fuchsia-500/20 text-2xl">
                💬
              </div>
              <h3 className="text-xl font-bold text-slate-100">
                Ask me anything about this document
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-400">
                Pick a suggestion below or type your own question. I'll answer using{' '}
                <span className="font-mono text-brand-300">{filename}</span>.
              </p>

              <button
                onClick={summarize}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-fuchsia-600 px-5 py-2.5 text-sm font-semibold text-white shadow-glow transition-transform hover:scale-[1.03]"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M4 6h16M4 12h16M4 18h10"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
                Summarize whole document
              </button>
            </div>

            <div className="mt-7 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s.text}
                  onClick={() => send(s.text)}
                  className="group flex items-start gap-3 rounded-xl border border-ink-line bg-ink-800/60 p-3.5 text-left transition-all hover:border-brand-500/50 hover:bg-ink-700/60"
                >
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-500/15 text-sm text-brand-300">
                    {s.icon}
                  </span>
                  <span className="text-sm text-slate-300 group-hover:text-slate-100">
                    {s.text}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-5">
            {messages.map((m, i) => (
              <ChatMessage key={i} message={m} />
            ))}

            {loading && (
              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-brand-500 to-fuchsia-500 text-white">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M12 2a5 5 0 0 1 5 5v1a4 4 0 0 1 2 7.5V17a3 3 0 0 1-3 3h-1a3 3 0 0 1-6 0H8a3 3 0 0 1-3-3v-1.5A4 4 0 0 1 7 8V7a5 5 0 0 1 5-5Z"
                      stroke="currentColor"
                      strokeWidth="1.6"
                    />
                  </svg>
                </div>
                <div className="rounded-2xl rounded-tl-sm border border-ink-line bg-ink-800/70 px-4 py-3 text-slate-400">
                  <LoadingSpinner size={18} label="Thinking…" />
                </div>
              </div>
            )}
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <div className="border-t border-ink-line/70 bg-ink-850/60 p-3 backdrop-blur">
        <div className="mx-auto max-w-3xl">
          <div className="mb-2 flex flex-wrap gap-2">
            <button
              onClick={summarize}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-full border border-brand-500/30 bg-brand-500/10 px-3 py-1 text-xs font-medium text-brand-300 transition-colors hover:bg-brand-500/20 disabled:opacity-50"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
                <path
                  d="M4 6h16M4 12h16M4 18h10"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
              Summarize
            </button>
            {!empty &&
              SUGGESTIONS.slice(0, 2).map((s) => (
                <button
                  key={s.text}
                  onClick={() => send(s.text)}
                  disabled={loading}
                  className="hidden items-center rounded-full border border-ink-line bg-ink-700/60 px-3 py-1 text-xs text-slate-400 transition-colors hover:border-brand-500/40 hover:text-slate-200 disabled:opacity-50 sm:inline-flex"
                >
                  {s.text.length > 38 ? s.text.slice(0, 38) + '…' : s.text}
                </button>
              ))}
          </div>

          <div className="flex items-end gap-2 rounded-2xl border border-ink-line bg-ink-800/80 p-1.5 shadow-card transition-colors focus-within:border-brand-500/60">
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Ask a question about your document…"
              className="max-h-40 flex-1 resize-none bg-transparent px-3 py-2 text-slate-100 placeholder:text-slate-500 outline-none"
            />
            <button
              onClick={() => send()}
              disabled={loading || !input.trim()}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-fuchsia-500 text-white transition-all hover:scale-105 disabled:cursor-not-allowed disabled:from-slate-600 disabled:to-slate-600 disabled:opacity-50 disabled:hover:scale-100"
              aria-label="Send"
            >
              {loading ? (
                <LoadingSpinner size={18} />
              ) : (
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M5 12h14M13 6l6 6-6 6"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </button>
          </div>
          <p className="mt-1.5 px-1 text-center text-xs text-slate-500">
            Enter to send · Shift+Enter for a new line · Answers may cite specific pages
          </p>
        </div>
      </div>
    </div>
  )
}
