<template>
  <div class="risse-ai-container" :class="{ 'is-embedded': embedded }">
    <!-- 1. Floating Launcher Button (when window is closed) -->
    <transition name="risse-pop">
      <button
        v-if="!isOpen"
        type="button"
        class="risse-ai-launcher"
        :class="{ 'has-short-circuit': circuitEval.isShortCircuit, 'is-powered': circuitEval.isPowered }"
        @click="openAssistant"
        title="Open RISSE AI Circuit Debugging Assistant"
      >
        <div class="risse-ai-launcher__icon-wrap">
          <svg class="risse-ai-launcher__sparkle" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 2L14.4 8.6L21 11L14.4 13.4L12 20L9.6 13.4L3 11L9.6 8.6L12 2Z" fill="currentColor" fill-opacity="0.2"/>
            <circle cx="19" cy="5" r="1.5" fill="currentColor"/>
            <circle cx="5" cy="18" r="1" fill="currentColor"/>
          </svg>
          <span
            class="risse-ai-launcher__status-dot"
            :class="{
              'dot--red': circuitEval.isShortCircuit,
              'dot--green': circuitEval.ledLit,
              'dot--amber': circuitEval.isPowered && !circuitEval.ledLit,
              'dot--idle': !circuitEval.isPowered
            }"
          />
        </div>
        <div class="risse-ai-launcher__label-group">
          <span class="risse-ai-launcher__title">RISSE AI</span>
          <span class="risse-ai-launcher__sub">Circuit Tutor</span>
        </div>
        <span class="risse-ai-launcher__rev-pill">Rev #{{ revision }}</span>
      </button>
    </transition>

    <!-- 2. Floating Assistant Window -->
    <transition name="risse-window-slide">
      <div
        v-if="isOpen"
        ref="windowEl"
        class="risse-ai-window"
        :class="{ 'is-minimized': isMinimized, 'is-inspector-open': isDev && showDiagnosticInspector }"
        :style="windowStyle"
        @mousedown.stop
        @click.stop
      >
        <!-- Window Header (Draggable) -->
        <div
          class="risse-ai-window__header"
          @mousedown="startDrag"
          title="Drag to reposition window"
        >
          <div class="risse-ai-window__header-info">
            <div class="risse-ai-avatar">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="w-4 h-4">
                <path d="M12 2L14.4 8.6L21 11L14.4 13.4L12 20L9.6 13.4L3 11L9.6 8.6L12 2Z" fill="#ff7043" stroke="#e64a19"/>
              </svg>
            </div>
            <div>
              <div class="risse-ai-window__title">
                <span>RISSE AI Tutor</span>
                <span class="risse-ai-tag">Simulator Live</span>
              </div>
              <div class="risse-ai-window__status">
                <span
                  class="status-dot"
                  :class="{
                    'status-dot--danger': circuitEval.isShortCircuit,
                    'status-dot--success': circuitEval.ledLit,
                    'status-dot--warning': circuitEval.isPowered && !circuitEval.ledLit,
                    'status-dot--neutral': !circuitEval.isPowered
                  }"
                />
                <span class="status-text">{{ circuitStateSummary }}</span>
                <span class="rev-badge">Rev #{{ revision }}</span>
              </div>
            </div>
          </div>

          <!-- Header Controls -->
          <div class="risse-ai-window__controls" @mousedown.stop>
            <!-- Toggle Dev Diagnostics (Dev Only) -->
            <button
              v-if="isDev"
              type="button"
              class="ctrl-btn"
              :class="{ 'ctrl-btn--active': showDiagnosticInspector }"
              @click="toggleDiagnosticInspector"
              title="Toggle Circuit Telemetry & Inspector"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="w-3.5 h-3.5">
                <path d="M16 18l6-6-6-6M8 6l-6 6 6 6"/>
              </svg>
              <span class="ctrl-btn__text">Debug</span>
            </button>

            <!-- Clear Chat -->
            <button
              type="button"
              class="ctrl-btn"
              @click="clearChat"
              title="Clear conversation"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="w-3.5 h-3.5">
                <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/>
              </svg>
            </button>

            <!-- Clear AI Highlights Button -->
            <button
              v-if="activeHighlights && activeHighlights.length > 0"
              type="button"
              class="ctrl-btn ctrl-btn--clear-hl"
              @click="clearHighlights"
              :title="`Clear ${activeHighlights.length} active visual highlight(s)`"
            >
              <span class="clear-hl-x">✕</span>
              <span class="clear-hl-text">Clear Highlights</span>
            </button>

            <!-- Minimize -->
            <button
              type="button"
              class="ctrl-btn"
              @click="isMinimized = !isMinimized"
              :title="isMinimized ? 'Expand window' : 'Minimize window'"
            >
              <svg v-if="!isMinimized" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="w-3.5 h-3.5">
                <path d="M5 12h14"/>
              </svg>
              <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="w-3.5 h-3.5">
                <path d="M5 12h14M12 5v14"/>
              </svg>
            </button>

            <!-- Close -->
            <button
              type="button"
              class="ctrl-btn ctrl-btn--close"
              @click="closeAssistant"
              title="Close RISSE AI"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="w-3.5 h-3.5">
                <path d="M18 6L6 18M6 6l12 12"/>
              </svg>
            </button>
          </div>
        </div>

        <!-- Window Body (Hidden if minimized) -->
        <div v-show="!isMinimized" class="risse-ai-window__body">
          <!-- Dev Diagnostic Inspector Drawer (Dev Only) -->
          <transition name="drawer">
            <div v-if="isDev && showDiagnosticInspector" class="risse-diagnostic-drawer">
              <div class="drawer-header">
                <div class="drawer-header__title">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="w-4 h-4 text-amber-600">
                    <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>
                  </svg>
                  <span>Diagnostic Context Inspector (Dev Only)</span>
                </div>
                <button
                  type="button"
                  class="drawer-close"
                  @click="showDiagnosticInspector = false"
                >
                  ✕
                </button>
              </div>

              <div class="drawer-content">
                <!-- Status metrics grid -->
                <div class="diagnostic-grid">
                  <div class="metric-card">
                    <span class="metric-label">Snapshot Rev</span>
                    <span class="metric-val">#{{ currentCircuitSnapshot.revision }}</span>
                  </div>
                  <div class="metric-card">
                    <span class="metric-label">Power State</span>
                    <span class="metric-val" :class="circuitEval.isPowered ? 'text-green-600' : 'text-slate-500'">
                      {{ circuitEval.isPowered ? '⚡ Powered' : '○ Off' }}
                    </span>
                  </div>
                  <div class="metric-card">
                    <span class="metric-label">LED Status</span>
                    <span class="metric-val" :class="circuitEval.ledLit ? 'text-amber-500 font-bold' : (circuitEval.ledBurnedOut ? 'text-red-500' : 'text-slate-500')">
                      {{ circuitEval.ledLit ? '💡 Lit' : (circuitEval.ledBurnedOut ? '💥 Burned Out' : 'Unlit') }}
                    </span>
                  </div>
                  <div class="metric-card">
                    <span class="metric-label">Short Circuit</span>
                    <span class="metric-val" :class="circuitEval.isShortCircuit ? 'text-red-600 font-bold' : 'text-green-600'">
                      {{ circuitEval.isShortCircuit ? '⚠️ ALERT' : '✓ None' }}
                    </span>
                  </div>
                  <div class="metric-card">
                    <span class="metric-label">Components</span>
                    <span class="metric-val">{{ circuit.components.length }} Placed</span>
                  </div>
                  <div class="metric-card">
                    <span class="metric-label">Wires</span>
                    <span class="metric-val">{{ circuit.wires.length }} Connected</span>
                  </div>
                </div>

                <!-- Evaluator Diagnostic Text -->
                <div class="diagnostic-banner">
                  <strong>Engine Message:</strong> {{ circuitEval.diagnosticMessage }}
                </div>

                <!-- Last AI Server Inspection -->
                <div v-if="lastServerRevision" class="server-ack-banner">
                  ✓ Last AI response confirmed circuit <strong>Revision #{{ lastServerRevision }}</strong>
                </div>

                <!-- Collapsible Raw Telemetry JSON -->
                <div class="json-inspector">
                  <div class="json-inspector__bar">
                    <span>Authoritative JSON Snapshot:</span>
                    <button type="button" class="btn-copy-json" @click="copyJsonTelemetry">
                      {{ hasCopiedJson ? '✓ Copied' : '📋 Copy JSON' }}
                    </button>
                  </div>
                  <pre class="json-code"><code>{{ formattedSnapshotJson }}</code></pre>
                </div>
              </div>
            </div>
          </transition>

          <!-- Messages Container -->
          <div class="risse-ai-messages" ref="messagesContainerEl">
            <div
              v-for="(msg, idx) in messages"
              :key="idx"
              class="risse-msg"
              :class="msg.role === 'user' ? 'risse-msg--user' : 'risse-msg--assistant'"
            >
              <div v-if="msg.role === 'assistant'" class="risse-msg__avatar">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="w-4 h-4">
                  <circle cx="12" cy="12" r="10" stroke="#f97316" fill="#fff7ed"/>
                  <path d="M8 14s1.5 2 4 2 4-2 4-2" stroke="#ea580c"/>
                  <line x1="9" y1="9" x2="9.01" y2="9" stroke="#ea580c" stroke-width="3"/>
                  <line x1="15" y1="9" x2="15.01" y2="9" stroke="#ea580c" stroke-width="3"/>
                </svg>
              </div>

              <div class="risse-msg__content-wrap">
                <div class="risse-msg__bubble">
                  <!-- Circuit attached badge for assistant responses -->
                  <div v-if="msg.circuitRevision" class="risse-msg__circuit-badge">
                    <span>⚡ Analyzed Circuit Rev #{{ msg.circuitRevision }}</span>
                  </div>

                  <!-- Text content with formatted paragraphs -->
                  <div class="risse-msg__text" v-html="renderMessageHtml(msg.content)"></div>

                  <!-- Interactive Visual Reference Chips -->
                  <div
                    v-if="msg.visualReferences && msg.visualReferences.length > 0"
                    class="risse-msg__references"
                  >
                    <div class="references-header">
                      <span class="references-title">Circuit Highlights:</span>
                      <button
                        type="button"
                        class="references-show-all-btn"
                        @click="activateAllReferences(msg)"
                        title="Highlight all items from this response"
                      >
                        Highlight All
                      </button>
                    </div>
                    <div class="references-list">
                      <button
                        v-for="(refItem, rIdx) in msg.visualReferences"
                        :key="'ref-' + rIdx"
                        type="button"
                        class="risse-ref-chip"
                        :class="`risse-ref-chip--${refItem.role}`"
                        :title="`Click to focus highlight: ${refItem.label || refItem.id || refItem.type}`"
                        @click="toggleOrFocusHighlight(refItem)"
                      >
                        <span class="chip-badge">{{ getRoleBadgeText(refItem.role) }}</span>
                        <span class="chip-label">{{ refItem.label || refItem.id || refItem.type }}</span>
                      </button>
                    </div>
                  </div>

                  <!-- Streaming cursor indicator -->
                  <span v-if="msg.isStreaming" class="risse-typing-cursor"></span>
                </div>

                <div class="risse-msg__meta">
                  <span class="risse-msg__time">{{ msg.time }}</span>
                </div>
              </div>
            </div>

            <!-- Typing bubble when starting request -->
            <div v-if="isRequesting && (!messages.length || !messages[messages.length - 1].isStreaming)" class="risse-msg risse-msg--assistant">
              <div class="risse-msg__avatar">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="w-4 h-4">
                  <circle cx="12" cy="12" r="10" stroke="#f97316" fill="#fff7ed"/>
                </svg>
              </div>
              <div class="risse-msg__bubble risse-msg__bubble--typing">
                <span class="typing-dot"></span>
                <span class="typing-dot"></span>
                <span class="typing-dot"></span>
                <span class="typing-text">Inspecting circuit telemetry...</span>
              </div>
            </div>
          </div>

          <!-- Quick Action Diagnostic Pills -->
          <div class="risse-ai-quick-actions">
            <button
              v-for="action in quickActions"
              :key="action.label"
              type="button"
              class="action-pill"
              :disabled="isRequesting"
              @click="handleQuickAction(action.prompt)"
            >
              <span>{{ action.icon }}</span>
              <span>{{ action.label }}</span>
            </button>
          </div>

          <!-- Message Input Bar -->
          <div class="risse-ai-input-bar">
            <textarea
              ref="inputEl"
              v-model="inputQuery" :maxlength="MAX_QUESTION"
              class="risse-ai-textarea"
              placeholder="Ask RISSE AI about your circuit wiring, components..."
              rows="1"
              :disabled="isRequesting"
              @keydown.enter.exact.prevent="submitUserMessage"
              @input="adjustTextareaHeight"
            />
            <button
              type="button"
              class="risse-ai-send-btn"
              :disabled="!inputQuery.trim() || isRequesting"
              @click="submitUserMessage"
              title="Send message"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="w-4 h-4">
                <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/>
              </svg>
            </button>
          </div>
        </div>
      </div>
    </transition>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue';
