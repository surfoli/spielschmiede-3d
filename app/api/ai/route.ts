import { generateText, Output } from "ai";
import { anthropic } from "@ai-sdk/anthropic";
import { z } from "zod";

export const maxDuration = 300;

const vec3 = z.array(z.number()).min(3).max(3).describe("[x, y, z]");

const behaviorSchema = z.object({
  type: z.enum(["patrol", "rotate", "follow", "bob", "shooter", "bounce"]),
  axis: z.enum(["x", "y", "z"]).optional(),
  dist: z.number().optional(),
  speed: z.number().optional(),
  height: z.number().optional(),
  range: z.number().optional(),
  cooldown: z.number().optional(),
  strength: z.number().optional(),
});

const entitySchema = z.object({
  id: z.string().optional(),
  name: z.string(),
  role: z.enum(["player", "block", "enemy", "collectible", "goal", "checkpoint", "key", "door", "hazard", "decor", "light", "sign"]),
  shape: z.enum(["box", "sphere", "cylinder", "cone", "ramp", "torus", "capsule"]).optional(),
  pos: vec3,
  rot: vec3.optional(),
  scale: vec3,
  color: z.string().describe("Hex, z. B. #ff8a3d"),
  emissive: z.number().min(0).max(1).optional(),
  opacity: z.number().min(0).max(1).optional(),
  physics: z.enum(["static", "none"]).optional(),
  behaviors: z.array(behaviorSchema).optional(),
  points: z.number().optional(),
  text: z.string().optional(),
  light: z.object({ intensity: z.number(), distance: z.number() }).optional(),
  speed: z.number().optional(),
  jump: z.number().optional(),
  doubleJump: z.boolean().optional(),
});

const settingsPatchSchema = z.object({
  title: z.string().optional(),
  instructions: z.string().optional(),
  skyColor: z.string().optional(),
  horizonColor: z.string().optional(),
  fog: z.number().min(0).max(1).optional(),
  ground: z.boolean().optional(),
  groundColor: z.string().optional(),
  groundSize: z.number().optional(),
  gravity: z.number().optional(),
  view: z.enum(["third", "first"]).optional(),
  winCondition: z.enum(["goal", "collectAll", "score", "none"]).optional(),
  winScore: z.number().optional(),
  lives: z.number().optional(),
  deathY: z.number().optional(),
  timeLimit: z.number().optional(),
});

const actionSchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("add"), entity: entitySchema }),
  z.object({ op: z.literal("update"), id: z.string(), changes: entitySchema.partial() }),
  z.object({ op: z.literal("remove"), id: z.string() }),
  z.object({ op: z.literal("settings"), changes: settingsPatchSchema }),
  z.object({ op: z.literal("clearEntities"), keepPlayer: z.boolean().optional() }),
]);

const resultSchema = z.object({
  reply: z.string().describe("Kurze, freundliche Antwort auf Deutsch — was wurde gebaut/geändert und warum."),
  actions: z.array(actionSchema),
});

