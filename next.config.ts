import type { NextConfig } from "next";

// Für GitHub Pages: statischer Export unter einem Unterpfad (/spielschmiede-3d).
// Lokal & auf Vercel bleibt alles unverändert (keine der Variablen gesetzt).
const isPages = process.env.GITHUB_PAGES === "true";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const nextConfig: NextConfig = {
  reactCompiler: true,
  ...(isPages
    ? {
        output: "export",
        basePath,
        assetPrefix: basePath || undefined,
        images: { unoptimized: true },
        trailingSlash: true,
      }
    : {}),
};

export default nextConfig;
