# CHANGELOG.md — TACTICAL WARFARE

Alle wesentlichen Änderungen pro Version und Entwicklungsphase.

## [v1.9-p2b — PRE-P5-Welle Paket 2B: Home-Zones, KI, Kampf-Logik, Ketten-Separation & Abstandshaltung (`#8`, `#9/#15`, `#5`, `#7`, `#19`, `#28`, `#29`)] — 2026-12-26 *(lokal)*
### Added
- **Neue SOT-Configs in `src/config/unitsConfig.js` (§13, re-exportiert über `balanceConfig.js`)**: `HOME_ZONE_CONFIG`, `AI_AUTOFIRE_CONFIG`, `CROWD_SEPARATION_CONFIG`, `ENGAGEMENT_RANGE_CONFIG` (+ erweitert: `AEGIS_SHIELD_CONFIG` & `CHASSIS_STATS.aegis` mit `150` Schild-HP, `10.0s` Feld-/ `2.0s` Home-Verzögerung, `2.5x` Home-Rate, `empDamageMult: 3.0`).
- **Symmetrische Home-Zonen (`#9/#15`)**: `generateArena({ symmetricHomeZones })`, `buildBunkerCourtyardArena(opts)`, `spawnUtils.findHomeSpawn()` bevorzugt aktive `arena.enemyHomeZone`, `worldRenderer.js` `enemyHomeZone`-Bucket (`#7a1f28`) + `minimap.js` Tönung (`#6b1d26`).
- **Globale Navigation, Engstellen-Vorfahrt & Home-Zone-Helfer (`src/gameplay/botManager.js`)**: `getBotMass`, `isCorridorTight`, `getUnitYieldPriority`, `findCorridorYieldSpot`, `hasDirectWalkableLine`, `collectNearbyBlockedCells`, `navigateToGoal`, `pickDeepHomeSlot`, `computeHomeSafety`, `updateAegisShieldRecharge`, `resetHomeRechargeState` + `blockedCells`-Support in `aiWorker.js:directBFS`.
- **`resolveEngagementRange()` (`src/gameplay/chipEvaluatorCore.js`, re-exportiert in `aiWorker.js`)**: 9 Rollen-Profile inkl. `+2.5m` Hysterese & Worker-Sync-Parität (`holdingEngagementRange`).
- **`tests/preP5Paket2b.test.js`** als 31. Test-Suite (`156/156 PASS, 0 fail`).

### Changed
- **Home-Regen-Reset & Anti-Jo-Jo-Hysterese (`#8`, `botManager.js`, `possession.js`)**: Exit-Schwelle `readyHpRatio: 0.95` & `readyAmmoRatio: 0.80` (`0.80` `[SUPERSEDED]`), `hasPrio5Emergency` nutzt `HOME_ZONE_CONFIG.prio5HpThreshold`, `resetHomeRechargeState()` löscht `isRechargingAtHome`, `RETREAT` & veraltetes `A_RETREAT`-Intent.
- **KI-Dauerfeuer Option A (`#7`, `botManager.js`)**: Vollautomatische Waffen (`SMG`, `MG`, `MINIGUN`, `COAX_MG`, `FLAMETHROWER`, `AUTO_CANNON`) feuern Magazin bei freier `LOS` mit moderater Streuung leer bis zum Auto-Reload (`Einzelschuss` ausgenommen).
- **Ägis-Schild-Haltbarkeit (`#19`, `weapons.js`, `unitBuilders.js`, `combatHud.js`, `chipEvaluatorCore.js`)**: Fronttreffer reduzieren `aegisShieldHp` (`150` -> `0`, `EMP` `3x`, `RAILGUN`-Split); Bruch versteckt `aegisGlowMesh`/`aegisRimMeshes`, emittiert `shield_hit`+`window_break`+`16` Funken, überspringt `A_SHIELD` sofort (auch in `0.6s`-Hysterese) & lädt nach `10s` Feld / `2s` Home (`2.5x`) nach.
- **Ketten-/Rad-Projektion & Crowd-Separation (`#28`, `botManager.js`, `playerController.js`, `unitBuilders.js`)**: Signierte `forwardSpeed`-Projektion (Deadzone `0.08`, rückwärts = rückwärts, seitlich = still), `<=1.15×` Schritt-Cap, `dt`-skalierte massengewichtete Separation (`pushTotal = Math.min(pushLimit, overlap) * wA/wB`), rechter Tangentialfluss (`0.45`).
- **Zero-Loss-Spec-Sync** (`SPEC_INDEX`, `01A`, `03`, `04`, `07`, `BACKLOG_TRACEABILITY`, `ROADMAP_PROGRESS`, `BUILD_STATUS`, `CHANGELOG`).

### Fixed
- **Kein `b.homePos`-Spawnpunkt-Regen & Beschuss-Pause (`#9/#15`)**: `getTeamHomeZone()` liefert nur echte Team-Home-Zonen (`arena.startZone` / aktive `arena.enemyHomeZone`); `computeHomeSafety()` blockiert `rechargeBotAtHome()` selbst bei `hitRecently <= 3.0s` / `enemyThreatClose` für KI **und** Spieler-Bots (`0 HP/s`).
- **Globaler 3-Stufen-Stuck-Detektor (`#5`)**: `0.55s`-Fenster (`<0.22m`) ersetzt Einzeltick-Stuck-Check für alle Bots/Aktionen inkl. `siege_tank` aus/in Home-Zone.
- **`S_OBJECTIVE`-Priorität (`chipEvaluatorCore.js`)**: Bei fehlendem Feind oder `>=32m` läuft der Bot vorrangig zum Ziel statt vorzeitig in Engagement-Range zu halten.
- **`tests/preP5Paket2a.test.js` #23 Hex-Origin**: Nutzt `hexArena.startZone.cx/cz` statt festem Arena-Mittelpunkt (lag nach Erweiterung der symmetrischen Home-Zonen auf `seed:42` in einer Hauswand).

---

## [v1.9-plan2 — Spezifikations-Erweiterung: Ego-Immersion (`v1.9-feel1`/`feel2`), Waben-HUD, Kontrast-Fadenkreuz, 18-Bot-Dynamik, Fokus-Markierung & `DOME_SHIELD`] — 2026-12-26 *(docs/ only)*
### Added
- **Neue Pakete `v1.9-feel1` & `v1.9-feel2` (`SPEC_INDEX.md`, `ROADMAP_PROGRESS.md`, `BACKLOG_TRACEABILITY.md`, `01A` §7.5, `02` §11, `03` §1.3/§3, `07` §12)**:
  - **`v1.9-feel1` (`PRE-P5-FEEL1`)**: Bot-spezifische Ego-Augenhöhen (`CHASSIS_STATS[id].eyeHeight`), 5–6 modulare 3D-Viewmodels (inkl. Panzer-Turmluke/Kettenecken, Mörser, Zwillings-Minigun) + Servo-Trägheit (`3–5°`) & Gang-Bobbing, Panzer-Steuerung (`W/S` Gas, `A/D` Wanne, Maus Turm + Amber `#FFB300`/Smaragd `#00E676` Doppel-Fadenkreuz), Zerstörbares-Fadenkreuz (`TILE.WINDOW`/`LOW_WALL`/`BREACH_WALL`/Kisten).
  - **`v1.9-feel2` (`PRE-P5-FEEL2`)**: Tod-Visier-Riss (`0.45s`) + Aufsteigen (`+2.5m`) + Uplink-Bezier-Flug (`<=0.75s`), **3rd-Person-Schuss-Dynamik aller 18 Einheiten** (`0` Extra-DC, Pivot-Transforms inkl. `CARGO_DRONE`), sichtbares 3D-Panzer-/Raketen-Projektil + Ego-only Patronenhülsen (`<=20`, `0.8s`), tageszeitabhängiger **3D-Sniper-Volumen-Laser** (`InstancedMesh`, `~0.022–0.035m`, kein 1px-Line), optionale Geschoss-Kamera (`V`, Sofort-Abbruch bei `player:hit`).
- **`v1.9-ui`-Erweiterung (`05A` §10, `08` §10)**: Kontrast-Guardrail (kein blasses Weiß/Cyan auf hellen Flächen; satte Signalfarben + `2px` `#05080d`-Kontur), 3er-Waben-Munitions-HUD rechts unten, `2.5–3×` größeres/dickeres Bot-/Waffen-Fadenkreuz (`36–44px`, `3px` Balken, 6 SVG-Presets) + Hitmarker-Farben, Waben-Formations-HUD (`64–72px`, Sechseck-Bot-Marker statt Punkten).
- **`v1.9-gfx1`/`gfx2`-Erweiterung (`02` §11, `05A` §10, `07` §11/§12)**: Mörser-Warnring außen → innen (`0.96 -> 0.08 * baseR`, löst `0.34 -> 0.62` ab `[SUPERSEDED by v1.9-gfx1]`), Waben-/Technikplan-Wandtexturen (`textureAtlas.js`, `0` Extra-DC), Low-HP-Funken/Rauch/Ölspur statt Klötzen + Bot-Humpeln (`<30% HP`) + **sofortiger Heilungs-Reset (`>=30% HP`)**, optionale 2D-Visier-Randtropfen; `v1.9-gfx2` ergänzt nassen PBR-Glanz & Frost-Tint auf Bot-Rüstungen.
- **`Phase 5`-Erweiterung `P5-TACTICAL-FEEL` (`01A` §7.5, `02` §11, `03` §4, `04` §7, `05A` §10, `08` §10)**: Commander-Fokus-Markierung (`MMB kurz <=0.25s`/`Q`, Waffenrad `MMB lang`/`B`, nahe KI `<=30m`), 3D-Waben-Boden-Formationsvorschau (`#FF9100`, inkl. belegter Slots, Wand-Snap, sofort weg beim Loslassen), **richtungsabhängige Kopftreffer- & gewichtsklassierte Todesanimationen aller 18 Bots** (`lastHitDir`, `juggernaut`/`heavy_mortar_walker` langsam kniend + `0.25s` verharrend), Ego-Defekt-Glitch (`<25% HP`, Heilungs-Reset), `DOME_SHIELD`-Ausbau (Einweg, Regen `<=1 Hz` + planbare Energie/Streu-Kosten, KI-Schutz-Rückzug `<50% HP`/`<=15m`/`<=4` Bots, Farbstufen-/Ring-Status).
- **`v1.9-p2b`-Schärfung aus Live-Test (`03` §3, `04` §5, `BACKLOG_TRACEABILITY.md`, `ROADMAP_PROGRESS.md`)**: Root-Causes dokumentiert & in `v1.9-p2b` (`7` Punkte) aufgenommen — `#9/#15` kein `b.homePos`-Spawnpunkt-Regen (`main.js:132`, `botManager.js:1224–1225`) + `hitRecently <= 3.0s` blockiert `rechargeBotAtHome()` selbst (`botManager.js:1431–1435`), `#8` aufladen auf `>=95–100% HP` & `>=80% Ammo` + Reset & Hysterese gegen Sofort-Rückzug nach 1 Treffer (`botManager.js:1437–1489`, `possession.js:36–52`), sowie **`#29` Kampf-Abstands-Haltung / `ENGAGEMENT_RANGE_CONFIG`** (`G1/G2`-Kern vorgezogen aus P5, ersetzt `nearestEnemyDist > 3.5` in `chipEvaluatorCore.js:417,424`).

