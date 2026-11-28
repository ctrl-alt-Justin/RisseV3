<template>
  <div
    class="sdo-placed"
    :class="{
      'is-breadboard': component.type === 'breadboard',
      'is-selected': isSelected && component.type !== 'breadboard',
      'has-ai-highlight': Boolean(compHighlight),
      'is-move-board-mode': isMoveMode
    }"
    :style="placedStyle"
    @mousedown="startDrag"
    @click.stop="onComponentClick"
    @contextmenu.prevent="onRightClick"
  >
    <!-- RISSE AI Component Highlight Aura & Floating Badge -->
    <div
      v-if="compHighlight"
      class="sdo-ai-comp-aura"
      :style="{
        borderColor: compHighlight.config.strokeColor,
        boxShadow: compHighlight.config.glowShadow,
      }"
    >
      <span
        class="sdo-ai-comp-tag"
        :style="{ backgroundColor: compHighlight.config.strokeColor }"
      >
        {{ compHighlight.config.badgeText }}: {{ compHighlight.label }}
      </span>
    </div>

    <!-- Main component image -->
    <img
      class="sdo-placed__img"
      :src="componentImg"
      :alt="component.type"
      draggable="false"
    />

    <!-- LED glow overlay when lit (anchored over bulb dome) -->
    <img
      v-if="ledLit && component.type === 'led'"
      class="sdo-placed__led-glow"
      :src="ASSETS.led.glow"
      alt="LED glow"
      draggable="false"
    />

    <!-- Battery interactive terminal pads (aligned with loops in battery-with-wires.png) -->
    <template v-if="component.type === 'battery'">
      <!-- Positive terminal pad (Red + loop on right) -->
      <button
        type="button"
        class="sdo-battery-terminal terminal-pos"
        :class="{
          'is-connected': isTerminalConnected('positive'),
          'is-unconnected': !isTerminalConnected('positive'),
          'has-ai-terminal-hl': Boolean(getTerminalAiHighlight('positive'))
        }"
        :title="component.terminals['positive'] ? `+ connected to ${component.terminals['positive']} (click to disconnect)` : 'Click to wire red lead (+)'"
        @mousedown.stop
        @click.stop="$emit('terminal-click', { componentId: component.id, terminal: 'positive', holeId: component.terminals['positive'] })"
      >
        <span
          v-if="getTerminalAiHighlight('positive')"
          class="sdo-ai-term-ring"
          :style="{ borderColor: getTerminalAiHighlight('positive')!.config.strokeColor, boxShadow: getTerminalAiHighlight('positive')!.config.glowShadow }"
        />
      </button>

      <!-- Negative terminal pad (Black – loop on right) -->
      <button
        type="button"
        class="sdo-battery-terminal terminal-neg"
        :class="{
          'is-connected': isTerminalConnected('negative'),
          'is-unconnected': !isTerminalConnected('negative'),
          'has-ai-terminal-hl': Boolean(getTerminalAiHighlight('negative'))
        }"
        :title="component.terminals['negative'] ? `– connected to ${component.terminals['negative']} (click to disconnect)` : 'Click to wire black lead (–)'"
        @mousedown.stop
        @click.stop="$emit('terminal-click', { componentId: component.id, terminal: 'negative', holeId: component.terminals['negative'] })"
      >
        <span
          v-if="getTerminalAiHighlight('negative')"
          class="sdo-ai-term-ring"
          :style="{ borderColor: getTerminalAiHighlight('negative')!.config.strokeColor, boxShadow: getTerminalAiHighlight('negative')!.config.glowShadow }"
        />
      </button>
    </template>

    <!-- Resistor terminal lead pads -->
    <template v-else-if="component.type === 'resistor'">
      <button
        type="button"
        class="sdo-comp-terminal terminal-res-1"
        :class="{
          'is-connected': isTerminalConnected('t1'),
          'is-unconnected': !isTerminalConnected('t1'),
          'has-ai-terminal-hl': Boolean(getTerminalAiHighlight('t1'))
        }"
        :title="component.terminals['t1'] ? `Lead 1 in ${component.terminals['t1']} (click to disconnect)` : 'Lead 1 (unconnected - click to wire)'"
        @mousedown.stop
        @click.stop="$emit('terminal-click', { componentId: component.id, terminal: 't1', holeId: component.terminals['t1'] })"
      >
        <span
          v-if="getTerminalAiHighlight('t1')"
          class="sdo-ai-term-ring"
          :style="{ borderColor: getTerminalAiHighlight('t1')!.config.strokeColor, boxShadow: getTerminalAiHighlight('t1')!.config.glowShadow }"
        />
      </button>
      <button
        type="button"
        class="sdo-comp-terminal terminal-res-2"
        :class="{
          'is-connected': isTerminalConnected('t2'),
          'is-unconnected': !isTerminalConnected('t2'),
          'has-ai-terminal-hl': Boolean(getTerminalAiHighlight('t2'))
        }"
        :title="component.terminals['t2'] ? `Lead 2 in ${component.terminals['t2']} (click to disconnect)` : 'Lead 2 (unconnected - click to wire)'"
        @mousedown.stop
        @click.stop="$emit('terminal-click', { componentId: component.id, terminal: 't2', holeId: component.terminals['t2'] })"
      >
        <span
          v-if="getTerminalAiHighlight('t2')"
          class="sdo-ai-term-ring"
          :style="{ borderColor: getTerminalAiHighlight('t2')!.config.strokeColor, boxShadow: getTerminalAiHighlight('t2')!.config.glowShadow }"
        />
      </button>
    </template>

    <!-- LED terminal leg pads (Anode + and Cathode -) -->
    <template v-else-if="component.type === 'led'">
      <button
        type="button"
        class="sdo-comp-terminal terminal-led-anode"
        :class="{
          'is-connected': isTerminalConnected('anode'),
          'is-unconnected': !isTerminalConnected('anode'),
          'has-ai-terminal-hl': Boolean(getTerminalAiHighlight('anode'))
        }"
        :title="component.terminals['anode'] ? `Anode (+) in ${component.terminals['anode']} (click to disconnect)` : 'Anode (+) (unconnected)'"
        @mousedown.stop
        @click.stop="$emit('terminal-click', { componentId: component.id, terminal: 'anode', holeId: component.terminals['anode'] })"
      >
        <span
          v-if="getTerminalAiHighlight('anode')"
          class="sdo-ai-term-ring"
          :style="{ borderColor: getTerminalAiHighlight('anode')!.config.strokeColor, boxShadow: getTerminalAiHighlight('anode')!.config.glowShadow }"
        />
        <span class="sdo-term-label">+</span>
      </button>
      <button
        type="button"
        class="sdo-comp-terminal terminal-led-cathode"
        :class="{
          'is-connected': isTerminalConnected('cathode'),
          'is-unconnected': !isTerminalConnected('cathode'),
          'has-ai-terminal-hl': Boolean(getTerminalAiHighlight('cathode'))
        }"
        :title="component.terminals['cathode'] ? `Cathode (–) in ${component.terminals['cathode']} (click to disconnect)` : 'Cathode (–) (unconnected)'"
        @mousedown.stop
        @click.stop="$emit('terminal-click', { componentId: component.id, terminal: 'cathode', holeId: component.terminals['cathode'] })"
      >
        <span
          v-if="getTerminalAiHighlight('cathode')"
          class="sdo-ai-term-ring"
          :style="{ borderColor: getTerminalAiHighlight('cathode')!.config.strokeColor, boxShadow: getTerminalAiHighlight('cathode')!.config.glowShadow }"
        />
        <span class="sdo-term-label">–</span>
      </button>
    </template>

    <!-- Push Button terminal pads (4 pins: Top-Left, Top-Right, Bottom-Left, Bottom-Right) -->
    <template v-else-if="component.type === 'push-button'">
      <button
        type="button"
        class="sdo-comp-terminal terminal-btn-t1a"
        :class="{
          'is-connected': isTerminalConnected('t1_a') || isTerminalConnected('t1'),
          'is-unconnected': !isTerminalConnected('t1_a') && !isTerminalConnected('t1'),
          'has-ai-terminal-hl': Boolean(getTerminalAiHighlight('t1_a') || getTerminalAiHighlight('t1'))
        }"
        :title="component.terminals['t1_a'] ? `Pin 1A in ${component.terminals['t1_a']} (click to wire)` : 'Pin 1A (unconnected)'"
        @mousedown.stop
        @click.stop="$emit('terminal-click', { componentId: component.id, terminal: 't1_a', holeId: component.terminals['t1_a'] || component.terminals['t1'] })"
      >
        <span
          v-if="getTerminalAiHighlight('t1_a') || getTerminalAiHighlight('t1')"
          class="sdo-ai-term-ring"
          :style="{ borderColor: (getTerminalAiHighlight('t1_a') || getTerminalAiHighlight('t1'))!.config.strokeColor }"
        />
      </button>
      <button
        type="button"
        class="sdo-comp-terminal terminal-btn-t2a"
        :class="{
          'is-connected': isTerminalConnected('t2_a') || isTerminalConnected('t2'),
          'is-unconnected': !isTerminalConnected('t2_a') && !isTerminalConnected('t2'),
          'has-ai-terminal-hl': Boolean(getTerminalAiHighlight('t2_a') || getTerminalAiHighlight('t2'))
        }"
        :title="component.terminals['t2_a'] ? `Pin 2A in ${component.terminals['t2_a']} (click to wire)` : 'Pin 2A (unconnected)'"
        @mousedown.stop
        @click.stop="$emit('terminal-click', { componentId: component.id, terminal: 't2_a', holeId: component.terminals['t2_a'] || component.terminals['t2'] })"
      >
        <span
          v-if="getTerminalAiHighlight('t2_a') || getTerminalAiHighlight('t2')"
          class="sdo-ai-term-ring"
          :style="{ borderColor: (getTerminalAiHighlight('t2_a') || getTerminalAiHighlight('t2'))!.config.strokeColor }"
        />
      </button>
      <button
        type="button"
        class="sdo-comp-terminal terminal-btn-t1b"
        :class="{
          'is-connected': isTerminalConnected('t1_b'),
          'is-unconnected': !isTerminalConnected('t1_b'),
          'has-ai-terminal-hl': Boolean(getTerminalAiHighlight('t1_b'))
        }"
        :title="component.terminals['t1_b'] ? `Pin 1B in ${component.terminals['t1_b']} (click to wire)` : 'Pin 1B (unconnected)'"
        @mousedown.stop
        @click.stop="$emit('terminal-click', { componentId: component.id, terminal: 't1_b', holeId: component.terminals['t1_b'] })"
      >
        <span
          v-if="getTerminalAiHighlight('t1_b')"
          class="sdo-ai-term-ring"
          :style="{ borderColor: getTerminalAiHighlight('t1_b')!.config.strokeColor }"
        />
      </button>
      <button
        type="button"
        class="sdo-comp-terminal terminal-btn-t2b"
        :class="{
          'is-connected': isTerminalConnected('t2_b'),
          'is-unconnected': !isTerminalConnected('t2_b'),
          'has-ai-terminal-hl': Boolean(getTerminalAiHighlight('t2_b'))
        }"
        :title="component.terminals['t2_b'] ? `Pin 2B in ${component.terminals['t2_b']} (click to wire)` : 'Pin 2B (unconnected)'"
        @mousedown.stop
        @click.stop="$emit('terminal-click', { componentId: component.id, terminal: 't2_b', holeId: component.terminals['t2_b'] })"
      >
        <span
          v-if="getTerminalAiHighlight('t2_b')"
          class="sdo-ai-term-ring"
          :style="{ borderColor: getTerminalAiHighlight('t2_b')!.config.strokeColor }"
        />
      </button>

      <!-- Interactive push button cap (press to complete circuit) -->
      <button
        type="button"
        class="sdo-btn-cap"
        :class="{ 'is-pressed': component.isPressed !== false }"
        :title="component.isPressed !== false ? 'Button pressed (conducting) - click to toggle' : 'Button open - click to toggle'"
        @mousedown.stop
        @click.stop="$emit('toggle-press', component.id)"
      />
    </template>

    <!-- Selected action bubble (Copy / Paste / Remove / Disconnect) -->
    <div v-if="isSelected && component.type !== 'breadboard'" class="sdo-selected-actions" @mousedown.stop>
      <button
        type="button"
        class="sdo-action-btn sdo-action-btn--copy"
        @click.stop="$emit('copy', component.id)"
        title="Copy component (Ctrl+C / Cmd+C)"
      >
        📋 Copy
      </button>
      <button
        v-if="canPaste"
        type="button"
        class="sdo-action-btn sdo-action-btn--paste"
        @click.stop="$emit('paste')"
        title="Paste component (Ctrl+V / Cmd+V)"
      >
        📥 Paste
      </button>
      <button
        type="button"
        class="sdo-action-btn sdo-action-btn--delete"
        @click.stop="$emit('remove', component.id)"
        title="Remove component"
      >
        ✕ Remove
      </button>
      <button
        v-if="hasConnectedTerminals"
        type="button"
        class="sdo-action-btn sdo-action-btn--clear"
        @click.stop="$emit('clear-terminals', component.id)"
        title="Clear terminal connections"
      >
        Disconnect
      </button>
    </div>

    <!-- Debug info overlay -->
    <div v-if="debugMode" class="sdo-placed__debug">
      <div>{{ component.type }}</div>
      <div v-for="(hole, term) in component.terminals" :key="term">
        {{ term }}: {{ hole || 'none' }}
      </div>
    </div>

    <!-- Breadboard Corner Resize Handles (Move Board Mode) -->
    <template v-if="isBoard && isMoveMode">
      <button
        v-for="corner in (['nw', 'ne', 'sw', 'se'] as const)"
        :key="corner"
        type="button"
        class="sdo-resize-handle"
        :class="`sdo-resize-handle--${corner}`"
        :title="`Drag corner to resize breadboard (keeps aspect ratio)`"
        @mousedown.stop="startCornerResize(corner, $event)"
        @click.stop
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onUnmounted } from 'vue';
import { ASSETS } from '../../engine/breadboard/assets';
import type { PlacedComponent, JumperWire } from '../../types/breadboard/circuit';
import {
  getComponentHighlight,
  getTerminalHighlight,
  ROLE_CONFIGS,
  type VisualReference,
  type HighlightRole,
} from '../../engine/breadboard/visualReferences';

