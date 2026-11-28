// frontend/resources/js/engine/breadboard/breadboardTopology.ts
// Scribby Do — Authoritative breadboard hole layout and electrical topology
//
// Breadboard image: breadboard_1.png — 3401 × 2760 px
// Verified physical layout:
//   20 columns (1 through 20)
//   Upper terminal strip: rows j, i, h, g, f (numbered 1–20)
//   Lower terminal strip: rows e, d, c, b, a (numbered 1–20)
//   Upper power rails: pt+ and pt- (each 20 holes across cols 1–20)
//   Lower power rails: pb+ and pb- (each 20 holes across cols 1–20)
//   Total visible holes: 20 cols × 14 rows = 280 holes

import type { HoleDescriptor, NodeGroup } from '../../types/breadboard/circuit';

// ── Verified pixel coordinates measured directly from breadboard_1.png (3401×2760) ──

// Exact X centers of columns 1 through 20
export const COL_X: number[] = [
  507,  642,  770,  891, 1012, // cols 1–5
  1135, 1270, 1398, 1519, 1640, // cols 6–10
  1763, 1898, 2026, 2147, 2268, // cols 11–15
  2391, 2526, 2654, 2775, 2896, // cols 16–20
];

// Exact Y centers of the 14 rows
export const ROW_Y: Record<string, number> = {
  // Top power rails (+ above, - below)
  'pt+': 212,
  'pt-': 343,

  // Upper terminal strip (j is top, f is nearest center trench)
  'j': 680,
  'i': 801,
  'h': 928,
  'g': 1050,
  'f': 1178,

  // Lower terminal strip (e is nearest center trench, a is bottom)
  'e': 1577,
  'd': 1698,
  'c': 1826,
  'b': 1948,
  'a': 2075,

  // Bottom power rails (+ above, - below)
  'pb+': 2418,
  'pb-': 2540,
};

export const NUM_COLS = 20;

export function terminalNodeId(section: 'top' | 'bottom', col: number): NodeGroup {
  return `term-${section}-col${col}`;
}

export function powerNodeId(rail: 'top-plus' | 'top-minus' | 'bot-plus' | 'bot-minus'): NodeGroup {
  return `power-${rail}`;
}

/** Build all 280 hole descriptors */
export function buildHoleDescriptors(): HoleDescriptor[] {
  const holes: HoleDescriptor[] = [];

  // 1. Top power rail (+) — cols 1..20
  for (let c = 1; c <= NUM_COLS; c++) {
    holes.push({
      id: `pt-plus-${c}`,
      nodeGroup: powerNodeId('top-plus'),
      row: 'pt+',
      col: c,
      section: 'power-top',
      x: COL_X[c - 1],
      y: ROW_Y['pt+'],
    });
  }

  // 2. Top power rail (-) — cols 1..20
  for (let c = 1; c <= NUM_COLS; c++) {
    holes.push({
      id: `pt-minus-${c}`,
      nodeGroup: powerNodeId('top-minus'),
      row: 'pt-',
      col: c,
      section: 'power-top',
      x: COL_X[c - 1],
      y: ROW_Y['pt-'],
    });
  }

  // 3. Upper terminal strip: rows j, i, h, g, f
  for (let c = 1; c <= NUM_COLS; c++) {
    for (const row of ['j', 'i', 'h', 'g', 'f']) {
      holes.push({
        id: `t-${row}-${c}`,
        nodeGroup: terminalNodeId('top', c),
        row,
        col: c,
        section: 'top',
        x: COL_X[c - 1],
        y: ROW_Y[row],
      });
    }
  }

  // 4. Lower terminal strip: rows e, d, c, b, a
  for (let c = 1; c <= NUM_COLS; c++) {
    for (const row of ['e', 'd', 'c', 'b', 'a']) {
      holes.push({
        id: `b-${row}-${c}`,
        nodeGroup: terminalNodeId('bottom', c),
        row,
        col: c,
        section: 'bottom',
        x: COL_X[c - 1],
        y: ROW_Y[row],
      });
    }
  }

  // 5. Bottom power rail (+) — cols 1..20
  for (let c = 1; c <= NUM_COLS; c++) {
    holes.push({
      id: `pb-plus-${c}`,
      nodeGroup: powerNodeId('bot-plus'),
      row: 'pb+',
      col: c,
      section: 'power-bottom',
      x: COL_X[c - 1],
      y: ROW_Y['pb+'],
    });
  }

  // 6. Bottom power rail (-) — cols 1..20
  for (let c = 1; c <= NUM_COLS; c++) {
    holes.push({
      id: `pb-minus-${c}`,
      nodeGroup: powerNodeId('bot-minus'),
      row: 'pb-',
      col: c,
      section: 'power-bottom',
      x: COL_X[c - 1],
      y: ROW_Y['pb-'],
    });
  }

  return holes;
}

