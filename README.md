# ⚒ Spielschmiede 3D

Ein 3D-Spiele-Editor für den Browser: **hochkomplexe Spiele bauen, super simpel bedienen.**
Objekte per Klick platzieren, Eigenschaften und Verhalten zuweisen, sofort spielen — und auf Wunsch baut die KI ganze Level für dich.

### ▶ [Live-Demo öffnen](https://surfoli.github.io/spielschmiede-3d/)

Editor, Play-Modus, Vorlagen und HTML-Export laufen komplett im Browser. Der KI-Assistent ist in der Online-Demo deaktiviert (er braucht einen Server) — lokal mit eigenem API-Schlüssel funktioniert er (siehe unten).

## Starten

```bash
npm install
npm run dev
```

Dann [http://localhost:3000](http://localhost:3000) öffnen. Beim ersten Start ist die Vorlage **Himmelsstürmer** geladen — einfach oben rechts auf **▶ Spielen** klicken.

## Was der Editor kann

- **Bausteine**: Blöcke, Plattformen, Rampen, Sprungfelder, Münzen, Schlüssel, Türen, Checkpoints, Gegner, Jäger, Lava, Dreh-Fallen, Ziel-Portale, Lichter, Schilder, Deko — per Klick in die 3D-Welt setzen.
- **Verhalten** kombinieren: Patrouille (auch fahrende Plattformen!), Drehen, Verfolgen, Schweben, Schießen, Sprungfeld.
- **Physik**: Schwerkraft, Springen (+ Doppelsprung), Kollisionen, bewegliche Plattformen tragen den Spieler, auf Gegner springen besiegt sie.
- **Spielmechaniken**: Schlüssel öffnen Türen, Checkpoints setzen den Rücksetzpunkt, optionales Zeitlimit für Rennen gegen die Uhr.
- **Kameras**: Verfolger-Kamera (3rd Person) oder Ego-Perspektive (1st Person).
- **Siegbedingungen**: Ziel erreichen, alle Münzen sammeln, Punktzahl erreichen — plus Leben & Game Over.
- **Welt-Stimmung**: Himmel, Horizont, Nebel, Boden, Punktlichter.
- **Vorlagen**: Himmelsstürmer (Jump'n'Run), Kristall-Labyrinth (Ego-Perspektive), Glut-Arena (Shooter), Uhrwerk-Tempel (Zeitlimit, Schlüssel & Tür), Leere Welt.
- **Undo/Redo, Autosave** (localStorage), **Speichern/Öffnen** als `.json`.
- **HTML-Export**: Das fertige Spiel als *einzelne HTML-Datei* — verschicken, doppelklicken, spielen (braucht Internet für die Three.js-Bibliothek vom CDN).

## Bedienung im Editor

| Aktion | Eingabe |
|---|---|
| Objekt auswählen / verschieben | Klick / Ziehen |
| Höhe ändern | `Shift` + Ziehen |
| Kamera drehen | auf leere Fläche klicken + ziehen |
| Kamera schwenken | Rechtsklick + Ziehen |
| Zoom | Mausrad |
| Duplizieren / Löschen | `Strg/Cmd+D` / `Entf` |
| Rückgängig / Wiederholen | `Strg/Cmd+Z` / `+Shift` |
| Objekt fokussieren | `F` |

## KI-Assistent einrichten (optional)

Der ✦ KI-Assistent baut und ändert Level per Chat („Baue einen Parcours über Lava"). Dafür:

```bash
cp .env.local.example .env.local
# ANTHROPIC_API_KEY eintragen (oder AI_GATEWAY_API_KEY)
npm run dev
```

## Technik

- Next.js (App Router) + React für das Editor-UI
- Three.js für 3D — Editor-Viewport **und** Spiel-Runtime teilen sich [`public/runtime.js`](public/runtime.js); dieselbe Datei wird in den HTML-Export eingebettet
- Eigene, bewusst einfache AABB-Physik (kein Physik-Framework nötig)
- KI-Route: AI SDK + Claude (`app/api/ai/route.ts`) — die KI bearbeitet die Szene über strukturierte JSON-Aktionen
