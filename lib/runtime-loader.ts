// Lädt public/runtime.js als ES-Modul zur Laufzeit.
// Der Import von "three" wird auf die lokale Kopie in /public/vendor umgebogen,
// damit weder Bundler noch Import-Map nötig sind.
import { asset } from "./asset";

let promise: Promise<void> | null = null;

export function ensureRuntime(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.Schmiede3D) return Promise.resolve();
  if (promise) return promise;

  promise = (async () => {
    const src = await fetch(asset("/runtime.js"), { cache: "no-cache" }).then((r) => r.text());
    const patched = src.replace(
      'import * as THREE from "three";',
      `import * as THREE from "${location.origin}${asset("/vendor/three.module.js")}";`
    );
    const url = URL.createObjectURL(new Blob([patched], { type: "text/javascript" }));
    await new Promise<void>((resolve, reject) => {
      window.addEventListener("schmiede3d-ready", () => resolve(), { once: true });
      const el = document.createElement("script");
      el.type = "module";
      el.src = url;
      el.onerror = () => reject(new Error("Runtime konnte nicht geladen werden"));
      document.head.appendChild(el);
    });
  })();
  return promise;
}
