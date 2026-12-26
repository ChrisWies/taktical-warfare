# BACKLOG_TRACEABILITY.md — 1:1 RÜCKVERFOLGUNGSMATRIX (ZERO-LOSS)
# Status: AUTORITATIV | Quelle: Alle 13 Upload-Dokumente vor Phase 0 + User-Bugliste #1–#16 + Code-IST b4391ac
# Regel: KEINE Zeile löschen! Erledigte, geplante, zurückgestellte, ersetzte & gestrichene Punkte bleiben dauerhaft nachvollziehbar.

---

## BLOCK 1: `DELTA_SPEC_v1.5.md` (Pakete A–D)

| ID | Quelle | Beschreibung | Status | Phase | Ziel-Spec(s) | Hinweise / Entscheidung |
|---|---|---|---|---|---|---|
| `DELTA-A.1` | `DELTA_SPEC_v1.5` | 12:00-Uhr-Mittagslicht (`SKY_RIG_PRESETS.DAY`: `sky:0x9ec9f2`, `sunInt:1.75`, `hemiInt:1.15`, `fogDens:0.005`) | `[IMPLEMENTED v1.6]` | v1.5 | `02` §1, `07` §2.2 | Live in `environmentSystem.js` |
| `DELTA-A.2` | `DELTA_SPEC_v1.5` | Wählbare `ARENA_THEMES` (`ARMY_BLUE` Standard, `TACTICAL_SLATE`, `DESERT_SAND`, `ARCTIC_ICE`) in Settings Tab 1 | `[IMPLEMENTED v1.6]` | v1.5 | `02` §3, `05A` §5, `07` §2.3 | `07 v1.5` hatte `INDUSTRIAL` `#8C96A6` -> archiviert als `OPTION_A_V1_5_REFERENCE` |
| `DELTA-A.3` | `DELTA_SPEC_v1.5` | Roboter-Armeeblau & Teamfarben Option A + Colorblind + 3D-Team-Marker | `[IMPLEMENTED v1.6]` | v1.5 | `07` §2.1, `08` §1 | Option-A-Westen/Highlight-Hexes live in `unitBuilders.js` |
| `DELTA-A.4` | `DELTA_SPEC_v1.5` | 60-FPS-Mündungsfeuer (`0.05s` -> P4 `MUZZLE_FLASH_CONFIG`), Bot-Explosionen, Mörser-Bogen, Wall-Decal-Clamp, Decken-Decals | `[IMPLEMENTED v1.6]` | v1.5 / P2 / P4 | `02` §2, `07` §5 | P2 `#6` Boden-Decals plan + `#14` Explosions-Skalierung; P4 `A6` `<=0.08s` |
| `DELTA-B.1` | `DELTA_SPEC_v1.5` | Drohnen-Steuerung (`3.0–50.0m`, `ArrowUp/Down` + Mausrad) & Drohnen-Kampf auf Flughöhe | `[IMPLEMENTED v1.6]` | v1.5 / P2 | `03` §1.2, `01A` §1 | P2 fixte `interceptor_drone` & `flightAltitude > 0` in `isDroneBot()` |
| `DELTA-B.2` | `DELTA_SPEC_v1.5` | Mörser-Ballistik, Spieler-Zielbogen + **1x Wand-Abpraller an `TILE.WALL` (`bounces=1`, kein Decal)** | `[SUPERSEDED]` *(Abpraller-Teil)* / `[IMPLEMENTED v1.6]` *(Mörser)* | v1.5 / P2 | `02` §6.1/§7, `03` §2 | **`TILE.WALL`-Abpraller durch Bug `#15` (`v1.7-P2`) ersetzt**: Normalwände erhalten Einschusslöcher (`bounces=0`); 1x Abpraller + `skipDecal:true` **nur** an `TILE.CORE_WALL`/`reflectsBallistic:true`; `LASER` behält 3x Ricochet. |
| `DELTA-B.3` | `DELTA_SPEC_v1.5` | `50v50` Abstand (`1.0m`), Panzerrohr-Check (`+1.1m`), `140°` Halbkreis-Formation (`Folge mir`) | `[IMPLEMENTED v1.6]` | v1.5 | `04` §1, `03` §4 | In `botManager.js` / `possession.js` |
| `DELTA-B.4` | `DELTA_SPEC_v1.5` | Fadenkreuz-Direktbefehle (`<=25m`), Mausrad-Waffenwechsel, 6 neue Audio-Keys (`bot_explode`, `cmd_*`) | `[IMPLEMENTED v1.7-P1]` | v1.5 / P1 | `03` §4, `01C` §6.2 | P1 übernahm alle 6 Keys offiziell in `AUDIO_REGISTRY` (damals `120`, seit P4 `129`) |
| `DELTA-C.1` | `DELTA_SPEC_v1.5` | Linksbündige Munitions-Box + `#FF3D00`-Balken, kontextuelles `E=Pedestal` (`<2.5m`), Waffenrad (`B`/Mittelklick) | `[IMPLEMENTED v1.6]` | v1.5 | `05A` §2, `08` §5 | Live in `combatHud.js` |
| `DELTA-C.2` | `DELTA_SPEC_v1.5` | Radar-Sichtkegel-Winkel-Fix (`atan2(-cos(yaw),-sin(yaw))`) + Drohnen-Symbol mit Kegel | `[IMPLEMENTED v1.6]` | v1.5 / P2 | `05A` §3, `08` §5 | P2 `#2` ergänzte Hex-Clip & zentrierten `70m`-Viewport |
| `DELTA-C.3` | `DELTA_SPEC_v1.5` | Duale Echtzeit-Umwelt-Regler exklusiv im Testmodus (links Uhrzeit/Saison, rechts Wetter/Wind/Events) | `[IMPLEMENTED v1.6]` | v1.5 | `05A` §2, `08` §5 | Auch via `F4` Env-Edit-Modus |
| `DELTA-C.4` | `DELTA_SPEC_v1.5` | `5` `STARTER_BOTS` (+`mortar`), `7` `solo_std`-Gegner, temporärer `TEST_STARTING_SCRAP=9999` Override (`// TODO: TEST_OVERRIDE`) | `[IMPLEMENTED v1.7-P1]` | v1.5 / P1 | `01A` §2, `06` §1 | P1 entfernte `TEST_OVERRIDE`-Sonderwege & kapselte `9999` sauber hinter `testerMode`/Bootcamp-Gate |
| `DELTA-D.1` | `DELTA_SPEC_v1.5` | Hauptmenü-3-Zonen-Layout, Hangar-Exklusivität (`dispose()`), `[SPIEL BEENDEN]`, `font-weight: 600` (P4: `700/800` Uppercase), scrollbare DevMode/Stats | `[IMPLEMENTED v1.6]` | v1.5 / P4 | `05A` §2, `08` §1/§3 | Live in `ui.js`, `theme.css`, `devMode.js` |
| `DELTA-D.2` | `DELTA_SPEC_v1.5` | Interaktive 3D-„LIVE-GALERIE“ (`unitGalleryModal.js`, 18 Einheiten, Orbit/Zoom/Team/`[FEUERN / AKTION TESTEN]`) | `[IMPLEMENTED v1.7-P4]` | v1.5 / P4 | `05A` §2, `08` §3 | P4: 2-Reihen-Grid `repeat(9,minmax(0,1fr))` ohne Scrollen, ohne Podest, Drohnen ohne Lichtkegel |
| `DELTA-D.3` | `DELTA_SPEC_v1.5` | Chip-Editor Upgrades (Bot-Dropdown, klickbarer Validation-Error, `[?]`-Info-Button pro Prio-Zeile) | `[IMPLEMENTED v1.6]` | v1.5 / P3 | `05A` §4, `08` §4 | P3 befüllt leere Stacks mit `DEFAULT_CHIP_CONFIGS` |
| `DELTA-D.4` | `DELTA_SPEC_v1.5` | Menüpunkt „Arena-Duell / Team-Skirmish [VORSCHAU]“ (UI-Mockup `1v1..5v1` als Ausblick auf P5/P8) | `[IMPLEMENTED v1.6]` | v1.5 | `05A` §2, `08` §3 | Reines Konfigurations-Mockup ohne WebRTC-Matchstart |

---

## BLOCK 2: `Neue_Ideen_Brainstorming.txt` (`A1–I5` + Risiko-Passagen `R1–R16`)

