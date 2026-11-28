<template>
  <div
    ref="workspaceEl"
    class="sdo-workspace"
    :class="{ 'is-compact': isCompact }"
    @keydown.delete="handleDeleteKey"
    @keydown.backspace="handleDeleteKey"
    @keydown.esc="cancelWire"
    tabindex="0"
  >
    <!-- Left Area: Header + Canvas -->
    <div class="sdo-workspace__left">
      <!-- Header matching Screenshot 1 & 3 -->
      <div class="sdo-header">
        <div class="sdo-header__top-row">
          <div class="sdo-header__kicker">SCRIBBY DO</div>
          <!-- Clean toolbar with Split View, Modules navigation, Parts drawer (compact), Move Board & Reset -->
          <div class="sdo-header__toolbar">
            <button
              type="button"
              class="sdo-btn-nav"
              :class="{ 'is-active': layoutMode === 'split' }"
              @click="$emit('toggle-split')"
              :title="layoutMode === 'split' ? 'Expand Scribby Do to full screen' : `Open ${modulesLabel || 'Modules'} side-by-side`"
            >
              <span>{{ layoutMode === 'split' ? '⤢ Full Screen' : `◫ Split with ${modulesLabel || 'Modules'}` }}</span>
            </button>

            <button
              type="button"
              class="sdo-btn-nav"
              @click="$emit('go-to-modules')"
              :title="`Go to ${modulesLabel || 'Modules'}`"
            >
              <span>← {{ modulesLabel || 'Modules' }}</span>
            </button>

            <button
              v-if="isCompact"
              type="button"
              class="sdo-btn-nav"
              :class="{ 'is-active': trayDrawerOpen }"
              @click="trayDrawerOpen = !trayDrawerOpen"
              title="Toggle Components & Guide panel"
            >
              <span>🧰 Parts &amp; Guide</span>
            </button>

            <button
              v-if="hasBreadboard"
              type="button"
              class="sdo-btn-tool"
              :class="{ 'is-active': interactionMode === 'move-board' }"
              @click="toggleMoveBoard"
              :title="interactionMode === 'move-board' ? 'Exit Move Board Mode (Esc)' : 'Move Board Tool: Click to move the breadboard workspace'"
            >
              <span class="sdo-btn-tool__icon">✋</span>
              <span>{{ interactionMode === 'move-board' ? 'Move Board (Active)' : 'Move Board' }}</span>
            </button>

            <button
              v-if="hasComponentsOrWires"
              type="button"
              class="sdo-btn-ghost"
              @click="$emit('reset')"
              title="Reset entire workspace"
            >
              🔄 Reset Circuit
            </button>
          </div>
        </div>

        <h1 class="sdo-header__title">Steps in Building Your Circuit</h1>
        <div class="sdo-header__module">
          <span class="sdo-module-badge">Module</span>
          <span class="sdo-module-title">{{ moduleTitle }}</span>
        </div>
      </div>

      <!-- Canvas Area: Large breadboard workspace -->
      <div
        class="sdo-canvas"
        :class="{
          'is-move-board-mode': interactionMode === 'move-board',
          'is-space-panning': isSpacePanning,
          'is-panning-board': isPanningBoard,
        }"
        ref="canvasEl"
        @mousedown.capture="onCanvasMouseDownCapture"
        @wheel="onCanvasWheel"
        @dragover.prevent
        @drop="onDrop"
        @click="onCanvasClick"
      >
        <!-- Placed components layer (Battery, Resistor, LED, Breadboard, Push Button) -->
        <ComponentLayer
          :components="circuit.components"
          :breadboard="breadboardComponent"
          :wires="circuit.wires"
          :can-paste="Boolean(copiedComponent)"
          :pending-wire="pendingWire"
          :power-map="circuitEval.holePolarity"
          :lit-led-ids="circuitEval.litLedIds"
          :selected-component-id="selectedComponentId"
          :debug-mode="debugMode"
          :active-ai-highlights="activeAiHighlights"
          :interaction-mode="interactionMode"
          @update-component="onUpdateComponent"
          @remove-component="onRemoveComponent"
          @select-component="onSelectComponent"
          @copy-component="copyComponent"
          @paste-component="pasteComponent"
          @clear-terminals="onClearComponentTerminals"
          @terminal-click="onComponentTerminalClick"
          @toggle-press="onTogglePress"
          @resize-board="onResizeBoard"
        />

        <!--
          CRITICAL FEATURE: Interactive breadboard hole overlay (280 holes)
          + Glowing Yellow Connection Lines for all connected/powered groups!
        -->
        <BreadboardHoleLayer
          v-if="hasBreadboard"
          :breadboard="breadboardComponent!"
          :canvas-rect="canvasRect"
          :wires="circuit.wires"
          :power-map="circuitEval.holePolarity"
          :yellow-line-groups="circuitEval.yellowLineGroups"
          :pending-wire="pendingWire"
          :debug-mode="debugMode"
          :active-ai-highlights="activeAiHighlights"
          :interaction-mode="interactionMode"
          @hole-click="onHoleClick"
        />

        <!-- Wire SVG layer (handles jumper wires and battery leads) -->
        <WireLayer
          :wires="circuit.wires"
          :pending-wire="pendingWire"
          :holes="allHoles"
          :breadboard="breadboardComponent"
          :components="circuit.components"
          :canvas-rect="canvasRect"
          :selected-wire-id="selectedWireId"
          :active-ai-highlights="activeAiHighlights"
          :interaction-mode="interactionMode"
          @wire-click="onWireClick"
          @delete-wire="onDeleteWire"
          @move-endpoint="onMoveEndpoint"
          @disconnect-battery="onDisconnectBatteryLead"
          @update-wire="onUpdateWire($event.wireId, $event.patch)"
        />

        <!-- Top Menu on canvas for active/selected wire customization -->
        <WireToolbar
          v-if="selectedWire"
          :wire="selectedWire"
          :moving-endpoint="movingEndpoint"
          @update="onUpdateWire(selectedWire.id, $event)"
          @set-move="movingEndpoint = $event"
          @delete="onDeleteWire(selectedWire.id)"
          @close="selectedWireId = null; movingEndpoint = null"
        />
      </div>

      <!-- Bottom-centered stacked status bars inside left workspace -->
      <div class="sdo-status-stack" aria-live="polite">
        <!-- Moving Wire Endpoint Toast / Action Bar -->
        <div v-if="movingEndpoint && selectedWire" class="sdo-status-bar sdo-status-bar--wire">
          <span class="sdo-status-icon">📍</span>
          <span class="sdo-status-text">
            <strong>Moving {{ movingEndpoint }} endpoint:</strong>
            Click any hole on the breadboard to re-anchor this wire.
          </span>
          <button class="sdo-btn-sm" @click="movingEndpoint = null">Cancel Move</button>
        </div>

        <!-- Wire Connection Action Bar / Toast -->
        <div v-else-if="pendingWire" class="sdo-status-bar" :class="{ 'is-battery': pendingWire.startHole?.startsWith('battery:') }">
          <span class="sdo-status-icon">🔌</span>
          <span class="sdo-status-text">
            <strong>Drawing Wire:</strong>
            {{ pendingWireInstruction }}
          </span>
          <button class="sdo-btn-sm" @click="cancelWire">Cancel</button>
        </div>

        <!-- Selected Wire Action Bar / Toast -->
        <div v-else-if="selectedWire" class="sdo-status-bar sdo-status-bar--wire">
          <span class="sdo-status-icon">〰️</span>
          <span class="sdo-status-text">
            <strong>{{ selectedWire.color === 'red' ? 'Red Wire' : 'Black Wire' }}:</strong>
            Selected. Click ✕ or press Delete/Backspace to remove.
          </span>
          <button class="sdo-btn-sm sdo-btn-sm--danger" @click="onDeleteWire(selectedWire.id)">
            ✕ Delete Wire
          </button>
          <button class="sdo-btn-sm" @click="selectedWireId = null">Done</button>
        </div>

        <!-- Move Board Mode Active Action Bar -->
        <div v-if="interactionMode === 'move-board'" class="sdo-status-bar sdo-status-bar--move">
          <span class="sdo-status-icon">✋</span>
          <span class="sdo-status-text">
            <strong>Move &amp; Resize Board:</strong> Drag to move, drag any corner handle to resize, or use Space+Drag / Ctrl+Wheel anytime.
          </span>
          <button class="sdo-btn-sm" @click="interactionMode = 'interact'">Done (Esc)</button>
        </div>

        <!-- Short Circuit Alert Toast -->
        <div v-else-if="circuitEval.isShortCircuit" class="sdo-status-bar sdo-status-bar--danger">
          <span class="sdo-status-icon">⚠️</span>
          <span class="sdo-status-text">
            <strong>Short Circuit:</strong> Battery positive is directly connected to negative! Disconnect the bridging wire.
          </span>
        </div>

        <!-- RISSE AI Active Highlights Banner -->
        <div v-if="activeAiHighlights.length > 0" class="sdo-status-bar sdo-status-bar--ai-hl">
          <span class="sdo-status-icon">✨</span>
          <span class="sdo-status-text">
            <strong>RISSE AI Visual Highlights:</strong>
            {{ activeAiHighlights.length }} element(s) highlighted.
          </span>
          <button class="sdo-btn-sm sdo-btn-sm--ghost" @click="onClearAiHighlights">
            ✕ Clear Highlights
          </button>
        </div>
      </div>

      <!-- Compact Zoom / Fit Controls (bottom-left of left canvas area) -->
      <div v-if="hasBreadboard" class="sdo-zoom-controls" @mousedown.stop @click.stop>
        <button
          type="button"
          class="sdo-zoom-btn"
          :disabled="userTransform.scale <= MIN_BOARD_SCALE + 0.005"
          @click="zoomByStep(-0.15)"
          title="Zoom out breadboard (Ctrl + Scroll)"
        >
          −
        </button>
        <button
          type="button"
          class="sdo-zoom-fit"
          :class="{ 'is-modified': isBoardTransformed }"
          @click="resetBoardView"
          title="Fit and center breadboard to screen"
        >
          {{ isBoardTransformed ? `Fit (${zoomPercent}%)` : `${zoomPercent}%` }}
        </button>
        <button
          type="button"
          class="sdo-zoom-btn"
          :disabled="userTransform.scale >= MAX_BOARD_SCALE - 0.005"
          @click="zoomByStep(0.15)"
          title="Zoom in breadboard (Ctrl + Scroll)"
        >
          +
        </button>
      </div>

      <!-- Floating RISSE AI Assistant anchored inside left canvas pane -->
      <RisseAiAssistant
        v-if="canAskRisse"
        :lesson-id="lessonId"
        :circuit="circuit"
        :circuit-eval="circuitEval"
        :revision="circuitRevision"
        :active-highlights="activeAiHighlights"
        :mentor-activity="mentorActivitySnapshot"
        :embedded="layoutMode === 'split'"
        @highlight-references="onSetAiHighlights"
        @clear-highlights="onClearAiHighlights"
      />
    </div>

    <!-- Vertical Divider Line matching original sketch design -->
    <div v-if="!isCompact || trayDrawerOpen" class="sdo-workspace__divider" aria-hidden="true" />

    <!-- Right Panel: Components Grid + Guide (flex sibling so opening it resizes breadboard cleanly) -->
    <div
      v-if="!isCompact || trayDrawerOpen"
      class="sdo-workspace__right"
    >
      <div v-if="isCompact" class="sdo-drawer-header">
        <span class="sdo-drawer-header__title">Parts &amp; Guide</span>
        <button
          type="button"
          class="sdo-drawer-close"
          @click="trayDrawerOpen = false"
          title="Collapse Parts & Guide panel"
        >
          ✕
        </button>
      </div>

      <ComponentTray
        :selected-tool="selectedTool"
        @select="onTraySelect"
      />

      <GuidePanel
        :mentor-guide="mentorGuide"
        :guide-progress="mentorGuideProgress"
        :diagnostic-message="circuitEval.diagnosticMessage"
        :is-powered="circuitEval.isPowered"
        :led-lit="circuitEval.ledLit"
        :is-short-circuit="circuitEval.isShortCircuit"
        :is-burned-out="circuitEval.ledBurnedOut"
        :has-breadboard="hasBreadboard"
        :has-battery="hasBattery"
        @complete-manual-step="onCompleteManualStep"
      />

      <!-- Subtle dev action bar at bottom of panel when debug is active -->
      <div v-if="debugMode" class="sdo-dev-bar">
        <button class="sdo-btn-mini" @click="$emit('reset')">Reset</button>
        <button class="sdo-btn-mini" @click="$emit('export')">Export</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue';