let _holeCache: HoleDescriptor[] | null = null;
let _holeById: Map<string, HoleDescriptor> | null = null;

export function getAllHoles(): HoleDescriptor[] {
  if (!_holeCache) _holeCache = buildHoleDescriptors();
  return _holeCache;
}

export function getHoleById(id: string): HoleDescriptor | undefined {
  if (!_holeById) {
    _holeById = new Map();
    for (const h of getAllHoles()) _holeById.set(h.id, h);
  }
  return _holeById.get(id);
}

export function getConnectedHoles(holeId: string): HoleDescriptor[] {
  const hole = getHoleById(holeId);
  if (!hole) return [];
  return getAllHoles().filter(h => h.nodeGroup === hole.nodeGroup);
}

export const TOTAL_HOLES = 280; // 20 cols × 14 rows

// ── Group Geometry for Yellow Line Connections ─────────────────────────────

export interface GroupGeometry {
  nodeGroup: NodeGroup;
  type: 'rail' | 'strip';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  holes: HoleDescriptor[];
}

let _groupsCache: Map<NodeGroup, GroupGeometry> | null = null;

export function getAllGroupGeometries(): Map<NodeGroup, GroupGeometry> {
  if (_groupsCache) return _groupsCache;

  const holes = getAllHoles();
  const map = new Map<NodeGroup, GroupGeometry>();

  // 1. Rails
  const railDefs: Array<{ group: NodeGroup; rowKey: string }> = [
    { group: powerNodeId('top-plus'), rowKey: 'pt+' },
    { group: powerNodeId('top-minus'), rowKey: 'pt-' },
    { group: powerNodeId('bot-plus'), rowKey: 'pb+' },
    { group: powerNodeId('bot-minus'), rowKey: 'pb-' },
  ];

  for (const r of railDefs) {
    const rHoles = holes.filter(h => h.nodeGroup === r.group);
    map.set(r.group, {
      nodeGroup: r.group,
      type: 'rail',
      x1: COL_X[0],
      y1: ROW_Y[r.rowKey],
      x2: COL_X[NUM_COLS - 1],
      y2: ROW_Y[r.rowKey],
      holes: rHoles,
    });
  }

  // 2. Terminal strips: upper (cols 1..20)
  for (let c = 1; c <= NUM_COLS; c++) {
    const group = terminalNodeId('top', c);
    const sHoles = holes.filter(h => h.nodeGroup === group);
    map.set(group, {
      nodeGroup: group,
      type: 'strip',
      x1: COL_X[c - 1],
      y1: ROW_Y['j'],
      x2: COL_X[c - 1],
      y2: ROW_Y['f'],
      holes: sHoles,
    });
  }

  // 3. Terminal strips: lower (cols 1..20)
  for (let c = 1; c <= NUM_COLS; c++) {
    const group = terminalNodeId('bottom', c);
    const sHoles = holes.filter(h => h.nodeGroup === group);
    map.set(group, {
      nodeGroup: group,
      type: 'strip',
      x1: COL_X[c - 1],
      y1: ROW_Y['e'],
      x2: COL_X[c - 1],
      y2: ROW_Y['a'],
      holes: sHoles,
    });
  }

  _groupsCache = map;
  return map;
}

export function getGroupGeometry(nodeGroup: NodeGroup): GroupGeometry | undefined {
  return getAllGroupGeometries().get(nodeGroup);
}

/** Find nearest hole given image coordinates (3401x2760 space) */
export function findNearestHole(imgX: number, imgY: number, maxDist: number = 80): HoleDescriptor | null {
  const holes = getAllHoles();
  let best: HoleDescriptor | null = null;
  let minDistSq = maxDist * maxDist;

  for (const h of holes) {
    const dx = h.x - imgX;
    const dy = h.y - imgY;
    const dSq = dx * dx + dy * dy;
    if (dSq < minDistSq) {
      minDistSq = dSq;
      best = h;
    }
  }

  return best;
}
