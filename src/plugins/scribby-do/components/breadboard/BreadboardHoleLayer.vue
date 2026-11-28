<template>
  <!--
    Interactive hole overlay — an SVG positioned exactly over the breadboard PNG.
    Coordinates are in breadboard-image space (3401×2760) and scaled via viewBox.
  -->
  <svg
    class="sdo-holes"
    :viewBox="`0 0 ${IMG_W} ${IMG_H}`"
    :style="holeSvgStyle"
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      <!-- Radiant glow filter for the connection bus -->
      <filter id="sdo-bus-glow" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="6" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      <!-- Glow for positive red rail -->
      <filter id="sdo-red-glow" x="-25%" y="-25%" width="150%" height="150%">
        <feDropShadow dx="0" dy="0" stdDeviation="8" flood-color="#ef4444" flood-opacity="0.85" />
      </filter>
      <!-- Glow for yellow bus and middle holes -->
      <filter id="sdo-yellow-glow" x="-25%" y="-25%" width="150%" height="150%">
        <feDropShadow dx="0" dy="0" stdDeviation="8" flood-color="#facc15" flood-opacity="0.9" />
      </filter>
      <!-- Subtle shadow for negative rail -->
      <filter id="sdo-dark-glow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="2" stdDeviation="5" flood-color="#000000" flood-opacity="0.7" />
      </filter>
    </defs>

    <!--
      1. Connection Bus Lines:
      - Middle terminal strips: luminous yellow bus connecting the vertical 5-hole group.
      - Powered rails: continuous horizontal bus connecting col 1 to 20 (red for +, black for –).
      - Multi-layered strokes (outer radiant glow + solid core) ensure it pops vividly.
    -->
    <g class="sdo-connection-lines" pointer-events="none">
      <g
        v-for="geom in activeConnectionLines"
        :key="'conn-line-' + geom.nodeGroup"
        class="sdo-bus-line-group"
      >
        <!-- Outer glowing bus aura -->
        <line
          :x1="geom.x1"
          :y1="geom.y1"
          :x2="geom.x2"
          :y2="geom.y2"
          :stroke="geom.glowColor"
          stroke-width="26"
          stroke-linecap="round"
          opacity="0.65"
          filter="url(#sdo-bus-glow)"
        />
        <!-- Main solid bus track -->
        <line
          :x1="geom.x1"
          :y1="geom.y1"
          :x2="geom.x2"
          :y2="geom.y2"
          :stroke="geom.mainColor"
          stroke-width="14"
          stroke-linecap="round"
          opacity="0.95"
        />
        <!-- Center bright specular filament -->
        <line
          :x1="geom.x1"
          :y1="geom.y1"
          :x2="geom.x2"
          :y2="geom.y2"
          :stroke="geom.coreColor"
          stroke-width="4"
          stroke-linecap="round"
          opacity="0.9"
        />
      </g>
    </g>

    <!--
      2. Powered Hole Indicators (Pop Out):
      - Replaces the hand-drawn hole with a bold, rich, colored terminal socket (r=36):
        * Positive Rail (+) -> Bold luminous RED with crisp white rim and specular highlight.
        * Negative Rail (–) -> Bold solid BLACK with crisp white rim.
        * Middle Holes      -> Warm glowing YELLOW with golden highlight.
    -->
    <g class="sdo-hole-dots" pointer-events="none">
      <template v-for="hole in allHoles" :key="'dot-' + hole.id">
        <!-- Powered Positive Rail Hole -> Bold Solid Red (Entire Hole) -->
        <g v-if="isRail(hole) && getHolePolarity(hole.id) === 'positive'" class="sdo-hole-group">
          <circle
            :cx="hole.x"
            :cy="hole.y"
            r="36"
            fill="#e53935"
            stroke="#ffffff"
            stroke-width="4.5"
            filter="url(#sdo-red-glow)"
            class="sdo-hole-dot sdo-hole-dot--rail-pos"
          />
          <circle
            :cx="hole.x"
            :cy="hole.y"
            r="15"
            fill="#ff8a80"
            stroke="rgba(255,255,255,0.7)"
            stroke-width="1.5"
          />
          <circle
            :cx="hole.x - 4"
            :cy="hole.y - 4"
            r="4"
            fill="#ffffff"
            opacity="0.85"
          />
        </g>

        <!-- Powered Negative Rail Hole -> Bold Solid Black (Entire Hole) -->
        <g v-else-if="isRail(hole) && getHolePolarity(hole.id) === 'negative'" class="sdo-hole-group">
          <circle
            :cx="hole.x"
            :cy="hole.y"
            r="36"
            fill="#18181b"
            stroke="#ffffff"
            stroke-width="4.5"
            filter="url(#sdo-dark-glow)"
            class="sdo-hole-dot sdo-hole-dot--rail-neg"
          />
          <circle
            :cx="hole.x"
            :cy="hole.y"
            r="15"
            fill="#3f3f46"
            stroke="rgba(255,255,255,0.5)"
            stroke-width="1.5"
          />
          <circle
            :cx="hole.x - 4"
            :cy="hole.y - 4"
            r="4"
            fill="#a1a1aa"
            opacity="0.85"
          />
        </g>

        <!-- Powered Middle Hole -> Bold Luminous Yellow (Entire Hole) -->
        <g v-else-if="!isRail(hole) && isHolePowered(hole.id)" class="sdo-hole-group">
          <circle
            :cx="hole.x"
            :cy="hole.y"
            r="36"
            fill="#facc15"
            stroke="#ffffff"
            stroke-width="4.5"
            filter="url(#sdo-yellow-glow)"
            class="sdo-hole-dot sdo-hole-dot--middle"
          />
          <circle
            :cx="hole.x"
            :cy="hole.y"
            r="15"
            fill="#fef08a"
            stroke="rgba(202, 138, 4, 0.7)"
            stroke-width="1.5"
          />
          <circle
            :cx="hole.x - 4"
            :cy="hole.y - 4"
            r="4"
            fill="#ffffff"
            opacity="0.9"
          />
        </g>

        <!-- Connection Bus Middle Hole (Connected Strip, Unpowered) -> Yellow Circle with REDUCED OPACITY -->
        <g v-else-if="!isRail(hole) && isHoleInActiveBus(hole)" class="sdo-hole-group sdo-hole-group--bus-faint">
          <circle
            :cx="hole.x"
            :cy="hole.y"
            r="36"
            fill="#facc15"
            stroke="#ffffff"
            stroke-width="3.5"
            opacity="0.45"
            class="sdo-hole-dot sdo-hole-dot--bus"
          />
          <circle
            :cx="hole.x"
            :cy="hole.y"
            r="15"
            fill="#fef08a"
            stroke="rgba(202, 138, 4, 0.6)"
            stroke-width="1.5"
            opacity="0.45"
          />
          <circle
            :cx="hole.x - 4"
            :cy="hole.y - 4"
            r="4"
            fill="#ffffff"
            opacity="0.45"
          />
        </g>

        <!-- Directly wired hole without power (neutral plugged socket) -->
        <g v-else-if="directlyWiredHoles.has(hole.id)" class="sdo-hole-group">
          <circle
            :cx="hole.x"
            :cy="hole.y"
            r="34"
            fill="#475569"
            stroke="#ffffff"
            stroke-width="3.5"
            class="sdo-hole-dot sdo-hole-dot--neutral"
          />
          <circle
            :cx="hole.x"
            :cy="hole.y"
            r="14"
            fill="#94a3b8"
            opacity="0.85"
          />
        </g>
      </template>
    </g>

    <!-- 3. Holes Hit Areas, Hover Rings, Pending Start & Debug Labels (Active in normal interact mode only) -->
    <g v-if="interactionMode !== 'move-board'" class="sdo-interactive-holes">
      <g v-for="hole in allHoles" :key="hole.id">
        <!-- Invisible hit area for crisp clicking -->
        <circle
          :cx="hole.x"
          :cy="hole.y"
          :r="HIT_RADIUS"
          fill="rgba(0,0,0,0.001)"
          class="sdo-hole__hit"
          :class="{
            'is-hoverable': true,
            'is-pending-start': isPendingStart(hole.id),
          }"
          @mousedown.stop
          @click.stop="$emit('hole-click', hole.id)"
          @mouseenter="hoveredHole = hole.id"
          @mouseleave="hoveredHole = null"
        />

        <!-- Hover ring -->
        <circle
          v-if="hoveredHole === hole.id"
          :cx="hole.x"
          :cy="hole.y"
          :r="HIT_RADIUS + 4"
          fill="none"
          stroke="rgba(255, 122, 0, 0.9)"
          stroke-width="4"
          pointer-events="none"
        />

        <!-- Pending wire start indicator -->
        <circle
          v-if="isPendingStart(hole.id)"
          :cx="hole.x"
          :cy="hole.y"
          :r="HIT_RADIUS + 6"
          fill="rgba(255, 100, 20, 0.35)"
          stroke="rgba(255, 80, 0, 0.95)"
          stroke-width="5"
          pointer-events="none"
          class="sdo-pending-pulse"
        />

        <!-- Debug info (overlay coordinates and IDs) -->
        <text
          v-if="debugMode"
          :x="hole.x"
          :y="hole.y - HIT_RADIUS - 4"
          font-size="22"
          text-anchor="middle"
          fill="#0f0"
          font-family="monospace"
          pointer-events="none"
        >{{ hole.id }}</text>
        <text
          v-if="debugMode"
          :x="hole.x"
          :y="hole.y + HIT_RADIUS + 24"
          font-size="18"
          text-anchor="middle"
          fill="#ff0"
          font-family="monospace"
          pointer-events="none"
        >{{ hole.nodeGroup }}</text>
      </g>
    </g>

    <!-- 4. RISSE AI Visual Highlight Layer for Holes -->
    <g v-if="aiHighlightedHoles.length > 0" class="sdo-hole-ai-highlights" pointer-events="none">
      <g
        v-for="item in aiHighlightedHoles"
        :key="'ai-hole-hl-' + item.hole.id"
        class="sdo-ai-hole-target"
      >
        <!-- Animated outer pulsing halo ring -->
        <circle
          :cx="item.hole.x"
          :cy="item.hole.y"
          r="66"
          :stroke="item.config.strokeColor"
          :fill="item.config.fillColor"
          stroke-width="8"
          stroke-dasharray="12 8"
          class="sdo-ai-pulse-ring"
        />
        <!-- Inner focus ring -->
        <circle
          :cx="item.hole.x"
          :cy="item.hole.y"
          r="42"
          :stroke="item.config.strokeColor"
          fill="none"
          stroke-width="6"
        />
        <!-- Center bright core dot -->
        <circle
          :cx="item.hole.x"
          :cy="item.hole.y"
          r="16"
          :fill="item.config.coreColor"
        />
        <!-- Floating tag badge above hole -->
        <g :transform="`translate(${item.hole.x}, ${item.hole.y - 72})`" class="sdo-ai-hole-tag">
          <rect
            x="-65"
            y="-26"
            width="130"
            height="32"
            rx="16"
            :fill="item.config.strokeColor"
            filter="url(#sdo-bus-glow)"
          />
          <text
            x="0"
            y="-4"
            text-anchor="middle"
            fill="#ffffff"
            font-size="20"
            font-weight="bold"
            font-family="sans-serif"
          >
            {{ item.label }}
          </text>
        </g>
      </g>
    </g>
  </svg>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import {
  getAllHoles,
  getAllGroupGeometries,
  type GroupGeometry,
} from '../../engine/breadboard/breadboardTopology';
import type { JumperWire, HoleDescriptor } from '../../types/breadboard/circuit';
import {
  getHoleHighlight,
  ROLE_CONFIGS,
  type VisualReference,
  type HighlightRole,
} from '../../engine/breadboard/visualReferences';

