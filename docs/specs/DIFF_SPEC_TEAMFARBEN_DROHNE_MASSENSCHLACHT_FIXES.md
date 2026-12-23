# DIFF_SPEC_AI — Teamfarben, Bot-Grafik, Einschusslöcher, Drohnen-Leitstand, Groß-Arenen & Modal/Spawn-Fixes

**Scope:** Komprimierte AI-Referenz (Delta zu `00`–`06_SPEC` & `DIFF_SPEC_GRAFIK_ROBOTER_RADAR_SQUAD`).  
**Status:** Implementiert & verifiziert (`87/87` Tests PASS, `vite build` PASS).

---

## 1. Bot-Grafik & Teamfarben (`unitBuilders.js`, `textureAtlas.js`)
- **Problem behoben:** Beide Teams teilten hellblaue Panzerung (`#7EC8F2`) wie die Arena-Wände (`#78C2ED`).
- **Armor-Detail-Textur (`textureAtlas.js`):** Neutrales Hellgrau `#eef2f6` (headless RGB `238,242,246`), damit `MeshLambertMaterial`-Multiplikation sowohl Dunkelblau als auch Karmesinrot sauber darstellt.
- **Material-Slots (`createUnitMaterials`):** Neu `vestMat` (`vestHex`) + `visorHex` zusätzlich zu `armorMat` (`baseHex`), `armorHighlightMat` (`highlightHex`), `accentMat` (`accentHex`), `coreMat`. `standard`-Preset nutzt strikt `MeshLambertMaterial` + `MeshBasicMaterial`.
  - **`TEAM_BLUE` (Eigene):** `ARMOR_SLATE_HEX = '#1A3A63'`, `ALLY_VEST_HEX = '#132C4E'`, `ARMOR_HIGHLIGHT_HEX = '#2B5B94'`, `visorHex = '#00E5FF'` (bei Standard-Palette).
  - **`TEAM_RED` (Gegner):** `ENEMY_ARMOR_BASE_HEX = '#26384F'` (Gliedmaßen/Unterbau), `ENEMY_VEST_HEX = '#C9242B'` (Torso/Brustpanzer/Carapace/Oberbau), `ENEMY_HIGHLIGHT_HEX = '#D93036'` (Helm/Kabine/Turm).
  - **Colorblind-Schutz:** Bei aktiven Colorblind-Paletten (`DEUTERANOPIA`/`PROTANOPIA`/`TRITANOPIA`) greifen `vestHex`/`highlightHex`/`visorHex` auf `accentHex` der aktiven Palette zurück.
- **Bauteil-Mapping (alle 18 Chassis):** Humanoide (`scout`, `hunter`, `aegis`, `mortar`, `engi`, `ghost`, `juggernaut`) tragen `vestMat` auf dem Torso; `mine_dog`/`leech` auf dem Carapace; `mule`/`mole_sapper`/Drohnen auf dem Mittelrumpf; Fahrzeuge (`awacs_rover`, `heavy_mortar_walker`, `light_apc`, `siege_tank`) tragen `armorMat` unten und `vestMat`/`armorHighlightMat` oben/auf dem Turm.
- **Animation/Hit-Flash (`updateUnitAnimation`):** Ghost-Cloak (`opacity: 0.25`) schließt `vestMat` ein. Hit-Flash-Reset stellt `mats.vestHex`, `mats.highlightHex` und `mats.visorHex` teamkorrekt wieder her (kein hardcoded `ARMOR_HIGHLIGHT_HEX`).

## 2. Wand-Einschusslöcher (`textureAtlas.js`, `worldRenderer.js`, `weapons.js`)
- **Problem behoben:** Texturlose `PlaneGeometry` mit `#141414` erzeugte schwarze Quadrate.
- **Textur (`buildBulletHoleTexture`):** 128px RGBA-Canvas (plus `DataTexture`-Fallback headless) mit alpha-0-Rand, weichem Schmauchhof, 8 radialen Rissen, 3D-Bevel-Kraterrand (helle Abplatzkante unten rechts, dunkler Überhang oben links) und dunklem Kern.
- **Renderer (`worldRenderer.js`):** `decalGeo = PlaneGeometry(0.36, 0.36)`, `decalMat` mit `map: activeAtlas.getBulletHoleTexture()`, `alphaTest: 0.02`, Instanz-Defaultfarbe `#ffffff`, zufälliger In-Plane-`roll` via `_rollQuat`.
- **Waffen (`weapons.js`):** Kontrasterhaltende Tints (`#ffffff`, Ricochet `#78f2ff`, Railgun `#ffcc88`) und waffenabhängige Skalierung.

