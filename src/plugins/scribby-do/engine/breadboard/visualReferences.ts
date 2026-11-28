// frontend/resources/js/engine/breadboard/visualReferences.ts
// Scribby Do — Structured RISSE AI Visual Circuit Highlighting
// Validates and maps AI-referenced circuit elements (holes, wires, components, terminals)
// to live board elements with role-based visual emphasis (problem: red, info: blue, solution: green).

import type { CircuitState } from '../../types/breadboard/circuit';
import { getHoleById } from './breadboardTopology.ts';

export type HighlightRole = 'problem' | 'information' | 'solution';

export interface VisualReference {
  type: 'hole' | 'wire' | 'component' | 'terminal';
  id?: string;             // hole ID, wire ID, or component ID
  componentId?: string;    // component ID if type === 'terminal'
  terminal?: string;       // terminal name (anode, cathode, t1, t2, positive, negative)
  role: HighlightRole;     // 'problem' (red), 'information' (blue), 'solution' (green)
  label?: string;          // Human-friendly label (e.g. 'Hole J5', 'Resistor Lead 1')
}

export interface ParsedAiResponse {
  message: string;
  visualReferences: VisualReference[];
  raw?: string;
}

export interface HighlightStyleConfig {
  strokeColor: string;
  fillColor: string;
  coreColor: string;
  glowShadow: string;
  badgeBg: string;
  badgeText: string;
  textColor: string;
}

export const ROLE_CONFIGS: Record<HighlightRole, HighlightStyleConfig> = {
  problem: {
    strokeColor: '#ef4444',
    fillColor: 'rgba(239, 68, 68, 0.25)',
    coreColor: '#dc2626',
    glowShadow: '0 0 14px rgba(239, 68, 68, 0.9), 0 0 4px #ef4444',
    badgeBg: '#ef4444',
    badgeText: '⚠️ Issue',
    textColor: '#ffffff',
  },
  information: {
    strokeColor: '#3b82f6',
    fillColor: 'rgba(59, 130, 246, 0.25)',
    coreColor: '#2563eb',
    glowShadow: '0 0 14px rgba(59, 130, 246, 0.9), 0 0 4px #3b82f6',
    badgeBg: '#3b82f6',
    badgeText: 'ℹ️ Check',
    textColor: '#ffffff',
  },
  solution: {
    strokeColor: '#22c55e',
    fillColor: 'rgba(34, 197, 94, 0.25)',
    coreColor: '#16a34a',
    glowShadow: '0 0 14px rgba(34, 197, 94, 0.9), 0 0 4px #22c55e',
    badgeBg: '#22c55e',
    badgeText: '✓ Connect Here',
    textColor: '#ffffff',
  },
};

/**
 * Normalize human or AI string variations to canonical HoleId.
 * e.g.: "t-f-7" -> "t-f-7"
 *       "f-7" or "F7" -> "t-f-7"
 *       "a-3" or "A3" -> "b-a-3"
 *       "pt-plus-1" -> "pt-plus-1"
 */
export function normalizeHoleId(rawId: string): string | null {
  if (!rawId || typeof rawId !== 'string') return null;
  const cleaned = rawId.trim().toLowerCase();

  // 1. Direct hit
  if (getHoleById(cleaned)) return cleaned;

  // 2. Format like "f7" or "f-7"
  const rowColMatch = cleaned.match(/^([a-j])[-_]?([0-9]{1,2})$/);
  if (rowColMatch) {
    const row = rowColMatch[1];
    const col = parseInt(rowColMatch[2], 10);
    if (col >= 1 && col <= 20) {
      const prefix = ['j', 'i', 'h', 'g', 'f'].includes(row) ? 't' : 'b';
      const candidate = `${prefix}-${row}-${col}`;
      if (getHoleById(candidate)) return candidate;
    }
  }

  // 3. Format like "pt+1" or "pt-plus-1" or "pb-1"
  if (cleaned.includes('pt') || cleaned.includes('pb') || cleaned.includes('rail')) {
    const railMatch = cleaned.match(/(pt|pb)[-_]?(plus|\+|minus|-)[-_]?([0-9]{1,2})/);
    if (railMatch) {
      const section = railMatch[1];
      const sign = railMatch[2] === '+' || railMatch[2] === 'plus' ? 'plus' : 'minus';
      const col = parseInt(railMatch[3], 10);
      const candidate = `${section}-${sign}-${col}`;
      if (getHoleById(candidate)) return candidate;
    }
  }

  return null;
}

