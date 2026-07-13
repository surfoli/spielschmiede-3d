import { Entity, Scene, normalizeEntity, normalizeScene } from "./types";

// Kurzhelfer: Entity aus Teil-Angaben bauen
function E(over: Partial<Entity>): Entity {
  return normalizeEntity(over);
}

function coin(x: number, y: number, z: number): Entity {
  return E({
    role: "collectible", shape: "cylinder", name: "Münze",
    pos: [x, y, z], rot: [90, 0, 0], scale: [0.8, 0.12, 0.8],
    color: "#ffd23e", emissive: 0.45, points: 10,
    behaviors: [{ type: "rotate", axis: "y", speed: 120 }],
  });
}

// ---------------------------------------------------------------------------
// 1) Himmelsstürmer — klassisches 3D-Jump'n'Run
// ---------------------------------------------------------------------------
function platformer(): Scene {
  const ents: Entity[] = [
    E({ role: "player", name: "Spieler", pos: [0, 1, 8], scale: [0.8, 1.8, 0.8], color: "#ff8a3d", speed: 8, jump: 2.4 }),
    E({ role: "sign", name: "Willkommen", pos: [3, 1.2, 8], rot: [0, -20, 0], scale: [3, 1.6, 0.15], text: "Spring zum Portal! ⇧" }),

    // Aufstieg aus schwebenden Plattformen
    E({ role: "block", name: "Plattform 1", shape: "box", pos: [0, 1.2, 0], scale: [4, 0.6, 4], color: "#8fa3bd" }),
    E({ role: "block", name: "Plattform 2", shape: "box", pos: [-6, 2.4, -3], scale: [3.4, 0.6, 3.4], color: "#8fa3bd" }),
    E({ role: "block", name: "Plattform 3", shape: "box", pos: [-11, 3.6, -8], scale: [3, 0.6, 3], color: "#8fa3bd" }),
    E({ role: "block", name: "Fahrende Plattform", shape: "box", pos: [-6, 4.4, -14], scale: [3, 0.5, 3], color: "#c9a26a", behaviors: [{ type: "patrol", axis: "x", dist: 7, speed: 2 }] }),
    E({ role: "block", name: "Plattform 4", shape: "box", pos: [4, 5.4, -14], scale: [3, 0.6, 3], color: "#8fa3bd" }),
    E({ role: "block", name: "Wachturm-Deck", shape: "box", pos: [10, 6.6, -8], scale: [7, 0.7, 7], color: "#97b08a" }),
    E({ role: "block", name: "Turmsockel", shape: "cylinder", pos: [10, 3.2, -8], scale: [2, 6.4, 2], color: "#7d848f" }),
    E({ role: "block", name: "Gipfel", shape: "box", pos: [10, 9.2, 0], scale: [5, 0.7, 5], color: "#b7a06a" }),
    E({ role: "block", name: "Rampe", shape: "ramp", pos: [10, 7.6, -4.2], scale: [3, 1.4, 3.4], color: "#a58f6f" }),

    // Münzen entlang des Wegs
    coin(0, 2.4, 0), coin(-6, 3.6, -3), coin(-11, 4.8, -8),
    coin(-3, 5.6, -14), coin(4, 6.6, -14), coin(10, 7.8, -8), coin(10, 10.4, 0),

    // Gefahren & Gegner
    E({ role: "hazard", name: "Dreh-Falle", shape: "box", pos: [10, 7.4, -8], scale: [6.4, 0.35, 0.35], color: "#ff4d2e", emissive: 0.4, behaviors: [{ type: "rotate", axis: "y", speed: 110 }] }),
    E({ role: "enemy", name: "Patrouillen-Gegner", pos: [0, 2.0, 0.6], scale: [1.05, 1.05, 1.05], color: "#c73e5e", behaviors: [{ type: "patrol", axis: "x", dist: 2.4, speed: 1.4 }] }),
    E({ role: "enemy", name: "Wächter", pos: [10, 7.6, -5.5], scale: [1.15, 1.15, 1.15], color: "#7a2f8f", behaviors: [{ type: "follow", speed: 2.6, range: 8 }] }),

    // Ziel
    E({ role: "goal", name: "Ziel-Portal", shape: "torus", pos: [10, 11.3, 0], scale: [2.6, 2.6, 2.6], color: "#7df0c0", emissive: 0.85, behaviors: [{ type: "rotate", axis: "y", speed: 45 }] }),

    // Deko
    E({ role: "decor", name: "Baum", shape: "cone", pos: [8, 1.7, 12], scale: [2.4, 3.4, 2.4], color: "#3f8f4f", physics: "static" }),
    E({ role: "decor", name: "Baum", shape: "cone", pos: [-9, 1.7, 10], scale: [2, 3, 2], color: "#4a9c5a", physics: "static" }),
    E({ role: "decor", name: "Kristall", shape: "cone", pos: [-4, 1.4, 4], scale: [0.7, 1.6, 0.7], color: "#8be0ff", emissive: 0.5, opacity: 0.9, behaviors: [{ type: "bob", height: 0.3, speed: 0.7 }] }),
    E({ role: "decor", name: "Wolkenball", shape: "sphere", pos: [-2, 12, -22], scale: [5, 2.2, 3.4], color: "#ffffff", opacity: 0.85, physics: "none", behaviors: [{ type: "bob", height: 0.6, speed: 0.25 }] }),
  ];
  return normalizeScene({
    settings: {
      title: "Himmelsstürmer",
      instructions: "WASD laufen · Leertaste springen · Maus schauen — sammle Münzen und erreiche das Portal!",
      skyColor: "#6fb9ff", horizonColor: "#dff1ff", fog: 0.12,
      ground: true, groundColor: "#6fbf63", groundSize: 300,
      gravity: 22, view: "third", winCondition: "goal", winScore: 100, lives: 3, deathY: -25,
    },
    entities: ents,
  });
}

