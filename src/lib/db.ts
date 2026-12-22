import { DEFAULT_CATEGORIES } from '../data/mockData'
import type { Category, Profile, StudyLog, ThemeMode } from '../types'
import { supabase } from './supabase'

function requireClient() {
  if (!supabase) throw new Error('Supabase is not configured.')
  return supabase
}

export async function fetchUserData(userId: string): Promise<{
  profile: Profile
  categories: Category[]
  logs: StudyLog[]
}> {
  const client = requireClient()

  // 1. Profile (ensure row exists)
  let { data: profileRow, error: profileErr } = await client
    .from('profiles')
    .select('id, display_name, why_note, theme')
    .eq('id', userId)
    .maybeSingle()

  if (profileErr) throw profileErr

  if (!profileRow) {
    const { data: inserted, error: insertErr } = await client
      .from('profiles')
      .insert({ id: userId, display_name: '', why_note: '', theme: 'system' })
      .select('id, display_name, why_note, theme')
      .single()
    if (insertErr) throw insertErr
    profileRow = inserted
  }

  // 2. Categories (auto-seed default 7 if empty)
  let { data: catRows, error: catErr } = await client
    .from('categories')
    .select('id, name, color, sort_order, is_archived')
    .eq('user_id', userId)
    .order('sort_order', { ascending: true })

  if (catErr) throw catErr

  if (!catRows || catRows.length === 0) {
    const seedPayload = DEFAULT_CATEGORIES.map((c) => ({
      user_id: userId,
      name: c.name,
      color: c.color,
      sort_order: c.sort_order,
      is_archived: false,
    }))
    const { data: seeded, error: seedErr } = await client
      .from('categories')
      .insert(seedPayload)
      .select('id, name, color, sort_order, is_archived')
      .order('sort_order', { ascending: true })
    if (seedErr) throw seedErr
    catRows = seeded ?? []
  }

  // 3. Study logs
  const { data: logRows, error: logErr } = await client
    .from('study_logs')
    .select('id, category_id, topic, minutes, notes, log_date, created_at, updated_at')
    .eq('user_id', userId)
    .order('log_date', { ascending: false })
    .order('created_at', { ascending: false })

  if (logErr) throw logErr

  return {
    profile: {
      id: profileRow.id,
      display_name: profileRow.display_name ?? '',
      why_note: profileRow.why_note ?? '',
      theme: (profileRow.theme as ThemeMode) ?? 'system',
    },
    categories: (catRows ?? []) as Category[],
    logs: (logRows ?? []) as StudyLog[],
  }
}

export async function updateProfileRow(
  userId: string,
  patch: Partial<Pick<Profile, 'display_name' | 'why_note' | 'theme'>>,
): Promise<void> {
  const client = requireClient()
  const { error } = await client.from('profiles').update(patch).eq('id', userId)
  if (error) throw error
}

export async function insertCategoryRow(
  userId: string,
  payload: { name: string; color: string; sort_order: number },
): Promise<Category> {
  const client = requireClient()
  const { data, error } = await client
    .from('categories')
    .insert({ user_id: userId, ...payload, is_archived: false })
    .select('id, name, color, sort_order, is_archived')
    .single()
  if (error) throw error
  return data as Category
}

export async function updateCategoryRow(
  id: string,
  patch: Partial<Pick<Category, 'name' | 'color' | 'sort_order' | 'is_archived'>>,
): Promise<void> {
  const client = requireClient()
  const { error } = await client.from('categories').update(patch).eq('id', id)
  if (error) throw error
}

export async function insertLogRow(
  userId: string,
  payload: {
    id?: string
    category_id: string
    topic: string
    minutes: number | null
    notes: string | null
    log_date: string
  },
): Promise<StudyLog> {
  const client = requireClient()
  const { data, error } = await client
    .from('study_logs')
    .insert({ user_id: userId, ...payload })
    .select('id, category_id, topic, minutes, notes, log_date, created_at, updated_at')
    .single()
  if (error) throw error
  return data as StudyLog
}

export async function updateLogRow(
  id: string,
  patch: {
    category_id: string
    topic: string
    minutes: number | null
    notes: string | null
    log_date: string
  },
): Promise<StudyLog> {
  const client = requireClient()
  const { data, error } = await client
    .from('study_logs')
    .update(patch)
    .eq('id', id)
    .select('id, category_id, topic, minutes, notes, log_date, created_at, updated_at')
    .single()
  if (error) throw error
  return data as StudyLog
}

export async function deleteLogRow(id: string): Promise<void> {
  const client = requireClient()
  const { error } = await client.from('study_logs').delete().eq('id', id)
  if (error) throw error
}
