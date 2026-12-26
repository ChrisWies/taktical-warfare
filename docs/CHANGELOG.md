# CHANGELOG.md — TACTICAL WARFARE

Alle wesentlichen Änderungen pro Version und Entwicklungsphase.

## [v1.9-plan6 — Zero-Loss Spec-Konsolidierung: `v1.9-ui-hf`, `DEBUG-CAPTURE`, Audio-Feinschliff, 3D-Menü/HUD, `P5b`-Korrekturen & `PYRO`/`GRENADIER` (`P5d`)] — 2026-12-26 *(docs/ only)*
### Added
- **Konzeptgrafiken (`docs/concepts/`):** `grenadier_turnaround.png` & `pyro_turnaround.png` abgelegt und in `07_SPEC_VISUAL_ART_DIRECTION.md` §4/§12 sowie `SPEC_INDEX.md` verlinkt.
- **11 neue Traceability-IDs (`BACKLOG_TRACEABILITY.md`: `176 → 187`, `0` Verluste):** `UI-HF-v19`, `DEBUG-CAPTURE`, `AUDIO-PLAN6`, `GFX1-SCOREBOARD-TEST`, `FEEL1-PLATE-HUD3D`, `FEEL2-BOOTUP-IDLE`, `P3-CALLSIGNS-NAMES`, `P5B-COMBAT-FIXES`, `P5C-MICRO-HITSTOP`, `P5D-PYRO-GRENADIER`, `NON-GOAL-PLAN6`.
- **Neue Hotfix-Phase `v1.9-ui-hf` (`NEXT`, vor allen anderen):** Mörser-Warnring außen → innen (`0.96 → 0.08 × baseR` in `1.2 s`, vorgezogen aus `v1.9-gfx1`), Zielfernrohr-HUD (`Ammo` + `Radar` über Vignette), `#tw-env-right`-Überlappung + HUD-Ecken-Check, reine Wabenform (`.tw-hud-br` ohne Rahmen/Chamfer), `aegis_shield_shatter` (`129 → 130`), `bot_hit`-Drosselung (`60 ms` / max `3` Voices), `F2`-Spickzettel-Fix (`Audio-Mixer` → `DevMode`) sowie Vermerk Knack-Sound-Folgeanalyse nach `v1.9-dbg`.
- **Neue Diagnose-Phase `v1.9-dbg` (`DEBUG-CAPTURE`, `05B` §10):** Flugschreiber `src/tools/debugCapture.js` auf Basis `replayRecorder.js` (`F8` Zyklus + `F9` Marker + `Shift+Mausrad` Radius `10–80 m`, Cyan `#00d8ff`, `10 Hz`/`1 Hz`-Stub/`5 s` Keyframe, **40-Einheiten-Limit mit Squad-Priorität**, Entscheidungs-Trace `evaluateCondition` mit Worker-Parität, `STUCK`- & `AUDIO`-Events, `180 s` Auto-Stopp, `simTime`, `.twdebug.json.gz`, Vite-Commit-Hash, `formatVersion: 1`, `tests/helpers/debugCaptureLoader.js`, `DEBUG_CAPTURE_CONFIG` in `uiAudioConfig.js` via `balanceConfig.js`). Kein Widerspruch zu `NON-GOAL-PLAN5`.
- **`v1.9-audio` (`01C` §6.7):** Garand-Ping (`low_ammo_ping`), Multi-Kill-Pitch (`4 s` Fenster / 4+ Akkord), `weapon_ready`-Verdrahtung, Mörser-Abschuss `180–220 Hz` („Plopp“), `mortar_incoming` präzisiert (`1.2 s / <=15 m`, bereits in `152` enthalten → kein Doppelzählen!), `tank_crush_crunch`, `mine_dog_fuse_beep`, `emp_web_zap`. **Audio-Zielkette:** `129` (IST) → `130` (`v1.9-ui-hf`) → `157` (`v1.9-audio`) → `159` (`P5d`); `boss_foghorn` `[OPT-P7]` separat.
- **`v1.9-gfx1` → `v1.9-gfx1a` + `v1.9-gfx1b` (`02` §11, `07` §11, `08` §10):** Kern/Wetter/`D1–D4`/Outlines/LOD in `gfx1a`; Außenmauer/Kulisse/Anzeigetafel/Staffage/Mauer-Bots in `gfx1b`. Anzeigetafel-Extras (`DOPPEL!`/`TRIPLE!`/`SCHROTTLAWINE!`, `LETZTER MANN STEHT`, MVP-Rufzeichen, Bot-Cam-Gag, Wellen-Countdown) **auch im Testmodus** (fest `WELLE 1`; Modi ohne Wellen ohne Wellenanzeige).
- **`v1.9-feel1` / `v1.9-feel2` / `v1.9-p3`:** Sprint-FOV `+4–6°` & Lande-/Stopp-Dip `5–8 cm`, Uplink-Übernahme-Sprüche, **3D-Menü-Plate** (reines CSS, `transform`/`opacity`, kein `backdrop-filter`, `prefers-reduced-motion`) & **3D-Waben-HUD** (`0` DC, Helm-Trägheit abschaltbar, statisches Riss-Overlay) (`feel1`); `1.5 s` Arena-Boot-up-Opening (aus im Testmodus/Schießstand) & Bastion-Pause Idle-Wippen (`feel2`); editierbare Bot-Rufzeichen + Squad-/Config-Benennung (`v1.9-p3`).
- **`P5b` Gameplay-Korrekturen (`01A` §7.7, `04` §5/§7):** `support_emp` (`leech` `14–18 m`), `mine_dog` (`10–12 m`), `mole_sapper` (`8–10 m`, `aegis` bleibt `6.5–10 m`), FF-Seitschritt (`>0.6 s → 2–3 m`), Pflicht-Distanz-Laufzeittest (`17` in `P5b`, `19` in `P5d`), **EMP-„Störnetz“** (einheitlich **`×2.5 + 4 s` deaktiviert** für Aegis & Dome, alle 7 Ziel-Effekte), **Panzer überrollt kleine Bots** (`PLATTGEMACHT!`, Spieler `60 %` HP + `2 m` Knockback, `S_DANGER_ZONE <4 m`), **Minenhund-Todesexplosion** (`0/1/2/3 → 15/45/60/75 DMG`, `0.8 s` Fuse + 3 Bauch-LEDs).
- **`P5c` → `P5c` + `P5d` (`01A` §2/§3/§7.5–§7.7, `01B` §3.1, `05A` §10, `06` §4, `07` §4/§12):** **`P5c`** ergänzt **Solo-Micro-Hitstop (`35–45 ms` + Toggle)**. **`P5d`** entfernt `FLAMETHROWER` von `juggernaut` (`heavy_assault_flamer` `[SUPERSEDED by v1.9-plan6]`) und führt **`PYRO`** (`170 HP`, Nachbrenner, Hitzeschild, Rücken-Tanks `×1.5` ersetzt `back 1.25×`, tiefes Watscheln-IK, Brandlache `1.5+2.0·f` m / `12 DPS` + `2 s` `6 DPS`) & **`GRENADIER`** (`140 HP`, `GRENADE_LAUNCHER` 6-Kammer-Trommel, Gurt-Munitionsanzeige, Aufscheuchen `3 s`, aufrechtes IK) als **vollwertige Einheiten in allen Modi/UIs/Galerie `2×10=20`/Editoren/Codex/Wellen** (`HORDE_BASTION` W4/W5, `ENDLESS_SURVIVAL` W4/W6/W9 Brandtrupp) ein (`#27` Bot-Zuordnung übernommen; `v1.9-p3` behält Granaten-Items).