// ---------------------------------------------------------------------------
// 2) Kristall-Labyrinth — First-Person-Dungeon
// ---------------------------------------------------------------------------
function maze(): Scene {
  const W = (x: number, z: number, sx: number, sz: number, name = "Mauer"): Entity =>
    E({ role: "block", name, shape: "box", pos: [x, 1.6, z], scale: [sx, 3.2, sz], color: "#4b5068", roughness: 0.95 });

  const ents: Entity[] = [
    E({ role: "player", name: "Spieler", pos: [0, 1, 13], scale: [0.8, 1.8, 0.8], color: "#ff8a3d", speed: 6.5, jump: 1.4 }),

    // Außenmauern (26×26)
    W(0, -13, 27, 1), W(0, 13, 27, 1), W(-13, 0, 1, 27), W(13, 0, 1, 27),
    // Innenmauern
    W(-6, 8, 1, 9), W(6, 8, 1, 9), W(0, 4, 9, 1),
    W(-9, 0, 7, 1), W(9, 0, 7, 1), W(0, -2, 1, 5),
    W(-5, -6, 1, 7), W(5, -6, 1, 7), W(0, -9, 5, 1),

    // Münzen (alle sammeln = Sieg)
    coin(-9.5, 1.2, 9.5), coin(9.5, 1.2, 9.5), coin(0, 1.2, 6.5),
    coin(-10, 1.2, -3), coin(10, 1.2, -3), coin(-2.5, 1.2, -6),
    coin(2.5, 1.2, -6), coin(0, 1.2, -11),

    // Jäger im Dunkeln
    E({ role: "enemy", name: "Schatten", pos: [-9, 1.1, -9], scale: [1.15, 1.15, 1.15], color: "#5e2f8f", emissive: 0.25, behaviors: [{ type: "follow", speed: 2.6, range: 11 }] }),
    E({ role: "enemy", name: "Schatten", pos: [9, 1.1, 4], scale: [1.15, 1.15, 1.15], color: "#5e2f8f", emissive: 0.25, behaviors: [{ type: "follow", speed: 2.2, range: 11 }] }),

    // Stimmung: Kristalle mit Licht
    E({ role: "light", name: "Kristall-Licht", shape: "cone", pos: [0, 1.3, 0], scale: [0.7, 1.6, 0.7], color: "#8be0ff", emissive: 1, light: { intensity: 30, distance: 14 }, behaviors: [{ type: "bob", height: 0.25, speed: 0.6 }] }),
    E({ role: "light", name: "Kristall-Licht", shape: "cone", pos: [-10.5, 1.3, 10.5], scale: [0.6, 1.4, 0.6], color: "#ffb35c", emissive: 1, light: { intensity: 26, distance: 12 } }),
    E({ role: "light", name: "Kristall-Licht", shape: "cone", pos: [10.5, 1.3, -10.5], scale: [0.6, 1.4, 0.6], color: "#ff6f91", emissive: 1, light: { intensity: 26, distance: 12 } }),

    E({ role: "sign", name: "Hinweis", pos: [0, 1.3, 11.4], scale: [2.6, 1.4, 0.15], text: "Sammle alle 8 Münzen!" }),
  ];
  return normalizeScene({
    settings: {
      title: "Kristall-Labyrinth",
      instructions: "Ego-Perspektive: WASD laufen, Maus schauen. Sammle alle Münzen — aber die Schatten jagen dich!",
      skyColor: "#14162a", horizonColor: "#232849", fog: 0.55,
      ground: true, groundColor: "#33364a", groundSize: 120,
      gravity: 22, view: "first", winCondition: "collectAll", winScore: 100, lives: 3, deathY: -25,
    },
    entities: ents,
  });
}

