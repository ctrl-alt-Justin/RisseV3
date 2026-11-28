// frontend/resources/js/types/breadboard/circuit.ts
// Scribby Do — Breadboard Lab: Core circuit data types
// Designed for future Supabase persistence without schema changes

export type HoleId = string; // e.g. "t-a-1", "b-j-20", "pr-top-1-1"

export type NodeGroup = string; // electrical node identifier

export interface HoleDescriptor {
  id: HoleId;
  nodeGroup: NodeGroup;
  row: string;        // 'a'–'j', 'prt', 'prb', etc.
  col: number;        // 1–30
  section: 'top' | 'bottom' | 'power-top' | 'power-bottom';
  x: number;          // pixel coordinate within breadboard_1.png (3401×2760)
  y: number;
}

export type ComponentType =
  | 'breadboard'
  | 'battery'
  | 'wire'
  | 'red-wire'
  | 'black-wire'
  | 'resistor'
  | 'led'
  | 'push-button';

export type PinState = 'inactive' | 'active' | 'current' | 'disconnected' | 'disconnected-current';

export interface PlacedComponent {
  id: string;             // unique uuid
  type: ComponentType;
  x: number;              // canvas position
  y: number;
  width: number;
  height: number;
  rotation: number;       // degrees
  /** terminal hole assignments; keyed by terminal name */
  terminals: Record<string, HoleId | null>;
  /** for push-button: is it currently pressed */
  isPressed?: boolean;
  /** is the component mechanically slotted into breadboard holes */
  isSlotted?: boolean;
  /** board-relative coordinates when slotted onto breadboard */
  boardRelX?: number;
  boardRelY?: number;
  label?: string;
}

export interface JumperWire {
  id: string;
  color: string;
  startHole: HoleId | null;
  endHole: HoleId | null;
  /** SVG path data for in-workspace rendering */
  pathD?: string;
  /** whether both endpoints are connected to holes */
  isConnected: boolean;
  style?: 'solid' | 'dotted';
  curvature?: 'curved' | 'straight';
  thickness?: number;
  /** custom curve control point or offset from chord midpoint to adjust where wire is curved */
  curveOffset?: { x: number; y: number };
  controlPoint?: { x: number; y: number };
}

export interface CircuitState {
  version: 1;
  components: PlacedComponent[];
  wires: JumperWire[];
  /** map from nodeGroup → 'positive' | 'negative' | null */
  powerMap: Record<NodeGroup, 'positive' | 'negative' | null>;
}

export type GuideStep =
  | 'intro'
  | 'place-breadboard'
  | 'place-battery'
  | 'connect-positive'
  | 'connect-negative'
  | 'powered'
  | 'place-led'
  | 'connect-led'
  | 'led-lit'
  | 'free-explore';
