import { useDispatch } from '../lib/dispatch'

const TONE = {
  success: 'border-l-ok text-ink',
  error: 'border-l-critical text-ink',
  info: 'border-l-moderate text-ink',
}

export default function ToastStack() {
  const { notices, dismissNotice } = useDispatch()

  if (notices.length === 0) return null

  return (
    <div className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2">
      {notices.map((notice) => (
        <div
          key={notice.id}
          role="status"
          className={`pointer-events-auto flex items-start gap-3 border border-line border-l-2 bg-surface px-3 py-2 shadow-sm ${TONE[notice.tone] ?? TONE.info}`}
        >
          <p className="flex-1 text-[13px] leading-snug">{notice.message}</p>
          <button
            type="button"
            onClick={() => dismissNotice(notice.id)}
            className="shrink-0 font-mono text-[11px] text-ink-faint hover:text-ink"
            aria-label="Dismiss notification"
          >
            close
          </button>
        </div>
      ))}
    </div>
  )
}