/**
 * Validate every raw visual reference against the live circuit state.
 * Discards invented or nonexistent IDs to guarantee 100% ground-truth fidelity.
 */
export function validateVisualReferences(
  rawRefs: any[],
  circuit: CircuitState
): VisualReference[] {
  if (!Array.isArray(rawRefs)) return [];

  const validRefs: VisualReference[] = [];

  for (const item of rawRefs) {
    if (!item || typeof item !== 'object') continue;

    const role: HighlightRole =
      item.role === 'solution' || item.role === 'information' ? item.role : 'problem';

    const type = String(item.type || '').toLowerCase();

    // 1. Hole validation
    if (type === 'hole') {
      const rawHoleId = String(item.id || item.holeId || '').trim();
      if (!rawHoleId) continue;

      const isBatteryLead = rawHoleId.startsWith('battery:');
      const canonicalId = normalizeHoleId(rawHoleId);

      if (canonicalId) {
        const h = getHoleById(canonicalId);
        validRefs.push({
          type: 'hole',
          id: canonicalId,
          role,
          label: item.label || (h ? `Hole ${h.row.toUpperCase()}${h.col}` : canonicalId),
        });
      } else if (isBatteryLead) {
        validRefs.push({
          type: 'hole',
          id: rawHoleId,
          role,
          label: item.label || (rawHoleId.includes('positive') ? 'Battery Positive Lead' : 'Battery Negative Lead'),
        });
      }
      continue;
    }

    // 2. Wire validation
    if (type === 'wire') {
      const wireId = String(item.id || item.wireId || '').trim();
      if (!wireId) continue;

      // Direct match
      let matchingWire = circuit.wires.find(w => w.id === wireId);
      // Fallback: match by wire color if exact ID was not returned (e.g. "red" or "black")
      if (!matchingWire) {
        const colorMatches = circuit.wires.filter(
          w => w.color.toLowerCase() === wireId.toLowerCase()
        );
        if (colorMatches.length === 1) {
          matchingWire = colorMatches[0];
        }
      }

      if (matchingWire) {
        validRefs.push({
          type: 'wire',
          id: matchingWire.id,
          role,
          label: item.label || `${matchingWire.color === 'red' ? 'Red' : matchingWire.color === 'black' ? 'Black' : matchingWire.color} Wire`,
        });
      }
      continue;
    }

    // 3. Component validation
    if (type === 'component') {
      const compId = String(item.id || item.componentId || '').trim();
      if (!compId) continue;

      // Direct ID match or by component type
      let matchingComp = circuit.components.find(
        c => c.id === compId || c.type === compId.toLowerCase()
      );
      if (!matchingComp) {
        const typeMatches = circuit.components.filter(
          c => c.type === compId.toLowerCase()
        );
        if (typeMatches.length === 1) {
          matchingComp = typeMatches[0];
        }
      }

      if (matchingComp) {
        validRefs.push({
          type: 'component',
          id: matchingComp.id,
          role,
          label: item.label || matchingComp.type.toUpperCase(),
        });
      }
      continue;
    }

    // 4. Terminal validation
    if (type === 'terminal') {
      const compId = String(item.componentId || item.id || '').trim();
      const terminalName = String(item.terminal || item.name || '').trim().toLowerCase();
      if (!terminalName) continue;

      // Find component
      let matchingComp = circuit.components.find(
        c => c.id === compId || c.type === compId.toLowerCase()
      );
      if (!matchingComp) {
        const typeMatches = circuit.components.filter(
          c => c.type === compId.toLowerCase()
        );
        if (typeMatches.length === 1) matchingComp = typeMatches[0];
      }

      if (matchingComp) {
        validRefs.push({
          type: 'terminal',
          componentId: matchingComp.id,
          terminal: terminalName,
          role,
          label: item.label || `${matchingComp.type.toUpperCase()} (${terminalName})`,
        });
      }
      continue;
    }
  }

  return validRefs;
}