import type { CircuitState, PlacedComponent, JumperWire } from '../../types/breadboard/circuit';
import type { CircuitEvaluation } from '../../engine/breadboard/circuitEngine';
import type { MentorActivitySnapshot } from '../../engine/breadboard/guideSchema';
import {
  buildCircuitContextSnapshot,
  type CircuitContextSnapshot
} from '../../engine/breadboard/circuitContextBuilder';
import {
  parseAiResponseContent,
  validateVisualReferences,
  ROLE_CONFIGS,
  type VisualReference,
  type HighlightRole,
} from '../../engine/breadboard/visualReferences';
import { streamTutor } from '../../../../data/tutor';
import { MAX_QUESTION } from '../../../../lib/tutorProtocol';
import type { TutorTurn } from '../../../../lib/tutorProtocol';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  time: string;
  isStreaming?: boolean;
  circuitRevision?: number;
  visualReferences?: VisualReference[];
  rawContent?: string;
}

const props = defineProps<{
  circuit: CircuitState;
  circuitEval: CircuitEvaluation;
  revision: number;
  activeHighlights?: VisualReference[];
  mentorActivity?: MentorActivitySnapshot;
  lessonId?: string;
  embedded?: boolean;
}>();

const emit = defineEmits<{
  (e: 'highlight-references', refs: VisualReference[]): void;
  (e: 'clear-highlights'): void;
}>();

