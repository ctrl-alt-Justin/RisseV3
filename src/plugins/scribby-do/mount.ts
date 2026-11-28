import { createApp } from 'vue'
import BreadboardLab from './components/breadboard/BreadboardLab.vue'

export function mountScribbyDo(element: HTMLElement, props: {
  storageKey: string
  moduleTitle: string
  mentorGuide: string
  lessonId?: string
  canAskRisse: boolean
  onClose: () => void
}) {
  const simulator = createApp(BreadboardLab, props)
  simulator.mount(element)
  return () => simulator.unmount()
}