// Breadboard image natural dimensions
const IMG_W = 3401;
const IMG_H = 2760;
const HIT_RADIUS = 38; // px in image space

const props = defineProps<{
  breadboard: { x: number; y: number; width: number; height: number } | null;
  canvasRect: DOMRect | null;
  wires: JumperWire[];
  powerMap: Map<string, 'positive' | 'negative'>;
  yellowLineGroups: Set<string>;
  pendingWire: { color: string; startHole: string | null } | null;
  debugMode: boolean;
  activeAiHighlights?: VisualReference[];
  interactionMode?: 'interact' | 'move-board';
}>();

defineEmits<{ 'hole-click': [string] }>();

const hoveredHole = ref<string | null>(null);
const allHoles = getAllHoles();
const allGroups = getAllGroupGeometries();

// SVG positioned to exactly cover the breadboard component
const holeSvgStyle = computed(() => {
  if (!props.breadboard) return { display: 'none' };
  return {
    position: 'absolute' as const,
    left: `${props.breadboard.x}px`,
    top: `${props.breadboard.y}px`,
    width: `${props.breadboard.width}px`,
    height: `${props.breadboard.height}px`,
    overflow: 'visible',
    zIndex: props.interactionMode === 'move-board' ? 2 : 10,
  };
});

interface ActiveBusLine extends GroupGeometry {
  glowColor: string;
  mainColor: string;
  coreColor: string;
}

