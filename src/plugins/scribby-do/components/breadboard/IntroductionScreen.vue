<template>
  <div class="sdo-intro">
    <div class="sdo-intro__content">
      <div class="sdo-intro__subtitle">Learning Simulator</div>
      <h1 class="sdo-intro__title"><img :src="ASSETS.logo" alt="Scribby Do" /></h1>

      <button class="sdo-intro__button" @click="$emit('start')">
        LET'S GET WIRED
      </button>

      <div class="sdo-intro__text-block">
        <p class="sdo-intro__paragraph">
          A working circuit isn't just about connecting wires. It's about knowing where everything goes, how each connection works, and how to find mistakes when things don't light up.
        </p>
        <p class="sdo-intro__paragraph">
          In this guide, you'll learn how to organize your breadboard, place components, and trace connections like a circuit detective.
        </p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ASSETS } from '../../engine/breadboard/assets';
defineEmits<{ start: [] }>();
</script>

<style scoped>
.sdo-intro {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10;
  padding: 40px;
}

.sdo-intro__content {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  max-width: 660px;
  gap: 16px;
}

.sdo-intro__subtitle {
  font-size: 18.4px;
  font-weight: 600;
  color: #333;
  letter-spacing: 0.04em;
}

.sdo-intro__title {
  font-size: clamp(38.4px, 5vw, 60.8px);
  font-weight: 800;
  color: #1f1f1f;
  margin: 0;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  line-height: 1.1;
}

.sdo-intro__title img {
  display: block;
  width: min(420px, 72vw);
  height: auto;
}

.sdo-intro__button {
  background: #252525;
  color: #ffffff;
  border: none;
  border-radius: 9999px;
  padding: 13px 44px;
  font-size: 15.2px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  cursor: pointer;
  margin-top: 8px;
  margin-bottom: 24px;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.2);
  transition: transform 0.15s ease, background-color 0.15s ease;
  font-family: inherit;
}
.sdo-intro__button:hover {
  background: #111111;
  transform: translateY(-1px) scale(1.02);
}
.sdo-intro__button:active {
  transform: translateY(1px) scale(0.99);
}

.sdo-intro__text-block {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 620px;
}

.sdo-intro__paragraph {
  font-size: clamp(14.08px, 1.3vw, 16.8px);
  color: #2e2e2e;
  line-height: 1.65;
  margin: 0;
}
</style>
