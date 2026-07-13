import { Scene, normalizeScene } from "./types";
import { asset } from "./asset";

const KEY = "schmiede3d.scene.v1";
export const THREE_VERSION = "0.185.1";

export function saveLocal(scene: Scene) {
  try {
    localStorage.setItem(KEY, JSON.stringify(scene));
  } catch {
    // Speicher voll / privater Modus — Autosave still schlucken
  }
}

export function loadLocal(): Scene | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    return normalizeScene(JSON.parse(raw));
  } catch {
    return null;
  }
}

function download(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function slug(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[äöüß]/g, (c) => ({ ä: "ae", ö: "oe", ü: "ue", ß: "ss" }[c] as string))
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "spiel"
  );
}

export function exportJson(scene: Scene) {
  download(`${slug(scene.settings.title)}.spiel.json`, JSON.stringify(scene, null, 2), "application/json");
}

export function importJson(): Promise<Scene | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      const reader = new FileReader();
      reader.onload = () => {
        try {
          resolve(normalizeScene(JSON.parse(String(reader.result))));
        } catch {
          resolve(null);
        }
      };
      reader.readAsText(file);
    };
    input.click();
  });
}

// Eigenständige HTML-Datei: Runtime + Szene in eine Datei gebacken.
// Three.js kommt per Import-Map vom CDN (Datei bleibt klein, braucht Internet).
export async function exportHtml(scene: Scene) {
  const runtimeSrc = await fetch(asset("/runtime.js")).then((r) => r.text());
  const sceneJson = JSON.stringify(scene).replace(/</g, "\\u003c");
  const title = scene.settings.title.replace(/[<>&]/g, "");

  const html = `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title}</title>
<style>
  html, body { margin: 0; height: 100%; background: #0e0f12; overflow: hidden; }
  #stage { position: fixed; inset: 0; }
</style>
<script type="importmap">
{ "imports": { "three": "https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}/build/three.module.js" } }
</script>
</head>
<body>
<div id="stage"></div>
<script type="module">
${runtimeSrc}
window.Schmiede3D.startGame(document.getElementById("stage"), ${sceneJson}, { standalone: true });
</script>
</body>
</html>`;

  download(`${slug(scene.settings.title)}.html`, html, "text/html");
}
