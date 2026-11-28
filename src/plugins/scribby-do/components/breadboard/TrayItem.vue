<template>
  <div
    class="sdo-card"
    :class="{ 'is-selected': selected }"
    :draggable="item.draggable"
    @click="$emit('select')"
    @dragstart="onDragStart"
    @mouseenter="hovered = true"
    @mouseleave="hovered = false"
  >
    <div class="sdo-card__preview">
      <img
        class="sdo-card__img"
        :src="currentImg"
        :alt="item.label"
        draggable="false"
      />
    </div>
    <div class="sdo-card__label">{{ item.label }}</div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';

interface TrayItemDef {
  tool: string | null;
  label: string;
  img: string;
  imgHover: string;
  imgActive: string;
  draggable: boolean;
  componentType?: string;
}

const props = defineProps<{
  item: TrayItemDef;
  selected: boolean;
}>();

const emit = defineEmits<{
  select: [];
  'drag-start': [DragEvent];
}>();

const hovered = ref(false);

const currentImg = computed(() => {
  if (props.selected) return props.item.imgActive;
  if (hovered.value) return props.item.imgHover;
  return props.item.img;
});

function onDragStart(evt: DragEvent) {
  emit('drag-start', evt);
}
</script>

<style scoped>
.sdo-card {
  aspect-ratio: 1 / 0.88;
  background: rgba(255, 255, 255, 0.7);
  border: 1.5px solid #c2c2c2;
  border-radius: 6px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  padding: 8px 6px 6px;
  cursor: pointer;
  transition: all 0.15s ease;
  user-select: none;
  box-sizing: border-box;
}

.sdo-card:hover {
  background: rgba(255, 255, 255, 0.95);
  border-color: #999;
}

.sdo-card.is-selected {
  border: 2.5px solid #ff7a00;
  background: #ffffff;
  box-shadow: 0 2px 8px rgba(255, 122, 0, 0.15);
}

.sdo-card__preview {
  flex: 1;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 0;
}

.sdo-card__img {
  max-width: 82%;
  max-height: 80%;
  object-fit: contain;
  pointer-events: none;
}

.sdo-card__label {
  font-size: 12px;
  font-weight: 600;
  color: #555555;
  text-align: center;
  margin-top: 2px;
  letter-spacing: 0.02em;
}

.sdo-card.is-selected .sdo-card__label {
  color: #1f1f1f;
  font-weight: 700;
}
</style>
