import type { CircuitState } from '../../types/breadboard/circuit.ts';
import type { CircuitEvaluation } from './circuitEngine.ts';

export const MAX_GUIDE_LENGTH = 4000;

export type StepCheckType =
  | 'has-breadboard'
  | 'has-battery'
  | 'rails-powered'
  | 'has-resistor'
  | 'has-led'
  | 'has-push-button'
  | 'has-wire'
  | 'led-lit'
  | 'manual';

export interface GuideStepDefinition {
  id: string;
  instruction: string;
  check: StepCheckType;
}

export interface MentorGuideV1 {
  version: 1;
  goal: string;
  steps: GuideStepDefinition[];
}

export const STEP_CHECK_OPTIONS: ReadonlyArray<{ value: StepCheckType; label: string }> = [
  { value: 'has-breadboard', label: 'Breadboard placed' },
  { value: 'has-battery', label: 'Battery placed' },
  { value: 'rails-powered', label: 'Power rails wired (+ and −)' },
  { value: 'has-resistor', label: 'Resistor placed' },
  { value: 'has-led', label: 'LED placed' },
  { value: 'has-push-button', label: 'Push button placed' },
  { value: 'has-wire', label: 'Jumper wire connected' },
  { value: 'led-lit', label: 'LED safely illuminated' },
  { value: 'manual', label: 'Student marks step done' },
];

const VALID_CHECKS = new Set<StepCheckType>(STEP_CHECK_OPTIONS.map((opt) => opt.value));

export interface MentorGuideProgress {
  goal: string;
  totalSteps: number;
  completedSteps: GuideStepDefinition[];
  activeStep: GuideStepDefinition | null;
  activeStepIndex: number;
  lockedStepCount: number;
  allStepsCompleted: boolean;
}

export interface MentorActivitySnapshot {
  goal: string;
  currentStepNumber: number;
  totalSteps: number;
  currentStepInstruction: string | null;
  completedSteps: string[];
  allStepsCompleted: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function normalizeCheck(value: unknown): StepCheckType {
  if (typeof value === 'string' && VALID_CHECKS.has(value as StepCheckType)) {
    return value as StepCheckType;
  }
  return 'manual';
}

export function parseMentorGuide(raw: string | null | undefined): MentorGuideV1 | null {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed) return null;

  if (trimmed.startsWith('{')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (isRecord(parsed) && parsed.version === 1 && typeof parsed.goal === 'string') {
        const goal = parsed.goal.trim();
        const rawSteps = Array.isArray(parsed.steps) ? parsed.steps : [];
        const steps: GuideStepDefinition[] = [];
        for (let i = 0; i < rawSteps.length; i++) {
          const item = rawSteps[i];
          if (!isRecord(item) || typeof item.instruction !== 'string') continue;
          const instruction = item.instruction.trim();
          if (!instruction) continue;
          const id =
            typeof item.id === 'string' && item.id.trim()
              ? item.id.trim()
              : `step-${i + 1}`;
          steps.push({
            id,
            instruction,
            check: normalizeCheck(item.check),
          });
        }
        if (!goal && steps.length === 0) return null;
        return { version: 1, goal, steps };
      }
    } catch {
      // Fall back cleanly to legacy plain-text guide
    }
  }

  return {
    version: 1,
    goal: trimmed,
    steps: [],
  };
}

export function serializeMentorGuide(guide: MentorGuideV1): string {
  const goal = guide.goal.trim();
  const steps = guide.steps
    .map((step, idx) => ({
      id: step.id.trim() || `step-${idx + 1}`,
      instruction: step.instruction.trim(),
      check: normalizeCheck(step.check),
    }))
    .filter((step) => step.instruction.length > 0);

  if (!goal && steps.length === 0) return '';
  return JSON.stringify({
    version: 1,
    goal,
    steps,
  });
}

