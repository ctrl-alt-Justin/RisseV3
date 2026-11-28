<template>
  <!-- Wire rendering SVG layer — covers the full canvas -->
  <svg
    ref="svgEl"
    class="sdo-wires"
    :class="{ 'is-move-board-mode': interactionMode === 'move-board' }"
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      <!-- Glow filter for selected wire -->
      <filter id="sdo-wire-select-glow" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="4" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
    </defs>

    <!-- 1. Jumper Wires & Editable Battery Lead Wires -->
    <g v-for="wire in wires" :key="wire.id" class="sdo-wire-group">
      <!-- RISSE AI Visual Highlight for Wire (outer glowing halo path + pulsing endpoint rings) -->
      <g v-if="getWireAiHighlight(wire.id)" class="sdo-ai-wire-highlight" pointer-events="none">
        <!-- Glowing outer halo tracing the exact wire path (curved or straight) -->
        <path
          v-if="wirePathD(wire)"
          :d="wirePathD(wire)!"
          :stroke="getWireAiHighlight(wire.id)!.config.strokeColor"
          :stroke-width="(wire.thickness || 5) + 14"
          fill="none"
          stroke-linecap="round"
          opacity="0.8"
          class="sdo-ai-wire-halo"
        />
        <!-- Start endpoint ring -->
        <circle
          v-if="wireStartPt(wire)"
          :cx="wireStartPt(wire)!.x"
          :cy="wireStartPt(wire)!.y"
          :r="Math.max(10, (wire.thickness || 5) * 1.8)"
          :stroke="getWireAiHighlight(wire.id)!.config.strokeColor"
          :fill="getWireAiHighlight(wire.id)!.config.fillColor"
          stroke-width="3.5"
          class="sdo-ai-wire-endpoint-pulse"
        />
        <!-- End endpoint ring -->
        <circle
          v-if="wireEndPt(wire)"
          :cx="wireEndPt(wire)!.x"
          :cy="wireEndPt(wire)!.y"
          :r="Math.max(10, (wire.thickness || 5) * 1.8)"
          :stroke="getWireAiHighlight(wire.id)!.config.strokeColor"
          :fill="getWireAiHighlight(wire.id)!.config.fillColor"
          stroke-width="3.5"
          class="sdo-ai-wire-endpoint-pulse"
        />
        <!-- Midpoint label pill -->
        <g
          v-if="wireMidPt(wire)"
          :transform="`translate(${wireMidPt(wire)!.x}, ${wireMidPt(wire)!.y - 18})`"
          class="sdo-ai-wire-mid-tag"
        >
          <rect
            x="-48"
            y="-14"
            width="96"
            height="22"
            rx="11"
            :fill="getWireAiHighlight(wire.id)!.config.strokeColor"
            opacity="0.95"
          />
          <text
            x="0"
            y="2"
            text-anchor="middle"
            fill="#ffffff"
            font-size="11"
            font-weight="bold"
            font-family="sans-serif"
          >
            {{ getWireAiHighlight(wire.id)!.config.badgeText }}
          </text>
        </g>
      </g>

      <!-- Selected highlight halo -->
      <path
        v-if="selectedWireId === wire.id && wirePathD(wire)"
        :d="wirePathD(wire)!"
        stroke="#ffea00"
        :stroke-width="(wire.thickness || 5) + 6"
        fill="none"
        stroke-linecap="round"
        filter="url(#sdo-wire-select-glow)"
        opacity="0.9"
        pointer-events="none"
      />

      <!-- Invisible wide hit path (32px width) for effortless clicking and dragging -->
      <path
        v-if="wirePathD(wire)"
        :d="wirePathD(wire)!"
        stroke="rgba(0, 0, 0, 0.001)"
        stroke-width="32"
        fill="none"
        stroke-linecap="round"
        class="sdo-wire__hit-path"
        @mousedown.stop="onWireMouseDown(wire, $event)"
        @click.stop="onWireClick(wire, $event)"
        @contextmenu.prevent.stop="$emit('delete-wire', wire.id)"
      />

      <!-- Main wire body (draggable to adjust curve) -->
      <path
        v-if="wirePathD(wire)"
        :d="wirePathD(wire)!"
        :stroke="resolveColor(wire.color)"
        :stroke-width="wire.thickness || 5"
        :stroke-dasharray="wire.style === 'dotted' ? '8 6' : undefined"
        fill="none"
        stroke-linecap="round"
        class="sdo-wire__path"
        @mousedown.stop="onWireMouseDown(wire, $event)"
        @click.stop="onWireClick(wire, $event)"
        @contextmenu.prevent.stop="$emit('delete-wire', wire.id)"
      />

      <!-- Wire start endpoint dot -->
      <circle
        v-if="wireStartPt(wire)"
        :cx="wireStartPt(wire)!.x"
        :cy="wireStartPt(wire)!.y"
        :r="Math.max(5.5, (wire.thickness || 5) * 1.15)"
        :fill="resolveColor(wire.color)"
        stroke="#ffffff"
        stroke-width="1.8"
      />

      <!-- Wire end endpoint dot -->
      <circle
        v-if="wireEndPt(wire)"
        :cx="wireEndPt(wire)!.x"
        :cy="wireEndPt(wire)!.y"
        :r="Math.max(5.5, (wire.thickness || 5) * 1.15)"
        :fill="resolveColor(wire.color)"
        stroke="#ffffff"
        stroke-width="1.8"
      />

      <!-- Move Endpoint Handles, Curve Adjustment & Delete when wire is selected -->
      <g v-if="selectedWireId === wire.id" class="sdo-wire-handles">
        <!-- Start handle -->
        <g
          v-if="wireStartPt(wire)"
          class="sdo-wire-endpoint-handle"
          :title="wire.startHole?.startsWith('battery:') ? 'Anchored to battery terminal' : 'Drag or click to move start endpoint'"
          @click.stop="!wire.startHole?.startsWith('battery:') && $emit('move-endpoint', { wireId: wire.id, endpoint: 'start' })"
        >
          <circle
            :cx="wireStartPt(wire)!.x"
            :cy="wireStartPt(wire)!.y"
            r="15"
            fill="rgba(255, 255, 255, 0.4)"
            stroke="#212121"
            stroke-width="1.5"
            stroke-dasharray="3 3"
            class="sdo-wire-handle-ring"
          />
        </g>
        <!-- End handle -->
        <g
          v-if="wireEndPt(wire)"
          class="sdo-wire-endpoint-handle"
          title="Drag or click to move end endpoint"
          @click.stop="$emit('move-endpoint', { wireId: wire.id, endpoint: 'end' })"
        >
          <circle
            :cx="wireEndPt(wire)!.x"
            :cy="wireEndPt(wire)!.y"
            r="15"
            fill="rgba(255, 255, 255, 0.4)"
            stroke="#212121"
            stroke-width="1.5"
            stroke-dasharray="3 3"
            class="sdo-wire-handle-ring"
          />
        </g>

        <!-- Curve Adjust Handle at apex of wire curve -->
        <g
          v-if="wireMidPt(wire)"
          class="sdo-wire-curve-handle"
          :class="{ 'is-dragging': draggingWireId === wire.id }"
          @mousedown.stop="onCurveHandleMouseDown(wire, $event)"
        >
          <title>Drag to adjust where wire is curved</title>
          <circle
            :cx="wireMidPt(wire)!.x"
            :cy="wireMidPt(wire)!.y"
            r="20"
            fill="rgba(0, 0, 0, 0.001)"
            class="sdo-wire-curve-hit"
          />
          <circle
            :cx="wireMidPt(wire)!.x"
            :cy="wireMidPt(wire)!.y"
            r="12"
            fill="#ffffff"
            stroke="#ff9800"
            stroke-width="2.5"
            class="sdo-curve-handle-outer"
          />
          <circle
            :cx="wireMidPt(wire)!.x"
            :cy="wireMidPt(wire)!.y"
            r="5"
            :fill="resolveColor(wire.color)"
            class="sdo-curve-handle-inner"
          />
        </g>

        <!-- Delete handle positioned towards end of wire (non-overlapping) -->
        <g
          v-if="wireDeletePt(wire)"
          class="sdo-wire-delete-handle"
          @click.stop="$emit('delete-wire', wire.id)"
        >
          <title>Delete wire</title>
          <!-- Invisible 36px diameter hit target for effortless clicking -->
          <circle
            :cx="wireDeletePt(wire)!.x"
            :cy="wireDeletePt(wire)!.y"
            r="18"
            fill="rgba(0, 0, 0, 0.001)"
            stroke="transparent"
            class="sdo-wire-del-hit"
          />
          <!-- Visual button circle -->
          <circle
            class="sdo-wire-del-circle"
            :cx="wireDeletePt(wire)!.x"
            :cy="wireDeletePt(wire)!.y"
            r="11"
            fill="#e53935"
            stroke="#ffffff"
            stroke-width="2"
          />
          <text
            class="sdo-wire-del-text"
            :x="wireDeletePt(wire)!.x"
            :y="wireDeletePt(wire)!.y + 3.5"
            font-size="11"
            font-weight="bold"
            fill="#ffffff"
            text-anchor="middle"
            pointer-events="none"
          >✕</text>
        </g>
      </g>
    </g>

    <!-- 3. Pending wire preview following mouse cursor -->
    <g v-if="pendingWire?.startHole">
      <path
        v-if="pendingPathD"
        :d="pendingPathD"
        :stroke="resolveColor(pendingWire.color)"
        stroke-width="3.5"
        stroke-dasharray="8 6"
        fill="none"
        stroke-linecap="round"
        pointer-events="none"
      />
    </g>
  </svg>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import type { JumperWire, HoleDescriptor, PlacedComponent } from '../../types/breadboard/circuit';
