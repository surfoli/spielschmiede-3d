"use client";

import {
  BEHAVIOR_META, Behavior, BehaviorType, Entity, Scene, Settings, Shape,
  roleLabel, shapeLabel,
} from "@/lib/types";

const SHAPES: Shape[] = ["box", "sphere", "cylinder", "cone", "ramp", "torus", "capsule"];

function Num(props: { label: string; value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number }) {
  return (
    <label className="field num">
      <span>{props.label}</span>
      <input
        type="number"
        value={Number.isFinite(props.value) ? Math.round(props.value * 100) / 100 : 0}
        step={props.step ?? 0.5}
        min={props.min}
        max={props.max}
        onChange={(e) => {
          const v = parseFloat(e.target.value);
          if (Number.isFinite(v)) props.onChange(v);
        }}
      />
    </label>
  );
}

function Slider(props: { label: string; value: number; onChange: (v: number) => void; min: number; max: number; step: number }) {
  return (
    <label className="field slider">
      <span>{props.label}</span>
      <input type="range" min={props.min} max={props.max} step={props.step} value={props.value}
        onChange={(e) => props.onChange(parseFloat(e.target.value))} />
      <em>{Math.round(props.value * 100) / 100}</em>
    </label>
  );
}

function Color(props: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="field color">
      <span>{props.label}</span>
      <input type="color" value={props.value} onChange={(e) => props.onChange(e.target.value)} />
    </label>
  );
}

// ---------------------------------------------------------------------------

export default function Inspector(props: {
  scene: Scene | null;
  entity: Entity | null;
  onEntity: (patch: Partial<Entity>) => void;
  onSettings: (patch: Partial<Settings>) => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onSelect: (id: string | null) => void;
}) {
  const { scene, entity } = props;
  if (!scene) return <aside className="inspector" />;

  return (
    <aside className="inspector">
      {entity ? (
        <EntityPanel key={entity.id} entity={entity} onEntity={props.onEntity} onDelete={props.onDelete} onDuplicate={props.onDuplicate} />
      ) : (
        <WorldPanel settings={scene.settings} onSettings={props.onSettings} />
      )}
      <div className="panel-title">Objekte ({scene.entities.length})</div>
      <div className="obj-list">
        {scene.entities.map((e) => (
          <button
            key={e.id}
            className={"obj-item" + (entity?.id === e.id ? " on" : "")}
            onClick={() => props.onSelect(e.id)}
          >
            <span className="obj-dot" style={{ background: e.color }} />
            {e.name}
            <small>{roleLabel(e.role)}</small>
          </button>
        ))}
      </div>
    </aside>
  );
}

// ---------------------------------------------------------------------------