// ---------------------------------------------------------------------------
// 3) Glut-Arena — Shooter-Arena mit Punktejagd
// ---------------------------------------------------------------------------
function arena(): Scene {
  const pillar = (x: number, z: number): Entity =>
    E({ role: "block", name: "Säule", shape: "cylinder", pos: [x, 2, z], scale: [1.6, 4, 1.6], color: "#6e5a50", roughness: 0.9 });
  const lava = (x: number, z: number, s: number): Entity =>
    E({ role: "hazard", name: "Lava", shape: "box", pos: [x, 0.12, z], scale: [s, 0.25, s], color: "#ff4d2e", emissive: 0.7 });
  const foe = (x: number, z: number, speed: number): Entity =>
    E({ role: "enemy", name: "Glut-Dämon", pos: [x, 1.2, z], scale: [1.2, 1.2, 1.2], color: "#c73e5e", emissive: 0.2, behaviors: [{ type: "follow", speed, range: 45 }] });

  const ents: Entity[] = [
    E({ role: "player", name: "Spieler", pos: [0, 1, 0], scale: [0.8, 1.8, 0.8], color: "#ffb347", speed: 9, jump: 2.2, behaviors: [{ type: "shooter", cooldown: 0.25, speed: 34 }] }),
    pillar(-10, -10), pillar(10, -10), pillar(-10, 10), pillar(10, 10), pillar(0, -14), pillar(0, 14),
    lava(-16, 0, 6), lava(16, 0, 6), lava(0, 18, 7), lava(0, -18, 7),
    foe(-20, -20, 3.4), foe(20, -20, 3.8), foe(-20, 20, 4.2), foe(22, 18, 3.0), foe(0, -26, 4.6), foe(26, 0, 3.6),
    E({ role: "goal", name: "Sieges-Portal", shape: "torus", pos: [0, 30, 0], scale: [2, 2, 2], color: "#7df0c0", emissive: 0.9, physics: "none", behaviors: [{ type: "rotate", axis: "y", speed: 60 }] }),
    E({ role: "sign", name: "Regel", pos: [0, 1.4, 5], scale: [3.2, 1.5, 0.15], text: "600 Punkte = Sieg! (F = Feuer)" }),
    E({ role: "decor", name: "Glut-Kristall", shape: "cone", pos: [0, 6, 0], scale: [1, 2.4, 1], color: "#ff8a3d", emissive: 0.8, behaviors: [{ type: "bob", height: 0.8, speed: 0.5 }, { type: "rotate", axis: "y", speed: 60 }] }),
  ];
  return normalizeScene({
    settings: {
      title: "Glut-Arena",
      instructions: "Dämonen jagen dich! F oder Linksklick = feuern. 600 Punkte = Sieg.",
      skyColor: "#2e1630", horizonColor: "#ff7a3d", fog: 0.22,
      ground: true, groundColor: "#8a5a44", groundSize: 200,
      gravity: 22, view: "third", winCondition: "score", winScore: 600, lives: 5, deathY: -25,
    },
    entities: ents,
  });
}