### Changed
- **Roadmap-Portionierung & Review-Gates:** Phasenfolge `v1.9-ui-hf → v1.9-dbg → v1.9-audio → v1.9-gfx1a → v1.9-gfx1b → v1.9-feel1 → v1.9-feel2 → v1.9-p3 → P5b → P5c → P5d → v1.9-gfx2 → Phase 7` (+ **eigene User-Review-Runde vor `Phase 6` & `Phase 8`**). Startprompt in `ROADMAP_PROGRESS.md` auf **`v1.9-ui-hf`** umgestellt. Commit-Hashes `4a4e60e`/`2e7c159`/`d4562e4` nachgetragen.
- **Explizite Nicht-Übernahmen (`NON-GOAL-PLAN6`):** Automatische Zusammenfassung am Dateianfang von `.twdebug.json`, separates `docs/DEBUG_CAPTURE_FORMAT.md`, Bot-Rufzeichen in Debug-Capture-Dateien.
- **ZIP-Hygiene:** `TACTICAL_WARFARE_SPECS_v1.9-ui.zip` inkl. `docs/concepts/` neu gepackt (`unzip -tq` OK).

---

## [v1.9-ui — Sci-Fi Glass/Bezel UI-Tokens, Hauptmenü-Redesign, Waben-HUD, Kill-Feed & Gag-UI] — 2026-12-26 *(lokal)*
### Added
- **Neue Fokus-Module `src/ui/hudVisuals.js` & `src/ui/aiProfileCard.js`:** Reine SVG/HTML-Builder für 6 Kontrast-Fadenkreuz-Presets (`42×42`, `3px` + `#05080d`-Außenkontur), `<=0.10s` Doppel-X-Hitmarker, 3-Hex-Munitions-Cluster, `68×68` Waben-Formations-HUD (strikt `<polygon>`, `0` `<circle>`), Kill-Feed-Zeilen (`HEADSHOT`/`OVERKILL`) sowie **KI-Steckbrief** beim `.squad.json`/`.bot.json`-Import (Ersteller, W/L, Terrain/Wetter, auto-berechnete Aggression).
- **Hauptmenü-Hintergrund wählbar (`#tw-tool-bg-mode` / Settings Tab 1):** Live-Arena-Überflug (Default `flyover`) ↔ 3D-Hangar (`hangar`, Orbit via `worldRenderer.setHangarMode`).
- **Taktik-Kill-Feed (`#tw-kill-feed`):** Oben rechts, max `4` Zeilen, `4.5s` Fade/TTL, `CORE_EVENTS.COMBAT_KILL` + einheitliches `hudThrottle.flush()` außerhalb `if (showAlive)`.
- **Sniper-Scope digitale Entfernungsanzeige (`#tw-sniper-scope-dist`):** `ZIEL: X.X m` (Feind) / `DIST: X.X m` (DDA-Treffer) via `computeCrosshairTarget().rangefinderM`.
- **Bonus-MVP-Awards (`mvpPodium.js`):** `BONUS_MVP_AWARDS` & `selectBonusMvpAwards()` (`1–2` Badges unter den 3 Haupt-MVP-Karten; `[]` bei `stadiumGagsEnabled === false`).
- **Settings-Gag-Steuerung (`settingsModal.js`, `uiAudioConfig.js`):** `gameplay.stadiumGagsEnabled: true` (entkoppelt vom Grafik-Preset), `audio.gagReverseBeep: true`, `audio.gagElevatorMusic: true`, `audio.gagHomeQuietZone: true`, `graphics.menuBackground: 'flyover'`, `graphics.crosshairNeutralColor: '#39FF14'`.
- **`tests/v19UiRedesign.test.js`** als 33. Test-Suite (`175/175 PASS, 0 fail`).

