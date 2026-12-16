# 4D-1c stap 2 — X01 op tablet staand

Basis: `0d40127` (lokaal, niet gepusht). Alleen CSS in `index.html`; spelregels, scores, checkout, opslag, Firebase, andere spellen, `sw.js`, baseline, allowlists, ratchets en `APP_VERSION` (252) zijn niet aangeraakt. Niets gecommit.

## 1. Ontwerpbesluiten (Tom, 16-12)

- **B1:** 1–2 spelers banen, 3–6 spelers tegels in twee kolommen. Controle van de stap-1-documenten: "1–3 banen" stond alleen in mijn eigen verslag, commit en CSS-opmerking; geen goedkeuring van Tom aantoonbaar, dus B1 zoals hij hem formuleerde.
- Label UITGOOI zichtbaar bij banen, niet bij tegels.
- Bij 5–6 spelers mag `gem.` alleen wegvallen als het de route zou overlappen; score en route blijven altijd zichtbaar.
- Telefoon pixel-gelijk; tablet liggend en kantine ongewijzigd; K6b (opstelling en schaal apart) blijft.

## 2. Wat er veranderd is (`index.html`, één nieuw blok)

Nieuw blok `/* ═══ 4D-1c stap 2: X01 op tablet staand … */`, direct na het liggende stap-1-blok. Het liggende blok is **niet gewijzigd**; het nieuwe blok is een toevoeging (89 regels, geen enkele regel verwijderd of gewijzigd).

| Onderdeel | Uitvoering |
|---|---|
| Wanneer | `@media (orientation:portrait) and (min-width:700px) and (min-height:880px)` (besluit Tom 16-12, voorstel A; eerst 900). Onder 880 px hoog blijft de oude opstelling: daar passen score, route en rest niet overal zonder overlap. Op 880 is de tweespelerstoernooi-opstelling (baan + matchbalk) gecontroleerd op 700×880 en 768×880. |
| Terugval | Alle regels met het voorvoegsel `html:not(.x01-nocq)`: zonder containermaten blijft tablet staand de oude opstelling (net als de telefoon). |
| Opbouw | Eén kolom: kop, spelersvlak, matchscorebalk, dock onderaan (max. 560 px, gecentreerd). Matchbalk met Stats/Stop rechtsboven, route in de kaart, geen los uitgooivak, streep i.p.v. stip: dezelfde regels als liggend. |
| Banen (1–2) | Zoals liggend, maar zonder de regel die in een smalle baan (< 760 px) het label wegneemt: UITGOOI blijft zichtbaar. Binnenmarge boven/onder `1,4vh` (min. 8 px; liggend `3,4vh`): daardoor geen overlap meer van `gem.` en route in de baan met matchbalk op 880. |
| Tegels (3–6) | Twee kolommen, ook bij 3 spelers (derde tegel linksonder, rechtsonder leeg). Liggend blijft 3 spelers een baan. |
| 3–4 spelers | Marge boven/onder `1,3vh` (min. 8 px). |
| 5–6 spelers | Marge boven/onder `.45vh` (min. 3 px), zodat score en route de ruimte krijgen. Is de tegel te laag (container < 132 px, was 120), dan valt `gem.` weg, alleen in een tegel mét route of de melding "niet uitgooibaar" (`:has`). |
| Rijafstand tegels | `clamp(1px,.35vh,6px)`. De liggende regel gebruikte `1cqh` op de kaart zelf; een container-eenheid op de container zelf rekent met de voorouder (hier: het scherm), waardoor de rijafstand 10 px werd en de route uit de kaart liep. |
| Dock | Toetsen `clamp(52px,5.8vh,72px)` (liggend 13vh), invoer-/terugmeldregels 50–70 px, Ongedaan/Uit/snelscores 40–56 px. Dock 400–540 px hoog. |

## 3. Metingen (CSS-px, donker, NL, 5 formaten + laagste)

Score (px) / route (px). Eerst de oude opstelling ("nu" = telefoonopstelling op tablet staand, alleen 768×1024 gemeten), dan nieuw.

| Formaat | 1 sp (baan) | 2 sp (baan) | 3 sp (tegel) | 4 sp (tegel) | 5–6 sp (tegel) |
|---|---|---|---|---|---|
| 700×900 | 235 / 26 | 105 / 21 | 68 / 18 | 68 / 18 | 51 / 18 |
| 700×1000 | 235 / 26 | 107 / 21 | 69 / 18 | 69 / 18 | 52 / 18 |
| 744×1133 | 252 / 28 | 124 / 25 | 80 / 18 | 80 / 18 | 60 / 18 |
| **768×1024** (nu → nieuw) | 84 → **261** / 29 | 84 → **128** / 26 | 66 → **82** / 19 | 66 → **82** / 19 | 40 → **62** / 18 |
| 820×1180 | 280 / 31 | 129 / 26 | 83 / 19 | 83 / 19 | 63 / 18 |
| 1024×1366 | 353 / 39 | 190 / 38 | 121 / 28 | 121 / 28 | 92 / 20 |

