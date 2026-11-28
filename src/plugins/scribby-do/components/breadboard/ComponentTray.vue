<template>
  <div class="sdo-tray">
    <h3 class="sdo-tray__heading">Components</h3>
    <div class="sdo-tray__grid">
      <TrayItem
        v-for="item in trayItems"
        :key="item.tool"
        :item="item"
        :selected="selectedTool === item.tool"
        @select="$emit('select', item.tool)"
        @drag-start="onDragStart(item.tool, $event)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import TrayItem from './TrayItem.vue';
import { ASSETS } from '../../engine/breadboard/assets';
import type { ComponentType } from '../../types/breadboard/circuit';

type Tool = ComponentType | 'wire' | 'wire-red' | 'wire-black' | null;

defineProps<{ selectedTool: Tool }>();
defineEmits<{ select: [Tool] }>();

export interface TrayItemDef {
  tool: Tool;
  label: string;
  img: string;
  imgHover: string;
  imgActive: string;
  draggable: boolean;
  componentType?: ComponentType;
}

const trayItems: TrayItemDef[] = [
  {
    tool: 'breadboard',
    label: 'breadboard',
    img: ASSETS.breadboard.tray,
    imgHover: ASSETS.breadboard.trayHover,
    imgActive: ASSETS.breadboard.trayHover,
    draggable: true,
    componentType: 'breadboard',
  },
  {
    tool: 'battery',
    label: 'battery',
    img: ASSETS.battery.tray,
    imgHover: ASSETS.battery.trayHover,
    imgActive: ASSETS.battery.trayHover,
    draggable: true,
    componentType: 'battery',
  },
  {
    tool: 'wire',
    label: 'wire',
    img: ASSETS.wire.redTray,
    imgHover: ASSETS.wire.redHover,
    imgActive: ASSETS.wire.redHover,
    draggable: false,
  },
  {
    tool: 'resistor',
    label: 'resistor',
    img: ASSETS.resistor.tray,
    imgHover: ASSETS.resistor.trayHover,
    imgActive: ASSETS.resistor.trayHover,
    draggable: true,
    componentType: 'resistor',
  },
  {
    tool: 'led',
    label: 'LED',
    img: ASSETS.led.tray,
    imgHover: ASSETS.led.trayHover,
    imgActive: ASSETS.led.trayHover,
    draggable: true,
    componentType: 'led',
  },
  {
    tool: 'push-button',
    label: 'push button',
    img: ASSETS.pushButton.tray,
    imgHover: ASSETS.pushButton.trayHover,
    imgActive: ASSETS.pushButton.trayHover,
    draggable: true,
    componentType: 'push-button',
  },
];

function onDragStart(tool: Tool, evt: DragEvent) {
  const item = trayItems.find(i => i.tool === tool);
  if (item?.componentType) {
    evt.dataTransfer?.setData('component-type', item.componentType);
  }
}
</script>

<style scoped>
.sdo-tray {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.sdo-tray__heading {
  font-size: 20px;
  font-weight: 700;
  color: #1f1f1f;
  margin: 0;
  letter-spacing: 0.02em;
}

.sdo-tray__grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}
</style>