function EntityPanel(props: { entity: Entity; onEntity: (p: Partial<Entity>) => void; onDelete: () => void; onDuplicate: () => void }) {
  const { entity: e, onEntity } = props;
  const setVec = (key: "pos" | "rot" | "scale", i: number, v: number) => {
    const arr = [...e[key]] as [number, number, number];
    arr[i] = key === "scale" ? Math.max(0.05, v) : v;
    onEntity({ [key]: arr });
  };

  const addBehavior = (t: BehaviorType) => {
    onEntity({ behaviors: [...e.behaviors, { ...BEHAVIOR_META[t].defaults }] });
  };
  const setBehavior = (i: number, patch: Partial<Behavior>) => {
    onEntity({ behaviors: e.behaviors.map((b, j) => (j === i ? { ...b, ...patch } : b)) });
  };
  const removeBehavior = (i: number) => {
    onEntity({ behaviors: e.behaviors.filter((_, j) => j !== i) });
  };

  const availableBehaviors = (Object.keys(BEHAVIOR_META) as BehaviorType[]).filter(
    (t) => (t === "shooter" ? e.role === "player" : true)
  );

  return (
    <div className="panel">
      <div className="panel-head">
        <span className="role-badge">{roleLabel(e.role)}</span>
        <input className="name-input" value={e.name} onChange={(ev) => onEntity({ name: ev.target.value })} spellCheck={false} />
      </div>

      <div className="row3">
        <Num label="X" value={e.pos[0]} onChange={(v) => setVec("pos", 0, v)} />
        <Num label="Y" value={e.pos[1]} onChange={(v) => setVec("pos", 1, v)} />
        <Num label="Z" value={e.pos[2]} onChange={(v) => setVec("pos", 2, v)} />
      </div>
      <div className="row3">
        <Num label="B" value={e.scale[0]} step={0.25} min={0.05} onChange={(v) => setVec("scale", 0, v)} />
        <Num label="H" value={e.scale[1]} step={0.25} min={0.05} onChange={(v) => setVec("scale", 1, v)} />
        <Num label="T" value={e.scale[2]} step={0.25} min={0.05} onChange={(v) => setVec("scale", 2, v)} />
      </div>
      <div className="row3">
        <Num label="↻X" value={e.rot[0]} step={15} onChange={(v) => setVec("rot", 0, v)} />
        <Num label="↻Y" value={e.rot[1]} step={15} onChange={(v) => setVec("rot", 1, v)} />
        <Num label="↻Z" value={e.rot[2]} step={15} onChange={(v) => setVec("rot", 2, v)} />
      </div>

      <label className="field select">
        <span>Form</span>
        <select value={e.shape} onChange={(ev) => onEntity({ shape: ev.target.value as Shape })}>
          {SHAPES.map((s) => <option key={s} value={s}>{shapeLabel(s)}</option>)}
        </select>
      </label>

      <Color label="Farbe" value={e.color} onChange={(color) => onEntity({ color })} />
      <Slider label="Leuchten" value={e.emissive ?? 0} min={0} max={1} step={0.05} onChange={(emissive) => onEntity({ emissive })} />
      <Slider label="Deckkraft" value={e.opacity ?? 1} min={0.1} max={1} step={0.05} onChange={(opacity) => onEntity({ opacity })} />

      {e.role !== "player" && (
        <label className="field check">
          <input type="checkbox" checked={e.physics === "static"} onChange={(ev) => onEntity({ physics: ev.target.checked ? "static" : "none" })} />
          <span>Fest (Spieler kollidiert damit)</span>
        </label>
      )}

      {e.role === "collectible" && (
        <Num label="Punkte" value={e.points ?? 10} step={5} min={0} onChange={(points) => onEntity({ points })} />
      )}
      {e.role === "sign" && (
        <label className="field">
          <span>Text</span>
          <textarea value={e.text ?? ""} rows={2} onChange={(ev) => onEntity({ text: ev.target.value })} />
        </label>
      )}
      {e.role === "light" && (
        <>
          <Slider label="Helligkeit" value={e.light?.intensity ?? 30} min={1} max={120} step={1}
            onChange={(v) => onEntity({ light: { intensity: v, distance: e.light?.distance ?? 16 } })} />
          <Slider label="Reichweite" value={e.light?.distance ?? 16} min={2} max={60} step={1}
            onChange={(v) => onEntity({ light: { intensity: e.light?.intensity ?? 30, distance: v } })} />
        </>
      )}
      {e.role === "player" && (
        <>
          <Slider label="Tempo" value={e.speed ?? 8} min={2} max={20} step={0.5} onChange={(speed) => onEntity({ speed })} />
          <Slider label="Sprunghöhe" value={e.jump ?? 2.4} min={0.5} max={8} step={0.1} onChange={(jump) => onEntity({ jump })} />
          <label className="field check">
            <input type="checkbox" checked={!!e.doubleJump} onChange={(ev) => onEntity({ doubleJump: ev.target.checked })} />
            <span>Doppelsprung</span>
          </label>
        </>
      )}

      <div className="panel-title">Verhalten</div>
      {e.behaviors.length === 0 && <div className="hint-text">Noch kein Verhalten — unten hinzufügen.</div>}
      {e.behaviors.map((b, i) => {
        const meta = BEHAVIOR_META[b.type];
        if (!meta) return null;
        return (
          <div className="behavior" key={i}>
            <div className="behavior-head">
              <b>{meta.label}</b>
              <button className="mini-btn" onClick={() => removeBehavior(i)} title="Entfernen">✕</button>
            </div>
            <div className="behavior-hint">{meta.hint}</div>
            {meta.fields.map((f) =>
              f.isAxis ? (
                <label className="field select" key={String(f.key)}>
                  <span>{f.label}</span>
                  <select value={b.axis ?? "x"} onChange={(ev) => setBehavior(i, { axis: ev.target.value as Behavior["axis"] })}>
                    <option value="x">X (links/rechts)</option>
                    <option value="y">Y (hoch/runter)</option>
                    <option value="z">Z (vor/zurück)</option>
                  </select>
                </label>
              ) : (
                <Slider
                  key={String(f.key)}
                  label={f.label}
                  value={(b[f.key] as number) ?? (meta.defaults[f.key] as number) ?? 0}
                  min={f.min} max={f.max} step={f.step}
                  onChange={(v) => setBehavior(i, { [f.key]: v })}
                />
              )
            )}
          </div>
        );
      })}
      <label className="field select">
        <span>+ Verhalten</span>
        <select value="" onChange={(ev) => { if (ev.target.value) addBehavior(ev.target.value as BehaviorType); }}>
          <option value="">wählen …</option>
          {availableBehaviors.map((t) => <option key={t} value={t}>{BEHAVIOR_META[t].label}</option>)}
        </select>
      </label>

      <div className="btn-row">
        <button className="btn" onClick={props.onDuplicate}>⧉ Duplizieren</button>
        <button className="btn danger" onClick={props.onDelete}>🗑 Löschen</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function WorldPanel(props: { settings: Settings; onSettings: (p: Partial<Settings>) => void }) {
  const { settings: s, onSettings } = props;
  return (
    <div className="panel">
      <div className="panel-head"><span className="role-badge world">Welt</span><b>Einstellungen</b></div>

      <label className="field">
        <span>Anleitung (wird beim Start gezeigt)</span>
        <textarea value={s.instructions} rows={2} onChange={(e) => onSettings({ instructions: e.target.value })} />
      </label>

      <label className="field select">
        <span>Kamera</span>
        <select value={s.view} onChange={(e) => onSettings({ view: e.target.value as Settings["view"] })}>
          <option value="third">Verfolger-Kamera (3rd Person)</option>
          <option value="first">Ego-Perspektive (1st Person)</option>
        </select>
      </label>

      <label className="field select">
        <span>Siegbedingung</span>
        <select value={s.winCondition} onChange={(e) => onSettings({ winCondition: e.target.value as Settings["winCondition"] })}>
          <option value="goal">Ziel-Portal erreichen</option>
          <option value="collectAll">Alle Münzen sammeln</option>
          <option value="score">Punktzahl erreichen</option>
          <option value="none">Keine (Sandbox)</option>
        </select>
      </label>
      {s.winCondition === "score" && (
        <Num label="Ziel-Punkte" value={s.winScore} step={50} min={10} onChange={(winScore) => onSettings({ winScore })} />
      )}
      <Num label="Leben" value={s.lives} step={1} min={1} max={9} onChange={(lives) => onSettings({ lives })} />
      <Num label="Zeitlimit (s)" value={s.timeLimit} step={10} min={0} onChange={(timeLimit) => onSettings({ timeLimit })} />

      <div className="panel-title">Himmel & Boden</div>
      <Color label="Himmel" value={s.skyColor} onChange={(skyColor) => onSettings({ skyColor })} />
      <Color label="Horizont" value={s.horizonColor} onChange={(horizonColor) => onSettings({ horizonColor })} />
      <Slider label="Nebel" value={s.fog} min={0} max={1} step={0.05} onChange={(fog) => onSettings({ fog })} />
      <label className="field check">
        <input type="checkbox" checked={s.ground} onChange={(e) => onSettings({ ground: e.target.checked })} />
        <span>Boden (aus = schwebende Inseln)</span>
      </label>
      {s.ground && (
        <>
          <Color label="Bodenfarbe" value={s.groundColor} onChange={(groundColor) => onSettings({ groundColor })} />
          <Num label="Bodengröße" value={s.groundSize} step={20} min={20} max={1000} onChange={(groundSize) => onSettings({ groundSize })} />
        </>
      )}

      <div className="panel-title">Physik</div>
      <Slider label="Schwerkraft" value={s.gravity} min={4} max={50} step={1} onChange={(gravity) => onSettings({ gravity })} />
      <Num label="Sturz-Grenze (Y)" value={s.deathY} step={5} onChange={(deathY) => onSettings({ deathY })} />

      <div className="hint-text">Tipp: Klicke ein Objekt im Viewport an, um seine Eigenschaften zu bearbeiten.</div>
    </div>
  );
}
