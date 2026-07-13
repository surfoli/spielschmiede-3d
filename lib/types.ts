// Spielschmiede 3D — gemeinsames Datenmodell für Editor, Runtime und KI.
// Die Szene ist reines JSON: Editor (React), Spiel-Runtime (public/runtime.js)
// und der KI-Assistent sprechen alle dieses Format.

export type Vec3 = [number, number, number];

export type Role =
  | "player"
  | "block"
  | "enemy"
  | "collectible"
  | "goal"
  | "checkpoint"
  | "key"
  | "door"
  | "hazard"
  | "decor"
  | "light"
  | "sign";

export type Shape =
  | "box"
  | "sphere"
  | "cylinder"
  | "cone"
  | "ramp"
  | "torus"
  | "capsule";

export type BehaviorType = "patrol" | "rotate" | "follow" | "bob" | "shooter" | "bounce";

export interface Behavior {
  type: BehaviorType;
  axis?: "x" | "y" | "z";
  dist?: number; // patrol: Strecke in Metern
  speed?: number; // patrol/follow: m/s · rotate: Grad/s · bob: Zyklen/s
  height?: number; // bob: Amplitude
  range?: number; // follow: Sichtweite
  cooldown?: number; // shooter: Sekunden zwischen Schüssen
  strength?: number; // bounce: Abwurf-Tempo m/s
}

export interface Entity {
  id: string;
  name: string;
  role: Role;
  shape: Shape;
  pos: Vec3;
  rot: Vec3; // Grad
  scale: Vec3; // Meter (Basisformen sind 1×1×1)
  color: string;
  emissive?: number; // 0..1 Eigenleuchten
  opacity?: number; // 0..1
  metalness?: number;
  roughness?: number;
  physics: "static" | "none"; // static = kollidierbar
  behaviors: Behavior[];
  points?: number; // collectible
  text?: string; // sign
  light?: { intensity: number; distance: number };
  // nur für role "player":
  speed?: number; // Laufgeschwindigkeit m/s
  jump?: number; // Sprunghöhe in Metern
  doubleJump?: boolean;
}

export interface Settings {
  title: string;
  instructions: string;
  skyColor: string;
  horizonColor: string;
  fog: number; // 0..1
  ground: boolean;
  groundColor: string;
  groundSize: number;
  gravity: number; // m/s²
  view: "third" | "first";
  winCondition: "goal" | "collectAll" | "score" | "none";
  winScore: number;
  lives: number;
  deathY: number;
  timeLimit: number; // Sekunden, 0 = aus
}

export interface Scene {
  version: 1;
  settings: Settings;
  entities: Entity[];
}

// ---------------------------------------------------------------------------

export function id(): string {
  return "e" + Math.random().toString(36).slice(2, 9);
}

export const DEFAULT_SETTINGS: Settings = {
  title: "Neues Spiel",
  instructions: "Sammle Münzen und erreiche das Ziel!",
  skyColor: "#7ec8ff",
  horizonColor: "#dff1ff",
  fog: 0.15,
  ground: true,
  groundColor: "#6fbf63",
  groundSize: 300,
  gravity: 22,
  view: "third",
  winCondition: "goal",
  winScore: 100,
  lives: 3,
  deathY: -25,
  timeLimit: 0,
};

export function normalizeEntity(e: Partial<Entity>): Entity {
  const role = (e.role ?? "block") as Role;
  return {
    id: e.id || id(),
    name: e.name || roleLabel(role),
    role,
    shape: (e.shape ?? defaultShapeFor(role)) as Shape,
    pos: fixVec(e.pos, [0, 0.5, 0]),
    rot: fixVec(e.rot, [0, 0, 0]),
    scale: fixVec(e.scale, [1, 1, 1]),
    color: typeof e.color === "string" ? e.color : defaultColorFor(role),
    emissive: e.emissive,
    opacity: e.opacity,
    metalness: e.metalness,
    roughness: e.roughness,
    physics: e.physics === "none" ? "none" : defaultPhysicsFor(role),
    behaviors: Array.isArray(e.behaviors) ? e.behaviors.filter(Boolean) : [],
    points: e.points,
    text: e.text,
    light: e.light,
    speed: e.speed,
    jump: e.jump,
    doubleJump: e.doubleJump,
  };
}

function fixVec(v: unknown, fallback: Vec3): Vec3 {
  if (Array.isArray(v) && v.length >= 3 && v.every((n) => typeof n === "number" && isFinite(n))) {
    return [v[0], v[1], v[2]];
  }
  return [...fallback];
}

export function normalizeScene(
  s: { settings?: Partial<Settings>; entities?: Partial<Entity>[] } | null | undefined
): Scene {
  const settings = { ...DEFAULT_SETTINGS, ...(s?.settings ?? {}) };
  const entities = Array.isArray(s?.entities) ? s!.entities!.map(normalizeEntity) : [];
  return { version: 1, settings, entities };
}