// ---------------------------------------------------------------------------
// 4) Uhrwerk-Tempel — Parcours mit Zeitlimit, Schlüssel und Tor
// ---------------------------------------------------------------------------
function temple(): Scene {
  const platform = (name: string, x: number, y: number, z: number, sx: number, sz: number): Entity =>
    E({ role: "block", name, shape: "box", pos: [x, y, z], scale: [sx, 0.6, sz], color: "#a58f78", roughness: 0.88 });
  const lava = (name: string, x: number, z: number, sx: number, sz: number): Entity =>
    E({ role: "hazard", name, shape: "box", pos: [x, 0.15, z], scale: [sx, 0.3, sz], color: "#ff5a36", emissive: 0.6 });
  const bounce = (name: string, x: number, y: number, z: number): Entity =>
    E({ role: "block", name, shape: "box", pos: [x, y, z], scale: [2.5, 0.4, 2.5], color: "#67d98b", emissive: 0.35, behaviors: [{ type: "bounce", strength: 14 }] });

  const ents: Entity[] = [
    // Startbereich und erster Aufstieg
    E({ role: "player", name: "Spieler", pos: [0, 1, 14], scale: [0.8, 1.8, 0.8], color: "#ff9a4d", speed: 8, jump: 2.4 }),
    E({ role: "sign", name: "Tempel-Hinweis", pos: [3.2, 1.25, 13], rot: [0, -20, 0], scale: [3.4, 1.5, 0.15], color: "#72543d", text: "Schlüssel holen — Tor öffnen — Zeit läuft!" }),
    bounce("Sprungfeld zum Tempel", 0, 0.2, 9),
    platform("Tempel-Ebene", 0, 4.3, 4, 6, 6),
    E({ role: "checkpoint", name: "Erster Checkpoint", shape: "cylinder", pos: [-1.8, 5.7, 4.5], scale: [0.9, 2.2, 0.9], color: "#67d98b", emissive: 0.2 }),

    // Plattformweg über die Lava
    platform("Zahnrad-Plattform 1", 0, 4.3, -2, 4.5, 4),
    platform("Zahnrad-Plattform 2", 0, 4.3, -8, 4.5, 4),
    E({ role: "block", name: "Fahrende Zahnrad-Plattform", shape: "box", pos: [0, 4.25, -13], scale: [3.2, 0.5, 3.2], color: "#d0a25f", metalness: 0.25, behaviors: [{ type: "patrol", axis: "x", dist: 3, speed: 1.5 }] }),
    platform("Tor-Plattform", 0, 4.3, -20, 8, 8),
    lava("Lavafeld 1", 0, 1, 7, 4),
    lava("Lavafeld 2", 0, -5, 7, 3),
    lava("Lavafeld 3", 0, -12.5, 8, 6),

    // Seitlicher Schlüssel mit Wächter
    platform("Schlüssel-Plattform", 6.2, 4.3, -8, 4.5, 4.5),
    E({ role: "key", name: "Tempel-Schlüssel", shape: "torus", pos: [6.2, 5.8, -8.4], scale: [0.7, 0.7, 0.7], color: "#ffd23e", emissive: 0.5, behaviors: [{ type: "rotate", axis: "y", speed: 90 }, { type: "bob", height: 0.25, speed: 0.8 }] }),
    E({ role: "enemy", name: "Schlüssel-Wächter", pos: [6.2, 5.15, -6.9], scale: [1.05, 1.05, 1.05], color: "#9e3f66", behaviors: [{ type: "patrol", axis: "x", dist: 2.4, speed: 1.4 }] }),

    // Verschlossenes Tor und sicherer Rücksetzpunkt dahinter
    E({ role: "block", name: "Linke Torsäule", shape: "cylinder", pos: [-3, 6.3, -19], scale: [2.2, 4.6, 2.2], color: "#6f6173", roughness: 0.9 }),
    E({ role: "block", name: "Rechte Torsäule", shape: "cylinder", pos: [3, 6.3, -19], scale: [2.2, 4.6, 2.2], color: "#6f6173", roughness: 0.9 }),
    E({ role: "door", name: "Uhrwerk-Tor", shape: "box", pos: [0, 6.3, -19], scale: [3.6, 4, 0.4], color: "#8a6a48", metalness: 0.35 }),
    E({ role: "checkpoint", name: "Tor-Checkpoint", shape: "cylinder", pos: [2, 5.7, -22], scale: [0.9, 2.2, 0.9], color: "#67d98b", emissive: 0.2 }),

    // Doppel-Sprungfelder zum Uhrturm
    bounce("Turm-Sprungfeld 1", 0, 4.8, -23),
    platform("Obere Sprungstufe", 0, 8.2, -28, 5, 5),
    bounce("Turm-Sprungfeld 2", 0, 8.7, -29),
    E({ role: "block", name: "Turmsockel", shape: "cylinder", pos: [0, 6, -35], scale: [3.2, 12, 3.2], color: "#746979", roughness: 0.9 }),
    E({ role: "block", name: "Turm-Deck", shape: "box", pos: [0, 12.35, -35], scale: [7, 0.7, 7], color: "#b89b6a", metalness: 0.15 }),
    E({ role: "goal", name: "Zeit-Portal", shape: "torus", pos: [0, 14.2, -35], scale: [2.6, 2.6, 2.6], color: "#7df0c0", emissive: 0.85, behaviors: [{ type: "rotate", axis: "y", speed: 45 }] }),

    // Münzspur
    coin(0, 5.8, 3), coin(0, 5.8, -2), coin(0, 5.8, -7.5),
    coin(4.1, 5.8, -8), coin(6.2, 5.8, -10), coin(0, 5.8, -15.5),
    coin(0, 5.8, -21.5), coin(0, 9.7, -28), coin(0, 13.8, -34),

    // Kristalle, Lichter und ein Jäger im Startbereich
    E({ role: "decor", name: "Zeit-Kristall", shape: "cone", pos: [-4.2, 1.2, 10], scale: [0.8, 1.8, 0.8], color: "#8be0ff", emissive: 0.55, opacity: 0.9, behaviors: [{ type: "bob", height: 0.25, speed: 0.7 }] }),
    E({ role: "decor", name: "Zeit-Kristall", shape: "cone", pos: [3.2, 5.6, -3], scale: [0.7, 1.6, 0.7], color: "#d18bff", emissive: 0.55, opacity: 0.9, behaviors: [{ type: "bob", height: 0.25, speed: 0.6 }] }),
    E({ role: "decor", name: "Zeit-Kristall", shape: "cone", pos: [-2.4, 9.5, -28], scale: [0.8, 1.7, 0.8], color: "#ffb36b", emissive: 0.55, opacity: 0.9, behaviors: [{ type: "bob", height: 0.25, speed: 0.65 }] }),
    E({ role: "light", name: "Tor-Licht", shape: "sphere", pos: [0, 8.8, -18.5], scale: [0.45, 0.45, 0.45], color: "#ffb37c", emissive: 1, light: { intensity: 38, distance: 18 } }),
    E({ role: "light", name: "Turm-Licht", shape: "sphere", pos: [0, 15.5, -35], scale: [0.45, 0.45, 0.45], color: "#9de8ff", emissive: 1, light: { intensity: 42, distance: 20 } }),
    E({ role: "enemy", name: "Tempel-Jäger", pos: [-7, 1.1, 8], scale: [1.15, 1.15, 1.15], color: "#713d82", emissive: 0.2, behaviors: [{ type: "follow", speed: 2.8, range: 14 }] }),
  ];

  return normalizeScene({
    settings: {
      title: "Uhrwerk-Tempel",
      instructions: "Gegen die Uhr: Hol den Schlüssel, öffne das Tor und erreiche das Portal!",
      skyColor: "#3a2d52", horizonColor: "#ffb37c", fog: 0.18,
      ground: true, groundColor: "#7d6a55", groundSize: 260,
      gravity: 22, view: "third", winCondition: "goal", winScore: 100, lives: 3, deathY: -25, timeLimit: 150,
    },
    entities: ents,
  });
}