---

## [v1.9-p2a — PRE-P5-Welle Paket 2A: Gameplay-Kernfixes (`#3`, `#6`, `#23`, `#24`)] — 2026-12-26
### Added
- **`pickDroneAimedOwnBot()`** in `src/gameplay/playerController.js` (distanzadaptiver Trefferkegel `coneTan=0.042`, `maxDist=160m`, Bodenbots + fliegende eigene Drohnen, bevorzugt direkte Treffer & Fadenkreuz-Mitte).
- **`getCameraRay()` & `getPointerRay(clientX, clientY)`** in `src/world/worldRenderer.js` (mit wiederverwendbarem `_ptrVec`).
- **`isPointInsidePlayableArena()`, `getMortarSurfaceY()`, `clampMortarTargetToArena()`** in `src/gameplay/weapons.js` (+ API-Export auf `weaponsSystem`).
- **`maybeAutoReload()`** in `src/gameplay/weapons.js`.
- **`showExtractOrPushModal()`, `closeExtractOrPushModal()`, `isExtractModalOpen()`** in `src/ui/ui.js` (`#tw-extract-push-modal`, `#tw-extract-btn`, `#tw-push-btn`, Escape-Sperre & `simFrozen`-Anbindung) + Events **`MODE_WAVE_CLEARED`** & **`MODE_EXTRACT_PROMPT`** in `src/gameplay/modeManager.js` / `src/main.js`.
- **`tests/preP5Paket2a.test.js`** als 30. Test-Suite (`149/149 PASS, 0 fail`).

### Changed
- **Drohnen-LMB-Direktsprung (`#6`)** (`src/main.js`, `src/gameplay/playerController.js`, `src/ui/combatHud.js`): Funktioniert nun in **allen** Spielmodi (laufend **und** pausiert); `setDroneMode(false, { targetBotId })` leert `fire`-Input gegen Fehlschuss; HUD zeigt `LMB: BOT ÜBERNEHMEN · SPACE: PAUSE` und `[LMB] ÜBERNEHMEN`.
- **Zero-Loss-Spec-Sync** (`SPEC_INDEX`, `01A`, `03`, `06`, `BACKLOG_TRACEABILITY`, `ROADMAP_PROGRESS`, `BUILD_STATUS`, `CHANGELOG`).

### Fixed
- **Endloswelle (`#3`) & `horde_bastion`-Kaskade** (`src/gameplay/modeManager.js`, `src/main.js`, `src/ui/ui.js`, `src/ui/combatHud.js`): `waveIntermissionSec: 0` explizit initialisiert; `endless_survival` / `endless_siege` in eigenem Zweig isoliert (kein `VICTORY` nach Welle 1); `resolveExtractOrPush('EXTRACT')` emittiert `MODE_MATCH_ENDED` (`VICTORY`); `horde_bastion` bricht während `INTERMISSION` ab (`return;`), sodass keine W2..W5-`VICTORY`-Kaskade auftritt; Countdown-Banner in `combatHud.js`.
- **Spieler-Mörser-Zielbegrenzung (`#23`)** (`src/gameplay/weapons.js`, `src/gameplay/playerController.js`): Zielkreis (`lastMortarPreviewImpact`), Streuung & Wind-Drift bleiben strikt in Rechteck-/Hex-Arenen (`hexVoidMask` ausgeschlossen, kein Schweben in der Luft); Hausdächer (`TILE.CEILING`/`ceilingMask`, `y=3.0`) von außen treffbar, Unter-Decke bleibt `blockedByObstacle: true`.
- **Auto-Reload (`#24`)** (`src/gameplay/weapons.js`, `src/gameplay/botManager.js`): Sofortiges Nachladen bei `mag <= 0 && reserve > 0` für Spieler **und alle KI-Bots (inkl. `scout`)**; Burst bricht bei leerem Magazin sofort ab; `botManager.js` startet proaktiv und hält `aiFireCd` während Reload bereit; Reload-SFX nur für Spieler; manuelles `[R]` & `EMERGENCY_PISTOL` erhalten.

---

## [v1.9-plan — Spezifikations-Ergänzung: `#28` Ketten-Separation, Grafikstufen (`ENHANCED`/`HIGH`/`ULTRA`), `D1–D4` vorgezogen & Wetter-/Licht-Plan] — 2026-12-26 *(docs/ only)*
### Added
- **`#28` in `v1.9-p2b` (`BACKLOG_TRACEABILITY.md`, `ROADMAP_PROGRESS.md`)**: Ketten-/Rad-Animation auf eigene Vorwärtsachse projizieren (`dot(deltaPos, forward)` — rückwärts beim Wegdrücken = Ketten rückwärts, seitlich = still), Deckelung (`<=1.15×` Speed), `dt`-skalierte Separation (statt fix `0.28 m/Tick`), massengewichtetes Ausweichen + tangentialer Rechts-Fluss & Vorfahrtsregel.
- **Grafikstufen-Architektur (`07_SPEC_VISUAL_ART_DIRECTION.md` §11, `02_SPEC_ARENA_WORLD_RENDERER.md` §11)**: Neuer **`ENHANCED`**-Preset (`GRAPHICS_PRESETS`) + zentraler `detailLevel: 0 | 1 | 2`-Parameter (`STANDARD` bleibt `60 FPS` Notebook-Basis; `v1.9-gfx1` notebook-sicher nach `v1.9-p2b`; `v1.9-gfx2` High-End `HIGH`/`ULTRA` nach Phase 5 inkl. `PCFSoftShadowMap`, `detailLevel: 2`, gepoolten echten `SpotLight`s `4–8` nur auf `ULTRA`, Schneeflocken-Tiefenstaffelung & Epilepsie-capped Bloom).
- **`D3` erweitert**: Bodenpfeile, hängende Wandkabel, Rohre & Comic-Wandlampengehäuse (Chunk-gebacht/instanced).
- **Live-Preset-Wechsel & `ULTRA`-Testbarkeit (`07_SPEC` §11, `ROADMAP_PROGRESS.md`)**: Befund aus `worldRenderer.js:2923–2955` dokumentiert — `weatherPool`, `toneMapping`, `unitBuilders`/`propBuilders` (`detailLevel`) in `setGraphicsOptions()` nachzurüsten (`antialias` = WebGL-Reload-Ausnahme); keine Hardware-Sperre auf `ULTRA` (optionaler Hinweis `starke GPU empfohlen`).
- **Doku-Struktur & Handbuch-Bauplan (`SPEC_INDEX.md` §3.1, `ROADMAP_PROGRESS.md`, `BACKLOG_TRACEABILITY.md`)**: Funktions-Anker (`CODE-MAP` ohne brüchige Zeilennummern) für die 5 größten JS-Dateien, kompakte 5-Zeilen-Doku-Checkliste (separater Mini-Schritt nach `npm test && npm run build`), optionaler Split `01C → 01C + 01D` (`HYGIENE-01D`), sowie kompletter HTML-Handbuch-Bauplan (`MANUAL-HTML`, Trigger *„erstelle Handbuch“*, `scripts/buildManual.mjs` + `docs/manual/chapters/01..08.md`).
- **Referenz-Look (`v1.9-ui` & `v1.9-gfx1`/`v1.9-gfx2`, `05A` §10, `07` §11, `08` §10)**: Sci-Fi Glass/Bezel Design-Tokens + Hauptmenü-Redesign (`TACTICAL WARFARE` bleibt, Hintergrund **wählbar Arena-Überflug / 3D-Hangar**), **Outline-Toggle** (Default `AN` auf `STANDARD`/`ENHANCED`, Default `AUS` auf `HIGH`/`ULTRA`), prozedurale Bot-Upgrades (Platten/Fasen/Hydraulik/Edge-Wear + `.glb`-Pfad offen), `IBL/PMREM` + God-Rays + kühl/warme Farb-Dramaturgie in `v1.9-gfx2`.
- **Räumliches Audio (`v1.9-audio`, `01C` §6.6, `BACKLOG_TRACEABILITY.md`, `ROADMAP_PROGRESS.md`)**: `SPATIAL_AUDIO_CONFIG` + `updateListener()`, Ego/Drohnen-Hörkreise (Schritte `0–14 m` / Motoren `0–22 m` im Drohnen-Modus aus), `StereoPannerNode` + Distanz-`lowpass` (`18 kHz -> 3.5 kHz -> 650–900 Hz`), Cull *vor* Play/Decode, globales SFX-Cap (`~20–24`), Explosions-Delay (`<=0.22 s`), kurzes Ducking, Micro-Pitch & Schritt-Cooldown.
- **Treffer- & Low-HP-Feedback (`v1.9-audio` / `Phase 5`, `01A` §7.4, `01C` §6.6, `05A` §10)**: `+5` neue Audio-Keys (`129 → 134`, alle mit `synth`-Fallback: `low_hp_vent`, `low_hp_pulse`, `low_hp_servo_glitch`, `hit_armor_heavy`, `hit_explosion_muffle`), **`HIT_IMPACT_CONFIG`** (`hitRock`, kaliber-/masseabhängiger Pushback `<= 1.0 m/s`, Heavy-Hit-Stagger mit `2.0–2.5 s` Immunität, Kamera-Kick `~1–2°`, opt. Suppression-`+spread`) sowie größerer `#tw-damage-dir`-Bogen (`~220 px`) + Richtungs-Randglow + `< 15 % HP` statische Scanline.

