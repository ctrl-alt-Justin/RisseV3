<template>
  <div class="sdo-guide">
    <h3 class="sdo-guide__heading">Guide</h3>
    <details v-if="mentorGuide" class="sdo-guide__mentor" open>
      <summary>Mentor instructions</summary>
      <p>{{ mentorGuide }}</p>
    </details>
    <p class="sdo-guide__text" :class="{ 'is-warning': isShortCircuit || isBurnedOut }">
      {{ activeMessage }}
    </p>

    <!-- Circuit Status Indicator Pill -->
    <div class="sdo-guide__status-pill" :class="statusPillClass">
      <span class="sdo-status-dot" />
      <span class="sdo-status-label">{{ statusLabel }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{
  mentorGuide: string;
  diagnosticMessage: string;
  isPowered: boolean;
  ledLit: boolean;
  isShortCircuit?: boolean;
  isBurnedOut?: boolean;
  hasBreadboard: boolean;
  hasBattery: boolean;
}>();

const activeMessage = computed(() => {
  if (!props.hasBreadboard) {
    return "First things first! Drag the breadboard into your workspace. This is where we'll build our circuit.";
  }
  if (props.diagnosticMessage) {
    return props.diagnosticMessage;
  }
  if (!props.hasBattery) {
    return "Let's give your breadboard some power. Drag the battery into the workspace to get started with our Initial Configuration.";
  }
  if (props.isShortCircuit) {
    return "⚠️ Short circuit detected! Disconnect to prevent battery overload.";
  }
  if (props.ledLit) {
    return "🌟 Outstanding! The LED is glowing — current is flowing safely through the resistor and LED!";
  }
  return "Explore and experiment freely with your breadboard circuit!";
});

const statusLabel = computed(() => {
  if (props.isShortCircuit) return 'Short Circuit';
  if (props.ledLit) return 'Circuit Active (LED Lit)';
  if (props.isBurnedOut) return 'High Current Warning';
  if (props.isPowered) return 'Power Rails Active';
  if (props.hasBattery) return 'Battery Placed (Not Wired)';
  if (props.hasBreadboard) return 'Breadboard Ready';
  return 'Workspace Empty';
});

const statusPillClass = computed(() => {
  if (props.isShortCircuit) return 'status-danger';
  if (props.ledLit) return 'status-success';
  if (props.isBurnedOut) return 'status-warning';
  if (props.isPowered) return 'status-powered';
  return 'status-idle';
});
</script>

<style scoped>
.sdo-guide {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 14px;
}

.sdo-guide__heading {
  font-size: 20px;
  font-weight: 700;
  color: #1f1f1f;
  margin: 0;
  letter-spacing: 0.02em;
}

.sdo-guide__mentor {
  padding: 8px 12px;
  border: 1px solid #d8cec2;
  border-radius: 8px;
  font-size: 14px;
  line-height: 1.5;
  user-select: text;
}

.sdo-guide__mentor summary {
  cursor: pointer;
  font-weight: 700;
}

.sdo-guide__mentor p {
  max-height: 25vh;
  margin-top: 8px;
  overflow-y: auto;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.sdo-guide__text {
  font-size: 14.08px;
  line-height: 1.6;
  color: #333333;
  margin: 0;
  transition: color 0.2s ease;
}

.sdo-guide__text.is-warning {
  color: #d32f2f;
  font-weight: 600;
}

.sdo-guide__status-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 12px;
  border-radius: 9999px;
  font-size: 12.16px;
  font-weight: 700;
  width: fit-content;
  transition: all 0.2s ease;
}

.sdo-status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.status-idle {
  background: rgba(0, 0, 0, 0.05);
  color: #666;
}
.status-idle .sdo-status-dot {
  background: #aaa;
}

.status-powered {
  background: rgba(255, 193, 7, 0.18);
  color: #f57f17;
}
.status-powered .sdo-status-dot {
  background: #fbc02d;
  box-shadow: 0 0 6px #fbc02d;
}

.status-success {
  background: rgba(76, 175, 80, 0.18);
  color: #2e7d32;
}
.status-success .sdo-status-dot {
  background: #4caf50;
  box-shadow: 0 0 8px #4caf50;
}

.status-warning {
  background: rgba(255, 152, 0, 0.2);
  color: #e65100;
}
.status-warning .sdo-status-dot {
  background: #ff9800;
}

.status-danger {
  background: rgba(244, 67, 54, 0.18);
  color: #c62828;
}
.status-danger .sdo-status-dot {
  background: #f44336;
  box-shadow: 0 0 8px #f44336;
}
</style>
