// frontend/resources/js/engine/breadboard/circuitEngine.ts
// Scribby Do — Authoritative Electrical Circuit and Power Propagation Engine
//
// Pure TypeScript engine separated from Vue rendering.
// Implements:
// 1. Static breadboard group continuity
// 2. Dynamic wire connectivity
// 3. Component terminal attachments (Battery, Resistor, LED)
// 4. DC Power polarity propagation (+ and -)
// 5. Short-circuit detection
// 6. Series resistor & diode (LED) circuit loop evaluation
// 7. Yellow line connection identification for connected/powered groups

import type { JumperWire, PlacedComponent, NodeGroup, HoleId } from '../../types/breadboard/circuit';
import { getAllHoles, getHoleById } from './breadboardTopology.ts';

export interface CircuitEvaluation {
  isPowered: boolean;
  isShortCircuit: boolean;
  ledLit: boolean;
  ledBurnedOut: boolean;
  ledReversed: boolean;
  /** IDs of LEDs currently illuminated safely through a series resistor */
  litLedIds: Set<string>;
  /** IDs of LEDs wired directly across power without a series resistor */
  burnedOutLedIds: Set<string>;
  hasResistor: boolean;
  batteryConnected: boolean;
  batteryPosHole: HoleId | null;
  batteryNegHole: HoleId | null;
  /** Set of hole IDs that are at positive potential (+V) */
  positiveHoles: Set<HoleId>;
  /** Set of hole IDs that are at negative potential (GND) */
  negativeHoles: Set<HoleId>;
  /** Map from HoleId to polarity */
  holePolarity: Map<HoleId, 'positive' | 'negative'>;
  /** Group IDs that have at least one active wire or terminal connection */
  connectedGroups: Set<NodeGroup>;
  /**
   * Group IDs that must display the glowing YELLOW LINE:
   * Any group that has an active connection OR is energized with power!
   */
  yellowLineGroups: Set<NodeGroup>;
  diagnosticMessage: string;
}

// ── Graph Data Structure ───────────────────────────────────────────────────

class Graph {
  adj: Map<string, Set<string>> = new Map();

  addEdge(u: string, v: string) {
    if (!this.adj.has(u)) this.adj.set(u, new Set());
    if (!this.adj.has(v)) this.adj.set(v, new Set());
    this.adj.get(u)!.add(v);
    this.adj.get(v)!.add(u);
  }

  neighbors(u: string): Set<string> {
    return this.adj.get(u) || new Set();
  }

  /** Breadth-first search reachable nodes */
  reachable(start: string, blockedEdge?: [string, string]): Set<string> {
    const visited = new Set<string>();
    if (!this.adj.has(start)) return visited;

    const queue: string[] = [start];
    visited.add(start);

    while (queue.length > 0) {
      const u = queue.shift()!;
      for (const v of this.neighbors(u)) {
        if (blockedEdge) {
          if ((u === blockedEdge[0] && v === blockedEdge[1]) || (u === blockedEdge[1] && v === blockedEdge[0])) {
            continue;
          }
        }
        if (!visited.has(v)) {
          visited.add(v);
          queue.push(v);
        }
      }
    }

    return visited;
  }

  /** Shortest path between start and target avoiding any nodes in blocked */
  findPath(start: string, target: string, blocked?: Set<string>): string[] | null {
    if (blocked?.has(start) || blocked?.has(target)) return null;
    if (start === target) return [start];
    if (!this.adj.has(start)) return null;

    const visited = new Set<string>([start]);
    const parent = new Map<string, string>();
    const queue: string[] = [start];

    while (queue.length > 0) {
      const u = queue.shift()!;
      for (const v of this.neighbors(u)) {
        if (blocked?.has(v) || visited.has(v)) continue;
        visited.add(v);
        parent.set(v, u);
        if (v === target) {
          const path: string[] = [target];
          let cur: string | undefined = u;
          while (cur !== undefined) {
            path.push(cur);
            cur = parent.get(cur);
          }
          path.reverse();
          return path;
        }
        queue.push(v);
      }
    }

    return null;
  }
}

function collectDirectNet(directGraph: Graph, seed: string): Set<string> {
  const net = directGraph.reachable(seed);
  net.add(seed);
  return net;
}