### Changed
- **`src/ui/theme.css` & `index.html`:** Sci-Fi Glass/Bezel `:root`-Design-Tokens (`--glass-bg`, `--glass-blur: blur(8px)`, `--bezel-steel`, `--cta-sky: #38bdf8`, `--chamfer-*`) + Abschnitt `10. v1.9-ui` (offline `.woff2`-Fonts, `--surface-opaque-black` & Startscreen-Viewport-Regeln erhalten).
- **`src/ui/ui.js`:** Top-Pill-Statusbar (`SCRAP` gold, `POWER-SCORE` blau, `BRACKET`, `RATING`, `v1.9`), 5 Linien-Icons, schlanke Fußleiste mit `#tw-tool-bg-mode`, angereicherter `.squad.json`-Export (`creator`/`record`/`preferredTerrain`/`preferredWeather`), KI-Steckbrief in Import/Export & Liga, Bonus-MVP-Strip im Post-Match-Modal (`preP5Paket1b/1c`-Guardrails erhalten).
- **`src/gameplay/weapons.js`, `src/gameplay/playerController.js`, `src/ui/combatHud.js` & `src/main.js`:** Erweiterter `COMBAT_KILL`-Payload + Zerstörungs-/Explosions-/Mole-Stats; `hitMarkerTimer <= 0.10s` mit `'kill'`-Priorität; veralteter Kommentar `0.52s` in `combatHud.js` korrigiert; `eventBus` & `userSettings` durchgereicht; `applyMenuBackgroundMode` außerhalb `abortBattle()`.
- **ZIP-Hygiene:** `TACTICAL_WARFARE_p5a.zip` & `TACTICAL_WARFARE_SPECS_p5a.zip` ersetzt durch `TACTICAL_WARFARE_v1.9-ui.zip` & `TACTICAL_WARFARE_SPECS_v1.9-ui.zip`.

---

