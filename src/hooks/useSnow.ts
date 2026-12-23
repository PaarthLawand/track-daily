import { useState } from 'react'

const STORAGE_KEY = 'track-daily:snow'

export function useSnow() {
  const [enabled, setEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (saved === 'false') return false
      if (saved === 'true') return true
    } catch {
      // ignore storage errors
    }
    return true
  })

  const setSnowEnabled = (next: boolean) => {
    setEnabled(next)
    try {
      localStorage.setItem(STORAGE_KEY, String(next))
    } catch {
      // ignore storage errors
    }
  }

  const toggleSnow = () => setSnowEnabled(!enabled)

  return { snowEnabled: enabled, setSnowEnabled, toggleSnow }
}