import ComponentLayer from './ComponentLayer.vue';
import BreadboardHoleLayer from './BreadboardHoleLayer.vue';
import WireLayer from './WireLayer.vue';
import WireToolbar from './WireToolbar.vue';
import ComponentTray from './ComponentTray.vue';
import GuidePanel from './GuidePanel.vue';
import RisseAiAssistant from './RisseAiAssistant.vue';
import { getAllHoles, findNearestHole } from '../../engine/breadboard/breadboardTopology';
import { evaluateCircuit, type CircuitEvaluation } from '../../engine/breadboard/circuitEngine';
import {
  buildMentorActivitySnapshot,
  evaluateMentorGuideProgress,
  parseMentorGuide,
} from '../../engine/breadboard/guideSchema';
import {
  slotComponentOnBreadboard,
  reslotComponentForBoard,
  getAutoFitBreadboardBounds,
  clampBreadboardBounds,
  computeTransformedBreadboardBounds,
  deriveUserTransformFromBounds,
  zoomBreadboardAroundPoint,
  resizeBreadboardFromCorner,
  MIN_BOARD_SCALE,
  MAX_BOARD_SCALE,
  type BoardBounds,
  type BoardUserTransform,
  type ResizeCorner,
} from '../../engine/breadboard/componentSlotting';
import type { CircuitState, PlacedComponent, JumperWire, ComponentType, GuideStep } from '../../types/breadboard/circuit';
import type { VisualReference } from '../../engine/breadboard/visualReferences';

const props = defineProps<{
  circuit: CircuitState;
  guideStep: GuideStep;
  debugMode: boolean;
  moduleTitle: string;
  mentorGuide: string;
  lessonId?: string;
  canAskRisse: boolean;
  modulesLabel?: string;
  layoutMode?: 'full' | 'split';
}>();

const emit = defineEmits<{
  'update-circuit': [CircuitState];
  'guide-advance': [GuideStep];
  'reset': [];
  'export': [];
  'go-to-modules': [];
  'toggle-split': [];
}>();

// ── RISSE AI Visual Circuit Highlighting State ──────────────────────────────
const activeAiHighlights = ref<VisualReference[]>([]);

function onSetAiHighlights(refs: VisualReference[]) {
  activeAiHighlights.value = refs;
}

function onClearAiHighlights() {
  activeAiHighlights.value = [];
}

// ── Interaction Mode (Interact vs Move Board) ───────────────────────────────
export type InteractionMode = 'interact' | 'move-board';
const interactionMode = ref<InteractionMode>('interact');

function toggleMoveBoard() {
  if (interactionMode.value === 'move-board') {
    interactionMode.value = 'interact';
  } else {
    interactionMode.value = 'move-board';
    selectedComponentId.value = null;
    selectedWireId.value = null;
    if (pendingWire.value) {
      cancelWire();
    }
  }
}

function onCanvasClick(evt: MouseEvent) {
  if (interactionMode.value === 'move-board') {
    return;
  }
  const target = evt.target as HTMLElement | SVGElement | null;
  if (target && target.closest('.sdo-wires, .sdo-wire-group, .sdo-wire-toolbar, .sdo-placed')) {
    return;
  }
  deselectAll();
}

// ── Refs & Board Pan / Zoom State ───────────────────────────────────────────
const workspaceEl = ref<HTMLElement | null>(null);
const workspaceWidth = ref<number>(1280);
const isCompact = computed(() => props.layoutMode === 'split' || workspaceWidth.value < 920);
const trayDrawerOpen = ref<boolean>(false);

