// frontend/resources/js/engine/breadboard/componentSlotting.ts
// Scribby Do — Component Breadboard Hole Slotting & Mechanical Alignment
//
// Computes exact canvas bounding boxes, scaling, and terminal hole assignments
// so that component pins and leads physically slot directly into breadboard holes.

import { COL_X, ROW_Y, getHoleById, NUM_COLS } from './breadboardTopology.ts';
import type { HoleId, PlacedComponent } from '../../types/breadboard/circuit.ts';

export const BREADBOARD_IMG_W = 3401;
export const BREADBOARD_IMG_H = 2760;
export const BREADBOARD_ASPECT = BREADBOARD_IMG_W / BREADBOARD_IMG_H;
export const MIN_BOARD_SCALE = 0.45;
export const MAX_BOARD_SCALE = 1.8;
export const MIN_BOARD_VISIBLE_PX = 80;

export type ResizeCorner = 'nw' | 'ne' | 'sw' | 'se';

export interface BoardUserTransform {
  scale: number;
  offsetXRatio: number;
  offsetYRatio: number;
}

export interface SlottedPlacement {
  x: number;
  y: number;
  width: number;
  height: number;
  terminals: Record<string, HoleId | null>;
  isSlotted: boolean;
  boardRelX: number;
  boardRelY: number;
}

export interface BoardBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Convert image space coordinate to canvas display coordinate */
export function imgToCanvas(
  imgX: number,
  imgY: number,
  board: BoardBounds
): { x: number; y: number } {
  const scaleX = board.width / BREADBOARD_IMG_W;
  const scaleY = board.height / BREADBOARD_IMG_H;
  return {
    x: board.x + imgX * scaleX,
    y: board.y + imgY * scaleY,
  };
}

/** Convert canvas coordinate to image space coordinate */
export function canvasToImg(
  canvasX: number,
  canvasY: number,
  board: BoardBounds
): { x: number; y: number } {
  const scaleX = BREADBOARD_IMG_W / board.width;
  const scaleY = BREADBOARD_IMG_H / board.height;
  return {
    x: (canvasX - board.x) * scaleX,
    y: (canvasY - board.y) * scaleY,
  };
}

/** Find closest column pair (c1, c2 = c1 + 1) for a component centered at imgX */
export function findClosestColPair(imgX: number): number {
  let bestCol = 1;
  let minDiff = Infinity;
  for (let c = 1; c < NUM_COLS; c++) {
    const midX = (COL_X[c - 1] + COL_X[c]) / 2;
    const diff = Math.abs(midX - imgX);
    if (diff < minDiff) {
      minDiff = diff;
      bestCol = c;
    }
  }
  return bestCol;
}

/** Find closest single column index (1..20) for a given image X */
export function findClosestCol(imgX: number): number {
  let closestCol = 1;
  let minDiff = Infinity;
  for (let c = 1; c <= NUM_COLS; c++) {
    const diff = Math.abs(COL_X[c - 1] - imgX);
    if (diff < minDiff) {
      minDiff = diff;
      closestCol = c;
    }
  }
  return closestCol;
}

/**
 * Slot a Push Button across 4 breadboard holes:
 * Columns c1 and c2 (c2 = c1 + 1), spanning rows rowTop and rowBot.
 * In push-button.png (322 x 408):
 * - Top-Left pin tip: (44, 6)
 * - Top-Right pin tip: (278, 6)
 * - Bottom-Left pin tip: (44, 404)
 * - Bottom-Right pin tip: (278, 404)
 * Pin horizontal span: 278 - 44 = 234 px (0.7267 of 322)
 * Pin vertical span: 404 - 6 = 398 px (0.9755 of 408)
 */
