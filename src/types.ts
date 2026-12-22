export type ThemeMode = 'system' | 'light' | 'dark'

export type AppTab = 'home' | 'history' | 'settings'

export interface Profile {
  id: string
  display_name: string
  why_note: string
  theme: ThemeMode
}

export interface Category {
  id: string
  name: string
  color: string
  sort_order: number
  is_archived: boolean
}

export interface StudyLog {
  id: string
  category_id: string
  topic: string
  minutes: number | null
  notes: string | null
  log_date: string // Local YYYY-MM-DD
  created_at: string
  updated_at: string
}

export type DateFilterPreset = 'all' | '7d' | '30d' | 'custom'
