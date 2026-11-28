<template>
  <div class="sdo-guide">
    <h3 class="sdo-guide__heading">Guide</h3>

    <!-- Goal-Driven Progressive Guide (when mentorGuide is configured) -->
    <template v-if="guideProgress">
      <div class="sdo-guide__goal-card">
        <div class="sdo-guide__goal-top">
          <span class="sdo-guide__goal-badge">End Goal</span>
          <span v-if="guideProgress.totalSteps > 0" class="sdo-guide__step-counter">
            {{ guideProgress.completedSteps.length }} / {{ guideProgress.totalSteps }}
          </span>
        </div>
        <p class="sdo-guide__goal-text">{{ guideProgress.goal }}</p>
      </div>

      <ol v-if="guideProgress.totalSteps > 0" class="sdo-guide__steps" aria-label="Progressive tutorial steps">
        <!-- Completed steps -->
        <li
          v-for="(step, idx) in guideProgress.completedSteps"
          :key="step.id"
          class="sdo-guide__step sdo-guide__step--done"
        >
          <span class="sdo-guide__step-icon sdo-guide__step-icon--done" aria-hidden="true">✓</span>
          <span class="sdo-guide__step-body">
            <span class="sdo-guide__step-num">Step {{ idx + 1 }}</span>
            <span class="sdo-guide__step-text">{{ step.instruction }}</span>
          </span>
        </li>

        <!-- Current active step -->
        <li
          v-if="guideProgress.activeStep"
          :key="guideProgress.activeStep.id"
          class="sdo-guide__step sdo-guide__step--active"
        >
          <span class="sdo-guide__step-icon sdo-guide__step-icon--active" aria-hidden="true">
            {{ guideProgress.activeStepIndex + 1 }}
          </span>
          <div class="sdo-guide__step-body">
            <span class="sdo-guide__step-num">Current Step · {{ guideProgress.activeStepIndex + 1 }} of {{ guideProgress.totalSteps }}</span>
            <span class="sdo-guide__step-text">{{ guideProgress.activeStep.instruction }}</span>
            <button
              v-if="guideProgress.activeStep.check === 'manual'"
              type="button"
              class="sdo-guide__manual-btn"
              @click="$emit('complete-manual-step', guideProgress.activeStep.id)"
            >
              ✓ Done with this step
            </button>
          </div>
        </li>
      </ol>

      <!-- Locked future steps indicator (details kept hidden) -->
      <div v-if="guideProgress.lockedStepCount > 0" class="sdo-guide__locked-note">
        <span>🔒 {{ guideProgress.lockedStepCount }} more {{ guideProgress.lockedStepCount === 1 ? 'step unlocks' : 'steps unlock' }} as you build</span>
      </div>

      <!-- Celebratory completion banner -->
      <div v-if="guideProgress.allStepsCompleted" class="sdo-guide__celebrate" role="status">
        <span>🎉</span>
        <span>Great work! All steps and the End Goal are complete!</span>
      </div>

      <!-- Immediate critical electrical feedback when a fault/diagnostic is active -->
      <p
        v-if="isShortCircuit || isBurnedOut || diagnosticMessage"
        class="sdo-guide__text"
        :class="{ 'is-warning': isShortCircuit || isBurnedOut }"
      >
        {{ criticalOrDiagnosticText }}
      </p>
    </template>

    <!-- Default Free Explore Sandbox Guide -->
    <template v-else>
      <p class="sdo-guide__text" :class="{ 'is-warning': isShortCircuit || isBurnedOut }">
        {{ activeMessage }}
      </p>
    </template>

    <!-- Circuit Status Indicator Pill (always visible for immediate electrical feedback) -->
    <div class="sdo-guide__status-pill" :class="statusPillClass">
      <span class="sdo-status-dot" />
      <span class="sdo-status-label">{{ statusLabel }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { MentorGuideProgress } from '../../engine/breadboard/guideSchema';

const props = defineProps<{
  mentorGuide: string;
  guideProgress?: MentorGuideProgress | null;
  diagnosticMessage: string;
  isPowered: boolean;
  ledLit: boolean;
  isShortCircuit?: boolean;
  isBurnedOut?: boolean;
  hasBreadboard: boolean;
  hasBattery: boolean;
}>();

defineEmits<{
  'complete-manual-step': [stepId: string];
}>();

const criticalOrDiagnosticText = computed(() => {
  if (props.isShortCircuit) {
    return '⚠️ Short circuit detected! Disconnect the bridging wire to prevent battery overload.';
  }
  if (props.diagnosticMessage) {
    return props.diagnosticMessage;
  }
  return '';
});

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
  gap: 10px;
  margin-top: 14px;
}

