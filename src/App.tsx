import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { DEFAULT_CATEGORIES, INITIAL_LOGS, INITIAL_PROFILE, getGreeting } from './data/mockData'
import { useTheme } from './hooks/useTheme'
import { useSnow } from './hooks/useSnow'
import {
  deleteLogRow,
  fetchUserData,
  insertCategoryRow,
  insertLogRow,
  updateCategoryRow,
  updateLogRow,
  updateProfileRow,
} from './lib/db'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import type { AppTab, Category, Profile, StudyLog, ThemeMode } from './types'
import { Layout } from './components/Layout'
import { HomeView } from './components/HomeView'
import { HistoryView } from './components/HistoryView'
import { SettingsView } from './components/SettingsView'
import { QuickLogModal } from './components/QuickLogModal'
import { WhyModal } from './components/WhyModal'
import { AuthView } from './components/AuthView'
import { OnboardingView } from './components/OnboardingView'
import { Toast, type ToastData } from './components/Toast'

export function App() {
  const { mode: themeMode, resolvedTheme, setThemeMode } = useTheme()
  const { snowEnabled, toggleSnow } = useSnow()
  const [session, setSession] = useState<Session | null>(null)
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured)
  const [localPreview, setLocalPreview] = useState(!isSupabaseConfigured)
  const [dataLoading, setDataLoading] = useState(false)

  const [activeTab, setActiveTab] = useState<AppTab>('home')
  const [profile, setProfile] = useState<Profile>(INITIAL_PROFILE)
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES)
  const [logs, setLogs] = useState<StudyLog[]>(INITIAL_LOGS)
  const [lastCategoryId, setLastCategoryId] = useState<string>(DEFAULT_CATEGORIES[0].id)

  const [logModalOpen, setLogModalOpen] = useState(false)
  const [editingLog, setEditingLog] = useState<StudyLog | null>(null)
  const [whyOpen, setWhyOpen] = useState(false)
  const [toast, setToast] = useState<ToastData | null>(null)
  const toastTimer = useRef<number | null>(null)

  const isCloudSynced = Boolean(isSupabaseConfigured && session && !localPreview)
  const userId = session?.user.id ?? null

  const showToast = useCallback((message: string, onUndo?: () => void) => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    setToast({ id: Date.now(), message, onUndo })
    toastTimer.current = window.setTimeout(() => {
      setToast(null)
    }, 6000)
  }, [])

  const dismissToast = useCallback(() => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    setToast(null)
  }, [])

  // Subscribe to Supabase auth state
  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setAuthReady(true)
    })
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      if (nextSession) setLocalPreview(false)
    })
    return () => subscription.unsubscribe()
  }, [])

  // Load user data when signed in
  useEffect(() => {
    if (!isCloudSynced || !userId) return
    let cancelled = false
    setDataLoading(true)
    fetchUserData(userId)
      .then((data) => {
        if (cancelled) return
        setProfile(data.profile)
        setCategories(data.categories)
        setLogs(data.logs)
        if (data.categories[0]) setLastCategoryId(data.categories[0].id)
        if (data.profile.theme) setThemeMode(data.profile.theme)
      })
      .catch((err) => {
        console.error('Failed to load cloud data:', err)
        if (!cancelled) showToast('Could not sync data. Please refresh.')
      })
      .finally(() => {
        if (!cancelled) setDataLoading(false)
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCloudSynced, userId])

  // Quietly refresh from Supabase when returning to the tab (keeps laptop & phone in sync)
  useEffect(() => {
    if (!isCloudSynced || !userId) return
    const syncOnFocus = () => {
      if (document.visibilityState !== 'visible') return
      fetchUserData(userId)
        .then((data) => {
          setProfile(data.profile)
          setCategories(data.categories)
          setLogs(data.logs)
        })
        .catch(() => {
          // silent background sync retry next focus
        })
    }
    document.addEventListener('visibilitychange', syncOnFocus)
    return () => document.removeEventListener('visibilitychange', syncOnFocus)
  }, [isCloudSynced, userId])

  const greeting = useMemo(() => getGreeting(profile.display_name), [profile.display_name])

  const openNewLog = useCallback(() => {
    setEditingLog(null)
    setLogModalOpen(true)
  }, [])

  const openEditLog = useCallback((log: StudyLog) => {
    setEditingLog(log)
    setLogModalOpen(true)
  }, [])

  // Keyboard shortcut: press 'N' outside inputs to quickly log work
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement | null
      const tag = target?.tagName.toLowerCase()
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return
      }
      if (logModalOpen || whyOpen) return
      if (isSupabaseConfigured && !session && !localPreview) return
      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault()
        openNewLog()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [logModalOpen, whyOpen, openNewLog, session, localPreview])

  const handleThemeChange = (next: ThemeMode) => {
    setThemeMode(next)
    setProfile((prev) => ({ ...prev, theme: next }))
    if (isCloudSynced && userId) {
      updateProfileRow(userId, { theme: next }).catch((err) =>
        console.error('Failed to save theme:', err),
      )
    }
  }

  const cycleTheme = () => {
    const order: ThemeMode[] = ['system', 'light', 'dark']
    const next = order[(order.indexOf(themeMode) + 1) % order.length]
    handleThemeChange(next)
  }

  const handleUpdateProfile = (patch: Partial<Pick<Profile, 'display_name' | 'why_note'>>) => {
    setProfile((prev) => ({ ...prev, ...patch }))
    if (isCloudSynced && userId) {
      updateProfileRow(userId, patch).catch((err) => {
        console.error('Failed to update profile:', err)
        showToast('Could not save profile change')
      })
    }
  }

  const handleSaveLog = (payload: {
    id?: string
    category_id: string
    topic: string
    minutes: number | null
    notes: string | null
    log_date: string
  }) => {
    const now = new Date().toISOString()

    if (payload.id) {
      const targetId = payload.id
      const previous = logs.find((l) => l.id === targetId)
      setLogs((prev) =>
        prev.map((l) =>
          l.id === targetId ? { ...l, ...payload, id: l.id, updated_at: now } : l,
        ),
      )

      if (isCloudSynced && userId) {
        updateLogRow(targetId, {
          category_id: payload.category_id,
          topic: payload.topic,
          minutes: payload.minutes,
          notes: payload.notes,
          log_date: payload.log_date,
        })
          .then((saved) => {
            setLogs((prev) => prev.map((l) => (l.id === saved.id ? saved : l)))
          })
          .catch((err) => {
            console.error('Failed to update log:', err)
            if (previous) setLogs((prev) => prev.map((l) => (l.id === previous.id ? previous : l)))
            showToast('Could not update entry')
          })
      }

      if (previous) {
        showToast('Entry updated', () => {
          setLogs((prev) => prev.map((l) => (l.id === previous.id ? previous : l)))
          if (isCloudSynced && userId) {
            updateLogRow(previous.id, {
              category_id: previous.category_id,
              topic: previous.topic,
              minutes: previous.minutes,
              notes: previous.notes,
              log_date: previous.log_date,
            }).catch((err) => console.error('Undo update failed:', err))
          }
        })
      }
    } else {
      const tempId = `temp-${Date.now()}`
      const optimistic: StudyLog = {
        id: tempId,
        category_id: payload.category_id,
        topic: payload.topic,
        minutes: payload.minutes,
        notes: payload.notes,
        log_date: payload.log_date,
        created_at: now,
        updated_at: now,
      }
      setLastCategoryId(payload.category_id)
      setLogs((prev) => [optimistic, ...prev])
      showToast('Logged')

      if (isCloudSynced && userId) {
        insertLogRow(userId, {
          category_id: payload.category_id,
          topic: payload.topic,
          minutes: payload.minutes,
          notes: payload.notes,
          log_date: payload.log_date,
        })
          .then((saved) => {
            setLogs((prev) => prev.map((l) => (l.id === tempId ? saved : l)))
          })
          .catch((err) => {
            console.error('Failed to insert log:', err)
            setLogs((prev) => prev.filter((l) => l.id !== tempId))
            showToast('Could not save entry')
          })
      }
    }
  }

  const handleDeleteLog = (log: StudyLog) => {
    setLogs((prev) => prev.filter((l) => l.id !== log.id))
    if (isCloudSynced && userId && !log.id.startsWith('temp-')) {
      deleteLogRow(log.id).catch((err) => {
        console.error('Failed to delete log:', err)
        setLogs((prev) => [log, ...prev])
        showToast('Could not delete entry')
      })
    }

    showToast('Entry deleted', () => {
      setLogs((prev) => [log, ...prev])
      if (isCloudSynced && userId && !log.id.startsWith('temp-')) {
        insertLogRow(userId, {
          id: log.id,
          category_id: log.category_id,
          topic: log.topic,
          minutes: log.minutes,
          notes: log.notes,
          log_date: log.log_date,
        }).catch((err) => console.error('Undo delete failed:', err))
      }
    })
  }

  const handleAddCategory = (name: string, color: string) => {
    const tempId = `temp-cat-${Date.now()}`
    const optimistic: Category = {
      id: tempId,
      name,
      color,
      sort_order: categories.length,
      is_archived: false,
    }
    setCategories((prev) => [...prev, optimistic])
    showToast(`Added “${name}”`)

    if (isCloudSynced && userId) {
      insertCategoryRow(userId, { name, color, sort_order: categories.length })
        .then((saved) => {
          setCategories((prev) => prev.map((c) => (c.id === tempId ? saved : c)))
        })
        .catch((err) => {
          console.error('Failed to add category:', err)
          setCategories((prev) => prev.filter((c) => c.id !== tempId))
          showToast('Could not add category')
        })
    }
  }

  const handleRenameCategory = (id: string, name: string) => {
    const previous = categories.find((c) => c.id === id)
    setCategories((prev) => prev.map((c) => (c.id === id ? { ...c, name } : c)))
    if (isCloudSynced && userId && !id.startsWith('temp-')) {
      updateCategoryRow(id, { name }).catch((err) => {
        console.error('Failed to rename category:', err)
        if (previous) setCategories((prev) => prev.map((c) => (c.id === id ? previous : c)))
        showToast('Could not rename category')
      })
    }
  }

  const handleRecolorCategory = (id: string, color: string) => {
    const previous = categories.find((c) => c.id === id)
    setCategories((prev) => prev.map((c) => (c.id === id ? { ...c, color } : c)))
    if (isCloudSynced && userId && !id.startsWith('temp-')) {
      updateCategoryRow(id, { color }).catch((err) => {
        console.error('Failed to update category color:', err)
        if (previous) setCategories((prev) => prev.map((c) => (c.id === id ? previous : c)))
        showToast('Could not update color')
      })
    }
  }

  const handleToggleArchiveCategory = (id: string) => {
    const target = categories.find((c) => c.id === id)
    if (!target) return
    const nextArchived = !target.is_archived
    setCategories((prev) =>
      prev.map((c) => (c.id === id ? { ...c, is_archived: nextArchived } : c)),
    )
    if (isCloudSynced && userId && !id.startsWith('temp-')) {
      updateCategoryRow(id, { is_archived: nextArchived }).catch((err) => {
        console.error('Failed to archive category:', err)
        setCategories((prev) =>
          prev.map((c) => (c.id === id ? { ...c, is_archived: !nextArchived } : c)),
        )
        showToast('Could not update category')
      })
    }

    showToast(
      nextArchived ? `Archived “${target.name}”` : `Restored “${target.name}”`,
      () => {
        setCategories((prev) =>
          prev.map((c) => (c.id === id ? { ...c, is_archived: !nextArchived } : c)),
        )
        if (isCloudSynced && userId && !id.startsWith('temp-')) {
          updateCategoryRow(id, { is_archived: !nextArchived }).catch((err) =>
            console.error('Undo archive failed:', err),
          )
        }
      },
    )
  }

  const handleSignOut = async () => {
    if (!supabase) return
    await supabase.auth.signOut()
    setSession(null)
    setActiveTab('home')
  }

  const handleExport = (format: 'csv' | 'json') => {
    const catMap = new Map(categories.map((c) => [c.id, c.name]))
    let blob: Blob
    let filename: string
    const stamp = new Date().toISOString().slice(0, 10)

    if (format === 'json') {
      blob = new Blob(
        [JSON.stringify({ exported_at: new Date().toISOString(), profile, categories, logs }, null, 2)],
        { type: 'application/json' },
      )
      filename = `track-daily-${stamp}.json`
    } else {
      const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`
      const header = ['date', 'category', 'topic', 'minutes', 'notes'].join(',')
      const rows = logs.map((l) =>
        [
          l.log_date,
          escapeCsv(catMap.get(l.category_id) ?? 'Unknown'),
          escapeCsv(l.topic),
          l.minutes ?? '',
          escapeCsv(l.notes ?? ''),
        ].join(','),
      )
      blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' })
      filename = `track-daily-${stamp}.csv`
    }

    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
    showToast(`Exported ${filename}`)
  }

  // Auth loading state
  if (!authReady || (isCloudSynced && dataLoading)) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[var(--bg)] text-sm text-[var(--text-muted)]">
        Loading…
      </div>
    )
  }

  // Show Sign-in screen when Supabase is configured and user is not signed in
  if (isSupabaseConfigured && !session && !localPreview) {
    return <AuthView onUseLocalPreview={() => setLocalPreview(true)} />
  }

  // First-time onboarding when signed in and no display name saved yet
  if (isCloudSynced && userId && !profile.display_name.trim()) {
    return (
      <OnboardingView
        onComplete={async ({ display_name, why_note }) => {
          await updateProfileRow(userId, { display_name, why_note })
          setProfile((prev) => ({ ...prev, display_name, why_note }))
        }}
      />
    )
  }

  return (
    <Layout
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onOpenLog={openNewLog}
      themeMode={themeMode}
      resolvedTheme={resolvedTheme}
      onCycleTheme={cycleTheme}
      snowEnabled={snowEnabled}
      onToggleSnow={toggleSnow}
    >
      {activeTab === 'home' && (
        <HomeView
          greeting={greeting}
          logs={logs}
          categories={categories}
          snowEnabled={snowEnabled}
          onOpenLog={openNewLog}
          onOpenWhy={() => setWhyOpen(true)}
          onEditLog={openEditLog}
          onDeleteLog={handleDeleteLog}
        />
      )}

      {activeTab === 'history' && (
        <HistoryView
          logs={logs}
          categories={categories}
          onEditLog={openEditLog}
          onDeleteLog={handleDeleteLog}
        />
      )}

      {activeTab === 'settings' && (
        <SettingsView
          profile={profile}
          categories={categories}
          logs={logs}
          themeMode={themeMode}
          snowEnabled={snowEnabled}
          isCloudSynced={isCloudSynced}
          userEmail={session?.user.email ?? null}
          onSignOut={isCloudSynced ? handleSignOut : undefined}
          onThemeChange={handleThemeChange}
          onToggleSnow={toggleSnow}
          onUpdateProfile={handleUpdateProfile}
          onAddCategory={handleAddCategory}
          onRenameCategory={handleRenameCategory}
          onRecolorCategory={handleRecolorCategory}
          onToggleArchiveCategory={handleToggleArchiveCategory}
          onExport={handleExport}
        />
      )}

      <QuickLogModal
        open={logModalOpen}
        categories={categories}
        editingLog={editingLog}
        lastCategoryId={lastCategoryId}
        onClose={() => setLogModalOpen(false)}
        onSave={handleSaveLog}
      />

      <WhyModal
        open={whyOpen}
        note={profile.why_note}
        onClose={() => setWhyOpen(false)}
        onSave={(nextNote) => {
          handleUpdateProfile({ why_note: nextNote })
          showToast('Note saved')
        }}
      />

      <Toast toast={toast} onDismiss={dismissToast} />
    </Layout>
  )
}

export default App