## [v1.9-plan5 — Zero-Loss Spec-Erweiterung: Stadion-Gags, Audio-Humor, Notebook-LOD, Replay-Debugger & P7-Optionen] — 2026-12-26 *(docs/ only)*
### Added
- **Neue Traceability-IDs (`BACKLOG_TRACEABILITY.md`, `ROADMAP_PROGRESS.md`, `SPEC_INDEX.md`):** `STADIUM-GAGS-UI`, `STADIUM-GAGS-AUDIO`, `STADIUM-GAGS-WORLD`, `STADIUM-GAGS-BOTS`, `REPLAY-DEBUG-PRO`, `P7-SCRAP-BOSS-SHOW` sowie `NON-GOAL-PLAN5`.
- **`v1.9-ui` (`01C` §4.2, `05A` §10, `06` §7/§9, `08` §10):** Sniper-Scope digitale Entfernungsanzeige (`m`), `1–2` witzige Bonus-MVP-Awards (*Schrottplatz-König*, *Architekt des Chaos*, *Pazifist wider Willen*, *Maulwurf-Schreck*), KI-Steckbrief beim `.squad.json`/`.bot.json`-Import (Ersteller, W/L, Terrain/Wetter, auto-berechneter Aggressions-Wert), Settings-Gag-Steuerung (`gameplay.stadiumGagsEnabled: true` entkoppelt vom Grafik-Preset + `audio.gagReverseBeep`/`gagElevatorMusic`/`gagHomeQuietZone`, alle Default `AN`).
- **`v1.9-audio` (`01C` §6.6, `05A` §10, `08` §10):** Radio-Bandpass-Filter (`~1.8 kHz`) + Start-/End-Funk-Knacken (`voiceSynth`), Portal-Stil Stadion-Durchsagen (trockener Text-Ticker + `stadium_pa_chime`, `18–25 s` Cooldown, nur Highlights), Homezone-Ruhepol (`lowpass` + Werkbank-Surren + `home_heal_ding`), `STAGE_INTERMISSION_LOUNGE` + `intermission_vinyl_scratch`, `vehicle_reverse_beep` (`<=1 Hz`), `scope_zoom_tick`, `bot_panic_siren` (`P5c`) → Audio-Ziel **`129 -> 152`** (`+6` ggü. `146`; IST bleibt `129`; `shutter_snap` wiederverwendet, `boss_foghorn` = `[OPT-P7]`).
- **`v1.9-gfx1` (`02` §11, `07` §11):** Vibrierende Comic-Megafone (`2–4`, Stretch-&-Squash + Schallwellen-Ringe), Mauer-Zuschauer-Upgrade („9.5“/„10.0“-Schild, Ölkanne, Jubel, La-Ola, Nacht-Visiere), Werkbank-„10W-40“-Becher & Sommer-Ventilator, `REC`-Drohne Foto-Blitz (`<=0.08 s` + `shutter_snap`), dezente Wand-Graffitis als Textur-Variante (`0` Extra-DC) & **Notebook-FPS-Booster `Bot-Animations-LOD`** (`>45 m` auf `performance`/`low`/`standard`, `>75 m` auf `high`, aus auf `ultra`).
- **`v1.9-feel1` / `v1.9-p3` / `P5b` / `P5c` / `Phase 7`:** Weiße Kreide-Kill-Striche am Ego-Viewmodel & Cockpit-Wackelkopf-Roboter nur auf Fahrzeug-/Panzer-Armaturenbrett (`feel1`); **`REPLAY-DEBUG-PRO`** (Sichtkegel-/Reichweiten-/Ziellinien-Toggle im Röntgen-Inspektor + violetter Override-Pin, `v1.9-p3`); Override-Spruch (*„Okay, okay, du bist der Boss…“*), Friendly-Fire-Empörung (`!`) & Schild-Brustklopfen (`P5b`); seltener **Salut vor Explosion** (`~12–15 %`, `0.35 s` visuell, Hitbox frei) & **panische Flucht** leichter Bots (`A_RETREAT`/ammo-leer vor Riesen `<12 m`, `bot_panic_siren`, `P5c`); Scrap-Magnetismus (`<2.5 m`) + „Upgrade bereit!“-HUD-Blink, Wackel-Antenne/Plüschwürfel am Boss & **`[OPT-P7]`** Tor-/Endboss-Inszenierung (`H3`/`H5`, `Phase 7`).

### Changed
- **Gag-Entkopplung vom Grafik-Preset (`02` §11, `07` §11):** Frühere Einschränkung `PERFORMANCE`/`LOW` aus für Außenmauer-Deko-Bots ausdrücklich als `[SUPERSEDED by v1.9-plan5 Gag-Entkopplung]` markiert → gesteuert über `gameplay.stadiumGagsEnabled` (unabhängig vom Grafik-Preset).
- **Explicit `[NON-GOAL]` (`NON-GOAL-PLAN5`):** Schere-Stein-Papier bei Wegblockade, Replay „Was-wäre-wenn“-Takeover und WebGPU-/Rust-WASM-/Godot-Engine-Umbau vor Release.
- **Doku-Sync (`BUILD_STATUS.md`, `ROADMAP_PROGRESS.md`, `SPEC_INDEX.md`):** Code-Basis auf `c79ea75` (`P5a` `1328dc2` + Hotfix `c79ea75`, `165/165 PASS`) nachgezogen; Startprompt für `v1.9-ui` auf `11` Punkte erweitert.