const userTransform = ref<BoardUserTransform>({ scale: 1, offsetXRatio: 0, offsetYRatio: 0 });
const isSpacePanning = ref(false);
const isPanningBoard = ref(false);
const zoomPercent = computed(() => Math.round(userTransform.value.scale * 100));
const isBoardTransformed = computed(
  () =>
    Math.abs(userTransform.value.scale - 1) > 0.02 ||
    Math.abs(userTransform.value.offsetXRatio) > 0.01 ||
    Math.abs(userTransform.value.offsetYRatio) > 0.01
);

const canvasEl = ref<HTMLElement | null>(null);
const canvasRect = ref<DOMRect | null>(null);
const allHoles = getAllHoles();

type Tool = ComponentType | 'wire' | 'wire-red' | 'wire-black' | null;
const selectedTool = ref<Tool>(null);

const lastUsedColor = ref<string>('#e53935');
const movingEndpoint = ref<'start' | 'end' | null>(null);
const pendingWire = ref<{ color: string; startHole: string | null } | null>(null);
const selectedComponentId = ref<string | null>(null);
const selectedWireId = ref<string | null>(null);

// ── Circuit Revision Tracker for RISSE AI Context ──────────────────────────
const circuitRevision = ref<number>(1);
watch(
  () => [props.circuit.components, props.circuit.wires],
  () => {
    circuitRevision.value++;
  },
  { deep: true }
);

// ── Authoritative Circuit Evaluation Engine ────────────────────────────────
const circuitEval = computed<CircuitEvaluation>(() => {
  return evaluateCircuit(props.circuit.components, props.circuit.wires);
});

const manualCompletedStepIds = ref<Set<string>>(new Set());

function onCompleteManualStep(stepId: string) {
  manualCompletedStepIds.value = new Set([...manualCompletedStepIds.value, stepId]);
}

watch(
  () => props.mentorGuide,
  () => {
    manualCompletedStepIds.value = new Set();
  }
);

watch(
  () => props.circuit.components.length + props.circuit.wires.length,
  (totalCount) => {
    if (totalCount === 0 && manualCompletedStepIds.value.size > 0) {
      manualCompletedStepIds.value = new Set();
    }
  }
);

const parsedMentorGuide = computed(() => parseMentorGuide(props.mentorGuide));
const mentorGuideProgress = computed(() =>
  evaluateMentorGuideProgress(
    parsedMentorGuide.value,
    props.circuit,
    circuitEval.value,
    manualCompletedStepIds.value
  )
);
const mentorActivitySnapshot = computed(() =>
  buildMentorActivitySnapshot(mentorGuideProgress.value)
);

const hasBreadboard = computed(() =>
  props.circuit.components.some(c => c.type === 'breadboard')
);

const hasBattery = computed(() =>
  props.circuit.components.some(c => c.type === 'battery')
);

const breadboardComponent = computed(() =>
  props.circuit.components.find(c => c.type === 'breadboard') || null
);

const hasComponentsOrWires = computed(() => {
  return props.circuit.components.length > 0 || props.circuit.wires.length > 0;
});

const pendingWireInstruction = computed(() => {
  if (movingEndpoint.value) {
    return `Click any breadboard hole to move the ${movingEndpoint.value} endpoint`;
  }
  if (!pendingWire.value) return '';
  if (pendingWire.value.startHole?.startsWith('battery:')) {
    const term = pendingWire.value.startHole.includes('positive') ? 'positive (+) rail or hole' : 'negative (–) rail or hole';
    return `Click a breadboard hole to connect the battery's ${term}`;
  }
  if (!pendingWire.value.startHole) {
    return 'Click any breadboard hole to start drawing a wire';
  }
  return 'Click destination hole to complete connection (or click same hole to cancel)';
});

// ── Canvas rect, Breadboard Sizing, Pan & Zoom ──────────────────────────────
function getBreadboardDimensions(canvasW: number, canvasH: number): BoardBounds {
  return getAutoFitBreadboardBounds(canvasW, canvasH, isCompact.value);
}

watch(hasBreadboard, (present) => {
  if (!present) {
    userTransform.value = { scale: 1, offsetXRatio: 0, offsetYRatio: 0 };
  }
});

function applyBreadboardBounds(
  rawBounds: BoardBounds,
  options: { syncTransform?: boolean } = {}
) {
  const { syncTransform = true } = options;
  const oldBoard = breadboardComponent.value;
  if (!oldBoard || !canvasEl.value) return;
  const rect = canvasEl.value.getBoundingClientRect();
  if (rect.width <= 120 || rect.height <= 120) return;

  const fitBounds = getAutoFitBreadboardBounds(rect.width, rect.height, isCompact.value);
  const nextBounds = clampBreadboardBounds(rawBounds, rect.width, rect.height, fitBounds);

  if (syncTransform) {
    userTransform.value = deriveUserTransformFromBounds(nextBounds, rect.width, rect.height, fitBounds);
  }

  if (
    Math.abs(oldBoard.width - nextBounds.width) <= 1 &&
    Math.abs(oldBoard.height - nextBounds.height) <= 1 &&
    Math.abs(oldBoard.x - nextBounds.x) <= 1 &&
    Math.abs(oldBoard.y - nextBounds.y) <= 1
  ) {
    return;
  }

  const comps = props.circuit.components.map(c => {
    if (c.type === 'breadboard') {
      return { ...c, ...nextBounds };
    }
    if (c.isSlotted) {
      return reslotComponentForBoard(c, nextBounds, oldBoard);
    }
    if (!syncTransform) {
      // On viewport/split resize, keep free-floating components (e.g., battery) inside the canvas
      const maxX = Math.max(8, Math.round(rect.width - c.width - 8));
      const maxY = Math.max(8, Math.round(rect.height - c.height - 8));
      return {
        ...c,
        x: Math.max(8, Math.min(maxX, c.x)),
        y: Math.max(8, Math.min(maxY, c.y)),
      };
    }
    return c;
  });
  emit('update-circuit', { ...props.circuit, components: comps });
}

function updateCanvasRect() {
  if (!canvasEl.value) return;
  const rect = canvasEl.value.getBoundingClientRect();
  canvasRect.value = rect;

  if (rect.width > 120 && rect.height > 120 && breadboardComponent.value) {
    const bounds = computeTransformedBreadboardBounds(
      rect.width,
      rect.height,
      isCompact.value,
      userTransform.value
    );
    applyBreadboardBounds(bounds, { syncTransform: false });
  }
}

let activePanCleanup: (() => void) | null = null;

function onCanvasMouseDownCapture(evt: MouseEvent) {
  if (!breadboardComponent.value) return;
  const target = evt.target as HTMLElement | null;
  if (target?.closest('.sdo-resize-handle, .sdo-wire-toolbar')) return;

  const isMiddle = evt.button === 1;
  const isSpaceLeft = evt.button === 0 && isSpacePanning.value;
  const isMoveModeLeft = evt.button === 0 && interactionMode.value === 'move-board';
  if (!isMiddle && !isSpaceLeft && !isMoveModeLeft) return;

  evt.preventDefault();
  evt.stopPropagation();

  activePanCleanup?.();
  isPanningBoard.value = true;
  const startMouseX = evt.clientX;
  const startMouseY = evt.clientY;
  const startBoardX = breadboardComponent.value.x;
  const startBoardY = breadboardComponent.value.y;
  const startBoardW = breadboardComponent.value.width;
  const startBoardH = breadboardComponent.value.height;

  function onPanMove(moveEvt: MouseEvent) {
    const dx = moveEvt.clientX - startMouseX;
    const dy = moveEvt.clientY - startMouseY;
    applyBreadboardBounds({
      x: startBoardX + dx,
      y: startBoardY + dy,
      width: startBoardW,
      height: startBoardH,
    });
  }

  function stopPan() {
    isPanningBoard.value = false;
    window.removeEventListener('mousemove', onPanMove);
    window.removeEventListener('mouseup', stopPan);
    activePanCleanup = null;
  }

  activePanCleanup = stopPan;
  window.addEventListener('mousemove', onPanMove);
  window.addEventListener('mouseup', stopPan);
}