export function defaultShapeFor(role: Role): Shape {
  switch (role) {
    case "player": return "capsule";
    case "enemy": return "sphere";
    case "collectible": return "cylinder";
    case "goal": return "torus";
    case "checkpoint": return "cylinder";
    case "key": return "torus";
    case "door": return "box";
    case "light": return "sphere";
    case "sign": return "box";
    case "decor": return "cone";
    default: return "box";
  }
}

export function defaultColorFor(role: Role): string {
  switch (role) {
    case "player": return "#ff8a3d";
    case "enemy": return "#c73e5e";
    case "collectible": return "#ffd23e";
    case "goal": return "#7df0c0";
    case "checkpoint": return "#67d98b";
    case "key": return "#ffd23e";
    case "door": return "#8a6a48";
    case "hazard": return "#ff4d2e";
    case "light": return "#ffe9b0";
    case "sign": return "#8a6f4d";
    case "decor": return "#9ad0f0";
    default: return "#b9c0cc";
  }
}

export function defaultPhysicsFor(role: Role): "static" | "none" {
  switch (role) {
    case "collectible":
    case "goal":
    case "checkpoint":
    case "key":
    case "light":
    case "decor":
      return "none";
    case "player":
      return "none";
    default:
      return "static";
  }
}

export function roleLabel(role: Role): string {
  return {
    player: "Spieler",
    block: "Block",
    enemy: "Gegner",
    collectible: "Münze",
    goal: "Ziel",
    checkpoint: "Checkpoint",
    key: "Schlüssel",
    door: "Tür",
    hazard: "Gefahr",
    decor: "Deko",
    light: "Licht",
    sign: "Schild",
  }[role];
}

export function shapeLabel(shape: Shape): string {
  return {
    box: "Quader",
    sphere: "Kugel",
    cylinder: "Zylinder",
    cone: "Kegel",
    ramp: "Rampe",
    torus: "Ring",
    capsule: "Kapsel",
  }[shape];
}

// --- Verhalten: Metadaten fürs Inspector-UI --------------------------------

export interface BehaviorFieldMeta {
  key: keyof Behavior;
  label: string;
  min: number;
  max: number;
  step: number;
  isAxis?: boolean;
}

export const BEHAVIOR_META: Record<BehaviorType, { label: string; hint: string; defaults: Behavior; fields: BehaviorFieldMeta[] }> = {
  patrol: {
    label: "Patrouille",
    hint: "Bewegt sich hin und her — auch als fahrende Plattform.",
    defaults: { type: "patrol", axis: "x", dist: 4, speed: 1 },
    fields: [
      { key: "axis", label: "Achse", min: 0, max: 0, step: 0, isAxis: true },
      { key: "dist", label: "Strecke", min: 0.5, max: 60, step: 0.5 },
      { key: "speed", label: "Tempo", min: 0.1, max: 12, step: 0.1 },
    ],
  },
  rotate: {
    label: "Drehen",
    hint: "Rotiert dauerhaft — z. B. rotierende Hindernis-Balken.",
    defaults: { type: "rotate", axis: "y", speed: 90 },
    fields: [
      { key: "axis", label: "Achse", min: 0, max: 0, step: 0, isAxis: true },
      { key: "speed", label: "Grad/s", min: -720, max: 720, step: 5 },
    ],
  },
  follow: {
    label: "Verfolgen",
    hint: "Jagt den Spieler, sobald er in Sichtweite kommt.",
    defaults: { type: "follow", speed: 3, range: 18 },
    fields: [
      { key: "speed", label: "Tempo", min: 0.5, max: 15, step: 0.5 },
      { key: "range", label: "Sichtweite", min: 2, max: 100, step: 1 },
    ],
  },
  bob: {
    label: "Schweben",
    hint: "Schwebt sanft auf und ab.",
    defaults: { type: "bob", height: 0.5, speed: 1 },
    fields: [
      { key: "height", label: "Höhe", min: 0.1, max: 10, step: 0.1 },
      { key: "speed", label: "Tempo", min: 0.1, max: 5, step: 0.1 },
    ],
  },
  shooter: {
    label: "Schießen",
    hint: "Spieler feuert mit Linksklick / Taste F Geschosse.",
    defaults: { type: "shooter", cooldown: 0.3, speed: 30 },
    fields: [
      { key: "cooldown", label: "Feuerrate (s)", min: 0.05, max: 3, step: 0.05 },
      { key: "speed", label: "Tempo", min: 5, max: 80, step: 1 },
    ],
  },
  bounce: {
    label: "Sprungfeld",
    hint: "Katapultiert den Spieler beim Landen nach oben.",
    defaults: { type: "bounce", strength: 14 },
    fields: [
      { key: "strength", label: "Stärke", min: 4, max: 30, step: 1 },
    ],
  },
};

// --- Palette ---------------------------------------------------------------

export interface PaletteItem {
  key: string;
  label: string;
  icon: string;
  make: () => Partial<Entity>;
}

