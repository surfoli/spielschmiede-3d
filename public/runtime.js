// ============================================================================
// Spielschmiede 3D — Runtime (Editor-Viewport + Spiel-Engine)
// ES-Modul, importiert "three" über eine Import-Map.
// Wird 1:1 in exportierte HTML-Spiele eingebettet — daher keine weiteren
// Abhängigkeiten und keine Build-Schritte.
// ============================================================================
import * as THREE from "three";

const DEG = Math.PI / 180;
const EPS = 0.001;

// ---------------------------------------------------------------------------
// Geometrie & Entity-Aufbau
// ---------------------------------------------------------------------------

function rampGeometry() {
  // Keil: 1×1×1, Anstieg von -z (niedrig) nach +z... flach bei +z? Wir bauen:
  // hohe Kante bei z = -0.5, Auslauf bei z = +0.5.
  const g = new THREE.BufferGeometry();
  // 6 Eckpunkte des Keils
  const v = [
    [-0.5, -0.5, -0.5], // 0 hinten unten links
    [0.5, -0.5, -0.5],  // 1 hinten unten rechts
    [0.5, -0.5, 0.5],   // 2 vorne unten rechts
    [-0.5, -0.5, 0.5],  // 3 vorne unten links
    [-0.5, 0.5, -0.5],  // 4 hinten oben links
    [0.5, 0.5, -0.5],   // 5 hinten oben rechts
  ];
  const faces = [
    [0, 2, 1], [0, 3, 2], // Boden
    [0, 1, 5], [0, 5, 4], // Rückwand
    [3, 4, 5], [3, 5, 2], // Schräge
    [0, 4, 3],            // Seite links
    [1, 2, 5],            // Seite rechts
  ];
  const pos = [];
  for (const f of faces) for (const i of f) pos.push(...v[i]);
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sphere: new THREE.SphereGeometry(0.5, 28, 18),
  cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 28),
  cone: new THREE.ConeGeometry(0.5, 1, 22),
  torus: new THREE.TorusGeometry(0.42, 0.09, 14, 40),
  capsule: new THREE.CapsuleGeometry(0.25, 0.5, 6, 18),
  ramp: rampGeometry(),
  eye: new THREE.SphereGeometry(0.09, 12, 10),
  pupil: new THREE.SphereGeometry(0.045, 10, 8),
};

function signTexture(text) {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 256;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#241b10";
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = "#ffb35c";
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 488, 232);
  ctx.fillStyle = "#ffe9c9";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const words = String(text || "").split(/\s+/);
  const lines = [];
  let line = "";
  ctx.font = "bold 52px system-ui, sans-serif";
  for (const w of words) {
    const t = line ? line + " " + w : w;
    if (ctx.measureText(t).width > 440 && line) { lines.push(line); line = w; }
    else line = t;
  }
  if (line) lines.push(line);
  const lh = 62;
  const y0 = 128 - ((lines.length - 1) * lh) / 2;
  lines.slice(0, 3).forEach((l, i) => ctx.fillText(l, 256, y0 + i * lh));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Baut die sichtbare Repräsentation einer Entity.
// Aufbau: group (pos/rot) → content (Animations-Rotation) → mesh (scale)
function buildEntityGroup(e) {
  const group = new THREE.Group();
  group.position.set(e.pos[0], e.pos[1], e.pos[2]);
  group.rotation.set(e.rot[0] * DEG, e.rot[1] * DEG, e.rot[2] * DEG);
  const content = new THREE.Group();
  group.add(content);

  const color = new THREE.Color(e.color || "#aaaaaa");
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: e.roughness ?? 0.8,
    metalness: e.metalness ?? 0.05,
  });
  if (e.emissive) {
    mat.emissive = color.clone();
    mat.emissiveIntensity = e.emissive;
  }
  if (e.opacity != null && e.opacity < 1) {
    mat.transparent = true;
    mat.opacity = e.opacity;
  }

  const mesh = new THREE.Mesh(GEO[e.shape] || GEO.box, mat);
  mesh.scale.set(e.scale[0], e.scale[1], e.scale[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  content.add(mesh);

  const [sx, sy, sz] = e.scale;

  // Gesichter für Spieler & Gegner — null Assets, viel Charme.
  if (e.role === "enemy" || e.role === "player") {
    const white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
    const black = new THREE.MeshStandardMaterial({ color: 0x181818, roughness: 0.3 });
    const w = Math.max(sx, sz);
    const fz = e.shape === "sphere" ? w * 0.42 : sz * 0.48;
    const ey = e.role === "player" ? sy * 0.28 : sy * 0.12;
    for (const dx of [-1, 1]) {
      const eye = new THREE.Mesh(GEO.eye, white);
      eye.scale.setScalar(Math.min(1.6, w * 1.5));
      eye.position.set(dx * w * 0.2, ey, fz);
      content.add(eye);
      const pupil = new THREE.Mesh(GEO.pupil, black);
      pupil.scale.setScalar(Math.min(1.6, w * 1.5));
      pupil.position.set(dx * w * 0.2, ey, fz + 0.07 * w);
      content.add(pupil);
    }
    if (e.role === "enemy") {
      // zorniger Blick
      const brow = new THREE.Mesh(GEO.box, black);
      brow.scale.set(w * 0.55, 0.05 * w + 0.03, 0.05);
      brow.position.set(0, ey + 0.18 * w, fz + 0.05);
      content.add(brow);
    }
  }

  if (e.role === "sign") {
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: signTexture(e.text), toneMapped: false })
    );
    face.scale.set(sx * 0.96, sy * 0.9, 1);
    face.position.z = sz / 2 + 0.012;
    content.add(face);
    // Pfosten
    const post = new THREE.Mesh(GEO.cylinder, new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.9 }));
    post.scale.set(0.14, Math.max(0.6, e.pos[1]), 0.14);
    post.position.y = -e.pos[1] / 2 - sy / 4;
    post.castShadow = true;
    content.add(post);
  }

  if (e.role === "checkpoint") {
    mesh.scale.set(sx * 0.15, sy, sz * 0.15);
    mesh.material = new THREE.MeshStandardMaterial({ color: "#9aa0ad", roughness: 0.7 });
    const flag = new THREE.Mesh(GEO.box, mat);
    flag.scale.set(sx * 1.1, sy * 0.22, 0.07);
    flag.position.set(sx * 0.55, sy * 0.28, 0);
    flag.castShadow = true;
    content.add(flag);
    group.userData.flag = flag;
  }

  if (e.role === "key") {
    mesh.scale.multiplyScalar(0.8);
    const bit = new THREE.Mesh(GEO.box, mat);
    bit.scale.set(0.12, 0.4 * sy, 0.1);
    bit.position.set(0, -0.38 * sy, 0);
    bit.castShadow = true;
    content.add(bit);
  }

  if (e.role === "door") {
    const keyholeMat = new THREE.MeshBasicMaterial({ color: "#2a2118" });
    const front = new THREE.Mesh(new THREE.CircleGeometry(0.09, 20), keyholeMat);
    front.position.set(0, sy * 0.05, sz / 2 + 0.012);
    content.add(front);
    const back = new THREE.Mesh(new THREE.CircleGeometry(0.09, 20), keyholeMat);
    back.rotation.y = Math.PI;
    back.position.set(0, sy * 0.05, -sz / 2 - 0.012);
    content.add(back);
  }

  if (e.role === "light" && e.light) {
    const pl = new THREE.PointLight(color, e.light.intensity ?? 30, e.light.distance ?? 16, 2);
    content.add(pl);
  }

  if (e.role === "goal") {
    const pl = new THREE.PointLight(color, 18, 12, 2);
    content.add(pl);
    const inner = new THREE.Mesh(
      new THREE.CircleGeometry(0.36, 32),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.25, side: THREE.DoubleSide })
    );
    inner.scale.set(sx, sy, 1);
    content.add(inner);
  }

  group.userData.eid = e.id;
  group.userData.entity = e;
  group.userData.content = content;
  return group;
}