export function slotPushButton(
  canvasCenterX: number,
  canvasCenterY: number,
  board: BoardBounds
): SlottedPlacement | null {
  const imgPt = canvasToImg(canvasCenterX, canvasCenterY, board);

  // Column pair (c1, c2)
  const c1 = findClosestColPair(imgPt.x);
  const c2 = c1 + 1;

  // Determine row configuration based on authoritative ROW_Y coordinates:
  // Upper strip: j (680), i (801), h (928), g (1050), f (1178)
  // Center trench: ~1377
  // Lower strip: e (1577), d (1698), c (1826), b (1948), a (2075)
  let rowTop: string;
  let rowBot: string;
  let prefixTop: 't' | 'b' = 't';
  let prefixBot: 't' | 'b' = 't';

  if (imgPt.y < 865) {
    // Upper strip, high: j (680) to h (928) (spanning over i)
    rowTop = 'j';
    rowBot = 'h';
    prefixTop = 't';
    prefixBot = 't';
  } else if (imgPt.y < 990) {
    // Upper strip, mid-high: i (801) to g (1050) (spanning over h)
    rowTop = 'i';
    rowBot = 'g';
    prefixTop = 't';
    prefixBot = 't';
  } else if (imgPt.y < 1280) {
    // Upper strip, canonical (as in original screenshot media_1794938996494_f75ea584.jpg):
    // rows h (928) and f (1178) (spanning over row g at 1050)
    rowTop = 'h';
    rowBot = 'f';
    prefixTop = 't';
    prefixBot = 't';
  } else if (imgPt.y < 1480) {
    // Straddling center trench: row f (1178) to row e (1577)
    rowTop = 'f';
    rowBot = 'e';
    prefixTop = 't';
    prefixBot = 'b';
  } else if (imgPt.y < 1760) {
    // Lower strip, high: e (1577) to c (1826) (spanning over d)
    rowTop = 'e';
    rowBot = 'c';
    prefixTop = 'b';
    prefixBot = 'b';
  } else if (imgPt.y < 1887) {
    // Lower strip, mid: d (1698) to b (1948) (spanning over c)
    rowTop = 'd';
    rowBot = 'b';
    prefixTop = 'b';
    prefixBot = 'b';
  } else {
    // Lower strip, low: c (1826) to a (2075) (spanning over b)
    rowTop = 'c';
    rowBot = 'a';
    prefixTop = 'b';
    prefixBot = 'b';
  }

  const hTL = getHoleById(`${prefixTop}-${rowTop}-${c1}`);
  const hTR = getHoleById(`${prefixTop}-${rowTop}-${c2}`);
  const hBL = getHoleById(`${prefixBot}-${rowBot}-${c1}`);
  const hBR = getHoleById(`${prefixBot}-${rowBot}-${c2}`);

  if (!hTL || !hTR || !hBL || !hBR) return null;

  const tl = imgToCanvas(hTL.x, hTL.y, board);
  const tr = imgToCanvas(hTR.x, hTR.y, board);
  const bl = imgToCanvas(hBL.x, hBL.y, board);

  const PIN_SPAN_X = 278 - 44; // 234
  const PIN_SPAN_Y = 404 - 6;  // 398

  const width = (tr.x - tl.x) / (PIN_SPAN_X / 322);
  const height = (bl.y - tl.y) / (PIN_SPAN_Y / 408);
  const x = tl.x - (44 / 322) * width;
  const y = tl.y - (6 / 408) * height;

  return {
    x,
    y,
    width,
    height,
    terminals: {
      t1_a: hTL.id,
      t1_b: hBL.id,
      t2_a: hTR.id,
      t2_b: hBR.id,
      t1: hTL.id,
      t2: hTR.id,
    },
    isSlotted: true,
    boardRelX: x - board.x,
    boardRelY: y - board.y,
  };
}

/**
 * Slot an LED across 2 adjacent holes in the same row (c1 and c2 = c1 + 1)
 * Using led_pantay.png (187 x 385 — level legs):
 * - Anode leg tip: (53.5, 384)
 * - Cathode leg tip: (140.5, 384)
 * Leg horizontal span: 140.5 - 53.5 = 87 px
 */
