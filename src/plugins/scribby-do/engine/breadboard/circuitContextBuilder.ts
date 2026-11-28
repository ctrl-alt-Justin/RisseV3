// frontend/resources/js/engine/breadboard/circuitContextBuilder.ts
// Constructs structured, authoritative circuit context snapshots for RISSE AI assistant
// Compatible with both browser and Node.js environments

import type {
  PlacedComponent,
  JumperWire,
  HoleId,
} from '../../types/breadboard/circuit';
import type { CircuitEvaluation } from './circuitEngine';
import { getHoleById } from './breadboardTopology.ts';

export interface StructuredComponentSnapshot {
  id: string;
  type: string;
  label?: string;
  position: { x: number; y: number; width: number; height: number };
  isSlotted?: boolean;
  terminals: Record<string, { holeId: HoleId | null; friendlyLocation: string }>;
  polarity?: { positiveTerminal?: string; negativeTerminal?: string };
  state: {
    isLit?: boolean;
    isBurnedOut?: boolean;
    isPressed?: boolean;
    hasPowerConnection?: boolean;
    summary: string;
  };
}

export interface StructuredWireSnapshot {
  id: string;
  color: string;
  start: { endpoint: string | null; friendlyLocation: string };
  end: { endpoint: string | null; friendlyLocation: string };
  isConnected: boolean;
  style: string;
  curvature: string;
  thickness: number;
  description: string;
}

export interface CircuitContextSnapshot {
  schemaVersion: '1.0';
  revision: number;
  timestamp: string;
  breadboard: {
    boardId: string;
    totalHoles: number;
    columns: number;
    layout: {
      powerRails: {
        topPositive: string;
        topNegative: string;
        bottomPositive: string;
        bottomNegative: string;
      };
      upperTerminalRows: string[]; // j, i, h, g, f
      lowerTerminalRows: string[]; // e, d, c, b, a
    };
    internalRules: string;
  };
  components: StructuredComponentSnapshot[];
  wires: StructuredWireSnapshot[];
  electricalState: {
    batteryPresent: boolean;
    batteryConnected: boolean;
    isPowered: boolean;
    isShortCircuit: boolean;
    ledLit: boolean;
    ledBurnedOut: boolean;
    diagnosticMessage: string;
    positivePoweredHoles: string[];
    negativePoweredHoles: string[];
    connectedGroups: string[];
    summary: string;
  };
}

/** Translate hole ID into clear human-friendly description for students & AI */
export function formatHoleDescription(holeId: string | null): string {
  if (!holeId) return 'Not connected';
  if (holeId.startsWith('battery:')) {
    const term = holeId.split(':')[1];
    return `Battery ${term === 'positive' ? 'Positive (+) terminal' : 'Negative (–) terminal'}`;
  }
  if (holeId.startsWith('comp:')) {
    const parts = holeId.split(':');
    return `Component ${parts[1]} terminal ${parts[2]}`;
  }

  const h = getHoleById(holeId);
  if (!h) return holeId;

  if (h.section === 'power-top') {
    return `Top ${h.row === 'pt+' ? 'Positive Rail (+)' : 'Negative Rail (–)'}, Column ${h.col} [${holeId}]`;
  }
  if (h.section === 'power-bottom') {
    return `Bottom ${h.row === 'pb+' ? 'Positive Rail (+)' : 'Negative Rail (–)'}, Column ${h.col} [${holeId}]`;
  }
  if (h.section === 'top') {
    return `Upper Strip Row ${h.row.toUpperCase()}, Column ${h.col} [${holeId}]`;
  }
  if (h.section === 'bottom') {
    return `Lower Strip Row ${h.row.toUpperCase()}, Column ${h.col} [${holeId}]`;
  }

  return holeId;
}

/**
 * Build a structured, factual snapshot of the current circuit simulator state.
 * Authoritative source: circuitEngine evaluation and component definitions.
 */