import {
  getWireHighlight,
  ROLE_CONFIGS,
  type VisualReference,
  type HighlightRole,
} from '../../engine/breadboard/visualReferences';

const IMG_W = 3401;
const IMG_H = 2760;

const props = defineProps<{
  wires: JumperWire[];
  pendingWire: { color: string; startHole: string | null } | null;
  holes: HoleDescriptor[];
  breadboard: PlacedComponent | null;
  components: PlacedComponent[];
  canvasRect: DOMRect | null;
  selectedWireId?: string | null;
  activeAiHighlights?: VisualReference[];
  interactionMode?: 'interact' | 'move-board';
}>();

const emit = defineEmits<{
  'wire-click': [string];
  'delete-wire': [string];
  'move-endpoint': [{ wireId: string; endpoint: 'start' | 'end' }];
  'disconnect-battery': ['positive' | 'negative'];
  'update-wire': [{ wireId: string; patch: Partial<JumperWire> }];
}>();

function getWireAiHighlight(wireId: string) {
  if (!props.activeAiHighlights) return null;
  const hl = getWireHighlight(wireId, props.activeAiHighlights);
  if (!hl) return null;
  return {
    role: hl.role,
    config: ROLE_CONFIGS[hl.role] || ROLE_CONFIGS.problem,
    label: hl.label,
  };
}