### Changed
- **`D1–D4` vorgezogen (`[MOVED -> v1.9-gfx1 / v1.9-gfx2]`, ehem. `[DEFERRED P8]`)**: Zero-Loss-Verweis in `02`, `07`, `BACKLOG_TRACEABILITY.md` & `ROADMAP_PROGRESS.md`.
- **Nächster Schritt unverändert**: `v1.9-p2a` (`NEXT`) → `v1.9-p2b` (inkl. `#28`) → `v1.9-ui` → **`v1.9-audio`** → `v1.9-gfx1` → `v1.9-p3` → Phase 5 → `v1.9-gfx2`.

---

## [v1.9-p1c — PRE-P5-Welle Paket 1C: 3D-, Optik- & UI-Nachschliff] — 2026-12-26
### Added
- **`createRoundedTrackHousingGeometry()`** in `src/world/models/unitBuilders.js` (abgerundetes Stadium-Kettengehäuse `tw_track_housing` mit `isRoundedTrackHousing: true`).
- **`tw_mole_drill_flange`**, stationäre Bohrbuchse, überlappender rotierender Antriebsring & zwei Kragenringe am `mole_sapper`-Bohrkegel (`muzzle_mole_sapper` exakt `[0, 0.40, -1.11]`).
- **`leftBarrelPivot`**, **`minigunBarrelPivotLeft`**, **`minigunBarrelPivots`**, **`muzzle_juggernaut_L/R`**, **`minigunSpinVel`** & **`sniperAimBlend`** in `src/world/models/unitBuilders.js` (+ `firingVisualTimer`/`sniperHoldTimer` in `src/gameplay/weapons.js`, `sniperAiming`/`sniperAimPrep` in `src/gameplay/botManager.js`, `sniperAiming`/`isSpinningUp` in `src/gameplay/playerController.js`).
- **`CHIP_CATEGORY_ORDER`** & **`getInsertableCategoriesForRow()`** in `src/ui/chipEditor.js` (inkl. `competing_funk`-Prüfung).
- **`tests/preP5Paket1c.test.js`** als 29. Test-Suite (`145/145 PASS, 0 fail`).

### Changed
- **3D-Kettenfahrzeuge (`src/world/models/unitBuilders.js`)**: `siege_tank` (`18` Glieder/Seite), `engi` (`12` Glieder/Seite, `bodyPivot.y = 0.32`) und `mole_sapper` (`12` Glieder/Seite) nutzen abgerundete Kettengehäuse mit ausgerichteten Schutzblechen/Rollen und bündig um die Rundung laufenden Kettengliedern (`r - cleatHalfThick <= housingRadius`, Build-Time-Initialisierung bei `phaseDist = 0`).
- **Mörser-Warnkreis (`src/config/unitsConfig.js`, `src/config/weaponsRegistry.js`, `src/world/worldRenderer.js`)**: `impactWarnSec` von `0.5s` auf **`1.2s`** erhöht; dauerhafter äußerer Teamfarb-Ring + innerer pulsierender (`<=1Hz`, `warnOmega <= 4.0 rad/s`) roter Einschlag-Ring (`#ff1744`, streng innerhalb `0.84 * baseR`) im bestehenden `glowPool.eventMarkers`-Pool (`0` neue Draw-Calls).
- **Chip-Editor & Live-Galerie (`src/ui/chipEditor.js`, `src/ui/unitGalleryModal.js`)**: Default `categoryFilter = 'SENSOR'`, max. `1` `AKTION` + `1` `FUNK` pro Prioritätszeile, Kategorie-Tabs nur für Kategorien mit `>= 1` einfügbarem Chip (`0` Tabs bis `[X]` löscht); Live-Galerie zeigt alternierendes `juggernaut`-Zwillings-Minigun-Feuer (ohne 28-Hz-Strobe) & `ghost`-Schulter-Anschlag-Sequenz (`ghostAimTimer`).
- **Startscreen-Footer (`src/ui/theme.css`, `src/ui/ui.js`)**: `.tw-start-footer` rechtsbündig (`justify-content: flex-end; flex-shrink: 0;`), `.tw-corner-tools` mit `margin-left: auto;`; `soundsReloadNote` erscheint nur nach aktivem Reload als inline `.tw-badge.is-ok`.
- **Zero-Loss-Spec-Sync** (`SPEC_INDEX`, `01A`, `02`, `03`, `05A`, `07`, `08`, `BACKLOG_TRACEABILITY`, `ROADMAP_PROGRESS`, `BUILD_STATUS`, `CHANGELOG`) + `tests/preP5Paket1b.test.js` Badge-Assertion angepasst.

### Fixed
- **Halbkreis-Tangentenwinkel in `updateTankTrackCleats()`**: Vorzeichenfehler korrigiert (`rotX = +a` hinten, `rotX = Math.PI + a` vorne; Fallback-Defaults auf `zHalf = 0.98, r = 0.265, yCenter = 0.29`), sodass Kettenglieder bei `engi`, `mole_sapper` und `siege_tank` bündig und tangential um die Rundungen laufen.
- **`juggernaut` linke Minigun & `ghost` Schulter-Anschlag**: Linke Minigun dreht gegenläufig (`-28 rad/s`) mit eigenem `muzzleAnchor` (DPS unverändert: `MINIGUN` `12 DMG / 16/s / 1 Pellet`); `ghost` hebt Gewehr vor dem Schuss weich auf Schulterhöhe (`±1.08 rad`, Mündung `~1.15m`, Lauf waagerecht, kompatibel mit Low-HP-Head-Stutter via `ghostHeadRoll`) und senkt danach wieder ab.

### Removed
- **Chip-Editor**: Kategorie-Button **`ALLE`** (`id: 'ALL'`) entfernt (`importState()` ignoriert `'ALL'`).
- **Hauptmenü (`src/ui/ui.js`)**: Kasten `LIVE-3D-HANGAR · TROPHY_CABINET` (`.tw-hangar-caption`), Status-Badge `LIVE-ARENA-ÜBERFLUG // EINSATZBEREIT` (`.tw-hangar-stage-tag` bleibt nur im aktiven `hangarPhotoMode`), Hinweis-Badge `[Strg+E · F4 Umwelt]` im Testmodus-Panel und veraltetes `v1.5`-Badge am Logo entfernt (Testmodus-Starter, `[LIVE-GALERIE]`, `Arena-Duell [VORSCHAU]`, `[KAMERA / SHOWCASE]` & `Reload sounds` bleiben erhalten).

---

## [v1.9-p1b — PRE-P5-Welle Paket 1B: UI, Audio, Chip-Editor, Live-Galerie, 3D-Modelle, Mörser-Teamfarbe & Menü-Überflug] — 2026-12-26
### Added
- **`computeMenuFlyoverCameraPose()`** in `src/gameplay/playerController.js` (zentrierter langsamer Arena-Überflug im Hauptmenü).
- **`stopVoice(voiceId)` & `stopKey(rawKey)`** in `src/audio/audioEngine.js` (inkl. sauberer Entfernung virtueller Handles in `virtualHandle.stop()`).
- **`resetBotChipsToDefaults(bot)`** & **`#tw-chip-reset-defaults` (`[STANDARD]`)** in `src/ui/chipEditor.js`.
- **`data-tip-ignore`**-Schutz in `src/ui/tooltipManager.js` (verhindert Hover-Tooltips auf `?`-Hilfebuttons).
- **`isUnitGalleryOpen()`** in `src/ui/ui.js` & **`getTeamColor`** Export in `src/world/worldRenderer.js`.
- **`tests/preP5Paket1b.test.js`** als 28. Test-Suite (`139/139 PASS, 0 fail`).