---

## [P5a — Kern-Pacing, `botChipExecutors.js`, `DOME_SHIELD`, `MED_PAD` & Kampffeld-Fluss] — 2026-12-26 *(lokal)*
### Added
- **Neues Fokus-Modul `src/gameplay/botChipExecutors.js` (`P5A-CHIP-EXEC`, `23` Chips in `EXECUTOR_CHIP_IDS`):** Deterministische (`simRng`, `0` `Math.random`) Laufzeit-Executoren für `A_COVER`, `A_PEEK`, `A_INTERACT`, `A_FLANK`, `A_MINE`, `A_GRENADE`, `A_TAUNT`, `A_SMOKE_COVER`, `A_PLACE_MINE`, `A_TOW_OR_ESCORT`, `A_DOME_SHIELD`, `A_BURROW`, `A_PLANT_C4`, `A_BURROW_MINE`, `A_SAPPER_DETONATE`, `A_GROUND_SLAM`, `A_RECOVER_CORE`, `A_TOW_ALLY`, `F_REPORT`, `F_REQUEST`, `F_SYNC`, `F_DISTRESS_BEACON`, `F_REQUEST_SUPPLY` (`sapperSystem`/`wreckSystem`/`domes` aus `main.js` übergeben).
- **Neues Fokus-Modul `src/ui/uiDirtyThrottle.js` (`Kritik #7` `UI_DIRTY_FLAG_THROTTLE`):** `18 Hz` `dirty`-Flag-Coalescing in `ui.js` & `combatHud.js`.
- **Neue SOT-Exports in `src/config/unitsConfig.js` (re-exportiert über `balanceConfig.js`):** `UPLINK_COOLDOWN_SEC = 7.0`, `TAB_VISOR_CONFIG` (`soloTimeScale: 0.20`), `COVER_PROTECTION_CONFIG` (`lowWallDamageMult: 0.72`), `MED_PAD_CONFIG`, `AI_PICKUP_CONFIG`, `UI_THROTTLE_CONFIG` (`targetHz: 18`), `ANTI_AUTOBATTLER_CONFIG` (`player: 1.0`, `allyAi: 0.85`, `enemyAi: 0.55`, `aiDoorwayYieldSec: 1.2`).
- **Pad-Split `TILE.MED_PAD = 24`:** `getMedPadTexture()` (grünes `+`-Kreuz in smaragdgrünem Rahmen, alle `16` `ATLAS_SLOTS` bewahrt), `buckets.medPad` in `worldRenderer.js`, `2` symmetrische Pads in `bunker_courtyard` & `1–2` symmetrische BFS-erreichbare Pads per Sub-RNG `medRng` in `mazeGenerator.js` (`+20%` HP alle `4.0s` nach `>3.0s` unbeschossen).
- **`tests/phase5aCorePacingAndFlow.test.js`** als 32. Test-Suite (`165/165 PASS, 0 fail` inkl. DOM-gemocktem `combatHud.js`-Regressionstest).

### Changed
- **Uniformer TTK-Uplift (`+50%` Basis-HP):** Alle `17` Kampf-Chassis in `CHASSIS_STATS` erhöht (`CARGO_DRONE_CONFIG.hp = 60` unverändert); `tests/voxelDdaWeapons.test.js` liest HP dynamisch (Guardrails `:100` & `:121` unverändert!).
- **`DOME_SHIELD`-Ausbau & Schutz-KI:** `8.0s` (`6.0s` bei `RAIN_HEAVY`/`ION_STORM`), Einweg-Feuer von innen nach außen, `+50%` Energie-/HP-Drain bei Regen, `<=0.85 Hz` Puls, Farbstufen-/Ring-Status (`updateDomeShieldVisual`), KI-Schutz-Rückzug (`<50% HP`, `<=15m`, max `4` Bots/Glocke).
- **`TAB`-Taktik-Visier Solo-Zeitlupe:** `commandPost.getSimulationTimeScale(netMode)` (`0.20x` Solo, `1.0x` Online, `0.0x` Ceasefire).
- **`TILE.RESUPPLY`:** Slot `11` auf Gold-Amber-Patrone (`#ffb300` in Minimap/Editor; reines Munitions-Pad).
- **`RANGE_KEEPING_BASE`, `applyToBots`, `K4`, `G9`:** `WEAPON_RANGE_CONFIG.applyToBots = true`, `±1.5m` Deadband & `ringMin/ringMax`, `rangeOverride: true` (`S_OPTIMAL_RANGE` unberührt), `K4` `C_NO_ENEMY`, `G9` Doorway-Yield.
- **Kampffeld-Fluss (`P5A-BATTLEFIELD-FLOW`):** `SMOKE_CONFIG.losBlockDurationSec = 7.0`, `2–3` (`3–4` groß) intakte `TILE.WINDOW`/Gebäude via Sub-RNG `winRng`, `allowBreakableSightline: true` für KI, `window_break`/`crate_break` mit `(x, z)`, `buildMine()` Default `showContours = true`, opportunistisches KI-Item-/`MED_PAD`-Aufsammeln (`<=14m` LOS).
- **ZIP-Hygiene:** 15 ältere Root-ZIPs entfernt; nur `TACTICAL_WARFARE_p5a.zip` & `TACTICAL_WARFARE_SPECS_p5a.zip` im Repo-Root.

