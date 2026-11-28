<template>
  <div
    class="sdo-root"
    :class="{ 'is-split': layoutMode === 'split' }"
    :style="{ backgroundImage: `url(${ASSETS.background})` }"
  >
    <!-- Double-line hand-drawn border overlay from original design -->
    <img class="sdo-border" :src="ASSETS.doubleBorder" alt="" aria-hidden="true" />

    <!-- Close button (top-right corner of sketch frame) -->
    <button class="sdo-close" :class="{ 'sdo-close--intro': screen === 'intro' }" @click="handleClose" title="Close Scribby Do">
      <img :src="screen === 'intro' ? ASSETS.closeNoBorder : ASSETS.closeWithBorder" alt="Close" />
    </button>

    <!-- STATE A: Introduction Screen -->
    <IntroductionScreen
      v-if="screen === 'intro'"
      :modules-label="modulesLabel || 'Modules'"
      :layout-mode="layoutMode || 'full'"
      @start="screen = 'workspace'"
      @go-to-modules="emit('go-to-modules')"
      @toggle-split="emit('toggle-split')"
    />

    <!-- STATE B + C: Workspace (empty -> active with large breadboard) -->
    <WorkspaceView
      v-else-if="screen === 'workspace'"
      :circuit="circuit"
      :guide-step="guideStep"
      :debug-mode="debugMode"
      :module-title="moduleTitle"
      :mentor-guide="mentorGuide"
      :lesson-id="lessonId"
      :can-ask-risse="canAskRisse"
      :modules-label="modulesLabel || 'Modules'"
      :layout-mode="layoutMode || 'full'"
      @update-circuit="onCircuitUpdate"
      @guide-advance="guideStep = $event"
      @reset="resetCircuit"
      @export="exportCircuit"
      @go-to-modules="emit('go-to-modules')"
      @toggle-split="emit('toggle-split')"
    />

    <!-- Dev debug toggle — only in development -->
    <button
      v-if="isDev"
      class="sdo-debug-toggle"
      @click="debugMode = !debugMode"
    >{{ debugMode ? '🔴 Debug OFF' : '🟢 Debug ON' }}</button>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue';
import IntroductionScreen from './IntroductionScreen.vue';
import WorkspaceView from './WorkspaceView.vue';
import { ASSETS } from '../../engine/breadboard/assets';
import type { CircuitState, GuideStep } from '../../types/breadboard/circuit';

const screen = ref<'intro' | 'workspace'>('intro');
const debugMode = ref(false);
const isDev = import.meta.env.DEV;
const props = defineProps<{
  storageKey: string;
  moduleTitle: string;
  mentorGuide: string;
  lessonId?: string;
  canAskRisse: boolean;
  modulesLabel?: string;
  layoutMode?: 'full' | 'split';
}>();
const emit = defineEmits<{ close: []; 'go-to-modules': []; 'toggle-split': [] }>();

// ── Circuit state ──────────────────────────────────────────────────────────
const emptyCircuit = (): CircuitState => ({
  version: 1,
  components: [],
  wires: [],
  powerMap: {},
});

const circuit = ref<CircuitState>(emptyCircuit());

// ── Guide progression ──────────────────────────────────────────────────────
const guideStep = ref<GuideStep>('intro');

watch(screen, (s) => {
  if (s === 'workspace') {
    const hasBreadboard = circuit.value.components.some(c => c.type === 'breadboard');
    guideStep.value = hasBreadboard ? 'place-battery' : 'place-breadboard';
  }
});

// Advance guide based on circuit state
watch(() => circuit.value.components, (comps) => {
  const hasBreadboard = comps.some(c => c.type === 'breadboard');
  const hasBattery = comps.some(c => c.type === 'battery');
  const hasLed = comps.some(c => c.type === 'led');

  if (!hasBreadboard) {
    guideStep.value = 'place-breadboard';
  } else if (!hasBattery) {
    guideStep.value = 'place-battery';
  } else if (guideStep.value === 'place-battery') {
    guideStep.value = 'connect-positive';
  } else if (hasLed && guideStep.value === 'powered') {
    guideStep.value = 'connect-led';
  }
}, { deep: true });

// ── Circuit persistence (session) ─────────────────────────────────────────
function onCircuitUpdate(newCircuit: CircuitState) {
  circuit.value = newCircuit;
  try {
    sessionStorage.setItem(props.storageKey, JSON.stringify(newCircuit));
  } catch {
    // The live circuit remains available if browser storage is disabled.
  }
}

// ── Close handler ──────────────────────────────────────────────────────────
function handleClose() {
  emit('close');
}

// ── Export/Import ──────────────────────────────────────────────────────────
function exportCircuit() {
  const json = JSON.stringify(circuit.value, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `scribbydo-circuit-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function resetCircuit() {
  if (confirm('Reset circuit? All components and wires will be cleared.')) {
    circuit.value = emptyCircuit();
    guideStep.value = 'place-breadboard';
    try {
      sessionStorage.removeItem(props.storageKey);
    } catch {
      // The live circuit is already reset.
    }
  }
}

// Restore from session on mount
onMounted(() => {
  try {
    const saved = sessionStorage.getItem(props.storageKey);
    if (saved) {
      const parsed = JSON.parse(saved) as CircuitState;
      if (parsed?.version === 1 && Array.isArray(parsed.components) && Array.isArray(parsed.wires)) {
        // Auto-migrate legacy battery dimensions (always enforce 220×117 for battery.png)
        parsed.components = (parsed.components || []).map(c => {
          if (c.type === 'battery') {
            return { ...c, width: 220, height: 117 };
          }
          return c;
        });
        circuit.value = parsed;
        const hasBoard = parsed.components.some(c => c.type === 'breadboard');
        if (hasBoard) {
          screen.value = 'workspace';
          guideStep.value = 'place-battery';
        }
      }
    }
  } catch {
    // An unreadable saved circuit starts with a clean board.
  }
});

defineExpose({ exportCircuit, resetCircuit });
</script>

<style scoped>
.sdo-root {
  position: fixed;
  inset: 0;
  container-type: inline-size;
  container-name: sdo-lab;
  background-size: cover;
  background-position: center;
  overflow: hidden;
  font-family: 'Comic Sans MS', 'Chalkboard SE', 'Quicksand', 'Nunito', system-ui, sans-serif;
  font-size: 16px;
  z-index: 9000;
  user-select: none;
}

.sdo-root.is-split {
  position: relative;
  inset: auto;
  width: 100%;
  height: 100%;
  z-index: auto;
}

.sdo-border {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: fill;
  pointer-events: none;
  z-index: 100;
}

.sdo-close {
  position: absolute;
  top: 16px;
  right: 18px;
  background: none;
  border: none;
  cursor: pointer;
  z-index: 200;
  padding: 0;
  transition: transform 0.15s ease;
  display: flex;
  align-items: center;
  justify-content: center;
}
.sdo-close:hover {
  transform: scale(1.1);
}
.sdo-close img {
  width: 40px;
  height: 40px;
  object-fit: contain;
}
.sdo-close--intro img {
  width: 28px;
  height: 38px;
}

.sdo-debug-toggle {
  position: absolute;
  bottom: 6px;
  left: 10px;
  z-index: 250;
  background: rgba(0,0,0,0.75);
  color: #fff;
  border: none;
  border-radius: 6px;
  padding: 3px 8px;
  font-size: 11px;
  cursor: pointer;
}
</style>
