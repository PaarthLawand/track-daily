import { useState, type FormEvent } from 'react'
import { ArrowRight, CheckCircle2, Mail } from 'lucide-react'
import { supabase } from '../lib/supabase'

interface AuthViewProps {
  onUseLocalPreview: () => void
}

export function AuthView({ onUseLocalPreview }: AuthViewProps) {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState<'google' | 'magic' | null>(null)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleGoogle = async () => {
    if (!supabase) return
    setError(null)
    setLoading('google')
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
    if (err) {
      setError(err.message)
      setLoading(null)
    }
  }

  const handleMagicLink = async (e: FormEvent) => {
    e.preventDefault()
    if (!supabase) return
    const clean = email.trim()
    if (!clean) return
    setError(null)
    setLoading('magic')
    const { error: err } = await supabase.auth.signInWithOtp({
      email: clean,
      options: { emailRedirectTo: window.location.origin },
    })
    setLoading(null)
    if (err) {
      setError(err.message)
      return
    }
    setSentTo(clean)
  }

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-[var(--bg)] px-4 py-10 text-[var(--text)]">
      <div className="w-full max-w-sm space-y-8">
        <div className="space-y-3 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] shadow-[var(--shadow-sm)]">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M5 12.5L9.5 17L19 7"
                stroke="var(--accent)"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <h1 className="font-serif-display text-[32px] font-medium leading-tight tracking-[-0.02em]">
            Track Daily
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            A quiet place to log what you learn, synced across your laptop and phone.
          </p>
        </div>

        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)] space-y-5">
          {sentTo ? (
            <div className="space-y-4 py-2 text-center">
              <CheckCircle2 className="mx-auto h-9 w-9 text-[var(--accent)]" strokeWidth={1.75} />
              <div className="space-y-1">
                <h2 className="text-[16px] font-semibold">Check your email</h2>
                <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
                  We sent a sign-in link to <strong className="text-[var(--text)]">{sentTo}</strong>.
                  Tap it on this device to continue.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSentTo(null)
                  setEmail('')
                }}
                className="text-[13px] font-medium text-[var(--accent)] hover:underline"
              >
                Use a different email
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={handleGoogle}
                disabled={loading !== null}
                className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] px-4 py-2.5 text-[14px] font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-muted)] disabled:opacity-60"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                  />
                </svg>
                {loading === 'google' ? 'Connecting…' : 'Continue with Google'}
              </button>

              <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                <span className="h-px flex-1 bg-[var(--border)]" />
                or
                <span className="h-px flex-1 bg-[var(--border)]" />
              </div>

              <form onSubmit={handleMagicLink} className="space-y-3">
                <div>
                  <label htmlFor="auth-email" className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                    <input
                      id="auth-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg)] py-2.5 pl-9 pr-3 text-[14px] text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading !== null || !email.trim()}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-[14px] font-medium text-[var(--accent-contrast)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-55"
                >
                  {loading === 'magic' ? 'Sending link…' : 'Send magic link'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>

              {error && (
                <p className="rounded-xl bg-[var(--danger-soft)] px-3 py-2 text-[12px] text-[var(--danger)]">
                  {error}
                </p>
              )}
            </>
          )}
        </div>

        <p className="text-center text-xs text-[var(--text-muted)]">
          Just exploring?{' '}
          <button
            type="button"
            onClick={onUseLocalPreview}
            className="font-medium text-[var(--text-secondary)] underline underline-offset-2 hover:text-[var(--text)]"
          >
            Continue in local preview
          </button>
        </p>
      </div>
    </div>
  )
}