### Changed
- **Live-Galerie (`src/ui/unitGalleryModal.js`)**: Neues 2-Spalten-Layout (`270px minmax(0,1fr)`) mit `2×9`-Scroll-Auswahl links, großer freier 3D-Bühne rechts und `.tw-gallery-meta-card` + Teamfarben + Feuer-Button **unter** dem Canvas *(`9x2` oben + Overlay `[SUPERSEDED]`)*; `pixelRatio <= 1.5`, `ResizeObserver`, zügige Animation/Orbit/Zoom (`walkPhase * 8.0`, Drag `0.015/0.012`, Zoom `*1.12/0.89`), `syncMuzzleFlashTransform()` nur bei `actionTimer > 0`; Hintergrund-Arena (`worldRenderer.update(dt)`) pausiert bei offener Galerie; unbewaffnete `CARGO_DRONE` ohne Waffe/Sound (`hasWeapon: false, soundKey: null`).
- **Chip-Editor-Preview (`src/ui/chipEditor.js`)**: `mountHologramPreview()` nutzt `Box3`-Auto-Framing (`computeUnitBoundingFraming`, `dist * 0.90`, `pitch = 0.24`), `hideSearchlightCone: true`, 4-Licht-Rig, `pixelRatio <= 1.5` & Echtzeit-`updateUnitAnimation()`.
- **Startscreen & HUD (`src/ui/ui.js`, `src/ui/theme.css`, `src/ui/combatHud.js`)**: Quests-Titel `QUESTS // TACTICAL_CONTRACTS` ohne Zähler-Suffix (`claimedCount` entfernt); Start-Badge `LIVE-ARENA-ÜBERFLUG // EINSATZBEREIT`; viewport-sichere Flex-Begrenzung für `.tw-start-footer`; `#tw-formation-hud` im Fluss oben in `.tw-hud-bl` über Bot-Info positioniert (`position:fixed`-Fallback).
- **3D-Modelle (`src/world/models/unitBuilders.js`)**: `mortar`-Rohr nach vorn geneigt (`-0.62 rad`, `barrelPivot` `(0.18, 0.58, 0.08)`, Recoil `baseRotX + recoil * 0.9`); `engi` mit massivem Unterbau/Querachsen/Hüftkragen (`bodyPivot.y = 0.32`), `12` Ketten-Gliedern/Seite & Stollenrädern; `mole_sapper` mit `12` Ketten-Gliedern/Seite + `trackConfig`; `mule` & `awacs_rover` mit Differential-Rädern (`leftWheelPivots`/`rightWheelPivots`) + Stollen; `updateUnitAnimation()` liest `pivots.trackConfig`.
- **Neue Roadmap** in `docs/ROADMAP_PROGRESS.md` (`v1.9-p1b` `DONE` -> `v1.9-p2a` `NEXT` + Copy-Paste-Startprompt -> `v1.9-p2b` -> `v1.9-p3` -> Phase 5/7/6/8) + Zero-Loss-Spec-Sync (`01C`, `02`, `05A`, `07`, `08`, `SPEC_INDEX`, `BACKLOG_TRACEABILITY`, `BUILD_STATUS`, `CHANGELOG`).

### Fixed
- **Profil-Reset (`#1`)**: `src/ui/settingsModal.js` ruft `saveManager.resetProfile?.(true, token)` statt `(token)` auf.
- **Menü-Audio-Start & Galerie-Sound-Loop (`#10`, `#22`)**: `hasLiveMusicHandle()`, `resumeIfSuspended()`/`preloadSounds()` starten Musiklayer nach Unlock, Placeholder-Token-Race behoben; Galerie spielt echte nicht-loopende Waffen-Shots (`loop: false`) über `stopPreviewSound()` bei Wechsel/Schuss/Schließen.
- **Mündungsfeuer-Versatz (`#16`)**: `muzzle_SMG` auf `-0.575`, `scout`-Muzzle `[0.28, 0.765, -0.754]`, `mortar`-Muzzle `[0.18, 1.842, -0.495]`, `engi`-Muzzle `[0.34, 0.50, -0.53]`, `muzzleGeo.translate(0, 0, 0.30)`.
- **Menü-Arena-Überflug (`#25`)**: `abortBattle()` behält letzte Arena (`setHangarMode(false)`); `onSetHangarMode` kappt `setTopDownActive`-Entführung; `tick()` steuert Kamera zentriert über `computeMenuFlyoverCameraPose()`.
- **Mörser-Teamfarbe (`#26`)**: `fireMortarShot()` setzt `team: shooter?.team ?? 'TEAM_BLUE'`; Flug-Beacon, Warnkreis & Spieler-Preview nutzen `getTeamColor(...)`.

---

## [v1.9-p1 — PRE-P5-Welle Paket 1: UI, Offline-Fonts, Chip-Editor, Galerie & Test-UX] — 2026-12-25
### Added
- **6 lokale Sci-Fi-Schriften (`.woff2`, 100 % offline, Umlaute `ÄÖÜäöüß`)** in `public/fonts/`: `orbitron-latin.woff2`, `chakra-petch-700-latin.woff2`, `chakra-petch-700-latin-ext.woff2`, `rajdhani-700-latin.woff2`, `rajdhani-700-latin-ext.woff2`, `share-tech-mono-latin.woff2` (inkl. `dist/fonts/` im Vite-Build).
- **Chip-Editor (`src/ui/chipEditor.js`)**: `CHIP_STAGE_ORDER`, `isChipCompatibleWithChassis()`, `getRowStageState()`, `canInsertChipIntoRow()`, `getInsertableChipsForRow()`, `describePriorityRowLogic()`, `popLastChipFromPriorityRow()` (LIFO `[X]`), `CHIP_ERROR_SOLUTIONS`, `getChipErrorSolution()`, 4 neue Error-Badges (`INVALID_ORDER`/`ORD`, `ORPHAN_WITHOUT_ACTION`/`∅`, `COMPETING_ACTIONS`/`⚔`, `CHASSIS_INCOMPATIBLE`/`CHS`), Header-Button `[? CHIP EXPLAIN]` (`#tw-chip-explain-btn`) & Platzhalter-Modal (`#tw-chip-explain-modal`, `isExplainOpen()`/`closeExplain()` in `ui.js` Escape-Kette).
- **Live-Galerie (`src/ui/unitGalleryModal.js`)**: `computeUnitBoundingFraming()` (`THREE.Box3`-Zentrierung & Auto-Zoom ohne Lichtkegel), `getUnitMuzzleTransform()` (echte `userData.muzzleAnchors[]`, `-Z`, Mörser `+Y`, Doppelrohr-Wechsel), erweiterte `.tw-gallery-meta-card` (HP, Tempo, Sichtweite/Radar, Panzerung, alle Standardwaffen, `shortDesc` + `proTip`).
- **UI & Testmodus**: `ONLINE_LOBBY_FORMATS` (alle 9 Modi: `1v1`, `2v1`, `2v2`, `3v2`, `3v3`, `4v1`, `5v1`, `2v2v2`, `1v1v1`), `SPICKZETTEL_SECTIONS` & `renderSpickzettelHtml()`, `[ZUFALL]`-Button (`#tw-train-seed-random`), `formatScenarioModeTitle()` & `computeAliveTeamCounts()` (`src/ui/combatHud.js`), `wreckSystem.clearWrecks()`, `weaponsSystem.clearProjectiles()`, `[FELD LEEREN (ALLE BOTS)]` (`#tw-atest-clear-field`) & `clearField()` in `src/main.js`.
- **`tests/preP5Paket1.test.js`** als 27. Test-Suite (`130/130 PASS, 0 fail`).

### Changed
- **`src/ui/theme.css` & `index.html`**: Globales `font-weight: 700; text-transform: uppercase;` (JSON/Backup/Code/URL/File-Inputs geschützt), `tabular-nums` für Zähler, doppelte Inline-Font-Regeln entfernt, deckender schwarzer Grund (`#05080d`) unter allen `.tw-badge.*` & gerahmten HUD-/Top-Overlays (inkl. Waffenrad, Sniper-Scope-Label, Drohnen-Inspektor, Umwelt-Seitenleisten, Windkompass in `combatHud.js`).
- **`src/ui/ui.js`**: Durchgängig `2–6 SPIELER` (kein `"1v1–5v1"` mehr), `#tw-train-seed` als `Karten-Seed (Layout-Nr.):` (Regressionstest in `tests/phase4RegressionFixes.test.js` synchronisiert), `[F1]` Spickzettel um `Q/X/H/G`, `F+1..8`, `J`, `1–6` und `MITTELKLICK` (Smart-Ping / Radialmenü) ergänzt.
- **`src/ui/combatHud.js` & `src/main.js`**: `#tw-test-alive-counter` in allen Gefechtsmodi mit dynamischem Modus-Titel & Multi-Team (`BLAU`, `ROT`, opt. `GOLD`/`NEUTRAL`); `activeSession` an `combatHud.update()` übergeben.
- **Zero-Loss-Spec-Sync** in `docs/specs/` (`05A`, `05B`, `06`, `07`, `08`, `SPEC_INDEX.md`, `BACKLOG_TRACEABILITY.md`) sowie `BUILD_STATUS.md`, `ROADMAP_PROGRESS.md`, `CHANGELOG.md`.

### Fixed
- **Teamfarben-Bug in Live-Galerie**: `createUnitMaterials()` akzeptiert `opts.team ?? opts.teamId ?? 'TEAM_BLUE'`; `unitGalleryModal.js` übergibt `{ team }` (inkl. `NEUTRAL_HOSTILE` `#ff9100`), entfernt hartcodierte Y-Offsets, `muzzleMesh.position.set(0.25, 1.1, 0.95)` und Gesamt-Bot-Z-Rücksprung.
- **Drohnen-Zentrierung**: `buildSpotterDroneUnit()` unterstützt `{ hideSearchlightCone: true }`; `updateUnitAnimation()` prüft numerisches `unitState.hoverHeight` vor `CARGO_DRONE` `lowFlight`.
- **Chip-Editor**: `formatParamSummary()` auf Modul-Scope gehoben; `SHADOWED`-Erkennung in `analyzeChipStack()` zeilenbasiert korrigiert (`awacs_rover` `S_RADAR + F_MARK` ohne Fehlalarm -> `17/17` Default-Chassis `0` Fehler); `tooltipManager.js` aktualisiert Tooltips live bei `data-tip-*`-Wechsel (`lastTipSignature`); `data-pop-row` nutzt `removed.removedChipId`.

---