export function slotLed(
  canvasCenterX: number,
  canvasBottomY: number,
  board: BoardBounds
): SlottedPlacement | null {
  const imgPt = canvasToImg(canvasCenterX, canvasBottomY, board);

  const c1 = findClosestColPair(imgPt.x);
  const c2 = c1 + 1;

  // Find closest row
  let closestRow = 'c';
  let minDiff = Infinity;
  for (const [rowKey, y] of Object.entries(ROW_Y)) {
    const diff = Math.abs(y - imgPt.y);
    if (diff < minDiff) {
      minDiff = diff;
      closestRow = rowKey;
    }
  }

  let hAnodeId: string;
  let hCathodeId: string;

  if (closestRow === 'pt+') {
    hAnodeId = `pt-plus-${c1}`;
    hCathodeId = `pt-plus-${c2}`;
  } else if (closestRow === 'pt-') {
    hAnodeId = `pt-minus-${c1}`;
    hCathodeId = `pt-minus-${c2}`;
  } else if (closestRow === 'pb+') {
    hAnodeId = `pb-plus-${c1}`;
    hCathodeId = `pb-plus-${c2}`;
  } else if (closestRow === 'pb-') {
    hAnodeId = `pb-minus-${c1}`;
    hCathodeId = `pb-minus-${c2}`;
  } else {
    const prefix = ['j', 'i', 'h', 'g', 'f'].includes(closestRow) ? 't' : 'b';
    hAnodeId = `${prefix}-${closestRow}-${c1}`;
    hCathodeId = `${prefix}-${closestRow}-${c2}`;
  }

  const hAnode = getHoleById(hAnodeId);
  const hCathode = getHoleById(hCathodeId);
  if (!hAnode || !hCathode) return null;

  const pt1 = imgToCanvas(hAnode.x, hAnode.y, board);
  const pt2 = imgToCanvas(hCathode.x, hCathode.y, board);

  const LEG_SPAN_X = 140.5 - 53.5; // 87
  const width = (pt2.x - pt1.x) / (LEG_SPAN_X / 187);
  const height = width * (385 / 187);
  const x = pt1.x - (53.5 / 187) * width;
  const y = pt1.y - (384 / 385) * height;

  return {
    x,
    y,
    width,
    height,
    terminals: {
      anode: hAnode.id,
      cathode: hCathode.id,
    },
    isSlotted: true,
    boardRelX: x - board.x,
    boardRelY: y - board.y,
  };
}

/**
 * Slot a Resistor across 2 holes in the same row spanning 4 columns
 * Using resistor.png (653 x 134):
 * - Left lead tip: (0, 115)
 * - Right lead tip: (652, 108.5)
 * Horizontal lead span: 652 px
 */
export function slotResistor(
  canvasCenterX: number,
  canvasCenterY: number,
  board: BoardBounds
): SlottedPlacement | null {
  const imgPt = canvasToImg(canvasCenterX, canvasCenterY, board);

  const SPAN = 4;
  // Center imgPt between c1 and c2
  const targetColMid = findClosestCol(imgPt.x);
  let c1 = Math.round(targetColMid - SPAN / 2);
  if (c1 < 1) c1 = 1;
  if (c1 > NUM_COLS - SPAN) c1 = NUM_COLS - SPAN;
  const c2 = c1 + SPAN;

  // Find closest row
  let closestRow = 'j';
  let minDiff = Infinity;
  for (const [rowKey, y] of Object.entries(ROW_Y)) {
    const diff = Math.abs(y - imgPt.y);
    if (diff < minDiff) {
      minDiff = diff;
      closestRow = rowKey;
    }
  }

  let h1Id: string;
  let h2Id: string;

  if (closestRow === 'pt+') {
    h1Id = `pt-plus-${c1}`;
    h2Id = `pt-plus-${c2}`;
  } else if (closestRow === 'pt-') {
    h1Id = `pt-minus-${c1}`;
    h2Id = `pt-minus-${c2}`;
  } else if (closestRow === 'pb+') {
    h1Id = `pb-plus-${c1}`;
    h2Id = `pb-plus-${c2}`;
  } else if (closestRow === 'pb-') {
    h1Id = `pb-minus-${c1}`;
    h2Id = `pb-minus-${c2}`;
  } else {
    const prefix = ['j', 'i', 'h', 'g', 'f'].includes(closestRow) ? 't' : 'b';
    h1Id = `${prefix}-${closestRow}-${c1}`;
    h2Id = `${prefix}-${closestRow}-${c2}`;
  }

  const h1 = getHoleById(h1Id);
  const h2 = getHoleById(h2Id);
  if (!h1 || !h2) return null;

  const pt1 = imgToCanvas(h1.x, h1.y, board);
  const pt2 = imgToCanvas(h2.x, h2.y, board);

  const LEAD_SPAN_X = 652;
  const width = (pt2.x - pt1.x) / (LEAD_SPAN_X / 653);
  const height = width * (134 / 653);
  const x = pt1.x;
  const y = pt1.y - (112 / 134) * height;

  return {
    x,
    y,
    width,
    height,
    terminals: {
      t1: h1.id,
      t2: h2.id,
    },
    isSlotted: true,
    boardRelX: x - board.x,
    boardRelY: y - board.y,
  };
}