// ---------------------------------------------------------------------------
// Umgebung (Himmel, Nebel, Boden, Licht) — von Editor & Spiel geteilt
// ---------------------------------------------------------------------------

function makeEnvironment(scene3, settings) {
  const env = {
    hemi: new THREE.HemisphereLight(0xffffff, 0x445544, 0.95),
    sun: new THREE.DirectionalLight(0xfff3e0, 1.8),
    ground: null,
    apply(s) {
      scene3.background = new THREE.Color(s.skyColor);
      const far = 50 + (1 - Math.min(1, Math.max(0, s.fog))) * 750;
      scene3.fog = new THREE.Fog(new THREE.Color(s.horizonColor), far * 0.12, far);
      this.hemi.color = new THREE.Color(s.skyColor).lerp(new THREE.Color(0xffffff), 0.5);
      this.hemi.groundColor = new THREE.Color(s.ground ? s.groundColor : "#333333");
      if (this.ground) { scene3.remove(this.ground); this.ground.geometry.dispose(); this.ground = null; }
      if (s.ground) {
        const g = new THREE.Mesh(
          new THREE.CircleGeometry(s.groundSize / 2, 72),
          new THREE.MeshStandardMaterial({ color: new THREE.Color(s.groundColor), roughness: 0.95 })
        );
        g.rotation.x = -Math.PI / 2;
        g.receiveShadow = true;
        this.ground = g;
        scene3.add(g);
      }
    },
  };
  env.sun.position.set(35, 60, 25);
  env.sun.castShadow = true;
  env.sun.shadow.mapSize.set(2048, 2048);
  env.sun.shadow.camera.left = -60;
  env.sun.shadow.camera.right = 60;
  env.sun.shadow.camera.top = 60;
  env.sun.shadow.camera.bottom = -60;
  env.sun.shadow.camera.far = 200;
  env.sun.shadow.bias = -0.0004;
  scene3.add(env.hemi, env.sun);
  env.apply(settings);
  return env;
}

function makeRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  return renderer;
}

function findEid(obj) {
  let o = obj;
  while (o) {
    if (o.userData && o.userData.eid) return o.userData.eid;
    o = o.parent;
  }
  return null;
}

// ===========================================================================
// EDITOR-VIEWPORT
// ===========================================================================

