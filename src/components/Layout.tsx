import type { ReactNode } from 'react'
import { BookOpen, Clock, Monitor, Moon, Plus, Settings, Snowflake, Sun } from 'lucide-react'
import type { AppTab, ThemeMode } from '../types'
import { InteractiveSnow } from './InteractiveSnow'

interface LayoutProps {
  activeTab: AppTab
  onTabChange: (tab: AppTab) => void
  onOpenLog: () => void
  themeMode: ThemeMode
  resolvedTheme: 'light' | 'dark'
  onCycleTheme: () => void
  snowEnabled: boolean
  onToggleSnow: () => void
  children: ReactNode
}

const NAV_ITEMS: { id: AppTab; label: string; icon: typeof BookOpen }[] = [
  { id: 'home', label: 'Today', icon: BookOpen },
  { id: 'history', label: 'History', icon: Clock },
  { id: 'settings', label: 'Settings', icon: Settings },
]

export function Layout({
  activeTab,
  onTabChange,
  onOpenLog,
  themeMode,
  resolvedTheme,
  onCycleTheme,
  snowEnabled,
  onToggleSnow,
  children,
}: LayoutProps) {
  const ThemeIcon = themeMode === 'light' ? Sun : themeMode === 'dark' ? Moon : Monitor
  const themeLabel =
    themeMode === 'light' ? 'Light theme' : themeMode === 'dark' ? 'Dark theme' : 'System theme'

  return (
    <div className="relative min-h-[100dvh] flex flex-col bg-[var(--bg)] text-[var(--text)]">
      {snowEnabled && <InteractiveSnow resolvedTheme={resolvedTheme} />}

      {/* Desktop / tablet slim top bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/88 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4 sm:px-6">
          <button
            type="button"
            onClick={() => onTabChange('home')}
            className="flex items-center gap-2.5 text-left focus:outline-none group"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] transition-colors group-hover:border-[var(--accent)]">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M5 12.5L9.5 17L19 7"
                  stroke="var(--accent)"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span className="font-serif-display text-[17px] font-medium tracking-[-0.01em]">
              Track Daily
            </span>
          </button>

          {/* Desktop center nav */}
          <nav className="hidden sm:flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] p-1 shadow-[var(--shadow-sm)]">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onTabChange(id)}
                  className={[
                    'flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors',
                    active
                      ? 'bg-[var(--surface-muted)] text-[var(--text)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text)]',
                  ].join(' ')}
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={1.9} />
                  {label}
                </button>
              )
            })}
          </nav>

          {/* Right actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleSnow}
              title={snowEnabled ? 'Turn off winter snow' : 'Turn on winter snow'}
              aria-label={snowEnabled ? 'Turn off winter snow' : 'Turn on winter snow'}
              aria-pressed={snowEnabled}
              className={[
                'flex h-8 w-8 items-center justify-center rounded-full border transition-colors',
                snowEnabled
                  ? 'border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text)]',
              ].join(' ')}
            >
              <Snowflake className="h-4 w-4" strokeWidth={1.85} />
            </button>
            <button
              type="button"
              onClick={onCycleTheme}
              title={`${themeLabel} (click to switch)`}
              aria-label={`${themeLabel}. Click to cycle theme.`}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)]"
            >
              <ThemeIcon className="h-4 w-4" strokeWidth={1.8} />
            </button>
            <button
              type="button"
              onClick={onOpenLog}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-[13px] font-medium text-[var(--accent-contrast)] transition-colors hover:bg-[var(--accent-hover)]"
            >
              <Plus className="h-4 w-4" strokeWidth={2.2} />
              Log work
            </button>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="relative z-10 mx-auto w-full max-w-3xl flex-1 px-4 pt-6 pb-28 sm:px-6 sm:pt-10 sm:pb-16">
        {children}
      </main>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Primary"
        className="sm:hidden fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-md pb-safe"
      >
        <div className="mx-auto grid max-w-md grid-cols-3 px-2 pt-2">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id
            return (
              <button
                key={id}
                type="button"
                onClick={() => onTabChange(id)}
                className={[
                  'flex flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition-colors',
                  active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]',
                ].join(' ')}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.1 : 1.75} />
                <span>{label}</span>
              </button>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