/**
 * Attempts to slot any component onto the breadboard based on its drop coordinates.
 */
export function slotComponentOnBreadboard(
  type: string,
  canvasX: number,
  canvasY: number,
  board: BoardBounds
): SlottedPlacement | null {
  // Check if drop location is roughly over the breadboard bounds
  if (
    canvasX < board.x - 40 ||
    canvasX > board.x + board.width + 40 ||
    canvasY < board.y - 40 ||
    canvasY > board.y + board.height + 40
  ) {
    return null;
  }

  if (type === 'push-button') {
    return slotPushButton(canvasX, canvasY, board);
  }
  if (type === 'led') {
    return slotLed(canvasX, canvasY, board);
  }
  if (type === 'resistor') {
    return slotResistor(canvasX, canvasY, board);
  }

  return null;
}

/**
 * Recomputes exact canvas bounds for an already-slotted component from its
 * terminal hole assignments whenever the breadboard resizes or moves.
 */
export function reslotComponentForBoard(
  comp: PlacedComponent,
  board: BoardBounds,
  oldBoard?: BoardBounds | null
): PlacedComponent {
  if (!comp.isSlotted || comp.type === 'breadboard') {
    return comp;
  }

  if (comp.type === 'led') {
    const hAnode = comp.terminals['anode'] ? getHoleById(comp.terminals['anode']) : undefined;
    const hCathode = comp.terminals['cathode'] ? getHoleById(comp.terminals['cathode']) : undefined;
    if (hAnode && hCathode) {
      const pt1 = imgToCanvas(hAnode.x, hAnode.y, board);
      const pt2 = imgToCanvas(hCathode.x, hCathode.y, board);
      const LEG_SPAN_X = 140.5 - 53.5; // 87
      const span = Math.abs(pt2.x - pt1.x);
      if (span > 0) {
        const width = span / (LEG_SPAN_X / 187);
        const height = width * (385 / 187);
        const x = Math.min(pt1.x, pt2.x) - (53.5 / 187) * width;
        const y = pt1.y - (384 / 385) * height;
        return {
          ...comp,
          x,
          y,
          width,
          height,
          boardRelX: x - board.x,
          boardRelY: y - board.y,
        };
      }
    }
  } else if (comp.type === 'resistor') {
    const t1Id = comp.terminals['t1'];
    const t2Id = comp.terminals['t2'];
    const h1 = t1Id ? getHoleById(t1Id) : undefined;
    const h2 = t2Id ? getHoleById(t2Id) : undefined;
    if (h1 && h2) {
      const pt1 = imgToCanvas(h1.x, h1.y, board);
      const pt2 = imgToCanvas(h2.x, h2.y, board);
      const LEAD_SPAN_X = 652;
      const span = Math.abs(pt2.x - pt1.x);
      if (span > 0) {
        const width = span / (LEAD_SPAN_X / 653);
        const height = width * (134 / 653);
        const x = Math.min(pt1.x, pt2.x);
        const y = pt1.y - (112 / 134) * height;
        return {
          ...comp,
          x,
          y,
          width,
          height,
          boardRelX: x - board.x,
          boardRelY: y - board.y,
        };
      }
    }
  } else if (comp.type === 'push-button') {
    const tlId = comp.terminals['t1_a'] || comp.terminals['t1'];
    const trId = comp.terminals['t2_a'] || comp.terminals['t2'];
    const blId = comp.terminals['t1_b'];
    const hTL = tlId ? getHoleById(tlId) : undefined;
    const hTR = trId ? getHoleById(trId) : undefined;
    const hBL = blId ? getHoleById(blId) : undefined;
    if (hTL && hTR && hBL) {
      const tl = imgToCanvas(hTL.x, hTL.y, board);
      const tr = imgToCanvas(hTR.x, hTR.y, board);
      const bl = imgToCanvas(hBL.x, hBL.y, board);
      const PIN_SPAN_X = 278 - 44; // 234
      const PIN_SPAN_Y = 404 - 6;  // 398
      const spanX = Math.abs(tr.x - tl.x);
      const spanY = Math.abs(bl.y - tl.y);
      if (spanX > 0 && spanY > 0) {
        const width = spanX / (PIN_SPAN_X / 322);
        const height = spanY / (PIN_SPAN_Y / 408);
        const x = Math.min(tl.x, tr.x) - (44 / 322) * width;
        const y = Math.min(tl.y, bl.y) - (6 / 408) * height;
        return {
          ...comp,
          x,
          y,
          width,
          height,
          boardRelX: x - board.x,
          boardRelY: y - board.y,
        };
      }
    }
  }

  // Fallback proportional scaling if terminals are partial
  if (oldBoard && oldBoard.width > 0 && oldBoard.height > 0) {
    const scaleX = board.width / oldBoard.width;
    const scaleY = board.height / oldBoard.height;
    const prevRelX = comp.boardRelX ?? (comp.x - oldBoard.x);
    const prevRelY = comp.boardRelY ?? (comp.y - oldBoard.y);
    const nextRelX = prevRelX * scaleX;
    const nextRelY = prevRelY * scaleY;
    return {
      ...comp,
      x: board.x + nextRelX,
      y: board.y + nextRelY,
      width: comp.width * scaleX,
      height: comp.height * scaleY,
      boardRelX: nextRelX,
      boardRelY: nextRelY,
    };
  }

  return comp;
}