class EditorView {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.opts = opts;
    this.renderer = makeRenderer(canvas);
    this.scene3 = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 2000);
    this.cam = { target: new THREE.Vector3(0, 3, 0), yaw: 0.7, pitch: 0.55, dist: 34 };
    this.groups = new Map(); // eid -> group
    this.settings = null;
    this.env = null;
    this.snap = 0.5;
    this.snapOn = true;
    this.selectedId = null;
    this.selBox = null;
    this.placement = null; // { entity, ghost }
    this.drag = null;
    this.raycaster = new THREE.Raycaster();
    this.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this._lastT = performance.now();
    this.disposed = false;

    const grid = new THREE.GridHelper(240, 240, 0x3a3d46, 0x24262d);
    grid.position.y = 0.02;
    this.grid = grid;
    this.scene3.add(grid);

    this._bind();
    this._resize();
    this.ro = new ResizeObserver(() => this._resize());
    this.ro.observe(canvas.parentElement || canvas);
    this._loop = this._loop.bind(this);
    if (document.hidden) setTimeout(this._loop, 33); else requestAnimationFrame(this._loop);
  }

  // --- Szene -------------------------------------------------------------
  loadScene(scene, { keepCamera = true } = {}) {
    for (const g of this.groups.values()) this.scene3.remove(g);
    this.groups.clear();
    this.settings = scene.settings;
    if (!this.env) this.env = makeEnvironment(this.scene3, scene.settings);
    else this.env.apply(scene.settings);
    for (const e of scene.entities) this.upsertEntity(e);
    this.select(this.selectedId && this.groups.has(this.selectedId) ? this.selectedId : null);
    if (!keepCamera) {
      this.cam.target.set(0, 3, 0);
      this.cam.dist = 34;
    }
  }

  upsertEntity(e) {
    const old = this.groups.get(e.id);
    if (old) this.scene3.remove(old);
    const g = buildEntityGroup(e);
    this.groups.set(e.id, g);
    this.scene3.add(g);
    if (this.selectedId === e.id) this.select(e.id);
  }

  removeEntity(id) {
    const g = this.groups.get(id);
    if (g) this.scene3.remove(g);
    this.groups.delete(id);
    if (this.selectedId === id) this.select(null);
  }

  setSettings(s) {
    this.settings = s;
    if (this.env) this.env.apply(s);
  }

  // --- Auswahl -------------------------------------------------------------
  select(id) {
    this.selectedId = id;
    if (this.selBox) { this.scene3.remove(this.selBox); this.selBox = null; }
    const g = id ? this.groups.get(id) : null;
    if (g) {
      this.selBox = new THREE.BoxHelper(g, 0xffb35c);
      this.scene3.add(this.selBox);
    }
  }

  focus(id) {
    const g = this.groups.get(id);
    if (!g) return;
    this.cam.target.copy(g.position);
    const e = g.userData.entity;
    this.cam.dist = Math.max(8, Math.max(...e.scale) * 5);
  }

  setPlacement(entity) {
    if (this.placement) { this.scene3.remove(this.placement.ghost); this.placement = null; }
    if (!entity) return;
    const ghost = buildEntityGroup({ ...entity, id: "__ghost" });
    ghost.traverse((o) => {
      if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.45; o.castShadow = false; }
    });
    ghost.visible = false;
    this.scene3.add(ghost);
    this.placement = { entity, ghost };
  }

  setSnapOn(on) { this.snapOn = on; }

  // --- Intern ----------------------------------------------------------------
  _snap(v, step = this.snap) {
    return this.snapOn ? Math.round(v / step) * step : v;
  }

  _resize() {
    const el = this.canvas.parentElement || this.canvas;
    const w = el.clientWidth || 800;
    const h = el.clientHeight || 600;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  _updateCamera() {
    const { target, yaw, pitch, dist } = this.cam;
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    this.camera.position.set(
      target.x + dist * cp * Math.sin(yaw),
      target.y + dist * sp,
      target.z + dist * cp * Math.cos(yaw)
    );
    this.camera.lookAt(target);
  }

  _pointerRay(ev) {
    const r = this.canvas.getBoundingClientRect();
    const x = ((ev.clientX - r.left) / r.width) * 2 - 1;
    const y = -((ev.clientY - r.top) / r.height) * 2 + 1;
    this.raycaster.setFromCamera(new THREE.Vector2(x, y), this.camera);
    return this.raycaster;
  }

  _pick(ev) {
    const ray = this._pointerRay(ev);
    const objs = [...this.groups.values()];
    const hits = ray.intersectObjects(objs, true);
    for (const h of hits) {
      const eid = findEid(h.object);
      if (eid && eid !== "__ghost") return { eid, point: h.point, normal: h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : new THREE.Vector3(0, 1, 0) };
    }
    return null;
  }

  _bind() {
    const c = this.canvas;
    this._onDown = (ev) => this._pointerDown(ev);
    this._onMove = (ev) => this._pointerMove(ev);
    this._onUp = (ev) => this._pointerUp(ev);
    this._onWheel = (ev) => {
      ev.preventDefault();
      this.cam.dist = Math.min(160, Math.max(3, this.cam.dist * Math.exp(ev.deltaY * 0.0012)));
    };
    this._onCtx = (ev) => ev.preventDefault();
    c.addEventListener("pointerdown", this._onDown);
    window.addEventListener("pointermove", this._onMove);
    window.addEventListener("pointerup", this._onUp);
    c.addEventListener("wheel", this._onWheel, { passive: false });
    c.addEventListener("contextmenu", this._onCtx);
  }

  _placementPoint(ev, sy) {
    const ray = this._pointerRay(ev);
    const hits = ray.intersectObjects([...this.groups.values()], true);
    for (const h of hits) {
      const eid = findEid(h.object);
      if (eid && eid !== "__ghost") {
        const n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
        if (n.y > 0.5) return new THREE.Vector3(this._snap(h.point.x), this._snap(h.point.y + sy / 2, 0.25), this._snap(h.point.z));
        return new THREE.Vector3(this._snap(h.point.x + n.x * 0.5), this._snap(h.point.y + sy / 2, 0.25), this._snap(h.point.z + n.z * 0.5));
      }
    }
    const p = new THREE.Vector3();
    if (ray.ray.intersectPlane(this.groundPlane, p)) {
      return new THREE.Vector3(this._snap(p.x), this._snap(sy / 2, 0.25), this._snap(p.z));
    }
    return null;
  }

  _pointerDown(ev) {
    if (ev.target !== this.canvas) return;
    this.canvas.focus?.();
    if (this.placement && ev.button === 0) {
      const sy = this.placement.entity.scale[1];
      const p = this._placementPoint(ev, sy);
      if (p && this.opts.onPlace) this.opts.onPlace([p.x, p.y, p.z], ev.shiftKey);
      return;
    }
    if (ev.button === 0) {
      const hit = this._pick(ev);
      if (hit) {
        if (this.opts.onSelect) this.opts.onSelect(hit.eid);
        this.select(hit.eid);
        const g = this.groups.get(hit.eid);
        const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -g.position.y);
        const ray = this._pointerRay(ev);
        const p = new THREE.Vector3();
        ray.ray.intersectPlane(plane, p);
        this.drag = {
          mode: "move", eid: hit.eid, plane,
          offset: p ? p.sub(g.position) : new THREE.Vector3(),
          lastClientY: ev.clientY, moved: false,
        };
      } else {
        this.drag = { mode: "orbit", x: ev.clientX, y: ev.clientY, moved: false };
      }
    } else if (ev.button === 2 || ev.button === 1) {
      ev.preventDefault();
      this.drag = { mode: "pan", x: ev.clientX, y: ev.clientY };
    }
  }

  _pointerMove(ev) {
    if (this.placement && this.placement.ghost) {
      const sy = this.placement.entity.scale[1];
      const p = this._placementPoint(ev, sy);
      if (p) { this.placement.ghost.position.copy(p); this.placement.ghost.visible = true; }
    }
    const d = this.drag;
    if (!d) return;
    if (d.mode === "orbit") {
      const dx = ev.clientX - d.x, dy = ev.clientY - d.y;
      if (Math.abs(dx) + Math.abs(dy) > 2) d.moved = true;
      d.x = ev.clientX; d.y = ev.clientY;
      this.cam.yaw -= dx * 0.006;
      this.cam.pitch = Math.min(1.5, Math.max(-0.2, this.cam.pitch + dy * 0.006));
    } else if (d.mode === "pan") {
      const dx = ev.clientX - d.x, dy = ev.clientY - d.y;
      d.x = ev.clientX; d.y = ev.clientY;
      const s = this.cam.dist * 0.0016;
      const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrix, 0);
      const fwd = new THREE.Vector3().crossVectors(this.camera.up, right);
      this.cam.target.addScaledVector(right, -dx * s);
      this.cam.target.addScaledVector(fwd, -dy * s);
    } else if (d.mode === "move") {
      const g = this.groups.get(d.eid);
      if (!g) return;
      d.moved = true;
      if (ev.shiftKey) {
        const dy = (d.lastClientY - ev.clientY) * this.cam.dist * 0.0016;
        g.position.y = this._snap(Math.max(0, g.position.y + dy), 0.25);
      } else {
        const ray = this._pointerRay(ev);
        const p = new THREE.Vector3();
        d.plane.constant = -g.position.y;
        if (ray.ray.intersectPlane(d.plane, p)) {
          g.position.x = this._snap(p.x - d.offset.x);
          g.position.z = this._snap(p.z - d.offset.z);
        }
      }
      d.lastClientY = ev.clientY;
      if (this.selBox) this.selBox.update();
    }
  }

  _pointerUp(ev) {
    const d = this.drag;
    this.drag = null;
    if (!d) return;
    if (d.mode === "move" && d.moved) {
      const g = this.groups.get(d.eid);
      if (g && this.opts.onTransform) {
        this.opts.onTransform(d.eid, [g.position.x, g.position.y, g.position.z]);
      }
    } else if (d.mode === "orbit" && !d.moved && ev.target === this.canvas) {
      if (this.opts.onSelect) this.opts.onSelect(null);
      this.select(null);
    }
  }

  _loop() {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - this._lastT) / 1000);
    this._lastT = now;
    // sanfte Vorschau: rotierende Objekte drehen sich auch im Editor
    for (const g of this.groups.values()) {
      const e = g.userData.entity;
      if (!e.behaviors) continue;
      for (const b of e.behaviors) {
        if (b.type === "rotate") {
          const ax = b.axis || "y";
          g.userData.content.rotation[ax] += (b.speed ?? 90) * DEG * dt;
        }
      }
    }
    if (this.selBox) this.selBox.update();
    this._updateCamera();
    this.renderer.render(this.scene3, this.camera);
    if (document.hidden) setTimeout(this._loop, 33); else requestAnimationFrame(this._loop);
  }

  dispose() {
    this.disposed = true;
    this.ro.disconnect();
    const c = this.canvas;
    c.removeEventListener("pointerdown", this._onDown);
    window.removeEventListener("pointermove", this._onMove);
    window.removeEventListener("pointerup", this._onUp);
    c.removeEventListener("wheel", this._onWheel);
    c.removeEventListener("contextmenu", this._onCtx);
    this.renderer.dispose();
  }
}

