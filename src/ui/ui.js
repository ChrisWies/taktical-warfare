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
import {
  HIGHLIGHT_PINS,
  REPLAY_SPEEDS,
  computeRadarDelta,
  computeRadarMetrics,
  replayRecorder,
} from '../gameplay/replayRecorder.js';
import { editorSystem } from '../tools/editor.js';
import { fieldManualModal } from './fieldManualModal.js';
import { minimap } from './minimap.js';
import { settingsModal } from './settingsModal.js';
import { tooltipManager } from './tooltipManager.js';
import { workshopView } from './workshopView.js';

export const MAIN_NAV_BUTTONS = Object.freeze([
  { id: 'battle_hub', label: 'EINSATZ STARTEN', sub: 'Solo, Koop, Online-Lobby & Liga', icon: '▶', primary: true },
  { id: 'workshop', label: 'WERKSTATT & SQUAD', sub: '17 Chassis, 62 Chips & Battleplan', icon: '⚙', primary: false },
  { id: 'editors', label: 'ARENA- & SEKTOR-EDITOR', sub: '2D/3D-Karten, Prefabs & Map-TÜV', icon: '▦', primary: false },
  { id: 'lab', label: 'LABOR & ANALYSE', sub: 'Gefechtsprotokoll, Radar & Replays', icon: '◈', primary: false },
  { id: 'import_export', label: 'IMPORT / EXPORT (JSON)', sub: 'Squads, Arenen & .twarfare.bak', icon: '⇄', primary: false },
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
  let currentSubScreen = 'start'; // start | battle_hub | prep | online_lobby | league | workshop | editors | lab | import_export
  let selectedMode = 'solo_std';
  let lobbyFormat = '2v2v2';
  let leagueBracket = 'SILBER';
  let targetVectorDeg = 0;
  let intelDecrypted = false;
  let labTab = 'chronicle'; // chronicle | replay | radar | trophies
  let labLogFilter = 'ALL'; // ALL | VICTORY | DEFEAT
  let labExpandedIdx = 0;
  let quickChatOpen = false;
  let spickOpen = false;
  let tabVisorOpen = false;
  let visorLowFlight = true;
  let visorFunkEnergy = 85;
  let visorMatchTimeSec = 0;
  let visorClusterStances = { ALPHA: 'VORSTOSS', BRAVO: 'SICHERN', CHARLIE: 'HALTEN' };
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
        <span class="tw-badge is-info" style="font-weight:800;letter-spacing:0.06em;">
          ${BRANDING.GAME_TITLE} // ${BRANDING.GAME_SUBTITLE}
        </span>
        <button type="button" class="tw-callsign-btn" id="tw-top-callsign" title="Rufname editieren">
          <span class="tw-emblem-mini" style="border-color:${emb.primaryColor};color:${emb.secondaryColor};">
            <svg class="tw-icon"><use href="/icons/chips-sprite.svg#${emb.symbol ?? 'blitz'}"></use></svg>
          </span>
          <strong>${id.callsign ?? 'Commander'}${id.friendTag ?? '#0000'}</strong>
        </button>
        <span class="tw-badge is-mark">Rang ${rank?.id ?? 1}: ${rank?.name ?? 'Rekrut'}</span>
        <span class="tw-badge is-ok">SCRAP: ${sq.scrap ?? 0}</span>
        <span class="tw-badge is-info" title="Power-Score &amp; Liga-Bracket">⟦⚡⟧ POWER-SCORE: ${power} (${bracket})</span>
        <span class="tw-badge">ARENA-RATING: ${sq.arenaRating ?? 1000}</span>
      </div>
      <div class="tw-topbar-group">
        <label>M <input type="range" min="0" max="1" step="0.1" value="${audio.master ?? 0.8}" data-top-audio="master" style="width:44px;" /></label>
        <label>SFX <input type="range" min="0" max="1" step="0.1" value="${audio.sfx ?? 0.9}" data-top-audio="sfx" style="width:44px;" /></label>
        <label>MUS <input type="range" min="0" max="1" step="0.1" value="${audio.music ?? 0.6}" data-top-audio="music" style="width:44px;" /></label>
        <label>VOX <input type="range" min="0" max="1" step="0.1" value="${audio.voiceSynth ?? 0.8}" data-top-audio="voiceSynth" style="width:44px;" /></label>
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
      <div class="tw-panel tw-start-hero" ${hangarPhotoMode ? 'style="opacity:0.08;"' : ''}>
        <h1 class="tw-start-logo">${BRANDING.START_SCREEN_LOGO}</h1>
        <div class="tw-start-sub">${BRANDING.START_SCREEN_SUBLINE}</div>
        <nav class="tw-main-nav" aria-label="Hauptmenü">
          ${MAIN_NAV_BUTTONS.map((b) => `
            <button type="button" class="tw-nav-btn${b.primary ? ' is-primary' : ''}" data-main-nav="${b.id}">
              <span class="tw-nav-btn-left">
                <span class="tw-nav-icon-box">${b.icon}</span>
                <span>
                  <span>${b.label}</span>
                  <span class="tw-nav-sub">${b.sub}</span>
                </span>
              </span>
              <span>${b.primary ? '>>' : '→'}</span>
            </button>
          `).join('')}
        </nav>
        ${showBootcamp ? `
          <div class="tw-panel tw-onboarding-bar" style="margin-top:12px;padding:10px;">
            <div style="width:100%;font-size:10px;color:var(--muted);margin-bottom:4px;">EINSTIEG &amp; TAKTIK-DRILL</div>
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
          <button type="button" class="tw-btn" id="tw-tool-manual" title="Feldhandbuch [Shift+F1]">[?] Codex</button>
          <button type="button" class="tw-btn" id="tw-tool-photo">[KAMERA / SHOWCASE]</button>
          <button type="button" class="tw-btn" id="tw-tool-settings" title="Einstellungen">⚙ Einstellungen</button>
          <button type="button" class="tw-btn" id="tw-tool-reload-sfx">Reload sounds</button>
        </div>
      </div>
    `;
  }

  function renderBattleHubTabs(activeTab) {
    return `
      <div class="tw-tab-bar">
        <button type="button" class="tw-tab-btn${activeTab === 'battle_hub' ? ' is-active' : ''}" data-level2-tab="battle_hub">MODUSWAHL (10)</button>
        <button type="button" class="tw-tab-btn${activeTab === 'prep' ? ' is-active' : ''}" data-level2-tab="prep">PRE-BATTLE-PREP</button>
        <button type="button" class="tw-tab-btn${activeTab === 'online_lobby' ? ' is-active' : ''}" data-level2-tab="online_lobby">ONLINE-LOBBY</button>
        <button type="button" class="tw-tab-btn${activeTab === 'league' ? ' is-active' : ''}" data-level2-tab="league">LIGA &amp; TURNIER</button>
      </div>
    `;
  }

  function renderBattleHub(panelEl) {
    panelEl.innerHTML = `
      <div class="tw-panel-header">
        <div class="tw-panel-title">EBENE 2 — KAMPF-ZENTRALE (SCHRITT A: MODUSWAHL)</div>
        <button type="button" class="tw-btn" data-go-level="1">← Startbildschirm</button>
      </div>
      ${renderBattleHubTabs('battle_hub')}
      <div class="tw-mode-grid">
        ${MODE_TILES.map((m) => `
          <div class="tw-panel tw-card is-clickable${selectedMode === m.id ? ' is-selected' : ''}" data-mode-tile="${m.id}">
            <div class="tw-card-title">${m.title}</div>
            <div class="tw-card-desc">${m.desc}</div>
          </div>
        `).join('')}
      </div>
      <div class="tw-panel tw-card">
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
          <button type="button" class="tw-btn tw-btn-primary" id="tw-goto-prep">&gt;&gt; WEITER ZU PRE-BATTLE-PREP</button>
        </div>
      </div>
    `;
  }

  function renderPreBattlePrep(panelEl) {
    const meta = getMeta();
    const roster = meta.squadState?.roster ?? [];
    const squadUnits = roster.length > 0
      ? roster.slice(0, 4)
      : [
          { chassisId: 'scout', weaponId: 'SMG', mainChip: 'A_FLANK', power: 115 },
          { chassisId: 'hunter', weaponId: 'BURST_RIFLE', mainChip: 'A_FIRE', power: 135 },
          { chassisId: 'aegis', weaponId: 'SMG', mainChip: 'A_SHIELD', power: 145 },
          { chassisId: 'mule', weaponId: 'PISTOL', mainChip: 'A_RESUPPLY_ALLY', power: 95 },
        ];
    panelEl.innerHTML = `
      <div class="tw-panel-header">
        <div class="tw-panel-title">EBENE 2 — PRE-BATTLE-PREP (3 SPALTEN) · Modus: ${selectedMode}</div>
        <div style="display:flex;gap:8px;">
          <button type="button" class="tw-btn" id="tw-prep-back">← Modi</button>
        </div>
      </div>
      ${renderBattleHubTabs('prep')}
      <div class="tw-grid-3">
        <!-- Linke Spalte: Arena, Wetter, Doktrin & Intel -->
        <div class="tw-panel tw-card">
          <strong>ARENA-VORSCHAU, WETTER &amp; DOKTRIN</strong>
          <div style="height:74px;border:1px solid var(--border);background:linear-gradient(135deg,#121a24,#1d2b3a);display:flex;align-items:center;justify-content:space-between;padding:8px;">
            <span class="tw-badge is-info">ARENA-THUMBNAIL</span>
            <select class="tw-select" id="tw-prep-arena">
              <option value="bunker_courtyard">Bunker-Hof (40x40)</option>
              <option value="semi_default">Semi-Generator (50x50)</option>
              <option value="firing_range">Schießstand (30x30)</option>
            </select>
          </div>
          <div class="tw-badge is-info">Wetter- &amp; Wind-Ticker: Klar → Wind NO 1.2 → Dämmerung</div>
          <div class="tw-card" style="padding:8px;border-left:3px solid var(--cb-red);">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong>GEGNER-DOKTRIN</strong>
              <select class="tw-select" id="tw-prep-doctrine">
                ${Object.keys(AI_DOCTRINES).map((d) => `<option value="${d}">${d}</option>`).join('')}
              </select>
            </div>
            <div class="tw-card-desc">EISENFAUST / PHANTOM_ZELLE / BLITZ_SCHWARM</div>
          </div>
          <div class="tw-card-desc">Missionsziele: 1) Zentral-Relais sichern · 2) Feind-Kommando ausschalten</div>
          <button type="button" class="tw-btn tw-btn-gold" id="tw-prep-intel">[INTEL-BRIEFING (15 SCRAP)]</button>
          ${intelDecrypted ? '<div class="tw-badge is-ok">INTEL: Flanken-Sapper aktiv · Jammer im Nordsektor</div>' : ''}
        </div>

        <!-- Mittlere Spalte: Interaktive Aufstellungs- & Marschplan-Ansicht -->
        <div class="tw-panel tw-card">
          <strong>DEPLOYMENT-ZONE &amp; MARSCHPLAN</strong>
          <div style="position:relative;">
            <canvas id="tw-prep-minimap" width="280" height="200" style="width:100%;border:1px solid var(--border);background:#090c10;"></canvas>
            <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:6px;">
              <span class="tw-badge is-info">ALPHA (GO_A)</span>
              <span class="tw-badge is-ok">BRAVO (GO_B)</span>
              <span class="tw-badge is-mark">CHARLIE</span>
            </div>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:4px;">
            <label style="flex:1;">ZIELVEKTOR: <strong id="tw-prep-vec-val">${targetVectorDeg}°</strong>
              <input type="range" id="tw-prep-vector" min="-45" max="45" value="${targetVectorDeg}" style="width:100%;" />
            </label>
            <button type="button" class="tw-btn" id="tw-prep-set-vector">ZIELVEKTOR FESTLEGEN</button>
          </div>
        </div>

        <!-- Rechte Spalte: Squad-Karten, Checkliste & Launch -->
        <div class="tw-panel tw-card" style="justify-content:space-between;">
          <div style="display:flex;flex-direction:column;gap:6px;">
            <strong>SQUAD-KARTEN &amp; CHECKLISTE</strong>
            ${squadUnits.map((u, idx) => `
              <div style="display:flex;align-items:center;justify-content:space-between;padding:5px 8px;background:#090c10;border:1px solid var(--border);">
                <div>
                  <strong>[${idx + 1}] ${(u.chassisId ?? 'hunter').toUpperCase()}</strong>
                  <div class="tw-card-desc">${u.weaponId ?? 'BURST_RIFLE'} · ${u.mainChip ?? 'A_FIRE'}</div>
                </div>
                <span class="tw-badge is-mark">${u.power ?? 120} PS</span>
              </div>
            `).join('')}
            <div class="tw-checklist-item is-done"><span>✓ Einheiten platziert</span><span class="tw-badge is-ok">4/4</span></div>
            <div class="tw-checklist-item is-done"><span>✓ Wege geplant</span><span class="tw-badge is-ok">6.0s BFS</span></div>
            <div class="tw-checklist-item is-done"><span>✓ Go-Codes zugewiesen</span><span class="tw-badge is-info">GO_A / GO_B</span></div>
          </div>
          <button type="button" class="tw-btn tw-btn-primary" id="tw-prep-launch" style="padding:10px;font-size:13px;">&gt;&gt; GEFECHT STARTEN</button>
        </div>
      </div>
    `;
    const prepCanvas = panelEl.querySelector('#tw-prep-minimap');
    if (prepCanvas && ctxRef.currentArena) {
      minimap.init({ canvas: prepCanvas, arena: ctxRef.currentArena });
      minimap.setGhostPaths([
        [{ x: 6, z: 24 }, { x: 14, z: 18 }, { x: 24, z: 14 }],
        [{ x: 10, z: 28 }, { x: 18, z: 22 }, { x: 28, z: 20 }],
      ]);
      minimap.render({ bots: ctxRef.bots ?? [] });
    }
  }

  function renderOnlineLobby(panelEl) {
    const formats = [
      { id: '1v1', label: '1v1 Duell' },
      { id: '2v1', label: '2v1 Asymmetrisch' },
      { id: '2v2', label: '2v2 Allianz' },
      { id: '2v2v2', label: '2v2v2 Wabe' },
    ];
    const showGold = lobbyFormat === '2v2v2';
    panelEl.innerHTML = `
      <div class="tw-panel-header">
        <div class="tw-panel-title">EBENE 2 — ONLINE-LOBBY (${lobbyFormat})</div>
        <button type="button" class="tw-btn" data-level2-tab="battle_hub">← Zurück</button>
      </div>
      ${renderBattleHubTabs('online_lobby')}
      <div class="tw-grid-3">
        <div class="tw-panel tw-card">
          <strong>FORMAT &amp; RAUM-CODE</strong>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${formats.map((f) => `
              <button type="button" class="tw-btn${lobbyFormat === f.id ? ' tw-btn-primary' : ''}" data-lobby-format="${f.id}">${f.label}</button>
            `).join('')}
          </div>
          <label>Raum-Code (6-stellig):
            <div style="display:flex;gap:6px;margin-top:4px;">
              <input class="tw-input" value="TW4829" style="width:110px;" />
              <button type="button" class="tw-btn tw-btn-ok">HOST</button>
              <button type="button" class="tw-btn">BEITRETEN</button>
            </div>
          </label>
          <span class="tw-badge is-info">WebRTC / WEGO Sync · 2 Spectator-Slots</span>
        </div>

        <div class="tw-panel tw-card" style="align-items:center;">
          <strong>HEX-SEKTOR-KARTENPROJEKTION</strong>
          <svg viewBox="0 0 220 170" width="220" height="170" style="background:#090c10;border:1px solid var(--border);">
            <polygon points="110,16 184,56 184,122 110,156 36,122 36,56" fill="rgba(0,216,255,0.08)" stroke="#00D8FF" stroke-width="1.5"/>
            <polygon points="110,56 144,74 144,106 110,124 76,106 76,74" fill="rgba(255,214,0,0.12)" stroke="#FFD600" stroke-width="1.2"/>
            <text x="58" y="88" fill="#2979FF" font-size="9" font-family="monospace">WING LEFT</text>
            <text x="122" y="88" fill="#FF3D00" font-size="9" font-family="monospace">WING RIGHT</text>
            <text x="78" y="142" fill="#FFD600" font-size="9" font-family="monospace">ZENTRAL-RELAIS</text>
          </svg>
        </div>

        <div class="tw-panel tw-card">
          <strong>ALLIANZ-SLOTS</strong>
          <div class="tw-alliance-slot"><span>TEAM BLAU</span><span class="tw-badge is-info">HOST BEREIT</span></div>
          <div class="tw-alliance-slot team-red"><span>TEAM ROT</span><span class="tw-badge is-danger">GEGNER / KI</span></div>
          ${showGold ? '<div class="tw-alliance-slot team-gold"><span>TEAM GOLD</span><span class="tw-badge is-mark">3. WABE</span></div>' : ''}
          <button type="button" class="tw-btn tw-btn-primary" id="tw-prep-launch" style="margin-top:auto;">&gt;&gt; LOBBY STARTEN</button>
        </div>
      </div>
    `;
  }

  function renderLeagueView(panelEl) {
    const brackets = [
      { id: 'BRONZE', label: 'BRONZE' },
      { id: 'SILBER', label: 'SILBER [AKTIV]' },
      { id: 'GOLD', label: 'GOLD' },
      { id: 'SCHWERES_GERAET', label: 'SCHWERES GERÄT' },
    ];
    panelEl.innerHTML = `
      <div class="tw-panel-header">
        <div class="tw-panel-title">EBENE 2 — LIGA &amp; TURNIERBAUM (${leagueBracket})</div>
        <button type="button" class="tw-btn" data-level2-tab="battle_hub">← Zurück</button>
      </div>
      ${renderBattleHubTabs('league')}
      <div class="tw-tab-bar">
        ${brackets.map((b) => `
          <button type="button" class="tw-tab-btn${leagueBracket === b.id ? ' is-active' : ''}" data-league-bracket="${b.id}">${b.label}</button>
        `).join('')}
      </div>
      <div class="tw-grid-2">
        <div class="tw-panel tw-card">
          <strong>1v1-TURNIERBAUM</strong>
          <div class="tw-bracket-tree">
            <div class="tw-bracket-col">
              <div class="tw-bracket-match is-active">VF1: Commander vs IronFist</div>
              <div class="tw-bracket-match">VF2: Viper vs Bastion</div>
              <div class="tw-bracket-match">VF3: GhostCell vs Kestrel</div>
              <div class="tw-bracket-match">VF4: Titan vs Nomad</div>
            </div>
            <div class="tw-bracket-col">
              <div class="tw-bracket-match is-active">HF1: Commander vs Viper</div>
              <div class="tw-bracket-match">HF2: GhostCell vs Titan</div>
            </div>
            <div class="tw-bracket-col">
              <div class="tw-bracket-match is-active" style="border-color:var(--mark);">FINALE: Sieger HF1 vs HF2</div>
            </div>
          </div>
        </div>

        <div class="tw-panel tw-card">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>RANGLISTE (${leagueBracket})</strong>
            <button type="button" class="tw-btn tw-btn-primary" id="tw-league-import">[IMPORT .SQUAD.JSON]</button>
          </div>
          <table class="tw-table">
            <thead><tr><th>#</th><th>Rufname</th><th>Power</th><th>Rating</th></tr></thead>
            <tbody>
              <tr><td>1</td><td>GhostCell#1042</td><td>1180</td><td>1420</td></tr>
              <tr><td>2</td><td>Commander#0000</td><td>980</td><td>1285</td></tr>
              <tr><td>3</td><td>IronFist#7721</td><td>1120</td><td>1190</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function buildRadarSvg(axesA, axesB) {
    const cx = 130;
    const cy = 130;
    const maxR = 92;
    const angles = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];
    const pointStr = (axes) => axes.map((ax, i) => {
      const r = (ax.value / 100) * maxR;
      return `${(cx + Math.cos(angles[i]) * r).toFixed(1)},${(cy + Math.sin(angles[i]) * r).toFixed(1)}`;
    }).join(' ');
    const rings = [0.25, 0.5, 0.75, 1.0].map((f) => {
      const pts = angles.map((a) => `${(cx + Math.cos(a) * maxR * f).toFixed(1)},${(cy + Math.sin(a) * maxR * f).toFixed(1)}`).join(' ');
      return `<polygon points="${pts}" fill="none" stroke="rgba(139,148,158,0.28)" stroke-width="1" />`;
    }).join('');
    const labels = axesA.map((ax, i) => {
      const lx = cx + Math.cos(angles[i]) * (maxR + 18);
      const ly = cy + Math.sin(angles[i]) * (maxR + 18) + 4;
      return `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" fill="#e6edf3" font-size="11" text-anchor="middle">${ax.label}</text>`;
    }).join('');
    return `
      <svg viewBox="0 0 260 260" width="260" height="260" class="tw-radar-svg">
        ${rings}
        <line x1="${cx - maxR}" y1="${cy}" x2="${cx + maxR}" y2="${cy}" stroke="rgba(139,148,158,0.3)" />
        <line x1="${cx}" y1="${cy - maxR}" x2="${cx}" y2="${cy + maxR}" stroke="rgba(139,148,158,0.3)" />
        <polygon points="${pointStr(axesA)}" fill="rgba(41,121,255,0.28)" stroke="#2979ff" stroke-width="2" />
        <polygon points="${pointStr(axesB)}" fill="rgba(255,214,0,0.22)" stroke="#ffd600" stroke-width="2" />
        ${labels}
      </svg>
    `;
  }

  function drawReplayCanvas(panelEl) {
    const canvas = panelEl?.querySelector?.('#tw-replay-canvas');
    if (!canvas) return;
    const ctx2d = canvas.getContext('2d');
    if (!ctx2d) return;
    const frame = replayRecorder.getCurrentFrame();
    const state = replayRecorder.exportState();
    const cw = canvas.width;
    const ch = canvas.height;
    ctx2d.fillStyle = '#090d12';
    ctx2d.fillRect(0, 0, cw, ch);
    ctx2d.strokeStyle = 'rgba(0, 216, 255, 0.12)';
    for (let x = 0; x <= cw; x += 32) {
      ctx2d.beginPath();
      ctx2d.moveTo(x, 0);
      ctx2d.lineTo(x, ch);
      ctx2d.stroke();
    }
    for (let y = 0; y <= ch; y += 32) {
      ctx2d.beginPath();
      ctx2d.moveTo(0, y);
      ctx2d.lineTo(cw, y);
      ctx2d.stroke();
    }
    if (!frame) return;
    for (const u of frame.units) {
      const px = cw * 0.5 + u.x * 11;
      const py = ch * 0.5 + u.z * 11;
      const isSelected = u.id === state.selectedUnitId;
      ctx2d.fillStyle = u.team === 'ALLY' ? '#2979ff' : '#ff5252';
      ctx2d.beginPath();
      ctx2d.arc(px, py, isSelected ? 11 : 8, 0, Math.PI * 2);
      ctx2d.fill();
      if (state.xRayEnabled && !state.playing && isSelected) {
        ctx2d.strokeStyle = '#00e5ff';
        ctx2d.setLineDash([3, 2]);
        ctx2d.lineWidth = 2;
        ctx2d.beginPath();
        ctx2d.arc(px, py, 16, 0, Math.PI * 2);
        ctx2d.stroke();
        ctx2d.setLineDash([]);
      }
      ctx2d.fillStyle = '#e6edf3';
      ctx2d.font = '10px monospace';
      ctx2d.fillText(`${u.name} (${u.hp})`, px + 13, py + 4);
    }
  }

  function renderLabPanel(panelEl) {
    if (!panelEl) return;
    const meta = getMeta();
    const prof = meta.commanderProfile ?? {};
    const unlockedTrophies = new Set(meta.unlockedTrophies ?? ['T_FIRST_ACE']);
    const rawLogs = (meta.battleLogChronicle && meta.battleLogChronicle.length > 0)
      ? meta.battleLogChronicle.slice(0, 100)
      : [
          {
            id: 'match_01',
            title: 'Bunker-Hof · SKIRMISH',
            outcome: 'VICTORY',
            durationSec: 184,
            damageDealt: 1680,
            healingDone: 210,
            accuracyPct: 74,
            replayId: 'replay_demo_01',
            mvpBot: 'HUNTER',
            createdAt: '2026-12-22 20:00',
          },
          {
            id: 'match_02',
            title: 'Semi-Arena · BELAGERUNG',
            outcome: 'DEFEAT',
            durationSec: 242,
            damageDealt: 1120,
            healingDone: 95,
            accuracyPct: 61,
            replayId: 'replay_demo_01',
            mvpBot: 'AEGIS',
            createdAt: '2026-12-22 19:20',
          },
        ];
    const filteredLogs = rawLogs.filter((l) => labLogFilter === 'ALL' || l.outcome === labLogFilter);
    const replayList = replayRecorder.listReplays();
    const activeReplay = replayRecorder.getReplay();
    const rState = replayRecorder.exportState();
    const curFrame = replayRecorder.getCurrentFrame();
    const xRayData = replayRecorder.inspectUnitAtFrame();

    const runAStats = activeReplay?.stats ?? { damageDealt: 1680, kills: 4, survivalRatio: 0.9, ammoEfficiency: 0.78, victory: true };
    const runBStats = { damageDealt: 1320, kills: 3, survivalRatio: 0.72, ammoEfficiency: 0.65, chipSuccessRate: 0.68, victory: false };
    const delta = computeRadarDelta(runBStats, runAStats);

    panelEl.innerHTML = `
      <div class="tw-panel">
        <div class="tw-panel-header">
          <div class="tw-panel-title">${BRANDING.CHRONICLE_HEADER} · LABOR &amp; ANALYSE</div>
          <button type="button" class="tw-btn" data-go-level="1">← Zurück</button>
        </div>
        <div class="tw-tab-bar">
          <button type="button" class="tw-tab-btn${labTab === 'chronicle' ? ' is-active' : ''}" data-lab-tab="chronicle">BATTLE_LOG_CHRONICLE (${rawLogs.length}/100)</button>
          <button type="button" class="tw-tab-btn${labTab === 'replay' ? ' is-active' : ''}" data-lab-tab="replay">FILM-REPLAY &amp; X-RAY (${replayList.length}/10)</button>
          <button type="button" class="tw-tab-btn${labTab === 'radar' ? ' is-active' : ''}" data-lab-tab="radar">4-ACHSEN-RADAR &amp; A/B-DELTA</button>
          <button type="button" class="tw-tab-btn${labTab === 'trophies' ? ' is-active' : ''}" data-lab-tab="trophies">RUHMESHALLE &amp; 12 TROPHÄEN</button>
        </div>
        ${labTab === 'chronicle' ? `
          <div class="tw-card" style="margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;">
            <div>
              <strong>HALL_OF_FAME</strong>
              <span class="tw-badge is-ok">Siege: ${prof.wins ?? 1}</span>
              <span class="tw-badge is-info">Höchste Welle: ${prof.highestWave ?? 1}</span>
              <span class="tw-badge is-mark">Rang: ${prof.rankId ?? 1}</span>
            </div>
            <div style="display:flex;gap:4px;">
              ${['ALL', 'VICTORY', 'DEFEAT'].map((f) => `<button type="button" class="tw-tab-btn${labLogFilter === f ? ' is-active' : ''}" data-log-filter="${f}">${f}</button>`).join('')}
            </div>
          </div>
          <div class="tw-chronicle-list">
            ${filteredLogs.map((log, idx) => {
              const dmgPct = Math.min(100, Math.round(((log.damageDealt ?? 0) / 2500) * 100));
              const healPct = Math.min(100, Math.round(((log.healingDone ?? 0) / 600) * 100));
              const expanded = labExpandedIdx === idx;
              return `
                <div class="tw-card tw-chronicle-card">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                    <div>
                      <strong>${log.title}</strong>
                      <span class="tw-badge ${log.outcome === 'VICTORY' ? 'is-ok' : 'is-danger'}">${log.outcome}</span>
                      <span class="tw-card-desc">${log.createdAt ?? ''} · ${log.durationSec ?? 0}s</span>
                    </div>
                    <div style="display:flex;gap:6px;">
                      <button type="button" class="tw-btn" data-log-expand="${idx}">${expanded ? 'Einklappen' : 'Details'}</button>
                      <button type="button" class="tw-btn tw-btn-primary" data-open-replay="${log.replayId ?? replayList[0]?.id ?? ''}">[REPLAY ÖFFNEN]</button>
                    </div>
                  </div>
                  <div class="tw-chronicle-bars">
                    <div><span>Schaden (${log.damageDealt ?? 0})</span><div class="tw-stat-bar"><i style="width:${dmgPct}%;background:#ff9100;"></i></div></div>
                    <div><span>Heilung (${log.healingDone ?? 0})</span><div class="tw-stat-bar"><i style="width:${healPct}%;background:#00e676;"></i></div></div>
                  </div>
                  ${expanded ? `<div class="tw-card-desc" style="margin-top:6px;">Trefferquote: ${log.accuracyPct ?? 0}% · MVP-Einheit: <strong>${log.mvpBot ?? 'SCOUT'}</strong></div>` : ''}
                </div>
              `;
            }).join('')}
          </div>
        ` : ''}
        ${labTab === 'replay' ? `
          <div class="tw-replay-layout">
            <div class="tw-panel tw-replay-log">
              <strong>TAKTIK-PROTOKOLL &amp; EVENT-LOG</strong>
              <div class="tw-replay-events">
                ${(activeReplay?.events ?? []).map((ev) => {
                  const pin = HIGHLIGHT_PINS[ev.pin] ?? HIGHLIGHT_PINS.RED;
                  return `<button type="button" class="tw-event-row" data-seek-frame="${ev.frameIndex}">
                    <span class="tw-pin-dot" style="background:${pin.color};"></span>
                    <span>[${ev.timeSec.toFixed(2)}s]</span>
                    <span>${ev.label}</span>
                  </button>`;
                }).join('')}
              </div>
              <button type="button" class="tw-btn" id="tw-replay-export" style="margin-top:8px;">Export .replay.json</button>
            </div>
            <div class="tw-replay-stage">
              <div class="tw-replay-viewport-wrap">
                <canvas id="tw-replay-canvas" width="460" height="280"></canvas>
                ${xRayData ? `
                  <div class="tw-xray-overlay ${xRayData.xRayActive ? 'is-xray' : ''}" id="tw-xray-card">
                    <div class="tw-xray-hdr">
                      <strong>${xRayData.xRayActive ? 'X-RAY INSPEKTOR (WIREFRAME)' : 'LIVE TELEMETRIE'}</strong>
                      <button type="button" class="tw-btn" id="tw-replay-xray-toggle">${rState.xRayEnabled ? 'X-RAY: AN' : 'X-RAY: AUS'}</button>
                    </div>
                    <div>Einheit: <strong>${xRayData.name}</strong> (${xRayData.chassisId})</div>
                    <div>HP: <strong>${xRayData.hp}/${xRayData.maxHp}</strong> · Panzerung: <strong>${xRayData.armor}</strong> · Ammo: <strong>${xRayData.ammo}/${xRayData.maxAmmo}</strong></div>
                    <div>Stance: <strong>${xRayData.stance}</strong> · Ziel: <strong>${xRayData.targetId ?? '—'}</strong></div>
                    <div class="tw-badge is-info">${xRayData.chipBanner}</div>
                    <div style="display:flex;gap:4px;margin-top:4px;flex-wrap:wrap;">
                      ${(curFrame?.units ?? []).map((u) => `<button type="button" class="tw-tab-btn${u.id === rState.selectedUnitId ? ' is-active' : ''}" data-xray-unit="${u.id}">${u.name}</button>`).join('')}
                    </div>
                  </div>
                ` : ''}
              </div>
              <div class="tw-replay-timeline">
                <button type="button" class="tw-btn" id="tw-replay-step-back">-1f</button>
                <button type="button" class="tw-btn tw-btn-primary" id="tw-replay-play">${rState.playing ? '❚❚ Pause' : '▶ Play'}</button>
                <button type="button" class="tw-btn" id="tw-replay-step-fwd">+1f</button>
                <div style="display:flex;gap:3px;">
                  ${REPLAY_SPEEDS.map((sp) => `<button type="button" class="tw-tab-btn${rState.playbackSpeed === sp ? ' is-active' : ''}" data-replay-speed="${sp}">${sp}x</button>`).join('')}
                </div>
                <input type="range" id="tw-replay-scrub" min="0" max="${Math.max(0, (activeReplay?.frames?.length ?? 1) - 1)}" value="${rState.currentFrameIdx}" style="flex:1;" />
                <span>${(curFrame?.timeSec ?? 0).toFixed(2)}s / ${(activeReplay?.durationSec ?? 0).toFixed(2)}s</span>
              </div>
              <div class="tw-pin-strip">
                ${(activeReplay?.events ?? []).map((ev) => {
                  const pin = HIGHLIGHT_PINS[ev.pin] ?? HIGHLIGHT_PINS.RED;
                  return `<span class="tw-badge" style="border-color:${pin.color};color:${pin.color};">${pin.id}: ${ev.timeSec.toFixed(1)}s</span>`;
                }).join('')}
              </div>
            </div>
          </div>
        ` : ''}
        ${labTab === 'radar' ? `
          <div class="tw-grid-2">
            <div class="tw-card" style="display:flex;flex-direction:column;align-items:center;">
              <strong>4-ACHSEN-RADAR-NETZ (BLAU = AKTUELL · GOLD = BASIS)</strong>
              ${buildRadarSvg(delta.a.axes, delta.b.axes)}
            </div>
            <div class="tw-card">
              <strong>A/B-DELTA VERGLEICHSTABELLE</strong>
              <table class="tw-sc-table">
                <thead><tr><th>Achse</th><th>Basis (Gold)</th><th>Aktuell (Blau)</th><th>Delta</th></tr></thead>
                <tbody>
                  ${delta.rows.map((r) => `
                    <tr>
                      <td>${r.label}</td>
                      <td>${r.a}</td>
                      <td>${r.b}</td>
                      <td><span class="tw-badge ${r.delta >= 0 ? 'is-ok' : 'is-danger'}">${r.delta >= 0 ? '+' : ''}${r.delta}</span></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        ` : ''}
        ${labTab === 'trophies' ? `
          <div class="tw-trophy-grid">
            ${TROPHY_CABINET_MILESTONES.map((t) => {
              const has = unlockedTrophies.has(t.id);
              return `<div class="tw-card tw-trophy-card ${has ? 'is-unlocked' : 'is-locked'}">
                <div class="tw-trophy-holo">${has ? '◈' : '◇'}</div>
                <strong>${t.label}</strong>
                <div class="tw-card-desc">${t.criteria}</div>
                <span class="tw-badge ${has ? 'is-ok' : 'is-warn'}">${has ? 'FREIGESCHALTET' : 'GESPERRT'}</span>
              </div>`;
            }).join('')}
          </div>
        ` : ''}
      </div>
    `;
    if (labTab === 'replay') drawReplayCanvas(panelEl);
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
      else if (subScreen === 'online_lobby') renderOnlineLobby(panelEl);
      else if (subScreen === 'league') renderLeagueView(panelEl);
      else if (subScreen === 'workshop') {
        workshopView.init({
          container: panelEl,
          state: ctxRef.state,
          saveManager: ctxRef.saveManager,
          audioEngine: ctxRef.audioEngine,
          onBack: () => setScreen(1, 'start'),
          onProfileUpdated: () => renderTopBar(),
          onDownloadText: (name, text) => ctxRef.onDownloadBytes?.(name, new TextEncoder().encode(text)),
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
      document.body.appendChild(visorEl);
      bindVisorEvents();
      renderTabVisor();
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

  function renderTabVisor() {
    if (!visorEl) return;
    const m = String(Math.floor(visorMatchTimeSec / 60)).padStart(2, '0');
    const s = String(Math.floor(visorMatchTimeSec % 60)).padStart(2, '0');
    const clusters = ['ALPHA', 'BRAVO', 'CHARLIE'];
    visorEl.innerHTML = `
      <div class="tw-modal-box tw-visor-frame">
        <div class="tw-panel-header">
          <div class="tw-panel-title">TAKTIK-VISIER [TAB] // SQUAD-KOORDINATION</div>
          <div style="display:flex;gap:8px;align-items:center;">
            <span class="tw-badge is-info" id="tw-visor-clock">MATCH-ZEIT: ${m}:${s}</span>
            <span class="tw-badge is-mark" id="tw-visor-energy">FUNK-ENERGIE: ${Math.round(visorFunkEnergy)}/100</span>
            <span class="tw-badge is-ok">TEAM-HP: 88%</span>
          </div>
        </div>
        <div class="tw-visor-grid">
          <div class="tw-visor-clusters">
            ${clusters.map((cl) => `
              <div class="tw-card tw-cluster-card">
                <div style="display:flex;justify-content:space-between;">
                  <strong>CLUSTER ${cl}</strong>
                  <span class="tw-badge is-info">2/2 AKTIV</span>
                </div>
                <div class="tw-card-desc">Befehl: ${visorClusterStances[cl]}</div>
                <div style="display:flex;gap:4px;margin-top:6px;">
                  ${['VORSTOSS', 'SICHERN', 'HALTEN'].map((st) => `
                    <button type="button" class="tw-tab-btn${visorClusterStances[cl] === st ? ' is-active' : ''}" data-cluster-id="${cl}" data-cluster-stance="${st}">${st}</button>
                  `).join('')}
                </div>
              </div>
            `).join('')}
            <div class="tw-card" style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="tw-btn tw-btn-primary" data-gocode="GO_A">[ GO_A: ZÜNDEN ] (15E)</button>
              <button type="button" class="tw-btn" data-gocode="GO_B">[ GO_B: ZÜNDEN ] (15E)</button>
            </div>
          </div>
          <div class="tw-visor-center">
            <div class="tw-visor-brackets">
              <span class="tw-badge is-danger">[◈] AEGIS_BOT - 34m FEINDLICH</span>
              <span class="tw-badge is-mark">GO_A · FLANK</span>
              <span class="tw-badge is-info">GEISTER-PING (WELLE)</span>
              <span class="tw-badge is-ok">[F]-UPLINK: 0.0s</span>
            </div>
            <canvas id="tw-visor-minimap" width="420" height="310" style="border:1px solid rgba(0,216,255,0.4);background:#090d12;width:100%;"></canvas>
            <div class="tw-card-desc">LMB: Wegpunkt / SMART_PING · RMB-Ziehen: TACTICAL_SKETCH_PEN (6.0s Allianz-Skizze)</div>
          </div>
        </div>
        <div class="tw-visor-actionbar">
          <div class="tw-visor-override-group">
            <span>LIVE-CHIP-OVERRIDE [30E]:</span>
            <button type="button" class="tw-btn" data-chip-override="A_TAUNT">[A_TAUNT (AGGRO)]</button>
            <button type="button" class="tw-btn" data-chip-override="A_FLANK">[A_FLANK (FLANKE)]</button>
            <button type="button" class="tw-btn" data-chip-override="A_SMOKE_COVER">[A_SMOKE_COVER]</button>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="tw-btn" id="tw-visor-ghostping">GEISTER-PING [25E]</button>
            <button type="button" class="tw-btn" id="tw-visor-cargo">CARGO_DRONE (${visorLowFlight ? 'Tiefflug AN' : 'Hochflug'})</button>
            <button type="button" class="tw-btn" id="tw-visor-recon">RECON_SWEEP [60E]</button>
            <button type="button" class="tw-btn" id="tw-visor-tow">[BERGEN / ABSCHLEPPEN]</button>
            <button type="button" class="tw-btn tw-btn-danger" id="tw-visor-ceasefire">TACTICAL_CEASEFIRE</button>
          </div>
        </div>
      </div>
    `;
  }

  function bindVisorEvents() {
    if (!visorEl || visorEl.__twVisorBound) return;
    visorEl.__twVisorBound = true;
    visorEl.addEventListener('click', (e) => {
      const stBtn = e.target.closest?.('[data-cluster-stance]');
      if (stBtn) {
        const cl = stBtn.getAttribute('data-cluster-id');
        const st = stBtn.getAttribute('data-cluster-stance');
        visorClusterStances[cl] = st;
        ctxRef.onTacticalAction?.('clusterStance', { clusterId: cl, stance: st });
        renderTabVisor();
        const c = visorEl.querySelector('#tw-visor-minimap');
        if (c && ctxRef.currentArena) minimap.init({ canvas: c, arena: ctxRef.currentArena });
        return;
      }
      const goBtn = e.target.closest?.('[data-gocode]');
      if (goBtn) {
        const code = goBtn.getAttribute('data-gocode');
        visorFunkEnergy = Math.max(0, visorFunkEnergy - 15);
        ctxRef.onTacticalAction?.('goCode', { code });
        renderTabVisor();
        return;
      }
      const chipBtn = e.target.closest?.('[data-chip-override]');
      if (chipBtn) {
        const actionId = chipBtn.getAttribute('data-chip-override');
        visorFunkEnergy = Math.max(0, visorFunkEnergy - 30);
        ctxRef.onTacticalAction?.('chipOverride', { actionId });
        renderTabVisor();
        return;
      }
      if (e.target.id === 'tw-visor-cargo') {
        visorLowFlight = !visorLowFlight;
        ctxRef.onTacticalAction?.('cargoDrone', { lowFlight: visorLowFlight });
        renderTabVisor();
        return;
      }
      if (e.target.id === 'tw-visor-ghostping') {
        visorFunkEnergy = Math.max(0, visorFunkEnergy - 25);
        ctxRef.onTacticalAction?.('ghostPing', {});
        renderTabVisor();
        return;
      }
      if (e.target.id === 'tw-visor-recon') {
        visorFunkEnergy = Math.max(0, visorFunkEnergy - 60);
        ctxRef.onTacticalAction?.('reconSweep', {});
        renderTabVisor();
        return;
      }
      if (e.target.id === 'tw-visor-tow') {
        ctxRef.onTacticalAction?.('towRecover', {});
        return;
      }
      if (e.target.id === 'tw-visor-ceasefire') {
        ctxRef.onTacticalAction?.('ceasefire', {});
      }
    });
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
      const lvl2Tab = e.target.closest?.('[data-level2-tab]');
      if (lvl2Tab) {
        setScreen(2, lvl2Tab.getAttribute('data-level2-tab'));
        return;
      }
      const labTabBtn = e.target.closest?.('[data-lab-tab]');
      if (labTabBtn) {
        labTab = labTabBtn.getAttribute('data-lab-tab');
        renderLabPanel(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      const logFilterBtn = e.target.closest?.('[data-log-filter]');
      if (logFilterBtn) {
        labLogFilter = logFilterBtn.getAttribute('data-log-filter');
        renderLabPanel(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      const logExpandBtn = e.target.closest?.('[data-log-expand]');
      if (logExpandBtn) {
        const idx = parseInt(logExpandBtn.getAttribute('data-log-expand'), 10);
        labExpandedIdx = labExpandedIdx === idx ? -1 : idx;
        renderLabPanel(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      const openRepBtn = e.target.closest?.('[data-open-replay]');
      if (openRepBtn) {
        const rid = openRepBtn.getAttribute('data-open-replay');
        if (rid) replayRecorder.loadReplay(rid);
        labTab = 'replay';
        renderLabPanel(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      const seekBtn = e.target.closest?.('[data-seek-frame]');
      if (seekBtn) {
        replayRecorder.seekFrame(parseInt(seekBtn.getAttribute('data-seek-frame'), 10));
        replayRecorder.pause();
        renderLabPanel(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      const xUnitBtn = e.target.closest?.('[data-xray-unit]');
      if (xUnitBtn) {
        replayRecorder.selectUnit(xUnitBtn.getAttribute('data-xray-unit'));
        renderLabPanel(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      const speedBtn = e.target.closest?.('[data-replay-speed]');
      if (speedBtn) {
        replayRecorder.setSpeed(parseFloat(speedBtn.getAttribute('data-replay-speed')));
        renderLabPanel(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      if (e.target.id === 'tw-replay-play') {
        replayRecorder.togglePlay();
        renderLabPanel(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      if (e.target.id === 'tw-replay-step-back') {
        replayRecorder.stepFrame(-1);
        renderLabPanel(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      if (e.target.id === 'tw-replay-step-fwd') {
        replayRecorder.stepFrame(1);
        renderLabPanel(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      if (e.target.id === 'tw-replay-xray-toggle') {
        replayRecorder.toggleXRay();
        renderLabPanel(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      if (e.target.id === 'tw-replay-export') {
        const exp = replayRecorder.exportReplayJson();
        if (exp) ctxRef.onDownloadBytes?.(exp.filename, new TextEncoder().encode(exp.json));
        return;
      }
      const lobbyFmtBtn = e.target.closest?.('[data-lobby-format]');
      if (lobbyFmtBtn) {
        lobbyFormat = lobbyFmtBtn.getAttribute('data-lobby-format');
        renderOnlineLobby(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      const bracketBtn = e.target.closest?.('[data-league-bracket]');
      if (bracketBtn) {
        leagueBracket = bracketBtn.getAttribute('data-league-bracket');
        renderLeagueView(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      const modeTile = e.target.closest?.('[data-mode-tile]');
      if (modeTile) {
        selectedMode = modeTile.getAttribute('data-mode-tile');
        if (selectedMode === 'online_lobby') setScreen(2, 'online_lobby');
        else if (selectedMode === 'league') setScreen(2, 'league');
        else renderBattleHub(shellEl.querySelector('#tw-screen-panel'));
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
      if (e.target.id === 'tw-replay-scrub') {
        replayRecorder.seekFrame(parseInt(e.target.value, 10));
        replayRecorder.pause();
        renderLabPanel(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      if (e.target.id === 'tw-prep-vector') {
        targetVectorDeg = parseInt(e.target.value, 10) || 0;
        const lbl = shellEl.querySelector('#tw-prep-vec-val');
        if (lbl) lbl.textContent = `${targetVectorDeg}°`;
        return;
      }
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
      replayRecorder.init();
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
          renderTabVisor();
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

      if (currentSubScreen === 'lab' && labTab === 'replay') {
        const beforeIdx = replayRecorder.exportState().currentFrameIdx;
        replayRecorder.update(dt);
        if (replayRecorder.exportState().currentFrameIdx !== beforeIdx && shellEl) {
          renderLabPanel(shellEl.querySelector('#tw-screen-panel'));
        }
      }

      if (typeof ctx.matchTimeSec === 'number') visorMatchTimeSec = ctx.matchTimeSec;
      if (typeof ctx.commandEnergy === 'number') visorFunkEnergy = ctx.commandEnergy;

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
