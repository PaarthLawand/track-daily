import { useState, type FormEvent } from 'react'
import {
  Archive,
  Check,
  Cloud,
  Download,
  LogOut,
  Monitor,
  Moon,
  Plus,
  RotateCcw,
  Snowflake,
  Sun,
} from 'lucide-react'
import type { Category, Profile, StudyLog, ThemeMode } from '../types'
import { CATEGORY_SWATCHES } from '../data/mockData'

interface SettingsViewProps {
  profile: Profile
  categories: Category[]
  logs: StudyLog[]
  themeMode: ThemeMode
  snowEnabled: boolean
  isCloudSynced: boolean
  userEmail?: string | null
  onSignOut?: () => void
  onThemeChange: (mode: ThemeMode) => void
  onToggleSnow: () => void
  onUpdateProfile: (patch: Partial<Pick<Profile, 'display_name' | 'why_note'>>) => void
  onAddCategory: (name: string, color: string) => void
  onRenameCategory: (id: string, name: string) => void
  onRecolorCategory: (id: string, color: string) => void
  onToggleArchiveCategory: (id: string) => void
  onExport: (format: 'csv' | 'json') => void
}

export function SettingsView({
  profile,
  categories,
  logs,
  themeMode,
  snowEnabled,
  isCloudSynced,
  userEmail,
  onSignOut,
  onThemeChange,
  onToggleSnow,
  onUpdateProfile,
  onAddCategory,
  onRenameCategory,
  onRecolorCategory,
  onToggleArchiveCategory,
  onExport,
}: SettingsViewProps) {
  const [nameDraft, setNameDraft] = useState(profile.display_name)
  const [whyDraft, setWhyDraft] = useState(profile.why_note)
  const [newCatName, setNewCatName] = useState('')
  const [newCatColor, setNewCatColor] = useState(CATEGORY_SWATCHES[0])
  const [editingCatId, setEditingCatId] = useState<string | null>(null)
  const [editingCatName, setEditingCatName] = useState('')
  const [colorPickerCatId, setColorPickerCatId] = useState<string | null>(null)

  const activeCats = categories.filter((c) => !c.is_archived)
  const archivedCats = categories.filter((c) => c.is_archived)
  const logCounts = logs.reduce<Map<string, number>>((acc, l) => {
    acc.set(l.category_id, (acc.get(l.category_id) ?? 0) + 1)
    return acc
  }, new Map())

  const handleAddCat = (e: FormEvent) => {
    e.preventDefault()
    const clean = newCatName.trim()
    if (!clean) return
    onAddCategory(clean, newCatColor)
    setNewCatName('')
    const nextIdx = (CATEGORY_SWATCHES.indexOf(newCatColor) + 1) % CATEGORY_SWATCHES.length
    setNewCatColor(CATEGORY_SWATCHES[nextIdx])
  }

  const commitRename = (id: string) => {
    const clean = editingCatName.trim()
    if (clean) onRenameCategory(id, clean)
    setEditingCatId(null)
  }

  const themeOptions: { id: ThemeMode; label: string; icon: typeof Sun }[] = [
    { id: 'system', label: 'System', icon: Monitor },
    { id: 'light', label: 'Light', icon: Sun },
    { id: 'dark', label: 'Dark', icon: Moon },
  ]

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif-display text-[30px] sm:text-[34px] leading-tight tracking-[-0.02em]">
          Settings
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          {isCloudSynced
            ? 'Your entries and settings are synced to your account.'
            : 'Local preview mode — connect Supabase (.env.local) to enable sign-in and cloud sync.'}
        </p>
      </div>

      {/* Profile */}
      <section className="space-y-3">
        <h2 className="text-xs font-medium uppercase tracking-[0.09em] text-[var(--text-muted)]">
          Profile &amp; reminder
        </h2>
        <div
          data-snow-surface="card"
          className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)]"
        >
          <div>
            <label htmlFor="display-name" className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Your name
            </label>
            <input
              id="display-name"
              type="text"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              onBlur={() => onUpdateProfile({ display_name: nameDraft.trim() || 'friend' })}
              className="w-full max-w-xs rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-[14px] text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="why-note" className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Why you started
            </label>
            <textarea
              id="why-note"
              rows={3}
              value={whyDraft}
              onChange={(e) => setWhyDraft(e.target.value)}
              onBlur={() => onUpdateProfile({ why_note: whyDraft.trim() })}
              className="w-full resize-none rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-[14px] leading-relaxed text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Appearance */}
      <section className="space-y-3">
        <h2 className="text-xs font-medium uppercase tracking-[0.09em] text-[var(--text-muted)]">
          Appearance
        </h2>
        <div
          data-snow-surface="card"
          className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2 shadow-[var(--shadow-sm)]"
        >
          <div className="grid grid-cols-3 gap-1">
            {themeOptions.map(({ id, label, icon: Icon }) => {
              const active = themeMode === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onThemeChange(id)}
                  className={[
                    'flex items-center justify-center gap-2 rounded-xl py-2.5 text-[13px] font-medium transition-colors',
                    active
                      ? 'bg-[var(--surface-muted)] text-[var(--text)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text)]',
                  ].join(' ')}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              )
            })}
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-[var(--border)] px-3 pt-2.5 pb-1.5">
            <div className="flex items-center gap-2.5">
              <Snowflake className="h-4 w-4 text-[var(--accent)]" strokeWidth={1.9} />
              <div>
                <p className="text-[13px] font-medium text-[var(--text)]">Winter snow</p>
                <p className="text-xs text-[var(--text-muted)]">
                  Gentle snowfall and light snow caps
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={snowEnabled}
              onClick={onToggleSnow}
              className={[
                'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors',
                snowEnabled
                  ? 'border-[var(--accent)] bg-[var(--accent)]'
                  : 'border-[var(--border-strong)] bg-[var(--surface-muted)]',
              ].join(' ')}
            >
              <span
                className={[
                  'inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform',
                  snowEnabled ? 'translate-x-5.5' : 'translate-x-0.5',
                ].join(' ')}
              />
            </button>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-xs font-medium uppercase tracking-[0.09em] text-[var(--text-muted)]">
            Categories
          </h2>
          <span className="text-xs text-[var(--text-muted)]">
            Archiving keeps past logs intact
          </span>
        </div>

        <div
          data-snow-surface="card"
          className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow-sm)] overflow-hidden"
        >
          <ul className="divide-y divide-[var(--border)]">
            {activeCats.map((cat) => {
              const isEditing = editingCatId === cat.id
              const isPickingColor = colorPickerCatId === cat.id
              const count = logCounts.get(cat.id) ?? 0
              return (
                <li key={cat.id} className="px-4 py-3 sm:px-5">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setColorPickerCatId(isPickingColor ? null : cat.id)}
                      title="Change color"
                      aria-label={`Change color for ${cat.name}`}
                      className="h-3.5 w-3.5 shrink-0 rounded-full ring-offset-2 ring-offset-[var(--surface)] transition-transform hover:scale-115 focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                      style={{ backgroundColor: cat.color }}
                    />
                    {isEditing ? (
                      <div className="flex flex-1 items-center gap-2">
                        <input
                          type="text"
                          autoFocus
                          value={editingCatName}
                          onChange={(e) => setEditingCatName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitRename(cat.id)
                            if (e.key === 'Escape') setEditingCatId(null)
                          }}
                          className="flex-1 rounded-lg border border-[var(--accent)] bg-[var(--bg)] px-2.5 py-1 text-[14px] text-[var(--text)] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => commitRename(cat.id)}
                          className="rounded-lg bg-[var(--accent)] p-1.5 text-[var(--accent-contrast)]"
                          aria-label="Save category name"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCatId(cat.id)
                            setEditingCatName(cat.name)
                          }}
                          className="flex-1 text-left text-[14px] font-medium text-[var(--text)] hover:text-[var(--accent)] transition-colors"
                          title="Click to rename"
                        >
                          {cat.name}
                        </button>
                        <span className="text-xs text-[var(--text-muted)] tabular-nums">
                          {count} {count === 1 ? 'log' : 'logs'}
                        </span>
                        <button
                          type="button"
                          onClick={() => onToggleArchiveCategory(cat.id)}
                          title="Archive category"
                          aria-label={`Archive ${cat.name}`}
                          className="rounded-lg p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                  {isPickingColor && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-2 pl-6">
                      {CATEGORY_SWATCHES.map((swatch) => (
                        <button
                          key={swatch}
                          type="button"
                          onClick={() => {
                            onRecolorCategory(cat.id, swatch)
                            setColorPickerCatId(null)
                          }}
                          aria-label={`Set color ${swatch}`}
                          className={[
                            'h-4 w-4 rounded-full transition-transform',
                            cat.color === swatch
                              ? 'scale-125 ring-2 ring-[var(--text)] ring-offset-1 ring-offset-[var(--surface)]'
                              : 'opacity-80 hover:opacity-100 hover:scale-110',
                          ].join(' ')}
                          style={{ backgroundColor: swatch }}
                        />
                      ))}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>

          {/* Add category form */}
          <form
            onSubmit={handleAddCat}
            className="flex flex-wrap items-center gap-2 border-t border-[var(--border)] bg-[var(--bg)]/60 p-3 sm:px-5"
          >
            <div className="flex items-center gap-1">
              {CATEGORY_SWATCHES.slice(0, 6).map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setNewCatColor(swatch)}
                  aria-label={`Pick color ${swatch}`}
                  className={[
                    'h-4 w-4 rounded-full transition-transform',
                    newCatColor === swatch ? 'scale-125 ring-2 ring-[var(--text)] ring-offset-1 ring-offset-[var(--bg)]' : 'opacity-70 hover:opacity-100',
                  ].join(' ')}
                  style={{ backgroundColor: swatch }}
                />
              ))}
            </div>
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Add new category…"
              className="min-w-[140px] flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[13px] text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!newCatName.trim()}
              className="inline-flex items-center gap-1 rounded-full bg-[var(--text)] px-3.5 py-1.5 text-[12px] font-medium text-[var(--bg)] transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </form>

          {/* Archived categories */}
          {archivedCats.length > 0 && (
            <div className="border-t border-[var(--border)] px-4 py-3 sm:px-5">
              <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--text-muted)]">
                Archived
              </p>
              <ul className="space-y-1.5">
                {archivedCats.map((cat) => (
                  <li key={cat.id} className="flex items-center justify-between gap-2 text-[13px] text-[var(--text-secondary)]">
                    <span className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full opacity-60"
                        style={{ backgroundColor: cat.color }}
                      />
                      {cat.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleArchiveCategory(cat.id)}
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Restore
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* Export */}
      <section className="space-y-3">
        <h2 className="text-xs font-medium uppercase tracking-[0.09em] text-[var(--text-muted)]">
          Export data
        </h2>
        <div
          data-snow-surface="card"
          className="flex flex-wrap gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)]"
        >
          <button
            type="button"
            onClick={() => onExport('csv')}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg)] px-4 py-2 text-[13px] font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-muted)]"
          >
            <Download className="h-4 w-4" />
            Download CSV
          </button>
          <button
            type="button"
            onClick={() => onExport('json')}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg)] px-4 py-2 text-[13px] font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-muted)]"
          >
            <Download className="h-4 w-4" />
            Download JSON
          </button>
        </div>
      </section>

      {/* Account */}
      <section className="space-y-3">
        <h2 className="text-xs font-medium uppercase tracking-[0.09em] text-[var(--text-muted)]">
          Account &amp; sync
        </h2>
        <div
          data-snow-surface="card"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-sm)]"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <Cloud className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[14px] font-medium text-[var(--text)]">
                {isCloudSynced ? 'Synced with Supabase' : 'Local preview'}
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                {isCloudSynced
                  ? userEmail || 'Signed in'
                  : 'Add VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY to .env.local'}
              </p>
            </div>
          </div>
          {isCloudSynced && onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg)] px-4 py-2 text-[13px] font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-muted)]"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          )}
        </div>
      </section>
    </div>
  )
}
