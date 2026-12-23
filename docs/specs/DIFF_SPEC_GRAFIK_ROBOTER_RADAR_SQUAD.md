# DIFF_SPEC — Grafik-Engine (12:00 Uhr & Armeeblau), Roboter-Darstellung, TAB-Radar-Fix & Start-Balancing

**Projekt:** TACTICAL WARFARE (`v1.4-final`)  
**Basis-Specs:** `02_SPEC_ARENA_WORLD_RENDERER.md`, `05_SPEC_UI_EDITORS_REPLAY.md`, `01_SPEC_BALANCE_DATA.md`  
**Ziel:** Verbindliche Differenzspezifikation (Delta-Spec) für das nächste Grafik-, Bugfix- und Balancing-Update.

---

## 1. Übersicht der Änderungen (Delta-Zusammenfassung)

| Nr. | Bereich | Ist-Zustand (Problem) | Soll-Zustand (Delta) | Betroffene Dateien |
|---|---|---|---|---|
| **D-1** | **12:00 Uhr Mittags-Beleuchtung** | Arena wirkt um 12:00 Uhr zu dunkel / düster. | Deutlich helleres, klares Tageslicht (`DAY`-Preset) mit reduziertem Nebel. | `src/world/environmentSystem.js` |
| **D-2** | **Armeeblau-Palette (Boden & Wände)** | `INDUSTRIAL`-Boden (`#252b34`) & Wände (`#3c4552`) sind sehr dunkles Anthrazit. | Helles, gut lesbares **Armeeblau** (Army-Blue / Tactical Slate Blue) für Boden, Wände, Low-Walls & Trim. | `src/world/textureAtlas.js` |
| **D-3** | **Roboter-Zeichnung & Armeeblau-Panzerung** | Roboter-Panzerung (`#333E4D`) & Rahmen (`#1D242E`) sind zu dunkel und heben sich bei 12:00 Uhr zu wenig ab. | Helleres **Armeeblau** auf den Panzerplatten, klarer Kontrast zu Gelenken/Waffen/Visier, schärfere Lesbarkeit aller Baugruppen. | `src/world/models/unitBuilders.js` |
| **D-4** | **Bugfix: TAB-Radar Sichtkegel (180° falsch)** | In der taktischen Ansicht (`TAB`) zeigt der Sichtkegel auf dem Radar in die falsche Richtung (um 180° / Achsen gespiegelt). | Korrekte Umrechnung von 3D-`yaw` (`fwd = (-sin(yaw), -cos(yaw))`) auf Canvas-2D-Winkel. | `src/ui/minimap.js` |
| **D-5** | **Start-Squad (5 Roboter, verschiedene Typen)** | Nur 4 Standard-Bots (`STARTER_BOTS`), `main.js` begrenzt auf `slice(0, 4)`. | **5 Roboter** im Start-Squad mit **verschiedenen Typen** zum Testen (inkl. Aufhebung des 4er-Caps auf 5). | `src/config/balanceConfig.js`, `src/main.js` |
| **D-6** | **Start-Arena Gegneranzahl (+3 bis +4)** | `solo_std` startet mit nur 3 Gegnern (`scout`, `hunter`, `aegis`) — Match ist in < 1 Min vorbei. | **6–7 Gegner** mit gemischten Typen in der Start-Arena (`bunker_courtyard` / `solo_std`). | `src/gameplay/modeManager.js` |

---

## 2. D-1: Hellere 12:00-Uhr-Mittags-Beleuchtung (`environmentSystem.js`)

### Ist-Zustand
In `src/world/environmentSystem.js` (Zeile 37) ist das `DAY`-Preset (aktiv um `12:00` Uhr) relativ gedämpft, und der `ground`- sowie `fog`-Ton zieht die Gesamthelligkeit nach unten:
```js
DAY: { sky: 0x87b8e8, ground: 0x3a4046, sun: 0xfff8eb, sunInt: 1.25, hemiInt: 0.8, fog: 0x6c8296, fogDens: 0.011 }
```

### Soll-Zustand
Für `12:00` Uhr mittags (`DAY`-Preset bei `WEATHER = CLEAR`) muss die Arena hell, klar und ohne grauen Schleier ausgeleuchtet sein:
- **`sunInt`**: Erhöhen von `1.25` auf **`1.65 – 1.80`** (kräftiges Mittags-Sonnenlicht).
- **`hemiInt`**: Erhöhen von `0.8` auf **`1.10 – 1.20`** (starke Umgebungsaufhellung in Schattenbereichen und an Wandflanken).
- **`ground`** (HemisphereLight Ground-Color): Aufhellen von `0x3a4046` auf **`0x5c6e84`** (helles Armeeblau-Bounce-Light von unten, damit Roboter-Unterseiten und Wände nicht absaufen).
- **`sky`**: Aufhellen auf **`0x9ec9f2`** (klarer Mittagshimmel).
- **`fog` & `fogDens`**: `fog: 0x8ca6c2`, `fogDens` bei `CLEAR` reduzieren auf **`0.004 – 0.006`** (statt `0.011`), damit entfernte Wände und Roboter nicht abdunkeln/vergrauen.
- **Akzeptanzkriterium:** Um `12:00` Uhr sind alle Bodenkacheln, Wandkanten und Roboter-Konturen klar und hell erkennbar, ohne düsteren Grauschleier.