const SYSTEM = `Du bist der Level-Designer der "Spielschmiede 3D", eines Browser-Editors für 3D-Spiele.
Du bearbeitest die Spielszene ausschließlich über die "actions" im Ausgabeformat. Antworte in "reply" immer auf Deutsch, kurz und begeistert.

WELT & KOORDINATEN
- Y zeigt nach oben, der Boden liegt bei y=0. Einheiten = Meter. Der Spieler ist ~1,8 m hoch und springt standardmäßig ~2,4 m hoch und ~4-5 m weit.
- Ein Objekt mit Höhe h steht auf dem Boden bei pos.y = h/2. Plattform-Abstände: horizontal max. 4 m Lücke, vertikal max. 1,5 m Stufen.
- "scale" ist die Größe in Metern [Breite, Höhe, Tiefe]; Basisformen sind 1×1×1.

ROLLEN
- player: Startpunkt (nur EINER!). Felder: speed (m/s), jump (Sprunghöhe m), doubleJump. Behavior "shooter" erlaubt Schießen.
- block: feste, begehbare Geometrie (physics "static").
- collectible: Münze, gibt "points" Punkte, dreht sich am besten (behavior rotate).
- enemy: verletzt den Spieler; per Sprung auf den Kopf oder Geschoss besiegbar (+100 Punkte). Behaviors: patrol (hin/her) oder follow (verfolgt).
- hazard: verletzt bei Berührung (Lava, Fallen). Rotierende Balken: box + behavior rotate.
- goal: Ziel-Portal (torus) — Berührung = Sieg.
- checkpoint: Rücksetzpunkt — Berührung setzt den Respawn-Punkt (Fahnenmast).
- key: Schlüssel zum Einsammeln (physics none, gern rotate+bob).
- door: verschlossene Tür (static) — öffnet sich bei Berührung, wenn der Spieler einen Schlüssel hat (1 Schlüssel pro Tür).
- light: Punktlicht mit light:{intensity, distance} — für Stimmung, gern mit emissive 1.
- sign: Schild mit "text".
- decor: Deko ohne Funktion (physics "static" macht sie fest, "none" durchlässig).

VERHALTEN (behaviors)
- patrol {axis, dist, speed}: pendelt um die Startposition — auch für fahrende Plattformen!
- rotate {axis, speed}: dreht dauerhaft (Grad/s).
- follow {speed, range}: Gegner jagt den Spieler.
- bob {height, speed}: schwebt auf und ab.
- shooter {cooldown, speed}: NUR für den Spieler.
- bounce {strength}: Sprungfeld — katapultiert den Spieler beim Landen nach oben (strength ≈ 10–20 = Absprungtempo).

EINSTELLUNGEN (op "settings")
- skyColor/horizonColor/fog für Stimmung (Nacht: dunkle Farben + fog 0.4-0.6 + light-Objekte).
- view: "third" oder "first". winCondition: goal | collectAll | score | none. ground false = schwebende Inseln (deathY beachten!).
- timeLimit: Zeitlimit in Sekunden (0 = aus) für Rennen gegen die Uhr.

ARBEITSWEISE
- Für Änderungen an bestehenden Objekten nutze deren "id" aus der Szene (op update/remove).
- Für ein komplett neues Level: erst {op:"clearEntities", keepPlayer:true}, dann alle adds. Wenn kein Spieler existiert, füge einen hinzu.
- Baue großzügig und liebevoll: Deko, Lichter, Schilder mit Hinweisen, stimmige Farben. Denke an Erreichbarkeit aller Plattformen und eine faire Schwierigkeit.
- Objekte niemals ineinander stecken; Münzen ~1-1.5 m über der Plattform platzieren.`;

export async function POST(req: Request) {
  let body: { messages?: { role: string; content: string }[]; scene?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }

  const hasAnthropic = !!process.env.ANTHROPIC_API_KEY;
  const hasGateway = !!process.env.AI_GATEWAY_API_KEY;
  if (!hasAnthropic && !hasGateway) {
    return Response.json({ error: "no_key" });
  }

  const model = hasAnthropic ? anthropic("claude-opus-4-8") : "anthropic/claude-opus-4-8";
  const messages = (body.messages ?? [])
    .filter((m) => m.role === "user" || m.role === "assistant")
    .slice(-12)
    .map((m) => ({ role: m.role as "user" | "assistant", content: String(m.content ?? "") }));

  if (messages.length === 0) return Response.json({ error: "bad_request" }, { status: 400 });

  try {
    const { output } = await generateText({
      model,
      system: SYSTEM + "\n\nAKTUELLE SZENE (JSON):\n" + JSON.stringify(body.scene ?? {}),
      messages,
      output: Output.object({ schema: resultSchema }),
      maxOutputTokens: 32000,
    });
    return Response.json(output);
  } catch (err) {
    console.error("[ai]", err);
    return Response.json(
      { error: "server", message: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