### Fixed
- **Hotfix (`src/ui/combatHud.js`):** Fehlenden `dt`-Parameter in `renderHud(ctx, dt = 0.12)` ergänzt (`update()` übergibt akkumuliertes `stepDt`, `renderNow()` `0.12`, `flushDt`-Guard). Zuvor warf `hudThrottle.flush(dt, ...)` nach `0.12s` `ReferenceError: dt is not defined`, wodurch der `rAF`-Loop (`tick()` in `src/main.js`) starb und Kampf-/Testmodus schwarz/eingefroren blieben. Verifiziert via Playwright & Browser-Check (`0` Fehler in Startbildschirm, Testmodus & Solo-Run) + DOM-gemocktem Regressionstest (`165/165 PASS`).
- `playerController.js` synchronisiert `bot.isCrouching = isCrouching` für konsistenten `LOW_WALL`/`SILL`-Deckungsschutz.
- `botManager.js` setzt `bot._retreatDomeId = null` zurück, sobald ein Bot keinen aktiven `DOME_SHIELD`-Rückzug mehr hat.
- Legacy-Tests `possessionController.test.js` & `preP5Paket2a.test.js` rücken sauber über `UPLINK_COOLDOWN_SEC` vor; `voxelDdaWeapons.test.js` prüft dynamisch gegen `CHASSIS_STATS`.

---

## [v1.9-plan4 — Spec-Freeze vor `P5a`: Comic-Outlines, glatte Hex-Mauer, Mauer-Bots, wabenförmige Anzeigetafel, Home-Überdachung/Werkbank, zerstörbare Staffage, `MED_PAD`/`RESUPPLY` & `146` Audio-Keys] — 2026-12-26 *(docs/ only)*
### Added
- **Neue Traceability-IDs (`BACKLOG_TRACEABILITY.md`, `ROADMAP_PROGRESS.md`, `SPEC_INDEX.md`)**: `P5A-BATTLEFIELD-FLOW`, `GFX1-COMIC-UNIFY`, `GFX1-PERIMETER-LIFE`, `AUDIO-COMMS-JUICE`.
- **`P5a` Kampffeld-Fluss (`02` §6.1/§8, `03` §2, `04` §5/§7)**: `A_SMOKE_COVER` blockt KI-`LOS` (`6–8s`); **`2–3` intakte `TILE.WINDOW`/Gebäude** (`3–4` groß); KI schießt via `allowBreakableSightline` durch `WINDOW` (*`TILE.CRATE` bleibt Spieler-Ziel / Kreuzfeuer*); `window_break`/`crate_break` mit `(x, z)`; `buildMine()` Default `allowContours`; **`TILE.MED_PAD`** (`+20%` HP alle `4.0s`, `>3.0s` ohne Treffer, grünes `+`-Kreuz) getrennt von **`TILE.RESUPPLY`** (`+50%` Ammo, Gold-Amber-Patrone); opportunistisches KI-Item-/`MED_PAD`-Aufsammeln (`<=14m` LOS, `<75% HP`/`<65% Ammo` oder `!isFiring`).
- **`v1.9-ui` & `v1.9-audio` (`01C` §6.6, `05A` §10, `08` §10)**: Kompakter Taktik-Kill-Feed (`#tw-kill-feed`, max `4` Zeilen, `4.5s` Fade); Audio-Ziel **`129 -> 146` Keys** (`+17` inkl. `squad_callout_*`, **`announcer_headshot`**, `mortar_incoming`, `bullet_near_miss`, `prop_metal_clang`, `prop_glass_lamp`, `prop_steam_hiss`, `prop_ceramic_shatter`, `prop_barrel_boom`) + `crate_break`-2-Schicht-Holz-Synth + Last-Stand-Musik-Layer (`<=2` Bots/Team).
- **`v1.9-gfx1` (`02` §8/§11, `07` §11, `08` §10)**: Einheitliche `BackSide`-Comic-Outlines (`crate`/`breachWall`/`column`/`pedestal`/`gate`/`switchBox`, ohne `wall`-Gitter!), `drops`/`wrecks`-Outlines, Fresnel-Ink-Rim im `smoke`-Shader (`0` Extra-DC), `#05080d`-Rand für Warnringe/Parabel; **glatte 6-Seiten-Hex-Außenmauer** (`getHexVerticesWorld()`, Grid unverändert!) + `6` Eck-Bastionen (`4` Rechteck) + Stützpfeiler/Betonsockel/Wehrgang/Sektor-Codes + **`perimeterTopType`** (Stacheldraht/Laserzaun/Panzer-Zinnen); **Home-Zone-Überdachung + Werkbank-Kulisse** (Schweißfunken `<=1 Hz`); **wabenförmige Live-Arena-Anzeigetafel** (`1` DC, nicht rechteckig!); **zerstörbare Staffage-Props** (Lampen, Dampfrohre, Schaltkästen, Blech-/Gefahrengut-Fässer, Kübel/Sandsäcke, 0 Pathfinding-Risiko); **`2–4` Außenmauer-Deko-Bots** (Zuschauer, Wehrgang-Patrouille mit Duck-Gag, `REC`-Drohne); längere Mörser-Rauchspur (`1.0–1.3s`), `DECAL_SCORCH`-Krater & Support-Strahlen (`engi` grün / `mule` amber).
- **`v1.9-feel1` / `v1.9-feel2` / `P5b` / `P5c` / `v1.9-gfx2`**: Viewmodel-Outlines (`feel1`), **Comic-3D-Projektile (`2` DC, `scale 1.15–1.18`)**, Mündungs-Nachqualm (`1.0–1.5s`, `juggernaut` orange Lauf-Glühen) & Sieges-Geste (`feel2`); Spotter-Mörser-Synergie (`-35%` Streuung), Squad-Funk-Einzeiler & 3D-Befehls-Quittung (`P5b`); Comic-Treffer-Callouts (`HEADSHOT!`/`ARMOR!`/`SHIELD BREAK!`/`OVERKILL!`) + `announcer_headshot`, Nachlade-/Deploy-Signale schwerer Gegner, 2-farbiger Comic-Zacken-Mündungsblitz & Naheinschlag-Druckwelle `<6m` (`P5c`); schwenkende **Suchscheinwerfer** (`EVENING`/`NIGHT`, `<=0.3 Hz`, `HIGH`/`ULTRA`) & Last-Stand-Amber (`<=0.5 Hz`, `v1.9-gfx2`).