---

## 3. D-2: Armeeblau-Farbpalette für Boden & Wände (`textureAtlas.js`)

### Ist-Zustand
In `src/world/textureAtlas.js` (Zeile 41–58) verwendet die Standard-Arena-Season `INDUSTRIAL` sehr dunkle Grau-/Anthrazit-Töne (`floor: '#252b34'`, `wall: '#3c4552'`, `lowWall: '#4a5565'`).

### Soll-Zustand
Die Standard-Palette (`INDUSTRIAL`, optional auch als eigene `ARMY_BLUE`-Referenz bzw. direktes Update der Default-Palette) wird auf ein **helleres, taktisches Armeeblau** umgestellt — **nicht zu dunkel**:

| Token in `SEASON_PALETTES.INDUSTRIAL` | Alt (zu dunkel) | Neu (Armeeblau, hell & lesbar) |
|---|---|---|
| `floor` | `#252b34` | **`#4B5F78`** (Mittelhelles Armeeblau-Schiefer) |
| `floorLine` | `#343d4a` | **`#5E7591`** (Deutliche, aber ruhige Boden-Grid-Linien) |
| `wall` | `#3c4552` | **`#5C7390`** (Kräftiges, helles Armeeblau) |
| `wallTrim` | `#232933` | **`#3A4B61`** (Abgesetzter Armeeblau-Sockel/Rahmen) |
| `wallStripe` | `#ffd600` | `#ffd600` *(bleibt als taktischer Warnstreifen)* |
| `ceiling` | `#1f252e` | **`#3E5066`** |
| `lowWall` | `#4a5565` | **`#6B83A1`** (Helleres Armeeblau für klare Deckungs-Lesbarkeit) |
| `lowWallTop` | `#6c7a8e` | **`#89A1BE`** (Deutliches Top-Highlight auf halben Wänden) |
| `sill` | `#596575` | **`#748BA8`** |
| `column` | `#3c5261` | **`#55718A`** |
| `pedestal` | `#26323c` | **`#405368`** |
| `fog` | `#0f1620` | **`#6D85A3`** |
| `skyTop` / `skyBottom` | `#243448` / `#141922` | **`#6D92BD`** / **`#4A6585`** |

- **Akzeptanzkriterium:** Boden und Wände wirken eindeutig **armeeblau** (nicht schwarz/anthrazit) und bieten guten Kontrast zu Projektilen, Team-Markierungen und Robotern.

---

## 4. D-3: Bessere Roboter-Zeichnung & Armeeblau-Design (`unitBuilders.js`)

### Ist-Zustand
In `src/world/models/unitBuilders.js` (Zeile 43–47) sind die Roboter-Basis-Materialien sehr dunkel:
```js
export const CONTOUR_COLOR_HEX = '#11161D';
export const ARMOR_SLATE_HEX = '#333E4D';
export const FRAME_DARK_HEX = '#1D242E';
export const WEAPON_METAL_HEX = '#181E26';
```
Dadurch wirken die Roboter auf dunklem Untergrund zu flach und einzelne Bauteile (Torso, Schultern, Beine, Turm, Waffen) verschmelzen optisch miteinander.

### Soll-Zustand
1. **Armeeblau-Basis-Farben (heller & kontrastreicher):**
   - `ARMOR_SLATE_HEX` (Hauptpanzerung): **`#5B7696`** (helles Armeeblau)
   - `ARMOR_HIGHLIGHT_HEX` (neu, für Schulterplatten, Brustpanzer-Front, Turmdach): **`#7492B5`** (helleres Armeeblau-Highlight für klare 3D-Plastizität)
   - `FRAME_DARK_HEX` (Gelenke, Beine, Chassis-Unterbau): **`#334357`** (dunkleres Armeeblau statt Fast-Schwarz, damit Beine & Gelenke sichtbar bleiben)
   - `WEAPON_METAL_HEX` (Läufe, Minigun, Raketenwerfer): **`#2A3442`** (dunkler Waffenstahl mit klarem Kontrast zur Panzerung)
   - `CONTOUR_COLOR_HEX`: **`#18222E`** (saubere harte Kanten-Kontur `EdgesGeometry(25°)`).