## [v1.8-stage3 — Stufe 3: P0/P1-Fixes, DEBT-POSS-Entflechtung & Zero-Loss-Spec-Sync] — 2026-12-25
### Added
- **`CORE_EVENTS.COMBAT_MISS` (`'combat:miss'`) & `CORE_EVENTS.PLAYER_HIT` (`'player:hit'`)** in `src/core/eventBus.js`.
- **`spawnWaveBots()`** in `src/gameplay/spawnUtils.js` (deterministisches Wave-Spawning inkl. `hpScale = 1 + (wave-1)*0.12` für `endless_survival` und Duplikat-Guard für `horde_bastion` W1).
- **`resolveWeaponEffectiveRanges()`** in `src/gameplay/chipEvaluatorCore.js` und exportiertes **`resolveMortarDeploy()`** in `src/gameplay/weapons.js`.
- **`tests/stage3AuditFixes.test.js`** als 26. Test-Suite (10 Regressions-Tests für `A1`–`C10`).

### Changed
- **`DEBT-POSS` final entflochten**: `updateAutonomousBots()`, `stepAutonomousMove()` und Kollisions-/Turn-Helfer aus `src/gameplay/possession.js` (1534 -> 690 Zeilen) entfernt und vollständig in `src/gameplay/botManager.js` (alleiniger KI-/Locomotion-Owner; exportiert `VEHICLE_TURN_BEFORE_MOVE`, `TURN_FULL_SPEED_RAD = 22°`, `TURN_CREEP_MAX_RAD = 45°`, `TURN_CREEP_SPEED_SCALE = 0.35`, `getEffectiveRadius`, `setAiEnabled`) überführt. `possession.js` exportiert nun `hasPrio5Emergency` und `getActiveBotIds`.
- **Zero-Loss-Spec-Sync** in `docs/specs/` (`00`, `01B`, `01C` §6.4 16 `AUDIO_KEY_ALIASES`, `02` §9 Winter-Eis-Overlay, `03` `SCOPED_WEAPON_CONFIG` / Bug #4 `22°/45°` mit `18° [SUPERSEDED]` / `HEAVY_MORTAR` `rangeMultiplier=1.9` / B2/B5 / Bug #13 / `DEBT-POSS`, `04` ehrlicher Action-Status & `smoothGridPath()`, `05A` Galerie/HUD-IDs/Minimap `#182838`/`WORKSHOP_BOOTCAMP_REQUIREMENTS`, `06` `MODE_WAVE_SPAWN`, `BACKLOG_TRACEABILITY.md` `STAGE-3-AUDIT`) sowie `BUILD_STATUS.md`, `ROADMAP_PROGRESS.md`, `CHANGELOG.md`.
- **Hygiene & Tests**: `chipEditor.js` `ensureBotDefaults()` entfernt `sensors: []` und klont `condParams`; `modeManager.js` bereinigt doppeltes `'ghost'` in `SNIPER_FOG_RECON` & `test_mode`; Header-Kommentare in `playerController.js`, `audioEngine.js` & `uiAudioConfig.js` auf `129 Keys` aktualisiert; `tests/phase4VisualFeedback.test.js` (`checkLineOfSight`) & `tests/muzzleOrigins.test.js` (`createBotManager`) angepasst.

### Fixed
- **A1 `MODE_WAVE_SPAWN`-Listener** in `src/main.js` implementiert (`horde_bastion` W2–W5 & `endless_survival` W2+/PUSH).
- **A2 B2/B5 Spieler-Trefferfeedback & Combat-Events**: `notifyIfActivePlayerDamaged()` in `src/main.js` verdrahtet KI-, Mörser-, Item- und Drohnen-Absturz-Treffer auf `playerController.notifyDamaged()` (`player:hit` + `<=0.10s` Flash + Shake + Richtung + `player_hit`); `weapons.js` emittiert `combat:miss` bei Ray- & Mörser-Fehlschüssen.
- **A3 Bug-#13-Regression**: `abortHomeRecharge` (`lastHitAt ?? lastHitTime` / Feind `<=18m` LOS) bricht ausschließlich passives `bot.isRechargingAtHome` ab und blockiert weder manuelles `RETREAT` noch Prio-5-Notfallrückzug.
- **A4 `heavy_mortar_walker` Deploy-Reichweite**: `resolveMortarDeploy()` nutzt `deploy.rangeMultiplier = 1.9` (`50->95m`, generisch `40->76m`) statt nichtexistentem `deploy?.rangeBonus`.
- **A5 `juggernaut` Chips & `A_OVERLOAD`**: widerspruchsfreier Stack (P5 `A_OVERLOAD <15%/6m`, P4 `A_RETREAT <30%`, P3 `A_GROUND_SLAM`, P2 `A_FIRE`, P1 `A_MOVE`) + echte `1.5s`-Laufzeit-Ausführung (`overload_alarm`, `120 DMG`, `6m`, bricht `BREACH_WALL`/`LOW_WALL`/`GATE`, `sentToRepairBay = true`, `hp = 0`).
- **B6 `unitGalleryModal.js`**: `CARGO_DRONE` HP aus `CARGO_DRONE_CONFIG.hp` (`60`), alle `18` `soundKeys` gegen `AUDIO_REGISTRY` validiert, veraltete Chassis-/Waffen-IDs & Thumbnail-Offset (`spotter_drone`/`interceptor_drone`) bereinigt.
- **B7 `playerController.js`**: Live-Fadenkreuz nutzt `weapons.checkLineOfSight` (mit `{ grid: arena?.grid }`) und `hasSimpleVoxelLos` prüft `blocksLos` statt `blocksLOS`.
- **B8 `crashingDrones`**: in `bootstrap()`-Scope gehoben, in `loadArenaById`/`abortBattle`/`clearTeamBots` geleert, `'CARGO_DRONE'` ergänzt und Wrack-Erzeugung an den Bodenaufprall `(cd.x, cd.z)` verlagert.
- **`botManager.js` `activeBus`-Fix**: `init()` überschreibt einen per Konstruktor injizierten Event-Bus nicht mehr durch `defaultEventBus`; `scanTickIdx`-Parität für gestaffelte Zielscans bewahrt.

---

## [v1.8-spec-consolidation — Zero-Loss Spec Consolidation & b4391ac Sync] — 2026-12-25
*Nur `docs/` geändert + Backup-ZIP `TACTICAL_WARFARE_SPECS_v1.8-zero-loss.zip` — KEIN `src/`-/`tests/`-Edit, KEIN Build.*
### Added
- **`ZERO_LOSS_SPEC_GOVERNANCE`** in `docs/specs/SPEC_INDEX.md` §2.1, `00_SPEC_CORE_ARCHITECTURE.md` §15 und `docs/ROADMAP_PROGRESS.md` (Zero Semantic Deletion, Split statt Kürzen, explizite `[NON-GOAL]`/`[SUPERSEDED]`-Disposition, automatisches Zero-Loss-Audit, ehrliche `[OPEN DEBT]`-Tags).
- **`docs/specs/BACKLOG_TRACEABILITY.md`**: Vollständige 1:1-Rückverfolgungsmatrix für `DELTA_SPEC_v1.5.md`, `Neue_Ideen_Brainstorming.txt` (`A1–I5` + `R1–R16`), `Bot_Upgrade_Brainstorming_.txt` (`J1–J8` inkl. 10 `J7`-Risiken + `K1–K8`), `Kritik_Schwachstellen.txt` (`#1–#20`), User-Bugs (`#1–#16`) & Code-Schulden.
- **`05A_SPEC_UI_HUD_WORKSHOP_CODEX.md`** & **`05B_SPEC_EDITORS_REPLAY_DEVMODE.md`** (verlustfreier Split der bisherigen `05_SPEC_UI_EDITORS_REPLAY.md`).

### Changed
- **Zero-Loss-Wiederherstellung aller Phase-0-Kürzungen** aus den hochgeladenen Pre-Phase-0-Specs (`00–08`) und `d18567e:08_SPEC`:
  - `00`: komplettes **31-Key**-IndexedDB-JSON-Schema (`schemaVersion` + `30` Daten-Blöcke), alle 35+ `eventBus`-Events (+ `combat:miss`/`player:hit`), vollständiges 18-Feld-`CommandFrame`-JSON, Save-Migration, Backup-Vault-Details, `dirty`-Flag-Regel (`Kritik #7`), `P0`-Erfolgskriterium.
  - `01A`: vollständige `J1` 10-Attribut-Tabelle + P7-Hart-Caps + `J7` (10 Guardrails), `K7` Config-Namen, `EPILEPSY_SAFETY_CONFIG`/`MUZZLE_FLASH_CONFIG`/`COMBAT_FEEDBACK_CONFIG`, `spotter_drone` + `POINT_DEFENSE_LASER` (`b4391ac`), `200×200`-Cap.
  - `01B`: exakter Live-Sync aller 17 `DEFAULT_CHIP_CONFIGS` (`b4391ac`), `rangeOverride:true` (`G1`), `F1` (`A_DUCK`/`C_DUCKING`, `62 -> 64` `[DEFERRED P6]`).
  - `01C`: alle 12 Trophäen-Freischaltbedingungen, `AIR_EVENTS`/`GROUND_EVENTS`-Details, `EDITOR_PREFABS_CATALOG`-Tiles, `VOICE_PACKS_PRESETS`-Stile, alle **`129` offiziellen `AUDIO_REGISTRY`-Keys** (`114+6+9`), konfliktfreie Keybinds (`KeyF+1..4` Flanke / **`KeyH+1..4`** Formationen `[PLANNED P5]` / `AltLeft` Free-Look).
  - `02`: `TILE.WATER`, alle Missions-Ziele (`VIP_CELL`..`ENERGY_NODES`), `NEUTRAL_SPAWN`, 3 `NEUTRAL_HARDPOINTS`, kuratierte Maps, `C5`, `F5/F6`, `D1–D4`, Nacht-/Wind-/Kamera-Details.
  - `03`: Anti-Stealth-Drohnen-Regel, alle 10 `TAB`-Aktionen, `LOW_PROFILE`, `FIRING_RANGE`-Spawns/Schalter, `A5` (3 Granat-Typen), `A8` (Einschlag-Blitz `<=0.10s`), `K2/K3/K8`, `Kritik #10` Anti-Autobattler.
  - `04`: vollständige 62-Chip-Semantik, `aiWorker`-Message-Schema, Archetyp-Tile-Nutzung, `TETHER`/`TRIGGER`/`FALLBACK`-Semantik, P0/P1/P3-Gegner-/Konter-KI, `AI_TAKEOVER_FALLBACK`, `G9`.
  - `06`: vollständige `M1–M10` Bootcamp-Blöcke, 7 Missions-Abläufe + `H1–H6`, `HORDE_BASTION` `W1–W5`, WebRTC-Format-Balancing (`1v1/2v1/2v2/2v2v2`), `POST_MATCH_ALL_CHAT`, `K6`/`K2`, MVP/Coach/Dispatch, Chronicle-Filter, Roster-Sortierungen, 4-Achsen-Radar-Formeln, 6 Ranglisten.
  - `07`: Bauteil-Mapping, `OPTION_A_V1_5_REFERENCE` (archiviertes `INDUSTRIAL` `#8C96A6`, dunklere Struktur-Hexes & wärmere Licht-Presets), `PIVOT_TREE`, 18-Einheiten-Tabelle inkl. Team-Zonen/`.glb`, Prop-Maße, `TRIANGLE_BUDGET`, `EXTENSION CHECKLIST`.
  - `08`: `COLORBLIND_CSS_OVERRIDES`, komplette **62-Symbol-Vektormotiv-Tabelle** (`d18567e`), `CHIP_ERROR_BADGES`-Trigger-Tabelle, `9x2`-Galerie (`18` Modelle ohne Podest/Scroll), Phase-4 Typografie, `hasBlockingModalOpen()`, Frame-Step `-1f/+1f`.
- **`ROADMAP_PROGRESS.md` & `BUILD_STATUS.md`**: Commit-Hashes, Phase-5-Startprompt, `25` Test-Dateien, `129` Audio-Keys, ehrlicher `[OPEN DEBT]`-Vermerk für **`possession.js:879 updateAutonomousBots()`**.

### Removed
- `docs/specs/05_SPEC_UI_EDITORS_REPLAY.md` (verlustfrei ersetzt durch `05A` + `05B`).

---

## [v1.7-phase4 — Konsolidiert (Phase 0–4) + Juggernaut/Radar-KI-Fix] — 2026-12-25
### Added
- **#5 Artikulierte Mehr-Gelenk-2-Bone-IK**: `heavy_mortar_walker` (4 Beine, 4-Takt-Gang) & `leech` (6 Beine, Tripod-Gang) mit `hipYawPivot`, `thighLen`, `kneePivot` & `shinLen` über `solve2BoneIK` (`mortar` bleibt **2-beinig**).
- **A7 Hohles Panzerrohr (`BackSide`)**: `addHollowBarrelBore` für `siege_tank` (2x), `light_apc` (1x), `heavy_mortar_walker` (1x).
- **A6 & Epilepsie-Schutz**: `EPILEPSY_SAFETY_CONFIG`, `MUZZLE_FLASH_CONFIG` (`default 0.06s`, `max 0.08s`, `cap 0.10s`) und `COMBAT_FEEDBACK_CONFIG` in `src/config/uiAudioConfig.js` (via `balanceConfig.js` re-exportiert).
- **#16 Live-Ziel-Fadenkreuz & `B1–B5` Kampf-Feedback**: Vertikale Zylinder-Hitbox + LOS in `playerController.js`, `.is-target-in-range` (rot `<=1Hz`), `.is-target-out-of-range` (gelb/orange + `#tw-crosshair-range`), Hit-Marker-Farben (`hit`/`out_of_range`/`shield`/`crit`/`miss`), Richtungs-Indikator (`#tw-damage-dir`), Low-HP (`<30%`), Low-Ammo (`<25%`).
- **9 neue Audio-Keys (`120 -> 129`)**: `menu_main`, `menu_workshop`, `menu_chip_editor`, `menu_gallery`, `menu_codex`, `menu_settings`, `weapon_reload_start`, `weapon_reload_done`, `weapon_ready`.
- `tests/phase4VisualFeedback.test.js` (4/4 PASS).

### Changed
- **Live-Galerie (`unitGalleryModal.js`)**: Kompaktes 2-Reihen-Grid (`repeat(9, minmax(0, 1fr))`) ohne Scrollen, ohne Podest, Drohnen sauber zentriert ohne Lichtkegel.
- **Typografie (`theme.css`)**: Fette, technisch/futuristische Großbuchstaben-Labels (`font-weight: 700`, `letter-spacing: 0.06em`, `text-transform: uppercase`).
- **Mörser-Granaten (`worldRenderer.js`)**: Drehende 3D-Granaten entlang des Geschwindigkeitsvektors mit kompakter Rauchspur; Warnring-Puls auf `<= 1 Hz` gedeckelt.
- **Epilepsie-Caps**: Hit-Flash `<= 0.10s`, Deckenlampen `<= 1 Hz` (`4.0 rad/s`), `mine_dog`-LEDs `<= 1 Hz`.

### Fixed
- **Juggernaut- & Radar-Bot-KI (`chipsConfig.js`)**: `juggernaut` zieht sich nicht mehr ab `40% HP` in die Home-Zone zurück (neu: `18%`), und Prio 3 `A_FIRE` nutzt `S_THREAT` statt `S_COVER`. `awacs_rover` (Radar-Bot) flieht nicht mehr bei jedem Gegner in `12m` und markiert Gegner jetzt aktiv per `F_MARK` (`S_RADAR`, ohne invertiertes `C_NO_ENEMY`). `aegis` `A_FIRE` ebenfalls von `S_COVER` auf `S_THREAT` korrigiert.
- **Konsolidierung Phase 1–3**: `TACTICAL_WARFARE_v1.7-phase3.zip` vollständig wiederhergestellt und auf `origin/main` konsolidiert (`81735d7` + Phase 4).

---

## [1.7.0-p3 — Phase 3: Bewegung, Kollision, Drohnen-Absturz & KI-Fix-Welle B] — 2026-12-25
### Fixed
- **#4 Fahrzeuge drehen erst vor Fahrt**: `siege_tank`, `light_apc`, `awacs_rover`, `heavy_mortar_walker` drehen in `src/gameplay/possession.js` zuerst auf `moveYaw` und fahren erst ab `|Δyaw| <= 18°` vorwärts.
- **#7 Stau-Erkennung nach Separation**: `netProgress` wird jetzt **nach** der Bot-Separation gemessen (`< 0.15m / 0.5s`) und erzwingt Flanken-Umweg + frische BFS-Route.
- **#8 Drohnen-Absturz + Boden-AoE**: Abgeschossene fliegende Drohnen (`spotter_drone`, `interceptor_drone`, `cargo_drone`) stürzen in `src/main.js` mit `gravity = 14` & Rauchspur ab und detonieren am Boden (`2.5m` Kern `55 DMG`, `5.5m` Streifschaden `18 DMG`).
- **#10 Reale Delta-Animation**: `unitBuilders.js` bevorzugt `unitState.actualSpeed` und animiert Beine, Räder & Ketten nur noch bei echter Bewegung (`> 0.08 m/s`) bzw. Drehung.
- **#11 Echter Kollisionsradius & 8-Punkt-Check**: Alle `0.26m`-Clamps in `possession.js` durch `getBotCollisionRadius(bot)` (echter `CHASSIS_STATS`-Radius) + 8-Punkt-Kreis-Check + sanfte Ecken-Entkeilung ersetzt.
- **#12 Mörser-Distanzband**: `mortar` und `heavy_mortar_walker` halten in `possession.js` aktiv `[minRange + 2.0m, maxRange - 3.0m]` (Rückzug/Seitenschritt bei `< minBand`).
- **#13 Home-Aufladen bricht bei Beschuss ab**: Beschuss (`<= 3.0s`) oder Feind in `<= 18m` LOS bricht `isRechargingAtHome` sofort ab und wechselt in den Kampf.
- **Zusatz — Standard-Chips im Chip-Editor**: `src/ui/chipEditor.js` füllt leere `chipStack`s in `ensureBotDefaults()` automatisch aus `getDefaultChipStack(bot.chassisId)`.
- **Zusatz — Panzer & Mörser meiden Häuser/Innenräume**: `aiWorker.js` (`directBFS`) & `botManager.js` (`indoorMask` aus `arena.ceilingMask`) routen `siege_tank`, `light_apc`, `heavy_mortar_walker` & `mortar` bevorzugt außen um überdachte Innenräume herum (mit Fallback falls Ziel selbst drinnen liegt).

### Changed
- `docs/ROADMAP_PROGRESS.md`, `docs/BUILD_STATUS.md`, `docs/specs/03_SPEC_GAMEPLAY_POSSESSION.md`, `docs/specs/04_SPEC_CHIPS_AI_WORKER.md`: Phase 3 auf `DONE`, **Phase 4** auf `NEXT` gesetzt.

---

## [1.7.0-p2 — Phase 2: Bugfix-Welle A + Audio/Arena/Drohnen/Survival-Fixes] — 2026-12-25
### Fixed
- **#1 Hex Testmodus Default**: `modeManager.js` nutzt jetzt `'hex_fortress'` und `ui.js` `'hex'` als Standard-Layout.
- **#2 Sechseck-Radar & zentrierter Viewport**: `src/ui/minimap.js` clippt & rahmt Hex-Arenen sechseckig und zentriert ab `>70m` Arena-Größe automatisch auf den aktiven Bot bzw. die Drohne (`RADAR_VIEW_DIAMETER_M = 70`).
- **#3 Pause-Klick Jump**: `src/main.js` erlaubt im Testmodus-Pausemodus (`isDroneMode()` + Pause) per LMB auf einen anvisierten eigenen `inspectedBot` das sofortige Entpausieren, Verlassen der Drohne und Einspringen (`switchTo(..., { instant: true })`).
- **#6 Boden-Decals waagerecht**: Die beiden fehlerhaften 3-Argument-`spawnDecal(...)`-Aufrufe in `src/world/worldRenderer.js` wurden auf 1 Objekt korrigiert; `clampWallDecal()` und `resolveTileHit()` (`src/gameplay/weapons.js`) richten Boden-Decals plan auf `y=0.018` (`nx=0, ny=1, nz=0`) aus.
- **#9 Rauch-Decay**: `wreckSmokeEmitters.remainingSec` ist jetzt an `Math.max(2.0, sinkAfterSec - 2.0)` gekoppelt; Thermal-Vent-Rauch ist zeitlich/mengenmäßig gedeckelt.
- **#14 Explosions- & Rauch-Skalierung**: `spawnBotExplosion()` skaliert Feuerball, Trümmer & Rauch stufenlos über `sizeFactor = Math.pow(radius / 0.55, 1.35)`.
- **#15 `TILE.WALL`-Decal vs. `CORE_WALL`-Ricochet**: Normale/Außenwände (`TILE.WALL`, `LOW_WALL`, `HIGH_WALL`, `CRATE`, Boden, Decke) erhalten Einschusslöcher ohne Standard-Abpraller; nur `TILE.CORE_WALL` / `reflectsBallistic: true` (`src/world/arenaRegistry.js`) prallt 1× mit `skipDecal: true` ab. `LASER` behält 3× Ricochet.
- **Einzelmelodie / Siegesmelodie**: `stopFlowMusicVoices()` in `src/audio/audioEngine.js` beendet `victory`/`defeat_death`/`level_start` beim Wechsel des Musik-Kontexts (Rückkehr ins Menü).
- **F11 Vollbild-Audio-Recovery**: `audioEngine.js` reagiert auf `resize`, `fullscreenchange` und `visibilitychange`, um den AudioContext fortzusetzen und Musik-Loops neu zu synchronisieren.
- **Arena-Größen-Cap `200×200`**: `300×300`/`400×400` Optionen entfernt (`src/ui/ui.js`) und `modeManager.js` hart auf `50..200` begrenzt.
- **Testarena Re-Entry**: `loadArena()` stellt Sichtbarkeit aller Szenen-Roots sicher (`chunkRoot`, `botsRoot`, `propsRoot`, `poolsRoot`); `startModeSession()` setzt `hangarOrbit=false`, `topDown=false`, `setHangarMode(false)`.
- **Drohnen-Flughöhe**: `interceptor_drone` & `flightAltitude > 0` in `isDroneBot()` (`playerController.js`) sowie in den `isDrone`-Checks (`possession.js`) ergänzt.
- **Endloswelle (`endless_survival`)**: `modeManager.js` startet nach Wave-Clear einen `4.0s`-Timer und feuert `MODE_WAVE_SPAWN`; `main.js` spawnt die nächste, stärkere Welle (mit HP-Skalierung) aus dem Home-Bereich.

### Changed
- `tests/testModeAndArenaPanel.test.js` an den `200×200`-Cap und `hex_fortress`-Default angepasst (`99/99 PASS`).
- `docs/ROADMAP_PROGRESS.md`, `docs/BUILD_STATUS.md`, `docs/specs/02_SPEC_ARENA_WORLD_RENDERER.md`, `docs/specs/05_SPEC_UI_EDITORS_REPLAY.md`: Phase 2 auf `DONE`, Phase 3 auf `NEXT`, sowie alle abgestimmten User-Zusatzpunkte in P3/P4/P5/P7 hinterlegt.

---

## [1.7.0-p1 — Phase 1: Determinismus, Config-Split, Audio-120 & Worker-Parität] — 2026-12-25
Commit: `7e17dc4`
### Added
- `src/core/rng.js`: Deterministischer PRNG (`mulberry32` + `sfc32`, `createRng`, `simRng`, `simRandom`, `resetSimRng`, `fork`, `shuffle`, Module Interface Contract).
- `src/core/fixedStep.js`: Fester 60-Hz-Simulations-Akkumulator (`FIXED_DT = 1/60`, `MAX_SUB_STEPS = 4`).
- 5 fokussierte Config-Sub-Module in `src/config/`: `unitsConfig.js`, `chipsConfig.js`, `worldEnvConfig.js`, `metaProgressionConfig.js`, `uiAudioConfig.js` (zyklenfrei).
- `src/gameplay/chipEvaluatorCore.js`: Schlankes, geteiltes KI-Evaluations-Modul (imports nur `chipsConfig.js`, `unitsConfig.js`, `weaponsRegistry.js`) für 100 % Parität zwischen Sync- und Worker-Pfad.
- `tests/phase1DeterminismAndParity.test.js`: Neue Suite für PRNG-Determinismus, `Math.random`-Freiheit in `src/gameplay/`, `FIXED_DT`-Akkumulator, 5er-Config-Split, Audio-`120`, `testerMode`/Bootcamp-Gate, volle Sync/Worker-Parität (32 Bots inkl. Mortar-Lead, Overclock, `holdFire`, Flank/Retreat, Nacht/Nebel-Flare) und `mapRevision`-Invalidierung.
- `PERF_CONFIG.fixedDtSec = 1/60` & `PERF_CONFIG.maxSubSteps = 4`.
- `getWorkshopPurchaseGate()`, `isTesterModeEnabled()` & `WORKSHOP_BOOTCAMP_REQUIREMENTS` in `src/ui/workshopView.js`.
- `notifyTileChanged()`, `getMapRevision()`, `getStaleBatchesDiscarded()` in `botManager.js` sowie `createWorkerState()` & `processWorkerMessage()` in `aiWorker.js`.

### Changed
- `src/config/balanceConfig.js`: Auf 100 % abwärtskompatiblen 24-LOC-Barrel-Re-Export umgestellt (verifizierte 100 %-Export-Parität).
- `STARTER_UNLOCKED_UNITS`: Auf 5 Starter erweitert (`['scout', 'hunter', 'aegis', 'mule', 'mortar']`), synchron zu `STARTER_BOTS` & `tests/saveMigration.test.js`.
- `AUDIO_REGISTRY` (`src/config/uiAudioConfig.js`): Alle 6 v1.5 Keys (`bot_explode`, `cmd_wait`, `cmd_follow`, `cmd_guard`, `cmd_flank`, `cmd_retreat`) offiziell aufgenommen (**120 eindeutige Keys**); `tests/configIntegrity.test.js` (`114 -> 120` + `rng`-Contract) aktualisiert.
- Alle `Math.random()`-Aufrufe in `src/gameplay/` (`weapons.js`, `possession.js`, `items.js`, `careerManager.js`, `spawnUtils.js`, `wreckSystem.js`) sowie in `src/world/environmentSystem.js` & `src/main.js` auf `simRng` umgestellt (`simRng.reseed(session?.seed ?? 1337)` bei Arena-Load).
- `src/main.js`: `tick()` nutzt `fixedStep.advance()` (mit Kamera-/Pause-Guard für Drohne & >60 Hz) und verdrahtet `handleTileChanged` über `weaponsSystem`, `itemsSystem`, `sapperSystem` und `environmentSystem` auf `botManager.notifyTileChanged`.
- `TEST_STARTING_SCRAP` (`main.js`, `devMode.js`, `settingsModal.js`) und Werkstatt-Käufe (`workshopView.js`) hinter `userSettings.gameplay.testerMode` / `testerUnlockAll` bzw. Bootcamp-Fortschritt gekapselt.
- `docs/specs/SPEC_INDEX.md`, `00`, `01A`, `01B`, `01C`, `04`, `05`, `06`, `docs/ROADMAP_PROGRESS.md`, `docs/BUILD_STATUS.md`: Alle `[PLANNED P1]`-Einträge auf `[IMPLEMENTED v1.7-P1]` / `DONE` gesetzt; **Phase 2** ist `NEXT`.
- Build-ZIP: `TACTICAL_WARFARE_v1.7-phase1.zip` (inkl. aller 12 neuen/aktualisierten Specs) ersetzt `TACTICAL_WARFARE_v1.6-mortar-ballistics.zip`.

### Fixed
- 6 vorbestehende veraltete v1.4-Test-Assertions an den dokumentierten `v1.5`/`v1.6`-IST-Stand angeglichen (ohne Produktivcode zu ändern), sodass `npm test` wieder vollständig grün läuft (**99/99 PASS**):
  - `tests/muzzleOrigins.test.js`: 20 Ticks statt 1 Tick für v1.6 Turret Aim-Lock (`angleDiff < 0.05`).
  - `tests/unitBuilders.test.js`: v1.5 `CONTOUR_COLOR_HEX` (`#18222E`), Gelenkfarbe (`#334357`) & 12:00-Mittagslicht-Rig (`0x9ec9f2` / `0x5c6e84` / `0xfff8eb` / `1.75` / `#8CA6C2`).
  - `tests/visualRadarAudioFixes.test.js`: v1.5 `ARMY_BLUE`-Rüstung (`#5B7696` / `#7492B5`), Frame/Waffen (`#334357` / `#2A3442`) & `INDUSTRIAL`-Arena-Palette.
  - `tests/tacticalBatchFixes.test.js`: v1.5 Option A Team-Westen (`#38BDF8` / `#FB7185`), Army-Blue-Basis (`#5B7696`), Drohnen-WASD-Horizontalflug & `DRONE_MAX_Y = 50.0`.

### Removed
- `PAKET_B_AUDIO_ENTRIES`, `LOCAL_AUDIO_REGISTRY` und `LOCAL_AUDIO_KEYS` aus `src/audio/audioEngine.js`.
- `// TODO: TEST_OVERRIDE`-Sonderwege aus `src/config/unitsConfig.js`, `src/main.js` und `src/ui/workshopView.js`.
- Veraltetes `TACTICAL_WARFARE_v1.6-mortar-ballistics.zip`.

---

## [Phase 0 — Spec- & Architektur-Neubau] — 2026-12-25
### Added
- `docs/specs/SPEC_INDEX.md`: Zentrale Routing-Matrix (max. 1–2 Specs pro Aufgabe), globale Invarianten & Status-Tag-Legende.
- `docs/specs/01A_SPEC_UNITS_WEAPONS_COMBAT.md`, `01B_SPEC_CHIPS_AI_DATA.md`, `01C_SPEC_WORLD_META_UI_AUDIO.md`: Verlustfreier 3er-Split der bisherigen Balance-Spec inkl. aller `v1.5`/`v1.6` Felder (`WEAPONS_REGISTRY`, §12 Combat-Configs, `17` `DEFAULT_CHIP_CONFIGS`, `v1.6` Keybinds, `114+6` Audio-Keys).
- `docs/ROADMAP_PROGRESS.md`: Lebender Phasen-Tracker (`Phase 0 DONE` -> `Phase 1 NEXT` -> `P2–P5, P7 PENDING` -> `P6, P8 DEFERRED`) inkl. Copy-Paste-Startprompts & Gemini-Modus-Empfehlung.
- `docs/CHANGELOG.md`: Dieses Änderungsprotokoll.

### Changed
- `docs/specs/00_SPEC_CORE_ARCHITECTURE.md` sowie `02`–`08`: Auf 100 % IST-Abdeckung von `v1.6-mortar-ballistics` (`d18567e`) aktualisiert; alle beschlossenen `v1.7`-Punkte (20-Punkte-Architekturkritik + Bug-Analyse `#1`–`#16`) sauber als `[PLANNED]`, `[DEFERRED]` oder `[NON-GOAL]` getrennt.
- `docs/BUILD_STATUS.md`: Auf `v1.6 + Phase 0` Stand aktualisiert (46 `src/`-Dateien, 22 Test-Suiten, aktive Feature-Flags & Guardrails).

### Removed
- `docs/specs/01_SPEC_BALANCE_DATA.md` (ersetzt durch `01A`, `01B`, `01C`).
- `docs/specs/DIFF_SPEC_GRAFIK_ROBOTER_RADAR_SQUAD.md` & `docs/specs/DIFF_SPEC_TEAMFARBEN_DROHNE_MASSENSCHLACHT_FIXES.md` (vollständig in `00`–`08` konsolidiert).

### Decisions Fixed in Phase 0
- `TAB`-Visier (Solo): `[PLANNED P5]` `0.20x` Zeitlupe (statt `0.0x` Hard-Freeze).
- Audio-Keys: `6` v1.5 Keys (`bot_explode`, `cmd_*`) werden in Phase 1 offiziell in `AUDIO_REGISTRY` (`120` Keys) aufgenommen.
- Keybinds: `v1.6` Layout bleibt (`KeyJ`=Possession, `KeyF+Digit1..4`=Flanke, `AltLeft`=`FREE_LOOK` in P5).
- Spinnenbeine (`#5`): Beinanzahl aller Chassis unverändert (`mortar` bleibt 2-beinig); artikulierte Gelenk-IK in P4 für `heavy_mortar_walker` (4 Beine) & `leech` (6 Beine).
- Wand-Einschusslöcher (`#15`): `TILE.WALL`/Außenwände zeichnen in P2 wieder Einschusslöcher; nur `TILE.CORE_WALL` reflektiert Standard-Geschosse (`skipDecal:true`).
- Aktive vs. zurückgestellte Phasen: `P1–P5` und `P7` aktiv; `P6` (Destructible Cover/Scaling) und `P8` (WebRTC/Editor/Atmosphäre) zurückgestellt (`DEFERRED`).
- Gestrichen (`[NON-GOAL]`): `E4` (Blutung), `F8` (Decken-HP), `K1` (2-Ebenen), `J2` (12 neue Bot-Attribute).

---

## [1.6.0 — Mortar Ballistics, Weapons Config & Visual Polish] — 2026-12-24 / 2026-12-25
Commits: `5632cfe`, `934b5dc`, `706b7c9`, `d18567e`
### Added
- Turret Aim-Lock (`CHASSIS_TURN_RATES`, `0.05 rad`), animierte gegenläufige Panzerketten (`updateTankTrackCleats`), 2-Bone analytische IK (`solve2BoneIK` für Biped & `mine_dog`), zweistufige schwere Explosionen (`pendingExplosions`) & aufsteigende Rauchfahnen (`wreckSmokeEmitters`).
- Mörser-Ballistik (`fireMortarShot`): Flugzeit-Projektil (ersetzt Sofort-Schaden vollständig), Schwerkraft `9.8`, `windDriftFactor`, Lead-Prediction (`computeLeadTargetPos`), 3D-Parabel-Linie (`mortarArcLine`) & Boden-Aufprallring.
- `v1.6-weapons`-Config-Paket in `weaponsRegistry.js` (`maxRange`, `minRange`, `falloff`, `reloadSec`, `spinUpSec`, `burst`, `rechargeSec`, `projectile`, `dot`, `crit`, `shieldPenetration`, `deploy`, `weatherMod`, `chain`) und `balanceConfig.js` §12 (`OVERHEAT_CONFIG`, `ARMOR_CONFIG`, `HITZONE_CONFIG` [disabled], `AEGIS_SHIELD_CONFIG`, `DOME_SHIELD_CONFIG`, `TIME_ZONE_CONFIG`, `SMOKE_CONFIG`, `ACID_CONFIG`, `AIM_DELAY_BY_WEAPON`, `SUPPRESSION_CONFIG`, `PEEK_CONFIG`, `TERRAIN_MOD_CONFIG`, `WEAPON_RANGE_CONFIG`, `SOLAR_HARVESTER_CONFIG`, `OVERCHARGED_CAPACITOR_CONFIG`, `MORTAR_BALLISTICS_CONFIG`).
### Changed
- Alte Build-ZIPs bereinigt; nur `TACTICAL_WARFARE_v1.6-mortar-ballistics.zip` behalten.

---

## [1.5.0 — DELTA_SPEC Pakete A–D, 3D Environment, Default Chips & Tactical Fixes] — 2026-12-24
Commits: `165c0c5`, `7f22f38`, `21bdd0b`, `2b6dd10`, `def57a8`, `ecbe07f`, `959fe89`, `e2f47f3`, `7a4c93b`, `8efdc68`
### Added
- **Paket A**: 12:00-Uhr-Mittagslicht (`SKY_RIG_PRESETS.DAY`), 4 wählbare `ARENA_THEMES` (`ARMY_BLUE`, `TACTICAL_SLATE`, `DESERT_SAND`, `ARCTIC_ICE`), Armeeblau-Basis-Panzerung, 3D-Mündungsfeuer, Bot-Explosionen, Wall-Decal-Kantenclamp & Decken-Decals.
- **Paket B**: Drohnen-Steuerung `3.0–50.0m`, Drohnen-Kampf auf Flughöhe, `1.0m` Bot-Abstand + `+1.1m` Rohr-Clearance, `140°` `FOLLOW`-Halbkreis, Fadenkreuz-Direktbefehle (`<=25m`), Mausrad-Waffenwechsel, 6 neue Audio-Keys (`bot_explode`, `cmd_*`) in `audioEngine.js`.
- **Paket C**: Linksbündige Munitions-Box + `#FF3D00`-Balken, kontextuelles `E=Pedestal` (`<2.5m`), Waffen-Auswahl-Rad (`B`/Mittelklick), Radar-Winkel-Fix + Drohnen-Marker, duale Testmodus-Umwelt-Regler, `5` `STARTER_BOTS`, `7` `solo_std`-Gegner, temporärer `TEST_STARTING_SCRAP=9999`.
- **Paket D**: 3-Zonen-Hauptmenü + `[SPIEL BEENDEN]` + `Arena-Duell / Team-Skirmish [VORSCHAU]`, interaktive 3D-Live-Galerie (`src/ui/unitGalleryModal.js`, 18 Einheiten), Chip-Editor Upgrades (Bot-Dropdown, klickbare Fehler, `[?]`-Zeilen-Info), Home-Feld `10%/s` Recharge & `80%` Return, Drohnen-Pause-Inspection, `F4` Env-Edit-Modus, 3D-Team-HP-Balken.
- Volle 3D-Umwelt/Wetter/Wind/Air-&-Ground-Events + Flammenwerfer-Kegel (`ecbe07f`).
- **Tactical Fixes & Defaults**: Sniper-Scope-Zoom, Keybinds `J`=Possession & `F+1..4`=Flanke, Cooldown-Balken, `F5` Alle-Waffen-Toggle, `abortBattle()`-Fix + gepinnter Abbrechen-Button, 5-Prio-`DEFAULT_CHIP_CONFIGS` für alle 17 Chassis, exakte Laufmündungs-Ursprünge (`computeBotMuzzleOrigin` + `tests/muzzleOrigins.test.js`).

---

## [1.4-final — Initial Complete P0–P4 Build] — 2026-12-22 / 2026-12-23
Commits: bis `b081585`
### Added
- Vollständige P0–P4 Basis: Vite + Three.js (`^0.188.0`), SOT (`17` Units, `20` Waffen, `62` Chips, `114` Audio-Keys), `CommandFrame`, IndexedDB `1.4-final`, `.twarfare.bak`, `Voxel-DDA`, `16x16` Chunks, `bunker_courtyard` (Hex, 4-Tile-Türen), `mazeGenerator` (`<=400x400`), `spawnUtils`, `aiWorker`, `sapperSystem`, `wreckSystem`, `commandPost`, `chipEditor`, `workshopView`, `settingsModal`, `fieldManualModal`, `editor`, `arenaTestPanel` (`Ctrl+E`), `devMode` (`F2`), 21+ Test-Suiten (`87/87 PASS`).