export function getAutoFitBreadboardBounds(
  canvasW: number,
  canvasH: number,
  isCompact: boolean
): BoardBounds {
  const maxWidthRatio = isCompact ? 0.86 : 0.90;
  let h = Math.round(canvasH * 0.76);
  let w = Math.round(h * BREADBOARD_ASPECT);

  if (w > canvasW * maxWidthRatio) {
    w = Math.round(canvasW * maxWidthRatio);
    h = Math.round(w / BREADBOARD_ASPECT);
  }

  const x = Math.round((canvasW - w) / 2);
  const y = Math.round((canvasH - h) / 2);

  return { x, y, width: w, height: h };
}

export function clampBreadboardBounds(
  bounds: BoardBounds,
  canvasW: number,
  canvasH: number,
  fitBounds: BoardBounds
): BoardBounds {
  const minW = Math.max(120, Math.round(fitBounds.width * MIN_BOARD_SCALE));
  const maxW = Math.max(minW, Math.round(fitBounds.width * MAX_BOARD_SCALE));
  const width = Math.max(minW, Math.min(maxW, Math.round(bounds.width)));
  const height = Math.round(width / BREADBOARD_ASPECT);

  const minX = MIN_BOARD_VISIBLE_PX - width;
  const maxX = canvasW - MIN_BOARD_VISIBLE_PX;
  const x = minX <= maxX
    ? Math.max(minX, Math.min(maxX, Math.round(bounds.x)))
    : Math.round((canvasW - width) / 2);

  const minY = MIN_BOARD_VISIBLE_PX - height;
  const maxY = canvasH - MIN_BOARD_VISIBLE_PX;
  const y = minY <= maxY
    ? Math.max(minY, Math.min(maxY, Math.round(bounds.y)))
    : Math.round((canvasH - height) / 2);

  return { x, y, width, height };
}