export function buildCircuitContextSnapshot(
  components: PlacedComponent[],
  wires: JumperWire[],
  evaluation: CircuitEvaluation,
  revision: number = 1
): CircuitContextSnapshot {
  const battery = components.find(c => c.type === 'battery');

  // Format components
  const componentSnapshots: StructuredComponentSnapshot[] = components.map(c => {
    const termMap: Record<string, { holeId: HoleId | null; friendlyLocation: string }> = {};
    for (const [tName, hId] of Object.entries(c.terminals || {})) {
      termMap[tName] = {
        holeId: hId,
        friendlyLocation: formatHoleDescription(hId),
      };
    }

    let polarity: { positiveTerminal?: string; negativeTerminal?: string } | undefined = undefined;
    let stateSummary = 'Placed in workspace';

    if (c.type === 'battery') {
      polarity = { positiveTerminal: 'positive', negativeTerminal: 'negative' };
      const posH = c.terminals['positive'];
      const negH = c.terminals['negative'];
      if (posH && negH) {
        stateSummary = `Connected to breadboard: (+) at ${formatHoleDescription(posH)}, (–) at ${formatHoleDescription(negH)}`;
      } else if (posH) {
        stateSummary = `Partially connected: (+) at ${formatHoleDescription(posH)}, (–) unconnected`;
      } else if (negH) {
        stateSummary = `Partially connected: (–) at ${formatHoleDescription(negH)}, (+) unconnected`;
      } else {
        stateSummary = 'Placed on canvas but terminals are not plugged into breadboard holes';
      }
    } else if (c.type === 'led') {
      polarity = { positiveTerminal: 'anode', negativeTerminal: 'cathode' };
      const isLedLit = evaluation.litLedIds.has(c.id);
      const isLedBurnedOut = evaluation.burnedOutLedIds.has(c.id);
      if (isLedLit) {
        stateSummary = 'ILLUMINATED: Receiving correct DC voltage through current-limiting resistor';
      } else if (isLedBurnedOut) {
        stateSummary = 'BURNED OUT: Connected directly to battery voltage without a resistor in series';
      } else {
        const anode = c.terminals['anode'];
        const cathode = c.terminals['cathode'];
        if (anode || cathode) {
          stateSummary = `Inserted: Anode at ${formatHoleDescription(anode)}, Cathode at ${formatHoleDescription(cathode)}. Unpowered or incomplete circuit loop.`;
        } else {
          stateSummary = 'Free-floating on breadboard or canvas, not inserted into holes';
        }
      }
    } else if (c.type === 'resistor') {
      const t1 = c.terminals['t1'];
      const t2 = c.terminals['t2'];
      stateSummary = t1 && t2
        ? `Bridging ${formatHoleDescription(t1)} to ${formatHoleDescription(t2)}`
        : 'Not slotted across two holes';
    } else if (c.type === 'push-button') {
      stateSummary = c.isPressed !== false ? 'Pressed (Closed switch)' : 'Released (Open switch)';
    }

    return {
      id: c.id,
      type: c.type,
      label: c.label,
      position: { x: c.x, y: c.y, width: c.width, height: c.height },
      isSlotted: Boolean(c.isSlotted),
      terminals: termMap,
      polarity,
      state: {
        isLit: c.type === 'led' ? evaluation.litLedIds.has(c.id) : undefined,
        isBurnedOut: c.type === 'led' ? evaluation.burnedOutLedIds.has(c.id) : undefined,
        isPressed: c.type === 'push-button' ? c.isPressed !== false : undefined,
        hasPowerConnection: Object.values(c.terminals || {}).some(hId => hId && evaluation.holePolarity.has(hId)),
        summary: stateSummary,
      },
    };
  });

  // Format wires
  const wireSnapshots: StructuredWireSnapshot[] = wires.map(w => {
    const startLoc = formatHoleDescription(w.startHole);
    const endLoc = formatHoleDescription(w.endHole);
    const isConn = Boolean(w.startHole && w.endHole);

    return {
      id: w.id,
      color: w.color || 'red',
      start: { endpoint: w.startHole, friendlyLocation: startLoc },
      end: { endpoint: w.endHole, friendlyLocation: endLoc },
      isConnected: isConn,
      style: w.style || 'solid',
      curvature: w.curvature || 'curved',
      thickness: w.thickness || 5,
      description: isConn
        ? `${w.color || 'jumper'} wire connecting ${startLoc} to ${endLoc}`
        : `Dangling wire started at ${startLoc}`,
    };
  });

  // Electrical summary
  const posPoweredList = Array.from(evaluation.positiveHoles).slice(0, 40);
  const negPoweredList = Array.from(evaluation.negativeHoles).slice(0, 40);

  let electricalSummary = evaluation.diagnosticMessage;
  if (evaluation.isShortCircuit) {
    electricalSummary = 'CRITICAL: SHORT CIRCUIT ALERT! Battery positive and negative terminals are connected with 0 resistance.';
  } else if (evaluation.ledLit) {
    electricalSummary = 'OPERATIONAL: Complete, safe circuit loop. LED is glowing brightly.';
  } else if (!battery) {
    electricalSummary = 'No power source. Battery has not been placed in the workspace.';
  } else if (!evaluation.isPowered) {
    electricalSummary = 'Battery placed, but its terminals are not connected to the breadboard rails or components.';
  }

  return {
    schemaVersion: '1.0',
    revision,
    timestamp: new Date().toISOString(),
    breadboard: {
      boardId: 'breadboard-standard-280',
      totalHoles: 280,
      columns: 20,
      layout: {
        powerRails: {
          topPositive: 'pt-plus-1 through pt-plus-20 (connected horizontally)',
          topNegative: 'pt-minus-1 through pt-minus-20 (connected horizontally)',
          bottomPositive: 'pb-plus-1 through pb-plus-20 (connected horizontally)',
          bottomNegative: 'pb-minus-1 through pb-minus-20 (connected horizontally)',
        },
        upperTerminalRows: ['j', 'i', 'h', 'g', 'f'],
        lowerTerminalRows: ['e', 'd', 'c', 'b', 'a'],
      },
      internalRules:
        'Holes in rows j..f sharing the same column number are internally connected (5-hole strip). Holes in rows e..a sharing the same column number are internally connected (5-hole strip). The center trough separates rows f and e. Power rails connect horizontally across all 20 columns.',
    },
    components: componentSnapshots,
    wires: wireSnapshots,
    electricalState: {
      batteryPresent: Boolean(battery),
      batteryConnected: Boolean(evaluation.batteryConnected),
      isPowered: evaluation.isPowered,
      isShortCircuit: evaluation.isShortCircuit,
      ledLit: evaluation.ledLit,
      ledBurnedOut: evaluation.ledBurnedOut,
      diagnosticMessage: evaluation.diagnosticMessage,
      positivePoweredHoles: posPoweredList,
      negativePoweredHoles: negPoweredList,
      connectedGroups: Array.from(evaluation.connectedGroups),
      summary: electricalSummary,
    },
  };
}