2. **Bessere Roboter-Zeichnung / Detail-Lesbarkeit:**
   - **Zweistufige Panzerplatten:** Jede Einheit erhält eine klare Trennung zwischen *Basis-Chassis* (`FRAME_DARK_HEX`), *Armeeblau-Panzerplatten* (`ARMOR_SLATE_HEX`) und *oberen/vorderen Highlight-Platten* (`ARMOR_HIGHLIGHT_HEX`).
   - **Deutlichere Front-/Blickrichtung:** Visier-Bänder und Sensor-Optiken (Teamfarbe / Cyan / Rot / Gold) werden breiter und klarer an der Front abgesetzt, sodass die Blickrichtung jedes Roboters sofort aus jeder Kamera-Perspektive ablesbar ist.
   - **Stärkere Silhouette-Differenzierung:**
     - `scout`: Schlanker Torso, abgewinkelte Schulterfins, gut sichtbares Front-Visier.
     - `hunter`: Breitere Schulterpanzerung, markantes Sturmgewehr/Burst-Rifle mit Zweihand-Haltung.
     - `aegis`: Klar abgesetzter `110°`-Energieschild-Rahmen + verstärkte Front-Panzerplatten.
     - `mule`: Deutlicher Heck-Munitions-Container in Kontrastfarbe + verstärkte Beine.
     - `mortar` / `heavy_mortar_walker` / `juggernaut` / `engi`: Eindeutig unterscheidbare Rücken-/Schulter-Module (Mörser-Rohr, Minigun-Trommel, Reparatur-Arm).
   - **Performance-Regel bleibt erhalten:** Weiterhin `MeshLambertMaterial` / `MeshBasicMaterial` im `standard`-Preset (0 Echtzeit-Schatten, 1-Draw-Call-Pools bzw. bestehendes Pooling bleibt kompatibel).

---

## 5. D-4: Bugfix — TAB-Radar Sichtkegel zeigt 180° in die falsche Richtung (`minimap.js`)

### Ursache im Code
In `src/gameplay/playerController.js` (Zeile 479–480) ist die 3D-Blickrichtung definiert als:
```js
const fwdX = -Math.sin(yaw);
const fwdZ = -Math.cos(yaw);
```
Bei `yaw = 0` schaut der Bot nach `-Z` (auf dem Radar nach **oben / Norden**, was im Canvas-2D-Koordinatensystem dem Winkel **`-Math.PI / 2`** entspricht).

In `src/ui/minimap.js` (Zeile 245–249) wird `activeBot.yaw` jedoch **direkt** an `ctx2d.arc(...)` übergeben:
```js
const yaw = Number.isFinite(activeBot.yaw) ? activeBot.yaw : -Math.PI * 0.5;
...
ctx2d.arc(px, py, radius * 0.42, yaw - 0.48, yaw + 0.48);
```
Dadurch wird `yaw = 0` fälschlicherweise als `+X` (rechts) gezeichnet und Drehungen laufen gegensinnig bzw. um 90°/180° verdreht zur tatsächlichen 3D-Blickrichtung.

### Soll-Zustand (Fix)
Der Sichtkegel in `src/ui/minimap.js` muss exakt aus dem 3D-Vorwärtsvektor in Canvas-2D-Koordinaten umgerechnet werden:
```js
const rawYaw = Number.isFinite(activeBot.yaw) ? activeBot.yaw : 0;
// 3D forward: fwdX = -sin(yaw), fwdZ = -cos(yaw) -> Canvas (+x rechts, +y unten = +z)
const radarAngle = Math.atan2(-Math.cos(rawYaw), -Math.sin(rawYaw));
ctx2d.arc(px, py, radius * 0.42, radarAngle - 0.48, radarAngle + 0.48);
```
*(Gilt identisch für die kleine Minimap-Ecke und das große `TAB`-Visor-Radar, da beide über `renderMinimap` laufen.)*

- **Akzeptanzkriterium:** Steht der Spieler/Bot an beliebiger Position in der Arena und dreht sich in eine Richtung (Norden, Süden, Osten, Westen, diagonal), zeigt der Sichtkegel auf dem `TAB`-Radar **exakt** in dieselbe Blickrichtung wie die 3D-Kamera bzw. das Bot-Modell.

---

## 6. D-5: Start-Squad auf 5 Roboter mit verschiedenen Typen erweitern (`balanceConfig.js`, `main.js`)

### Ist-Zustand
- `STARTER_BOTS` in `src/config/balanceConfig.js` (Zeile 517–522) enthält nur **4 Bots** (`scout`, `hunter`, `aegis`, `mule`).
- `src/main.js` (Zeile 184) schneidet das Roster mit `roster.slice(0, 4)` auf maximal 4 Einheiten ab.