// ===========================================================================
// SPIEL-RUNTIME
// ===========================================================================

const HUD_CSS = `
.s3d-root { position: absolute; inset: 0; overflow: hidden; font-family: system-ui, sans-serif; user-select: none; }
.s3d-root canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.s3d-hud { position: absolute; inset: 0; pointer-events: none; color: #fff; }
.s3d-top { position: absolute; top: 14px; left: 18px; right: 18px; display: flex; justify-content: space-between; align-items: center; text-shadow: 0 2px 8px rgba(0,0,0,.55); }
.s3d-title { font-weight: 700; font-size: 15px; letter-spacing: .04em; opacity: .9; }
.s3d-stats { font-weight: 800; font-size: 20px; display: flex; gap: 18px; }
.s3d-timer { font-variant-numeric: tabular-nums; }
.s3d-timer.low { color: #ff6b6b; }
.s3d-msg { position: absolute; top: 18%; left: 50%; transform: translateX(-50%); max-width: 70%; text-align: center;
  background: rgba(10,10,14,.55); border: 1px solid rgba(255,179,92,.35); border-radius: 14px; padding: 14px 22px;
  font-size: 16px; backdrop-filter: blur(6px); transition: opacity .6s; }
.s3d-hint { position: absolute; bottom: 18px; left: 50%; transform: translateX(-50%); font-size: 13px; opacity: .75;
  text-shadow: 0 2px 6px rgba(0,0,0,.6); }
.s3d-cross { position: absolute; top: 50%; left: 50%; width: 6px; height: 6px; margin: -3px; border-radius: 50%;
  background: rgba(255,255,255,.9); box-shadow: 0 0 6px rgba(0,0,0,.8); }
.s3d-flash { position: absolute; inset: 0; background: radial-gradient(ellipse at center, transparent 40%, rgba(255,40,40,.45)); opacity: 0; transition: opacity .1s; }
.s3d-over { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 14px; background: rgba(8,8,12,.72); backdrop-filter: blur(8px); pointer-events: auto; }
.s3d-over h1 { font-size: 44px; margin: 0; }
.s3d-over p { margin: 0; font-size: 18px; opacity: .85; }
.s3d-btn { pointer-events: auto; cursor: pointer; font-size: 16px; font-weight: 700; padding: 10px 26px; border-radius: 10px;
  border: 1px solid rgba(255,179,92,.5); background: linear-gradient(180deg, #ff9a4d, #f07422); color: #1b1206; }
.s3d-btn.ghost { background: transparent; color: #ffd9b0; }
`;

class GameView {
  constructor(container, sceneJson, opts = {}) {
    this.container = container;
    this.data = JSON.parse(JSON.stringify(sceneJson));
    this.opts = opts;
    this.audio = null;
    this._buildDom();
    this._buildWorld();
    this._bindInput();
    this._lastT = performance.now();
    this.acc = 0;
    this.disposed = false;
    this._loop = this._loop.bind(this);
    if (document.hidden) setTimeout(this._loop, 33); else requestAnimationFrame(this._loop);
  }

  // --- DOM / HUD ----------------------------------------------------------
  _buildDom() {
    const root = document.createElement("div");
    root.className = "s3d-root";
    const style = document.createElement("style");
    style.textContent = HUD_CSS;
    root.appendChild(style);
    this.canvas = document.createElement("canvas");
    root.appendChild(this.canvas);
    this.hud = document.createElement("div");
    this.hud.className = "s3d-hud";
    this.hud.innerHTML = `
      <div class="s3d-top">
        <div class="s3d-title"></div>
        <div class="s3d-stats"><span class="s3d-score">⭐ 0</span><span class="s3d-lives"></span><span class="s3d-keys"></span><span class="s3d-timer"></span></div>
      </div>
      <div class="s3d-msg"></div>
      <div class="s3d-cross" style="display:none"></div>
      <div class="s3d-flash"></div>
      <div class="s3d-hint">Klicken für Maussteuerung · WASD laufen · Leertaste springen · Esc = Maus frei</div>`;
    root.appendChild(this.hud);
    this.container.appendChild(root);
    this.root = root;
    this.$ = (sel) => this.hud.querySelector(sel);
  }

  _hudUpdate() {
    this.$(".s3d-title").textContent = this.data.settings.title;
    this.$(".s3d-score").textContent = `⭐ ${this.score}`;
    this.$(".s3d-lives").textContent = "❤".repeat(Math.max(0, this.lives));
    this.$(".s3d-keys").textContent = this.keysHeld > 0 ? "🔑×" + this.keysHeld : "";
  }

  _message(text, ms = 5000) {
    const el = this.$(".s3d-msg");
    el.textContent = text;
    el.style.opacity = "1";
    clearTimeout(this._msgT);
    if (ms) this._msgT = setTimeout(() => (el.style.opacity = "0"), ms);
  }