### Changed
- **Spec-Freeze vor `P5a`:** `ROADMAP_PROGRESS.md`, `BUILD_STATUS.md` und `SPEC_INDEX.md` markieren `v1.9-plan4` als finalen Spec-Stand vor der Umsetzung von `P5a` (`11` Punkte).

---

## [v1.9-plan3 — Spec-Konsolidierung: P5a/P5b/P5c-Split, Chip-Executoren, Comic-Explosionen/Zerfall, Ego-Tod-Hex-Iris, Radial/MMB-Entwirrung & Doku-Archiv] — 2026-12-26 *(docs/ only)*
### Added
- **Phase-5-Split & neue Traceability-IDs (`BACKLOG_TRACEABILITY.md`, `ROADMAP_PROGRESS.md`, `SPEC_INDEX.md`)**: `P5A-CHIP-EXEC`, `P5B-RADIAL-MMB`, `P5C-COMIC-VFX`, `FEEL2-EGO-DEATH`, `HYGIENE-MODULAR`.
- **Fehlende Chip-Laufzeit-Executoren (`00` §4/§5, `04` §2)**: Fokus-Modul **`src/gameplay/botChipExecutors.js`** in vorgezogenem **`P5a`** (`main.js` übergibt `sapperSystem` & `wreckSystem` neben `itemsSystem` an `botManager.update()`).
- **Comic-Mehrphasen-Explosionen & Zerfall (`01A` §7.5, `02` §11, `07` §12, `P5c`)**: Fokus-Modul **`src/world/explosionEffects.js`** (gezackter 3D-Comic-Stern + schwarze `BackSide`-Outline im `InstancedMesh`, `1–2` DC, `<=0.10s`-Peak, 2-Ebenen-Rauchpilz in `solidPool.smoke`, 5 Bot-Profile), Headshot-Kopf-Explosion (`headPivot.visible = false` + Respawn-Reset), Overkill-Zerfall (`MAX_DISMEMBER_BOTS = 6`, `0.7–1.2s`, Fallback `solidPool.debris`), 2-Stufen-Panzertod (Normal = Stichflamme `0.45s`; Anti-Tank = Blitz + `0.15s` fliegender `siege_tank`-Turm `2–3m`).
- **Ego-Tod-Hex-Iris (`03` §3, `05A` §10, `08` §10, `v1.9-feel2`)**: Synchroner Kamera-Sturz nach Gewichtsklasse (`lastHitDir` ab `P5c`) + statisches SVG **`#tw-death-visor`** (Glasriss/Ölspritzer, `<=0.08s`-Impuls, kein Stroboskop) + Hex-Waben-Iris (`--hex-open: 1 -> 0`) + roter `SIGNAL LOST`-Punkt → Bezier-Uplink (`0.45–0.65s`). **Guardrail:** `possession.onBotDeath().duration === 0.8` (`tests/possessionController.test.js:97–98`) bleibt unverändert.
- **Zero-Loss-Archive (`HYGIENE-MODULAR`)**: `docs/ROADMAP_ARCHIVE.md` (`Phase 0` bis `v1.9-p2b`) und `docs/CHANGELOG_ARCHIVE.md` (`v1.8-stage3` bis `v1.4-final`) + ZIP-Hygiene-Regel im `ROADMAP_PROGRESS.md` (nur aktuellstes ZIP-Paar im Repo-Root ab `P5a`).
- **Geplante Fokus-Module & zentrale `CHASSIS_STATS`-Flags (`00` §5, `01A` §7.5)**: `botChipExecutors.js` (`P5a`), `weatherParticles.js` (`v1.9-gfx1`), `unitAnimations.js` (`v1.9-feel2`/`P5c`), `explosionEffects.js` (`P5c`), `tacticalRadial.js` (`P5b`); zentrale `CHASSIS_STATS`-Metadaten ab `v1.9-feel1`.

