/**
 * TACTICAL WARFARE (v1.4-final) — 3-Level Navigation & UI Orchestrator (P3)
 * Source: docs/specs/05_SPEC_UI_EDITORS_REPLAY.md §2
 * - Level 1: Startscreen (Live 3D Hangar, Top Status Bar, EXACT 5 Main Buttons, Onboarding, Corner Tools)
 * - Level 2: Kampf-Zentrale (Step A: 10 Mode Tiles, Step B: 3-Column Pre-Battle-Prep)
 * - Level 3: In-Game HUD + TAB-Taktik-Visier + V-Quick-Chat + F1-Spickzettel + ESC-Pause + FPS Counter
 */

import {
  BRANDING,
  COMMANDER_RANKS_TABLE,
  QUICK_CHAT_CATALOG,
  TRAINING_FOCUS_TEMPLATES,
  TROPHY_CABINET_MILESTONES,
  calculatePowerScore,
  getPowerBracket,
} from '../config/balanceConfig.js';
import { AI_DOCTRINES } from '../gameplay/botManager.js';
import { editorSystem } from '../tools/editor.js';
import { fieldManualModal } from './fieldManualModal.js';
import { minimap } from './minimap.js';
import { settingsModal } from './settingsModal.js';
import { tooltipManager } from './tooltipManager.js';
import { workshopView } from './workshopView.js';

export const MAIN_NAV_BUTTONS = Object.freeze([
  { id: 'battle_hub', label: 'EINSATZ STARTEN', primary: true },
  { id: 'workshop', label: 'WERKSTATT & SQUAD', primary: false },
  { id: 'editors', label: 'ARENA- & SEKTOR-EDITOR', primary: false },
  { id: 'lab', label: 'LABOR & ANALYSE', primary: false },
  { id: 'import_export', label: 'IMPORT / EXPORT (JSON)', primary: false },
]);

const MODE_TILES = [
  { id: 'solo_std', title: 'Solo-Run (Standard)', desc: 'Klassisches Squad-Gefecht gegen KI-Doktrinen.' },
  { id: 'solo_large', title: 'Solo-Run (Groß)', desc: 'Erweiterte 100x100 Arena mit Fahrzeug-Korridoren.' },
  { id: 'squad_vs_squad', title: 'Squad vs Squad', desc: 'Symmetrisches 6v6 Taktik-Duell.' },
  { id: 'mass_warfare', title: BRANDING.MASS_WARFARE_MODE_LABEL, desc: 'Staggered 50v50 Großschlacht mit Web Worker.' },
  { id: 'missions_coop', title: 'Einsatz-Missionen & Wellen (Solo / 2P-Koop)', desc: 'Taktische Aufträge & Koop-Wellen.' },
  { id: 'endless_siege', title: 'Endlose Belagerung', desc: 'Steigende Wellen mit SURVIVAL_GHOST_PACEMAKER.' },
  { id: 'online_lobby', title: 'Online-Lobby (Host / Beitreten)', desc: '6-stelliger Raum-Code, WebRTC & WEGO.' },
  { id: 'league', title: 'Liga', desc: 'Gewertete Brackets & Saison-Rangliste.' },
  { id: 'training_gen', title: 'Trainings-Generator', desc: 'Dynamisches Trainings-Szenario nach Fokus & Seed.' },
  { id: 'custom_campaign', title: 'Custom / Herausforderungen / Mini-Kampagnen', desc: 'Eigene .arena.json & .campaign.json.' },
];

