<template>
  <div class="sdo-wire-toolbar" @click.stop>
    <!-- Wire Identification & Swatch -->
    <div class="sdo-wire-toolbar__section sdo-wire-toolbar__badge">
      <span class="sdo-wire-toolbar__swatch" :style="{ backgroundColor: resolveColor(wire.color) }" />
      <span class="sdo-wire-toolbar__title">{{ wireTitle }}</span>
    </div>

    <div class="sdo-wire-toolbar__divider" />

    <!-- Color Presets + Custom Color Picker -->
    <div class="sdo-wire-toolbar__section sdo-wire-toolbar__colors" title="Change wire color">
      <button
        v-for="c in colorPresets"
        :key="c.value"
        type="button"
        class="sdo-color-btn"
        :class="{ 'is-active': isCurrentColor(c.value) }"
        :style="{ backgroundColor: c.value }"
        :title="c.label"
        @click="setColor(c.value)"
      />
      <!-- Custom color input -->
      <label class="sdo-color-picker-label" title="Custom color">
        <input
          type="color"
          :value="resolveColor(wire.color)"
          class="sdo-color-picker-input"
          @input="onCustomColor($event)"
        />
        <span class="sdo-color-picker-icon">🎨</span>
      </label>
    </div>

    <div class="sdo-wire-toolbar__divider" />

    <!-- Style: Solid vs Dotted -->
    <div class="sdo-wire-toolbar__section" title="Wire stroke style">
      <div class="sdo-toggle-group">
        <button
          type="button"
          class="sdo-toggle-btn"
          :class="{ 'is-active': (wire.style || 'solid') === 'solid' }"
          @click="setStyle('solid')"
          title="Solid wire line"
        >
          <span class="sdo-icon-line">──</span>
          <span>Solid</span>
        </button>
        <button
          type="button"
          class="sdo-toggle-btn"
          :class="{ 'is-active': wire.style === 'dotted' }"
          @click="setStyle('dotted')"
          title="Dotted wire line"
        >
          <span class="sdo-icon-line">┈┈</span>
          <span>Dotted</span>
        </button>
      </div>
    </div>

    <div class="sdo-wire-toolbar__divider" />

    <!-- Curvature: Curved vs Straight -->
    <div class="sdo-wire-toolbar__section" title="Wire shape">
      <div class="sdo-toggle-group">
        <button
          type="button"
          class="sdo-toggle-btn"
          :class="{ 'is-active': (wire.curvature || 'curved') === 'curved' }"
          @click="setCurvature('curved')"
          title="Curved jumper wire"
        >
          <span>⌒ Curved</span>
        </button>
        <button
          type="button"
          class="sdo-toggle-btn"
          :class="{ 'is-active': wire.curvature === 'straight' }"
          @click="setCurvature('straight')"
          title="Straight jumper wire"
        >
          <span>─ Straight</span>
        </button>
        <button
          v-if="wire.curveOffset"
          type="button"
          class="sdo-toggle-btn sdo-toggle-btn--reset"
          @click="resetCurve"
          title="Reset custom curve to default arc"
        >
          <span>↺ Reset</span>
        </button>
      </div>
    </div>

    <div class="sdo-wire-toolbar__divider" />

    <!-- Thickness -->
    <div class="sdo-wire-toolbar__section sdo-wire-toolbar__thickness" title="Wire thickness">
      <span class="sdo-section-label">Width:</span>
      <div class="sdo-toggle-group">
        <button
          v-for="t in [3, 5, 8]"
          :key="t"
          type="button"
          class="sdo-toggle-btn sdo-toggle-btn--sm"
          :class="{ 'is-active': (wire.thickness || 5) === t }"
          @click="setThickness(t)"
        >
          {{ t === 3 ? 'Thin' : t === 5 ? 'Med' : 'Thick' }}
        </button>
      </div>
    </div>

    <div class="sdo-wire-toolbar__divider" />

    <!-- Move Endpoints -->
    <div class="sdo-wire-toolbar__section" title="Re-anchor wire endpoints">
      <button
        type="button"
        class="sdo-tool-btn"
        :class="{ 'is-moving': movingEndpoint }"
        @click="toggleMoveMode"
        :title="movingEndpoint ? 'Click any breadboard hole to move endpoint' : 'Click to move an endpoint to another hole'"
      >
        <span>📍 {{ movingEndpoint ? `Moving ${movingEndpoint}...` : 'Move' }}</span>
      </button>
    </div>

    <div class="sdo-wire-toolbar__divider" />

    <!-- Delete Wire -->
    <div class="sdo-wire-toolbar__section">
      <button
        type="button"
        class="sdo-tool-btn sdo-tool-btn--danger"
        @click="$emit('delete')"
        title="Delete this wire (Delete or Backspace)"
      >
        <span>🗑️ Delete</span>
      </button>
    </div>

    <!-- Done / Close Menu -->
    <div class="sdo-wire-toolbar__section">
      <button
        type="button"
        class="sdo-tool-btn sdo-tool-btn--done"
        @click="$emit('close')"
        title="Deselect wire"
      >
        <span>✓ Done</span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { JumperWire } from '../../types/breadboard/circuit';