const props = defineProps<{
  component: PlacedComponent;
  breadboard?: PlacedComponent | null;
  wires?: JumperWire[];
  canPaste?: boolean;
  pendingWire?: { color: string; startHole: string | null } | null;
  powerMap: Map<string, 'positive' | 'negative'>;
  ledLit: boolean;
  isSelected?: boolean;
  debugMode: boolean;
  activeAiHighlights?: VisualReference[];
  interactionMode?: 'interact' | 'move-board';
}>();

const emit = defineEmits<{
  update: [PlacedComponent];
  remove: [string];
  select: [string];
  copy: [string];
  paste: [];
  'clear-terminals': [string];
  'terminal-click': [{ componentId: string; terminal: string; holeId: string | null }];
  'toggle-press': [string];
  'resize-board': [{ corner: 'nw' | 'ne' | 'sw' | 'se'; targetWidth: number; anchorX: number; anchorY: number }];
}>();

const isBoard = computed(() => props.component.type === 'breadboard');
const isMoveMode = computed(() => props.interactionMode === 'move-board');

function onComponentClick() {
  // Clicking the breadboard background never selects it or brings up action menus
  if (isBoard.value) return;
  // In normal interact mode, clicking a component selects it
  if (!isMoveMode.value) {
    emit('select', props.component.id);
  }
}