- **Route ≥ 18 px gehaald op alle formaten en spelersaantallen** (5–6 spelers exact 18 px op 700–820; de route is daar de ondergrens en de score kreeg de ruimte).
- Spelersvlak 358–610 px (± 40–45 % van de hoogte); toetsen 52–72 px hoog (grens 160 px); dock 560 px breed.
- Het ontwerpvoorstel noemde 109/82/50 op 768×1024; de eindstand is groter (128/82/62) door de smallere marges en de rijafstand.

### Lange namen (besluit Tom 16-12)

- De vier scorecaps voor `.x-long` zijn vervallen: een lange naam geeft dezelfde score als een korte (gemeten 5–6 spelers: 700×880 45 px, 700×1000 49 px, 768×1024 57 px, identiek voor korte, lange en 24×W-namen).
- Lange namen: `--p-name: clamp(14px, min((100cqw − 120px) / 12,4 ; 14px + (100vh − 880px)·.04), 18px)`; de tweede term houdt de naam op lage schermen op 14 px, zodat een naam die toch twee regels nodig heeft (24×W) in de tegel past.
- Naam en tags: `.x-name` zonder wrap, `.x-nm{min-width:0}`, tags `flex:none`: de naam breekt binnen zijn eigen vak (max. twee regels), GOOIT blijft ernaast i.p.v. een derde regel. Geen afkapping.
- **Eerlijke kanttekening:** bij 24×W op 700/768×880 (5–6 spelers) eindigt de route precies op de onderrand van de tegel (zonder binnenmarge). Niets buiten de tegel en geen overlap (getest), maar geen speling. Op 700×1000 5 px speling, op 768×1024 10 px.

### Concessies

- (vervallen) De eerdere concessie "lange namen = kleinere score" is opgelost, zie hierboven. 700×900 is vervangen door 700×880 als laagste formaat.

- 700×880: laagste staande afmeting met deze opstelling.
- Toernooi + 700×1000 + 2 spelers: label blijft zichtbaar en past; geen overlap (getest).

## 4. Tests

| Test | Resultaat |
|---|---|
| `tests/core/x01-tablet-staand.mjs` (nieuw, 6 gevallen) | telefoonmaten en terugval ongewijzigd; opbouw/maten/label/gem./dock op 700×1000, 744×1133, 768×1024, 820×1180, 1024×1366, 700×880 en 768×880 voor 1–6 spelers; onder 880 (700×879, 768×879) de oude opstelling; lange namen, 24×W/M/O en "niet uitgooibaar" bij 3–6 spelers; **alle uitgooien 2–170** op 2/3/4/6 spelers; toernooi, sets, teams, lange namen, niet uitgooibaar, bot; Engels |
| `x01-groot` (aangepast) | tablet staand uit de "ongewijzigd"-controle gehaald (nu eigen suite), telefoon 699×1000 erbij |
| `x01-checkout-breedte` (aangepast) | tablet 768×1024 uit de strip-test (strip is daar nu weg, B4); route in de kaart staat in de nieuwe suite |
| Mutaties (`tests/mutation.mjs`, 12 nieuwe) | 12/12 gevangen (incl. grens 860, scorecap terug, naam weer buiten tegel) |
| Gerichte regressie (43 suites, 382 gevallen, 897 s) | x01*, home-*, ui, coverage, contrast, contrast-beurt, theme-rules, tokens, tokens-ratchet, tap-320/360/375/390 NL+EN, errlog, name-translate, data, fase3, html-sinks, finish-gate, x01-gate, rematch-start: groen |
| Visueel, **volledig** (`REF=/tmp/refHEAD` = `0d40127`, 55 scenario's, 1253 opnames, 2605 s) | 1239 gelijk; 14 verschillen = 7 X01-scenario's op **alleen tablet-staand 768×1024** (NL, donker + licht). Telefoon (360×640, 375×667, 390×844, 430×932), tablet liggend, 1280, 1920, 2560, EN, automatisch thema: 0 pixels |
| Scopecontrole `STAP=2 node design/scope_4d1c.mjs` | GOED: 1253 opnames, 14 anders, alle in toegestane scenario's; bevestig-stop: 0 pixels buiten het venster |

Niet uitgevoerd (geen toestemming): volledige `npm test`, volledige mutatietest (alleen de 12 nieuwe), nieuwe baseline-tag. Inline scripts: `node --check` OK.

## 5. Handmatig te controleren (alleen echt apparaat)

- iPad Safari staand (iPad 9,7″/10,9″/11″): 2 spelers (label UITGOOI zichtbaar), 3 spelers (tegels), 6 spelers (`gem.` weg alleen bij een route), toernooi.
- Safari-ondersteuning: `:has` en containermaten (Safari ≥ 16); oudere iPads houden de oude opstelling.
- Dock: toetsgrootte op de duim, 560 px breed gecentreerd.