## 3. Possession-Reset & Leitstand/Drohnen-Modus (`possession.js`, `playerController.js`, `combatHud.js`, `main.js`, `index.html`)
- **Bugfix `DEFEATED`-Lockout:** `possessionController.resetSlots()` setzt `defeated`/`phase` bei jedem `loadArenaById` zurück; `clearDefeated(0)` entsperrt bei Test-Respawn eigener Bots.
- **Spectator-State (`possession.js`):** `setSpectatorMode(flag, slot)`, `isSpectating(slot)`. Bei Bot-Tod im Spectator-Modus kein `EJECTING`/`REBOOTING`-Hijack. `switchTo()` beendet Spectator-Modus automatisch.
- **Drohnen-Kamera (`playerController.js`):**
  - Toggle über HUD-Button `#tw-btn-commander-mode` (SVG-Icon wechselt zwischen Auge/Leitstand und Roboter-Kopf), Hotkey `C`, oder Start-Checkbox (`startAsSpectator` in Testmodus & Pre-Battle-Prep).
  - **Flug:** Maus schwenkt Zielkreuz; **LMB** (oder `W`) fliegt exakt entlang `aimDirFromYawPitch(yaw, pitch)` inkl. Steigen/Sinken; **RMB** (oder `S`) rückwärts; `A`/`D` strafe; `Shift` Boost.
  - **Grenzen (`clampDronePosition`):** Höhe `[0.8 m, 10.0 m]` (`DRONE_MAX_Y = 10.0`), horizontal Arena-Umriss `+ 8.0 m` (`DRONE_BORDER_MARGIN`, Rechteck & Hex).
  - **Einfrieren (`Space`):** `setDroneFrozen(!droneFrozen)` setzt `simDt = 0` in `main.js`, während `playerController.update(..., { realDt: dt })` die Drohne weiter flüssig bewegt.
  - **`[T] Top-Down`** bleibt in Roboter- und Drohnenmodus parallel nutzbar.

## 4. Groß-Arenen, breite Türen, Sackgassen-Freiheit & Spawning (`arenaRegistry.js`, `mazeGenerator.js`, `spawnUtils.js`, `arenaTestPanel.js`)
- **Türen:** `bunker_courtyard` N/S-Bunkertüren von 2 auf **4 Tiles** (`x=18..21`) verbreitert; `mazeGenerator` öffnet 3–4 Tiles breite Portale an allen 4 Bunker-Seiten.
- **Groß-Arenen (`width >= 90`):** Sektor-basierte Verteilung für bis zu `72` Blöcke (`blockPad = 5`), `260` `LOW_WALL`-Segmente, `24` Säulen, `48` Kisten, bis zu `4` Pedestals. (`width < 90` bleibt exakt innerhalb `3..5` Blöcke / `10..15` Cover für `arenaGenerator.test.js`.)
- **Sackgassen-Pass:** `mazeGenerator` öffnet innere 3-Wand-Sackgassen zu `TILE.FLOOR`, ohne Außenwände oder `hexVoidMask`-Nachbarn zu berühren.
- **Kollisionsfreies Spawning (`spawnUtils.js`):** `computeReachableMask`, `isSpawnSpotClear`, `findClearSpawnNear`, `findRandomClearSpawn`, `findHomeSpawn` prüfen 2D-BFS-Erreichbarkeit, vollen Chassis-Radius (z. B. `siege_tank` `1.35 m`), `hexVoidMask` und Bot-Abstand.
- **Test-Panel (`Strg + E`):** Eigene Einheiten (Blau) mit `random`, Anzahl `1–50`, `Zufällig`, `Home-Punkt`, `+ Bei mir`, `+ Auf (X,Z)`, `Alle je 1x`, `Alle eigenen entfernen`; Gegner (Rot) + `Gegner-Home`; **MASSENSCHLACHT** (`5v5`–`100v100`, `random`/`home`, Checkbox `Feld vorher leeren` default AN).

## 5. UI-Quests, Modale & `Escape`-Kette (`ui.js`, `theme.css`, `playerController.js`, `main.js`)
- **Quests (`TACTICAL_CONTRACTS`):** `.tw-start-hero` auf `max-height: calc(100vh - 116px)` begrenzt; Verträge in `.tw-contracts-scroll` (alle offenen Verträge ohne `.slice(0,4)`). Eingelöste (`c.claimed`) werden ausgeblendet.
- **PointerLock & `Escape` (Option 5.B):**
  - `hasBlockingModalOpen()` + `releasePointerLockProgrammatically()` geben die Maus bei Victory/Defeat, Settings, Codex, Test-Panel, TAB-Visier, QuickChat und Re-Boot sofort frei, ohne den Pause-Dialog auszulösen.
  - Manuelles `Escape` bei aktivem PointerLock triggert `onUserPointerUnlock` → öffnet im Gefecht direkt das Pause-Menü.
  - Einheitliche `Escape`-Priorität: Post-Match → Codex → Settings → Test-Panel → TAB-Visier → QuickChat → Stats-Console → Ebene 2 → Startscreen → Ebene 3 Pause.