### Teil A — Waffen & Ballistik
| ID | Quelle | Beschreibung | Status | Phase | Ziel-Spec(s) | Hinweise / Entscheidung |
|---|---|---|---|---|---|---|
| `A1` | `Neue_Ideen` | Waffen-Reichweiten (`maxRange` + `falloff` hybrid: Hitscan linear, Projektil/Kegel harter Cutoff, Melee `2.5m`; `optRange` bleibt KI-Wert) | `[IMPLEMENTED v1.6]` *(Daten)* / `[PLANNED P5]` *(`applyToBots`)* | v1.6 / P5 | `01A` §3/§4, `03` §2 | `WEAPON_RANGE_CONFIG.applyToBots` noch `false` |
| `A2` | `Neue_Ideen` | Feuerverhalten (`reloadSec`, `spinUpSec`, `burst`, `rechargeSec`, `projectile{type,speed,gravity}`, `autoFallback`) | `[IMPLEMENTED v1.6]` | v1.6 | `01A` §3, `03` §2 | In `weaponsRegistry.js` |
| `A3` | `Neue_Ideen` | Schaden (`dot`, `pellets`, `crit`, `shieldPenetration`, `chain`, `armor`, `HITZONE_CONFIG` Config) | `[IMPLEMENTED v1.6]` *(Basis)* / `[PLANNED P5]` *(Hit-Zonen)* | v1.6 / P5 | `01A` §3/§4, `03` §2 | `HITZONE_CONFIG.enabled=false` bis P5 |
| `A4` | `Neue_Ideen` | Mörser-Ballistik (sichtbare Flugbahn, Flugzeit distanzabhängig, Wind-Drift, Zielring-Warnung, `leadTarget`) | `[IMPLEMENTED v1.6]` | v1.6 | `01A` §3/§4, `03` §2, `02` §2 | Sofort-Schaden vollständig durch `activeProjectiles` ersetzt |
| `A5` | `Neue_Ideen` | Mörser-Granate visuell (Emissive-Objekt, Schweif, Einschlag-Flash, **3 Granat-Typen: Standard / Schwer / Leucht**, Rauchspur) | `[IMPLEMENTED v1.7-P4]` *(3D-Granate+Rauch)* / `[PLANNED P5]` *(3 Typen + Flash)* | P4 / P5 | `03` §2, `07` §5, `01A` §7 | `MORTAR_PROJECTILE_VISUAL` Config in P5 (Epilepsie-Cap `<=0.10s`) |
| `A6` | `Neue_Ideen` | Mündungsblitz (`MUZZLE_FLASH_CONFIG`, `<=0.08s`, `entityGlowPool`, pro Waffe) | `[IMPLEMENTED v1.7-P4]` | P4 | `01A` §4, `07` §5 | `default=0.06s`, `max=0.08s`, `epilepsyCap=0.10s` in `uiAudioConfig.js` |
| `A7` | `Neue_Ideen` | Panzerrohr (`BackSide`-Innenrohr + Rand + Tiefe `0.3–0.5m`) | `[IMPLEMENTED v1.7-P4]` | P4 | `07` §5 | `addHollowBarrelBore` für `siege_tank` (2x), `light_apc`, `heavy_mortar_walker` |
| `A8` | `Neue_Ideen` | Einschlag-Blitz (Lichtblitz, 2–4 Blitze, Nah-Flash, Schockwelle) | `[PLANNED P5]` | P5 | `03` §2, `07` §5 | **Wieder aufgenommen** (fehlte in alter Roadmap); strikt `<=0.10s` Epilepsie-Cap, bestehender Pool |

### Teil B — Kampf-Feedback
| ID | Quelle | Beschreibung | Status | Phase | Ziel-Spec(s) | Hinweise / Entscheidung |
|---|---|---|---|---|---|---|
| `B1` | `Neue_Ideen` | Hit-Marker (Rot=Treffer, Gelb=`>maxRange`, Blau=Schild, Gold=Krit, Weiß=verfehlt) | `[IMPLEMENTED v1.7-P4]` | P4 | `01A` §4, `03` §1.3, `05A` §2, `08` §5 | `COMBAT_FEEDBACK_CONFIG.hitMarkerColors` |
| `B2` | `Neue_Ideen` | Spieler-Treffer (roter Rand-Flash `<=0.10s`, Screen-Shake, Richtungs-Indikator, HP-Puls) | `[IMPLEMENTED v1.7-P4 / Stufe 3]` | P4 / Stufe 3 | `03` §1.3, `05A` §2, `08` §5 | Auf `0.10s` statt `0.15s` gedeckelt (Epilepsie-Cap `R16`); Stufe 3 verdrahtet KI-, Mörser-, Item- & Drohnen-Absturz-Treffer live auf `notifyDamaged` |
| `B3` | `Neue_Ideen` | Hit-Flash am Bot, Schild-Deflect, Panzerungs-Funken | `[IMPLEMENTED v1.7-P4]` | P4 | `03` §1.3, `07` §3 | Team-Hexes beim Reset erhalten |
| `B4` | `Neue_Ideen` | Low-HP-Rand (`<30%`), Low-Ammo-Hinweis (`<25%`), Schild-Aktiv-Glow | `[IMPLEMENTED v1.7-P4]` | P4 | `01A` §4, `03` §1.3, `08` §5 | `COMBAT_FEEDBACK_CONFIG` |
| `B5` | `Neue_Ideen` | Nutzt `combat:hit` / `combat:miss` / `player:hit` Events + `weapon.maxRange` | `[IMPLEMENTED v1.7-P4 / Stufe 3]` | P4 / Stufe 3 | `00` §7, `03` §1.3 | Stufe 3 ergänzt `CORE_EVENTS.COMBAT_MISS`/`PLAYER_HIT` & Live-Emission in `weapons.js` / `playerController.js` |

### Teil C — Renderer-Feinheiten
| ID | Quelle | Beschreibung | Status | Phase | Ziel-Spec(s) | Hinweise / Entscheidung |
|---|---|---|---|---|---|---|
| `C1` | `Neue_Ideen` | Turm-Yaw/Pitch (`lerp`, max `°/s`), **Vor-Ziel-Drehung (`aimDelay` / Motor-Vorlauf sichtbar)**, Rohrrückstoß, Deploy-Animation Heavy-Mortar | `[IMPLEMENTED v1.6]` *(Yaw/Aim-Lock/Recoil/Deploy)* / `[PLANNED P5]` *(Pitch + Motor-Vorlauf)* | v1.6 / P5 | `07` §3, `03` §2 | Präzisiert durch `K8` (Motor/Antrieb + Turm-Tür) |
| `C2` | `Neue_Ideen` | Ketten-UV-Scroll (links/rechts differentiell), Rad-Rotation, Panzer-Drehung sichtbar | `[IMPLEMENTED v1.6]` / `[IMPLEMENTED v1.7-P3]` | v1.6 / P3 | `07` §3 | P3 `#10`: nur bei echter Delta-Bewegung (`>0.08m/s` / `Δyaw`) |
| `C3` | `Neue_Ideen` | Bein-Pendel, Rückstoß-Kick, Aegis-Schild kippt, Minigun-Spin-Up, Mole-Bohrer rotiert | `[IMPLEMENTED v1.6]` / `[IMPLEMENTED v1.7-P4]` | v1.6 / P4 | `07` §3 | P4 `#5`: echte 2-Bone-IK auch für `heavy_mortar_walker` & `leech` |
| `C4` | `Neue_Ideen` | Drohnen (Rotor-Spin, Sinus-Bobbing, Interceptor-Laser, AWACS-Radar, Cargo-Fallschirm-Schwung) | `[IMPLEMENTED v1.6]` | v1.6 | `07` §3/§4 | Bestehende Pivots |
| `C5` | `Neue_Ideen` | Architektur-Vertrag: Simulation liefert `aimYaw`, `trackSpeedL/R`, `spinUpProgress`, Renderer liest nur | `[PLANNED P5]` | P5 | `02` §5, `07` §3 | **Wieder aufgenommen**; teilweise schon für `actualSpeed`/`actualTurnVel` umgesetzt |

### Teil D — Kampffeld-Atmosphäre
| ID | Quelle | Beschreibung | Status | Phase | Ziel-Spec(s) | Hinweise / Entscheidung |
|---|---|---|---|---|---|---|
| `D1` | `Neue_Ideen` | Decals: Einschusslöcher, Ruß, Brandkrater, **Ketten-Spuren, Öl, Blatt-/Schneeverwehung** (max `200`, älteste überschreiben) | `[PLANNED v1.9-gfx1]` *(ehem. `[DEFERRED P8]`)* / `[IMPLEMENTED v1.6]` *(Loch/Ruß/Scorch)* | `v1.9-gfx1` | `02` §2/§11, `07` §5/§11 | Pool `MAX_DECAL_INSTANCES=256` existiert; Ringbuffer max `200` |
| `D2` | `Neue_Ideen` | Lampen: flackernde Bunker-/Comic-Wandlampen (`<=1 Hz`), Notlicht (rot), Warnleuchten bei Events, Scheinwerfer-Kegel (Nacht), Fake-Lichtkegel (`STANDARD`/`ENHANCED`/`HIGH`) & gepoolte echte `SpotLight`s (`4–8`, **nur `ULTRA`**) | `[PLANNED v1.9-gfx1 / v1.9-gfx2]` *(ehem. `[DEFERRED P8]`)* / `[IMPLEMENTED v1.7-P4]` *(`<=1Hz`-Cap)* | `v1.9-gfx1` / `v1.9-gfx2` | `02` §2/§11, `07` §5/§11 | Fake-Scheinwerfer-Kegel & Deckenlampen existieren |
| `D3` | `Neue_Ideen` | Schilder: Warnschilder, Bodenmarkierungen, **Bodenpfeile**, Sektor-Nummern, Gefahrenstreifen, Team-Emblem, **hängende Wandkabel, Rohre & Wandlampen-Gehäuse** | `[PLANNED v1.9-gfx1]` *(ehem. `[DEFERRED P8]`)* | `v1.9-gfx1` | `02` §2/§3/§11, `07` §5/§11 | Team-Emblem-Baking existiert; Chunk-gebacht/instanced (0 FPS-Verlust iGPU) |
| `D4` | `Neue_Ideen` | Partikel: Dampf, Funken, Staub in Lichtkegeln (skaliert je Grafikstufe) | `[PLANNED v1.9-gfx1 / v1.9-gfx2]` *(ehem. `[DEFERRED P8]`)* | `v1.9-gfx1` / `v1.9-gfx2` | `02` §2/§11, `07` §5/§11 | Sparsam in `STANDARD`/`ENHANCED`, dicht in `HIGH`/`ULTRA` |

