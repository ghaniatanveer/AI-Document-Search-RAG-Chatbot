// Reusable spinner. `size` controls the diameter; `label` is optional text.
export default function LoadingSpinner({ size = 20, label }) {
  return (
    <span className="inline-flex items-center gap-2">
      <svg
        className="animate-spin text-current"
        style={{ width: size, height: size }}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <circle
          className="opacity-25"
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="4"
        />
        <path
          className="opacity-90"
          fill="currentColor"
          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
        />
      </svg>
      {label && <span className="text-sm">{label}</span>}
    </span>
  )
}