function onCanvasWheel(evt: WheelEvent) {
  if (!(evt.ctrlKey || evt.metaKey) || !breadboardComponent.value || !canvasEl.value) return;
  evt.preventDefault();
  const rect = canvasEl.value.getBoundingClientRect();
  if (rect.width <= 120 || rect.height <= 120) return;

  const fitBounds = getAutoFitBreadboardBounds(rect.width, rect.height, isCompact.value);
  const currentScale = fitBounds.width > 0 ? breadboardComponent.value.width / fitBounds.width : userTransform.value.scale;
  const factor = Math.exp(-evt.deltaY * 0.002);
  const nextScale = currentScale * factor;
  const focal = { x: evt.clientX - rect.left, y: evt.clientY - rect.top };

  const nextBounds = zoomBreadboardAroundPoint(
    breadboardComponent.value,
    nextScale,
    focal,
    rect.width,
    rect.height,
    fitBounds
  );
  applyBreadboardBounds(nextBounds);
}

function zoomByStep(delta: number) {
  if (!breadboardComponent.value || !canvasEl.value) return;
  const rect = canvasEl.value.getBoundingClientRect();
  if (rect.width <= 120 || rect.height <= 120) return;

  const fitBounds = getAutoFitBreadboardBounds(rect.width, rect.height, isCompact.value);
  const currentScale = fitBounds.width > 0 ? breadboardComponent.value.width / fitBounds.width : userTransform.value.scale;
  const nextBounds = zoomBreadboardAroundPoint(
    breadboardComponent.value,
    currentScale + delta,
    { x: rect.width / 2, y: rect.height / 2 },
    rect.width,
    rect.height,
    fitBounds
  );
  applyBreadboardBounds(nextBounds);
}

function resetBoardView() {
  userTransform.value = { scale: 1, offsetXRatio: 0, offsetYRatio: 0 };
  if (!canvasEl.value) return;
  const rect = canvasEl.value.getBoundingClientRect();
  if (rect.width <= 120 || rect.height <= 120) return;
  applyBreadboardBounds(getAutoFitBreadboardBounds(rect.width, rect.height, isCompact.value));
}

function onResizeBoard(payload: { corner: ResizeCorner; targetWidth: number; anchorX: number; anchorY: number }) {
  if (!canvasEl.value || !breadboardComponent.value) return;
  const rect = canvasEl.value.getBoundingClientRect();
  if (rect.width <= 120 || rect.height <= 120) return;
  const fitBounds = getAutoFitBreadboardBounds(rect.width, rect.height, isCompact.value);
  const nextBounds = resizeBreadboardFromCorner(
    payload.corner,
    payload.targetWidth,
    payload.anchorX,
    payload.anchorY,
    rect.width,
    rect.height,
    fitBounds
  );
  applyBreadboardBounds(nextBounds);
}

// Auto-migrate legacy battery dimensions (335×90 -> 220×117)
watch(
  () => props.circuit.components,
  (comps) => {
    let changed = false;
    const migrated = comps.map(c => {
      if (c.type === 'battery' && (c.width > 240 || Math.abs(c.width - 335) < 15 || c.height === 90)) {
        changed = true;
        return { ...c, width: 220, height: 117 };
      }
      return c;
    });
    if (changed) {
      emit('update-circuit', { ...props.circuit, components: migrated });
    }
  },
  { immediate: true, deep: true }
);

const selectedWire = computed(() => {
  if (!selectedWireId.value) return null;
  return props.circuit.wires.find(w => w.id === selectedWireId.value) || null;
});

// ── Component Copy & Paste (Ctrl+C / Ctrl+V, Cmd+C / Cmd+V) ─────────────────
const copiedComponent = ref<PlacedComponent | null>(null);
const pasteCount = ref<number>(0);

function copyComponent(id: string) {
  const comp = props.circuit.components.find(c => c.id === id);
  if (!comp || comp.type === 'breadboard') return;
  copiedComponent.value = JSON.parse(JSON.stringify(comp));
  pasteCount.value = 0;
}