### Changed
- **Aktive Phasen-Reihenfolge (`ROADMAP_PROGRESS.md`, `BUILD_STATUS.md`, `00` §14)**: `P5a` (**`NEXT`**, vorgezogen direkt nach `v1.9-p2b` / `5350570`) → `v1.9-ui` → `v1.9-audio` → `v1.9-gfx1` → `v1.9-feel1` → `v1.9-feel2` → `v1.9-p3` → `P5b` → `P5c` → `v1.9-gfx2` → `Phase 7` → `[DEFERRED]` `Phase 6` & `Phase 8`.
- **`HITZONE_CONFIG` & KI-Zielhöhe (`01A` §7.1, `03` §2, `04` §7, `P5c`)**: Relative Trefferhöhe `relY = (hitPoint.y - baseY) / hitHeight` (`CHASSIS_STATS.hitHeight` statt `1.75m`) + 2D-Dot-Product (`back 1.25x`), kein Multi-Collider-Mesh; `arms 0.6x` = `[SUPERSEDED by P5c]` (mit `torso` zusammengelegt); Fahrzeuge/Drohnen ohne Humanoid-Headshot-Stun; Sniper-Headshot-KI (`ghost` `relY≈0.86` stationär/markiert, `0.65` + Jitter bei `speed > 2.5 m/s`).
- **`HIT_IMPACT_CONFIG` (`01A` §7.4, `P5c`)**: Wiederverwendet `CROWD_SEPARATION_CONFIG.massByChassis` aus `v1.9-p2b`.
- **Startprompt in `ROADMAP_PROGRESS.md`**: Auf `P5a` (`main @ 5350570` + `v1.9-plan3`) umgestellt.

### Fixed
- **Konfliktlösung `MMB`/`Y`/`Q`/`B` (`01C` §5, `03` §1.3/§4, `05A` §2, `08` §10, `P5b`)**: `MouseMiddle` war zuvor dreifach belegt und `KeyQ` kollidierte mit `CMD_WAIT` — gelöst: `MMB`/`KeyY` kurz (`<=0.25s`) = Smart-Ping + automatische Commander-Fokus-Markierung, `MMB`/`KeyY` halten (`>0.25s`) = **Taktik-Kontext-Radial-Menü** (`src/ui/tacticalRadial.js`), `KeyB` = Waffenrad, `KeyQ` = `CMD_WAIT` (`H+1..4`/`F+1..4` bleiben Profi-Shortcuts).
- **Widerspruchsfreier Ego-Tod vs. Unit-Test**: `tests/possessionController.test.js:97–98` (`duration === 0.8`) ausdrücklich gegen visuelle Verlängerung abgesichert (`deathVisorTimer`).

---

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

---

> **Ältere Einträge (`v1.8-stage3` bis `v1.4-final`):** siehe [`docs/CHANGELOG_ARCHIVE.md`](CHANGELOG_ARCHIVE.md) (100 % Zero-Loss ausgelagert).