const props = defineProps<{
  wire: JumperWire;
  movingEndpoint: 'start' | 'end' | null;
}>();

const wireTitle = computed(() => {
  if (props.wire.startHole?.startsWith('battery:positive') || props.wire.endHole?.startsWith('battery:positive')) {
    return 'Battery (+) Wire';
  }
  if (props.wire.startHole?.startsWith('battery:negative') || props.wire.endHole?.startsWith('battery:negative')) {
    return 'Battery (–) Wire';
  }
  return 'Wire';
});

const emit = defineEmits<{
  'update': [Partial<JumperWire>];
  'set-move': ['start' | 'end' | null];
  'delete': [];
  'close': [];
}>();

const colorPresets = [
  { label: 'Red', value: '#e53935' },
  { label: 'Black', value: '#212121' },
  { label: 'Blue', value: '#1e88e5' },
  { label: 'Green', value: '#43a047' },
  { label: 'Yellow', value: '#fbc02d' },
  { label: 'Orange', value: '#fb8c00' },
  { label: 'White', value: '#ffffff' },
];

function resolveColor(c: string): string {
  if (c === 'red') return '#e53935';
  if (c === 'black') return '#212121';
  return c || '#e53935';
}

function isCurrentColor(hex: string): boolean {
  const current = resolveColor(props.wire.color).toLowerCase();
  return current === hex.toLowerCase();
}

function setColor(color: string) {
  emit('update', { color });
}

function onCustomColor(evt: Event) {
  const val = (evt.target as HTMLInputElement).value;
  if (val) emit('update', { color: val });
}

function setStyle(style: 'solid' | 'dotted') {
  emit('update', { style });
}

function setCurvature(curvature: 'curved' | 'straight') {
  emit('update', { curvature });
}

function resetCurve() {
  emit('update', { curveOffset: undefined, controlPoint: undefined });
}

function setThickness(thickness: number) {
  emit('update', { thickness });
}

function toggleMoveMode() {
  if (props.movingEndpoint) {
    emit('set-move', null);
  } else {
    // Default to moving the end endpoint first
    emit('set-move', 'end');
  }
}
</script>

<style scoped>
.sdo-wire-toolbar {
  position: absolute;
  top: 10px;
  left: 50%;
  transform: translateX(-50%);
  width: max-content;
  max-width: calc(100% - 24px);
  box-sizing: border-box;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 6px 8px;
  background: #ffffff;
  border: 2px solid #2d2d2d;
  border-radius: 20px;
  padding: 6px 12px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.16);
  z-index: 100;
  user-select: none;
  font-family: 'Comic Sans MS', 'Chalkboard SE', 'Quicksand', 'Nunito', system-ui, sans-serif;
  animation: sdo-toolbar-pop 0.18s cubic-bezier(0.16, 1, 0.3, 1);
}