/**
 * Robustly parses AI response content into a user-facing message and structured visual references.
 * Supports:
 * - Pure JSON: { "message": "...", "visualReferences": [...] }
 * - Markdown fenced JSON: ```json { "message": "...", "visualReferences": [...] } ```
 * - Hybrid format (plain text + embedded JSON block)
 * - Progressive streaming parsing (stripping outer JSON syntax while text arrives)
 */
export function parseAiResponseContent(rawContent: string): ParsedAiResponse {
  if (!rawContent || typeof rawContent !== 'string') {
    return { message: '', visualReferences: [] };
  }

  const trimmed = rawContent.trim();

  // Try parsing pure JSON or Markdown fenced JSON
  let jsonString = trimmed;
  if (trimmed.startsWith('```json')) {
    jsonString = trimmed.replace(/^```json\s*/, '').replace(/\s*```$/, '');
  } else if (trimmed.startsWith('```')) {
    jsonString = trimmed.replace(/^```\s*/, '').replace(/\s*```$/, '');
  }

  try {
    const parsed = JSON.parse(jsonString);
    if (parsed && typeof parsed === 'object') {
      const msg = typeof parsed.message === 'string' ? parsed.message : '';
      const refs = Array.isArray(parsed.visualReferences) ? parsed.visualReferences : [];
      if (msg || refs.length > 0) {
        return {
          message: msg || rawContent,
          visualReferences: refs,
          raw: rawContent,
        };
      }
    }
  } catch {
    // Incomplete stream or non-JSON
  }

  // Check if string contains an embedded JSON block: ```json ... ``` or { "visualReferences": ... }
  const jsonBlockMatch = rawContent.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
  if (jsonBlockMatch) {
    try {
      const parsedBlock = JSON.parse(jsonBlockMatch[1]);
      if (parsedBlock && Array.isArray(parsedBlock.visualReferences)) {
        const cleanedMessage = rawContent.replace(jsonBlockMatch[0], '').trim();
        return {
          message: parsedBlock.message || cleanedMessage,
          visualReferences: parsedBlock.visualReferences,
          raw: rawContent,
        };
      }
    } catch {
      // Continue with the streaming or plain-text response.
    }
  }

  // Progressive streaming handler: if text starts with {"message":"...
  if (trimmed.startsWith('{') && trimmed.includes('"message"')) {
    const msgMatch = trimmed.match(/"message"\s*:\s*"((?:[^"\\]|\\.)*)/);
    if (msgMatch) {
      try {
        const decodedMsg = JSON.parse(`"${msgMatch[1]}"`);
        return {
          message: decodedMsg,
          visualReferences: [],
          raw: rawContent,
        };
      } catch {
        return {
          message: msgMatch[1],
          visualReferences: [],
          raw: rawContent,
        };
      }
    }
  }

  // Default: raw plain text
  return {
    message: rawContent,
    visualReferences: [],
    raw: rawContent,
  };
}

/** Check if a hole has an active highlight */
export function getHoleHighlight(
  holeId: string,
  references: VisualReference[]
): VisualReference | null {
  if (!references || references.length === 0) return null;
  return references.find(r => r.type === 'hole' && r.id === holeId) || null;
}

/** Check if a wire has an active highlight */
export function getWireHighlight(
  wireId: string,
  references: VisualReference[]
): VisualReference | null {
  if (!references || references.length === 0) return null;
  return references.find(r => r.type === 'wire' && r.id === wireId) || null;
}

/** Check if a component has an active highlight */
export function getComponentHighlight(
  compId: string,
  references: VisualReference[]
): VisualReference | null {
  if (!references || references.length === 0) return null;
  return references.find(r => r.type === 'component' && r.id === compId) || null;
}

/** Check if a specific terminal has an active highlight */
export function getTerminalHighlight(
  compId: string,
  terminalName: string,
  references: VisualReference[]
): VisualReference | null {
  if (!references || references.length === 0) return null;
  return (
    references.find(
      r =>
        r.type === 'terminal' &&
        r.componentId === compId &&
        r.terminal === terminalName
    ) || null
  );
}