// ── RISSE AI Visual Highlighting Computations ──────────────────────────────
const compHighlight = computed(() => {
  if (!props.activeAiHighlights || props.component.type === 'breadboard') return null;
  const hl = getComponentHighlight(props.component.id, props.activeAiHighlights);
  if (!hl) return null;
  return {
    role: hl.role,
    config: ROLE_CONFIGS[hl.role] || ROLE_CONFIGS.problem,
    label: hl.label || props.component.type.toUpperCase(),
  };
});

function getTerminalAiHighlight(term: string) {
  if (!props.activeAiHighlights) return null;
  const hl = getTerminalHighlight(props.component.id, term, props.activeAiHighlights);
  if (!hl) return null;
  return {
    role: hl.role,
    config: ROLE_CONFIGS[hl.role] || ROLE_CONFIGS.problem,
    label: hl.label,
  };
}

const hasConnectedTerminals = computed(() => {
  return Object.values(props.component.terminals || {}).some(Boolean);
});

function isTerminalConnected(term: string): boolean {
  // 1. Is it slotted/assigned to a valid breadboard hole?
  const holeId = props.component.terminals?.[term];
  if (holeId && typeof holeId === 'string' && holeId.trim()) {
    return true;
  }
  // 2. Is there an active wire connected to this terminal?
  const directWire = `comp:${props.component.id}:${term}`;
  const directPos = props.component.type === 'battery' && term === 'positive' ? 'battery:positive' : '';
  const directNeg = props.component.type === 'battery' && term === 'negative' ? 'battery:negative' : '';
  if (props.wires && props.wires.length > 0) {
    return props.wires.some(w =>
      w.startHole === directWire ||
      w.endHole === directWire ||
      (directPos && (w.startHole === directPos || w.endHole === directPos)) ||
      (directNeg && (w.startHole === directNeg || w.endHole === directNeg))
    );
  }
  return false;
}