### Teil E — Trefferzonen & Schäden
| ID | Quelle | Beschreibung | Status | Phase | Ziel-Spec(s) | Hinweise / Entscheidung |
|---|---|---|---|---|---|---|
| `E1` | `Neue_Ideen` | `HITZONE_CONFIG`: `head 1.5x` (Sniper/Railgun Kill), `torso 1.0x`, `legs 0.75x + Slow (-30%/3s)`, `arms 0.6x`, `back 1.25x` | `[PLANNED P5]` | P5 | `01A` §4/§7, `03` §2 | Config-Basis (`head/torso/legs`) seit v1.6 vorhanden (`enabled=false`) |
| `E2` | `Neue_Ideen` | Headshot = Stun `0.5s` (kein Sofort-Kill außer Sniper/Railgun) | `[PLANNED P5]` | P5 | `01A` §7, `03` §2 | Teil von P5 Hit-Zonen |
| `E3` | `Neue_Ideen` | `battleScars` persistent (`head`/`torso`/`legs`, HP heilt, Optik bleibt; Entfernung nur Homebase/`FULL_REPAIR`) | `[PLANNED P5]` | P5 | `00` §10, `01A` §7, `07` §5 | Additiv im Save-Schema (`roster[].battleScars`) |
| `E4` | `Neue_Ideen` | Blutung + Traumatischer Schock (3 Torso-Treffer = Down, `MEDKIT` stoppt Blutung) | `[NON-GOAL]` | — | `00` §2, `01A` §7, `03` §2 | Gestrichen per `Kritik #14`: kollidiert mit kurzer TTK |
| `E5` | `Neue_Ideen` | Scars max. `3` pro Bot, nur bei `dmg >= 20` | `[PLANNED P5]` | P5 | `01A` §7, `07` §5 | Begrenzt Speicher & Render-Last |

### Teil F — Deckung & Zerstörung
| ID | Quelle | Beschreibung | Status | Phase | Ziel-Spec(s) | Hinweise / Entscheidung |
|---|---|---|---|---|---|---|
| `F1` | `Neue_Ideen` | `A_DUCK` + `C_DUCKING` (Sniper/Infanterie duckt sich, schwerer treffbar) | `[DEFERRED P6]` | P6 | `01B` §5, `04` §2 | **Wieder aufgenommen** — bei Umsetzung wächst Chip-Katalog von `62` auf `64` |
| `F2` | `Neue_Ideen` | `COVER_HP_CONFIG` / `DESTRUCTIBLE_WALL_CONFIG` (`WALL=Infinity`, `LOW_WALL 100`, `HIGH_WALL 300`, `BREACH_WALL c4Only`, `CRATE 40`, `weaponDamage`-Tabelle z. B. MG `10`, `TANK_CANNON 120`) | `[DEFERRED P6]` | P6 | `01A` §7, `02` §7 | `LOW_WALL` wird aktuell binär zerstört (`R5` Spec-Änderung dokumentiert) |
| `F3` | `Neue_Ideen` | Debris bei Schadens-Schwellen (`70/40/10%`), Bresche bei `0%` | `[DEFERRED P6]` | P6 | `02` §7, `07` §5 | Nutzt bestehenden Debris-Pool |
| `F4` | `Neue_Ideen` | Bruchkante als Decal (Atlas-Kachel, kein Mesh-Swap) | `[DEFERRED P6]` | P6 | `02` §7, `07` §5 | Schützt iGPU Draw-Call-Budget |
| `F5` | `Neue_Ideen` | Apparaturen (`AUTO_TURRET`/`EMP_PYLON`/`JAMMER`/`RELAY`/`DOME_SHIELD`): Blitz, Funken, Rauch über bestehende Pools | `[DEFERRED P6]` | P6 | `02` §7, `07` §5 | **Wieder aufgenommen** |
| `F6` | `Neue_Ideen` | Gebäude `<= 3.5m` (Drohne `4.0m` -> kann drüber fliegen, `FLOORS=1` bleibt) | `[DEFERRED P6]` | P6 | `SPEC_INDEX` §2, `02` §7, `07` §5 | **Wieder aufgenommen** |
| `F7` | `Neue_Ideen` | Einsturz: `3/4` Wände unter Schwelle -> Collapse (`80 DMG`, `6m`, Debris, Staub, Shake) | `[DEFERRED P6]` | P6 | `02` §7 | Atomare `arenaGridMutation` + `mapRevision++` |
| `F8` | `Neue_Ideen` | Decke-HP + Loch (`TILE.CEILING 80 HP`, `holeRadius 1.5m`) | `[NON-GOAL]` | — | `00` §2, `01A` §7, `02` §7 | Gestrichen per `Kritik #15`: bricht `FLOORS=1` & verursacht Chunk-Rebuilds |

### Teil G — Bot-KI & Kommando
| ID | Quelle | Beschreibung | Status | Phase | Ziel-Spec(s) | Hinweise / Entscheidung |
|---|---|---|---|---|---|---|
| `G1` | `Neue_Ideen` | `RANGE_KEEPING_BASE`: Bot hält Ring `[minRange+margin, maxRange-margin]`; Chips überschreiben nur mit **`rangeOverride:true`**; Melee (`FLAMETHROWER`/`CLUB`) ausgenommen | `[PLANNED P5]` | P5 | `01B` §5, `04` §5 | `±1.5m` Hysterese; `S_OPTIMAL_RANGE` bleibt unberührt |
| `G2` | `Neue_Ideen` | Ring-Zielzone statt Punkt (`2D-BFS`-Nachbarzelle) | `[PLANNED P5]` | P5 | `01B` §5, `04` §5 | Mit Hysterese gegen Oszillation (`Kritik #18`) |
| `G3` | `Neue_Ideen` | Lead-Prädiktion für Mörser (`target.pos + target.vel * flightTime`) | `[IMPLEMENTED v1.6]` | v1.6 / P1 | `04` §1/§4 | `computeLeadTargetPos` in `chipEvaluatorCore.js` (Worker-Parität!) |
| `G4` | `Neue_Ideen` | `FREE_LOOK`: `cameraYaw` vs. `bodyYaw` trennen; **`AltLeft`** halten = Kopf drehen, Körper bleibt; Flanke/Befehl nutzt `bodyYaw` | `[PLANNED P5]` | P5 | `01C` §5, `03` §1.3/§4 | Auf `AltLeft` gelegt statt `F` (`R13`, `Kritik #20`) |
| `G5` | `Neue_Ideen` | Formation-Lock: setzt Weltkoordinate (nicht blickrelativ); `H` fixiert; `X` bleibt beweglich; `H+0`/`J+0` löst auf | `[PLANNED P5]` | P5 | `03` §4 | Konfliktfrei: **`H+1..4`** Formationen, **`F+1..4`** Flanke! |
| `G6` | `Neue_Ideen` | Formationen: `H` = Halbkreis, **`H+1..4`** = Kreis/Linie/Keil/Halbrund (+ Toggle); Auto-Rebuild bei `combat:kill`; P5-Zusatz Formations-Radar-Ring (`~72×72px`) | `[PLANNED P5]` | P5 | `01C` §5, `03` §4, `05A` §2 | Vorheriger Widerspruch `F+1..4` in alter Roadmap gelöst |
| `G7` | `Neue_Ideen` | Rundradar-Bot-Statusfarben (grün/rot/gelb/blau), Formen für Colorblind, `1x/s`-Update | `[PLANNED P5]` | P5 | `05A` §3, `08` §5 | **Wieder aufgenommen** (fehlte in alter Roadmap) |
| `G8` | `Neue_Ideen` | Persistente Bot-Befehle (`Befehl bleibt bis neuer Befehl`; `Go-Code`-Timeout `8.0s` sauber trennen) | `[PLANNED P5]` | P5 | `01C` §1, `03` §4, `04` §6 | `goCode` = Einmal-Trigger-Impuls; Direktbefehle = persistent |
| `G9` *(aus K8)* | `Bot_Upgrade` (`K8`) | Tür-Engpass / Bots bleiben an Türen hängen (`stuckTimerSec`, BFS-Pfad, `netProgress` nach Separation) | `[IMPLEMENTED v1.7-P3]` *(Stau)* / `[PLANNED P5]` *(Tür-Audit)* | P3 / P5 | `04` §5 | P3 `#7` + `#11` beheben Kernstau; Tür-Engpass-Spezialfall in P5 prüfen |