function resolveColor(c?: string): string {
  if (!c || c === 'red') return '#e53935';
  if (c === 'black') return '#212121';
  return c;
}

const mouseX = ref(0);
const mouseY = ref(0);

function onMouseMove(evt: MouseEvent) {
  mouseX.value = evt.clientX;
  mouseY.value = evt.clientY;
}

onMounted(() => window.addEventListener('mousemove', onMouseMove));
onUnmounted(() => window.removeEventListener('mousemove', onMouseMove));

const battery = computed(() => {
  return props.components.find(c => c.type === 'battery') || null;
});

const batteryWidth = computed(() => {
  return 220;
});

const batteryHeight = computed(() => {
  return 117;
});

// Convert a hole id to canvas pixel coordinates
function holeToCanvas(holeId: string): { x: number; y: number } | null {
  if (!props.breadboard) return null;
  const h = props.holes.find(h => h.id === holeId);
  if (!h) return null;

  const scaleX = props.breadboard.width / IMG_W;
  const scaleY = props.breadboard.height / IMG_H;

  return {
    x: props.breadboard.x + h.x * scaleX,
    y: props.breadboard.y + h.y * scaleY,
  };
}

// Convert any endpoint (hole ID or component terminal ref) to canvas coordinates
function endpointToCanvas(endpoint: string | null): { x: number; y: number } | null {
  if (!endpoint) return null;

  if (endpoint.startsWith('battery:')) {
    if (!battery.value) return null;
    const term = endpoint.split(':')[1];
    if (term === 'positive') {
      return {
        x: battery.value.x + batteryWidth.value * 0.946,
        y: battery.value.y + batteryHeight.value * 0.325,
      };
    } else {
      return {
        x: battery.value.x + batteryWidth.value * 0.944,
        y: battery.value.y + batteryHeight.value * 0.713,
      };
    }
  }

  // Component terminal pattern: comp:<id>:<term>
  if (endpoint.startsWith('comp:')) {
    const parts = endpoint.split(':');
    const compId = parts[1];
    const term = parts[2];
    const comp = props.components.find(c => c.id === compId);
    if (!comp) return null;
    const cx = comp.isSlotted && props.breadboard
      ? (props.breadboard.x + (comp.boardRelX ?? (comp.x - props.breadboard.x)))
      : comp.x;
    const cy = comp.isSlotted && props.breadboard
      ? (props.breadboard.y + (comp.boardRelY ?? (comp.y - props.breadboard.y)))
      : comp.y;
    if (term === 't1') return { x: cx + 8, y: cy + comp.height / 2 };
    if (term === 't2') return { x: cx + comp.width - 8, y: cy + comp.height / 2 };
    if (term === 'anode') return { x: cx + comp.width * 0.28, y: cy + comp.height - 4 };
    if (term === 'cathode') return { x: cx + comp.width * 0.72, y: cy + comp.height - 4 };
  }

  return holeToCanvas(endpoint);
}