// Active lines: only for power rails (middle connection strips use reduced-opacity yellow hole circles instead of a line)
const activeConnectionLines = computed((): ActiveBusLine[] => {
  const list: ActiveBusLine[] = [];
  if (!props.yellowLineGroups) return list;

  for (const groupId of props.yellowLineGroups) {
    const geom = allGroups.get(groupId);
    if (!geom) continue;

    if (geom.type === 'rail') {
      const isPos = groupId.includes('plus');
      list.push({
        ...geom,
        glowColor: isPos ? 'rgba(239, 68, 68, 0.75)' : 'rgba(0, 0, 0, 0.55)',
        mainColor: isPos ? '#ef4444' : '#18181b',
        coreColor: isPos ? '#fee2e2' : '#71717a',
      });
    }
  }
  return list;
});

// Determine which holes have a wire directly plugged into them
const directlyWiredHoles = computed(() => {
  const set = new Set<string>();
  for (const w of props.wires) {
    if (w.startHole) set.add(w.startHole);
    if (w.endHole) set.add(w.endHole);
  }
  return set;
});

function isRail(hole: HoleDescriptor): boolean {
  return hole.section === 'power-top' || hole.section === 'power-bottom';
}

function isHoleInActiveBus(hole: HoleDescriptor): boolean {
  if (isRail(hole)) return false;
  return Boolean(props.yellowLineGroups && props.yellowLineGroups.has(hole.nodeGroup));
}

