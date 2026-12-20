# Fire on the Land

Graphic Novel, Font AS Dehcho und das Werkzeug *Adoption Scenarios* rund um die Scotty-Creek-Forschungsstation. Live auf fireontheland.org (GitHub Pages, `CNAME`). Früherer Projektname: Noveco. Allgemeine Regeln stehen in `~/.claude/CLAUDE.md`.

## Wo was liegt
- `README.md`: was das Projekt ist, die drei Bereiche, die Daten.
- `BRIEFING.md`: Hintergrund, offene Bau-Schritte und Anhang A (Sentinel-2-Rezept) für Adoption Scenarios.
- `index.html`, `app.js`, `app.css`, `site.js`: Seite und Werkzeug, statisch, kein Build.
- `scripts/`: `serve.py` (Vorschau), `fetch-sentinel.mjs` (Kacheln), Bild- und Kartenskripte.
- `_inbox/`: Originalmaterial, das noch aufbereitet wird. Privat, nicht eingecheckt.
- `game/`: nur der Prototyp ist öffentlich; alles andere dort bleibt per `.gitignore` privat.

## Regeln
- **Das Repo ist öffentlich.** Scans, PDFs und Rohmaterial bleiben in `_inbox/` bzw. ignoriert in `game/`.
- `CDSE_CLIENT_SECRET` (Copernicus) nie ins Frontend und nie ins Repo; `fetch-sentinel.mjs` läuft nur lokal.
- Indigene Orts- und Eigennamen (Dehcho, Łı́ı́dlı̨ı̨ Kų́ę́ …) exakt mit Diakritika schreiben; der Font muss sie tragen.
- `main` ist live. Nach `main` nur auf Doms OK.

## Vorschau
`python3 scripts/serve.py [port]`: verhält sich wie GitHub Pages (404-Umleitung), anders als `python3 -m http.server`.