const componentImg = computed(() => {
  const type = props.component.type;
  switch (type) {
    case 'breadboard':
      return ASSETS.breadboard.full1;
    case 'battery':
      return ASSETS.battery.workspace;
    case 'resistor':
      return ASSETS.resistor.workspace;
    case 'led':
      return props.component.isSlotted ? ASSETS.led.pantay : ASSETS.led.workspace;
    case 'push-button':
      return ASSETS.pushButton.workspace;
    case 'red-wire':
      return ASSETS.wire.red;
    case 'black-wire':
      return ASSETS.wire.black;
    default:
      return ASSETS.breadboard.tray;
  }
});

const displayX = computed(() => {
  if (props.component.isSlotted && props.breadboard && props.component.type !== 'breadboard') {
    const relX = props.component.boardRelX ?? (props.component.x - props.breadboard.x);
    return props.breadboard.x + relX;
  }
  return props.component.x;
});

const displayY = computed(() => {
  if (props.component.isSlotted && props.breadboard && props.component.type !== 'breadboard') {
    const relY = props.component.boardRelY ?? (props.component.y - props.breadboard.y);
    return props.breadboard.y + relY;
  }
  return props.component.y;
});

const actualWidth = computed(() => {
  if (props.component.type === 'battery') {
    return 220;
  }
  return props.component.width;
});

