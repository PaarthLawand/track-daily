import { RotateCcw, X } from 'lucide-react'

export interface ToastData {
  id: number
  message: string
  onUndo?: () => void
}

interface ToastProps {
  toast: ToastData | null
  onDismiss: () => void
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null

  return (
    <div className="fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 sm:bottom-6 pointer-events-none">
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-auto animate-sheet-up flex items-center gap-3 rounded-full border border-[var(--border-strong)] bg-[var(--text)] px-4 py-2.5 text-[13px] text-[var(--bg)] shadow-[var(--shadow-md)]"
      >
        <span>{toast.message}</span>
        {toast.onUndo && (
          <button
            type="button"
            onClick={() => {
              toast.onUndo?.()
              onDismiss()
            }}
            className="inline-flex items-center gap-1 rounded-full bg-[var(--bg)]/15 px-2.5 py-1 text-[12px] font-medium text-[var(--bg)] transition-colors hover:bg-[var(--bg)]/25"
          >
            <RotateCcw className="h-3 w-3" />
            Undo
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="ml-0.5 rounded-full p-0.5 opacity-70 transition-opacity hover:opacity-100"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}