### Teil H — Missionen & Modi
| ID | Quelle | Beschreibung | Status | Phase | Ziel-Spec(s) | Hinweise / Entscheidung |
|---|---|---|---|---|---|---|
| `H1` | `Neue_Ideen` | Relais-Dominanz (`3/5`), VIP-Extraktion, Datenkern-Bergung, Bunker-Bresche (`INVULNERABLE_GATE` + `A_BURROW` + `C4`) | `[PLANNED P7]` | P7 | `06` §3 | Feinschliff bestehender 7 Missionen |
| `H2` | `Neue_Ideen` | Bunker mit 3. Partei (`NEUTRAL_HOSTILE`), Relais-Kette, Zeitfenster/Wetter-Kopplung, Terminal-Ziel | `[DEFERRED P8]` | P8 | `06` §3 | Vollständig dokumentiert in `06` §3 |
| `H3` | `Neue_Ideen` | Torzyklus-Areal (`20s` zu / `50s` offen, dynamische BFS-Kante im `simDt`, `A_WAIT`-Fallback, VIP/Hostage drin) | `[PLANNED P7]` | P7 | `02` §9, `06` §3 | Zwingend in Simulation (`simDt`), nicht Render-Loop (`R9`) |
| `H4` | `Neue_Ideen` | `200x200` + Tor-Übergang (Akt 1→2), Akt-Schwierigkeit, Zwischen-Resupply, Schlüssel-/Item-Tor | `[DEFERRED P8]` | P8 | `00` §10, `06` §3 | Save-Feld `runState.actProgress` |
| `H5` | `Neue_Ideen` | Endboss als Squad-Einheit ohne Chip-Logik (`CHASSIS_STATS`-Eintrag, possession-fähig, Basislogik `A_TOW_OR_ESCORT`/`A_WAIT`/`A_MOVE`, Auto-Waffe `S_LOS`/`A_FIRE`, Anker-Formation) | `[PLANNED P7]` | P7 | `06` §3, `01A` §7 | Nicht in `POWER_BRACKETS`, kein One-Shot, nicht upgradebar, Trophäen-Ausschluss |
| `H6` | `Neue_Ideen` | Koop-Boss 6 Spieler (`webrtcDuel`): Boss-Netzwerk-Sync, Mission | `[DEFERRED P8]` | P8 | `06` §3/§6 | Erst nach WebRTC-Stern-Transport |

### Teil I — Editor
| ID | Quelle | Beschreibung | Status | Phase | Ziel-Spec(s) | Hinweise / Entscheidung |
|---|---|---|---|---|---|---|
| `I1` | `Neue_Ideen` | Neues Editor-Tab: Gebäude/Items bauen (Klötzchen-Baukasten) | `[DEFERRED P8]` | P8 | `05B` §4 | Baut auf `F2–F7` Gebäude-Eigenschaften auf |
| `I2` | `Neue_Ideen` | Eigenschaften-Panel: zerstörbar / Einsturz / Fenster / Farbe | `[DEFERRED P8]` | P8 | `05B` §4 | `BUILDING_CONFIG` |
| `I3` | `Neue_Ideen` | Prefab-Bibliothek (`4 -> 8+`), `BUILDING_PREFAB_CONFIG` | `[DEFERRED P8]` | P8 | `05B` §4, `01A` §7 | Erweitert `EDITOR_PREFABS_CATALOG` |
| `I4` | `Neue_Ideen` | `45°`-Kamera + Zoom + Drehen, Live-Zeichnen (`3D-Picking`) | `[DEFERRED P8]` | P8 | `05B` §4 | In Hybrid-Editor |
| `I5` | `Neue_Ideen` | Farben/Deko (`textureAtlas`), Undo/Redo | `[DEFERRED P8]` | P8 | `05B` §4 | Mit bestehendem Atlas |

### Risiko-Passagen `R1–R16` (`Neue_Ideen_Brainstorming.txt` Zeilen 148–165)
| ID | Quelle | Risiko-Regel | Status | Ziel-Spec(s) |
|---|---|---|---|---|
| `R1` | `Neue_Ideen` | Doppel-Schaden: Mörser-Sofort-Pfad ERSETZEN, nicht ergänzen | `[IMPLEMENTED v1.6]` | `03` §2 |
| `R2` | `Neue_Ideen` | `S_OPTIMAL_RANGE`-Chip NICHT auf `maxRange` umstellen | `[IMPLEMENTED v1.6]` | `01B` §1.1/§5, `04` §5 |
| `R3` | `Neue_Ideen` | Zielring-/Tracer-Pool: Fallback (weglassen), KEIN neuer Pool | `[IMPLEMENTED v1.6]` | `02` §2 |
| `R4` | `Neue_Ideen` | `maxRange` vs. `optRange` nicht verwechseln | `[IMPLEMENTED v1.6]` | `01A` §3 |
| `R5` | `Neue_Ideen` | Binär→HP (`LOW_WALL`/`HIGH_WALL`) = Spec-Änderung dokumentieren | `[DEFERRED P6]` | `02` §7 |
| `R6` | `Neue_Ideen` | `TILE.WALL = Infinity` ausnehmen; `BREACH_WALL c4Only` | `[IMPLEMENTED v1.6]` / `[DEFERRED P6]` | `02` §6.1/§7 |
| `R7` | `Neue_Ideen` | BFS-Cache bei Tile-/Level-Wechsel invalidieren (`mapRevision`) | `[IMPLEMENTED v1.7-P1]` | `00` §4, `04` §4 |
| `R8` | `Neue_Ideen` | Bot nicht „einfrieren“ (`A_WAIT`-Fallback); Oszillation (`hysteresis`) | `[IMPLEMENTED v1.6]` / `[PLANNED P5]` | `04` §1/§5, `06` §3 |
| `R9` | `Neue_Ideen` | VIP nicht rauslassen; Tor-Zyklus nicht im Render-Loop | `[PLANNED P7]` | `02` §9, `06` §3 |
| `R10` | `Neue_Ideen` | Boss nicht in `POWER_BRACKETS`; kein One-Shot; Trophäen-Zählung | `[PLANNED P7]` | `06` §3 |
| `R11` | `Neue_Ideen` | Go-Code-Timeout vs. „Befehl bleibt“ auflösen | `[PLANNED P5]` | `03` §4, `04` §6 |
| `R12` | `Neue_Ideen` | Lean/Peek vs. Aegis-Schild (`110°`); Killstreak vs. `commandEnergy` | `[DEFERRED P8]` | `03` §2/§8 |
| `R13` | `Neue_Ideen` | `F`-Keybind-Konflikt (`F` historisch Possession) — `H+1..4` Formationen / `F+1..4` Flanke / `AltLeft` Free-Look | `[PLANNED P5]` | `01C` §5, `03` §4 |
| `R14` | `Neue_Ideen` | Save-Migration für neue Felder (`battleScars`, `botUpgrades`, `actProgress`) | `[PLANNED P5/P7]` / `[DEFERRED P6]` | `00` §10 |
| `R15` | `Neue_Ideen` | `standard`-Preset: keine neuen Draw-Calls; Pool-Grenzen beachten | `[IMPLEMENTED v1.6]` | `00` §4, `07` §6 |
| `R16` | `Neue_Ideen` | Flash-Dauer `<= 0.10s` (Epilepsie); Bloom nur `high`/`ultra` | `[IMPLEMENTED v1.7-P4]` | `00` §4, `01A` §4 |

---

## BLOCK 3: `Bot_Upgrade_Brainstorming_.txt` (`J1–J8` + `J7` Risiken + `K1–K8`)