const actualHeight = computed(() => {
  if (props.component.type === 'battery') {
    return 117;
  }
  return props.component.height;
});

const placedStyle = computed(() => {
  if (isBoard.value) {
    return {
      position: 'absolute' as const,
      left: `${displayX.value}px`,
      top: `${displayY.value}px`,
      width: `${props.component.width}px`,
      height: `${props.component.height}px`,
      transform: `rotate(${props.component.rotation}deg)`,
      pointerEvents: 'auto' as const,
      cursor: isDragging.value ? 'grabbing' : 'grab',
      userSelect: 'none' as const,
      zIndex: isMoveMode.value ? 35 : 2,
    };
  }

  return {
    position: 'absolute' as const,
    left: `${displayX.value}px`,
    top: `${displayY.value}px`,
    width: `${actualWidth.value}px`,
    height: `${actualHeight.value}px`,
    transform: `rotate(${props.component.rotation}deg)`,
    pointerEvents: isMoveMode.value ? 'none' as const : 'auto' as const,
    cursor: isDragging.value ? 'grabbing' : 'grab',
    userSelect: 'none' as const,
    zIndex: props.isSelected ? 25 : 12,
  };
});

// ── Drag to reposition ──────────────────────────────────────────────────────
const isDragging = ref(false);
let dragStartMouseX = 0;
let dragStartMouseY = 0;
let dragStartCompX = 0;
let dragStartCompY = 0;
let hasDragged = false;