function pasteComponent() {
  if (!copiedComponent.value) return;
  pasteCount.value++;
  const offset = 26 * pasteCount.value;

  // New unique ID
  const newId = `${copiedComponent.value.type}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  const sizeMap: Record<string, { w: number; h: number }> = {
    resistor: { w: 160, h: 33 },
    led: { w: 56, h: 115 },
    'push-button': { w: 80, h: 100 },
    battery: { w: 220, h: 117 },
  };
  const baseSize = sizeMap[copiedComponent.value.type] || {
    w: copiedComponent.value.width,
    h: copiedComponent.value.height,
  };

  // Pasted component must not copy electrical connections (terminals disconnected)
  const pasted: PlacedComponent = {
    ...copiedComponent.value,
    id: newId,
    x: copiedComponent.value.x + offset,
    y: copiedComponent.value.y + offset,
    width: baseSize.w,
    height: baseSize.h,
    terminals: {}, // Fresh disconnected state per requirements
    isSlotted: false,
    boardRelX: undefined,
    boardRelY: undefined,
  };

  emit('update-circuit', {
    ...props.circuit,
    components: [...props.circuit.components, pasted],
  });

  selectedComponentId.value = newId;
  selectedWireId.value = null;
}

function onGlobalKeyDown(evt: KeyboardEvent) {
  const tag = (evt.target as HTMLElement)?.tagName?.toLowerCase();
  if (tag === 'input' || tag === 'textarea' || (evt.target as HTMLElement)?.isContentEditable) return;

  const isCmdOrCtrl = evt.ctrlKey || evt.metaKey;
  const key = evt.key.toLowerCase();

  // Spacebar temporary panning
  if (evt.code === 'Space' && !isCmdOrCtrl) {
    isSpacePanning.value = true;
    evt.preventDefault();
    return;
  }

  // Arrow keys nudge breadboard when no component or wire is selected
  if (
    breadboardComponent.value &&
    !selectedComponentId.value &&
    !selectedWireId.value &&
    ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(evt.key)
  ) {
    const step = evt.shiftKey ? 24 : 8;
    const dx = evt.key === 'ArrowLeft' ? -step : evt.key === 'ArrowRight' ? step : 0;
    const dy = evt.key === 'ArrowUp' ? -step : evt.key === 'ArrowDown' ? step : 0;
    applyBreadboardBounds({
      x: breadboardComponent.value.x + dx,
      y: breadboardComponent.value.y + dy,
      width: breadboardComponent.value.width,
      height: breadboardComponent.value.height,
    });
    evt.preventDefault();
    return;
  }

  // Copy: Ctrl+C / Cmd+C
  if (isCmdOrCtrl && key === 'c') {
    if (selectedComponentId.value) {
      copyComponent(selectedComponentId.value);
      evt.preventDefault();
      return;
    }
  }

  // Paste: Ctrl+V / Cmd+V
  if (isCmdOrCtrl && key === 'v') {
    if (copiedComponent.value) {
      pasteComponent();
      evt.preventDefault();
      return;
    }
  }

  if (evt.key === 'Delete' || evt.key === 'Backspace') {
    if (selectedWireId.value) {
      onDeleteWire(selectedWireId.value);
      evt.preventDefault();
    } else if (selectedComponentId.value && selectedComponentId.value !== breadboardComponent.value?.id) {
      onRemoveComponent(selectedComponentId.value);
      evt.preventDefault();
    }
  } else if (evt.key === 'Escape') {
    if (interactionMode.value === 'move-board') {
      interactionMode.value = 'interact';
      evt.preventDefault();
      return;
    }
    if (movingEndpoint.value) {
      movingEndpoint.value = null;
      evt.preventDefault();
      return;
    }
    if (pendingWire.value) {
      cancelWire();
      evt.preventDefault();
      return;
    }
    deselectAll();
  }
}

function onGlobalKeyUp(evt: KeyboardEvent) {
  if (evt.code === 'Space') {
    isSpacePanning.value = false;
  }
}

function onWindowBlur() {
  isSpacePanning.value = false;
  activePanCleanup?.();
}

function syncBatteryWiresIfNeeded() {
  const battery = props.circuit.components.find(c => c.type === 'battery');
  if (!battery) return;

  let wires = [...props.circuit.wires];
  let changed = false;

  (['positive', 'negative'] as const).forEach(term => {
    const holeId = battery.terminals[term];
    const wireIndex = wires.findIndex(
      w => w.startHole === `battery:${term}` || w.endHole === `battery:${term}`
    );
    if (holeId && wireIndex === -1) {
      wires.push({
        id: `wire-battery-${term}`,
        color: term === 'positive' ? '#e53935' : '#212121',
        startHole: `battery:${term}`,
        endHole: holeId,
        curvature: 'curved',
        thickness: 5,
        style: 'solid',
      });
      changed = true;
    }
  });

  if (changed) {
    emit('update-circuit', { ...props.circuit, wires });
  }
}

let resizeRaf: number | null = null;
let resizeObserver: ResizeObserver | null = null;

function scheduleCanvasSync() {
  if (resizeRaf !== null) return;
  resizeRaf = requestAnimationFrame(() => {
    resizeRaf = null;
    if (workspaceEl.value) {
      workspaceWidth.value = workspaceEl.value.getBoundingClientRect().width;
    }
    updateCanvasRect();
  });
}

watch(
  () => props.layoutMode,
  (mode) => {
    if (mode === 'split') {
      trayDrawerOpen.value = false;
    }
    nextTick(scheduleCanvasSync);
  }
);

watch(
  [isCompact, trayDrawerOpen],
  () => {
    nextTick(scheduleCanvasSync);
  }
);

onMounted(() => {
  nextTick(() => {
    if (workspaceEl.value) {
      workspaceWidth.value = workspaceEl.value.getBoundingClientRect().width;
    }
    updateCanvasRect();
    syncBatteryWiresIfNeeded();
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(scheduleCanvasSync);
      if (canvasEl.value) resizeObserver.observe(canvasEl.value);
      if (workspaceEl.value) resizeObserver.observe(workspaceEl.value);
    }
  });
  window.addEventListener('resize', scheduleCanvasSync);
  window.addEventListener('keydown', onGlobalKeyDown);
  window.addEventListener('keyup', onGlobalKeyUp);
  window.addEventListener('blur', onWindowBlur);
});
onUnmounted(() => {
  if (resizeRaf !== null) {
    cancelAnimationFrame(resizeRaf);
    resizeRaf = null;
  }
  activePanCleanup?.();
  resizeObserver?.disconnect();
  resizeObserver = null;
  window.removeEventListener('resize', scheduleCanvasSync);
  window.removeEventListener('keydown', onGlobalKeyDown);
  window.removeEventListener('keyup', onGlobalKeyUp);
  window.removeEventListener('blur', onWindowBlur);
});

// ── Tray Selection ─────────────────────────────────────────────────────────
function onTraySelect(tool: Tool) {
  interactionMode.value = 'interact';
  selectedTool.value = selectedTool.value === tool ? null : tool;

  if (tool === 'breadboard') {
    if (!hasBreadboard.value && canvasEl.value) {
      const rect = canvasEl.value.getBoundingClientRect();
      const bounds = getBreadboardDimensions(rect.width, rect.height);
      placeBreadboardAt(bounds);
    }
    if (isCompact.value) {
      trayDrawerOpen.value = false;
    }
    pendingWire.value = null;
  } else if (tool === 'wire' || tool === 'wire-red') {
    pendingWire.value = { color: lastUsedColor.value || '#e53935', startHole: null };
    if (isCompact.value) {
      trayDrawerOpen.value = false;
    }
  } else if (tool === 'wire-black') {
    pendingWire.value = { color: '#212121', startHole: null };
    if (isCompact.value) {
      trayDrawerOpen.value = false;
    }
  } else {
    pendingWire.value = null;
  }
}

// ── Drop Handling & Snapping onto Breadboard ────────────────────────────────
function onDrop(evt: DragEvent) {
  interactionMode.value = 'interact';
  if (!canvasEl.value) return;
  const rect = canvasEl.value.getBoundingClientRect();
  const x = evt.clientX - rect.left;
  const y = evt.clientY - rect.top;

  const type = evt.dataTransfer?.getData('component-type') as ComponentType | undefined;
  if (!type) return;

  if (type === 'breadboard') {
    if (hasBreadboard.value) return;
    const bounds = getBreadboardDimensions(rect.width, rect.height);
    placeBreadboardAt(bounds);
    if (isCompact.value) trayDrawerOpen.value = false;
    return;
  }

  placeComponent(type, x, y);
  if (isCompact.value) trayDrawerOpen.value = false;
}

function placeBreadboardAt(bounds: { x: number; y: number; width: number; height: number }) {
  const comp: PlacedComponent = {
    id: `breadboard-${Date.now()}`,
    type: 'breadboard',
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    rotation: 0,
    terminals: {},
  };

  emit('update-circuit', {
    ...props.circuit,
    components: [...props.circuit.components, comp],
  });
}

function placeComponent(type: ComponentType, x: number, y: number) {
  const id = `${type}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  const sizeMap: Record<ComponentType, { w: number; h: number }> = {
    breadboard: { w: 800, h: 649 },
    battery: { w: 220, h: 117 }, // 729×388 aspect ratio of battery.png
    wire: { w: 24, h: 140 },
    'red-wire': { w: 24, h: 140 },
    'black-wire': { w: 24, h: 140 },
    resistor: { w: 160, h: 33 },
    led: { w: 56, h: 115 },
    'push-button': { w: 80, h: 100 },
  };

  const defaultSize = sizeMap[type] || { w: 80, h: 80 };

  const comp: PlacedComponent = {
    id,
    type,
    x: Math.max(15, x - defaultSize.w / 2),
    y: Math.max(15, y - defaultSize.h / 2),
    width: defaultSize.w,
    height: defaultSize.h,
    rotation: 0,
    terminals: {},
    isSlotted: false,
    isPressed: type === 'push-button' ? true : undefined,
  };

  if (type === 'battery') {
    comp.terminals = { positive: null, negative: null };
  } else if (breadboardComponent.value && ['push-button', 'led', 'resistor'].includes(type)) {
    const targetY = type === 'led' ? (y + defaultSize.h / 2) : y;
    const slotted = slotComponentOnBreadboard(type, x, targetY, breadboardComponent.value);
    if (slotted) {
      comp.x = slotted.x;
      comp.y = slotted.y;
      comp.width = slotted.width;
      comp.height = slotted.height;
      comp.terminals = slotted.terminals;
      comp.isSlotted = true;
      comp.boardRelX = slotted.boardRelX;
      comp.boardRelY = slotted.boardRelY;
    }
  }

  emit('update-circuit', {
    ...props.circuit,
    components: [...props.circuit.components, comp],
  });
  selectedComponentId.value = comp.id;
}

function onUpdateComponent(updated: PlacedComponent) {
  // If moving the breadboard itself, clamp & transform all slotted components cleanly
  if (updated.type === 'breadboard') {
    applyBreadboardBounds({
      x: updated.x,
      y: updated.y,
      width: updated.width,
      height: updated.height,
    });
    return;
  }

  if (breadboardComponent.value && ['push-button', 'led', 'resistor'].includes(updated.type)) {
    const board = breadboardComponent.value;
    const centerX = updated.x + updated.width / 2;
    // For LED, slotting target is the bottom of the legs
    const targetY = updated.type === 'led' ? (updated.y + updated.height) : (updated.y + updated.height / 2);
    const slotted = slotComponentOnBreadboard(updated.type, centerX, targetY, board);
    if (slotted) {
      updated = {
        ...updated,
        x: slotted.x,
        y: slotted.y,
        width: slotted.width,
        height: slotted.height,
        terminals: slotted.terminals,
        isSlotted: true,
        boardRelX: slotted.boardRelX,
        boardRelY: slotted.boardRelY,
      };
    } else if (updated.isSlotted) {
      // Transitioning from slotted to free workspace
      const sizeMap: Record<string, { w: number; h: number }> = {
        resistor: { w: 160, h: 33 },
        led: { w: 56, h: 115 },
        'push-button': { w: 80, h: 100 },
      };
      const s = sizeMap[updated.type] || { w: 80, h: 80 };
      updated = {
        ...updated,
        width: s.w,
        height: s.h,
        terminals: {},
        isSlotted: false,
        boardRelX: undefined,
        boardRelY: undefined,
      };
    }
  }

  const comps = props.circuit.components.map(c => c.id === updated.id ? updated : c);
  emit('update-circuit', { ...props.circuit, components: comps });
}