function wireStartPt(wire: JumperWire) {
  return endpointToCanvas(wire.startHole);
}

function wireEndPt(wire: JumperWire) {
  return endpointToCanvas(wire.endHole);
}

const svgEl = ref<SVGSVGElement | null>(null);
const draggingWireId = ref<string | null>(null);
const draggingApex = ref<{ x: number; y: number } | null>(null);
const localCurveOffsets = ref<Map<string, { x: number; y: number }>>(new Map());

function getCanvasPoint(evt: MouseEvent): { x: number; y: number } {
  if (svgEl.value) {
    const r = svgEl.value.getBoundingClientRect();
    return { x: evt.clientX - r.left, y: evt.clientY - r.top };
  }
  if (props.canvasRect) {
    return { x: evt.clientX - props.canvasRect.left, y: evt.clientY - props.canvasRect.top };
  }
  return { x: evt.clientX, y: evt.clientY };
}

watch(
  () => props.wires,
  (newWires) => {
    for (const w of newWires) {
      if (!w.curveOffset && localCurveOffsets.value.has(w.id)) {
        localCurveOffsets.value.delete(w.id);
      }
    }
  },
  { deep: true }
);

function computeBezierPath(
  start: { x: number; y: number },
  end: { x: number; y: number },
  customApex?: { x: number; y: number } | null
): string {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return `M ${start.x} ${start.y} L ${end.x} ${end.y}`;

  const mx = (start.x + end.x) / 2;
  const my = (start.y + end.y) / 2;

  // If a custom apex/control point P is given, cubic Bezier passes directly through P at t = 0.5
  if (customApex) {
    const baseCx = (4 * customApex.x - mx) / 3;
    const baseCy = (4 * customApex.y - my) / 3;
    const cx1 = baseCx - dx * 0.25;
    const cy1 = baseCy - dy * 0.25;
    const cx2 = baseCx + dx * 0.25;
    const cy2 = baseCy + dy * 0.25;
    return `M ${start.x} ${start.y} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${end.x} ${end.y}`;
  }

  // Default normal vector perpendicular to chord
  let nx = -dy / dist;
  let ny = dx / dist;

  // Arch upwards for mostly horizontal/diagonal wires; bow outward for vertical wires
  if (Math.abs(dx) >= Math.abs(dy) * 0.5) {
    if (ny > 0) {
      nx = -nx;
      ny = -ny;
    }
  } else {
    if (nx > 0 && dx <= 0) {
      nx = -nx;
      ny = -ny;
    }
  }

  // Smooth arc displacement (sagitta) proportional to wire length
  const sag = Math.max(30, Math.min(120, dist * 0.35));

  const cx1 = start.x + dx * 0.25 + nx * sag;
  const cy1 = start.y + dy * 0.25 + ny * sag;
  const cx2 = start.x + dx * 0.75 + nx * sag;
  const cy2 = start.y + dy * 0.75 + ny * sag;

  return `M ${start.x} ${start.y} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${end.x} ${end.y}`;
}