// ── State ──────────────────────────────────────────────────────────────────
const isDev = import.meta.env.DEV;
const isOpen = ref(false);
const isMinimized = ref(false);
const showDiagnosticInspector = ref(false);
const hasCopiedJson = ref(false);
const isRequesting = ref(false);
const inputQuery = ref('');
const lastServerRevision = ref<string | null>(null);

const history: TutorTurn[] = [];
let activeRequest: AbortController | undefined;

// DOM Refs
const windowEl = ref<HTMLElement | null>(null);
const messagesContainerEl = ref<HTMLElement | null>(null);
const inputEl = ref<HTMLTextAreaElement | null>(null);

// Dragging position state
const windowPos = ref<{ x: number; y: number } | null>(null);
const isDragging = ref(false);
const dragStart = ref({ mouseX: 0, mouseY: 0, initialX: 0, initialY: 0 });

// Quick actions list
const baseQuickActions = [
  { icon: '🔍', label: 'Analyze Circuit', prompt: 'Please inspect my breadboard and give me a full diagnostic check.' },
  { icon: '💡', label: "Why isn't my LED lit?", prompt: "Why isn't my LED lighting up? Check the power, wires, and polarity." },
  { icon: '⚡', label: 'Check Power Rails', prompt: 'Are my battery and power rails properly connected and powered?' },
  { icon: '⚠️', label: 'Check for Shorts', prompt: 'Is there any short circuit or safety hazard in my current wiring?' },
];