function onTogglePress(compId: string) {
  const comp = props.circuit.components.find(c => c.id === compId);
  if (!comp || comp.type !== 'push-button') return;
  const isPressed = comp.isPressed === false ? true : false;
  const updated = { ...comp, isPressed };
  const comps = props.circuit.components.map(c => c.id === compId ? updated : c);
  emit('update-circuit', { ...props.circuit, components: comps });
}

function onRemoveComponent(id: string) {
  const comps = props.circuit.components.filter(c => c.id !== id);
  if (selectedComponentId.value === id) selectedComponentId.value = null;

  const removedComp = props.circuit.components.find(c => c.id === id);
  const removedHoles = new Set(
    Object.values(removedComp?.terminals || {}).filter((h): h is string => Boolean(h))
  );
  const matchesRemovedEndpoint = (endpoint: string | null | undefined) => {
    if (!endpoint) return false;
    if (removedHoles.has(endpoint)) return true;
    if (endpoint.startsWith(`comp:${id}:`)) return true;
    if (removedComp?.type === 'battery' && endpoint.startsWith('battery:')) return true;
    return false;
  };
  const wires = props.circuit.wires.filter(
    w => !matchesRemovedEndpoint(w.startHole) && !matchesRemovedEndpoint(w.endHole)
  );
  if (selectedWireId.value && !wires.some(w => w.id === selectedWireId.value)) {
    selectedWireId.value = null;
    movingEndpoint.value = null;
  }
  if (pendingWire.value && matchesRemovedEndpoint(pendingWire.value.startHole)) {
    pendingWire.value = null;
  }
  emit('update-circuit', { ...props.circuit, components: comps, wires });
}

function onSelectComponent(id: string) {
  selectedComponentId.value = id;
  selectedWireId.value = null;
}

function updateComponentTerminals(
  components: PlacedComponent[],
  compId: string,
  patch: Record<string, string | null>
): PlacedComponent[] {
  return components.map(c =>
    c.id === compId
      ? { ...c, terminals: { ...c.terminals, ...patch } }
      : c
  );
}

function onClearComponentTerminals(compId: string) {
  const comp = props.circuit.components.find(c => c.id === compId);
  if (!comp) return;

  const updatedTerminals: Record<string, null> = {};
  for (const k of Object.keys(comp.terminals)) {
    updatedTerminals[k] = null;
  }
  const updated = { ...comp, terminals: updatedTerminals };
  onUpdateComponent(updated);
}

// ── Interactive Battery & Component Terminal Wiring ─────────────────────────
function onComponentTerminalClick(payload: { componentId: string; terminal: string; holeId: string | null }) {
  const comp = props.circuit.components.find(c => c.id === payload.componentId);
  if (!comp) return;

  // Case A: A wire was already pending from a hole, and user clicks this terminal to connect
  if (pendingWire.value?.startHole && !pendingWire.value.startHole.startsWith('battery:') && !pendingWire.value.startHole.startsWith('comp:')) {
    const holeId = pendingWire.value.startHole;
    const updatedComponents = updateComponentTerminals(props.circuit.components, comp.id, {
      [payload.terminal]: holeId,
    });

    let updatedWires = [...props.circuit.wires];
    if (comp.type === 'battery') {
      const term = payload.terminal;
      const wireColor = pendingWire.value.color || (term === 'positive' ? '#e53935' : '#212121');
      const newWire: JumperWire = {
        id: `wire-battery-${term}-${Date.now()}`,
        color: wireColor,
        startHole: `battery:${term}`,
        endHole: holeId,
        isConnected: true,
        curvature: 'curved',
        thickness: 5,
        style: 'solid',
      };
      updatedWires = [
        ...updatedWires.filter(w => w.startHole !== `battery:${term}` && w.endHole !== `battery:${term}`),
        newWire,
      ];
      selectedWireId.value = newWire.id;
    }

    emit('update-circuit', { ...props.circuit, components: updatedComponents, wires: updatedWires });
    pendingWire.value = null;
    selectedTool.value = null;
    return;
  }

  // Case B: Terminal is already connected:
  if (payload.holeId) {
    if (comp.type === 'battery') {
      const term = payload.terminal;
      const existingWire = props.circuit.wires.find(
        w => w.startHole === `battery:${term}` || w.endHole === `battery:${term}`
      );
      // If the wire is already selected, clicking the terminal pad again disconnects it
      if (existingWire && selectedWireId.value === existingWire.id) {
        onDeleteWire(existingWire.id);
        return;
      }
      // Otherwise, select the wire so user can edit it!
      if (existingWire) {
        selectedWireId.value = existingWire.id;
        selectedComponentId.value = null;
        return;
      }
    }
    // Fallback disconnect
    const updatedComponents = updateComponentTerminals(props.circuit.components, comp.id, {
      [payload.terminal]: null,
    });
    const compEndpoint = `comp:${comp.id}:${payload.terminal}`;
    const batEndpoint = comp.type === 'battery' ? `battery:${payload.terminal}` : null;
    const wires = props.circuit.wires.filter(w => {
      if (w.startHole === compEndpoint || w.endHole === compEndpoint) return false;
      if (batEndpoint && (w.startHole === batEndpoint || w.endHole === batEndpoint)) return false;
      return true;
    });
    emit('update-circuit', { ...props.circuit, components: updatedComponents, wires });
    return;
  }

  // Case C: Start a new wire connection from this terminal
  if (comp.type === 'battery') {
    const color = payload.terminal === 'positive' ? '#e53935' : '#212121';
    pendingWire.value = {
      color,
      startHole: `battery:${payload.terminal}`,
    };
  } else {
    pendingWire.value = {
      color: '#e53935',
      startHole: `comp:${comp.id}:${payload.terminal}`,
    };
  }
}

function onDisconnectBatteryLead(term: 'positive' | 'negative') {
  const battery = props.circuit.components.find(c => c.type === 'battery');
  if (battery) {
    const updatedComponents = updateComponentTerminals(props.circuit.components, battery.id, {
      [term]: null,
    });
    const wires = props.circuit.wires.filter(
      w => w.startHole !== `battery:${term}` && w.endHole !== `battery:${term}`
    );
    if (selectedWireId.value && selectedWireId.value.includes(`battery-${term}`)) {
      selectedWireId.value = null;
    }
    emit('update-circuit', { ...props.circuit, components: updatedComponents, wires });
  }
}