export function computeTransformedBreadboardBounds(
  canvasW: number,
  canvasH: number,
  isCompact: boolean,
  transform: BoardUserTransform
): BoardBounds {
  const fit = getAutoFitBreadboardBounds(canvasW, canvasH, isCompact);
  const clampedScale = Math.max(MIN_BOARD_SCALE, Math.min(MAX_BOARD_SCALE, transform.scale));
  const width = Math.round(fit.width * clampedScale);
  const height = Math.round(width / BREADBOARD_ASPECT);
  const x = Math.round((canvasW - width) / 2 + transform.offsetXRatio * canvasW);
  const y = Math.round((canvasH - height) / 2 + transform.offsetYRatio * canvasH);
  return clampBreadboardBounds({ x, y, width, height }, canvasW, canvasH, fit);
}

export function deriveUserTransformFromBounds(
  bounds: BoardBounds,
  canvasW: number,
  canvasH: number,
  fitBounds: BoardBounds
): BoardUserTransform {
  const rawScale = fitBounds.width > 0 ? bounds.width / fitBounds.width : 1;
  const scale = Math.max(MIN_BOARD_SCALE, Math.min(MAX_BOARD_SCALE, rawScale));
  const offsetXRatio = canvasW > 0 ? (bounds.x - (canvasW - bounds.width) / 2) / canvasW : 0;
  const offsetYRatio = canvasH > 0 ? (bounds.y - (canvasH - bounds.height) / 2) / canvasH : 0;
  return { scale, offsetXRatio, offsetYRatio };
}

export function zoomBreadboardAroundPoint(
  current: BoardBounds,
  targetScale: number,
  focal: { x: number; y: number },
  canvasW: number,
  canvasH: number,
  fitBounds: BoardBounds
): BoardBounds {
  const scale = Math.max(MIN_BOARD_SCALE, Math.min(MAX_BOARD_SCALE, targetScale));
  const nextW = Math.round(fitBounds.width * scale);
  const nextH = Math.round(nextW / BREADBOARD_ASPECT);
  const relX = current.width > 0 ? (focal.x - current.x) / current.width : 0.5;
  const relY = current.height > 0 ? (focal.y - current.y) / current.height : 0.5;
  const nextX = Math.round(focal.x - relX * nextW);
  const nextY = Math.round(focal.y - relY * nextH);
  return clampBreadboardBounds({ x: nextX, y: nextY, width: nextW, height: nextH }, canvasW, canvasH, fitBounds);
}

export function resizeBreadboardFromCorner(
  corner: ResizeCorner,
  targetWidth: number,
  anchorX: number,
  anchorY: number,
  canvasW: number,
  canvasH: number,
  fitBounds: BoardBounds
): BoardBounds {
  const minW = Math.max(120, Math.round(fitBounds.width * MIN_BOARD_SCALE));
  const maxW = Math.max(minW, Math.round(fitBounds.width * MAX_BOARD_SCALE));
  const width = Math.max(minW, Math.min(maxW, Math.round(targetWidth)));
  const height = Math.round(width / BREADBOARD_ASPECT);
  const x = corner === 'nw' || corner === 'sw' ? Math.round(anchorX - width) : Math.round(anchorX);
  const y = corner === 'nw' || corner === 'ne' ? Math.round(anchorY - height) : Math.round(anchorY);
  return clampBreadboardBounds({ x, y, width, height }, canvasW, canvasH, fitBounds);
}
