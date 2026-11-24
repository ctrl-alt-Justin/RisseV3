/** "November 14" style date, as used across the design. */
export function formatDay(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })
}

/** First word of a full name, for greetings. */
export function firstName(fullName: string | undefined | null) {
  return fullName?.trim().split(/\s+/)[0] ?? ''
}
