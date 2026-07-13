"use client";

import { Scene } from "@/lib/types";

export default function Toolbar(props: {
  scene: Scene | null;
  canUndo: boolean;
  canRedo: boolean;
  snapOn: boolean;
  aiOpen: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSnap: () => void;
  onTitle: (t: string) => void;
  onPlay: () => void;
  onAi: () => void;
  onExportJson: () => void;
  onExportHtml: () => void;
  onImport: () => void;
}) {
  const { scene } = props;
  return (
    <header className="toolbar">
      <div className="brand">
        <span className="brand-mark">⚒</span>
        <span className="brand-name">Spiel<em>schmiede</em> 3D</span>
      </div>

      <input
        className="title-input"
        value={scene?.settings.title ?? ""}
        placeholder="Spieltitel"
        onChange={(e) => props.onTitle(e.target.value)}
        spellCheck={false}
      />

      <div className="tb-group">
        <button className="tb-btn" title="Rückgängig (Strg+Z)" disabled={!props.canUndo} onClick={props.onUndo}>↩</button>
        <button className="tb-btn" title="Wiederholen (Strg+Shift+Z)" disabled={!props.canRedo} onClick={props.onRedo}>↪</button>
        <button className={"tb-btn" + (props.snapOn ? " on" : "")} title="Am Raster einrasten" onClick={props.onSnap}>⌗</button>
      </div>

      <div className="tb-spacer" />

      <div className="tb-group">
        <button className="tb-btn wide" onClick={props.onImport} title="Spiel-Datei (.json) öffnen">Öffnen</button>
        <button className="tb-btn wide" onClick={props.onExportJson} title="Als .json speichern">Speichern</button>
        <button className="tb-btn wide" onClick={props.onExportHtml} title="Fertiges Spiel als einzelne HTML-Datei exportieren">HTML-Export</button>
      </div>

      <button className={"tb-btn ai" + (props.aiOpen ? " on" : "")} onClick={props.onAi} title="KI-Assistent">
        ✦ KI-Assistent
      </button>

      <button className="play-btn" onClick={props.onPlay} title="Spiel testen">▶ Spielen</button>
    </header>
  );
}