function getWireApex(wire: JumperWire): { x: number; y: number } | null {
  if (draggingWireId.value === wire.id && draggingApex.value) {
    return draggingApex.value;
  }
  const start = wireStartPt(wire);
  const end = wireEndPt(wire);
  if (!start || !end) return null;

  const mx = (start.x + end.x) / 2;
  const my = (start.y + end.y) / 2;

  const localOffset = localCurveOffsets.value.get(wire.id);
  if (localOffset) {
    return { x: mx + localOffset.x, y: my + localOffset.y };
  }
  if (wire.curveOffset) {
    return { x: mx + wire.curveOffset.x, y: my + wire.curveOffset.y };
  }
  if (wire.controlPoint) {
    return wire.controlPoint;
  }
  return null;
}

function wirePathD(wire: JumperWire): string | null {
  const start = wireStartPt(wire);
  const end = wireEndPt(wire);
  if (!start || !end) return null;
  if (wire.curvature === 'straight' && draggingWireId.value !== wire.id) {
    return `M ${start.x} ${start.y} L ${end.x} ${end.y}`;
  }
  const apex = getWireApex(wire);
  return computeBezierPath(start, end, apex);
}

function wireMidPt(wire: JumperWire): { x: number; y: number } | null {
  const start = wireStartPt(wire);
  const end = wireEndPt(wire);
  if (!start || !end) return null;
  if (wire.curvature === 'straight' && draggingWireId.value !== wire.id) {
    return {
      x: (start.x + end.x) / 2,
      y: (start.y + end.y) / 2,
    };
  }
  const apex = getWireApex(wire);
  if (apex) return apex;

  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return { x: start.x, y: start.y };

  let nx = -dy / dist;
  let ny = dx / dist;
  if (Math.abs(dx) >= Math.abs(dy) * 0.5) {
    if (ny > 0) { nx = -nx; ny = -ny; }
  } else {
    if (nx > 0 && dx <= 0) { nx = -nx; ny = -ny; }
  }
  const sag = Math.max(30, Math.min(120, dist * 0.35));
  const cx1 = start.x + dx * 0.25 + nx * sag;
  const cy1 = start.y + dy * 0.25 + ny * sag;
  const cx2 = start.x + dx * 0.75 + nx * sag;
  const cy2 = start.y + dy * 0.75 + ny * sag;

  // Exact cubic bezier point at t = 0.5
  return {
    x: 0.125 * start.x + 0.375 * cx1 + 0.375 * cx2 + 0.125 * end.x,
    y: 0.125 * start.y + 0.375 * cy1 + 0.375 * cy2 + 0.125 * end.y,
  };
}

