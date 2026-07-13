"use client";

import { useEffect, useRef, useState } from "react";
import { Entity, Scene, Settings } from "@/lib/types";

export interface AiAction {
  op: "add" | "update" | "remove" | "settings" | "clearEntities";
  entity?: Partial<Entity>;
  id?: string;
  changes?: Partial<Entity> & Partial<Settings>;
  keepPlayer?: boolean;
}

interface Msg {
  role: "user" | "assistant";
  content: string;
  meta?: string;
}

const QUICK = [
  "Baue mir ein kleines Jump'n'Run mit 10 Münzen",
  "Füge 3 Gegner hinzu, die mich verfolgen",
  "Baue einen Parcours mit Schlüssel, Tür und Zeitlimit",
  "Mach den Spieler schneller und lass ihn doppelt springen",
];

export default function AIPanel(props: {
  getScene: () => Scene | null;
  onActions: (actions: AiAction[]) => string;
  onClose: () => void;
}) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight, behavior: "smooth" });
  }, [msgs, busy]);

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || busy) return;
    const history = [...msgs, { role: "user" as const, content }];
    setMsgs(history);
    setInput("");
    setBusy(true);
    try {
      // Auf GitHub Pages gibt es keinen Server → freundlicher Hinweis statt Fehler.
      if (process.env.NEXT_PUBLIC_AI_DISABLED === "1") {
        setMsgs((m) => [...m, {
          role: "assistant",
          content:
            "Der KI-Assistent braucht einen Server und läuft in dieser Online-Demo (GitHub Pages) nicht. Klone das Projekt und starte es lokal mit npm run dev + API-Schlüssel, oder deploye es auf Vercel — dann baue ich dir ganze Level per Chat.",
        }]);
        return;
      }
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: history.map((m) => ({ role: m.role, content: m.content })),
          scene: props.getScene(),
        }),
      });
      if (!res.ok || !(res.headers.get("content-type") || "").includes("application/json")) {
        setMsgs((m) => [...m, {
          role: "assistant",
          content:
            "Der KI-Assistent ist gerade nicht erreichbar — läuft dieses Projekt vielleicht als statische Demo ohne Server? Lokal mit npm run dev + API-Schlüssel funktioniert er.",
        }]);
        return;
      }
      const data = await res.json();
      if (data.error === "no_key") {
        setMsgs((m) => [...m, {
          role: "assistant",
          content:
            "Der KI-Assistent braucht noch einen API-Schlüssel. Lege eine Datei .env.local an mit:\n\nANTHROPIC_API_KEY=sk-ant-…\n\n(oder AI_GATEWAY_API_KEY für das Vercel AI Gateway) und starte den Dev-Server neu.",
        }]);
      } else if (data.error) {
        setMsgs((m) => [...m, { role: "assistant", content: "Das hat leider nicht geklappt: " + (data.message || data.error) }]);
      } else {
        const summary = data.actions?.length ? props.onActions(data.actions) : "";
        setMsgs((m) => [...m, { role: "assistant", content: data.reply || "Erledigt!", meta: summary || undefined }]);
      }
    } catch (err) {
      setMsgs((m) => [...m, { role: "assistant", content: "Netzwerkfehler: " + String(err) }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ai-panel">
      <div className="ai-head">
        <span>✦ KI-Assistent</span>
        <button className="mini-btn" onClick={props.onClose}>✕</button>
      </div>
      <div className="ai-body" ref={bodyRef}>
        {msgs.length === 0 && (
          <div className="ai-intro">
            Sag mir, was ich bauen oder ändern soll — ich bearbeite deine Welt direkt.
            <div className="ai-quick">
              {QUICK.map((q) => (
                <button key={q} onClick={() => send(q)}>{q}</button>
              ))}
            </div>
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={"ai-msg " + m.role}>
            <div className="ai-bubble">{m.content}</div>
            {m.meta && <div className="ai-meta">⚒ {m.meta}</div>}
          </div>
        ))}
        {busy && <div className="ai-msg assistant"><div className="ai-bubble thinking">schmiedet<span className="dots">…</span></div></div>}
      </div>
      <form
        className="ai-input"
        onSubmit={(e) => { e.preventDefault(); send(input); }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="z. B. „Baue einen Parcours über Lava“"
          disabled={busy}
        />
        <button type="submit" disabled={busy || !input.trim()}>➤</button>
      </form>
    </div>
  );
}
