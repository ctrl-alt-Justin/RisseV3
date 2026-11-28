<template>
  <!-- Placed components layer — absolutely positioned within the canvas -->
  <div class="sdo-comp-layer">
    <PlacedComponentItem
      v-for="comp in components"
      :key="comp.id"
      :component="comp"
      :breadboard="breadboard"
      :wires="wires"
      :can-paste="canPaste"
      :pending-wire="pendingWire"
      :power-map="powerMap"
      :led-lit="ledLit && comp.type === 'led'"
      :is-selected="selectedComponentId === comp.id"
      :debug-mode="debugMode"
      :active-ai-highlights="activeAiHighlights"
      :interaction-mode="interactionMode"
      @update="$emit('update-component', $event)"
      @remove="$emit('remove-component', $event)"
      @select="$emit('select-component', $event)"
      @copy="$emit('copy-component', $event)"
      @paste="$emit('paste-component')"
      @clear-terminals="$emit('clear-terminals', $event)"
      @terminal-click="$emit('terminal-click', $event)"
      @toggle-press="$emit('toggle-press', $event)"
    />
  </div>
</template>

<script setup lang="ts">
import PlacedComponentItem from './PlacedComponentItem.vue';
import type { PlacedComponent, JumperWire } from '../../types/breadboard/circuit';
import type { VisualReference } from '../../engine/breadboard/visualReferences';

defineProps<{
  components: PlacedComponent[];
  breadboard?: PlacedComponent | null;
  wires?: JumperWire[];
  canPaste?: boolean;
  pendingWire?: { color: string; startHole: string | null } | null;
  powerMap: Map<string, 'positive' | 'negative'>;
  ledLit: boolean;
  selectedComponentId: string | null;
  debugMode: boolean;
  activeAiHighlights?: VisualReference[];
  interactionMode?: 'interact' | 'move-board';
}>();

defineEmits<{
  'update-component': [PlacedComponent];
  'remove-component': [string];
  'select-component': [string];
  'copy-component': [string];
  'paste-component': [];
  'clear-terminals': [string];
  'terminal-click': [{ componentId: string; terminal: string; holeId: string | null }];
  'toggle-press': [string];
}>();
</script>

<style scoped>
.sdo-comp-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
</style>
