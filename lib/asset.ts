// Basispfad für Assets aus /public. Leer bei lokal/Vercel, "/spielschmiede-3d"
// auf GitHub Pages (per NEXT_PUBLIC_BASE_PATH zur Build-Zeit gesetzt).
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";

// Absoluten public-Pfad um den Basispfad ergänzen (z. B. "/runtime.js").
export function asset(path: string): string {
  return BASE + path;
}
