import { createApp, h, reactive } from 'vue'
import BreadboardLab from './components/breadboard/BreadboardLab.vue'

export interface ScribbyDoMountProps {
  storageKey: string
  moduleTitle: string
  mentorGuide: string
  lessonId?: string
  canAskRisse: boolean
  modulesLabel?: string
  layoutMode?: 'full' | 'split'
  onClose: () => void
  onGoToModules: () => void
  onToggleSplit?: () => void
}

export interface ScribbyDoMountHandle {
  update: (patch: Partial<ScribbyDoMountProps>) => void
  unmount: () => void
}

export function mountScribbyDo(element: HTMLElement, initialProps: ScribbyDoMountProps): ScribbyDoMountHandle {
  const state = reactive<ScribbyDoMountProps>({ ...initialProps })
  const simulator = createApp({
    render: () => h(BreadboardLab, state),
  })
  simulator.mount(element)
  return {
    update(patch) {
      Object.assign(state, patch)
    },
    unmount() {
      simulator.unmount()
    },
  }
}
