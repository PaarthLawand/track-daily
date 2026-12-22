import type { Category, Profile, StudyLog } from '../types'
import { addDays, getLocalDateString } from '../utils/date'

export const CATEGORY_SWATCHES = [
  '#2B5CD9', // cobalt
  '#0F766E', // deep teal
  '#4F46E5', // indigo
  '#0284C7', // cerulean
  '#64748B', // cool slate
  '#7C3AED', // violet
  '#059669', // emerald
  '#B45309', // amber
  '#BE123C', // crimson
]

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat-dsa', name: 'DSA', color: '#2B5CD9', sort_order: 0, is_archived: false },
  { id: 'cat-core', name: 'Core Subjects', color: '#059669', sort_order: 1, is_archived: false },
  { id: 'cat-dev', name: 'Development', color: '#0284C7', sort_order: 2, is_archived: false },
  { id: 'cat-sd', name: 'System Design', color: '#7C3AED', sort_order: 3, is_archived: false },
  { id: 'cat-cloud', name: 'Cloud', color: '#0F766E', sort_order: 4, is_archived: false },
  { id: 'cat-ai', name: 'AI', color: '#B45309', sort_order: 5, is_archived: false },
  { id: 'cat-ip', name: 'Interview Prep', color: '#BE123C', sort_order: 6, is_archived: false },
]

export const INITIAL_PROFILE: Profile = {
  id: 'demo-user',
  display_name: 'Patty',
  why_note:
    "I'm building calm, steady momentum toward roles where I can design real systems and feel proud of my craft. One honest session a day beats cramming every weekend.",
  theme: 'system',
}

export const GREETING_TEMPLATES = [
  (name: string) => `Let's do it, ${name}.`,
  (name: string) => `Small steps add up, ${name}.`,
  (name: string) => `One focused session today, ${name}.`,
  (name: string) => `Quiet progress counts, ${name}.`,
  (name: string) => `Show up for an hour, ${name}.`,
  (name: string) => `Keep the thread going, ${name}.`,
]

export function getGreeting(name: string, indexOffset = 0): string {
  const safeName = name.trim() || 'friend'
  const daySeed = Math.floor(Date.now() / (1000 * 60 * 60 * 24))
  const idx = Math.abs(daySeed + indexOffset) % GREETING_TEMPLATES.length
  return GREETING_TEMPLATES[idx](safeName)
}

function makeLog(
  id: string,
  daysAgo: number,
  category_id: string,
  topic: string,
  minutes: number | null,
  notes: string | null = null,
): StudyLog {
  const log_date = addDays(getLocalDateString(), -daysAgo)
  const ts = `${log_date}T10:00:00.000Z`
  return {
    id,
    category_id,
    topic,
    minutes,
    notes,
    log_date,
    created_at: ts,
    updated_at: ts,
  }
}

export const INITIAL_LOGS: StudyLog[] = [
  // Today
  makeLog('log-1', 0, 'cat-dsa', 'Sliding window — longest substring without repeats', 45, 'Re-did it cleanly without hints; watch the left pointer shrink condition.'),
  makeLog('log-2', 0, 'cat-sd', 'Read Dynamo paper notes on consistent hashing', 30, 'Virtual nodes help balance uneven shard distribution.'),

  // Active streak days
  makeLog('log-3', 1, 'cat-dev', 'Built optimistic toast undo flow in React', 60, null),
  makeLog('log-4', 1, 'cat-ai', 'Compared RAG chunk sizes on sample docs', 40, '512 tokens with 64 overlap gave cleaner citations.'),
  makeLog('log-5', 2, 'cat-core', 'OS deadlocks & Banker’s algorithm review', 50, null),
  makeLog('log-6', 3, 'cat-cloud', 'Practiced IAM least-privilege policies', 35, null),
  makeLog('log-7', 4, 'cat-dsa', 'Binary search on answer — Koko eating bananas', 45, 'Pattern clicked finally.'),
  makeLog('log-8', 5, 'cat-ip', 'Drafted 2 STAR stories around production debugging', 30, null),
  makeLog('log-9', 6, 'cat-dev', 'Reviewed SQL indexing & EXPLAIN ANALYZE output', 55, 'Composite index order matters for range filters.'),

  // Older history across ~10 weeks for a believable mini heatmap
  makeLog('log-10', 8, 'cat-dsa', 'Graph BFS shortest path problems', 60, null),
  makeLog('log-11', 9, 'cat-sd', 'URL shortener capacity estimation', 40, null),
  makeLog('log-12', 10, 'cat-ai', 'Transformer attention mechanics walkthrough', 75, null),
  makeLog('log-13', 10, 'cat-cloud', 'Docker multi-stage build optimization', 30, null),
  makeLog('log-14', 12, 'cat-core', 'TCP 3-way handshake vs QUIC notes', 35, null),
  makeLog('log-15', 14, 'cat-dsa', 'Dynamic programming — house robber I & II', 50, null),
  makeLog('log-16', 15, 'cat-dev', 'Implemented debounced search input hook', 25, null),
  makeLog('log-17', 16, 'cat-ip', 'Mock behavioral round with timer', 45, 'Keep answers under 2 minutes.'),
  makeLog('log-18', 19, 'cat-sd', 'Rate limiter — token bucket vs leaky bucket', 50, null),
  makeLog('log-19', 20, 'cat-dsa', 'Monotonic stack — daily temperatures', 40, null),
  makeLog('log-20', 22, 'cat-ai', 'Prompt evaluation rubric draft', 35, null),
  makeLog('log-21', 23, 'cat-cloud', 'S3 lifecycle rules & CloudFront caching headers', 45, null),
  makeLog('log-22', 26, 'cat-core', 'Database isolation levels & phantom reads', 55, null),
  makeLog('log-23', 28, 'cat-dsa', 'Trie insert/search/prefix implementation', 40, null),
  makeLog('log-24', 31, 'cat-dev', 'Accessible modal focus trapping & escape handling', 50, null),
  makeLog('log-25', 34, 'cat-sd', 'News feed fan-out on write vs read', 60, null),
  makeLog('log-26', 37, 'cat-dsa', 'Heap — merge k sorted lists', 45, null),
  makeLog('log-27', 41, 'cat-ip', 'System design storytelling outline', 30, null),
  makeLog('log-28', 44, 'cat-ai', 'Fine-tuning vs LoRA trade-offs reading', 40, null),
  makeLog('log-29', 48, 'cat-core', 'Virtual memory paging & TLB hits', 50, null),
  makeLog('log-30', 52, 'cat-cloud', 'VPC subnets & NAT gateway diagram', 45, null),
  makeLog('log-31', 56, 'cat-dsa', 'Backtracking — subsets & combinations', 55, null),
  makeLog('log-32', 61, 'cat-dev', 'CSS container queries quick experiment', 30, null),
]