  _overlay(title, sub, { retry = true } = {}) {
    this._removeOverlay();
    const o = document.createElement("div");
    o.className = "s3d-over";
    o.innerHTML = `<h1>${title}</h1><p>${sub}</p>`;
    const row = document.createElement("div");
    row.style.cssText = "display:flex; gap:12px;";
    if (retry) {
      const b = document.createElement("button");
      b.className = "s3d-btn";
      b.textContent = "🔄 Nochmal spielen";
      b.onclick = () => this._restart();
      row.appendChild(b);
    }
    if (!this.opts.standalone && this.opts.onQuit) {
      const b2 = document.createElement("button");
      b2.className = "s3d-btn ghost";
      b2.textContent = "← Zurück zum Editor";
      b2.onclick = () => this.opts.onQuit();
      row.appendChild(b2);
    }
    o.appendChild(row);
    this.root.appendChild(o);
    this.overlayEl = o;
    document.exitPointerLock?.();
  }

  _removeOverlay() {
    if (this.overlayEl) { this.overlayEl.remove(); this.overlayEl = null; }
  }

  _restart() {
    this._removeOverlay();
    // Welt komplett neu aufbauen
    this.scene3.clear();
    this._buildWorld(true);
    this._message(this.data.settings.instructions, 6000);
  }

  // --- Welt -----------------------------------------------------------------
  _buildWorld(reuse = false) {
    const s = this.data.settings;
    if (!reuse) {
      this.renderer = makeRenderer(this.canvas);
      this.camera = new THREE.PerspectiveCamera(70, 1, 0.1, 2000);
      this._resize();
      this.ro = new ResizeObserver(() => this._resize());
      this.ro.observe(this.container);
    }
    this.scene3 = new THREE.Scene();
    this.env = makeEnvironment(this.scene3, s);

    this.state = "playing";
    this.score = 0;
    this.lives = s.lives ?? 3;
    this.time = 0;
    this.timeLeft = (s.timeLimit || 0) > 0 ? s.timeLimit : null;
    this._lastDoorMsg = null;
    this.invulnUntil = 0;

    this.statics = [];      // begehbare Kollisionskörper
    this.enemies = [];
    this.pickups = [];
    this.hazards = [];
    this.goals = [];
    this.doors = [];
    this.checkpoints = [];
    this.keyItems = [];
    this.keysHeld = 0;
    this.projectiles = [];
    this.movers = [];       // Entities mit Bewegungs-Verhalten

    let playerEnt = null;
    for (const e of this.data.entities) {
      if (e.role === "player") { playerEnt = e; continue; }
      const g = buildEntityGroup(e);
      this.scene3.add(g);
      const rec = { e, g, home: g.position.clone(), delta: new THREE.Vector3(), box: new THREE.Box3() };
      const hasMotion = (e.behaviors || []).some((b) => ["patrol", "rotate", "bob"].includes(b.type));
      if (hasMotion) this.movers.push(rec);

      if (e.role === "enemy") {
        this.enemies.push({ ...rec, vel: new THREE.Vector3(), alive: true, kinematic: hasMotion });
      } else if (e.role === "collectible") {
        this.pickups.push({ ...rec, taken: false });
      } else if (e.role === "checkpoint") {
        this.checkpoints.push({ ...rec, active: false });
      } else if (e.role === "key") {
        this.keyItems.push({ ...rec, taken: false });
      } else if (e.role === "door") {
        const col = { ...rec, box: new THREE.Box3(), kinematic: hasMotion };
        this.statics.push(col);
        this.doors.push({ rec, col, open: false, anim: 0 });
      } else if (e.role === "hazard") {
        this.hazards.push(rec);
      } else if (e.role === "goal") {
        this.goals.push(rec);
      } else if (e.physics === "static") {
        this.statics.push({ ...rec, kinematic: hasMotion });
      }
    }
    for (const c of this.statics) c.box.setFromObject(c.g);

    // Spieler
    this.playerEnt = playerEnt || { pos: [0, 1, 0], scale: [0.8, 1.8, 0.8], color: "#ff8a3d", speed: 8, jump: 2.4 };
    const pe = this.playerEnt;
    this.spawn = new THREE.Vector3(pe.pos[0], Math.max(pe.pos[1], (pe.scale[1] || 1.8) / 2 + 0.1), pe.pos[2]);
    this.player = {
      pos: this.spawn.clone(),
      vel: new THREE.Vector3(),
      he: new THREE.Vector3((pe.scale[0] || 0.8) / 2, (pe.scale[1] || 1.8) / 2, (pe.scale[2] || 0.8) / 2),
      grounded: false,
      jumps: 0,
      speed: pe.speed ?? 8,
      jumpH: pe.jump ?? 2.4,
      doubleJump: !!pe.doubleJump,
      shooter: (pe.behaviors || []).find((b) => b.type === "shooter") || null,
      lastShot: 0,
      rig: buildEntityGroup({ ...pe, id: "__player", rot: [0, 0, 0] }),
    };
    this.scene3.add(this.player.rig);

    this.yaw = 0;
    this.pitch = -0.25;
    this.camPos = null;

    this._hudUpdate();
    this.$(".s3d-cross").style.display = s.view === "first" || this.player.shooter ? "" : "none";
    if (!reuse) this._message(s.instructions, 6500);
  }

  _resize() {
    const w = this.container.clientWidth || 800;
    const h = this.container.clientHeight || 600;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // --- Eingabe ----------------------------------------------------------------
  _bindInput() {
    this.keys = new Set();
    this._kd = (ev) => {
      if (["KeyW", "KeyA", "KeyS", "KeyD", "Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(ev.code)) ev.preventDefault();
      if (ev.code === "Space" && !this.keys.has("Space")) this._tryJump();
      if (ev.code === "KeyF") this._tryShoot();
      this.keys.add(ev.code);
      this._audioUnlock();
    };
    this._ku = (ev) => this.keys.delete(ev.code);
    this._click = () => {
      this._audioUnlock();
      if (this.state === "playing" && document.pointerLockElement !== this.canvas) {
        this.canvas.requestPointerLock?.();
      } else {
        this._tryShoot();
      }
    };
    this._mm = (ev) => {
      if (document.pointerLockElement !== this.canvas) return;
      this.yaw -= ev.movementX * 0.0024;
      this.pitch = Math.min(1.25, Math.max(-1.25, this.pitch - ev.movementY * 0.0024));
    };
    window.addEventListener("keydown", this._kd);
    window.addEventListener("keyup", this._ku);
    this.canvas.addEventListener("mousedown", this._click);
    window.addEventListener("mousemove", this._mm);
  }

  _tryJump() {
    if (this.state !== "playing") return;
    const p = this.player;
    const g = this.data.settings.gravity || 22;
    if (p.grounded || this.time - (p.lastGround || 0) < 0.12) {
      p.vel.y = Math.sqrt(2 * g * p.jumpH);
      p.jumps = 1;
      this._sfx("jump");
    } else if (p.doubleJump && p.jumps < 2) {
      p.vel.y = Math.sqrt(2 * g * p.jumpH * 0.85);
      p.jumps = 2;
      this._sfx("jump");
    }
  }

  _tryShoot() {
    const p = this.player;
    if (this.state !== "playing" || !p.shooter) return;
    const cd = p.shooter.cooldown ?? 0.3;
    if (this.time - p.lastShot < cd) return;
    p.lastShot = this.time;
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xffd23e, emissive: 0xff9a2e, emissiveIntensity: 1.2 })
    );
    const start = p.pos.clone().add(new THREE.Vector3(0, p.he.y * 0.5, 0)).addScaledVector(dir, 0.9);
    mesh.position.copy(start);
    this.scene3.add(mesh);
    this.projectiles.push({ mesh, vel: dir.multiplyScalar(p.shooter.speed ?? 30), life: 2.5 });
    this._sfx("shoot");
  }

