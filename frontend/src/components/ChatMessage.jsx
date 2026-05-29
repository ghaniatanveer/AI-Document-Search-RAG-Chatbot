import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

function BotAvatar() {
  return (
    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-brand-500 to-fuchsia-500 text-white shadow-glow">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <path
          d="M12 2a5 5 0 0 1 5 5v1a4 4 0 0 1 2 7.5V17a3 3 0 0 1-3 3h-1a3 3 0 0 1-6 0H8a3 3 0 0 1-3-3v-1.5A4 4 0 0 1 7 8V7a5 5 0 0 1 5-5Z"
          stroke="currentColor"
          strokeWidth="1.6"
        />
        <circle cx="9.5" cy="11" r="1" fill="currentColor" />
        <circle cx="14.5" cy="11" r="1" fill="currentColor" />
      </svg>
    </div>
  )
}

function UserAvatar() {
  return (
    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-ink-line bg-ink-700 text-slate-300">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <path
          d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    </div>
  )
}

// Renders a single chat message with an avatar. User messages are right-aligned;
// assistant messages render Markdown and an expandable list of sources.
export default function ChatMessage({ message }) {
  const isUser = message.role === 'user'
  const [showSources, setShowSources] = useState(false)

  if (isUser) {
    return (
      <div className="flex animate-fade-in justify-end gap-3">
        <div className="max-w-[82%] rounded-2xl rounded-tr-sm bg-gradient-to-br from-brand-600 to-brand-700 px-4 py-2.5 text-white shadow-card">
          <p className="whitespace-pre-wrap break-words">{message.content}</p>
        </div>
        <UserAvatar />
      </div>
    )
  }

  return (
    <div className="flex animate-fade-in justify-start gap-3">
      <BotAvatar />
      <div className="max-w-[88%]">
        <div
          className={`rounded-2xl rounded-tl-sm border px-4 py-3 shadow-card ${
            message.error
              ? 'border-red-500/30 bg-red-500/10 text-red-300'
              : 'border-ink-line bg-ink-800/80 text-slate-200'
          }`}
        >
          {message.error ? (
            <p>{message.content}</p>
          ) : (
            <div className="markdown">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {message.content}
              </ReactMarkdown>
            </div>
          )}
        </div>

        {message.sources?.length > 0 && (
          <div className="mt-2">
            <button
              onClick={() => setShowSources((s) => !s)}
              className="inline-flex items-center gap-1 text-xs font-medium text-brand-300 hover:text-brand-200"
            >
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                className={`transition-transform ${showSources ? 'rotate-90' : ''}`}
              >
                <path
                  d="M9 6l6 6-6 6"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              {message.sources.length} source
              {message.sources.length > 1 ? 's' : ''}
            </button>

            {showSources && (
              <ul className="mt-2 space-y-2 animate-fade-in-fast">
                {message.sources.map((src, i) => (
                  <li
                    key={i}
                    className="rounded-lg border border-ink-line bg-ink-850/70 p-2.5 text-xs text-slate-400"
                  >
                    {src.page != null && (
                      <span className="mb-1.5 inline-block rounded bg-brand-500/15 px-1.5 py-0.5 font-medium text-brand-300">
                        Page {src.page}
                      </span>
                    )}
                    <p className="whitespace-pre-wrap break-words leading-relaxed">
                      {src.content}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