| ID | Quelle | Beschreibung | Status | Phase | Ziel-Spec(s) | Hinweise / Entscheidung |
|---|---|---|---|---|---|---|
| `J1` | `Bot_Upgrade` | `BOT_UPGRADE_CONFIG`: 10 Bestands-Attribute Lv `1–5` (HP, Speed, Panzerung, Präzision, Krit-Schaden, Reload-Speed, Sichtweite, Funk-Reichweite, Chip-Slots, Uplink-Speed) + Kosten + Power/Lv | `[PLANNED P7]` | P7 | `01A` §7 | Vollständige 10-Attribut-Tabelle + harte P7-Caps (`Kritik #16`) in `01A` §7! |
| `J2` | `Bot_Upgrade` | 12 neue Attribute (Krit-Chance, Durchdringung, Magazin, Rückstoß, Hitze, EMP-Res., Schild-Regen, Tarnung, Bergung, Funk-Regen, Bewegungs-Rauschen, Kletter-/Rampen-Speed) | `[NON-GOAL]` | — | `00` §2, `01A` §7 | Gestrichen per `Kritik #16`: zerstört Schere-Stein-Papier |
| `J3` | `Bot_Upgrade` | Variante A: Einzel-Upgrades wie `WEAPON_UPGRADE_CONFIG` (Varianten B Attribut-Punkte / C Hybrid später) | `[PLANNED P7]` | P7 | `01A` §7 | — |
| `J4` | `Bot_Upgrade` | Kosten (`60/120/200/320` Basis), Power-Score (`+30..50/Lv`), Cap `+200 PS/Bot`, `Lv 5`, Respec `50%` Scrap / optional `FULL_RESET`-Item | `[PLANNED P7]` | P7 | `01A` §7 | Harte Effekt-Caps überschreiben Roh-Prozente aus `J1` |
| `J5` | `Bot_Upgrade` | Synergien mit bestehenden Systemen + harte Caps (Speed+Turbo, Panzerung+Juggernaut, Krit+Sniper, Sicht+`S_RADAR`, Funk+AWACS, Chip-Slots+Ace-Reserve) | `[PLANNED P7]` | P7 | `01A` §7 | P7-Caps: `Speed<=+15%`, `HP<=+25%`, `Armor<=-35%`, `PS<=+200` |
| `J6` | `Bot_Upgrade` | UI-Attribut-Panel (Lv `1–5`, Kosten, Live-Vorschau, Power-Score, Bracket-Hinweis, Respec-Button) | `[PLANNED P7]` | P7 | `05A` §4, `08` §5 | In Werkstatt / Chip-Editor |
| `J7` | `Bot_Upgrade` | **Alle 10 Risiko-Passagen**: (1) `POWER_SCORE_FORMULA` erweitern, (2) `POWER_BRACKETS` prüfen, (3) Caps definieren, (4) Respec-Exploit (`50%`), (5) Save-Migration `botUpgrades`, (6) Boss nicht upgraden, (7) getrennt von `WEAPON_UPGRADE_CONFIG`, (8) Attribut-Werte cachen (nicht pro Tick), (9) Bullet-Sponge-Balance, (10) Koop-WebRTC-Sync | `[PLANNED P7]` *(1–9)* / `[DEFERRED P8]` *(10)* | P7 / P8 | `01A` §7, `00` §10 | Alle 10 Guardrails explizit in `01A` §7 |
| `J8` | `Bot_Upgrade` | Schrittweise Umsetzungsreihenfolge (`BOT_UPGRADE_CONFIG` -> 3er-Blöcke Attribute -> UI -> PS/Brackets -> Respec -> Caps) | `[PLANNED P7]` | P7 | `01A` §7, `ROADMAP` | — |
| `K1` | `Bot_Upgrade` | 2-Ebenen-Features (Senkung/Rampe, Sniper oben, Gebäude `> Drohne 5m`, 3D-DDA, BFS-Level) | `[NON-GOAL]` | — | `00` §2, `01A` §7 | Gestrichen per `Kritik #15` (`FLOORS=1` bleibt) |
| `K2` | `Bot_Upgrade` | Killstreak-Belohnung (`5 Kills -> gratis RECON_SWEEP`, kollisionsfrei zu `commandEnergy`) | `[DEFERRED P8]` | P8 | `03` §8, `06` §6 | `R12` prüfen |
| `K3` | `Bot_Upgrade` | Lean/Peek um Ecken (Schulter zeigen, Konflikt mit `Aegis`-Schild `110°` prüfen) | `[DEFERRED P8]` | P8 | `03` §2 | `R12` prüfen |
| `K4` | `Bot_Upgrade` | „Search and Secure“: automatisches Wrack-/Minen-/Beute-Sammeln nach Kampf (nur bei `C_NO_ENEMY`!) | `[PLANNED P5]` | P5 | `01B` §5, `04` §5 | `Kritik #18` |
| `K5` | `Bot_Upgrade` | Patronenhülsen (kleine Emissive-Objekte im Tracer-Pool) & Hitzeflimmern am Rohr nach MG-Dauerfeuer | `[DEFERRED P8]` | P8 | `07` §5 | Kein neuer Draw-Call in `standard` |
| `K6` | `Bot_Upgrade` | Vollständige 3-Parteien-Fraktion `NEUTRAL_HOSTILE` (Allianz-Isolation, Leaderboard, Minimap) | `[DEFERRED P8]` | P8 | `06` §6, `04` §7 | **Wieder aufgenommen** (Basis-Team-ID existiert bereits) |
| `K7` | `Bot_Upgrade` | Explizite Config-Namen: `BUILDING_CONFIG`, `BUILDING_PREFAB_CONFIG`, `MORTAR_PROJECTILE_VISUAL`, `MUZZLE_FLASH_CONFIG`, `COVER_HP_CONFIG`, `BOT_UPGRADE_CONFIG` | `[IMPLEMENTED v1.7-P4]` *(Muzzle)* / `[PLANNED/DEFERRED]` *(Rest)* | P4–P8 | `SPEC_INDEX` §2, `01A` §7 | Alle 6 Namen zentral verankert |
| `K8` | `Bot_Upgrade` | Turm-Yaw/Pitch + Motor-Vorlauf (`C1`), „Tür dreht sich mit“ (Turm-Tür), Tür-Engpass `G9`, `TAB`-Visier Anzahl `1–5` + Formation | `[IMPLEMENTED v1.7-P3]` *(`G9` Kern)* / `[PLANNED P5]` *(Pitch/Motor/`TAB` 1–5)* / `[DEFERRED P8]` *(Turm-Tür)* | P3 / P5 / P8 | `07` §3, `03` §5, `04` §5, `05A` §2 | **Wieder aufgenommen** |

---

## BLOCK 4: `Kritik_Schwachstellen.txt` (`Kritik #1–#20`)

| ID | Quelle | Problem / Risiko | Lösung / Status | Phase | Ziel-Spec(s) |
|---|---|---|---|---|---|
| `Kritik #1` | `Kritik` | Host-Upload-Flaschenhals (`1 Host + max 5 Clients`) | `[DEFERRED P8]`: binäre Delta-Kompression + striktes `6`-Spieler-Echtzeit-Limit (nur `WEGO` größer) | P8 | `00` §8, `06` §6 |
| `Kritik #2` | `Kritik` | Eingabe-Lag im Client-Ego-Modus (`~100ms+`) | `[DEFERRED P8]`: Client-Side-Prediction + Reconciliation `>0.3m` + Tracer-Vorhersage | P8 | `00` §8, `06` §6 |
| `Kritik #3` | `Kritik` | Determinismus-Falle (`Math.random()` / variables `dt`) | `[IMPLEMENTED v1.7-P1]`: `FIXED_DT=1/60` (`fixedStep.js`, `maxSubSteps=4`) + `rng.js` (`0` `Math.random()` in `src/gameplay/`) | P1 | `00` §4 |
| `Kritik #4` | `Kritik` | Endboss-/Koop-Sync (`H5`/`H6`) & NAT-Traversal | `[DEFERRED P8]`: `iceServers` (STUN + optional TURN) + `mapRevision`-Events | P8 | `00` §8, `01C` §3, `06` §6 |
| `Kritik #5` | `Kritik` | Worker-Drift (`aiWorker.js` vs. Main-Thread) & veraltete Intents | `[IMPLEMENTED v1.7-P1]`: `chipEvaluatorCore.js` + `mapRevision`-Invalidierung | P1 | `00` §4, `04` §4 |
| `Kritik #6` | `Kritik` | `balanceConfig.js` Coupling (2500+ Zeilen) | `[IMPLEMENTED v1.7-P1]`: 5er-Split (`units/chips/worldEnv/metaProgression/uiAudio`) + 24-LOC-Barrel | P1 | `00` §4/§6 |
| `Kritik #7` | `Kritik` | Synchroner `eventBus` (DOM-Writes) & Replay-Snapshot-GC | `[IMPLEMENTED v1.6]` *(HUD `~8.3Hz`)* / `[PLANNED P5]` *(`dirty`-Flag-Regel `15–20Hz`)* / `[DEFERRED P6]` *(`Float32Array`-Ringbuffer)* | P5 / P6 | `00` §4, `05B` §7 |
| `Kritik #8` | `Kritik` | Skalierungs-Flaschenhälse (`>350x350` BFS, `>300` Units Kollision) | `[DEFERRED P6]`: `4x4m` Spatial Hash Grid + A*-Heuristik | P6 | `00` §4, `04` §5 |
| `Kritik #9` | `Kritik` | Zu kurze TTK & hektisches „Bot-Hopping“ | `[PLANNED P5]`: `+40–60%` Basis-HP, Deckungsschutz, `6–8s` Uplink-CD (ohne Eject/Test), `TAB` Solo `0.20x` | P5 | `01A` §7, `03` §3/§5 |
| `Kritik #10` | `Kritik` | „Ich schaue nur zu“-Effekt (Auto-Battler-Falle) | `[PLANNED P5]`: Design-Regel: manuelles `Possession`-Eingreifen (Präzision/C4/Rückzug/Flanke) spürbar effektiver als passive KI | P5 | `03` §3, `04` §8 |
| `Kritik #11` | `Kritik` | Steuerungs-Überladung (`DEFAULT_KEYBINDS_TABLE`) | `[PLANNED P5]`: kontextsensitives Ping-/Radial-System im Tutorial priorisieren | P5 | `03` §1.3, `05A` §2 |
| `Kritik #12` | `Kritik` | Chaos & fehlendes Telegraphing / Epilepsie-Schutz | `[IMPLEMENTED v1.7-P4]`: Aim-Lock, `A6`/`B1–B5`, Flashes `<=0.10s`, Flackern `<=1Hz` | P4 | `00` §4, `01A` §4, `07` §5 |
| `Kritik #13` | `Kritik` | Modi-Inflation (`11+` Modi) | `[PLANNED P7]`: Release-Fokus auf **3 Kernsäulen** (Bootcamp, Solo/Squad, Survival) + `test_mode` Dev-Sandbox | P7 | `06` §1 |
| `Kritik #14` | `Kritik` | `E4` (Blutung / Schock) kollidiert mit TTK | `[NON-GOAL]`: gestrichen | — | `00` §2, `01A` §7 |
| `Kritik #15` | `Kritik` | `F8` (Decken-HP) & `K1` (2-Ebenen) brechen `FLOORS=1` | `[NON-GOAL]`: gestrichen | — | `00` §2, `01A` §7 |
| `Kritik #16` | `Kritik` | `J2` & hohe Upgrade-Caps (`J5`) zerstören Schere-Stein-Papier | `[NON-GOAL]` (`J2`) / `[PLANNED P7]` (Caps `Speed<=+15%`, `HP<=+25%`, `Armor<=-35%`, `PS<=+200`) | P7 | `01A` §7 |
| `Kritik #17` | `Kritik` | Mörser-Doppel-Schaden (`A4`) & Pool-Budget | `[IMPLEMENTED v1.6]` (`fireMortarShot` ersetzt Sofort-Schaden) / `[IMPLEMENTED v1.7-P2]` (`#9` Rauch-Decay) | v1.6 / P2 | `03` §2, `02` §2 |
| `Kritik #18` | `Kritik` | `S_OPTIMAL_RANGE` vs `maxRange`, Oszillation (`G2`), `K4` nur feindfrei | `[PLANNED P5]`: `±1.5m` Hysterese; `K4` nur bei `C_NO_ENEMY`; `S_OPTIMAL_RANGE` unverändert | P5 | `01B` §5, `04` §5 |
| `Kritik #19` | `Kritik` | Zerstörbare Deckung (`F2`) & Tor-Zyklen (`H3`) vs. Pathfinding | `[IMPLEMENTED v1.7-P1]` (`mapRevision`) / `[DEFERRED P6]` (`arenaGridMutation`) / `[PLANNED P7]` (`H3` in `simDt`) | P1 / P6 / P7 | `02` §7/§9, `04` §4 |
| `Kritik #20` | `Kritik` | `Go-Code`-Timeout (`8.0s`) vs. persistente Befehle (`G8`) & `F`-Konflikt | `[PLANNED P5]`: `goCode`=Einmal-Impuls, Direktbefehl=persistent; `FREE_LOOK=AltLeft`; `Formationen=H+1..4`; `Flanke=F+1..4` | P5 | `01C` §5, `03` §4, `04` §6 |

