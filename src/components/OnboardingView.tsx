import { useState, type FormEvent } from 'react'
import { ArrowRight } from 'lucide-react'

interface OnboardingViewProps {
  onComplete: (payload: { display_name: string; why_note: string }) => Promise<void>
}

export function OnboardingView({ onComplete }: OnboardingViewProps) {
  const [name, setName] = useState('')
  const [why, setWhy] = useState('')
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const clean = name.trim()
    if (!clean) return
    setSaving(true)
    try {
      await onComplete({ display_name: clean, why_note: why.trim() })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-[var(--bg)] px-4 py-10 text-[var(--text)]">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md space-y-6 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 shadow-[var(--shadow-sm)]"
      >
        <div className="space-y-1.5">
          <p className="text-xs font-medium uppercase tracking-[0.09em] text-[var(--accent)]">
            Welcome
          </p>
          <h1 className="font-serif-display text-[30px] leading-tight tracking-[-0.02em]">
            What should we call you?
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            We&apos;ve set up your 7 starter categories. You can rename or archive them anytime.
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <label htmlFor="onboard-name" className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Your name
            </label>
            <input
              id="onboard-name"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Patty"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-3.5 py-2.5 text-[15px] text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="onboard-why" className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Why are you starting? <span className="font-normal text-[var(--text-muted)]">(optional)</span>
            </label>
            <textarea
              id="onboard-why"
              rows={3}
              value={why}
              onChange={(e) => setWhy(e.target.value)}
              placeholder="A short note you can read whenever momentum dips…"
              className="w-full resize-none rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-[14px] leading-relaxed text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={!name.trim() || saving}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-[14px] font-medium text-[var(--accent-contrast)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
        >
          {saving ? 'Setting up…' : 'Start tracking'}
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>
    </div>
  )
}