export function suggestStepCheck(instruction: string): StepCheckType {
  const text = instruction.trim();
  if (!text) return 'manual';
  if (/\b(light\s*up|lit|glow|illuminate|turn\s+on|complete\s+(the\s+)?circuit)\b/i.test(text)) {
    return 'led-lit';
  }
  if (
    /\b(power\s*rail|rails?|wire\s+(the\s+)?battery|connect\s+(the\s+)?battery|power\s+(the\s+)?(bread)?board|positive\s+and\s+negative)\b/i.test(
      text,
    )
  ) {
    return 'rails-powered';
  }
  if (/\bbreadboard\b/i.test(text)) {
    return 'has-breadboard';
  }
  if (/\bbattery\b/i.test(text)) {
    return 'has-battery';
  }
  if (/\bresistor\b/i.test(text)) {
    return 'has-resistor';
  }
  if (/\bled\b/i.test(text)) {
    return 'has-led';
  }
  if (/\b(push[\s-]?button|button|switch)\b/i.test(text)) {
    return 'has-push-button';
  }
  if (/\b(jumper|wire|wires|connect)\b/i.test(text)) {
    return 'has-wire';
  }
  return 'manual';
}

export function evaluateStepCheck(
  check: StepCheckType,
  circuit: CircuitState,
  circuitEval: CircuitEvaluation,
  manualDoneIds?: ReadonlySet<string>,
  stepId?: string,
): boolean {
  switch (check) {
    case 'has-breadboard':
      return circuit.components.some((c) => c.type === 'breadboard');
    case 'has-battery':
      return circuit.components.some((c) => c.type === 'battery');
    case 'rails-powered':
      return Boolean(circuitEval.isPowered);
    case 'has-resistor':
      return circuit.components.some((c) => c.type === 'resistor');
    case 'has-led':
      return circuit.components.some((c) => c.type === 'led');
    case 'has-push-button':
      return circuit.components.some((c) => c.type === 'push-button');
    case 'has-wire':
      return circuit.wires.some((w) => w.isConnected || Boolean(w.startHole && w.endHole));
    case 'led-lit':
      return Boolean(circuitEval.ledLit && !circuitEval.isShortCircuit);
    case 'manual':
      return Boolean(stepId && manualDoneIds?.has(stepId));
  }
}

export function evaluateMentorGuideProgress(
  guide: MentorGuideV1 | null,
  circuit: CircuitState,
  circuitEval: CircuitEvaluation,
  manualDoneIds?: ReadonlySet<string>,
): MentorGuideProgress | null {
  if (!guide) return null;
  const totalSteps = guide.steps.length;
  if (totalSteps === 0) {
    return {
      goal: guide.goal,
      totalSteps: 0,
      completedSteps: [],
      activeStep: null,
      activeStepIndex: 0,
      lockedStepCount: 0,
      allStepsCompleted: false,
    };
  }

  let activeStepIndex = 0;
  for (let i = 0; i < totalSteps; i++) {
    const step = guide.steps[i];
    if (evaluateStepCheck(step.check, circuit, circuitEval, manualDoneIds, step.id)) {
      activeStepIndex = i + 1;
    } else {
      break;
    }
  }

  const allStepsCompleted = activeStepIndex >= totalSteps;
  const activeStep = allStepsCompleted ? null : guide.steps[activeStepIndex];
  const completedSteps = guide.steps.slice(0, activeStepIndex);
  const lockedStepCount = allStepsCompleted ? 0 : Math.max(0, totalSteps - activeStepIndex - 1);

  return {
    goal: guide.goal,
    totalSteps,
    completedSteps,
    activeStep,
    activeStepIndex,
    lockedStepCount,
    allStepsCompleted,
  };
}

export function buildMentorActivitySnapshot(
  progress: MentorGuideProgress | null,
): MentorActivitySnapshot | undefined {
  if (!progress) return undefined;
  const currentStepNumber =
    progress.totalSteps === 0
      ? 0
      : progress.allStepsCompleted
        ? progress.totalSteps
        : progress.activeStepIndex + 1;

  return {
    goal: progress.goal,
    currentStepNumber,
    totalSteps: progress.totalSteps,
    currentStepInstruction: progress.activeStep ? progress.activeStep.instruction : null,
    completedSteps: progress.completedSteps.map((step) => step.instruction),
    allStepsCompleted: progress.allStepsCompleted,
  };
}
