import { useCallback, useEffect, useState } from 'react'

export const EXPERIMENTAL_MODE_STORAGE_KEY = 'risse.experimental.enabled'
const EXPERIMENTAL_MODE_EVENT = 'risse-experimental-mode-change'

function readInitialExperimentalMode(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const params = new URLSearchParams(window.location.search)
    if (params.get('beta') === '1') {
      window.localStorage.setItem(EXPERIMENTAL_MODE_STORAGE_KEY, 'true')
      return true
    }
    return window.localStorage.getItem(EXPERIMENTAL_MODE_STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

function writeExperimentalMode(next: boolean): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(EXPERIMENTAL_MODE_STORAGE_KEY, next ? 'true' : 'false')
    window.dispatchEvent(new Event(EXPERIMENTAL_MODE_EVENT))
  } catch {
    // Ignore storage quota / privacy mode restrictions cleanly.
  }
}

export function useExperimentalMode() {
  const [enabled, setEnabledState] = useState<boolean>(readInitialExperimentalMode)

  const setEnabled = useCallback((next: boolean) => {
    setEnabledState(next)
    writeExperimentalMode(next)
  }, [])

  const toggle = useCallback(() => {
    setEnabledState((prev) => {
      const next = !prev
      writeExperimentalMode(next)
      return next
    })
  }, [])

  useEffect(() => {
    const sync = () => {
      try {
        setEnabledState(window.localStorage.getItem(EXPERIMENTAL_MODE_STORAGE_KEY) === 'true')
      } catch {
        // Ignore
      }
    }
    const onStorage = (e: StorageEvent) => {
      if (e.key === EXPERIMENTAL_MODE_STORAGE_KEY) sync()
    }
    window.addEventListener('storage', onStorage)
    window.addEventListener(EXPERIMENTAL_MODE_EVENT, sync)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener(EXPERIMENTAL_MODE_EVENT, sync)
    }
  }, [])

  return { enabled, setEnabled, toggle }
}