function startDrag(evt: MouseEvent) {
  if (evt.button !== 0) return;
  // If drawing a wire, do not drag
  if (props.pendingWire) return;

  // Normal components cannot be dragged when in move-board mode
  if (!isBoard.value && isMoveMode.value) return;

  isDragging.value = true;
  hasDragged = false;
  dragStartMouseX = evt.clientX;
  dragStartMouseY = evt.clientY;
  dragStartCompX = props.component.x;
  dragStartCompY = props.component.y;
  window.addEventListener('mousemove', onDragMove);
  window.addEventListener('mouseup', stopDrag);
  evt.preventDefault();
}

function onDragMove(evt: MouseEvent) {
  if (!isDragging.value) return;
  const dx = evt.clientX - dragStartMouseX;
  const dy = evt.clientY - dragStartMouseY;
  if (isBoard.value && !hasDragged && Math.hypot(dx, dy) <= 3) {
    return;
  }
  hasDragged = true;
  const updated: PlacedComponent = {
    ...props.component,
    x: dragStartCompX + dx,
    y: dragStartCompY + dy,
  };
  emit('update', updated);
}

function stopDrag() {
  if (isDragging.value) {
    isDragging.value = false;
    if (!isBoard.value || hasDragged) {
      emit('update', { ...props.component });
    }
  }
  window.removeEventListener('mousemove', onDragMove);
  window.removeEventListener('mouseup', stopDrag);
}

// ── Corner resize for breadboard (aspect-ratio locked) ──────────────────────
type Corner = 'nw' | 'ne' | 'sw' | 'se';
const BOARD_ASPECT = 3401 / 2760;
let resizingCorner: Corner | null = null;
let resizeStartMouseX = 0;
let resizeStartMouseY = 0;
let resizeStartW = 0;
let resizeStartH = 0;
let resizeAnchorX = 0;
let resizeAnchorY = 0;

function startCornerResize(corner: Corner, evt: MouseEvent) {
  if (evt.button !== 0 || !isBoard.value) return;
  evt.preventDefault();
  resizingCorner = corner;
  resizeStartMouseX = evt.clientX;
  resizeStartMouseY = evt.clientY;
  resizeStartW = props.component.width;
  resizeStartH = props.component.height;
  resizeAnchorX = corner === 'nw' || corner === 'sw' ? props.component.x + props.component.width : props.component.x;
  resizeAnchorY = corner === 'nw' || corner === 'ne' ? props.component.y + props.component.height : props.component.y;
  window.addEventListener('mousemove', onResizeMove);
  window.addEventListener('mouseup', stopResize);
}

function onResizeMove(evt: MouseEvent) {
  if (!resizingCorner) return;
  const dx = evt.clientX - resizeStartMouseX;
  const dy = evt.clientY - resizeStartMouseY;
  const signX = resizingCorner === 'nw' || resizingCorner === 'sw' ? -1 : 1;
  const signY = resizingCorner === 'nw' || resizingCorner === 'ne' ? -1 : 1;
  const rawW = resizeStartW + signX * dx;
  const rawH = resizeStartH + signY * dy;
  const targetWidth = Math.abs(dx) >= Math.abs(dy) ? rawW : rawH * BOARD_ASPECT;
  emit('resize-board', {
    corner: resizingCorner,
    targetWidth,
    anchorX: resizeAnchorX,
    anchorY: resizeAnchorY,
  });
}

function stopResize() {
  resizingCorner = null;
  window.removeEventListener('mousemove', onResizeMove);
  window.removeEventListener('mouseup', stopResize);
}

onUnmounted(() => {
  window.removeEventListener('mousemove', onDragMove);
  window.removeEventListener('mouseup', stopDrag);
  window.removeEventListener('mousemove', onResizeMove);
  window.removeEventListener('mouseup', stopResize);
});

function onRightClick() {
  if (props.component.type === 'breadboard') return;
  emit('remove', props.component.id);
}
</script>

<style scoped>
.sdo-placed {
  position: absolute;
}