// ---------------------------------------------------------------------------
// 5) Leere Welt
// ---------------------------------------------------------------------------
function empty(): Scene {
  return normalizeScene({
    settings: {
      title: "Neues Spiel",
      instructions: "WASD laufen · Leertaste springen",
      winCondition: "none",
    },
    entities: [
      E({ role: "player", name: "Spieler", pos: [0, 1, 6], scale: [0.8, 1.8, 0.8], color: "#ff8a3d", speed: 8, jump: 2.4 }),
      E({ role: "block", name: "Block", shape: "box", pos: [0, 0.5, 0], scale: [2, 1, 2], color: "#b9c0cc" }),
      coin(0, 2, 0),
    ],
  });
}

export const TEMPLATES: { key: string; label: string; emoji: string; hint: string; make: () => Scene }[] = [
  { key: "platformer", label: "Himmelsstürmer", emoji: "⛰️", hint: "3D-Jump'n'Run mit Plattformen & Portal", make: platformer },
  { key: "maze", label: "Kristall-Labyrinth", emoji: "🌑", hint: "First-Person-Labyrinth mit Jägern", make: maze },
  { key: "arena", label: "Glut-Arena", emoji: "🔥", hint: "Shooter-Arena — 600 Punkte zum Sieg", make: arena },
  { key: "temple", label: "Uhrwerk-Tempel", emoji: "⏳", hint: "Zeitlimit, Schlüssel, Tür & Sprungfelder", make: temple },
  { key: "empty", label: "Leere Welt", emoji: "▫️", hint: "Nur Boden, Spieler und eine Münze", make: empty },
];

export function defaultScene(): Scene {
  return platformer();
}
