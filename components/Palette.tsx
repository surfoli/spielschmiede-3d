"use client";

import { PALETTE, PaletteItem } from "@/lib/types";
import { TEMPLATES } from "@/lib/templates";

export default function Palette(props: {
  placing: string | null;
  onPick: (item: PaletteItem) => void;
  onTemplate: (key: string) => void;
}) {
  return (
    <aside className="palette">
      <div className="panel-title">Bausteine</div>
      <div className="pal-grid">
        {PALETTE.map((item) => (
          <button
            key={item.key}
            className={"pal-item" + (props.placing === item.key ? " on" : "")}
            onClick={() => props.onPick(item)}
            title={`${item.label} platzieren`}
          >
            <span className="pal-icon">{item.icon}</span>
            <span className="pal-label">{item.label}</span>
          </button>
        ))}
      </div>

      <div className="panel-title">Vorlagen</div>
      <div className="tpl-list">
        {TEMPLATES.map((t) => (
          <button key={t.key} className="tpl-item" onClick={() => props.onTemplate(t.key)} title={t.hint}>
            <span className="tpl-emoji">{t.emoji}</span>
            <span>
              <b>{t.label}</b>
              <small>{t.hint}</small>
            </span>
          </button>
        ))}
      </div>
    </aside>
  );
}