.sdo-placed.is-selected {
  outline: 2.5px dashed #ff7a00;
  outline-offset: 4px;
  border-radius: 6px;
}

.sdo-placed__img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
  pointer-events: none;
  user-select: none;
}

.sdo-placed__led-glow {
  position: absolute;
  left: -66.3%;
  top: -46.8%;
  width: 232.6%;
  height: 164.4%;
  object-fit: contain;
  pointer-events: none;
  z-index: 5;
  animation: sdo-led-glow-anim 1.4s ease-in-out infinite;
}

@keyframes sdo-led-glow-anim {
  0%, 100% {
    opacity: 0.92;
    filter: drop-shadow(0 0 10px rgba(255, 200, 0, 0.85));
  }
  50% {
    opacity: 1;
    filter: drop-shadow(0 0 22px rgba(255, 230, 50, 1));
  }
}

/* ── Battery Terminal Pads (aligned with loops in battery-with-wires.png) ── */
.sdo-battery-terminal {
  position: absolute;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  transform: translate(-50%, -50%);
  cursor: pointer;
  background: transparent;
  border: 2px solid transparent;
  transition: transform 0.15s ease, border-color 0.15s ease, background-color 0.15s ease;
  z-index: 15;
}
.sdo-battery-terminal:hover {
  transform: translate(-50%, -50%) scale(1.25);
  border-color: #ff7a00;
  background-color: rgba(255, 122, 0, 0.35);
}
.sdo-battery-terminal.is-connected {
  border-color: #22c55e;
  background-color: rgba(34, 197, 94, 0.3);
  box-shadow: 0 0 8px rgba(34, 197, 94, 0.6);
}
.sdo-battery-terminal.terminal-pos.is-unconnected {
  border-color: #e53935;
  background-color: rgba(229, 57, 53, 0.25);
  box-shadow: 0 0 8px rgba(229, 57, 53, 0.5);
}
.sdo-battery-terminal.terminal-neg.is-unconnected {
  border-color: #212121;
  background-color: rgba(33, 33, 33, 0.35);
  box-shadow: 0 0 8px rgba(33, 33, 33, 0.5);
}
.sdo-battery-terminal.terminal-pos {
  left: 94.6%;
  top: 32.5%;
}
.sdo-battery-terminal.terminal-neg {
  left: 94.4%;
  top: 71.3%;
}

/* ── Component Lead Pads (Resistor, LED, Push Button) ── */
.sdo-comp-terminal {
  position: absolute;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #2563eb; /* Blue = unconnected indicator */
  border: 1.5px solid #ffffff;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 0 6px rgba(37, 99, 235, 0.6);
  transition: transform 0.12s ease;
  z-index: 15;
}
.sdo-comp-terminal:hover {
  transform: scale(1.3);
  background: #ff7a00;
}
.sdo-comp-terminal.is-unconnected {
  background: #2563eb; /* Blue = unconnected indicator */
  border-color: #93c5fd;
  box-shadow: 0 0 6px rgba(37, 99, 235, 0.6);
}
.sdo-comp-terminal.is-connected {
  background: #22c55e; /* Green = connected indicator */
  border-color: #ffeb3b;
  box-shadow: 0 0 6px #ffeb3b;
}

/* Resistor leads */
.terminal-res-1 { left: 0%; top: 83.6%; transform: translate(-50%, -50%); }
.terminal-res-2 { left: 100%; top: 83.6%; transform: translate(-50%, -50%); }

/* LED legs */
.terminal-led-anode {
  left: 28.6%;
  top: 99.7%;
  transform: translate(-50%, -50%);
  border: 1.5px solid #ffffff;
}
.terminal-led-cathode {
  left: 75.1%;
  top: 99.7%;
  transform: translate(-50%, -50%);
  border: 1.5px solid #ffffff;
}
.sdo-term-label {
  font-size: 8px;
  font-weight: 800;
  color: #fff;
  line-height: 1;
}

/* Push button 4 pins */
.terminal-btn-t1a { left: 13.7%; top: 1.5%; transform: translate(-50%, -50%); }
.terminal-btn-t2a { left: 86.3%; top: 1.5%; transform: translate(-50%, -50%); }
.terminal-btn-t1b { left: 13.7%; top: 99.0%; transform: translate(-50%, -50%); }
.terminal-btn-t2b { left: 86.3%; top: 99.0%; transform: translate(-50%, -50%); }