---

## BLOCK 5: USER-BUGLISTE (`#1–#16`) & PHASEN-ZUSATZPUNKTE / CODE-SCHULDEN

| ID | Beschreibung | Status | Phase | Ziel-Spec(s) |
|---|---|---|---|---|
| `Bug #1` | Testmodus Default-Arena sechseckig (`hex_fortress` / `hex`) | `[IMPLEMENTED v1.7-P2]` | P2 | `02` §8, `05A` §2, `06` §1 |
| `Bug #2` | Sechseck-Radar-Maske + zentrierter `70m`-Viewport | `[IMPLEMENTED v1.7-P2]` | P2 | `05A` §3, `08` §5 |
| `Bug #3` | LMB im Testmodus-Pausemodus springt instant in anvisierten eigenen Bot | `[IMPLEMENTED v1.7-P2]` | P2 | `03` §1.2, `05A` §2 |
| `Bug #4` | Fahrzeuge drehen vor Fahrt (`TURN_FULL_SPEED_RAD = 22°` Voll, `TURN_CREEP_MAX_RAD = 45°` `0.35x` Kriechkurve, `>45°` Drehen auf der Stelle `0.0x` in `botManager.js`; frühere Doku `|Δyaw| <= 18°` = `[SUPERSEDED]`) | `[IMPLEMENTED v1.7-P3 / Stufe 3]` | P3 / Stufe 3 | `03` §1.3 |
| `Bug #5` | Artikulierte Mehr-Gelenk-2-Bone-IK (`heavy_mortar_walker` 4, `leech` 6; `mortar` bleibt 2-beinig!) | `[IMPLEMENTED v1.7-P4]` | P4 | `07` §3, `SPEC_INDEX` §2 |
| `Bug #6` | Boden-Decals plan waagerecht (`spawnDecal` 1-Objekt-Signatur, `nx=0,ny=1,nz=0`) | `[IMPLEMENTED v1.7-P2]` | P2 | `02` §7, `07` §5 |
| `Bug #7` | Bot-Stau-Erkennung nach Separation (`netProgress < 0.15m / 0.5s`) -> Neu-BFS | `[IMPLEMENTED v1.7-P3]` | P3 | `04` §5 |
| `Bug #8` | Drohnen-Absturz (`gravity=14`) + Boden-AoE (`2.5m` Kern / `5.5m` Streif) | `[IMPLEMENTED v1.7-P3]` | P3 | `01A` §7, `03` §1.3, `07` §5 |
| `Bug #9` | Rauchwolken enden mit Trümmern (`sinkAfterSec - 2.0s`) | `[IMPLEMENTED v1.7-P2]` | P2 | `02` §7, `07` §5 |
| `Bug #10` | Ketten/Räder/Beine animieren nur bei echter Delta-Bewegung (`>0.08m/s`) | `[IMPLEMENTED v1.7-P3]` | P3 | `02` §5, `07` §3 |
| `Bug #11` | Echter `CHASSIS_STATS`-Radius + 8-Punkt-Check + Ecken-Entkeilung | `[IMPLEMENTED v1.7-P3]` | P3 | `02` §5, `04` §5 |
| `Bug #12` | Mörser-Distanzband `[minRange+2.0m, maxRange-3.0m]` | `[IMPLEMENTED v1.7-P3]` | P3 | `01B` §5, `04` §5 |
| `Bug #13` | Home-Aufladen bricht bei Beschuss (`<=3.0s` via `lastHitAt ?? lastHitTime`) oder Feind (`<=18m` LOS) ab — Stufe-3-Fix: bricht **nur** passives `isRechargingAtHome` ab, lässt manuelles `RETREAT` & Prio-5-Notfallrückzug intakt | `[IMPLEMENTED v1.7-P3 / Stufe 3]` | P3 / Stufe 3 | `03` §3 |
| `Bug #14` | Explosionen & Rauch skaliert nach Bot-Größe (`(radius/0.55)^1.35`) | `[IMPLEMENTED v1.7-P2]` | P2 | `01A` §7, `02` §7, `07` §5 |
| `Bug #15` | `TILE.WALL`/Normalwände = Einschussloch; `TILE.CORE_WALL`/`reflectsBallistic` = `1x` Abpraller (`skipDecal:true`) | `[IMPLEMENTED v1.7-P2]` | P2 | `02` §6.1/§7, `03` §2 |
| `Bug #16` | Live-Ziel-Fadenkreuz (Rot `<=1Hz` treffbar / Gelb-Orange `>maxRange` + Distanz) | `[IMPLEMENTED v1.7-P4]` | P4 | `03` §1.3, `05A` §2, `08` §5 |
| `DEBT-POSS` | Entflechtung `possession.js:879 updateAutonomousBots()` ↔ `botManager.js` (Doppel-KI entfernt; `possession.js` 1534->690 Zeilen, `botManager.js` alleiniger KI-/Locomotion-Owner) | `[IMPLEMENTED Stufe 3]` | Stufe 3 | `00` §6, `03` §3, `04` §5, `BUILD_STATUS` |
| `SYNC-b4391ac` | `spotter_drone` erhält `POINT_DEFENSE_LASER`; `DEFAULT_CHIP_CONFIGS` Fixes (`aegis`, `awacs_rover`, `juggernaut`, `siege_tank`); `9` Audio-Keys (`120->129`); `200x200`-Cap; `endless_survival` `4s`-Wave; `F11` Audio-Recovery & `stopFlowMusicVoices()` | `[IMPLEMENTED b4391ac]` | P2–P4 | `01A`, `01B`, `01C`, `05A`, `06`, `08` |
| `OPT-BC20` | Option: Bootcamp auf `20–30` langsam ansteigende Level erweitern | `[PLANNED P7]` *(Option)* | P7 | `06` §2, `ROADMAP` |
| `STAGE-3-AUDIT` | Stufe-3-Audit-Fixes: `MODE_WAVE_SPAWN`-Listener (`spawnWaveBots`), B2/B5 (`player:hit`/`combat:miss`/`notifyDamaged` für KI/Mörser/Item/Crash), Bug #13 Fix, `heavy_mortar_walker` `resolveMortarDeploy`/`rangeMultiplier=1.9`, `juggernaut` `A_OVERLOAD` (1.5s/120DMG/6m/Breach) + widerspruchsfreie P5..P1-Chips, `unitGalleryModal` (`CARGO_DRONE` 60 HP + 18 valide Audio-Keys), `playerController` `checkLineOfSight`/`blocksLos`, `crashingDrones` Reset/`CARGO_DRONE`/Wrack am Aufschlagpunkt, Hygiene (`chipEditor`/`modeManager`/Header `129 Keys`), `botManager.init` `activeBus`-Fix, `DEBT-POSS` abgeschlossen, `tests/stage3AuditFixes.test.js` (10/10) + Zero-Loss-Spec-Sync | `[IMPLEMENTED Stufe 3]` | Stufe 3 | `00`, `01B`, `01C`, `02`, `03`, `04`, `05A`, `06` |
| `PRE-P5-P1` | PRE-P5-Welle Paket 1 (`v1.9-p1`): 6 offline `.woff2`-Fonts (`Orbitron`/`Chakra Petch`/`Rajdhani`/`Share Tech Mono`, Umlaute `ÄÖÜ`) + global fett/GROSSBUCHSTABEN (`theme.css`, JSON/Code-Schutz), deckender `#05080d`-Grund unter allen `.tw-badge.*` & HUD-Overlays, Chip-Editor (Zeilen-Hover-Tooltips + `tooltipManager` Live-Refresh, `SENSOR→BEDINGUNG→AKTION/FUNK`-Filter, `analyzeChipStack` 0 Fehler auf 17 Default-Chassis, `getChipErrorSolution`, LIFO `[X]`, `[? CHIP EXPLAIN]`), Live-Galerie (`{ team }` Teamfarben-Fix, `hideSearchlightCone`, `hoverHeight:0`, `Box3`-Auto-Framing, Live-Animation, echte `muzzleAnchors[]` inkl. Doppelrohr-Wechsel, erweiterte Info-Karte), PvP `2–6 SPIELER` & alle 9 `ONLINE_LOBBY_FORMATS`, Seed-Feld `Karten-Seed (Layout-Nr.)` + `[ZUFALL]`, Bot-Zähler in allen Szenarien & Multi-Team, Testmodus `[FELD LEEREN (ALLE BOTS)]` (`clearWrecks`/`clearProjectiles`/`clearField`), `[F1]` Spickzettel (`Q/X/H/G`, `F+1..8`, `J`, `MITTELKLICK`), `tests/preP5Paket1.test.js` (27 Suiten, `130/130 PASS`) | `[IMPLEMENTED v1.9-p1]` | PRE-P5-P1 | `05A`, `05B`, `06`, `07`, `08`, `SPEC_INDEX` |
| `PRE-P5-P1B` | PRE-P5-Welle Paket 1B (`v1.9-p1b`, 16 Punkte): `#1` `resetProfile(true, token)`, `#2` Quests-Titel ohne Zähler (`QUESTS // TACTICAL_CONTRACTS`), `#4` `#tw-formation-hud` in `.tw-hud-bl` über Bot-Info, `#10` Menü-Audio Unlock/Placeholder-Race-Fix + `stopVoice()` (inkl. `virtualHandle`)/`stopKey()` (`129 Keys`), `#11` Start-Footer viewport-sicher (`min-height:0; overflow:hidden; flex-shrink:0`), `#12` Chip-Editor `[STANDARD]` (`resetBotChipsToDefaults`), `#13` `data-tip-ignore` auf `?` + `tooltipManager.hide()`, `#14` Chip-Preview `Box3`-Auto-Framing + Live-Anim, `#16` `muzzle_SMG` `-0.575` / `scout` `[0.28, 0.765, -0.754]` / `muzzleGeo.translate(0,0,0.30)`, `#17` Live-Galerie `2×9` links + freie Bühne + Info unten (`9x2` oben/Overlay `[SUPERSEDED]`), `#18` Galerie `pixelRatio<=1.5`/`ResizeObserver`/zügige Anim+Orbit+Zoom/Hintergrund-Pause, `#20` `mortar` nach vorn (`-0.62 rad`, Muzzle `[0.18, 1.842, -0.495]`), `#21` `engi` Unterbau+Achsen+Kragen+`12` Ketten-Glieder/Stollenräder + `mole_sapper` `12` Ketten-Glieder + `mule`/`awacs_rover` Differential-Räder, `#22` Galerie-Schuss-Sound nicht-loopend (`CARGO_DRONE` stumm/`soundKey:null`) + `stopPreviewSound()`, `#25` zentrierter Arena-Überflug (`computeMenuFlyoverCameraPose`, `abortBattle` behält Arena), `#26` Mörser-Projektil `team` + teamfarbene Beacons/Warnringe/Preview (`getTeamColor`), `tests/preP5Paket1b.test.js` (`28` Suiten / `139/139 PASS`) | `[IMPLEMENTED v1.9-p1b]` | PRE-P5-P1B | `01C`, `02`, `05A`, `07`, `08`, `SPEC_INDEX` |
| `PRE-P5-P1C` | PRE-P5-Welle Paket 1C (`v1.9-p1c`, Optik-, 3D- & UI-Nachschliff — 6 Punkte): (1) abgerundete Kettengehäuse (`createRoundedTrackHousingGeometry`, `tw_track_housing`) + Tangenten-Fix (`+a`/`Math.PI+a`) + bündige Kettenglieder für `siege_tank` (`18`), `engi` (`12`) & `mole_sapper` (`12`), (2) `mole_sapper`-Bohrkegel bündig ans Chassis inkl. Buchse, `tw_mole_drill_flange` & überlappendem Antriebsring (`muzzle_mole_sapper` `[0, 0.40, -1.11]`), (3) `juggernaut` Zwillings-Minigun (`leftBarrelPivot`, `minigunBarrelPivotLeft`, `muzzle_juggernaut_L/R`, weicher Auslauf, alternierend ohne DPS-Verdopplung), (4) Sniper (`ghost`) Schulter-Anschlag (`sniperAimBlend`, `±1.08 rad`, `sniperAimPrep >= 0.26s`, `sniperHoldTimer 0.35s`, `ghostHeadRoll`, Galerie-Sequenz), (5) Mörser-Warnkreis kombiniert (`impactWarnSec=1.2s`, `0.5s` `[SUPERSEDED]`, äußerer Teamfarb-Ring + innerer `<=1Hz`-pulsierender roter `#ff1744`-Ring in `glowPool.eventMarkers`), (6) Chip-Editor ohne `ALLE` (`CHIP_CATEGORY_ORDER`, max. `1` `AKTION` + `1` `FUNK`, nur einfügbare Kategorien, `0` Tabs bis `[X]`) + Hauptmenü ohne `LIVE-3D-HANGAR · TROPHY_CABINET`, `LIVE-ARENA-ÜBERFLUG // EINSATZBEREIT`, `[Strg+E · F4 Umwelt]` & `v1.5`-Badge (`[SUPERSEDED]`), `tests/preP5Paket1c.test.js` (`29` Suiten / `145/145 PASS`) | `[IMPLEMENTED v1.9-p1c]` | PRE-P5-P1C | `01A`, `02`, `03`, `05A`, `07`, `08`, `SPEC_INDEX` |
| `PRE-P5-P2A` | PRE-P5-Welle Paket 2A (`v1.9-p2a`, Gameplay-Kernfixes — 4 Punkte): `#3` Endloswelle (`waveIntermissionSec:0`, eigener Zweig ohne Welle-1-`VICTORY`, `MODE_WAVE_CLEARED`, `MODE_EXTRACT_PROMPT`, `#tw-extract-push-modal` / `#tw-extract-btn` / `#tw-push-btn`, `EXTRACT` emittiert `MODE_MATCH_ENDED`, plus `horde_bastion`-`INTERMISSION`-Guard gegen W2..W5-Kaskade), `#6` Drohnen-LMB-Direktsprung in **allen** Modi (laufend & pausiert; `pickDroneAimedOwnBot` mit Winkelkegel `coneTan=0.042` & fliegenden Drohnen, `worldRenderer.getCameraRay()`/`getPointerRay()`, `setDroneMode(false, { targetBotId })` leert `fire`-Input, `combatHud.js`-Hinweise), `#23` Spieler-Mörser-Zielbegrenzung (`isPointInsidePlayableArena`, `getMortarSurfaceY`, `clampMortarTargetToArena` für Rechteck-/Hex-Arena, `hexVoidMask`, Wind-Drift & Streuung; Hausdächer `y=3.0` treffbar, Unter-Decke bleibt blockiert), `#24` Auto-Reload bei leerem Magazin + Reserve für Spieler **und alle KI-Bots (inkl. `scout`)** (`fireWeapon` + `maybeAutoReload` in `updateBotWeapons` + proaktiv in `botManager.js`, Reload-SFX nur Spieler, manuelles `[R]` & `EMERGENCY_PISTOL` erhalten), `tests/preP5Paket2a.test.js` (`30` Suiten / `149/149 PASS`) | `[IMPLEMENTED v1.9-p2a]` | PRE-P5-P2A | `01A`, `03`, `06`, `SPEC_INDEX` |
| `PRE-P5-P2B` | PRE-P5-Welle Paket 2B (`v1.9-p2b`, Home-Zone, KI & Kampf-Logik): `#8` Home-Regen-Reset nach Rückkehr, `#9/#15` symmetrische große Blau+Rot Home-Zonen + Spieler-Regen/Munition (`80%`) + tiefes Einsortieren gegen Stau + KI-Panzer nur in eigener Home-Zone (`3s` Beschuss-Pause), `#5` Engstellen-Ausweichmanöver Ägis/Scout + globale Stuck-/Umweg-Suche an Wänden für **alle Bots & alle Aktionen** (inkl. `siege_tank` in Home-Zone & Rückweg), `#7` KI-Dauerfeuer/MG-Magazinleerung (Option A beschlossen: sofort mit moderater KI-Streuung), `#19` Ägis-Schild-Haltbarkeit (`150` Schild-HP beschlossen), **`#28` Ketten-/Rad-Projektion (`dot(deltaPos, forward)` — rückwärts beim Wegdrücken = Ketten rückwärts, seitlich = still, Deckelung `<=1.15×` Speed) + `dt`-skalierte Separation (statt fix `0.28 m/Tick`) + massengewichtetes Ausweichen + tangentialer Rechts-Fluss & Vorfahrtsregel** | `[PLANNED v1.9-p2b]` | PRE-P5-P2B | `01A`, `03`, `04`, `07`, `ROADMAP` |
| `PRE-P5-UI` | Sci-Fi Glass/Bezel UI-Design-Tokens & Hauptmenü-Redesign (`v1.9-ui`, `0` FPS-Verlust): abgeschrägte dunkle Glas-Panels (`clip-path`/SVG, `backdrop-filter`), Stahl-Bezel, Top-Pill-Statusbar (`SCRAP`/`POWER-SCORE`/`BRACKET`/`RATING`), 5 matte Stahl-Buttons + glühender Primär-CTA, schlanke Fußleiste; Branding bleibt **`TACTICAL WARFARE`**; Hauptmenü-Hintergrund **wählbar zwischen Live-Arena-Überflug (Default) & 3D-Hangar** (`setHangarMode`); Grundlage für alle späteren UIs (`v1.9-p3`, P5, P7) | `[PLANNED v1.9-ui]` | PRE-P5-UI | `05A` §10, `08` §10, `ROADMAP` |
| `PRE-P5-AUDIO` | Räumliches Audio & Mixing (`v1.9-audio`, Notebook-sicher): `SPATIAL_AUDIO_CONFIG` + `updateListener({ x, y, z, yaw, mode })`, Hörkreise (Schritte `0–14 m` max `3`, Motoren/Drohnen `0–22 m` max `2`, Schüsse `0–45 m`, Explosionen `0–95+ m` max `4`), Drohnen-Mix (Schritte/Motoren aus, Schüsse `~45–60 %`, Explosionen `~70 %`), `StereoPannerNode` + Distanz-`lowpass` (`18 kHz -> 3.5 kHz -> 650–900 Hz`), Cull *vor* Play/Decode, globales SFX-Cap `~20–24`, Explosions-Delay (`<=0.22 s`), kurzes Ducking (`-6 dB`/`0.4 s`), Micro-Pitch (`±5 %`), Schritt-Cooldown (`0.35–0.5 s`), opt. Wand-Dämpfung (`LOS`); **`+5` neue Keys (`129 -> 134`, alle mit `synth`-Fallback, Ego-only `< 1 Hz`)**: `low_hp_vent`, `low_hp_pulse`, `low_hp_servo_glitch`, `hit_armor_heavy`, `hit_explosion_muffle` | `[PLANNED v1.9-audio]` | PRE-P5-AUDIO | `01C` §6.6, `ROADMAP` |
| `PRE-P5-GFX1` | Grafik-, Bot-, Wetter- & Deko-Paket 1 (`v1.9-gfx1`, Notebook-/iGPU-sicher): Neuer **`ENHANCED`**-Preset (`GRAPHICS_PRESETS`) + `detailLevel: 0|1` (Übergangs-Kragen/Fasen an 90°-Stößen, größere Rest-`BoxGeometry` angefast, `bevelSegments: 1` bleibt!), prozedurale Bot-Detail-Basis (Platten/Kragen/Edge-Wear-Texturen, `.glb`-Pfad bleibt offen!), `STANDARD` bleibt 60-FPS-Notebook-Basis + kostenlose Textur-/Sockel-Kontaktschatten/Fill-Light-Politur, **Wetter-Sprites (1 Draw-Call)** statt Boxen (Schneeflocken `BLIZZARD`/`WINTER`, weiche Nebelschwaden `DENSE_FOG`, Staub `SANDSTORM`, Funken `ION_STORM`, feiner Regen), vorgezogene **`D1–D4`** (Bodenpfeile, Warnschilder, Sektor-Nummern, Gefahrenstreifen, hängende Wandkabel, Rohre, Comic-Wandlampen `<=1 Hz` + Fake-Lichtkegel, Ketten-/Ölspuren max `200`, sparsame Dampf-/Staubschwaden), **Live-Umschaltung in `setGraphicsOptions()`** (`weatherPool`, `toneMapping`, `unitBuilders`/`propBuilders` `detailLevel` nachrüsten; `antialias` = Reload-Ausnahme) | `[PLANNED v1.9-gfx1]` | PRE-P5-GFX1 | `02` §2/§11, `07` §5/§11, `ROADMAP` |
| `PRE-P5-P3` | PRE-P5-Welle Paket 3 (`v1.9-p3`): `#27` Granaten-Erweiterung (Bot-Zuordnung vorher mit User abstimmen), vollständiger 62-Chip-Explain-Guide + Rest-Feinschliff (im `v1.9-ui`-Look) | `[PLANNED v1.9-p3]` | PRE-P5-P3 | `01A`, `01B`, `05A`, `ROADMAP` |
| `P5-HIT-IMPACT` | `HIT_IMPACT_CONFIG` (`Phase 5`, neben `Kritik #9`): visuelles Federungs-Wackeln (`hitRock`, `0` Kollisions-Risiko, schwere `4–7°`), kaliber-/masseabhängiger Pushback (`<= 1.0 m/s`, SMG/MG `0 m`, Wand-Clamp), Heavy-Hit-Stagger (`dmg>=18–20%` oder schwere Waffe, `staggerImmuneSec 2.0–2.5 s`: `fireCd +0.35–0.55 s`, `reloadTimer +0.30–0.45 s` ohne Reset auf `0`, opt. Suppression-`+spread`), Ego-Kamera-Kick (`~1–2°`), größerer `#tw-damage-dir`-Bogen (`~220 px`) + Richtungs-Randglow + `<15% HP` statische Scanline | `[PLANNED P5]` | P5 | `01A` §7.4, `05A` §10, `ROADMAP` |
| `POST-P5-GFX2` | High-End GPU-Grafikpaket (`v1.9-gfx2`, `HIGH` & `ULTRA`, nach Phase 5): **`HIGH`** echte Kamera-nahe ShadowMap (`1024–2048px`), PBR Normal/Roughness `256px`, Regen-Spritzringe + nasse Glanzflächen, Wetter `600–800`; **`ULTRA`** `detailLevel: 2` (`bevelSegments: 2`, Zylinder `12–16` Segmente, Hydraulik/Schulter-Pods/`engi`-Dreiecksketten), **`IBL/PMREM` (`RoomEnvironment`)**, **additive God-Rays + Hallennebel**, **kühl/warme Farb-Dramaturgie**, **`PCFSoftShadowMap` (`2048–4096px`)**, `512px` PBR Normal/Roughness/AO, **gepoolte echte `SpotLight`s (`4–8` nächste Nacht-Wandlampen)**, `1200–2500` Schneeflocken (Tiefenstaffelung), Pfützen-Spiegelung, dichte `D4`-Volumenschwaden, `ION_STORM`-Lichtbögen, `EffectComposer` + dezentes **Epilepsie-capped Bloom** + ACES Tone Mapping + leichtes SSAO; **optionaler Comic-Outline-Toggle** (Default `AN` auf `STANDARD`/`ENHANCED`, Default **`AUS`** auf `HIGH`/`ULTRA`); **ohne Hardware-Sperre** (optionaler Hinweis `starke GPU empfohlen`, live umschaltbar via `setGraphicsOptions()`) | `[PLANNED v1.9-gfx2]` | POST-P5-GFX2 | `02` §11, `05A` §10, `07` §11, `ROADMAP` |
| `HYGIENE-01D` | Optionaler Zero-Loss-Split `01C_SPEC_WORLD_META_UI_AUDIO.md` (`178` Zeilen) → `01C` (Umwelt/Ökonomie/Meta/Trophäen/Ränge) + `01D_SPEC_AUDIO_AND_KEYBINDS.md` (`129` Audio-Keys & Keybinds) nach Muster `05A/05B` | `[PLANNED — optional, docs/]` | Hygiene | `01C`, `01D`, `SPEC_INDEX`, `ROADMAP` |
| `HYGIENE-CODEMAP` | Funktions-Anker (`CODE-MAP`, keine Zeilennummern) für die 5 größten JS-Dateien (`worldRenderer`, `unitBuilders`, `ui`, `chipEditor`, `botManager`) | `[IMPLEMENTED docs]` | Hygiene | `SPEC_INDEX` §3.1 |
| `HYGIENE-CHECKLIST` | Kompakte 5-Zeilen-Doku-Checkliste als separater Mini-Schritt nach `npm test && npm run build` (nur geänderte Dateien anfassen) | `[IMPLEMENTED docs]` | Hygiene | `ROADMAP_PROGRESS` |
| `MANUAL-HTML` | Offline-HTML-Handbuch (**Trigger: *„erstelle Handbuch“***): `scripts/buildManual.mjs` (`npm run build:manual`) liest live aus `src/config/*.js` (18 Chassis, 20 Waffen, 62 Chips, 17 `DEFAULT_CHIP_CONFIGS`, Keybinds, Modi, Grafikstufen) → `docs/manual/TACTICAL_WARFARE_HANDBUCH.html` (TOC, Suche, Filter, Dark-Mode, Print-PDF) + `docs/manual/chapters/01..08.md` (Synergie mit `#tw-chip-explain-modal` aus `v1.9-p3`) | `[PLANNED — auf Abruf]` | Nach `v1.9-p3` / Release | `ROADMAP_PROGRESS` |