.sdo-guide__heading {
  font-size: 20px;
  font-weight: 700;
  color: #1f1f1f;
  margin: 0;
  letter-spacing: 0.02em;
}

.sdo-guide__goal-card {
  padding: 10px 12px;
  border-radius: 10px;
  border: 1.5px solid rgba(241, 135, 1, 0.35);
  background: rgba(247, 184, 1, 0.12);
}

.sdo-guide__goal-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.sdo-guide__goal-badge {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 9999px;
  background: #f18701;
  color: #ffffff;
  font-size: 10.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.sdo-guide__step-counter {
  font-size: 11px;
  font-weight: 700;
  color: #8c5a00;
}

.sdo-guide__goal-text {
  margin: 6px 0 0;
  font-size: 13.5px;
  font-weight: 700;
  line-height: 1.4;
  color: #272727;
  overflow-wrap: anywhere;
}

.sdo-guide__steps {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sdo-guide__step {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 9px 10px;
  border-radius: 9px;
  font-size: 13px;
  line-height: 1.4;
  transition: all 0.2s ease;
}

.sdo-guide__step--done {
  background: rgba(76, 175, 80, 0.1);
  border: 1px solid rgba(76, 175, 80, 0.28);
  color: #2e6b32;
}

.sdo-guide__step--active {
  background: #ffffff;
  border: 1.5px solid #f18701;
  box-shadow: 0 3px 10px rgba(241, 135, 1, 0.14);
  color: #1f1f1f;
}

.sdo-guide__step-icon {
  flex-shrink: 0;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 800;
  margin-top: 1px;
}

.sdo-guide__step-icon--done {
  background: #4caf50;
  color: #ffffff;
}

.sdo-guide__step-icon--active {
  background: #f18701;
  color: #ffffff;
}

.sdo-guide__step-body {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  flex: 1;
}

.sdo-guide__step-num {
  font-size: 10.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  opacity: 0.78;
}

.sdo-guide__step-text {
  font-weight: 500;
  overflow-wrap: anywhere;
}

.sdo-guide__step--done .sdo-guide__step-text {
  text-decoration: line-through;
  opacity: 0.85;
}

.sdo-guide__manual-btn {
  margin-top: 6px;
  align-self: flex-start;
  padding: 5px 11px;
  border-radius: 9999px;
  border: 1px solid #f18701;
  background: rgba(241, 135, 1, 0.1);
  color: #c74700;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
}

.sdo-guide__manual-btn:hover {
  background: #f18701;
  color: #ffffff;
}

.sdo-guide__locked-note {
  padding: 6px 10px;
  border-radius: 8px;
  border: 1px dashed #d8cec2;
  background: rgba(0, 0, 0, 0.025);
  font-size: 11.5px;
  color: #777;
}

.sdo-guide__celebrate {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 11px;
  border-radius: 9px;
  background: rgba(76, 175, 80, 0.15);
  border: 1.5px solid rgba(76, 175, 80, 0.45);
  color: #1f5e24;
  font-size: 12.5px;
  font-weight: 700;
}

.sdo-guide__text {
  font-size: 13.5px;
  line-height: 1.55;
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
