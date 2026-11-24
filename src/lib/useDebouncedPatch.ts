import { useCallback, useEffect, useRef } from 'react'

/**
 * Autosave helper: merges partial updates and calls `save` once typing
 * pauses for `delay` ms. Pending changes are flushed on unmount, so nothing
 * is lost when the user navigates away mid-edit.
 *
 * Usage: `const { queue, flush } = useDebouncedPatch(fn)` → `queue({ title })`, `flush()`.
 */
export function useDebouncedPatch<T extends object>(save: (patch: T) => void, delay = 700) {
  const saveRef = useRef(save)
  useEffect(() => {
    saveRef.current = save
  })
  const pending = useRef<Partial<T> | null>(null)
  const timer = useRef<number | undefined>(undefined)

  const flush = useCallback(() => {
    window.clearTimeout(timer.current)
    timer.current = undefined
    if (pending.current) {
      const patch = pending.current as T
      pending.current = null
      saveRef.current(patch)
    }
  }, [])

  const queue = useCallback(
    (patch: Partial<T>) => {
      pending.current = { ...pending.current, ...patch }
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(flush, delay)
    },
    [delay, flush],
  )

  useEffect(() => flush, [flush])

  return { queue, flush }
}