function hasDisjointCircuitPaths(
  resistorGraph: Graph,
  directGraph: Graph,
  posHole: string,
  posSideTerminal: string,
  negSideTerminal: string,
  negHole: string,
  posNetDirect: Set<string>,
  negNetDirect: Set<string>
): boolean {
  const posTermNet = collectDirectNet(directGraph, posSideTerminal);
  const negTermNet = collectDirectNet(directGraph, negSideTerminal);

  if (posTermNet.has(negSideTerminal)) return false;

  const blockedPosPath = new Set<string>([...negNetDirect, ...negTermNet]);
  const pathPos = resistorGraph.findPath(posHole, posSideTerminal, blockedPosPath);
  if (pathPos) {
    const blockedForNeg = new Set<string>([...posNetDirect, ...posTermNet]);
    for (const node of pathPos) {
      for (const n of collectDirectNet(directGraph, node)) {
        blockedForNeg.add(n);
      }
    }
    if (resistorGraph.findPath(negSideTerminal, negHole, blockedForNeg)) {
      return true;
    }
  }

  const blockedNegPath = new Set<string>([...posNetDirect, ...posTermNet]);
  const pathNeg = resistorGraph.findPath(negSideTerminal, negHole, blockedNegPath);
  if (pathNeg) {
    const blockedForPos = new Set<string>([...negNetDirect, ...negTermNet]);
    for (const node of pathNeg) {
      for (const n of collectDirectNet(directGraph, node)) {
        blockedForPos.add(n);
      }
    }
    if (resistorGraph.findPath(posHole, posSideTerminal, blockedForPos)) {
      return true;
    }
  }

  return false;
}

/**
 * Builds the direct wire and breadboard continuity graph.
 * Does NOT bridge across components (resistor/LED) so we can evaluate them independently.
 */
function buildDirectContinuityGraph(wires: JumperWire[], components: PlacedComponent[]): {
  graph: Graph;
  activeHoles: Set<HoleId>;
  connectedGroups: Set<NodeGroup>;
} {
  const g = new Graph();
  const allHoles = getAllHoles();
  const activeHoles = new Set<HoleId>();
  const connectedGroups = new Set<NodeGroup>();

  // 1. Static internal breadboard continuity within groups
  // Group holes by nodeGroup
  const groupHoleMap = new Map<NodeGroup, HoleId[]>();
  for (const h of allHoles) {
    if (!groupHoleMap.has(h.nodeGroup)) groupHoleMap.set(h.nodeGroup, []);
    groupHoleMap.get(h.nodeGroup)!.push(h.id);
  }

  // Add internal connections within each group
  for (const ids of groupHoleMap.values()) {
    for (let i = 1; i < ids.length; i++) {
      g.addEdge(ids[0], ids[i]);
    }
  }

  // 2. Jumper wires
  for (const wire of wires) {
    if (wire.startHole && wire.endHole && wire.isConnected !== false) {
      g.addEdge(wire.startHole, wire.endHole);
      activeHoles.add(wire.startHole);
      activeHoles.add(wire.endHole);

      const h1 = getHoleById(wire.startHole);
      const h2 = getHoleById(wire.endHole);
      if (h1) connectedGroups.add(h1.nodeGroup);
      if (h2) connectedGroups.add(h2.nodeGroup);
    }
  }

  // 3. Battery terminal connections
  const battery = components.find(c => c.type === 'battery');
  if (battery) {
    const posHole = battery.terminals['positive'];
    const negHole = battery.terminals['negative'];
    if (posHole) {
      activeHoles.add(posHole);
      const h = getHoleById(posHole);
      if (h) connectedGroups.add(h.nodeGroup);
    }
    if (negHole) {
      activeHoles.add(negHole);
      const h = getHoleById(negHole);
      if (h) connectedGroups.add(h.nodeGroup);
    }
  }

  // 4. Component terminal connections (Resistor, LED, Push button)
  for (const comp of components) {
    if (comp.type === 'resistor' || comp.type === 'led' || comp.type === 'push-button') {
      for (const holeId of Object.values(comp.terminals)) {
        if (holeId) {
          activeHoles.add(holeId);
          const h = getHoleById(holeId);
          if (h) connectedGroups.add(h.nodeGroup);
        }
      }
    }

    // Push button internal continuity
    if (comp.type === 'push-button') {
      const t1_a = comp.terminals['t1_a'];
      const t1_b = comp.terminals['t1_b'];
      const t2_a = comp.terminals['t2_a'];
      const t2_b = comp.terminals['t2_b'];
      // Vertical internal leads are tied within switch frame
      if (t1_a && t1_b) g.addEdge(t1_a, t1_b);
      if (t2_a && t2_b) g.addEdge(t2_a, t2_b);
      // When pressed (default true if undefined), contact bridges column 1 to column 2
      if (comp.isPressed !== false) {
        const t1 = comp.terminals['t1'] || t1_a;
        const t2 = comp.terminals['t2'] || t2_a;
        if (t1 && t2) g.addEdge(t1, t2);
      }
    }
  }

  return { graph: g, activeHoles, connectedGroups };
}