// ── Jumper Wire Hole Clicks ────────────────────────────────────────────────
function onHoleClick(holeId: string) {
  // 1. Move Mode: Re-anchoring an endpoint of the selected wire
  if (movingEndpoint.value && selectedWire.value) {
    const updated = { ...selectedWire.value };
    if (movingEndpoint.value === 'start') {
      if (!updated.startHole?.startsWith('battery:')) {
        updated.startHole = holeId;
      }
    } else {
      updated.endHole = holeId;
    }
    // Sync with battery.terminals if this wire connects to battery
    const battery = props.circuit.components.find(c => c.type === 'battery');
    let updatedComponents = props.circuit.components;
    if (battery) {
      const terminalPatch: Record<string, string | null> = {};
      if (updated.startHole === 'battery:positive' || updated.endHole === 'battery:positive') {
        terminalPatch['positive'] = updated.startHole === 'battery:positive' ? updated.endHole : updated.startHole;
      }
      if (updated.startHole === 'battery:negative' || updated.endHole === 'battery:negative') {
        terminalPatch['negative'] = updated.startHole === 'battery:negative' ? updated.endHole : updated.startHole;
      }
      if (Object.keys(terminalPatch).length > 0) {
        updatedComponents = updateComponentTerminals(props.circuit.components, battery.id, terminalPatch);
      }
    }
    const wires = props.circuit.wires.map(w => w.id === updated.id ? updated : w);
    emit('update-circuit', { ...props.circuit, components: updatedComponents, wires });
    movingEndpoint.value = null;
    return;
  }

  // If a wire or component is currently selected and not moving an endpoint,
  // clicking on a hole deselects it cleanly rather than starting an unwanted wire
  if (selectedWireId.value) {
    selectedWireId.value = null;
    return;
  }
  if (selectedComponentId.value) {
    selectedComponentId.value = null;
    return;
  }

  // 2. Wire started from Battery terminal
  if (pendingWire.value?.startHole?.startsWith('battery:')) {
    const term = pendingWire.value.startHole.split(':')[1] as 'positive' | 'negative';
    const battery = props.circuit.components.find(c => c.type === 'battery');
    const updatedComponents = battery
      ? updateComponentTerminals(props.circuit.components, battery.id, { [term]: holeId })
      : props.circuit.components;
    const newWire: JumperWire = {
      id: `wire-battery-${term}-${Date.now()}`,
      color: pendingWire.value.color || (term === 'positive' ? '#e53935' : '#212121'),
      startHole: pendingWire.value.startHole,
      endHole: holeId,
      isConnected: true,
      curvature: 'curved',
      thickness: 5,
      style: 'solid',
    };
    const wires = [
      ...props.circuit.wires.filter(w => w.startHole !== `battery:${term}` && w.endHole !== `battery:${term}`),
      newWire,
    ];
    selectedWireId.value = newWire.id;
    emit('update-circuit', { ...props.circuit, components: updatedComponents, wires });
    pendingWire.value = null;
    selectedTool.value = null;
    return;
  }

  // 3. Wire started from component terminal
  if (pendingWire.value?.startHole?.startsWith('comp:')) {
    const parts = pendingWire.value.startHole.split(':');
    const compId = parts[1];
    const term = parts[2];
    const comp = props.circuit.components.find(c => c.id === compId);
    if (comp) {
      const updatedComponents = updateComponentTerminals(props.circuit.components, comp.id, {
        [term]: holeId,
      });
      emit('update-circuit', { ...props.circuit, components: updatedComponents });
    }
    pendingWire.value = null;
    selectedTool.value = null;
    return;
  }

  // 4. AUTOMATIC WIRE SPAWNING:
  // If NO wire is in progress, clicking ANY hole immediately starts a wire from it!
  if (!pendingWire.value || !pendingWire.value.startHole) {
    let wireColor = lastUsedColor.value || '#e53935';
    // If starting on a positive rail, default to red; negative rail to black
    if (holeId.includes('pt+') || holeId.includes('pb+')) {
      wireColor = '#e53935';
    } else if (holeId.includes('pt-') || holeId.includes('pb-')) {
      wireColor = '#212121';
    }

    pendingWire.value = {
      color: wireColor,
      startHole: holeId,
    };
    selectedWireId.value = null;
    return;
  }

  // 5. Complete or cancel connection
  const startHole = pendingWire.value.startHole;
  if (startHole === holeId) {
    cancelWire();
    return;
  }

  const wire: JumperWire = {
    id: `wire-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    color: pendingWire.value.color,
    startHole,
    endHole: holeId,
    isConnected: true,
    style: 'solid',
    curvature: 'curved',
    thickness: 5,
  };

  lastUsedColor.value = wire.color;
  emit('update-circuit', {
    ...props.circuit,
    wires: [...props.circuit.wires, wire],
  });

  pendingWire.value = null;
  selectedTool.value = null;
  // Automatically select the newly created wire so top menu appears!
  selectedWireId.value = wire.id;
  selectedComponentId.value = null;
}

function cancelWire() {
  pendingWire.value = null;
  selectedTool.value = null;
  movingEndpoint.value = null;
}

// ── Wire Selection, Modification & Deletion ────────────────────────────────
function onWireClick(wireId: string) {
  selectedWireId.value = wireId;
  selectedComponentId.value = null;
  movingEndpoint.value = null;
  pendingWire.value = null;
}

function onUpdateWire(wireId: string, patch: Partial<JumperWire>) {
  if (patch.color) {
    lastUsedColor.value = patch.color;
  }
  const wires = props.circuit.wires.map(w => {
    if (w.id === wireId) {
      return { ...w, ...patch };
    }
    return w;
  });
  emit('update-circuit', { ...props.circuit, wires });
}

function onMoveEndpoint(payload: { wireId: string; endpoint: 'start' | 'end' }) {
  selectedWireId.value = payload.wireId;
  movingEndpoint.value = payload.endpoint;
}

function onDeleteWire(wireId: string) {
  const wire = props.circuit.wires.find(w => w.id === wireId);
  let updatedComponents = props.circuit.components;
  if (wire) {
    const battery = props.circuit.components.find(c => c.type === 'battery');
    if (battery) {
      const terminalPatch: Record<string, string | null> = {};
      if (wire.startHole === 'battery:positive' || wire.endHole === 'battery:positive') {
        terminalPatch['positive'] = null;
      }
      if (wire.startHole === 'battery:negative' || wire.endHole === 'battery:negative') {
        terminalPatch['negative'] = null;
      }
      if (Object.keys(terminalPatch).length > 0) {
        updatedComponents = updateComponentTerminals(props.circuit.components, battery.id, terminalPatch);
      }
    }
  }
  const wires = props.circuit.wires.filter(w => w.id !== wireId);
  if (selectedWireId.value === wireId) selectedWireId.value = null;
  if (movingEndpoint.value) movingEndpoint.value = null;
  emit('update-circuit', { ...props.circuit, components: updatedComponents, wires });
}

function deselectAll() {
  selectedComponentId.value = null;
  selectedWireId.value = null;
  movingEndpoint.value = null;
  pendingWire.value = null;
  selectedTool.value = null;
}

function handleDeleteKey() {
  if (selectedWireId.value) {
    onDeleteWire(selectedWireId.value);
  } else if (selectedComponentId.value) {
    onRemoveComponent(selectedComponentId.value);
  }
}
</script>

<style scoped>
.sdo-workspace {
  position: absolute;
  inset: 0;
  display: flex;
  z-index: 10;
  padding: 38px 46px 34px 52px;
  overflow: hidden;
  box-sizing: border-box;
  outline: none;
}

/* ── Left Area: Header + Canvas ── */
.sdo-workspace__left {
  position: relative;
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  height: 100%;
}

.sdo-header {
  position: relative;
  z-index: 30;
  display: flex;
  flex-direction: column;
  gap: 3px;
  flex-shrink: 0;
  margin-bottom: 8px;
}

.sdo-header__top-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px 12px;
}

.sdo-header__kicker {
  font-size: 12.8px;
  font-weight: 700;
  color: #2b2b2b;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.sdo-header__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.sdo-btn-nav {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  background: rgba(255, 255, 255, 0.85);
  border: 1.5px solid #2d2d2d;
  border-radius: 9999px;
  padding: 3px 12px;
  font-size: 12px;
  font-weight: 700;
  color: #272727;
  cursor: pointer;
  transition: all 0.15s ease;
  font-family: inherit;
}
.sdo-btn-nav:hover {
  background: #ffffff;
  border-color: #f97316;
  color: #ea580c;
  transform: translateY(-1px);
}

.sdo-btn-ghost {
  background: rgba(255, 255, 255, 0.65);
  border: 1.5px solid #c5c5c5;
  border-radius: 9999px;
  padding: 3px 12px;
  font-size: 12px;
  font-weight: 700;
  color: #333333;
  cursor: pointer;
  transition: all 0.15s ease;
  font-family: inherit;
}
.sdo-btn-ghost:hover {
  background: #ffffff;
  border-color: #999;
  transform: translateY(-1px);
}

.sdo-header__title {
  font-size: clamp(22.4px, 2.3vw, 31.2px);
  font-weight: 800;
  color: #1a1a1a;
  margin: 0;
  line-height: 1.15;
}

.sdo-header__module {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 3px;
}

.sdo-module-badge {
  background: #f1b418;
  color: #ffffff;
  font-size: 11.52px;
  font-weight: 700;
  padding: 2px 9px;
  border-radius: 9999px;
  letter-spacing: 0.02em;
}

.sdo-module-title {
  font-size: 14.08px;
  font-weight: 600;
  color: #555555;
}

.sdo-canvas {
  flex: 1;
  position: relative;
  min-height: 0;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: visible;
}

/* ── Hand-drawn Vertical Divider Line ── */
.sdo-workspace__divider {
  width: 2px;
  background: #2b2b2b;
  margin: 10px 28px 10px 24px;
  flex-shrink: 0;
  opacity: 0.85;
  border-radius: 1px;
}

/* ── Right Panel: Components + Guide ── */
.sdo-workspace__right {
  width: 285px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-top: 28px;
  height: calc(100% - 28px);
  overflow-y: auto;
  padding-right: 4px;
  padding-bottom: 56px;
  box-sizing: border-box;
}

/* ── Bottom-Centered Status Stack ── */
.sdo-status-stack {
  position: absolute;
  bottom: 4px;
  left: 50%;
  transform: translateX(-50%);
  width: 100%;
  max-width: calc(100% - 16px);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  z-index: 200;
  pointer-events: none;
}

/* ── Status Toast Bar ── */
.sdo-status-bar {
  background: #222222;
  color: #ffffff;
  padding: 8px 16px;
  border-radius: 20px;
  font-size: 13.44px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px 10px;
  max-width: 100%;
  box-sizing: border-box;
  box-shadow: 0 4px 18px rgba(0, 0, 0, 0.28);
  pointer-events: auto;
}

.sdo-status-bar.is-battery {
  background: #1a237e;
  border: 1px solid #3949ab;
}

.sdo-status-bar--wire {
  background: #2a2a2a;
  border: 1.5px solid #ff7a00;
}

.sdo-status-bar--danger {
  background: #b71c1c;
  border: 1px solid #e53935;
  animation: sdo-danger-shake 0.4s ease;
}

@keyframes sdo-danger-shake {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-6px); }
  75% { transform: translateX(6px); }
}

.sdo-status-icon {
  font-size: 17.6px;
  flex-shrink: 0;
}

.sdo-status-text {
  font-weight: 500;
}
.sdo-status-text strong {
  font-weight: 700;
}

.sdo-btn-sm {
  background: rgba(255, 255, 255, 0.2);
  border: none;
  color: #fff;
  border-radius: 9999px;
  padding: 3px 10px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  font-family: inherit;
  margin-left: 6px;
  flex-shrink: 0;
  white-space: nowrap;
}
.sdo-btn-sm:hover {
  background: rgba(255, 255, 255, 0.35);
}
.sdo-btn-sm--danger {
  background: #e53935;
}
.sdo-btn-sm--danger:hover {
  background: #c62828;
}

.sdo-status-bar--ai-hl {
  background: linear-gradient(135deg, #1e1b4b 0%, #312e81 100%);
  border: 1px solid #6366f1;
  color: #e0e7ff;
}

/* Move Board Mode Status Bar */
.sdo-status-bar--move {
  background: linear-gradient(135deg, #c2410c 0%, #ea580c 100%);
  border: 1px solid #f97316;
  color: #ffffff;
}

/* Move Board Tool Button in Header Toolbar */
.sdo-btn-tool {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  background: rgba(255, 255, 255, 0.85);
  border: 1.5px solid #c5c5c5;
  border-radius: 9999px;
  padding: 3px 12px;
  font-size: 12px;
  font-weight: 700;
  color: #333333;
  cursor: pointer;
  transition: all 0.15s ease;
  font-family: inherit;
}
.sdo-btn-tool:hover {
  background: #ffffff;
  border-color: #f97316;
  color: #ea580c;
  transform: translateY(-1px);
}
.sdo-btn-tool.is-active {
  background: #ea580c;
  border-color: #c2410c;
  color: #ffffff;
  box-shadow: 0 2px 8px rgba(234, 88, 12, 0.45);
}
.sdo-btn-tool__icon {
  font-size: 13.6px;
}

/* Canvas Mode Cursor Handling */
.sdo-canvas.is-move-board-mode {
  cursor: grab;
}
.sdo-canvas.is-move-board-mode:active {
  cursor: grabbing;
}

.sdo-btn-sm--ghost {
  background: rgba(255, 255, 255, 0.2);
  border: 1px solid rgba(255, 255, 255, 0.4);
}
.sdo-btn-sm--ghost:hover {
  background: rgba(255, 255, 255, 0.35);
}

.sdo-dev-bar {
  margin-top: auto;
  display: flex;
  gap: 8px;
  padding-top: 12px;
}

.sdo-btn-mini {
  background: rgba(0, 0, 0, 0.05);
  border: 1px solid #ccc;
  border-radius: 4px;
  padding: 3px 8px;
  font-size: 12px;
  cursor: pointer;
}

.sdo-btn-nav.is-active {
  background: #ea580c;
  border-color: #c2410c;
  color: #ffffff;
  box-shadow: 0 2px 8px rgba(234, 88, 12, 0.35);
}

/* ── Compact / Half-Screen Split Layout ── */
.sdo-workspace.is-compact {
  padding: 38px 28px 38px 28px;
}

.sdo-workspace.is-compact .sdo-header {
  margin-bottom: 6px;
}

.sdo-workspace.is-compact .sdo-header__top-row {
  padding-right: 48px;
}

.sdo-workspace.is-compact .sdo-header__toolbar {
  gap: 6px;
}

.sdo-workspace.is-compact .sdo-header__title {
  font-size: clamp(17px, 2.5cqi, 22px);
}

.sdo-workspace.is-compact .sdo-workspace__divider {
  margin: 8px 12px;
}

.sdo-workspace.is-compact .sdo-workspace__right {
  width: 215px;
  margin-top: 24px;
  height: calc(100% - 24px);
  padding-right: 2px;
  padding-bottom: 16px;
  gap: 12px;
}

.sdo-workspace.is-compact .sdo-status-stack {
  bottom: 68px;
}

.sdo-drawer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 8px;
  border-bottom: 1.5px dashed #d4cfc7;
}

.sdo-drawer-header__title {
  font-size: 13px;
  font-weight: 800;
  color: #272727;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.sdo-drawer-close {
  background: #f2f2ee;
  border: 1.5px solid #2d2d2d;
  border-radius: 9999px;
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 800;
  color: #2d2d2d;
  cursor: pointer;
}
.sdo-drawer-close:hover {
  background: #ea580c;
  border-color: #c2410c;
  color: #ffffff;
}

.sdo-canvas.is-space-panning {
  cursor: grab;
}
.sdo-canvas.is-panning-board,
.sdo-canvas.is-space-panning.is-panning-board {
  cursor: grabbing;
}

.sdo-workspace:not(.is-compact) .sdo-status-stack {
  max-width: calc(100% - 320px);
}

/* ── Compact Zoom / Fit Controls (bottom-left of left canvas pane) ── */
.sdo-zoom-controls {
  position: absolute;
  bottom: 8px;
  left: 8px;
  z-index: 230;
  display: inline-flex;
  align-items: center;
  background: rgba(255, 255, 255, 0.94);
  backdrop-filter: blur(4px);
  border: 1.5px solid #2d2d2d;
  border-radius: 9999px;
  padding: 2px 4px;
  gap: 2px;
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.14);
  user-select: none;
}

.sdo-zoom-btn,
.sdo-zoom-fit {
  border: none;
  background: transparent;
  color: #272727;
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  border-radius: 9999px;
  transition: background-color 0.12s ease, color 0.12s ease;
}

.sdo-zoom-btn {
  width: 24px;
  height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
  line-height: 1;
}
.sdo-zoom-btn:hover:not(:disabled) {
  background: #ffedd5;
  color: #ea580c;
}
.sdo-zoom-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.sdo-zoom-fit {
  padding: 3px 9px;
  min-width: 48px;
  white-space: nowrap;
}
.sdo-zoom-fit:hover {
  background: #f2f2ee;
}
.sdo-zoom-fit.is-modified {
  background: #ffedd5;
  color: #c2410c;
}
.sdo-zoom-fit.is-modified:hover {
  background: #ea580c;
  color: #ffffff;
}
</style>
