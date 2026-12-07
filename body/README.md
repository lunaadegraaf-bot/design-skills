# body

Gym- en voedingsapp als Progressive Web App. Voor één gebruiker, volledig op je eigen telefoon: geen account, geen server, geen login. Alle data staat lokaal in IndexedDB.

**Live:** https://lunaadegraaf-bot.github.io/design-skills/

## Op je telefoon installeren

### iPhone (Safari)

1. Open de link hierboven in **Safari** (niet in Chrome of in een app zoals Instagram).
2. Tik op de deelknop (vierkantje met pijl omhoog).
3. Kies **Zet op beginscherm** en tik op **Voeg toe**.
4. Open body voortaan via het icoon. Hij draait dan schermvullend, zonder adresbalk, en werkt ook offline.

### Android (Chrome)

Open de link, tik op het menu (⋮) en kies **App installeren** of **Toevoegen aan startscherm**.

### Updates

Een nieuwe versie wordt op de achtergrond gedownload. Sluit body helemaal (uit de app-wisselaar vegen) en open hem opnieuw om hem te gebruiken.

## Je data en backups

- Alles staat **alleen op dit toestel**, in de opslag van de browser. Niemand anders kan erbij, maar het staat ook nergens anders.
- Maak regelmatig een backup: **Profiel → Data en backup → Exporteren**. Op de iPhone opent het deelmenu; kies bijvoorbeeld *Bewaar in Bestanden* (iCloud Drive).
- Terugzetten: **Profiel → Importeren** en kies het `.json`-bestand. Dit vervangt alle huidige data.
- Profiel toont wanneer je de laatste backup maakte. Na 14 dagen zonder backup verschijnt er een herinnering op Home.
- body vraagt de browser om de opslag als *blijvend* te markeren, zodat hij niet wordt opgeruimd bij weinig ruimte. In Profiel zie je of dat gelukt is.
- Let op: als je de websitegegevens van Safari wist of de app van je beginscherm verwijdert, is de data weg. Maak dus eerst een backup.

## Offline

Alles werkt zonder internet: trainen, voeding loggen (ook producten die je eerder gebruikte), eigen producten en maaltijden, gewicht en alle grafieken. Alleen **zoeken en scannen in Open Food Facts** heeft internet nodig. Bovenin verschijnt een label zolang je offline bent.

## Wat zit erin

| Onderdeel | Inhoud |
|---|---|
| **Onboarding** | 9 stappen; berekent BMR, TDEE, caloriedoel en macro's |
| **Home** | Workouts deze week (reeks, volume, vergelijking met vorige week), krachtprogressie (12 weken, PR-badge), ringen voor vandaag, voeding vandaag, weekplan, snelle acties |
| **Training** | 139 oefeningen, eigen oefeningen, routines met slepen, weekschema's, actieve training met "vorige keer", rusttimer, settypes, notities, samenvatting met PR's, geschiedenis en records |
| **Voeding** | Dagoverzicht, zoeken in Open Food Facts, barcodescanner, productdetail, eigen producten en maaltijden, snel toevoegen, recent en favorieten, kopiëren naar een andere dag |
| **Voortgang** | Gewicht met trendlijn en streefgewicht, volume en trainingen per week, gemiddelde calorieën en eiwit per week, alle persoonlijke records |
| **Profiel** | Gegevens en doelen, doelen opnieuw berekenen, standaard rusttijd, oefening voor Home, export, import, alles wissen |

### Berekeningen

- **BMR**: Mifflin-St Jeor. **TDEE** = BMR × (activiteitsfactor + 0,025 per trainingsdag).
- **Caloriedoel**: TDEE ± tempo × 7700 kcal / 7 per dag, nooit onder 1200 (vrouw) of 1500 (man), afgerond op 10.
- **Macro's**: eiwit 1,9 g/kg (2,0 bij afvallen), vet 25% van de calorieën, de rest koolhydraten.
- **Geschatte 1RM**: Epley, gewicht × (1 + reps / 30); bij 1 rep het gewicht zelf.
- **Volume**: gewicht × reps van afgeronde sets, zonder warming-up.
- **Reeks**: dagen dat je volgens je weekdoel traint. De reeks breekt als er meer rustdagen tussen twee trainingen zitten dan bij je doel past (bij 4× per week maximaal 2).
- **Gewichtstrend**: lineaire regressie door je metingen; het tempo op Voortgang gebruikt de laatste 4 weken.

## Ontwikkelen

Nodig: Node.js 20 of nieuwer.

```bash
cd body
npm install
npm run dev       # ontwikkelserver op http://localhost:5173 (ook op je netwerk)
npm test          # alle tests (Vitest)
npm run build     # typecheck + productiebuild in dist/
npm run preview   # productiebuild lokaal bekijken, inclusief service worker
npm run icons     # app-iconen opnieuw genereren uit het vector-logo
```

**Camera testen:** browsers geven alleen camera-toegang via HTTPS (of `localhost`). Op je telefoon via het lokale netwerk werkt de scanner dus niet; test hem via de live GitHub Pages-versie.

### Publiceren

Elke push naar `main` die iets in `body/` verandert, bouwt en publiceert de app via GitHub Actions (`.github/workflows/body-pages.yml`) op GitHub Pages. De workflow draait eerst de tests. Het pad onder het domein komt uit `BASE_PATH` (hier `/design-skills/`); lokaal is dat `/`.

### Techniek

React 19, TypeScript, Vite, Tailwind CSS 4 (alle design tokens in `src/styles/index.css`), Dexie (IndexedDB), Recharts, vite-plugin-pwa (Workbox), lucide-react, dnd-kit, ZXing als barcode-fallback naast de native BarcodeDetector, Inter (lokaal meegeleverd).

Elk onderdeel laadt pas als je het opent en de rest wordt kort na het opstarten op de achtergrond geladen; de service worker bewaart alles voor offline gebruik.

### Structuur

```
design-referenties/      referentiebeelden en origineel logo
public/                  logo-SVG's en app-iconen
scripts/                 icoongenerator
src/
  app/                   App, routes, splash, offline-label
  components/ui/         basiscomponenten (Card, Button, Ring, Bar, Input, Sheet …)
  components/layout/     AppShell, navigatiebalk, "Training bezig"-balk, achtergrond
  db/                    Dexie-database, datamodel, backup
  features/
    onboarding/          eerste keer openen
    dashboard/           Home
    training/            bibliotheek, routines, schema's, actieve training, geschiedenis
    nutrition/           dagoverzicht, Open Food Facts, scanner, eigen producten
    progress/            gewicht, weekgrafieken, records
    profile/             instellingen, export en import
    showcase/            componentenbibliotheek (Profiel → Componentenbibliotheek)
  lib/calc/              rekenlogica met tests (voeding, training, voortgang)
  lib/                   opmaak, hulpfuncties, hooks
  styles/index.css       design tokens (Tailwind-thema)
```

## Bekende beperkingen

- **Trillen**: Safari op de iPhone ondersteunt geen trillen. Aan het einde van de rusttijd hoor je een piep (als het geluid aan staat).
- **Rusttimer op de achtergrond**: een webapp kan geen melding sturen als hij in de achtergrond staat. Open je body weer, dan klopt de timer wel.
- **Open Food Facts**: gratis en open, maar niet compleet. Soms ontbreken waarden; dat staat dan bij het product. Zoeken is beperkt tot ongeveer 10 zoekopdrachten per minuut, daarom zoekt body pas als je even stopt met typen.
- **Eén toestel**: er is geen synchronisatie. Wil je naar een nieuwe telefoon, exporteer dan op de oude en importeer op de nieuwe.