export function createUiManager() {
  let shellEl = null;
  let fpsEl = null;
  let visorEl = null;
  let quickChatEl = null;
  let spickEl = null;
  let metricsEl = null;
  let envEl = null;
  let radioEl = null;

  let currentLevel = 1; // 1 = Start, 2 = Hub/Subscreen, 3 = In-Game
  let currentSubScreen = 'start'; // start | battle_hub | prep | workshop | editors | lab | import_export
  let selectedMode = 'solo_std';
  let intelDecrypted = false;
  let quickChatOpen = false;
  let spickOpen = false;
  let tabVisorOpen = false;
  let hangarPhotoMode = false;
  let fpsAccum = 0;
  let fpsFrames = 0;
  let currentFps = 60;
  let ctxRef = {};
  let initialized = false;

  function getMeta() {
    return ctxRef.state?.getSlice?.('meta') ?? {};
  }

  function computeSquadPower(meta) {
    const roster = meta.squadState?.roster ?? [];
    if (roster.length === 0) return 450;
    return roster.slice(0, 6).reduce(
      (sum, b) => sum + calculatePowerScore({ chassisId: b.chassisId ?? 'scout', weaponUpgradeLv: b.weaponLv ?? 1 }),
      0,
    );
  }

  function renderTopBar() {
    if (!shellEl) return;
    const bar = shellEl.querySelector('#tw-topbar');
    if (!bar) return;
    const meta = getMeta();
    const id = meta.commanderIdentity ?? {};
    const prof = meta.commanderProfile ?? {};
    const sq = meta.squadState ?? {};
    const audio = meta.userSettings?.audio ?? {};
    const rank = COMMANDER_RANKS_TABLE.find((r) => r.id === (prof.rankId ?? 1)) ?? COMMANDER_RANKS_TABLE[0];
    const power = computeSquadPower(meta);
    const bracket = getPowerBracket(power);
    const emb = sq.squadEmblem ?? { symbol: 'blitz', primaryColor: '#2979FF', secondaryColor: '#FFD600' };

    bar.innerHTML = `
      <div class="tw-topbar-group">
        <button type="button" class="tw-callsign-btn" id="tw-top-callsign" title="Rufname editieren">
          <span class="tw-emblem-mini" style="border-color:${emb.primaryColor};color:${emb.secondaryColor};">
            <svg class="tw-icon"><use href="/icons/chips-sprite.svg#${emb.symbol ?? 'blitz'}"></use></svg>
          </span>
          <strong>${id.callsign ?? 'Commander'}${id.friendTag ?? '#0000'}</strong>
        </button>
        <span class="tw-badge is-mark">Rang ${rank?.id ?? 1}: ${rank?.name ?? 'Rekrut'}</span>
        <span class="tw-badge is-ok">Scrap: ${sq.scrap ?? 0}</span>
        <span class="tw-badge is-info">Power: ${power} (${bracket})</span>
        <span class="tw-badge">Rating: ${sq.arenaRating ?? 1000}</span>
      </div>
      <div class="tw-topbar-group">
        <label>M <input type="range" min="0" max="1" step="0.1" value="${audio.master ?? 0.8}" data-top-audio="master" style="width:48px;" /></label>
        <label>SFX <input type="range" min="0" max="1" step="0.1" value="${audio.sfx ?? 0.9}" data-top-audio="sfx" style="width:48px;" /></label>
        <label>MUS <input type="range" min="0" max="1" step="0.1" value="${audio.music ?? 0.6}" data-top-audio="music" style="width:48px;" /></label>
        <label>VOX <input type="range" min="0" max="1" step="0.1" value="${audio.voiceSynth ?? 0.8}" data-top-audio="voiceSynth" style="width:48px;" /></label>
        <button type="button" class="tw-btn" id="tw-top-mute">${audio.muted ? 'UNMUTE' : 'MUTE'}</button>
      </div>
    `;
  }

  function renderLevel1() {
    const startEl = shellEl?.querySelector('#tw-start-screen');
    if (!startEl) return;
    const meta = getMeta();
    const ob = meta.onboardingState ?? {};
    const doneCount = (ob.bootcampCompleted ?? []).filter(Boolean).length;
    const showBootcamp = !ob.bootcampSkipped && doneCount < 10;

    startEl.innerHTML = `
      <div class="tw-start-hero" ${hangarPhotoMode ? 'style="opacity:0.08;"' : ''}>
        <h1 class="tw-start-logo">${BRANDING.START_SCREEN_LOGO}</h1>
        <div class="tw-start-sub">${BRANDING.START_SCREEN_SUBLINE}</div>
        <nav class="tw-main-nav" aria-label="Hauptmenü">
          ${MAIN_NAV_BUTTONS.map((b) => `
            <button type="button" class="tw-nav-btn${b.primary ? ' is-primary' : ''}" data-main-nav="${b.id}">
              <span>${b.label}</span>
              <span>→</span>
            </button>
          `).join('')}
        </nav>
        ${showBootcamp ? `
          <div class="tw-onboarding-bar">
            <button type="button" class="tw-btn tw-btn-primary" id="tw-bootcamp-start">BOOTCAMP STARTEN (${doneCount + 1}/10)</button>
            <button type="button" class="tw-btn" id="tw-bootcamp-skip">Bootcamp überspringen</button>
          </div>
        ` : ''}
      </div>
      <div class="tw-start-footer">
        <div class="tw-hangar-caption">
          LIVE-3D-HANGAR · TROPHY_CABINET (${(meta.unlockedTrophies ?? []).length}/${TROPHY_CABINET_MILESTONES.length} Hologramme)
        </div>
        <div class="tw-corner-tools">
          <button type="button" class="tw-btn" id="tw-tool-settings" title="Einstellungen">⚙ Settings</button>
          <button type="button" class="tw-btn" id="tw-tool-manual" title="Feldhandbuch [Shift+F1]">[?]</button>
          <button type="button" class="tw-btn" id="tw-tool-photo">[KAMERA / SHOWCASE]</button>
          <button type="button" class="tw-btn" id="tw-tool-reload-sfx">Reload sounds</button>
        </div>
      </div>
    `;
  }

  function renderBattleHub(panelEl) {
    panelEl.innerHTML = `
      <div class="tw-panel-header">
        <div class="tw-panel-title">EBENE 2 — KAMPF-ZENTRALE (SCHRITT A: MODUSWAHL)</div>
        <button type="button" class="tw-btn" data-go-level="1">← Startbildschirm</button>
      </div>
      <div class="tw-mode-grid">
        ${MODE_TILES.map((m) => `
          <div class="tw-card is-clickable${selectedMode === m.id ? ' is-selected' : ''}" data-mode-tile="${m.id}">
            <div class="tw-card-title">${m.title}</div>
            <div class="tw-card-desc">${m.desc}</div>
          </div>
        `).join('')}
      </div>
      <div class="tw-card">
        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;">
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
            <strong>Trainings-Generator:</strong>
            <select class="tw-select" id="tw-train-focus">
              ${TRAINING_FOCUS_TEMPLATES.map((t) => `<option value="${t.id ?? t}">${t.label ?? t.id ?? t}</option>`).join('')}
            </select>
            <select class="tw-select" id="tw-train-size">
              <option value="40">40x40</option>
              <option value="60">60x60</option>
              <option value="80">80x80</option>
            </select>
            <input class="tw-input" id="tw-train-seed" value="1337" style="width:80px;" />
            <button type="button" class="tw-btn tw-btn-ok" id="tw-train-launch">Szenario generieren &amp; starten</button>
          </div>
          <button type="button" class="tw-btn tw-btn-primary" id="tw-goto-prep">Weiter zu Pre-Battle-Prep (Schritt B) →</button>
        </div>
      </div>
    `;
  }

  function renderPreBattlePrep(panelEl) {
    const meta = getMeta();
    const prof = meta.commanderProfile ?? {};
    const loadoutCount = (prof.rankId ?? 1) >= 6 ? 4 : 3;
    panelEl.innerHTML = `
      <div class="tw-panel-header">
        <div class="tw-panel-title">EBENE 2 — PRE-BATTLE-PREP (3 SPALTEN) · Modus: ${selectedMode}</div>
        <div style="display:flex;gap:8px;">
          <button type="button" class="tw-btn" id="tw-prep-back">← Modi</button>
          <button type="button" class="tw-btn tw-btn-primary" id="tw-prep-launch">EINSATZ JETZT STARTEN ▶</button>
        </div>
      </div>
      <div class="tw-grid-3">
        <!-- Left Column -->
        <div class="tw-card">
          <strong>LINKS: ARENA, WETTER &amp; INTEL</strong>
          <label>Arena-Wahl:
            <select class="tw-select" id="tw-prep-arena">
              <option value="bunker_courtyard">Bunker-Hof (40x40)</option>
              <option value="semi_default">Semi-Generator (50x50)</option>
              <option value="firing_range">Schießstand (30x30)</option>
            </select>
          </label>
          <div class="tw-badge is-info">3-Min Wetter-Ticker: Klar → Wind NO 1.2 → Dämmerung</div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;">
            <span class="tw-badge">ammoMultiplier: 1x</span>
            <span class="tw-badge">startHpScale: 100%</span>
          </div>
          <label>Gegner-Doktrin:
            <select class="tw-select" id="tw-prep-doctrine">
              ${Object.keys(AI_DOCTRINES).map((d) => `<option value="${d}">${d}</option>`).join('')}
            </select>
          </label>
          <button type="button" class="tw-btn tw-btn-primary" id="tw-prep-intel">INTEL_BRIEFING (15 Scrap)</button>
          ${intelDecrypted ? '<div class="tw-badge is-ok">INTEL: 1) Flanken-Sapper aktiv · 2) Jammer im Nordsektor</div>' : ''}
        </div>

        <!-- Middle Column -->
        <div class="tw-card">
          <strong>MITTE: AUFSTELLUNG &amp; GHOST-PATH (6.0s)</strong>
          <div class="tw-badge is-info">Tiefe Aufstellungszone (25–30%) · WING_LEFT / WING_RIGHT</div>
          <label>Schablone (4):
            <select class="tw-select" id="tw-prep-template">
              <option>Keil-Vormarsch</option>
              <option>Schildwall-Defensiv</option>
              <option>Zangenangriff</option>
              <option>Sniper-Overwatch</option>
            </select>
          </label>
          <label>formationRotation: <input type="range" min="0" max="360" value="0" /></label>
          <canvas id="tw-prep-minimap" width="240" height="180" style="border:1px solid var(--border);background:#090c10;"></canvas>
        </div>

        <!-- Right Column -->
        <div class="tw-card">
          <strong>RECHTS: SQUAD, LOADOUTS &amp; LOBBY</strong>
          <div>QUICK_DOCTRINE_LOADOUTS (${loadoutCount} Slots):</div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;">
            <button type="button" class="tw-btn">Tag</button>
            <button type="button" class="tw-btn">Nacht+Sturm</button>
            <button type="button" class="tw-btn">Anti-Panzer</button>
            ${loadoutCount > 3 ? '<button type="button" class="tw-btn">Rang-6 Slot</button>' : ''}
          </div>
          <label>Lobby-Steuerung:
            <select class="tw-select" id="tw-prep-net">
              <option value="OFFLINE">Lokal (Offline)</option>
              <option value="HOST">Host (6-stelliger Raum-Code)</option>
              <option value="CLIENT">Client (Code beitreten)</option>
            </select>
          </label>
          <label>Format &amp; Kartengröße:
            <div style="display:flex;gap:6px;">
              <select class="tw-select"><option>1v1</option><option>2v1</option><option>2v2</option><option>2v2v2</option></select>
              <select class="tw-select"><option>60</option><option>100</option><option>160/200</option></select>
            </div>
          </label>
          <div class="tw-badge">2 Spectator-Slots · commsSettings-Matrix</div>
        </div>
      </div>
    `;
    const prepCanvas = panelEl.querySelector('#tw-prep-minimap');
    if (prepCanvas && ctxRef.currentArena) {
      minimap.init({ canvas: prepCanvas, arena: ctxRef.currentArena });
      minimap.setGhostPaths([[{ x: 6, z: 20 }, { x: 14, z: 18 }, { x: 22, z: 20 }]]);
      minimap.render({ bots: ctxRef.bots ?? [] });
    }
  }

  function renderLabPanel(panelEl) {
    const meta = getMeta();
    const logs = meta.battleLogChronicle ?? [];
    const replays = meta.savedReplays ?? [];
    panelEl.innerHTML = `
      <div class="tw-panel-header">
        <div class="tw-panel-title">LABOR &amp; ANALYSE (CHRONIK &amp; REPLAY-KINO)</div>
        <button type="button" class="tw-btn" data-go-level="1">← Zurück</button>
      </div>
      <div class="tw-grid-2">
        <div class="tw-card">
          <strong>GEFECHTSPROTOKOLL (${logs.length}/100)</strong>
          <div class="tw-card-desc">Letzte Einsätze, Schaden, Trefferquote &amp; Überlebenszeit.</div>
        </div>
        <div class="tw-card">
          <strong>REPLAY-ARCHIV (${replays.length}/10)</strong>
          <div class="tw-card-desc">0.25s Keyframes, Highlight-Pins, Röntgen-Inspektor &amp; COOP_REPLAY_REVIEW.</div>
        </div>
      </div>
    `;
  }

  function renderImportExportPanel(panelEl) {
    panelEl.innerHTML = `
      <div class="tw-panel-header">
        <div class="tw-panel-title">IMPORT / EXPORT (JSON &amp; .twarfare.bak)</div>
        <button type="button" class="tw-btn" data-go-level="1">← Zurück</button>
      </div>
      <div class="tw-grid-2">
        <div class="tw-card">
          <strong>EXPORT</strong>
          <button type="button" class="tw-btn tw-btn-primary" id="tw-ie-backup">Komplett-Profil (.twarfare.bak)</button>
          <button type="button" class="tw-btn" id="tw-ie-squad">Aktives Squad (.squad.json)</button>
        </div>
        <div class="tw-card">
          <strong>IMPORT</strong>
          <div class="tw-card-desc">Unterstützt .squad.json, .bot.json, .cluster.json, .arena.json, .sector.json, .campaign.json, .replay.json &amp; .twarfare.bak.</div>
        </div>
      </div>
    `;
  }

  function setScreen(level, subScreen = 'start') {
    currentLevel = level;
    currentSubScreen = subScreen;
    if (!shellEl) return;
    const startEl = shellEl.querySelector('#tw-start-screen');
    const panelEl = shellEl.querySelector('#tw-screen-panel');
    const hudRoot = document.getElementById('tw-hud-root');

    if (level === 3) {
      shellEl.hidden = true;
      if (hudRoot) hudRoot.hidden = false;
      ctxRef.onSetHangarMode?.(false);
      return;
    }

    shellEl.hidden = false;
    if (hudRoot) hudRoot.hidden = true;
    renderTopBar();

    if (subScreen === 'start') {
      if (startEl) startEl.hidden = false;
      if (panelEl) panelEl.hidden = true;
      ctxRef.onSetHangarMode?.(true);
      renderLevel1();
    } else {
      if (startEl) startEl.hidden = true;
      if (panelEl) panelEl.hidden = false;
      ctxRef.onSetHangarMode?.(false);
      if (subScreen === 'battle_hub') renderBattleHub(panelEl);
      else if (subScreen === 'prep') renderPreBattlePrep(panelEl);
      else if (subScreen === 'workshop') {
        workshopView.init({
          container: panelEl,
          state: ctxRef.state,
          saveManager: ctxRef.saveManager,
          audioEngine: ctxRef.audioEngine,
          onBack: () => setScreen(1, 'start'),
          onProfileUpdated: () => renderTopBar(),
          onLaunchFiringRange: () => {
            ctxRef.onLoadArena?.('firing_range');
            setScreen(3, 'combat');
          },
        });
      } else if (subScreen === 'editors') {
        editorSystem.init({
          container: panelEl,
          onBack: () => setScreen(1, 'start'),
          onDownloadText: (name, text) => ctxRef.onDownloadBytes?.(name, new TextEncoder().encode(text)),
        });
      } else if (subScreen === 'lab') renderLabPanel(panelEl);
      else if (subScreen === 'import_export') renderImportExportPanel(panelEl);
    }
  }

  function ensureShellDom() {
    if (typeof document === 'undefined') return;
    if (!fpsEl) {
      fpsEl = document.createElement('div');
      fpsEl.id = 'tw-fps-counter';
      fpsEl.className = 'tw-fps-counter';
      fpsEl.textContent = '60 FPS';
      document.body.appendChild(fpsEl);
    }
    if (!shellEl) {
      shellEl = document.createElement('div');
      shellEl.id = 'tw-ui-shell';
      shellEl.className = 'tw-ui-shell';
      shellEl.innerHTML = `
        <div class="tw-topbar" id="tw-topbar"></div>
        <div class="tw-start-screen" id="tw-start-screen"></div>
        <div class="tw-screen-panel" id="tw-screen-panel" hidden></div>
      `;
      document.body.appendChild(shellEl);
      bindShellEvents();
    }

    // Level 3 Overlays (TAB Visor, Quick Chat, Spickzettel, Minimal HUD Metrics)
    const hudRoot = document.getElementById('tw-hud-root');
    if (hudRoot && !metricsEl) {
      metricsEl = document.createElement('div');
      metricsEl.id = 'tw-hud-metrics';
      metricsEl.className = 'tw-hud-metrics';
      hudRoot.appendChild(metricsEl);

      envEl = document.createElement('div');
      envEl.id = 'tw-hud-env';
      envEl.className = 'tw-hud-env';
      hudRoot.appendChild(envEl);

      radioEl = document.createElement('div');
      radioEl.id = 'tw-hud-radio';
      radioEl.className = 'tw-hud-radio';
      radioEl.hidden = true;
      hudRoot.appendChild(radioEl);
    }

    if (!visorEl) {
      visorEl = document.createElement('div');
      visorEl.id = 'tw-tab-visor-overlay';
      visorEl.className = 'tw-visor-overlay';
      visorEl.hidden = true;
      visorEl.innerHTML = `
        <div class="tw-modal-box">
          <div class="tw-panel-header">
            <div class="tw-panel-title">TAB-TAKTIK-VISIER (Maus frei · RMB 6s Skizze)</div>
            <div style="display:flex;gap:6px;">
              <button type="button" class="tw-btn" id="tw-visor-ceasefire">TACTICAL_CEASEFIRE</button>
              <button type="button" class="tw-btn" id="tw-visor-cargo">CARGO_DRONE (Tiefflug)</button>
              <button type="button" class="tw-btn" id="tw-visor-recon">RECON_SWEEP</button>
              <button type="button" class="tw-btn" id="tw-visor-tow">[BERGEN / ABSCHLEPPEN]</button>
            </div>
          </div>
          <div class="tw-grid-2">
            <canvas id="tw-visor-minimap" width="380" height="320" style="border:1px solid var(--border);background:#090c10;"></canvas>
            <div style="display:flex;flex-direction:column;gap:8px;">
              <div class="tw-card"><strong>Go-Codes &amp; Cluster-Stances</strong>
                <div style="display:flex;gap:6px;margin-top:4px;">
                  <button type="button" class="tw-btn" data-gocode="ALPHA">GO ALPHA</button>
                  <button type="button" class="tw-btn" data-gocode="BRAVO">GO BRAVO</button>
                  <button type="button" class="tw-btn" data-gocode="CHARLIE">GO CHARLIE</button>
                </div>
              </div>
              <div class="tw-card"><strong>Geister-Ping &amp; Live-Chip-Override</strong>
                <div class="tw-card-desc">Linksklick auf Minimap setzt Wegpunkt / Geister-Ping. Rechtsklick zeichnet 6s Allianz-Skizze.</div>
              </div>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(visorEl);
    }

    if (!quickChatEl) {
      quickChatEl = document.createElement('div');
      quickChatEl.id = 'tw-quick-chat';
      quickChatEl.className = 'tw-quick-chat';
      quickChatEl.hidden = true;
      quickChatEl.innerHTML = QUICK_CHAT_CATALOG.slice(0, 12).map((q, i) => `
        <button type="button" class="tw-btn" data-qchat="${q.id ?? i}">[${i + 1}] ${q.label ?? q.text ?? q.id}</button>
      `).join('');
      document.body.appendChild(quickChatEl);
    }

    if (!spickEl) {
      spickEl = document.createElement('div');
      spickEl.id = 'tw-spickzettel';
      spickEl.className = 'tw-spickzettel';
      spickEl.hidden = true;
      spickEl.innerHTML = `
        <strong>KONTEXT-LIVE-SPICKZETTEL [F1] (EGO)</strong>
        <div class="tw-card-desc">WASD Bewegen · LMB Schießen · R Nachladen · F/1-6 Uplink · TAB Visier · V Quick-Chat · F3 Stats · Shift+F1 Codex</div>
      `;
      document.body.appendChild(spickEl);
    }
  }

  function bindShellEvents() {
    if (!shellEl) return;
    shellEl.addEventListener('click', async (e) => {
      const navBtn = e.target.closest?.('[data-main-nav]');
      if (navBtn) {
        const id = navBtn.getAttribute('data-main-nav');
        if (id === 'battle_hub') setScreen(2, 'battle_hub');
        else setScreen(2, id);
        return;
      }
      const goLvl = e.target.closest?.('[data-go-level]');
      if (goLvl) {
        setScreen(parseInt(goLvl.getAttribute('data-go-level'), 10), 'start');
        return;
      }
      const modeTile = e.target.closest?.('[data-mode-tile]');
      if (modeTile) {
        selectedMode = modeTile.getAttribute('data-mode-tile');
        renderBattleHub(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      if (e.target.id === 'tw-goto-prep') {
        setScreen(2, 'prep');
        return;
      }
      if (e.target.id === 'tw-prep-back') {
        setScreen(2, 'battle_hub');
        return;
      }
      if (e.target.id === 'tw-prep-launch' || e.target.id === 'tw-train-launch') {
        setScreen(3, 'combat');
        return;
      }
      if (e.target.id === 'tw-prep-intel') {
        intelDecrypted = true;
        ctxRef.audioEngine?.play?.('intel_decrypt_beep');
        renderPreBattlePrep(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      if (e.target.id === 'tw-tool-settings') settingsModal.open('graphics');
      if (e.target.id === 'tw-tool-manual') fieldManualModal.open('quickstart');
      if (e.target.id === 'tw-tool-photo') {
        hangarPhotoMode = !hangarPhotoMode;
        renderLevel1();
      }
      if (e.target.id === 'tw-tool-reload-sfx') {
        ctxRef.audioEngine?.play?.('ui_setting_tick');
      }
      if (e.target.id === 'tw-top-mute') {
        ctxRef.audioEngine?.toggleMute?.();
        renderTopBar();
      }
      if (e.target.id === 'tw-top-callsign') {
        settingsModal.open('profile');
      }
      if (e.target.id === 'tw-bootcamp-start') {
        setScreen(3, 'combat');
      }
      if (e.target.id === 'tw-bootcamp-skip') {
        ctxRef.state?.updateSlice?.('meta', (prev) => ({
          ...prev,
          onboardingState: { ...prev.onboardingState, bootcampSkipped: true },
        }), 'skip_bootcamp');
        await ctxRef.saveManager?.saveProfile?.(ctxRef.state?.getSlice?.('meta'));
        renderLevel1();
      }
      if (e.target.id === 'tw-ie-backup') {
        const res = await ctxRef.backupVault?.createBackup?.({ compress: true });
        if (res) ctxRef.onDownloadBytes?.(res.filename, res.bytes);
      }
    });

    shellEl.addEventListener('input', (e) => {
      const audioKey = e.target.getAttribute?.('data-top-audio');
      if (audioKey) {
        const val = parseFloat(e.target.value);
        ctxRef.state?.updateSlice?.('meta', (prev) => {
          const next = structuredClone(prev);
          next.userSettings.audio[audioKey] = val;
          return next;
        }, 'topbar_audio');
      }
    });
  }

  function bindGlobalKeys() {
    if (typeof window === 'undefined' || window.__twUiKeysBound) return;
    window.__twUiKeysBound = true;
    window.addEventListener('keydown', (evt) => {
      if (evt.code === 'F1' && evt.shiftKey) {
        evt.preventDefault();
        fieldManualModal.toggle();
        return;
      }
      if (evt.code === 'F1' && !evt.shiftKey) {
        evt.preventDefault();
        spickOpen = !spickOpen;
        if (spickEl) spickEl.hidden = !spickOpen;
        return;
      }
      if (evt.code === 'KeyV' && !evt.ctrlKey && !evt.metaKey && currentLevel === 3) {
        quickChatOpen = !quickChatOpen;
        if (quickChatEl) quickChatEl.hidden = !quickChatOpen;
        return;
      }
      if (evt.code === 'Escape') {
        if (fieldManualModal.isOpen()) {
          fieldManualModal.close();
          return;
        }
        if (settingsModal.isOpen()) {
          settingsModal.close();
          return;
        }
        if (currentLevel === 3) {
          settingsModal.open('graphics');
        }
      }
    });
  }

  return {
    init(ctx = {}) {
      ctxRef = ctx;
      ensureShellDom();
      bindGlobalKeys();

      settingsModal.init({
        state: ctx.state,
        saveManager: ctx.saveManager,
        backupVault: ctx.backupVault,
        keybindManager: ctx.keybindManager,
        audioEngine: ctx.audioEngine,
        onDownloadBytes: ctx.onDownloadBytes,
        onProfileUpdated: () => renderTopBar(),
        onOpenEmblemBuilder: () => setScreen(2, 'workshop'),
        onSettingsChanged: (s) => {
          tooltipManager.setConfig({
            delayMs: s.gameplay?.tooltipDelayMs ?? 300,
            showProTips: s.gameplay?.showProTips ?? true,
          });
          minimap.setColorblind(s.graphics?.colorblind ?? 'STANDARD');
        },
      });

      fieldManualModal.init({
        audioEngine: ctx.audioEngine,
        onPauseSolo: ctx.onPauseSolo,
      });

      tooltipManager.init({
        delayMs: getMeta().userSettings?.gameplay?.tooltipDelayMs ?? 300,
        showProTips: getMeta().userSettings?.gameplay?.showProTips ?? true,
      });

      setScreen(ctx.startAtCombat ? 3 : 1, ctx.startAtCombat ? 'combat' : 'start');
      initialized = true;
    },

    setScreen,
    getCurrentLevel: () => currentLevel,
    getCurrentSubScreen: () => currentSubScreen,

    setTabVisorOpen(isOpen) {
      tabVisorOpen = Boolean(isOpen);
      if (visorEl) {
        visorEl.hidden = !tabVisorOpen;
        if (tabVisorOpen) {
          const c = visorEl.querySelector('#tw-visor-minimap');
          if (c && ctxRef.currentArena) {
            minimap.init({ canvas: c, arena: ctxRef.currentArena });
            minimap.render({ bots: ctxRef.bots ?? [], activeBotId: ctxRef.activeBotId ?? '' });
          }
        }
      }
    },

    showRadioLine(text) {
      if (!radioEl) return;
      radioEl.textContent = text;
      radioEl.hidden = !text;
    },

    update(dt = 0, ctx = {}) {
      fpsAccum += dt;
      fpsFrames += 1;
      if (fpsAccum >= 0.5) {
        currentFps = Math.round(fpsFrames / fpsAccum);
        if (fpsEl) fpsEl.textContent = `${currentFps} FPS`;
        fpsAccum = 0;
        fpsFrames = 0;
      }

      if (currentLevel === 3 && metricsEl) {
        const ws = ctx.weaponStats ?? {};
        const kills = ws.kills ?? 0;
        const deaths = ws.deaths ?? 0;
        const dmg = Math.round(ws.damageDealt ?? 0);
        const acc = ws.shotsFired > 0 ? Math.round((ws.shotsHit / ws.shotsFired) * 100) : 0;
        const surv = Math.round(ctx.matchTimeSec ?? 0);
        metricsEl.innerHTML = `
          <span class="tw-badge is-ok">Kills: ${kills}</span>
          <span class="tw-badge is-danger">Tode: ${deaths}</span>
          <span class="tw-badge is-mark">Schaden: ${dmg}</span>
          <span class="tw-badge is-info">Treffer: ${acc}%</span>
          <span class="tw-badge">Zeit: ${surv}s</span>
        `;
      }
      if (currentLevel === 3 && envEl) {
        envEl.innerHTML = `
          <span class="tw-badge is-info">Uhr: ${ctx.clockLabel ?? '12:00'}</span>
          <span class="tw-badge is-warn">Wind: ${ctx.windLabel ?? '0.5 NO'}</span>
          <span class="tw-badge is-mark">Energie: ${Math.round(ctx.commandEnergy ?? 100)}</span>
        `;
      }
      if (tabVisorOpen) {
        minimap.update(dt, { bots: ctx.bots ?? [], activeBotId: ctx.activeBotId ?? '' });
      }
    },

    exportState() {
      return {
        initialized,
        currentLevel,
        currentSubScreen,
        selectedMode,
        tabVisorOpen,
        quickChatOpen,
        spickOpen,
        currentFps,
      };
    },

    importState(snapshot) {
      if (!snapshot || typeof snapshot !== 'object') return;
      if (snapshot.selectedMode) selectedMode = snapshot.selectedMode;
      if (typeof snapshot.currentLevel === 'number') {
        setScreen(snapshot.currentLevel, snapshot.currentSubScreen ?? 'start');
      }
    },

    dispose() {
      settingsModal.dispose();
      fieldManualModal.dispose();
      tooltipManager.dispose();
      minimap.dispose();
      if (shellEl && shellEl.parentNode) shellEl.parentNode.removeChild(shellEl);
      if (fpsEl && fpsEl.parentNode) fpsEl.parentNode.removeChild(fpsEl);
      if (visorEl && visorEl.parentNode) visorEl.parentNode.removeChild(visorEl);
      if (quickChatEl && quickChatEl.parentNode) quickChatEl.parentNode.removeChild(quickChatEl);
      if (spickEl && spickEl.parentNode) spickEl.parentNode.removeChild(spickEl);
      shellEl = null;
      fpsEl = null;
      visorEl = null;
      quickChatEl = null;
      spickEl = null;
      initialized = false;
    },
  };
}

export const uiManager = createUiManager();
export const init = (ctx) => uiManager.init(ctx);
export const update = (dt, ctx) => uiManager.update(dt, ctx);
export const exportState = () => uiManager.exportState();
export const importState = (s) => uiManager.importState(s);
export const dispose = () => uiManager.dispose();