function wireDeletePt(wire: JumperWire): { x: number; y: number } | null {
  const start = wireStartPt(wire);
  const end = wireEndPt(wire);
  if (!start || !end) return null;
  if (wire.curvature === 'straight' && draggingWireId.value !== wire.id) {
    return {
      x: start.x + (end.x - start.x) * 0.8,
      y: start.y + (end.y - start.y) * 0.8,
    };
  }
  const apex = getWireApex(wire);
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const mx = (start.x + end.x) / 2;
  const my = (start.y + end.y) / 2;

  let cx1: number, cy1: number, cx2: number, cy2: number;
  if (apex) {
    const baseCx = (4 * apex.x - mx) / 3;
    const baseCy = (4 * apex.y - my) / 3;
    cx1 = baseCx - dx * 0.25;
    cy1 = baseCy - dy * 0.25;
    cx2 = baseCx + dx * 0.25;
    cy2 = baseCy + dy * 0.25;
  } else {
    const dist = Math.hypot(dx, dy);
    let nx = -dy / dist;
    let ny = dx / dist;
    if (Math.abs(dx) >= Math.abs(dy) * 0.5) {
      if (ny > 0) { nx = -nx; ny = -ny; }
    } else {
      if (nx > 0 && dx <= 0) { nx = -nx; ny = -ny; }
    }
    const sag = Math.max(30, Math.min(120, dist * 0.35));
    cx1 = start.x + dx * 0.25 + nx * sag;
    cy1 = start.y + dy * 0.25 + ny * sag;
    cx2 = start.x + dx * 0.75 + nx * sag;
    cy2 = start.y + dy * 0.75 + ny * sag;
  }

  const t = 0.8;
  const mt = 1 - t;
  return {
    x: mt * mt * mt * start.x + 3 * mt * mt * t * cx1 + 3 * mt * t * t * cx2 + t * t * t * end.x,
    y: mt * mt * mt * start.y + 3 * mt * mt * t * cy1 + 3 * mt * t * t * cy2 + t * t * t * end.y,
  };
}

function onWireClick(wire: JumperWire, evt?: MouseEvent) {
  evt?.stopPropagation();
  if (props.interactionMode === 'move-board') return;
  emit('wire-click', wire.id);
}

function startCurveDrag(wire: JumperWire, evt: MouseEvent) {
  if (props.interactionMode === 'move-board') return;

  draggingWireId.value = wire.id;
  emit('wire-click', wire.id);

  const pt = getCanvasPoint(evt);
  draggingApex.value = pt;

  function onMove(e: MouseEvent) {
    draggingApex.value = getCanvasPoint(e);
  }

  function onUp() {
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mouseup', onUp);

    if (draggingWireId.value && draggingApex.value) {
      const w = props.wires.find(item => item.id === draggingWireId.value);
      if (w) {
        const start = wireStartPt(w);
        const end = wireEndPt(w);
        if (start && end) {
          const mx = (start.x + end.x) / 2;
          const my = (start.y + end.y) / 2;
          const offset = {
            x: Math.round(draggingApex.value.x - mx),
            y: Math.round(draggingApex.value.y - my),
          };
          localCurveOffsets.value.set(w.id, offset);
          emit('update-wire', {
            wireId: w.id,
            patch: {
              curvature: 'curved',
              curveOffset: offset,
              controlPoint: draggingApex.value,
            },
          });
        }
      }
    }
    draggingWireId.value = null;
    draggingApex.value = null;
  }

  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
}

function onWireMouseDown(wire: JumperWire, evt: MouseEvent) {
  if (evt.button !== 0) return;
  if (props.interactionMode === 'move-board') return;
  evt.stopPropagation();

  const startX = evt.clientX;
  const startY = evt.clientY;
  let hasDragged = false;

  function onMove(e: MouseEvent) {
    const dist = Math.hypot(e.clientX - startX, e.clientY - startY);
    if (!hasDragged && dist > 3) {
      hasDragged = true;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      startCurveDrag(wire, e);
    }
  }

  function onUp() {
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('mouseup', onUp);
  }

  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
}

function onCurveHandleMouseDown(wire: JumperWire, evt: MouseEvent) {
  if (evt.button !== 0) return;
  evt.stopPropagation();
  startCurveDrag(wire, evt);
}