/* Interactive button cap */
.sdo-btn-cap {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 44%;
  height: 35%;
  border-radius: 50%;
  background: transparent;
  border: none;
  cursor: pointer;
  z-index: 18;
  transition: transform 0.1s ease, filter 0.1s ease;
}
.sdo-btn-cap:hover {
  background: rgba(255, 255, 255, 0.18);
}
.sdo-btn-cap.is-pressed {
  box-shadow: inset 0 2px 5px rgba(0, 0, 0, 0.45);
}

/* ── Selected Action Bubble ── */
.sdo-selected-actions {
  position: absolute;
  top: -34px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 6px;
  background: #222222;
  padding: 3px 6px;
  border-radius: 9999px;
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.35);
  white-space: nowrap;
  z-index: 50;
}

.sdo-action-btn {
  background: none;
  border: none;
  color: #ffffff;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  padding: 2px 8px;
  border-radius: 9999px;
  font-family: inherit;
}
.sdo-action-btn--copy:hover {
  background: #0284c7;
}
.sdo-action-btn--paste:hover {
  background: #16a34a;
}
.sdo-action-btn--delete:hover {
  background: #e53935;
}
.sdo-action-btn--clear:hover {
  background: #ff9800;
}

.sdo-placed__debug {
  position: absolute;
  bottom: 100%;
  left: 0;
  background: rgba(0,0,0,0.8);
  color: #0f0;
  font-family: monospace;
  font-size: 9px;
  padding: 3px 5px;
  border-radius: 4px;
  pointer-events: none;
  z-index: 100;
  white-space: nowrap;
}

/* ── RISSE AI Component & Terminal Visual Highlights ── */
.sdo-ai-comp-aura {
  position: absolute;
  inset: -6px;
  border-width: 3px;
  border-style: solid;
  border-radius: 12px;
  pointer-events: none;
  z-index: 25;
  animation: sdo-ai-comp-pulse 1.8s ease-in-out infinite;
}

.sdo-ai-comp-tag {
  position: absolute;
  top: -24px;
  left: 50%;
  transform: translateX(-50%);
  color: #ffffff;
  font-size: 10px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 9999px;
  white-space: nowrap;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.4);
}

.sdo-ai-term-ring {
  position: absolute;
  inset: -5px;
  border-width: 3px;
  border-style: solid;
  border-radius: 50%;
  pointer-events: none;
  animation: sdo-ai-term-pulse 1.4s ease-in-out infinite;
}

@keyframes sdo-ai-comp-pulse {
  0%, 100% {
    opacity: 0.95;
    transform: scale(1);
  }
  50% {
    opacity: 0.6;
    transform: scale(1.02);
  }
}

@keyframes sdo-ai-term-pulse {
  0%, 100% {
    transform: scale(1);
    opacity: 1;
  }
  50% {
    transform: scale(1.3);
    opacity: 0.5;
  }
}

.sdo-placed.is-breadboard.is-move-board-mode {
  outline: 2.5px dashed rgba(234, 88, 12, 0.75);
  outline-offset: 4px;
  border-radius: 10px;
}

.sdo-resize-handle {
  position: absolute;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #ffffff;
  border: 2.5px solid #ea580c;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
  padding: 0;
  z-index: 60;
  transition: transform 0.12s ease, background-color 0.12s ease;
}
.sdo-resize-handle:hover {
  transform: scale(1.25);
  background: #ffedd5;
}
.sdo-resize-handle--nw {
  top: -8px;
  left: -8px;
  cursor: nwse-resize;
}
.sdo-resize-handle--ne {
  top: -8px;
  right: -8px;
  cursor: nesw-resize;
}
.sdo-resize-handle--sw {
  bottom: -8px;
  left: -8px;
  cursor: nesw-resize;
}
.sdo-resize-handle--se {
  bottom: -8px;
  right: -8px;
  cursor: nwse-resize;
}
</style>
