"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Entity, PaletteItem, Scene, Settings, normalizeEntity, id as newId,
} from "@/lib/types";
import { TEMPLATES, defaultScene } from "@/lib/templates";
import { ensureRuntime } from "@/lib/runtime-loader";
import { exportHtml, exportJson, importJson, loadLocal, saveLocal } from "@/lib/storage";
import Toolbar from "./Toolbar";
import Palette from "./Palette";
import Inspector from "./Inspector";
import AIPanel, { AiAction } from "./AIPanel";

export default function Editor() {
  const [scene, setScene] = useState<Scene | null>(null);
  const [selId, setSelId] = useState<string | null>(null);
  const [placing, setPlacing] = useState<PaletteItem | null>(null);
  const [playing, setPlaying] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [snapOn, setSnapOn] = useState(true);
  const [ready, setReady] = useState(false);
  const [histState, setHistState] = useState({ canUndo: false, canRedo: false });

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playRef = useRef<HTMLDivElement>(null);
  const edRef = useRef<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const sceneRef = useRef<Scene | null>(null);
  const placingRef = useRef<PaletteItem | null>(null);
  const hist = useRef<{ stack: string[]; idx: number }>({ stack: [], idx: -1 });

  // ---- Verlauf --------------------------------------------------------------
  const refreshHist = () => {
    const h = hist.current;
    setHistState({ canUndo: h.idx > 0, canRedo: h.idx < h.stack.length - 1 });
  };

  const pushHistory = (s: Scene) => {
    const h = hist.current;
    h.stack = h.stack.slice(0, h.idx + 1);
    h.stack.push(JSON.stringify(s));
    if (h.stack.length > 100) h.stack.shift();
    h.idx = h.stack.length - 1;
    refreshHist();
  };

  const commit = useCallback((next: Scene, opts?: { noHistory?: boolean }) => {
    sceneRef.current = next;
    setScene(next);
    if (!opts?.noHistory) pushHistory(next);
  }, []);

  const timeTravel = useCallback((dir: -1 | 1) => {
    const h = hist.current;
    const target = h.idx + dir;
    if (target < 0 || target >= h.stack.length) return;
    h.idx = target;
    const s = JSON.parse(h.stack[target]) as Scene;
    sceneRef.current = s;
    setScene(s);
    edRef.current?.loadScene(s, { keepCamera: true });
    refreshHist();
  }, []);

  // ---- Mutationen -------------------------------------------------------------
  const updateEntity = useCallback((eid: string, patch: Partial<Entity>) => {
    const s = sceneRef.current;
    if (!s) return;
    const next: Scene = {
      ...s,
      entities: s.entities.map((e) => (e.id === eid ? normalizeEntity({ ...e, ...patch, id: eid }) : e)),
    };
    commit(next);
    const ent = next.entities.find((e) => e.id === eid);
    if (ent) edRef.current?.upsertEntity(ent);
  }, [commit]);

  const removeEntity = useCallback((eid: string) => {
    const s = sceneRef.current;
    if (!s) return;
    commit({ ...s, entities: s.entities.filter((e) => e.id !== eid) });
    edRef.current?.removeEntity(eid);
    setSelId((cur) => (cur === eid ? null : cur));
  }, [commit]);

  const addEntity = useCallback((partial: Partial<Entity>): Entity => {
    const ent = normalizeEntity({ ...partial, id: newId() });
    const s = sceneRef.current!;
    commit({ ...s, entities: [...s.entities, ent] });
    edRef.current?.upsertEntity(ent);
    return ent;
  }, [commit]);

  const duplicateEntity = useCallback((eid: string) => {
    const src = sceneRef.current?.entities.find((e) => e.id === eid);
    if (!src) return;
    const copy = addEntity({ ...JSON.parse(JSON.stringify(src)), id: undefined, pos: [src.pos[0] + src.scale[0] + 0.5, src.pos[1], src.pos[2]] });
    setSelId(copy.id);
    edRef.current?.select(copy.id);
  }, [addEntity]);

  const patchSettings = useCallback((patch: Partial<Settings>) => {
    const s = sceneRef.current;
    if (!s) return;
    const next = { ...s, settings: { ...s.settings, ...patch } };
    commit(next);
    edRef.current?.setSettings(next.settings);
  }, [commit]);

  const replaceScene = useCallback((next: Scene, opts?: { keepCamera?: boolean }) => {
    commit(next);
    setSelId(null);
    edRef.current?.loadScene(next, { keepCamera: opts?.keepCamera ?? false });
  }, [commit]);

  // ---- Initialisierung ------------------------------------------------------------
  useEffect(() => {
    let disposed = false;
    ensureRuntime().then(() => {
      if (disposed || !canvasRef.current) return;
      const initial = loadLocal() ?? defaultScene();
      const ed = window.Schmiede3D.createEditor(canvasRef.current, {
        onSelect: (eid: string | null) => setSelId(eid),
        onTransform: (eid: string, pos: [number, number, number]) => {
          updateEntity(eid, { pos });
        },
        onPlace: (pos: [number, number, number], shift: boolean) => {
          const item = placingRef.current;
          if (!item) return;
          const draft = item.make();
          const s = sceneRef.current!;
          if (draft.role === "player") {
            const existing = s.entities.find((e) => e.role === "player");
            if (existing) {
              updateEntity(existing.id, { pos });
              setSelId(existing.id);
              ed.select(existing.id);
            } else {
              const ent = addEntity({ ...draft, pos });
              setSelId(ent.id);
              ed.select(ent.id);
            }
          } else {
            const ent = addEntity({ ...draft, pos });
            setSelId(ent.id);
            ed.select(ent.id);
          }
          if (!shift) {
            placingRef.current = null;
            setPlacing(null);
            ed.setPlacement(null);
          }
        },
      });
      edRef.current = ed;
      sceneRef.current = initial;
      ed.loadScene(initial, { keepCamera: false });
      setScene(initial);
      pushHistory(initial);
      setReady(true);
    });
    return () => {
      disposed = true;
      edRef.current?.dispose();
      edRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auswahl an den Viewport spiegeln
  useEffect(() => { edRef.current?.select(selId); }, [selId]);
  useEffect(() => { edRef.current?.setSnapOn(snapOn); }, [snapOn]);

  useEffect(() => {
    placingRef.current = placing;
    if (!edRef.current) return;
    edRef.current.setPlacement(placing ? normalizeEntity(placing.make()) : null);
  }, [placing]);

  // Autosave
  useEffect(() => {
    if (!scene) return;
    const t = setTimeout(() => saveLocal(scene), 700);
    return () => clearTimeout(t);
  }, [scene]);

  // Tastatur
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      const tgt = ev.target as HTMLElement;
      if (tgt && (tgt.tagName === "INPUT" || tgt.tagName === "TEXTAREA" || tgt.tagName === "SELECT" || tgt.isContentEditable)) return;
      if (playing) return;
      const mod = ev.metaKey || ev.ctrlKey;
      if (mod && ev.code === "KeyZ") {
        ev.preventDefault();
        timeTravel(ev.shiftKey ? 1 : -1);
      } else if (mod && ev.code === "KeyD") {
        ev.preventDefault();
        if (selId) duplicateEntity(selId);
      } else if ((ev.code === "Delete" || ev.code === "Backspace") && selId) {
        ev.preventDefault();
        removeEntity(selId);
      } else if (ev.code === "Escape") {
        setPlacing(null);
        setSelId(null);
      } else if (ev.code === "KeyF" && selId) {
        edRef.current?.focus(selId);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selId, playing, duplicateEntity, removeEntity, timeTravel]);

  // Play-Modus
  useEffect(() => {
    if (!playing || !playRef.current || !sceneRef.current) return;
    const game = window.Schmiede3D.startGame(
      playRef.current,
      JSON.parse(JSON.stringify(sceneRef.current)),
      { onQuit: () => setPlaying(false) }
    );
    return () => game.stop();
  }, [playing]);

  // ---- KI-Aktionen ------------------------------------------------------------
  const applyAiActions = useCallback((actions: AiAction[]): string => {
    const s = sceneRef.current;
    if (!s || !actions?.length) return "Keine Änderungen.";
    let entities = [...s.entities];
    let settings = { ...s.settings };
    let added = 0, changed = 0, removed = 0, settingsChanged = false;

    for (const a of actions) {
      if (a.op === "add" && a.entity) {
        entities.push(normalizeEntity({ ...a.entity, id: a.entity.id && !entities.some(e => e.id === a.entity!.id) ? a.entity.id : newId() }));
        added++;
      } else if (a.op === "update" && a.id) {
        entities = entities.map((e) => (e.id === a.id ? normalizeEntity({ ...e, ...a.changes, id: e.id }) : e));
        changed++;
      } else if (a.op === "remove" && a.id) {
        const before = entities.length;
        entities = entities.filter((e) => e.id !== a.id);
        removed += before - entities.length;
      } else if (a.op === "settings" && a.changes) {
        settings = { ...settings, ...a.changes };
        settingsChanged = true;
      } else if (a.op === "clearEntities") {
        const keepPlayer = a.keepPlayer !== false;
        const before = entities.length;
        entities = entities.filter((e) => keepPlayer && e.role === "player");
        removed += before - entities.length;
      }
    }

    const next: Scene = { version: 1, settings, entities };
    commit(next);
    setSelId(null);
    edRef.current?.loadScene(next, { keepCamera: true });

    const parts: string[] = [];
    if (added) parts.push(`${added} hinzugefügt`);
    if (changed) parts.push(`${changed} geändert`);
    if (removed) parts.push(`${removed} entfernt`);
    if (settingsChanged) parts.push("Welt-Einstellungen angepasst");
    return parts.length ? parts.join(" · ") : "Keine Änderungen.";
  }, [commit]);

  // ---- Aktionen für die Toolbar --------------------------------------------------
  const loadTemplate = useCallback((key: string) => {
    const t = TEMPLATES.find((x) => x.key === key);
    if (!t) return;
    if (sceneRef.current && sceneRef.current.entities.length > 3 &&
      !window.confirm(`„${t.label}" laden? Die aktuelle Welt wird ersetzt (Strg+Z macht es rückgängig).`)) return;
    replaceScene(t.make());
  }, [replaceScene]);

  const doImport = useCallback(async () => {
    const s = await importJson();
    if (s) replaceScene(s);
    else if (s === null) window.alert("Datei konnte nicht gelesen werden.");
  }, [replaceScene]);

  const selEntity = scene?.entities.find((e) => e.id === selId) ?? null;

  return (
    <div className="editor">
      <Toolbar
        scene={scene}
        canUndo={histState.canUndo}
        canRedo={histState.canRedo}
        snapOn={snapOn}
        aiOpen={aiOpen}
        onUndo={() => timeTravel(-1)}
        onRedo={() => timeTravel(1)}
        onSnap={() => setSnapOn((v) => !v)}
        onTitle={(title) => patchSettings({ title })}
        onPlay={() => setPlaying(true)}
        onAi={() => setAiOpen((v) => !v)}
        onExportJson={() => scene && exportJson(scene)}
        onExportHtml={() => scene && exportHtml(scene)}
        onImport={doImport}
      />
      <div className="main">
        <Palette
          placing={placing?.key ?? null}
          onPick={(item) => setPlacing((cur) => (cur?.key === item.key ? null : item))}
          onTemplate={loadTemplate}
        />
        <div className="viewport">
          <canvas ref={canvasRef} tabIndex={0} />
          {!ready && <div className="loading">⚒️ Schmiede wird angeheizt …</div>}
          {placing && (
            <div className="placebanner">
              {placing.icon} <b>{placing.label}</b> platzieren — klicken zum Setzen, <kbd>Shift</kbd> = mehrere, <kbd>Esc</kbd> = abbrechen
            </div>
          )}
          <div className="viewhint">
            Klick = auswählen · Ziehen = verschieben · <kbd>Shift</kbd>+Ziehen = Höhe · Leerer Klick+Ziehen = drehen · Rechtsklick = schwenken · Rad = Zoom
          </div>
        </div>
        <Inspector
          scene={scene}
          entity={selEntity}
          onEntity={(patch) => selEntity && updateEntity(selEntity.id, patch)}
          onSettings={patchSettings}
          onDelete={() => selEntity && removeEntity(selEntity.id)}
          onDuplicate={() => selEntity && duplicateEntity(selEntity.id)}
          onSelect={setSelId}
        />
      </div>
      {aiOpen && (
        <AIPanel
          getScene={() => sceneRef.current}
          onActions={applyAiActions}
          onClose={() => setAiOpen(false)}
        />
      )}
      {playing && (
        <div className="playwrap">
          <div ref={playRef} className="playstage" />
          <button className="playclose" onClick={() => setPlaying(false)}>✕ Editor</button>
        </div>
      )}
    </div>
  );
}