  // --- Physik-Helfer ----------------------------------------------------------
  _overlap(box, pos, he, shrink = 0) {
    return (
      pos.x - he.x + shrink < box.max.x && pos.x + he.x - shrink > box.min.x &&
      pos.y - he.y + shrink < box.max.y && pos.y + he.y - shrink > box.min.y &&
      pos.z - he.z + shrink < box.max.z && pos.z + he.z - shrink > box.min.z
    );
  }

  _groundY(pos, he) {
    const s = this.data.settings;
    if (!s.ground) return null;
    const r = s.groundSize / 2;
    if (Math.abs(pos.x) > r || Math.abs(pos.z) > r) return null;
    return 0;
  }

  // bewegt einen AABB-Körper mit Kollisionsauflösung; gibt Bodeninfo zurück
  _moveBody(pos, vel, he, dt, { stepUp = 0 } = {}) {
    let grounded = false;
    let groundCol = null;

    // X
    pos.x += vel.x * dt;
    for (const c of this.statics) {
      if (!this._overlap(c.box, pos, he)) continue;
      const top = c.box.max.y - (pos.y - he.y);
      if (stepUp > 0 && top > 0 && top <= stepUp && vel.y <= 0.01) {
        const lifted = pos.clone(); lifted.y = c.box.max.y + he.y + EPS;
        if (!this.statics.some((o) => o !== c && this._overlap(o.box, lifted, he))) { pos.y = lifted.y; continue; }
      }
      pos.x = vel.x > 0 ? c.box.min.x - he.x - EPS : c.box.max.x + he.x + EPS;
    }
    // Z
    pos.z += vel.z * dt;
    for (const c of this.statics) {
      if (!this._overlap(c.box, pos, he)) continue;
      const top = c.box.max.y - (pos.y - he.y);
      if (stepUp > 0 && top > 0 && top <= stepUp && vel.y <= 0.01) {
        const lifted = pos.clone(); lifted.y = c.box.max.y + he.y + EPS;
        if (!this.statics.some((o) => o !== c && this._overlap(o.box, lifted, he))) { pos.y = lifted.y; continue; }
      }
      pos.z = vel.z > 0 ? c.box.min.z - he.z - EPS : c.box.max.z + he.z + EPS;
    }
    // Y
    pos.y += vel.y * dt;
    for (const c of this.statics) {
      if (!this._overlap(c.box, pos, he)) continue;
      if (vel.y <= 0) {
        pos.y = c.box.max.y + he.y + EPS;
        grounded = true; groundCol = c; vel.y = 0;
      } else {
        pos.y = c.box.min.y - he.y - EPS;
        vel.y = 0;
      }
    }
    const gy = this._groundY(pos, he);
    if (gy != null && pos.y - he.y <= gy + EPS && vel.y <= 0) {
      pos.y = gy + he.y;
      vel.y = 0;
      grounded = true;
    }
    return { grounded, groundCol };
  }

  // --- Spielereignisse ----------------------------------------------------------
  _hitPlayer(reason) {
    if (this.time < this.invulnUntil || this.state !== "playing") return;
    this.lives -= 1;
    this._hudUpdate();
    this._sfx("hit");
    const flash = this.$(".s3d-flash");
    flash.style.opacity = "1";
    setTimeout(() => (flash.style.opacity = "0"), 220);
    if (this.lives <= 0) {
      this.state = "lost";
      this._sfx("lose");
      this._overlay("💀 Game Over", `Punkte: ${this.score}`);
      return;
    }
    this.invulnUntil = this.time + 2;
    this.player.pos.copy(this.spawn);
    this.player.vel.set(0, 0, 0);
    this._message(reason === "fall" ? "Hoppla! Zurück zum Start." : "Autsch! Pass auf.", 2000);
  }

  _win() {
    if (this.state !== "playing") return;
    this.state = "won";
    this._sfx("win");
    this._overlay("🎉 Gewonnen!", `Punkte: ${this.score} — „${this.data.settings.title}" geschafft!`);
  }

  _checkWin() {
    const s = this.data.settings;
    if (s.winCondition === "collectAll" && this.pickups.every((p) => p.taken)) this._win();
    if (s.winCondition === "score" && this.score >= (s.winScore || 100)) this._win();
  }

  _burst(pos, color, n = 14) {
    const geo = new THREE.BufferGeometry();
    const arr = new Float32Array(n * 3);
    geo.setAttribute("position", new THREE.BufferAttribute(arr, 3));
    const mat = new THREE.PointsMaterial({ color, size: 0.16, transparent: true });
    const pts = new THREE.Points(geo, mat);
    pts.position.copy(pos);
    this.scene3.add(pts);
    const vels = [];
    for (let i = 0; i < n; i++) {
      vels.push(new THREE.Vector3((Math.random() - 0.5) * 6, Math.random() * 6, (Math.random() - 0.5) * 6));
    }
    this.projectilesFx = this.projectilesFx || [];
    this.projectilesFx.push({ pts, vels, life: 0.6, arr });
  }

  _updateFx(dt) {
    if (!this.projectilesFx) return;
    for (const fx of this.projectilesFx) {
      fx.life -= dt;
      const p = fx.pts.geometry.attributes.position;
      for (let i = 0; i < fx.vels.length; i++) {
        fx.vels[i].y -= 12 * dt;
        p.array[i * 3] += fx.vels[i].x * dt;
        p.array[i * 3 + 1] += fx.vels[i].y * dt;
        p.array[i * 3 + 2] += fx.vels[i].z * dt;
      }
      p.needsUpdate = true;
      fx.pts.material.opacity = Math.max(0, fx.life / 0.6);
      if (fx.life <= 0) this.scene3.remove(fx.pts);
    }
    this.projectilesFx = this.projectilesFx.filter((f) => f.life > 0);
  }