const quickActions = computed(() => {
  if (props.mentorActivity) {
    return [
      { icon: '🧭', label: 'What should I do next?', prompt: 'Based on my goal and current step, what should I do next?' },
      ...baseQuickActions,
    ];
  }
  return baseQuickActions;
});

// Initial welcome message
const messages = ref<ChatMessage[]>([
  {
    role: 'assistant',
    content: "👋 Hi! I'm **RISSE AI**, your circuit tutor.\n\nI'm actively monitoring your breadboard simulator in real time. If your LED isn't lighting up, your wires are misplaced, or you're curious how electricity flows through your holes, ask me below or tap one of the quick checks!",
    time: formatCurrentTime(),
    circuitRevision: props.revision,
  },
]);

// ── Computed Circuit Context ────────────────────────────────────────────────
const currentCircuitSnapshot = computed<CircuitContextSnapshot>(() => {
  return buildCircuitContextSnapshot(
    props.circuit.components,
    props.circuit.wires,
    props.circuitEval,
    props.revision
  );
});

const formattedSnapshotJson = computed(() => {
  return JSON.stringify(currentCircuitSnapshot.value, null, 2);
});

const circuitStateSummary = computed(() => {
  if (props.circuitEval.isShortCircuit) return 'Short Circuit Alert';
  if (props.circuitEval.ledLit) return 'LED Illuminated';
  if (props.circuitEval.ledBurnedOut) return 'LED Burned Out';
  if (props.circuitEval.isPowered) return 'Rails Powered';
  return 'Unpowered';
});

const windowStyle = computed(() => {
  if (!windowPos.value) {
    const offset = props.embedded ? '8px' : '32px';
    return {
      bottom: offset,
      right: offset,
    };
  }
  return {
    left: `${windowPos.value.x}px`,
    top: `${windowPos.value.y}px`,
    bottom: 'auto',
    right: 'auto',
  };
});

watch(
  () => props.embedded,
  () => {
    windowPos.value = null;
  }
);

