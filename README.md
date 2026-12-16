# SKYBOUND — Summit Run

Ein eigenständiges 3D-Parkour-Spiel für den Browser.

## Online ansehen

Nach Aktivierung von GitHub Pages ist die Website hier erreichbar:

https://ninoscharli1-png.github.io/skybound-game/

## Lokal starten

1. Repository herunterladen oder klonen.
2. Den Projektordner in einem lokalen Webserver öffnen, zum Beispiel mit `python -m http.server 8000`.
3. Im Browser `http://localhost:8000` aufrufen.

Three.js wird von einem CDN geladen; beim Spielen wird daher eine Internetverbindung benötigt.

## Steuerung

- **W / A / S / D:** Bewegen
- **Maus ziehen:** Kamera drehen
- **Leertaste:** Springen
- **E:** An einer erreichbaren Kante hochklettern
- **Shift:** Sprinten

Es gibt absichtlich keine Checkpoints. Bei einem Sturz startet der Lauf von vorne.

## Dateien ändern

- `index.html` — Seitentexte und Struktur
- `styles.css` — Farben, Schriftarten und Website-Layout
- `game.js` — 3D-Welt, Physik, Plattformen, Figur, Sprung, Klettern und Steuerung
- `assets/favicon.svg` — Website-Symbol

Die leicht änderbaren Spieleinstellungen stehen am Anfang von `game.js` im Objekt `CONFIG`. Die Plattformen und ihre Positionen stehen im Array `ROUTE`.

## Veröffentlichung mit GitHub Pages

1. Öffne **Settings → Pages** in diesem Repository.
2. Setze unter **Build and deployment → Source** die Option **GitHub Actions**.
3. Der Workflow in `.github/workflows/pages.yml` veröffentlicht die Website bei jedem Push auf den Branch `skybound-game`.
4. Den Status findest du unter **Actions**.

Die offizielle Anleitung ist in der [GitHub-Pages-Dokumentation](https://docs.github.com/en/pages).