const pendingPathD = computed((): string | null => {
  if (!props.pendingWire?.startHole || !props.canvasRect) return null;
  const start = endpointToCanvas(props.pendingWire.startHole);
  if (!start) return null;

  const ex = mouseX.value - props.canvasRect.left;
  const ey = mouseY.value - props.canvasRect.top;

  return computeBezierPath(start, { x: ex, y: ey });
});
</script>

<style scoped>
.sdo-wires {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 20;
  overflow: visible;
}

.sdo-wire__hit-path {
  pointer-events: stroke !important;
  cursor: grab;
}
.sdo-wire__hit-path:active {
  cursor: grabbing;
}

.sdo-wire__path {
  pointer-events: stroke;
  cursor: grab;
  transition: stroke-width 0.15s ease;
}
.sdo-wire__path:active {
  cursor: grabbing;
}
.sdo-wire__path:hover {
  stroke-width: 8;
  filter: drop-shadow(0 0 5px rgba(255, 122, 0, 0.45));
}

.sdo-wire-curve-handle {
  pointer-events: auto;
  cursor: grab;
}
.sdo-wire-curve-handle.is-dragging,
.sdo-wire-curve-handle:active {
  cursor: grabbing;
}
.sdo-wire-curve-hit {
  cursor: grab;
  pointer-events: all !important;
}
.sdo-curve-handle-outer {
  transition: r 0.15s ease, stroke-width 0.15s ease, filter 0.15s ease;
  filter: drop-shadow(0 2px 5px rgba(0, 0, 0, 0.35));
}
.sdo-wire-curve-handle:hover .sdo-curve-handle-outer {
  r: 14;
  stroke: #ff7a00;
  stroke-width: 3;
  filter: drop-shadow(0 0 8px rgba(255, 122, 0, 0.8));
}

.sdo-battery-lead-path {
  pointer-events: stroke;
  cursor: pointer;
}

.sdo-wire-delete-handle {
  pointer-events: auto;
  cursor: pointer;
}
.sdo-wire-endpoint-handle {
  pointer-events: auto;
  cursor: grab;
}
.sdo-wire-handle-ring {
  transition: r 0.15s ease, stroke-width 0.15s ease, fill 0.15s ease;
}
.sdo-wire-endpoint-handle:hover .sdo-wire-handle-ring {
  r: 18;
  stroke-width: 2.5;
  fill: rgba(255, 255, 255, 0.7);
  stroke: #ff9800;
}
.sdo-wire-del-hit {
  cursor: pointer;
  pointer-events: all !important;
}
.sdo-wire-del-circle {
  transition: fill 0.15s ease, filter 0.15s ease;
  filter: drop-shadow(0 2px 5px rgba(0, 0, 0, 0.45));
}
.sdo-wire-delete-handle:hover .sdo-wire-del-circle {
  fill: #b71c1c;
  filter: drop-shadow(0 3px 8px rgba(0, 0, 0, 0.65));
}
.sdo-wire-del-text {
  user-select: none;
}

/* RISSE AI Visual Highlights for Wires */
.sdo-ai-wire-highlight {
  overflow: visible;
}

.sdo-ai-wire-halo {
  animation: sdo-ai-wire-halo-pulse 1.8s ease-in-out infinite;
}

@keyframes sdo-ai-wire-halo-pulse {
  0%, 100% {
    opacity: 0.85;
    stroke-width: 18px;
  }
  50% {
    opacity: 0.4;
    stroke-width: 24px;
  }
}

.sdo-ai-wire-endpoint-pulse {
  animation: sdo-ai-endpoint-ring-pulse 1.6s ease-in-out infinite;
}

@keyframes sdo-ai-endpoint-ring-pulse {
  0%, 100% {
    r: 12px;
    opacity: 0.95;
    stroke-width: 3.5px;
  }
  50% {
    r: 16px;
    opacity: 0.5;
    stroke-width: 5px;
  }
}

.sdo-wires.is-move-board-mode * {
  pointer-events: none !important;
}
</style>