@keyframes sdo-toolbar-pop {
  from {
    opacity: 0;
    transform: translate(-50%, -10px) scale(0.96);
  }
  to {
    opacity: 1;
    transform: translate(-50%, 0) scale(1);
  }
}

.sdo-wire-toolbar__section {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.sdo-wire-toolbar__badge {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: bold;
  font-size: 13px;
  color: #2d2d2d;
  white-space: nowrap;
}

.sdo-wire-toolbar__swatch {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 1.5px solid #2d2d2d;
  box-shadow: 0 1px 3px rgba(0,0,0,0.2);
}

.sdo-wire-toolbar__divider {
  width: 1px;
  height: 22px;
  background-color: #e5e5e0;
}

.sdo-wire-toolbar__colors {
  display: flex;
  align-items: center;
  gap: 5px;
}

.sdo-color-btn {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 2px solid transparent;
  cursor: pointer;
  padding: 0;
  transition: transform 0.12s ease, border-color 0.12s ease;
  box-shadow: 0 1px 3px rgba(0,0,0,0.25);
}
.sdo-color-btn:hover {
  transform: scale(1.22);
}
.sdo-color-btn.is-active {
  border-color: #2d2d2d;
  transform: scale(1.25);
  box-shadow: 0 0 0 2px #ffffff, 0 2px 6px rgba(0,0,0,0.3);
}

.sdo-color-picker-label {
  position: relative;
  width: 22px;
  height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  border-radius: 50%;
  background: #f5f5f5;
  border: 1px solid #d5d5d0;
  transition: transform 0.12s ease;
}
.sdo-color-picker-label:hover {
  transform: scale(1.15);
}
.sdo-color-picker-input {
  position: absolute;
  opacity: 0;
  width: 100%;
  height: 100%;
  cursor: pointer;
}
.sdo-color-picker-icon {
  font-size: 12px;
  pointer-events: none;
}

.sdo-toggle-group {
  display: flex;
  background: #f2f2ee;
  border-radius: 14px;
  padding: 2px;
  gap: 2px;
}

.sdo-toggle-btn {
  border: none;
  background: transparent;
  padding: 4px 8px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 600;
  color: #555550;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
  transition: all 0.12s ease;
}
.sdo-toggle-btn--sm {
  padding: 4px 7px;
  font-size: 11px;
}
.sdo-toggle-btn:hover {
  color: #111;
}
.sdo-toggle-btn.is-active {
  background: #ffffff;
  color: #111;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.14);
}
.sdo-toggle-btn--reset {
  background: #fee2e2;
  color: #b91c1c;
}
.sdo-toggle-btn--reset:hover {
  background: #fecaca;
  color: #991b1b;
}

.sdo-icon-line {
  font-family: monospace;
  font-size: 12px;
  letter-spacing: -1px;
}

.sdo-section-label {
  font-size: 12px;
  font-weight: 600;
  color: #666;
}

.sdo-tool-btn {
  border: none;
  background: #f2f2ee;
  padding: 5px 10px;
  border-radius: 14px;
  font-size: 12px;
  font-weight: 600;
  color: #333;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
  transition: all 0.12s ease;
}
.sdo-tool-btn:hover {
  background: #e5e5df;
  transform: translateY(-1px);
}
.sdo-tool-btn.is-moving {
  background: #fff3e0;
  color: #e65100;
  border: 1.5px solid #ff9800;
  animation: sdo-btn-pulse 1.2s ease-in-out infinite;
}
@keyframes sdo-btn-pulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.05); }
}

.sdo-tool-btn--danger {
  color: #d32f2f;
  background: #ffebee;
}
.sdo-tool-btn--danger:hover {
  background: #ffcdd2;
  color: #b71c1c;
}

.sdo-tool-btn--done {
  background: #2e7d32;
  color: #ffffff;
}
.sdo-tool-btn--done:hover {
  background: #1b5e20;
}

@media (max-width: 1540px) {
  .sdo-wire-toolbar__divider {
    display: none;
  }
}

@container sdo-lab (max-width: 1180px) {
  .sdo-wire-toolbar__divider {
    display: none;
  }
}
</style>