export const PALETTE: PaletteItem[] = [
  { key: "block", label: "Block", icon: "▦", make: () => ({ role: "block", shape: "box", scale: [2, 1, 2], color: "#b9c0cc" }) },
  { key: "platform", label: "Plattform", icon: "▬", make: () => ({ role: "block", shape: "box", scale: [4, 0.5, 4], color: "#8fa3bd" }) },
  { key: "ramp", label: "Rampe", icon: "◢", make: () => ({ role: "block", shape: "ramp", scale: [3, 1.5, 4], color: "#a58f6f" }) },
  { key: "bouncepad", label: "Sprungfeld", icon: "⤒", make: () => ({ role: "block", shape: "box", scale: [2.5, 0.4, 2.5], color: "#67d98b", emissive: 0.35, behaviors: [{ type: "bounce", strength: 14 }] }) },
  { key: "pillar", label: "Säule", icon: "▯", make: () => ({ role: "block", shape: "cylinder", scale: [1, 4, 1], color: "#cbc4b4" }) },
  { key: "ball", label: "Kugel", icon: "●", make: () => ({ role: "decor", shape: "sphere", scale: [1.4, 1.4, 1.4], color: "#9ad0f0", physics: "static" }) },
  { key: "coin", label: "Münze", icon: "◉", make: () => ({ role: "collectible", shape: "cylinder", scale: [0.8, 0.12, 0.8], rot: [90, 0, 0], color: "#ffd23e", emissive: 0.45, points: 10, behaviors: [{ type: "rotate", axis: "y", speed: 120 }] }) },
  { key: "enemy", label: "Gegner", icon: "☠", make: () => ({ role: "enemy", shape: "sphere", scale: [1.1, 1.1, 1.1], color: "#c73e5e", behaviors: [{ type: "patrol", axis: "x", dist: 4, speed: 1.5 }] }) },
  { key: "hunter", label: "Jäger", icon: "👁", make: () => ({ role: "enemy", shape: "sphere", scale: [1.2, 1.2, 1.2], color: "#7a2f8f", behaviors: [{ type: "follow", speed: 3.2, range: 16 }] }) },
  { key: "hazard", label: "Lava", icon: "▲", make: () => ({ role: "hazard", shape: "box", scale: [3, 0.3, 3], color: "#ff4d2e", emissive: 0.5 }) },
  { key: "spinner", label: "Dreh-Falle", icon: "✕", make: () => ({ role: "hazard", shape: "box", scale: [6, 0.4, 0.4], color: "#ff4d2e", emissive: 0.4, behaviors: [{ type: "rotate", axis: "y", speed: 120 }] }) },
  { key: "goal", label: "Ziel-Portal", icon: "◎", make: () => ({ role: "goal", shape: "torus", scale: [2.4, 2.4, 2.4], color: "#7df0c0", emissive: 0.8, behaviors: [{ type: "rotate", axis: "y", speed: 40 }] }) },
  { key: "checkpoint", label: "Checkpoint", icon: "🚩", make: () => ({ role: "checkpoint", shape: "cylinder", scale: [0.9, 2.2, 0.9], color: "#67d98b", emissive: 0.2 }) },
  { key: "keyitem", label: "Schlüssel", icon: "🔑", make: () => ({ role: "key", shape: "torus", scale: [0.7, 0.7, 0.7], color: "#ffd23e", emissive: 0.5, behaviors: [{ type: "rotate", axis: "y", speed: 90 }, { type: "bob", height: 0.25, speed: 0.8 }] }) },
  { key: "door", label: "Tür", icon: "🚪", make: () => ({ role: "door", shape: "box", scale: [3, 3.5, 0.4], color: "#8a6a48" }) },
  { key: "light", label: "Licht", icon: "✦", make: () => ({ role: "light", shape: "sphere", scale: [0.4, 0.4, 0.4], color: "#ffe9b0", emissive: 1, light: { intensity: 40, distance: 18 } }) },
  { key: "sign", label: "Schild", icon: "🪧", make: () => ({ role: "sign", shape: "box", scale: [2.4, 1.4, 0.15], color: "#8a6f4d", text: "Hallo!" }) },
  { key: "crystal", label: "Kristall", icon: "◆", make: () => ({ role: "decor", shape: "cone", scale: [0.8, 1.8, 0.8], color: "#8be0ff", emissive: 0.5, opacity: 0.9, behaviors: [{ type: "bob", height: 0.3, speed: 0.7 }] }) },
  { key: "tree", label: "Baum", icon: "▲", make: () => ({ role: "decor", shape: "cone", scale: [2.2, 3.5, 2.2], color: "#3f8f4f", physics: "static" }) },
  { key: "player", label: "Spieler", icon: "☺", make: () => ({ role: "player", shape: "capsule", scale: [0.8, 1.8, 0.8], pos: [0, 1, 0], color: "#ff8a3d", speed: 8, jump: 2.4 }) },
];

declare global {
  interface Window {
    // wird von public/runtime.js gesetzt
    Schmiede3D: any; // eslint-disable-line @typescript-eslint/no-explicit-any
  }
}
