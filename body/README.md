# body

Gym- en voedingsapp als PWA. Alles staat lokaal op het toestel (IndexedDB), zonder account of backend.

> Status: **fase 1 (fundament)**. De volledige README met installatie-uitleg volgt in fase 6.

## Starten

```bash
npm install
npm run dev       # ontwikkelserver, ook bereikbaar op je netwerk
npm run build     # productiebuild in dist/
npm run preview   # productiebuild lokaal bekijken
npm test          # tests
npm run icons     # app-iconen opnieuw genereren uit het vector-logo
```

## Structuur

```
design-referenties/   referentiebeelden en origineel logo
public/               logo-SVG's en app-iconen
scripts/              icoongenerator
src/
  app/                App, routes, splash
  components/ui/      basiscomponenten (Card, Button, Ring, Bar, Input, Logo …)
  components/layout/  AppShell, navigatiebalk, "Training bezig"-balk, achtergrond
  db/                 Dexie-database en datamodel
  features/           één map per onderdeel (dashboard, training, voeding, voortgang, profiel)
  lib/                hulpfuncties en (later) de rekenlogica
  styles/index.css    alle design tokens (Tailwind-thema)
```