### Soll-Zustand
Zum besseren Testen verschiedener Einheiten-Rollen besteht das Start-Squad künftig aus **5 Robotern mit 5 unterschiedlichen Typen**:
1. **`Standard-Scout`** (`chassisId: 'scout'`, `weaponId: 'SMG'`) — Schneller Aufklärer
2. **`Salven-Hunter`** (`chassisId: 'hunter'`, `weaponId: 'BURST_RIFLE'`) — Mittlerer Allrounder
3. **`Schild-Aegis`** (`chassisId: 'aegis'`, `weaponId: 'SMG'`) — Front-Tank mit `110°`-Schild
4. **`Nachschub-Mule`** (`chassisId: 'mule'`, `weaponId: 'PISTOL'`) — Supporter / Munitionsträger
5. **`Mörser-Mortar`** (`chassisId: 'mortar'`, `weaponId: 'MORTAR'`) *(alternativ `engi` oder `juggernaut`)* — Indirektes Feuer / Artillerie zum Testen von Steilfeuer & Deckungsbruch

Zusätzlich in `src/main.js` (und `saveManager.js` / `state.js`, falls dort auf 4 begrenzt):
- `roster.slice(0, 4)` auf **`roster.slice(0, 5)`** erhöhen, damit alle **5 Einheiten** im Gefecht spawnen und per Tasten `1–5` (bzw. Squad-Slots) getestet werden können.

---

## 7. D-6: Start-Arena mit +3 bis +4 mehr Gegnern (`modeManager.js`)

### Ist-Zustand
In `src/gameplay/modeManager.js` (Zeile 551–553) startet der Standard-Modus (`solo_std`, Start-Arena `bunker_courtyard`) mit nur **3 Gegnern**:
```js
enemyChassisList: modeId === 'solo_large'
  ? ['scout', 'hunter', 'aegis', 'light_apc', 'heavy_mortar_walker', 'juggernaut']
  : ['scout', 'hunter', 'aegis'],
```
Gegen ein 4er- oder 5er-Spieler-Squad ist das Gefecht dadurch innerhalb von unter einer Minute gewonnen.

### Soll-Zustand
Die Gegnerliste für die Start-Arena (`solo_std`) wird um **+3 bis +4 Gegner** erweitert (von **3 auf 7 Gegner**), mit abwechslungsreichen Typen, die zur 40×40-Start-Arena passen:
```js
enemyChassisList: modeId === 'solo_large'
  ? ['scout', 'hunter', 'aegis', 'light_apc', 'heavy_mortar_walker', 'juggernaut', 'mortar', 'engi']
  : ['scout', 'hunter', 'aegis', 'mortar', 'engi', 'leech', 'hunter'],
```
*(7 Gegner im Standard-Startgefecht: 2× `hunter`, 1× `scout`, 1× `aegis`, 1× `mortar`, 1× `engi`, 1× `leech` — bietet Frontlinie, Reparatur-Support, Mörserdruck und Nahkampf/EMP-Gefahr.)*

- **Akzeptanzkriterium:** Das Start-Gefecht dauert spürbar länger als 1 Minute, erfordert taktisches Vorgehen (Deckung, Chip-KI / Possession, Zielpriorisierung) und endet nicht sofort nach dem ersten kurzen Schusswechsel.

---

## 8. Checkliste für die Umsetzung & Verifikation

- [ ] **D-1:** `12:00` Uhr (`DAY`-Preset) deutlich heller, `fogDens` reduziert (`0.004–0.006`).
- [ ] **D-2:** `INDUSTRIAL`-Palette in `textureAtlas.js` auf helleres **Armeeblau** umgestellt.
- [ ] **D-3:** `unitBuilders.js` nutzt Armeeblau-Panzerung (`#5B7696` / `#7492B5`) mit sauberer Kontur & klarer Front-Lesbarkeit.
- [ ] **D-4:** `minimap.js` FOV-Kegel rechnet `yaw` korrekt über `Math.atan2(-Math.cos(rawYaw), -Math.sin(rawYaw))` um (kein 180°-Fehler mehr im `TAB`-Visor).
- [ ] **D-5:** `STARTER_BOTS` umfasst **5 verschiedene Roboter-Typen** und `main.js` spawnt bis zu **5 Squad-Bots**.
- [ ] **D-6:** `modeManager.js` (`solo_std`) spawnt **7 Gegner** (+4 gegenüber Ist-Stand) in der Start-Arena.
- [ ] Bestehende Tests (`npm test`) und Build (`npm run build`) laufen fehlerfrei durch.