/**
 * Authoritatively evaluate the circuit state.
 */
export function evaluateCircuit(
  components: PlacedComponent[],
  wires: JumperWire[]
): CircuitEvaluation {
  const { graph: directGraph, connectedGroups } = buildDirectContinuityGraph(wires, components);

  const battery = components.find(c => c.type === 'battery');
  let posHole = battery?.terminals['positive'] || null;
  let negHole = battery?.terminals['negative'] || null;

  if (!posHole) {
    const posWire = wires.find(w => w.startHole === 'battery:positive' || w.endHole === 'battery:positive');
    if (posWire) posHole = (posWire.startHole === 'battery:positive' ? posWire.endHole : posWire.startHole) as HoleId;
  }
  if (!negHole) {
    const negWire = wires.find(w => w.startHole === 'battery:negative' || w.endHole === 'battery:negative');
    if (negWire) negHole = (negWire.startHole === 'battery:negative' ? negWire.endHole : negWire.startHole) as HoleId;
  }
  const batteryConnected = Boolean(posHole && negHole);

  const positiveHoles = new Set<HoleId>();
  const negativeHoles = new Set<HoleId>();
  const holePolarity = new Map<HoleId, 'positive' | 'negative'>();
  const yellowLineGroups = new Set<NodeGroup>(connectedGroups);
  const litLedIds = new Set<string>();
  const burnedOutLedIds = new Set<string>();
  const reversedLedIds = new Set<string>();

  let isPowered = false;
  let isShortCircuit = false;
  let ledLit = false;
  let ledBurnedOut = false;
  let ledReversed = false;
  let hasResistor = false;
  let diagnosticMessage = 'Drag the breadboard and battery into your workspace to begin.';

  if (!battery) {
    diagnosticMessage = 'Drag the battery into your workspace to supply electrical power.';
    return {
      isPowered,
      isShortCircuit,
      ledLit,
      ledBurnedOut,
      ledReversed,
      litLedIds,
      burnedOutLedIds,
      hasResistor,
      batteryConnected,
      batteryPosHole: posHole,
      batteryNegHole: negHole,
      positiveHoles,
      negativeHoles,
      holePolarity,
      connectedGroups,
      yellowLineGroups,
      diagnosticMessage,
    };
  }

  if (!posHole || !negHole) {
    diagnosticMessage = 'Connect both the red (+) and black (–) leads of the battery to the breadboard power rails.';
    // If one terminal is connected, propagate its polarity
    if (posHole) {
      const posNet = directGraph.reachable(posHole);
      for (const id of posNet) {
        positiveHoles.add(id);
        holePolarity.set(id, 'positive');
        const h = getHoleById(id);
        if (h) yellowLineGroups.add(h.nodeGroup);
      }
    }
    if (negHole) {
      const negNet = directGraph.reachable(negHole);
      for (const id of negNet) {
        negativeHoles.add(id);
        holePolarity.set(id, 'negative');
        const h = getHoleById(id);
        if (h) yellowLineGroups.add(h.nodeGroup);
      }
    }

    return {
      isPowered,
      isShortCircuit,
      ledLit,
      ledBurnedOut,
      ledReversed,
      litLedIds,
      burnedOutLedIds,
      hasResistor,
      batteryConnected,
      batteryPosHole: posHole,
      batteryNegHole: negHole,
      positiveHoles,
      negativeHoles,
      holePolarity,
      connectedGroups,
      yellowLineGroups,
      diagnosticMessage,
    };
  }

  // ── 1. Check direct short circuit ──
  const posNetDirect = directGraph.reachable(posHole);
  if (posNetDirect.has(negHole)) {
    isShortCircuit = true;
    diagnosticMessage = '⚠️ Short circuit detected! Battery positive is directly connected to negative without a load. Disconnect immediately.';
    return {
      isPowered: false,
      isShortCircuit: true,
      ledLit: false,
      ledBurnedOut: false,
      ledReversed: false,
      litLedIds,
      burnedOutLedIds,
      hasResistor: false,
      batteryConnected: true,
      batteryPosHole: posHole,
      batteryNegHole: negHole,
      positiveHoles,
      negativeHoles,
      holePolarity,
      connectedGroups,
      yellowLineGroups,
      diagnosticMessage,
    };
  }

  // ── 2. Power propagation from Battery (+) and (-) ──
  isPowered = true;
  for (const id of posNetDirect) {
    positiveHoles.add(id);
    holePolarity.set(id, 'positive');
    const h = getHoleById(id);
    if (h) yellowLineGroups.add(h.nodeGroup);
  }

  const negNetDirect = directGraph.reachable(negHole);
  for (const id of negNetDirect) {
    negativeHoles.add(id);
    holePolarity.set(id, 'negative');
    const h = getHoleById(id);
    if (h) yellowLineGroups.add(h.nodeGroup);
  }

  // ── 3. Component Circuit Path Evaluation (All Resistors + All LEDs) ──
  const resistors = components.filter(c => c.type === 'resistor');
  const leds = components.filter(c => c.type === 'led');

  // Build full graph with all resistor bridges
  const resistorGraph = new Graph();
  for (const [u, nbrs] of directGraph.adj.entries()) {
    for (const v of nbrs) resistorGraph.addEdge(u, v);
  }
  for (const resistor of resistors) {
    const r1 = resistor.terminals['t1'] || null;
    const r2 = resistor.terminals['t2'] || null;
    if (r1 && r2) {
      resistorGraph.addEdge(r1, r2);
    }
  }

  let hasWiredLed = false;
  for (const led of leds) {
    const anode = led.terminals['anode'] || null;
    const cathode = led.terminals['cathode'] || null;
    if (!anode || !cathode) continue;
    hasWiredLed = true;

    if (posNetDirect.has(anode) && negNetDirect.has(cathode)) {
      burnedOutLedIds.add(led.id);
    } else if (
      hasDisjointCircuitPaths(
        resistorGraph,
        directGraph,
        posHole,
        anode,
        cathode,
        negHole,
        posNetDirect,
        negNetDirect
      )
    ) {
      litLedIds.add(led.id);
    } else if (
      (posNetDirect.has(cathode) && negNetDirect.has(anode)) ||
      hasDisjointCircuitPaths(
        resistorGraph,
        directGraph,
        posHole,
        cathode,
        anode,
        negHole,
        posNetDirect,
        negNetDirect
      )
    ) {
      reversedLedIds.add(led.id);
    }
  }

  ledLit = litLedIds.size > 0;
  ledBurnedOut = burnedOutLedIds.size > 0;
  ledReversed = reversedLedIds.size > 0;
  hasResistor = ledLit;

  if (leds.length === 0) {
    diagnosticMessage = '⚡ Breadboard is powered! Now drag an LED and resistor into your workspace to complete your circuit.';
  } else if (ledBurnedOut) {
    diagnosticMessage = '⚠️ Danger: High current! The LED is connected directly without a current-limiting resistor. Insert a resistor in series.';
  } else if (ledLit) {
    diagnosticMessage = '🌟 Outstanding! Current is flowing safely through the resistor and LED — your circuit is fully operational!';
  } else if (ledReversed) {
    diagnosticMessage = '⚡ Polarity check: LEDs only allow current in one direction (Anode + to Cathode –). Reverse your LED orientation.';
  } else if (!hasWiredLed) {
    diagnosticMessage = 'Place both legs of the LED into breadboard holes (Anode + and Cathode –).';
  } else {
    diagnosticMessage = 'Connect your wires to complete the loop from Battery (+) through Resistor and LED to Battery (–).';
  }

  // Also include any groups containing active component terminals in yellowLineGroups
  for (const comp of components) {
    for (const hId of Object.values(comp.terminals)) {
      if (hId) {
        const h = getHoleById(hId);
        if (h) yellowLineGroups.add(h.nodeGroup);
      }
    }
  }

  return {
    isPowered,
    isShortCircuit,
    ledLit,
    ledBurnedOut,
    ledReversed,
    litLedIds,
    burnedOutLedIds,
    hasResistor,
    batteryConnected,
    batteryPosHole: posHole,
    batteryNegHole: negHole,
    positiveHoles,
    negativeHoles,
    holePolarity,
    connectedGroups,
    yellowLineGroups,
    diagnosticMessage,
  };
}