function getHolePolarity(holeId: string): 'positive' | 'negative' | null {
  return props.powerMap?.get(holeId) || null;
}

function isHolePowered(holeId: string): boolean {
  return Boolean(props.powerMap?.has(holeId));
}

function isPendingStart(holeId: string): boolean {
  return props.pendingWire?.startHole === holeId;
}

interface HighlightedHoleItem {
  hole: HoleDescriptor;
  role: HighlightRole;
  config: (typeof ROLE_CONFIGS)['problem'];
  label: string;
}

const aiHighlightedHoles = computed<HighlightedHoleItem[]>(() => {
  if (!props.activeAiHighlights || props.activeAiHighlights.length === 0) return [];
  const list: HighlightedHoleItem[] = [];
  for (const hole of allHoles) {
    const hl = getHoleHighlight(hole.id, props.activeAiHighlights);
    if (hl) {
      list.push({
        hole,
        role: hl.role,
        config: ROLE_CONFIGS[hl.role] || ROLE_CONFIGS.problem,
        label: hl.label || `${hole.row.toUpperCase()}${hole.col}`,
      });
    }
  }
  return list;
});
</script>

<style scoped>
.sdo-holes {
  position: absolute;
  pointer-events: none;
}

/* RISSE AI Visual Highlights for Holes */
.sdo-hole-ai-highlights {
  overflow: visible;
}

.sdo-ai-pulse-ring {
  animation: sdo-ai-hole-ring-pulse 1.6s ease-in-out infinite;
}

@keyframes sdo-ai-hole-ring-pulse {
  0% {
    r: 58;
    opacity: 0.95;
    stroke-width: 6;
  }
  50% {
    r: 72;
    opacity: 0.45;
    stroke-width: 10;
  }
  100% {
    r: 58;
    opacity: 0.95;
    stroke-width: 6;
  }
}

.sdo-ai-hole-tag text {
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.6);
}

.sdo-bus-line-group {
  transition: opacity 0.25s ease;
}

.sdo-hole-group {
  transition: opacity 0.2s ease;
}

.sdo-hole-dot {
  transition: fill 0.2s ease, opacity 0.2s ease;
}

.sdo-interactive-holes {
  pointer-events: auto;
}

.sdo-hole__hit {
  cursor: crosshair;
  pointer-events: all !important;
  transition: fill 0.1s;
}
.sdo-hole__hit:hover {
  fill: rgba(255, 122, 0, 0.25) !important;
}
.sdo-hole__hit.is-pending-start {
  fill: rgba(255, 80, 0, 0.35) !important;
  cursor: not-allowed;
}

.sdo-pending-pulse {
  animation: sdo-pending-anim 1s ease-in-out infinite;
}

@keyframes sdo-pending-anim {
  0%, 100% {
    r: 44;
    opacity: 0.8;
  }
  50% {
    r: 48;
    opacity: 1;
  }
}
</style>