// ── Methods ────────────────────────────────────────────────────────────────
function formatCurrentTime(): string {
  const now = new Date();
  return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function openAssistant() {
  isOpen.value = true;
  isMinimized.value = false;
  nextTick(() => {
    scrollToBottom();
    inputEl.value?.focus();
  });
}

function closeAssistant() {
  isOpen.value = false;
  showDiagnosticInspector.value = false;
}

function toggleDiagnosticInspector() {
  if (!isDev) return;
  showDiagnosticInspector.value = !showDiagnosticInspector.value;
}

function clearChat() {
  activeRequest?.abort();
  history.length = 0;
  messages.value = [
    {
      role: 'assistant',
      content: `Conversation reset. I am ready to inspect your circuit at **Revision #${props.revision}**. What would you like to check?`,
      time: formatCurrentTime(),
      circuitRevision: props.revision,
    },
  ];
}

function copyJsonTelemetry() {
  navigator.clipboard.writeText(formattedSnapshotJson.value).then(() => {
    hasCopiedJson.value = true;
    setTimeout(() => {
      hasCopiedJson.value = false;
    }, 2000);
  });
}

function adjustTextareaHeight() {
  if (!inputEl.value) return;
  inputEl.value.style.height = 'auto';
  inputEl.value.style.height = `${Math.min(inputEl.value.scrollHeight, 120)}px`;
}

function scrollToBottom() {
  nextTick(() => {
    if (messagesContainerEl.value) {
      messagesContainerEl.value.scrollTop = messagesContainerEl.value.scrollHeight;
    }
  });
}

function handleQuickAction(prompt: string) {
  inputQuery.value = prompt;
  submitUserMessage();
}

async function submitUserMessage() {
  const query = inputQuery.value.trim();
  if (!query || query.length > MAX_QUESTION || isRequesting.value) return;

  // Append user message
  messages.value.push({
    role: 'user',
    content: query,
    time: formatCurrentTime(),
  });

  inputQuery.value = '';
  if (inputEl.value) {
    inputEl.value.style.height = 'auto';
  }
  scrollToBottom();

  // Create empty assistant message for streaming
  const assistantMsgIndex = messages.value.length;
  messages.value.push({
    role: 'assistant',
    content: '',
    time: formatCurrentTime(),
    isStreaming: true,
    circuitRevision: props.revision,
  });

  isRequesting.value = true;

  const request = new AbortController();
  activeRequest = request;
  const snapshot = currentCircuitSnapshot.value;
  const revision = snapshot.revision;
  const snapshotText = JSON.stringify({
    revision,
    components: snapshot.components.slice(0, 16).map(({ id, type, terminals, state }) => ({
      id, type, isPressed: state.isPressed,
      terminals: Object.fromEntries(Object.entries(terminals).map(([name, terminal]) => [name, terminal.holeId])),
    })),
    wires: snapshot.wires.slice(0, 24).map(({ id, color, start, end }) => ({ id, color, start: start.endpoint, end: end.endpoint })),
    electricalState: {
      summary: snapshot.electricalState.summary,
      diagnosticMessage: snapshot.electricalState.diagnosticMessage,
    },
    ...(props.mentorActivity ? { mentorActivity: props.mentorActivity } : {}),
    abbreviated: snapshot.components.length > 16 || snapshot.wires.length > 24,
  });
  const draft = { question: query, attachment: { name: "scribby-do-circuit.json", text: snapshotText } };
  const reply = messages.value[assistantMsgIndex];
  try {
    const answer = await streamTutor(draft, history, 'socratic', props.lessonId, request.signal, (text) => {
      reply.content = parseAiResponseContent(text).message;
      scrollToBottom();
    }, 'breadboard');
    const parsed = parseAiResponseContent(answer);
    reply.content = parsed.message;
    reply.rawContent = answer;
    reply.visualReferences = revision === props.revision ? validateVisualReferences(parsed.visualReferences, props.circuit) : [];
    emit("highlight-references", reply.visualReferences);
    lastServerRevision.value = String(revision);
    history.push({ id: crypto.randomUUID(), question: query, answer: parsed.message || answer });
    if (history.length > 12) history.shift();
  } catch (error) {
    if (!request.signal.aborted) {
      reply.content = error instanceof Error ? error.message : "Risse couldn’t answer. Try again.";
    }
  } finally {
    activeRequest = undefined;
    reply.isStreaming = false;
    isRequesting.value = false;
    scrollToBottom();
  }
}

// ── Visual Highlight Interaction Helpers ──────────────────────────────────
function toggleOrFocusHighlight(refItem: VisualReference) {
  emit('highlight-references', [refItem]);
}

function activateAllReferences(msg: ChatMessage) {
  if (msg.visualReferences && msg.visualReferences.length > 0) {
    emit('highlight-references', msg.visualReferences);
  }
}

function clearHighlights() {
  emit('clear-highlights');
}

function getRoleBadgeText(role: HighlightRole): string {
  return ROLE_CONFIGS[role]?.badgeText || 'Highlight';
}

// Basic markdown rendering to clean HTML
function renderMessageHtml(content: string): string {
  if (!content) return '';
  let out = content
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // Bold **text**
  out = out.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  // Italic *text*
  out = out.replace(/\*(.*?)\*/g, '<em>$1</em>');
  // Inline code `code`
  out = out.replace(/`([^`]+)`/g, '<code class="risse-code">$1</code>');
  // Linebreaks to <br/> or paragraphs
  out = out.replace(/\n\n/g, '<div class="risse-para-gap"></div>');
  out = out.replace(/\n/g, '<br/>');

  return out;
}

// ── Window Dragging Logic ──────────────────────────────────────────────────
function startDrag(e: MouseEvent) {
  if (!windowEl.value) return;
  isDragging.value = true;

  const rect = windowEl.value.getBoundingClientRect();
  const parentRect = props.embedded
    ? (windowEl.value.offsetParent as HTMLElement | null)?.getBoundingClientRect()
    : null;

  dragStart.value = {
    mouseX: e.clientX,
    mouseY: e.clientY,
    initialX: parentRect ? rect.left - parentRect.left : rect.left,
    initialY: parentRect ? rect.top - parentRect.top : rect.top,
  };

  window.addEventListener('mousemove', onDragMove);
  window.addEventListener('mouseup', stopDrag);
}

function onDragMove(e: MouseEvent) {
  if (!isDragging.value || !windowEl.value) return;
  const dx = e.clientX - dragStart.value.mouseX;
  const dy = e.clientY - dragStart.value.mouseY;

  if (props.embedded) {
    const parentRect = (windowEl.value.offsetParent as HTMLElement | null)?.getBoundingClientRect();
    const winW = windowEl.value.offsetWidth || 320;
    const maxW = parentRect ? Math.max(8, parentRect.width - Math.min(winW, parentRect.width - 16) - 8) : 8;
    const maxH = parentRect ? Math.max(8, parentRect.height - 80) : 8;
    const newX = Math.max(8, Math.min(maxW, dragStart.value.initialX + dx));
    const newY = Math.max(8, Math.min(maxH, dragStart.value.initialY + dy));
    windowPos.value = { x: newX, y: newY };
    return;
  }

  const newX = Math.max(10, Math.min(window.innerWidth - 360, dragStart.value.initialX + dx));
  const newY = Math.max(10, Math.min(window.innerHeight - 100, dragStart.value.initialY + dy));

  windowPos.value = { x: newX, y: newY };
}

function stopDrag() {
  isDragging.value = false;
  window.removeEventListener('mousemove', onDragMove);
  window.removeEventListener('mouseup', stopDrag);
}

onUnmounted(() => {
  activeRequest?.abort();
  window.removeEventListener('mousemove', onDragMove);
  window.removeEventListener('mouseup', stopDrag);
});
</script>

<style scoped>
/* ── Container & Global Reset ── */
.risse-ai-container {
  font-family: inherit;
  user-select: auto;
}

/* ── 1. Floating Launcher Button ── */
.risse-ai-launcher {
  position: fixed;
  bottom: 32px;
  right: 32px;
  z-index: 1000;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 16px 10px 12px;
  background: linear-gradient(135deg, #ffffff 0%, #fff7ed 100%);
  border: 1.5px solid #fed7aa;
  border-radius: 9999px;
  box-shadow: 0 10px 25px -5px rgba(249, 115, 22, 0.25), 0 8px 10px -6px rgba(0, 0, 0, 0.08);
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  outline: none;
}

.risse-ai-launcher:hover {
  transform: translateY(-2px) scale(1.02);
  border-color: #fb923c;
  box-shadow: 0 14px 28px -4px rgba(249, 115, 22, 0.35), 0 10px 12px -5px rgba(0, 0, 0, 0.1);
}

.risse-ai-launcher.has-short-circuit {
  border-color: #f87171;
  background: #fef2f2;
  box-shadow: 0 10px 25px -5px rgba(239, 68, 68, 0.3);
}

.risse-ai-launcher__icon-wrap {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: #ffedd5;
  color: #ea580c;
}

.risse-ai-launcher__sparkle {
  width: 18px;
  height: 18px;
  animation: pulse-glow 3s infinite;
}

.risse-ai-launcher__status-dot {
  position: absolute;
  top: -1px;
  right: -1px;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  border: 1.5px solid #ffffff;
}

.dot--green { background-color: #22c55e; }
.dot--amber { background-color: #f59e0b; }
.dot--red { background-color: #ef4444; animation: blink 1s infinite; }
.dot--idle { background-color: #94a3b8; }

.risse-ai-launcher__label-group {
  display: flex;
  flex-direction: column;
  text-align: left;
}

.risse-ai-launcher__title {
  font-size: 13px;
  font-weight: 700;
  color: #c2410c;
  letter-spacing: -0.01em;
  line-height: 1.1;
}

.risse-ai-launcher__sub {
  font-size: 10px;
  font-weight: 600;
  color: #9a3412;
  opacity: 0.85;
}

.risse-ai-launcher__rev-pill {
  font-size: 10px;
  font-weight: 700;
  color: #9a3412;
  background: #ffedd5;
  padding: 2px 7px;
  border-radius: 9999px;
}

/* ── 2. Floating Assistant Window ── */
.risse-ai-window {
  position: fixed;
  z-index: 1000;
  width: 400px;
  height: 580px;
  max-width: calc(100vw - 32px);
  max-height: calc(100vh - 32px);
  min-width: 340px;
  min-height: 420px;
  resize: both;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 20px;
  box-shadow: 0 25px 50px -12px rgba(15, 23, 42, 0.25), 0 0 0 1px rgba(0, 0, 0, 0.05);
}

.risse-ai-window.is-minimized {
  height: auto !important;
  min-height: unset;
  resize: none;
}

.risse-ai-container.is-embedded .risse-ai-launcher {
  position: absolute;
  bottom: 8px;
  right: 8px;
  z-index: 240;
}

.risse-ai-container.is-embedded .risse-ai-window {
  position: absolute;
  z-index: 350;
  max-width: calc(100% - 16px);
  max-height: calc(100% - 16px);
  min-width: 260px;
}

/* Header */
.risse-ai-window__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
  background: linear-gradient(180deg, #fffaf5 0%, #fff1e6 100%);
  border-bottom: 1px solid #fed7aa;
  cursor: grab;
  user-select: none;
}

.risse-ai-window__header:active {
  cursor: grabbing;
}

.risse-ai-window__header-info {
  display: flex;
  align-items: center;
  gap: 10px;
}

.risse-ai-avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: #ffedd5;
  border: 1px solid #fdba74;
}

.risse-ai-window__title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 700;
  color: #1e293b;
}

.risse-ai-tag {
  font-size: 9px;
  font-weight: 700;
  text-transform: uppercase;
  background: #ffedd5;
  color: #c2410c;
  padding: 1px 5px;
  border-radius: 4px;
}

.risse-ai-window__status {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: #64748b;
}

.status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}
.status-dot--success { background-color: #22c55e; }
.status-dot--warning { background-color: #f59e0b; }
.status-dot--danger { background-color: #ef4444; animation: blink 1s infinite; }
.status-dot--neutral { background-color: #94a3b8; }

.status-text {
  font-weight: 500;
}

.rev-badge {
  font-size: 10px;
  font-weight: 600;
  color: #9a3412;
  background: #fff;
  border: 1px solid #fdba74;
  padding: 0 4px;
  border-radius: 4px;
}

.risse-ai-window__controls {
  display: flex;
  align-items: center;
  gap: 4px;
}

.ctrl-btn {
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 4px 6px;
  font-size: 11px;
  font-weight: 600;
  color: #64748b;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.ctrl-btn:hover {
  background: #ffedd5;
  color: #c2410c;
}

.ctrl-btn--active {
  background: #ffedd5;
  color: #c2410c;
  border-color: #fdba74;
}

.ctrl-btn--close:hover {
  background: #fee2e2;
  color: #dc2626;
}

/* Body */
.risse-ai-window__body {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  background: #ffffff;
}

/* Diagnostic Drawer */
.risse-diagnostic-drawer {
  background: #fafafa;
  border-bottom: 1.5px solid #e2e8f0;
  padding: 10px 12px;
  max-height: 220px;
  overflow-y: auto;
}

.drawer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.drawer-header__title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  font-weight: 700;
  color: #334155;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.drawer-close {
  background: transparent;
  border: none;
  font-size: 12px;
  color: #94a3b8;
  cursor: pointer;
}

.diagnostic-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  margin-bottom: 8px;
}

.metric-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  padding: 6px 8px;
  display: flex;
  flex-direction: column;
}

.metric-label {
  font-size: 9px;
  text-transform: uppercase;
  color: #64748b;
  font-weight: 600;
}

.metric-val {
  font-size: 11px;
  font-weight: 700;
  color: #0f172a;
}

.diagnostic-banner {
  font-size: 11px;
  color: #334155;
  background: #f1f5f9;
  padding: 6px 8px;
  border-radius: 6px;
  margin-bottom: 6px;
}

.server-ack-banner {
  font-size: 10px;
  color: #047857;
  background: #ecfdf5;
  border: 1px solid #a7f3d0;
  padding: 4px 8px;
  border-radius: 4px;
  margin-bottom: 6px;
}

.json-inspector {
  background: #1e293b;
  border-radius: 6px;
  overflow: hidden;
}

.json-inspector__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 8px;
  background: #0f172a;
  color: #94a3b8;
  font-size: 10px;
}

.btn-copy-json {
  background: #334155;
  border: none;
  color: #f8fafc;
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 4px;
  cursor: pointer;
}

.btn-copy-json:hover {
  background: #475569;
}

.json-code {
  margin: 0;
  padding: 8px;
  font-size: 9.5px;
  line-height: 1.4;
  color: #38bdf8;
  max-height: 120px;
  overflow: auto;
  font-family: monospace;
}

/* Messages area */
.risse-ai-messages {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 14px 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  background: #fdfdfd;
}

.risse-msg {
  display: flex;
  gap: 8px;
  max-width: 90%;
}

.risse-msg--user {
  align-self: flex-end;
  flex-direction: row-reverse;
}

.risse-msg--assistant {
  align-self: flex-start;
}

.risse-msg__avatar {
  flex-shrink: 0;
  margin-top: 2px;
}

.risse-msg__content-wrap {
  display: flex;
  flex-direction: column;
}

.risse-msg__bubble {
  padding: 10px 14px;
  border-radius: 14px;
  font-size: 12.5px;
  line-height: 1.5;
  word-break: break-word;
}

.risse-msg--user .risse-msg__bubble {
  background: #f97316;
  color: #ffffff;
  border-bottom-right-radius: 2px;
}

.risse-msg--assistant .risse-msg__bubble {
  background: #f8fafc;
  color: #1e293b;
  border: 1px solid #e2e8f0;
  border-bottom-left-radius: 2px;
}

.risse-msg__circuit-badge {
  display: inline-block;
  font-size: 9.5px;
  font-weight: 700;
  color: #ea580c;
  background: #ffedd5;
  padding: 2px 6px;
  border-radius: 4px;
  margin-bottom: 6px;
}

.risse-msg__meta {
  display: flex;
  gap: 4px;
  font-size: 9px;
  color: #94a3b8;
  margin-top: 3px;
  padding: 0 4px;
}

.risse-msg--user .risse-msg__meta {
  justify-content: flex-end;
}

.risse-typing-cursor {
  display: inline-block;
  width: 6px;
  height: 13px;
  background: #f97316;
  margin-left: 3px;
  vertical-align: middle;
  animation: blink 0.8s infinite;
}

.risse-msg__bubble--typing {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 8px 12px;
}

.typing-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #f97316;
  animation: bounce 1.2s infinite ease-in-out;
}
.typing-dot:nth-child(2) { animation-delay: 0.2s; }
.typing-dot:nth-child(3) { animation-delay: 0.4s; }

.typing-text {
  font-size: 11px;
  color: #64748b;
  margin-left: 4px;
}

/* Quick Action Chips */
.risse-ai-quick-actions {
  display: flex;
  gap: 6px;
  padding: 6px 12px;
  overflow-x: auto;
  white-space: nowrap;
  background: #ffffff;
  border-top: 1px solid #f1f5f9;
}

.action-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 600;
  color: #475569;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 9999px;
  padding: 4px 10px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.action-pill:hover:not(:disabled) {
  background: #fff7ed;
  border-color: #fdba74;
  color: #c2410c;
  transform: translateY(-1px);
}

.action-pill:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Input Bar */
.risse-ai-input-bar {
  display: flex;
  align-items: flex-end;
  gap: 8px;
  padding: 8px 12px 12px;
  background: #ffffff;
  border-top: 1px solid #f1f5f9;
}

.risse-ai-textarea {
  flex: 1;
  resize: none;
  border: 1px solid #cbd5e1;
  border-radius: 12px;
  padding: 8px 12px;
  font-size: 12.5px;
  line-height: 1.4;
  color: #0f172a;
  background: #ffffff;
  outline: none;
  max-height: 120px;
  transition: border-color 0.15s ease;
}

.risse-ai-textarea:focus {
  border-color: #f97316;
  box-shadow: 0 0 0 2px rgba(249, 115, 22, 0.15);
}

.risse-ai-send-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: #f97316;
  color: #ffffff;
  border: none;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.15s ease;
}

.risse-ai-send-btn:hover:not(:disabled) {
  background: #ea580c;
  transform: scale(1.05);
}

.risse-ai-send-btn:disabled {
  background: #cbd5e1;
  cursor: not-allowed;
  transform: none;
}

/* Clear Highlights Header Button */
.ctrl-btn--clear-hl {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: #fef2f2 !important;
  color: #dc2626 !important;
  border: 1px solid #fca5a5 !important;
  border-radius: 9999px !important;
  padding: 2px 8px !important;
  font-size: 11px !important;
  font-weight: 600 !important;
  cursor: pointer;
  transition: all 0.15s ease;
}
.ctrl-btn--clear-hl:hover {
  background: #fee2e2 !important;
  border-color: #ef4444 !important;
  transform: scale(1.02);
}
.clear-hl-x {
  font-size: 10px;
}
.clear-hl-text {
  font-size: 10px;
  white-space: nowrap;
}

/* Visual Reference Chips within Messages */
.risse-msg__references {
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px dashed #e2e8f0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.references-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.references-title {
  font-size: 10.5px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #64748b;
}

.references-show-all-btn {
  font-size: 10px;
  font-weight: 600;
  color: #f97316;
  background: transparent;
  border: none;
  cursor: pointer;
  padding: 0;
  text-decoration: underline;
  transition: color 0.15s ease;
}
.references-show-all-btn:hover {
  color: #c2410c;
}

.references-list {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.risse-ref-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 8px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
  border: 1px solid transparent;
}
.risse-ref-chip:hover {
  transform: translateY(-1px);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08);
}

.risse-ref-chip--problem {
  background: #fef2f2;
  color: #b91c1c;
  border-color: #fca5a5;
}
.risse-ref-chip--problem:hover {
  background: #fee2e2;
  border-color: #ef4444;
}

.risse-ref-chip--information {
  background: #eff6ff;
  color: #1d4ed8;
  border-color: #bfdbfe;
}
.risse-ref-chip--information:hover {
  background: #dbeafe;
  border-color: #3b82f6;
}

.risse-ref-chip--solution {
  background: #f0fdf4;
  color: #15803d;
  border-color: #bbf7d0;
}
.risse-ref-chip--solution:hover {
  background: #dcfce7;
  border-color: #22c55e;
}

.chip-badge {
  font-size: 10px;
}

.chip-label {
  font-weight: 600;
}

/* Markdown formatting helpers */
:deep(.risse-code) {
  background: #f1f5f9;
  color: #c2410c;
  padding: 1px 4px;
  border-radius: 4px;
  font-family: monospace;
  font-size: 11px;
}

:deep(.risse-para-gap) {
  height: 6px;
}

/* Animations */
@keyframes pulse-glow {
  0%, 100% { opacity: 0.8; transform: scale(1); }
  50% { opacity: 1; transform: scale(1.1); }
}

@keyframes blink {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.3; }
}

@keyframes bounce {
  0%, 80%, 100% { transform: scale(0.6); }
  40% { transform: scale(1); }
}

.risse-pop-enter-active, .risse-pop-leave-active {
  transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
}
.risse-pop-enter-from, .risse-pop-leave-to {
  opacity: 0;
  transform: scale(0.85) translateY(10px);
}

.risse-window-slide-enter-active, .risse-window-slide-leave-active {
  transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
}
.risse-window-slide-enter-from, .risse-window-slide-leave-to {
  opacity: 0;
  transform: translateY(20px) scale(0.96);
}

.drawer-enter-active, .drawer-leave-active {
  transition: all 0.2s ease-out;
}
.drawer-enter-from, .drawer-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}
</style>
