import { useEffect, useRef } from 'react'
import { useActiveTicker } from '../lib/useActiveTicker'
import { supabase } from '../lib/supabase'

const FLUSH_EVERY_S = 60

/**
 * Silently records active time on a lesson page (mentor insight; students
 * never see it). Time is saved every minute, when the tab is hidden, and when
 * the student moves to another lesson or leaves. Failures are ignored: the
 * timer must never get in the student's way.
 */
export function useLessonTimer(lessonId: string | null) {
  const pending = useRef(0) // whole seconds not yet saved
  const current = useRef(lessonId)

  const flush = (id: string | null) => {
    const seconds = pending.current
    pending.current = 0
    if (!id || seconds <= 0) return
    void supabase.rpc('add_lesson_time', { p_lesson: id, p_seconds: seconds }).then(
      () => undefined,
      () => undefined,
    )
  }

  useActiveTicker(() => {
    pending.current += 1
    if (pending.current >= FLUSH_EVERY_S) flush(current.current)
  }, !!lessonId)

  // Save what's left when switching lessons or leaving the page.
  useEffect(() => {
    current.current = lessonId
    return () => flush(lessonId)
  }, [lessonId])

  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && flush(current.current)
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [])
}