  // --- Haupt-Update ------------------------------------------------------------
  _step(dt) {
    const s = this.data.settings;
    this.time += dt;
    if (this.timeLeft != null && this.state === "playing") {
      this.timeLeft -= dt;
      const tEl = this.$(".s3d-timer");
      const sec = Math.max(0, Math.ceil(this.timeLeft));
      tEl.textContent = "⏱ " + Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0");
      tEl.classList.toggle("low", sec <= 10);
      if (this.timeLeft <= 0) {
        this.state = "lost";
        this._sfx("lose");
        this._overlay("⏰ Zeit abgelaufen!", "Punkte: " + this.score);
      }
    }
    const t = this.time;

    // Verhalten: Patrouille / Drehen / Schweben
    for (const m of this.movers) {
      m.delta.set(0, 0, 0);
      for (const b of m.e.behaviors || []) {
        if (b.type === "patrol") {
          const ax = b.axis || "x";
          const off = Math.sin(t * (b.speed ?? 1) * (2 / Math.max(0.001, b.dist ?? 4))) * (b.dist ?? 4) / 2;
          const next = m.home[ax] + off;
          m.delta[ax] += next - m.g.position[ax];
          m.g.position[ax] = next;
        } else if (b.type === "rotate") {
          const ax = b.axis || "y";
          m.g.userData.content.rotation[ax] += (b.speed ?? 90) * DEG * dt;
        } else if (b.type === "bob") {
          const next = m.home.y + Math.sin(t * (b.speed ?? 1) * Math.PI * 2) * (b.height ?? 0.5);
          m.delta.y += next - m.g.position.y;
          m.g.position.y = next;
        }
      }
    }
    for (const c of this.statics) if (c.kinematic) c.box.setFromObject(c.g);

    // Spieler-Bewegung
    const p = this.player;
    if (this.state === "playing") {
      const f = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const r = new THREE.Vector3(-f.z, 0, f.x);
      const dir = new THREE.Vector3();
      if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) dir.add(f);
      if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) dir.sub(f);
      if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) dir.add(r);
      if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) dir.sub(r);
      if (dir.lengthSq() > 0) dir.normalize();
      p.vel.x = dir.x * p.speed;
      p.vel.z = dir.z * p.speed;
      p.vel.y -= (s.gravity || 22) * dt;

      const res = this._moveBody(p.pos, p.vel, p.he, dt, { stepUp: 0.55 });
      p.grounded = res.grounded;
      if (res.grounded) {
        p.jumps = 0;
        p.lastGround = t;
        if (res.groundCol && res.groundCol.kinematic) p.pos.add(res.groundCol.delta);
      }
      if (res.grounded && res.groundCol) {
        const b = (res.groundCol.e.behaviors || []).find((x) => x.type === "bounce");
        if (b) {
          p.vel.y = b.strength ?? 14;
          p.grounded = false;
          this._sfx("bounce");
          this._burst(p.pos.clone().add(new THREE.Vector3(0, -p.he.y, 0)), res.groundCol.e.color, 10);
        }
      }

      // Blickrichtung des Rigs
      p.rig.position.copy(p.pos);
      p.rig.position.y -= 0; // Kapsel ist zentriert
      if (dir.lengthSq() > 0) p.rig.rotation.y = Math.atan2(dir.x, dir.z);
      p.rig.visible = s.view !== "first";
      if (this.time < this.invulnUntil) {
        p.rig.visible = s.view !== "first" && Math.floor(t * 10) % 2 === 0;
      }

      if (p.pos.y < (s.deathY ?? -25)) this._hitPlayer("fall");
    }

    // Gegner
    for (const en of this.enemies) {
      if (!en.alive) continue;
      const b = (en.e.behaviors || []).find((x) => x.type === "follow");
      if (b && this.state === "playing") {
        const to = p.pos.clone().sub(en.g.position);
        to.y = 0;
        const d = to.length();
        if (d < (b.range ?? 18) && d > 0.4) {
          to.normalize();
          en.vel.x = to.x * (b.speed ?? 3);
          en.vel.z = to.z * (b.speed ?? 3);
          en.g.rotation.y = Math.atan2(to.x, to.z);
        } else {
          en.vel.x = 0; en.vel.z = 0;
        }
        if (!en.kinematic) {
          en.vel.y -= (s.gravity || 22) * dt;
          const ehe = new THREE.Vector3(en.e.scale[0] / 2, en.e.scale[1] / 2, en.e.scale[2] / 2);
          this._moveBody(en.g.position, en.vel, ehe, dt);
        }
      }
      // Berührung mit Spieler
      if (this.state === "playing") {
        en.box.setFromObject(en.g);
        if (this._overlap(en.box, p.pos, p.he, 0.06)) {
          const feet = p.pos.y - p.he.y;
          if (p.vel.y < -2 && feet > en.g.position.y) {
            en.alive = false;
            this.scene3.remove(en.g);
            this.score += 100;
            p.vel.y = 9;
            this._sfx("stomp");
            this._burst(en.g.position, en.e.color, 18);
            this._hudUpdate();
            this._checkWin();
          } else {
            this._hitPlayer("enemy");
          }
        }
      }
    }

    // Geschosse
    for (const pr of this.projectiles) {
      pr.life -= dt;
      pr.mesh.position.addScaledVector(pr.vel, dt);
      const pp = pr.mesh.position;
      if (pr.life <= 0) { pr.dead = true; this.scene3.remove(pr.mesh); continue; }
      for (const c of this.statics) {
        if (c.box.containsPoint(pp)) { pr.dead = true; this.scene3.remove(pr.mesh); break; }
      }
      if (pr.dead) continue;
      const gy = this._groundY(pp, pr.mesh);
      if (gy != null && pp.y < gy) { pr.dead = true; this.scene3.remove(pr.mesh); continue; }
      for (const en of this.enemies) {
        if (!en.alive) continue;
        if (en.box.distanceToPoint(pp) < 0.2) {
          en.alive = false;
          pr.dead = true;
          this.scene3.remove(en.g);
          this.scene3.remove(pr.mesh);
          this.score += 100;
          this._sfx("stomp");
          this._burst(en.g.position, en.e.color, 18);
          this._hudUpdate();
          this._checkWin();
          break;
        }
      }
    }
    this.projectiles = this.projectiles.filter((x) => !x.dead);

    // Münzen
    for (const pk of this.pickups) {
      if (pk.taken) continue;
      pk.box.setFromObject(pk.g);
      pk.box.expandByScalar(0.35);
      if (this.state === "playing" && this._overlap(pk.box, p.pos, p.he)) {
        pk.taken = true;
        this.scene3.remove(pk.g);
        this.score += pk.e.points ?? 10;
        this._sfx("coin");
        this._burst(pk.g.position, pk.e.color, 12);
        this._hudUpdate();
        this._checkWin();
      }
    }

    // Schlüssel
    for (const k of this.keyItems) {
      if (k.taken) continue;
      k.box.setFromObject(k.g);
      k.box.expandByScalar(0.35);
      if (this.state === "playing" && this._overlap(k.box, p.pos, p.he)) {
        k.taken = true;
        this.scene3.remove(k.g);
        this.keysHeld++;
        this._sfx("key");
        this._message("🔑 Schlüssel eingesammelt!", 1600);
        this._burst(k.g.position, k.e.color, 12);
        this._hudUpdate();
      }
    }

    // Checkpoints
    for (const cp of this.checkpoints) {
      if (cp.active) continue;
      cp.box.setFromObject(cp.g);
      cp.box.expandByScalar(0.4);
      if (this.state === "playing" && this._overlap(cp.box, p.pos, p.he)) {
        cp.active = true;
        this.spawn.set(cp.g.position.x, cp.g.position.y + this.player.he.y + 0.2, cp.g.position.z);
        const f = cp.g.userData.flag;
        f.material.emissive = f.material.color.clone();
        f.material.emissiveIntensity = 1;
        this._sfx("checkpoint");
        this._message("Checkpoint aktiviert! 🚩", 1600);
      }
    }

    // Türen
    for (const d of this.doors) {
      if (!d.open) {
        d.rec.box.setFromObject(d.rec.g);
        d.rec.box.expandByScalar(0.45);
        if (this.state === "playing" && this._overlap(d.rec.box, p.pos, p.he)) {
          if (this.keysHeld > 0) {
            this.keysHeld--;
            d.open = true;
            this.statics = this.statics.filter((c) => c !== d.col);
            this._sfx("door");
            this._message("Tür geöffnet!", 1600);
            this._hudUpdate();
          } else if (!this._lastDoorMsg || this.time - this._lastDoorMsg >= 2) {
            this._lastDoorMsg = this.time;
            this._message("Du brauchst einen Schlüssel! 🔑", 1600);
          }
        }
      }
      if (d.open && d.anim < 1.2) {
        d.anim += dt / 0.7;
        d.rec.g.position.y = d.rec.home.y + Math.min(1, d.anim) * (d.rec.e.scale[1] * 1.02);
        if (d.anim >= 1) d.rec.g.visible = false;
      }
    }

    // Gefahren
    for (const hz of this.hazards) {
      hz.box.setFromObject(hz.g);
      if (this.state === "playing" && this._overlap(hz.box, p.pos, p.he, 0.1)) this._hitPlayer("hazard");
    }

    // Ziel
    for (const gl of this.goals) {
      gl.box.setFromObject(gl.g);
      gl.box.expandByScalar(0.3);
      if (this.state === "playing" && this._overlap(gl.box, p.pos, p.he)) this._win();
    }

    this._updateFx(dt);

    // Kamera
    const eye = p.pos.clone().add(new THREE.Vector3(0, p.he.y * 0.65, 0));
    if (s.view === "first") {
      this.camera.position.copy(eye);
      this.camera.rotation.set(0, 0, 0);
      this.camera.rotation.order = "YXZ";
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch;
    } else {
      const dist = 8.5;
      const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
      const want = new THREE.Vector3(
        eye.x + dist * cp * Math.sin(this.yaw),
        eye.y + dist * (0.35 - sp),
        eye.z + dist * cp * Math.cos(this.yaw)
      );
      want.y = Math.max(want.y, 0.5);
      if (!this.camPos) this.camPos = want.clone();
      this.camPos.lerp(want, 1 - Math.exp(-12 * dt));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(eye);
    }
  }

  _loop() {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - this._lastT) / 1000);
    this._lastT = now;
    // fester Physik-Takt für stabile Kollisionen
    this.acc += dt;
    const h = 1 / 120;
    let n = 0;
    while (this.acc >= h && n < 8) {
      this._step(h);
      this.acc -= h;
      n++;
    }
    this.renderer.render(this.scene3, this.camera);
    if (document.hidden) setTimeout(this._loop, 33); else requestAnimationFrame(this._loop);
  }

  // --- Sound (WebAudio, ohne Assets) -------------------------------------------
  _audioUnlock() {
    if (!this.audio) {
      try { this.audio = new (window.AudioContext || window.webkitAudioContext)(); } catch { /* egal */ }
    }
    if (this.audio && this.audio.state === "suspended") this.audio.resume();
  }

  _tone(freq, endFreq, dur, type = "sine", vol = 0.12, when = 0) {
    if (!this.audio) return;
    const t0 = this.audio.currentTime + when;
    const o = this.audio.createOscillator();
    const g = this.audio.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(this.audio.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  _sfx(name) {
    if (!this.audio) return;
    switch (name) {
      case "coin": this._tone(880, 1760, 0.12, "sine", 0.1); break;
      case "key": this._tone(880, 880, 0.08, "sine", 0.1); this._tone(1320, 1320, 0.12, "sine", 0.1, 0.09); break;
      case "checkpoint": this._tone(500, 900, 0.22, "sine", 0.1); break;
      case "door": this._tone(240, 480, 0.28, "square", 0.08); break;
      case "bounce": this._tone(200, 700, 0.16, "square", 0.09); break;
      case "jump": this._tone(280, 620, 0.14, "square", 0.06); break;
      case "shoot": this._tone(300, 120, 0.08, "sawtooth", 0.07); break;
      case "hit": this._tone(200, 55, 0.3, "sawtooth", 0.14); break;
      case "stomp": this._tone(420, 90, 0.16, "square", 0.1); break;
      case "win": [523, 659, 784, 1047].forEach((f, i) => this._tone(f, f, 0.18, "sine", 0.1, i * 0.13)); break;
      case "lose": [320, 240, 160].forEach((f, i) => this._tone(f, f * 0.8, 0.25, "sawtooth", 0.09, i * 0.2)); break;
    }
  }

  stop() {
    this.disposed = true;
    this.ro?.disconnect();
    window.removeEventListener("keydown", this._kd);
    window.removeEventListener("keyup", this._ku);
    window.removeEventListener("mousemove", this._mm);
    this.canvas?.removeEventListener("mousedown", this._click);
    document.exitPointerLock?.();
    this.renderer?.dispose();
    this.root?.remove();
  }
}

// ---------------------------------------------------------------------------

window.Schmiede3D = {
  version: "1.0.0",
  createEditor(canvas, opts) {
    const ed = new EditorView(canvas, opts);
    window.Schmiede3D._lastEditor = ed;
    return ed;
  },
  startGame(container, sceneJson, opts) {
    const g = new GameView(container, sceneJson, opts);
    window.Schmiede3D._lastGame = g;
    return g;
  },
};
window.dispatchEvent(new Event("schmiede3d-ready"));
