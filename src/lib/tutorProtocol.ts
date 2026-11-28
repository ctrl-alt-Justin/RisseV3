export const MAX_QUESTION = 4000
export const MAX_ATTACHMENT = 10000
export const MAX_ANSWER = 14000
export const MAX_HISTORY = 12

export type TutorMode = 'socratic' | 'competition'
export type Attachment = { name: string; text: string }
export type TutorDraft = { question: string; attachment?: Attachment }
export type TutorTurn = TutorDraft & { id: string; answer: string }
export type TutorEvent = { text: string } | { done: true } | { error: string }

export async function* readLines(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    while (true) {
      const { value, done } = await reader.read()
      buffer += decoder.decode(value, { stream: !done })
      let newline = buffer.indexOf('\n')
      while (newline >= 0) {
        yield buffer.slice(0, newline).replace(/\r$/, '')
        buffer = buffer.slice(newline + 1)
        newline = buffer.indexOf('\n')
      }
      if (done) break
    }
    if (buffer) yield buffer
  } finally {
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}
