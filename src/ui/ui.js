/**
 * TACTICAL WARFARE (v1.4-final) — 3-Level Navigation & UI Orchestrator (P3/P4/P5)
 * Source: docs/specs/05_SPEC_UI_EDITORS_REPLAY.md §2 & 06_SPEC_MODES_MULTIPLAYER_META.md
 * - Level 1: Startscreen (Transparent Live 3D Hangar, Top Status Bar, EXACT 5 Main Tiles, Onboarding, Corner Tools)
 * - Level 2: Kampf-Zentrale (Step A: 10 Mode Tiles, Step B: 3-Column Pre-Battle-Prep, Online-Lobby, League)
 * - Level 3: In-Game HUD + TAB-Taktik-Visier + V-Quick-Chat + F1-Spickzettel + ESC-Pause + FPS Counter
 */

import {
  BRANDING,
  CHASSIS_STATS,
  CHIP_CATALOG,
  COMMANDER_RANKS_TABLE,
  POWER_BRACKETS,
  QUICK_CHAT_CATALOG,
  SQUAD_EMBLEM_CATALOG,
  TRAINING_FOCUS_TEMPLATES,
  TROPHY_CABINET_MILESTONES,
  UI_THROTTLE_CONFIG,
  calculatePowerScore,
  getPowerBracket,
} from '../config/balanceConfig.js';
import { CORE_EVENTS } from '../core/eventBus.js';
import { createUiDirtyThrottle } from './uiDirtyThrottle.js';
import { AI_DOCTRINES, CLUSTER_TEMPLATES } from '../gameplay/botManager.js';
import { careerManager } from '../gameplay/careerManager.js';
import {
  CHALLENGES_CATALOG,
  MISSIONS_CATALOG,
  modeManager,
} from '../gameplay/modeManager.js';
import {
  HIGHLIGHT_PINS,
  REPLAY_SPEEDS,
  computeRadarDelta,
  replayRecorder,
} from '../gameplay/replayRecorder.js';
import { editorSystem } from '../tools/editor.js';
import { buildAiProfileCard, isAiProfilePayload, renderAiProfileCardHtml } from './aiProfileCard.js';
import { chipEditor } from './chipEditor.js';
import { dispatchCard } from './dispatchCard.js';
import { fieldManualModal } from './fieldManualModal.js';
import { minimap } from './minimap.js';
import { generateCoachTips, selectBonusMvpAwards, selectMvpAwards } from './mvpPodium.js';
import { settingsModal } from './settingsModal.js';
import { tooltipManager } from './tooltipManager.js';
import { createUnitGalleryModal } from './unitGalleryModal.js';
import { workshopView } from './workshopView.js';

export const ONLINE_LOBBY_FORMATS = Object.freeze([
  Object.freeze({ id: '1v1', label: '1v1 Duell', players: 2, threeTeam: false }),
  Object.freeze({ id: '2v1', label: '2v1 Asymmetrisch', players: 3, threeTeam: false }),
  Object.freeze({ id: '2v2', label: '2v2 Allianz', players: 4, threeTeam: false }),
  Object.freeze({ id: '3v2', label: '3v2 Allianz', players: 5, threeTeam: false }),
  Object.freeze({ id: '3v3', label: '3v3 Allianz', players: 6, threeTeam: false }),
  Object.freeze({ id: '4v1', label: '4v1 Boss-Hunt', players: 5, threeTeam: false }),
  Object.freeze({ id: '5v1', label: '5v1 Belagerung', players: 6, threeTeam: false }),
  Object.freeze({ id: '2v2v2', label: '2v2v2 Wabe', players: 6, threeTeam: true }),
  Object.freeze({ id: '1v1v1', label: '1v1v1 Drei-Wege', players: 3, threeTeam: true }),
]);

export const SPICKZETTEL_SECTIONS = Object.freeze([
  Object.freeze({
    title: 'BEWEGUNG & KAMPF',
    items: Object.freeze([
      Object.freeze({ key: 'WASD', desc: 'Bewegen' }),
      Object.freeze({ key: 'LMB / RMB', desc: 'Feuern / Zielen (Scope)' }),
      Object.freeze({ key: 'R', desc: 'Nachladen' }),
      Object.freeze({ key: '1–3', desc: 'Waffenslot wechseln' }),
      Object.freeze({ key: '4', desc: 'Granate / Frag' }),
      Object.freeze({ key: 'E / B', desc: 'Interagieren / Waffenrad' }),
    ]),
  }),
  Object.freeze({
    title: 'KAMERA & UPLINK',
    items: Object.freeze([
      Object.freeze({ key: 'J', desc: 'Bot-Uplink (Nächster)' }),
      Object.freeze({ key: '1–6', desc: 'Re-Boot / Slot-Sprung' }),
      Object.freeze({ key: 'C', desc: 'Leitstand / Drohne' }),
      Object.freeze({ key: 'T', desc: 'Top-Down Taktik' }),
      Object.freeze({ key: 'LEERTASTE', desc: 'Freeze / Alarm-Uplink' }),
    ]),
  }),
  Object.freeze({
    title: 'SQUAD-BEFEHLE',
    items: Object.freeze([
      Object.freeze({ key: 'Q', desc: 'Halten' }),
      Object.freeze({ key: 'X', desc: 'Folgen / Halbkreis' }),
      Object.freeze({ key: 'H', desc: 'Deckung / Schutz' }),
      Object.freeze({ key: 'G', desc: 'Rückzug' }),
      Object.freeze({ key: 'F+1..8', desc: 'Taktik-Makros' }),
    ]),
  }),
  Object.freeze({
    title: 'PING & FUNK',
    items: Object.freeze([
      Object.freeze({ key: 'MITTELKLICK', desc: 'Kurz = Smart-Ping · Halten = Radialmenü' }),
      Object.freeze({ key: 'Y', desc: 'Smart-Ping' }),
      Object.freeze({ key: 'TAB', desc: 'Taktik-Visier' }),
      Object.freeze({ key: 'V', desc: 'Quick-Chat' }),
    ]),
  }),
  Object.freeze({
    title: 'SYSTEM',
    items: Object.freeze([
      Object.freeze({ key: 'F1', desc: 'Spickzettel' }),
      Object.freeze({ key: 'SHIFT+F1', desc: 'Codex / Handbuch' }),
      Object.freeze({ key: 'F2', desc: 'Audio-Mixer' }),
      Object.freeze({ key: 'F3', desc: 'Stats-Konsole' }),
      Object.freeze({ key: 'STRG+E', desc: 'Arena-Testpanel' }),
      Object.freeze({ key: 'ESC', desc: 'Menü / Schließen' }),
    ]),
  }),
]);

export function renderSpickzettelHtml() {
  return `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
      <strong style="color:#00d8ff;font-size:12px;">KONTEXT-LIVE-SPICKZETTEL [F1]</strong>
      <span class="tw-badge is-info">KEINE DOPPELBELEGUNG</span>
    </div>
    <div class="tw-spick-grid">
      ${SPICKZETTEL_SECTIONS.map((sec) => `
        <div class="tw-spick-sec">
          <div class="tw-spick-sec-title">${sec.title}</div>
          ${sec.items.map((it) => `<div><span class="tw-num" style="color:#ffd600;">${it.key}</span>: ${it.desc}</div>`).join('')}
        </div>
      `).join('')}
    </div>
  `;
}

export const MAIN_NAV_BUTTONS = Object.freeze([
  { id: 'battle_hub', label: 'EINSATZ STARTEN', sub: 'Solo, Koop, Online-Lobby & Liga', icon: 'play', primary: true },
  { id: 'workshop', label: 'WERKSTATT & SQUAD', sub: '17 Chassis, 62 Chips & Battleplan', icon: 'wrench', primary: false },
  { id: 'editors', label: 'ARENA- & SEKTOR-EDITOR', sub: '2D/3D-Karten, Prefabs & Map-TÜV', icon: 'grid', primary: false },
  { id: 'lab', label: 'LABOR & ANALYSE', sub: 'Gefechtsprotokoll, Radar & Replays', icon: 'radar', primary: false },
  { id: 'import_export', label: 'IMPORT / EXPORT (JSON)', sub: 'Squads, Arenen & .twarfare.bak', icon: 'swap', primary: false },
]);

const MODE_TILES = [
  { id: 'solo_std', title: 'Solo-Run (Standard)', size: '50x50', slots: '3–5 Slots', control: 'Ego + Drohne', desc: 'Klassisches Squad-Gefecht gegen KI-Doktrinen.' },
  { id: 'solo_large', title: 'Solo-Run (Groß)', size: '80x80', slots: '4–6 Slots', control: 'Ego + Drohne', desc: 'Erweiterte 80x80 Arena mit Fahrzeug-Korridoren & Elite-Anker.' },
  { id: 'squad_vs_squad', title: 'Squad vs Squad', size: '60x60', slots: '3–6 Slots', control: 'Auto / Possession', desc: 'Symmetrisches 6v6 Taktik-Duell.' },
  { id: 'mass_warfare', title: BRANDING.MASS_WARFARE_MODE_LABEL, size: '120x120', slots: '50v50', control: 'Leitposten / Worker', desc: 'Staggered 50v50 Großschlacht mit Web Worker.' },
  { id: 'missions_coop', title: 'Einsatz-Missionen & Wellen (Solo / 2P-Koop)', size: '60–80', slots: '7 Missionen', control: 'Solo / 2P-Koop', desc: 'Taktische Aufträge & HORDE_BASTION (5 Wellen).' },
  { id: 'endless_siege', title: 'Endlose Belagerung', size: '80x80', slots: 'Endlos', control: 'Extract-or-Push', desc: 'Steigende Wellen mit SURVIVAL_GHOST_PACEMAKER.' },
  { id: 'online_lobby', title: 'Online-Lobby (Host / Beitreten)', size: '60–200', slots: '2–6 SPIELER', control: 'WebRTC / WEGO', desc: '6-stelliger Raum-Code, 2–6 Spieler (1v1–5v1 / 3-Team), WEGO & 2 Spectator-Slots.' },
  { id: 'league', title: 'Liga', size: 'Bracket', slots: '1v1 Baum', control: 'Drohne (PS)', desc: 'Gewertete Brackets (Bronze–Heavy) & Saison-Rangliste.' },
  { id: 'training_gen', title: 'Trainings-Generator', size: '40/60/80', slots: 'Auto-Match', control: 'Fokus-Übung', desc: 'Dynamisches Trainings-Szenario nach Fokus & Seed.' },
  { id: 'custom_campaign', title: 'Custom / Herausforderungen / Mini-Kampagnen', size: '20–200', slots: '3–5 Stufen', control: 'Szenario', desc: 'Eigene .arena.json & .campaign.json.' },
];

const QUICK_DOCTRINE_LOADOUTS = [
  { id: 'TAG_STANDARD', label: '1: Tag-Vorstoß' },
  { id: 'NACHT_STURM', label: '2: Nacht+Sturm' },
  { id: 'ANTI_PANZER', label: '3: Anti-Panzer' },
];

const DOCTRINE_SUMMARIES = {
  EISENFAUST: 'Schwere Panzerung, Sperrfeuer-Doktrin & Belagerungs-Korridore.',
  PHANTOM_ZELLE: 'Tarn-Flanken, Tunnel-Sapper (MOLE_SAPPER) & Hinterhalte.',
  BLITZ_SCHWARM: 'Hochmobile Aufklärer, Minen-Drohnen & schnelle Relais-Einnahme.',
};

const PREP_ARENA_OPTIONS = [
  { id: 'bunker_courtyard', label: 'Bunker-Hof Wabe (40x40)' },
  { id: 'hex_fortress', label: 'Waben-Festung (50x50)' },
  { id: 'semi_default', label: 'Semi-Generator (50x50)' },
  { id: 'firing_range', label: 'Schießstand (30x30)' },
];

function getNavIconSvg(iconId) {
  const attrs = 'class="tw-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
  switch (iconId) {
    case 'play':
      return `<svg ${attrs}><polygon points="6,4 20,12 6,20"/></svg>`;
    case 'wrench':
      return `<svg ${attrs}><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2-2 2.6-2.6z"/></svg>`;
    case 'grid':
      return `<svg ${attrs}><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>`;
    case 'radar':
      return `<svg ${attrs}><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><line x1="12" y1="12" x2="18" y2="6"/><circle cx="12" cy="12" r="1.2"/></svg>`;
    case 'swap':
      return `<svg ${attrs}><polyline points="17 2 21 6 17 10"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><polyline points="7 22 3 18 7 14"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>`;
    default:
      return `<svg ${attrs}><rect x="4" y="4" width="16" height="16"/></svg>`;
  }
}

function getUnitThumbSvg(chassisId = 'hunter') {
  const key = String(chassisId).toLowerCase();
  if (key.includes('tank') || key.includes('apc') || key.includes('juggernaut')) {
    return '<svg class="tw-icon" viewBox="0 0 24 24"><rect x="3" y="10" width="18" height="8" rx="1"/><rect x="7" y="6" width="8" height="5"/><line x1="15" y1="8" x2="22" y2="8" stroke="currentColor" stroke-width="2"/></svg>';
  }
  if (key.includes('drone')) {
    return '<svg class="tw-icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M4 7l5 5-5 5m16-10l-5 5 5 5"/></svg>';
  }
  if (key.includes('aegis')) {
    return '<svg class="tw-icon" viewBox="0 0 24 24"><path d="M12 2 4 5v6.5C4 16.9 7.4 21 12 22c4.6-1 8-5.1 8-10.5V5l-8-3z"/></svg>';
  }
  if (key.includes('mule') || key.includes('engi')) {
    return '<svg class="tw-icon" viewBox="0 0 24 24"><rect x="4" y="8" width="16" height="11" rx="1"/><path d="M8 8V5h8v3"/></svg>';
  }
  return '<svg class="tw-icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="2"/></svg>';
}

const EMBLEM_ICON_PATHS = {
  blitz: '<polygon points="14,1 3,14 11,14 9,23 21,9 13,9"/>',
  totenkopf: '<path d="M12 2a8 8 0 0 0-6 13.3V19h3v3h6v-3h3v-3.7A8 8 0 0 0 12 2zm-3 10a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm6 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z"/>',
  zahnrad: '<path d="M10.5 2h3l.6 2.6a7.5 7.5 0 0 1 1.9.8l2.3-1.4 2.1 2.1-1.4 2.3a7.5 7.5 0 0 1 .8 1.9L22 10.5v3l-2.6.6a7.5 7.5 0 0 1-.8 1.9l1.4 2.3-2.1 2.1-2.3-1.4a7.5 7.5 0 0 1-1.9.8L13.5 22h-3l-.6-2.6a7.5 7.5 0 0 1-1.9-.8l-2.3 1.4-2.1-2.1 1.4-2.3a7.5 7.5 0 0 1-.8-1.9L2 13.5v-3l2.6-.6a7.5 7.5 0 0 1 .8-1.9L4 5.7l2.1-2.1 2.3 1.4a7.5 7.5 0 0 1 1.9-.8L10.5 2zM12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z"/>',
  schild: '<path d="M12 2 4 5v6.5C4 16.9 7.4 21 12 22c4.6-1 8-5.1 8-10.5V5l-8-3z"/>',
  maulwurf: '<path d="M4 18h16v2H4v-2zm2-2 3-7 3 2 3-2 3 7H6zm4-9 2-4 2 4h-4z"/>',
  adler: '<path d="M2 7c4 0 6.5 1.5 8 4l2-3 2 3c1.5-2.5 4-4 8-4-1.5 4-4 6.5-7 7.5l2 5.5-5-3-5 3 2-5.5C6 13.5 3.5 11 2 7z"/>',
  stern: '<polygon points="12,2 15.1,8.3 22,9.3 17,14.1 18.2,21 12,17.7 5.8,21 7,14.1 2,9.3 8.9,8.3"/>',
  fadenkreuz: '<path d="M11 2h2v4h-2V2zm0 16h2v4h-2v-4zM2 11h4v2H2v-2zm16 0h4v2h-4v-2zM12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm0 2a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm-1 3h2v2h-2v-2z"/>',
};

function renderEmblemMiniSvg(emblem) {
  const shapeId = Number.isFinite(emblem?.shapeId) ? emblem.shapeId : 0;
  const iconName = typeof emblem?.symbol === 'string'
    ? emblem.symbol
    : (SQUAD_EMBLEM_CATALOG.icons?.[emblem?.iconId ?? 0] ?? 'blitz');
  const primary = emblem?.primaryColor ?? '#2979FF';
  const accent = emblem?.accentColor ?? emblem?.secondaryColor ?? '#FFD600';
  const frame = shapeId % 3 === 1
    ? `<polygon points="12,1 22,7 20,18 12,23 4,18 2,7" fill="${primary}33" stroke="${primary}" stroke-width="1.6"/>`
    : shapeId % 3 === 2
      ? `<polygon points="12,1 23,12 12,23 1,12" fill="${primary}33" stroke="${primary}" stroke-width="1.6"/>`
      : `<rect x="2" y="2" width="20" height="20" rx="${[2, 5, 9][shapeId % 3]}" fill="${primary}33" stroke="${primary}" stroke-width="1.6"/>`;
  const inner = EMBLEM_ICON_PATHS[iconName] ?? EMBLEM_ICON_PATHS.blitz;
  return `
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      ${frame}
      <g transform="translate(5 5) scale(0.58)" fill="${accent}">${inner}</g>
    </svg>
  `;
}

function renderStatBar(pct, total = 14, variant = 'is-filled') {
  const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
  const filledCount = Math.round((clamped / 100) * total);
  const segs = Array.from(
    { length: total },
    (_, i) => `<span class="tw-stat-seg${i < filledCount ? ` ${variant}` : ''}"></span>`,
  ).join('');
  return `<div class="tw-stat-bar" aria-label="${Math.round(clamped)}%">${segs}</div>`;
}

export function createUiManager() {
  let shellEl = null;
  let fpsEl = null;
  let visorEl = null;
  let quickChatEl = null;
  let spickEl = null;
  let metricsEl = null;
  let envEl = null;
  let radioEl = null;
  const uiThrottle = createUiDirtyThrottle({ targetHz: UI_THROTTLE_CONFIG.targetHz });
  let uiEventUnsubs = [];
  let lastMetricsHtml = '';
  let lastEnvHtml = '';

  let currentLevel = 1; // 1 = Start, 2 = Hub/Subscreen, 3 = In-Game
  let currentSubScreen = 'start'; // start | battle_hub | prep | online_lobby | league | workshop | editors | lab | import_export
  let selectedMode = 'solo_std';
  let prepArenaId = 'bunker_courtyard';
  let prepDoctrineId = 'EISENFAUST';
  let prepProjection = 'TOP_DOWN'; // TOP_DOWN | ISO
  let prepActiveCluster = 'ALPHA';
  let prepFormationTemplate = 'Speerspitze';
  let prepQuickLoadout = 'TAG_STANDARD';
  let lobbyFormat = '2v2v2';
  let lobbyModeType = 'WEBRTC'; // WEBRTC | WEGO
  let lobbyMapSize = '100';
  let lobbyComms = 'TEXT_SCHNELLFUNK';
  let lobbyRoomCode = 'TW4829';
  let leagueBracket = 'SILBER';
  let importedLeagueChallenger = null;
  let lastImportedAiProfile = null;
  let targetVectorDeg = 0;
  let intelDecrypted = false;
  let intelNotice = '';
  let soundsReloadNote = '';
  let labTab = 'chronicle'; // chronicle | replay | radar | roster | trophies
  let labLogFilter = 'ALL'; // ALL | VICTORY | DEFEAT
  let labExpandedIdx = 0;
  let rosterFilter = 'ALL'; // ALL | ACTIVE | RESERVE | ACE_3
  let rosterSortBy = 'KILLS';
  let abCompareMode = 'BOT_VERSION'; // BOT_VERSION | TYPE_COMPARE | TEAM_COMPARE
  let selectedMissionId = MISSIONS_CATALOG[0].id;
  let selectedMissionCoop = false;
  let selectedChallengeId = CHALLENGES_CATALOG[0].id;
  let selectedCampaignId = 'camp_iron_front';
  let postMatchSummary = null;
  let postMatchModalOpen = false;
  let postMatchCloseFn = null;
  let extractModalOpen = false;
  let extractModalEl = null;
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
  let unitGalleryModal = null;
  let skirmishPreviewEl = null;
  let sessionEndedEl = null;

  function ensureUnitGalleryModal() {
    if (!unitGalleryModal) {
      unitGalleryModal = createUnitGalleryModal({
        audioEngine: ctxRef.audioEngine,
        onClose: () => ctxRef.onOverlayStateChange?.(),
      });
    }
    return unitGalleryModal;
  }

  function closeSkirmishPreviewModal() {
    if (!skirmishPreviewEl) return;
    skirmishPreviewEl.remove();
    skirmishPreviewEl = null;
    ctxRef.onOverlayStateChange?.();
  }

  function openSkirmishPreviewModal() {
    if (typeof document === 'undefined') return;
    closeSkirmishPreviewModal();
    const wrap = document.createElement('div');
    wrap.className = 'tw-modal-backdrop';
    wrap.id = 'tw-skirmish-preview-modal';
    wrap.innerHTML = `
      <div class="tw-panel tw-modal" style="width:min(760px,95vw);padding:16px;display:flex;flex-direction:column;gap:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <div>
            <strong style="color:#00d8ff;font-size:15px;">ARENA-DUELL / TEAM-SKIRMISH [VORSCHAU · 2–6 SPIELER]</strong>
            <div class="tw-muted" style="font-size:11px;">Konfigurations-Vorschau für kommende Mehrteam- &amp; Duell-Modi (2–6 SPIELER)</div>
          </div>
          <button type="button" class="tw-btn" id="tw-skirmish-close">✕ Schließen [ESC]</button>
        </div>

        <div class="tw-badge is-mark" style="padding:8px 10px;font-size:11px;">
          VORSCHAU-HINWEIS: Reines UI-Mockup — noch keine Match-Start-Logik hinterlegt.
        </div>

        <div class="tw-skirmish-preview-grid">
          <div class="tw-card" style="padding:10px;display:flex;flex-direction:column;gap:8px;">
            <strong style="font-size:12px;color:#00d8ff;">TEAM-AUFTEILUNG (2–6 SPIELER)</strong>
            <div style="display:flex;flex-wrap:wrap;gap:6px;" id="tw-skirmish-teams">
              ${ONLINE_LOBBY_FORMATS.map((f) => `
                <button type="button" class="tw-tab-btn${f.id === '2v2' ? ' is-active' : ''}" data-sk-team="${f.id}">${f.id}</button>
              `).join('')}
            </div>

            <strong style="font-size:12px;color:#00d8ff;margin-top:4px;">ARENA-TYP &amp; GRÖSSE</strong>
            <div style="display:flex;gap:6px;">
              <button type="button" class="tw-tab-btn is-active" data-sk-type="labyrinth" style="flex:1;">Labyrinth</button>
              <button type="button" class="tw-tab-btn" data-sk-type="random" style="flex:1;">Zufalls-Arena</button>
            </div>
            <select class="tw-select" aria-label="Skirmish Arena-Größe">
              <option value="40">40 x 40 (Kompakt)</option>
              <option value="60" selected>60 x 60 (Standard)</option>
              <option value="80">80 x 80 (Groß)</option>
              <option value="120">120 x 120 (Taktisch)</option>
            </select>
          </div>

          <div class="tw-card" style="padding:10px;display:flex;flex-direction:column;gap:8px;">
            <strong style="font-size:12px;color:#ffd600;">UMWELT &amp; EVENTS</strong>
            <label class="tw-check-inline"><input type="checkbox" checked /> Winter / Schnee (Schneesturm)</label>
            <label class="tw-check-inline"><input type="checkbox" checked /> Dynamischer Wind (Ballistik)</label>
            <label class="tw-check-inline"><input type="checkbox" /> Periodisches Bombardement</label>
            <label class="tw-check-inline"><input type="checkbox" /> Erdbeben / Tektonik</label>
            <label class="tw-check-inline"><input type="checkbox" /> EMP-Störwellen</label>
          </div>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <span class="tw-muted" id="tw-skirmish-summary" style="font-size:11px;">Gewählt: 2v2 · Labyrinth · 60 x 60</span>
          <button type="button" class="tw-btn" id="tw-skirmish-ok">Vorschau schließen</button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
    skirmishPreviewEl = wrap;
    ctxRef.onOverlayStateChange?.();

    let selTeam = '2v2';
    let selType = 'Labyrinth';
    const updateSummary = () => {
      const s = wrap.querySelector('#tw-skirmish-summary');
      const sz = wrap.querySelector('select')?.value ?? '60';
      if (s) s.textContent = `Gewählt: ${selTeam} · ${selType} · ${sz} x ${sz} (Vorschau)`;
    };

    wrap.addEventListener('click', (ev) => {
      if (ev.target === wrap || ev.target.closest?.('#tw-skirmish-close') || ev.target.closest?.('#tw-skirmish-ok')) {
        closeSkirmishPreviewModal();
        return;
      }
      const tBtn = ev.target.closest?.('[data-sk-team]');
      if (tBtn) {
        wrap.querySelectorAll('[data-sk-team]').forEach((b) => b.classList.remove('is-active'));
        tBtn.classList.add('is-active');
        selTeam = tBtn.getAttribute('data-sk-team') || '2v2';
        updateSummary();
        return;
      }
      const tyBtn = ev.target.closest?.('[data-sk-type]');
      if (tyBtn) {
        wrap.querySelectorAll('[data-sk-type]').forEach((b) => b.classList.remove('is-active'));
        tyBtn.classList.add('is-active');
        selType = tyBtn.getAttribute('data-sk-type') === 'random' ? 'Zufalls-Arena' : 'Labyrinth';
        updateSummary();
      }
    });
    wrap.querySelector('select')?.addEventListener('change', updateSummary);
  }

  async function exitGameSession() {
    try {
      await ctxRef.saveManager?.saveProfile?.(ctxRef.state?.getSlice?.('meta'));
    } catch {
      // ignore save errors on exit
    }
    try {
      window.close();
    } catch {
      // Browser may block window.close() for non-script-opened tabs
    }
    if (typeof document !== 'undefined' && !sessionEndedEl) {
      const el = document.createElement('div');
      el.className = 'tw-session-ended';
      el.innerHTML = `
        <div class="tw-panel tw-session-ended-card">
          <strong style="color:#00d8ff;font-size:18px;">SITZUNG BEENDET</strong>
          <p style="color:#c9d1d9;font-size:13px;margin:0;">
            Dein Commander-Profil wurde gespeichert. Du kannst dieses Browser-Tab jetzt sicher schließen.
          </p>
          <button type="button" class="tw-btn tw-btn-primary" id="tw-session-resume-btn">Zurück zum Hauptmenü</button>
        </div>
      `;
      document.body.appendChild(el);
      sessionEndedEl = el;
      el.querySelector('#tw-session-resume-btn')?.addEventListener('click', () => {
        el.remove();
        sessionEndedEl = null;
      });
    }
  }

  function getMeta() {
    return ctxRef.state?.getSlice?.('meta') ?? {};
  }

  function computeSquadPower(meta) {
    const roster = meta.squadState?.roster ?? [];
    if (roster.length === 0) return 540;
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
    const rank = COMMANDER_RANKS_TABLE.find((r) => r.rankId === (prof.rankId ?? 1)) ?? COMMANDER_RANKS_TABLE[0];
    const power = computeSquadPower(meta);
    const bracket = getPowerBracket(power);
    const emb = sq.squadEmblem ?? SQUAD_EMBLEM_CATALOG.defaultEmblem;
    const rawTag = String(id.friendTag ?? '#0000');
    const formattedTag = rawTag.startsWith('#') ? rawTag : `#${rawTag}`;

    bar.innerHTML = `
      <div class="tw-topbar-group">
        <div class="tw-topbar-brand">
          <svg class="tw-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" style="color:var(--cta-sky);"><polygon points="12,2 21,7 21,17 12,22 3,17 3,7"/><circle cx="12" cy="12" r="3.2"/><line x1="12" y1="6.5" x2="12" y2="8.8"/><line x1="12" y1="15.2" x2="12" y2="17.5"/><line x1="6.5" y1="12" x2="8.8" y2="12"/><line x1="15.2" y1="12" x2="17.5" y2="12"/></svg>
          <strong>${BRANDING.GAME_TITLE}</strong>
          <span>// ${BRANDING.GAME_SUBTITLE}</span>
        </div>
        <button type="button" class="tw-callsign-btn" id="tw-top-callsign" title="Rufname &amp; Emblem editieren">
          <span class="tw-emblem-mini" style="border-color:${emb.primaryColor ?? '#2979FF'};">
            ${renderEmblemMiniSvg(emb)}
          </span>
          <strong>${id.callsign ?? 'Commander'}${formattedTag}</strong>
        </button>
        <span class="tw-pill tw-pill-rank">RANG ${rank?.rankId ?? 1}: ${rank?.code ?? 'ROOKIE'}</span>
        <span class="tw-pill tw-pill-scrap">SCRAP: ${sq.scrap ?? 0}</span>
        <span class="tw-pill tw-pill-power" title="Power-Score">
          <svg class="tw-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:12px;height:12px;"><polygon points="13,2 4,14 11,14 10,22 20,10 13,10"/></svg>
          POWER-SCORE: ${power}
        </span>
        <span class="tw-pill tw-pill-bracket" title="Liga-Bracket">[${bracket}]</span>
        <span class="tw-pill tw-pill-rating">RATING: ${sq.arenaRating ?? 1000}</span>
        <span class="tw-version-pill">v1.9</span>
      </div>
      <div class="tw-topbar-group">
        <div class="tw-audio-mini">
          <label>M <input type="range" min="0" max="1" step="0.05" value="${audio.master ?? 0.8}" data-top-audio="master" /></label>
          <label>SFX <input type="range" min="0" max="1" step="0.05" value="${audio.sfx ?? 0.85}" data-top-audio="sfx" /></label>
          <label>MUS <input type="range" min="0" max="1" step="0.05" value="${audio.music ?? 0.6}" data-top-audio="music" /></label>
          <label>VOX <input type="range" min="0" max="1" step="0.05" value="${audio.voiceSynth ?? 0.75}" data-top-audio="voiceSynth" /></label>
          <button type="button" class="tw-btn tw-pill-btn${audio.muted ? ' tw-btn-danger' : ''}" id="tw-top-mute">${audio.muted ? 'TON AUS' : 'MUTE'}</button>
        </div>
      </div>
    `;
  }

  function renderLevel1() {
    const startEl = shellEl?.querySelector('#tw-start-screen');
    if (!startEl) return;
    const meta = getMeta();
    const ob = meta.onboardingState ?? {};
    const doneCount = (ob.bootcampCompleted ?? []).filter(Boolean).length;
    const isBootcampSkipped = Boolean(ob.bootcampSkipped);
    const defaultStage = Math.min(10, doneCount + 1);

    const ac = meta.activeContracts ?? {};
    const allContracts = [...(ac.daily ?? []), ...(ac.weekly ?? [])];
    const openContracts = allContracts.filter((c) => !c.claimed);
    const today = new Date().toISOString().slice(0, 10);
    const canReroll = ac.lastRerollDate !== today;

    startEl.innerHTML = `
      <div class="tw-start-layout">
        <div class="tw-panel tw-start-hero${hangarPhotoMode ? ' is-photo-mode' : ''}">
          <div class="tw-start-logo-row">
            <h1 class="tw-start-logo">${BRANDING.START_SCREEN_LOGO}</h1>
          </div>
          <div class="tw-start-sub">${BRANDING.START_SCREEN_SUBLINE}</div>
          <nav class="tw-main-nav" aria-label="Hauptmenü">
            ${MAIN_NAV_BUTTONS.map((b) => `
              <button type="button" class="tw-nav-btn${b.primary ? ' is-primary' : ''}" data-main-nav="${b.id}">
                <span class="tw-nav-btn-left">
                  <span class="tw-nav-icon-box">${getNavIconSvg(b.icon)}</span>
                  <span>
                    <span>${b.label}</span>
                    <span class="tw-nav-sub">${b.sub}</span>
                  </span>
                </span>
                <span class="tw-nav-arrow">${b.primary ? '&gt;&gt;' : '→'}</span>
              </button>
            `).join('')}
            <button type="button" class="tw-nav-btn" id="tw-skirmish-preview-btn">
              <span class="tw-nav-btn-left">
                <span class="tw-nav-icon-box">${getNavIconSvg('radar')}</span>
                <span>
                  <span>Arena-Duell / Team-Skirmish [VORSCHAU]</span>
                  <span class="tw-nav-sub">2–6 SPIELER, Labyrinth, Größe &amp; Umwelt-Vorschau</span>
                </span>
              </span>
              <span class="tw-nav-arrow">→</span>
            </button>
          </nav>

          <div class="tw-onboarding-card">
            <div class="tw-onboarding-head">
              <span>BOOTCAMP &amp; TAKTIK-DRILL (${doneCount}/10)${isBootcampSkipped ? ' · ÜBERSPRUNGEN' : ''}</span>
              ${renderStatBar((doneCount / 10) * 100, 10, 'is-gold')}
            </div>
            <div class="tw-onboarding-actions">
              <select class="tw-select" id="tw-bootcamp-stage-select" aria-label="Bootcamp Stufe" style="width:92px;">
                ${Array.from({ length: 10 }, (_, idx) => `<option value="${idx + 1}"${idx + 1 === defaultStage ? ' selected' : ''}>Stufe ${idx + 1}</option>`).join('')}
              </select>
              <button type="button" class="tw-btn tw-btn-primary" id="tw-bootcamp-start" style="flex:1;">&gt;&gt; BOOTCAMP STARTEN</button>
              ${!isBootcampSkipped && doneCount < 10 ? '<button type="button" class="tw-btn" id="tw-bootcamp-skip">Überspringen</button>' : ''}
            </div>
          </div>

          <button type="button" class="tw-btn tw-btn-danger" id="tw-exit-game-btn" style="margin-top:10px;width:100%;">[SPIEL BEENDEN]</button>
        </div>

        <div class="tw-start-center-col">
          <section class="tw-panel tw-start-testmode-panel" id="tw-menu-testmode" aria-label="Testmodus">
            <div class="tw-onboarding-head">
              <strong style="color:var(--mark);">TESTMODUS // GROSS-ARENEN &amp; SANDBOX</strong>
            </div>
            <div class="tw-testmode-controls" style="margin-top:6px;">
              <select class="tw-select" id="tw-testmode-size" aria-label="Arena-Größe" style="flex:1;min-width:98px;">
                <option value="100">100 x 100</option>
                <option value="150">150 x 150</option>
                <option value="200" selected>200 x 200</option>
              </select>
              <select class="tw-select" id="tw-testmode-units" aria-label="Einheitenverband" style="flex:1;min-width:92px;">
                <option value="5">5 vs 5</option>
                <option value="15" selected>15 vs 15</option>
                <option value="30">30 vs 30</option>
                <option value="50">50 vs 50</option>
                <option value="100">100 vs 100</option>
              </select>
              <select class="tw-select" id="tw-testmode-layout" aria-label="Layout" style="flex:1;min-width:98px;">
                <option value="hex" selected>Hex-Festung</option>
                <option value="semi">Semi-Arena</option>
              </select>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px;flex-wrap:wrap;">
              <label class="tw-check-inline">
                <input type="checkbox" id="tw-testmode-spectator" /> Als Leitstand / Drohne starten
              </label>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="tw-btn" id="tw-live-gallery-open">[LIVE-GALERIE]</button>
                <button type="button" class="tw-btn tw-btn-gold" id="tw-testmode-start">&gt;&gt; TESTMODUS STARTEN</button>
              </div>
            </div>
          </section>
        </div>

        <div class="tw-start-right-col">
          ${hangarPhotoMode ? `
          <div class="tw-hangar-stage-tag" style="pointer-events:auto;">
            <span class="tw-badge is-mark">KAMERA / SHOWCASE AKTIV</span>
            <button type="button" class="tw-btn tw-btn-gold" id="tw-hangar-snap">📷 FOTO (PNG)</button>
          </div>
          ` : ''}
          <aside class="tw-panel tw-start-contracts-panel" aria-label="Quests und Aufträge">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;flex-shrink:0;">
              <strong style="font-size:12px;color:#00d8ff;">QUESTS // TACTICAL_CONTRACTS</strong>
              <span class="tw-badge is-info">${canReroll ? '1x REROLL FREI' : 'REROLL GENUTZT'}</span>
            </div>
            <div class="tw-contracts-scroll">
              ${allContracts.length === 0
                ? '<div class="tw-muted" style="font-size:11px;">Keine aktiven Aufträge geladen.</div>'
                : openContracts.length === 0
                  ? '<div class="tw-muted" style="font-size:11px;">Alle aktiven Aufträge eingesammelt ✓</div>'
                  : openContracts.map((c) => `
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:11px;padding:4px 6px;background:rgba(22,27,34,0.85);border:1px solid rgba(255,255,255,0.08);border-radius:4px;">
                    <span>${c.isWeekly ? '[W]' : '[D]'} ${c.label} (${c.progress}/${c.target}) · +${c.scrapReward}S</span>
                    <div style="display:flex;gap:3px;flex-shrink:0;">
                      ${!c.isWeekly && canReroll && !c.completed ? `<button type="button" class="tw-btn" data-contract-reroll="${c.uid}" style="padding:2px 6px;font-size:10px;">↻</button>` : ''}
                      ${c.completed && !c.claimed ? `<button type="button" class="tw-btn tw-btn-ok" data-contract-claim="${c.uid}" style="padding:2px 6px;font-size:10px;">EINLÖSEN</button>` : ''}
                    </div>
                  </div>
                `).join('')}
            </div>
          </aside>
        </div>
      </div>

      <div class="tw-start-footer">
        <div class="tw-footer-hints">
          <span>[F1] Spickzettel</span>
          <span>·</span>
          <span>[Shift+F1] Codex</span>
          <span>·</span>
          <span>[F2] Audio-Mixer</span>
        </div>
        ${soundsReloadNote ? `<span class="tw-badge is-ok" style="color:var(--chip-aktion);pointer-events:auto;">${soundsReloadNote}</span>` : ''}
        <div class="tw-corner-tools">
          <button type="button" class="tw-btn${meta.userSettings?.graphics?.menuBackground === 'hangar' ? ' tw-btn-primary' : ''}" id="tw-tool-bg-mode" title="Hauptmenü-Hintergrund wechseln">${meta.userSettings?.graphics?.menuBackground === 'hangar' ? 'HG: 3D-HANGAR' : 'HG: ARENA-ÜBERFLUG'}</button>
          <button type="button" class="tw-btn" id="tw-tool-manual" title="Feldhandbuch [Shift+F1]">[?] Codex</button>
          <button type="button" class="tw-btn${hangarPhotoMode ? ' tw-btn-gold' : ''}" id="tw-tool-photo">[KAMERA / SHOWCASE]</button>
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
          <div class="tw-card is-clickable${selectedMode === m.id ? ' is-selected' : ''}" data-mode-tile="${m.id}">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <div class="tw-card-title">${m.title}</div>
              ${selectedMode === m.id ? '<span class="tw-badge is-info">AKTIV</span>' : ''}
            </div>
            <div class="tw-card-desc">${m.desc}</div>
            <div class="tw-mode-meta">
              <span class="tw-badge is-info">${m.size}</span>
              <span class="tw-badge">${m.slots}</span>
              <span class="tw-badge is-mark">${m.control}</span>
            </div>
          </div>
        `).join('')}
      </div>
      ${selectedMode === 'missions_coop' ? (() => {
        const ranks = getMeta().missionState?.missionRanks ?? {};
        return `
          <div class="tw-panel tw-card" style="margin-bottom:8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:6px;">
              <strong>7 EINSATZ-MISSIONEN &amp; HORDE_BASTION</strong>
              <label style="font-size:12px;"><input type="checkbox" id="tw-mission-coop" ${selectedMissionCoop ? 'checked' : ''} /> 2-SPIELER-KOOP (Gegner-Budget 1.35x)</label>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              ${MISSIONS_CATALOG.map((m) => `
                <button type="button" class="tw-tab-btn${selectedMissionId === m.id ? ' is-active' : ''}" data-select-mission="${m.id}">
                  ${m.title} ${ranks[m.id] ? `[${ranks[m.id]}]` : ''}
                </button>
              `).join('')}
              <button type="button" class="tw-tab-btn${selectedMissionId === 'horde_bastion' ? ' is-active' : ''}" data-select-mission="horde_bastion">HORDE_BASTION (5 Wellen)</button>
            </div>
          </div>
        `;
      })() : ''}
      ${selectedMode === 'custom_campaign' ? `
        <div class="tw-panel tw-card" style="margin-bottom:8px;">
          <strong style="display:block;margin-bottom:6px;">HERAUSFORDERUNGEN (10) &amp; MINI-KAMPAGNEN</strong>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${CHALLENGES_CATALOG.map((c) => `
              <button type="button" class="tw-tab-btn${selectedChallengeId === c.id ? ' is-active' : ''}" data-select-challenge="${c.id}">
                ${c.title} (+${c.scrapReward}S)
              </button>
            `).join('')}
            ${modeManager.getCampaignsCatalog().map((cp) => `
              <button type="button" class="tw-tab-btn${selectedCampaignId === cp.id ? ' is-active' : ''}" data-select-campaign="${cp.id}">
                Kampagne: ${cp.title}
              </button>
            `).join('')}
          </div>
        </div>
      ` : ''}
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
            <label for="tw-train-seed" style="font-size:11px;color:#8b949e;margin-left:4px;">Karten-Seed (Layout-Nr.):</label>
            <input class="tw-input tw-num" id="tw-train-seed" value="1337" style="width:92px;" aria-label="Karten-Seed (Layout-Nr.)" title="Karten-Seed / Layout-Nr. für reproduzierbare Trainings-Arenen (gleiche Nummer = gleiche Map &amp; Gegner, andere Nummer = neues Layout)" />
            <button type="button" class="tw-btn" id="tw-train-seed-random" title="Zufälligen Karten-Seed erzeugen">[ZUFALL]</button>
            <button type="button" class="tw-btn tw-btn-ok" id="tw-train-launch">Szenario generieren &amp; starten</button>
          </div>
          <button type="button" class="tw-btn tw-btn-primary" id="tw-goto-prep">&gt;&gt; WEITER ZU PRE-BATTLE-PREP</button>
        </div>
      </div>
    `;
  }

  function drawArenaPreviewThumb(canvas, arenaId) {
    const ctx2d = canvas?.getContext?.('2d');
    if (!ctx2d) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx2d.fillStyle = '#090c10';
    ctx2d.fillRect(0, 0, w, h);
    ctx2d.strokeStyle = 'rgba(0, 216, 255, 0.16)';
    for (let x = 0; x <= w; x += 14) {
      ctx2d.beginPath();
      ctx2d.moveTo(x, 0);
      ctx2d.lineTo(x, h);
      ctx2d.stroke();
    }
    for (let y = 0; y <= h; y += 14) {
      ctx2d.beginPath();
      ctx2d.moveTo(0, y);
      ctx2d.lineTo(w, y);
      ctx2d.stroke();
    }
    // Draw deployment zones & cover blocks by arena
    const isHexThumb = arenaId === 'bunker_courtyard' || arenaId === 'hex_fortress';
    if (isHexThumb) {
      const rx = w * 0.44;
      const ry = h * 0.42;
      const cx = w * 0.5;
      const cy = h * 0.5;
      ctx2d.beginPath();
      ctx2d.moveTo(cx - rx * 0.5, cy - ry);
      ctx2d.lineTo(cx + rx * 0.5, cy - ry);
      ctx2d.lineTo(cx + rx, cy);
      ctx2d.lineTo(cx + rx * 0.5, cy + ry);
      ctx2d.lineTo(cx - rx * 0.5, cy + ry);
      ctx2d.lineTo(cx - rx, cy);
      ctx2d.closePath();
      ctx2d.fillStyle = '#182838';
      ctx2d.fill();
      ctx2d.strokeStyle = '#7ec8f2';
      ctx2d.lineWidth = 2;
      ctx2d.stroke();
    }
    ctx2d.fillStyle = 'rgba(41, 121, 255, 0.25)';
    ctx2d.fillRect(isHexThumb ? 22 : 4, h - 22, isHexThumb ? w - 44 : w - 8, 16);
    ctx2d.fillStyle = 'rgba(255, 61, 0, 0.25)';
    ctx2d.fillRect(isHexThumb ? 22 : 4, 6, isHexThumb ? w - 44 : w - 8, 14);
    ctx2d.fillStyle = '#68b4e0';
    if (arenaId === 'firing_range') {
      ctx2d.fillRect(20, 28, 18, 8);
      ctx2d.fillRect(54, 28, 18, 8);
    } else if (arenaId === 'semi_default' || arenaId === 'hex_fortress') {
      ctx2d.fillRect(18, 26, 14, 18);
      ctx2d.fillRect(40, 22, 12, 24);
      ctx2d.fillRect(62, 28, 14, 14);
    } else {
      ctx2d.fillRect(20, 28, 16, 12);
      ctx2d.fillRect(56, 28, 16, 12);
      ctx2d.fillStyle = '#ffd600';
      ctx2d.fillRect(43, 31, 6, 6);
    }
  }

  function drawPrepDeploymentCanvas(panelEl) {
    const prepCanvas = panelEl?.querySelector?.('#tw-prep-minimap');
    if (!prepCanvas) return;
    if (ctxRef.currentArena) {
      minimap.init({ canvas: prepCanvas, arena: ctxRef.currentArena });
      minimap.setGhostPaths([
        [{ x: 8, z: 32 }, { x: 14, z: 22 }, { x: 20, z: 14 }],
        [{ x: 22, z: 32 }, { x: 26, z: 24 }, { x: 30, z: 15 }],
      ]);
      minimap.render({ bots: ctxRef.bots ?? [] });
    }
    const ctx2d = prepCanvas.getContext?.('2d');
    if (!ctx2d) return;
    const cw = prepCanvas.width;
    const ch = prepCanvas.height;

    ctx2d.save();
    if (!ctxRef.currentArena) {
      ctx2d.fillStyle = '#090c10';
      ctx2d.fillRect(0, 0, cw, ch);
      ctx2d.strokeStyle = 'rgba(0, 216, 255, 0.12)';
      for (let x = 0; x <= cw; x += 24) {
        ctx2d.beginPath();
        ctx2d.moveTo(x, 0);
        ctx2d.lineTo(x, ch);
        ctx2d.stroke();
      }
      for (let y = 0; y <= ch; y += 24) {
        ctx2d.beginPath();
        ctx2d.moveTo(0, y);
        ctx2d.lineTo(cw, y);
        ctx2d.stroke();
      }
    }

    if (prepProjection === 'ISO') {
      ctx2d.translate(cw * 0.5, ch * 0.5);
      ctx2d.scale(1.0, 0.72);
      ctx2d.rotate(-0.18);
      ctx2d.translate(-cw * 0.5, -ch * 0.5);
    }

    // Highlighted DEPLOYMENT-ZONE (25–30% bottom)
    ctx2d.fillStyle = 'rgba(0, 216, 255, 0.12)';
    ctx2d.strokeStyle = 'rgba(0, 216, 255, 0.75)';
    ctx2d.lineWidth = 1.5;
    ctx2d.setLineDash([5, 4]);
    ctx2d.fillRect(14, ch - 62, cw - 28, 50);
    ctx2d.strokeRect(14, ch - 62, cw - 28, 50);
    ctx2d.setLineDash([]);
    ctx2d.fillStyle = '#00d8ff';
    ctx2d.font = 'bold 9px monospace';
    ctx2d.fillText('DEPLOYMENT-ZONE (28%)', 20, ch - 48);

    // Go-Code path lines GO_A & GO_B
    const drawPath = (pts, color, label) => {
      ctx2d.strokeStyle = color;
      ctx2d.lineWidth = 2;
      ctx2d.setLineDash([5, 3]);
      ctx2d.beginPath();
      pts.forEach((p, idx) => (idx === 0 ? ctx2d.moveTo(p[0], p[1]) : ctx2d.lineTo(p[0], p[1])));
      ctx2d.stroke();
      ctx2d.setLineDash([]);
      const last = pts[pts.length - 1];
      ctx2d.fillStyle = color;
      ctx2d.beginPath();
      ctx2d.arc(last[0], last[1], 4, 0, Math.PI * 2);
      ctx2d.fill();
      ctx2d.fillText(label, last[0] + 6, last[1] + 3);
    };
    drawPath([[cw * 0.25, ch - 30], [cw * 0.18, ch * 0.56], [cw * 0.3, ch * 0.28]], '#00d8ff', 'GO_A');
    drawPath([[cw * 0.56, ch - 30], [cw * 0.68, ch * 0.58], [cw * 0.76, ch * 0.32]], '#00e676', 'GO_B');

    // Cluster markers ALPHA / BRAVO / CHARLIE
    const markers = [
      { id: 'ALPHA', x: cw * 0.25, y: ch - 30, color: '#00d8ff' },
      { id: 'BRAVO', x: cw * 0.56, y: ch - 30, color: '#00e676' },
      { id: 'CHARLIE', x: cw * 0.80, y: ch - 26, color: '#ffd600' },
    ];
    for (const m of markers) {
      const active = prepActiveCluster === m.id;
      ctx2d.fillStyle = m.color;
      ctx2d.beginPath();
      ctx2d.arc(m.x, m.y, active ? 7 : 5, 0, Math.PI * 2);
      ctx2d.fill();
      if (active) {
        ctx2d.strokeStyle = '#ffd600';
        ctx2d.lineWidth = 1.5;
        ctx2d.beginPath();
        ctx2d.arc(m.x, m.y, 11, 0, Math.PI * 2);
        ctx2d.stroke();
      }
      ctx2d.fillStyle = '#e6edf3';
      ctx2d.font = 'bold 9px monospace';
      ctx2d.fillText(m.id, m.x - 14, m.y + 16);
    }

    // Target Vector Arrow (ZIELVEKTOR)
    const rad = ((targetVectorDeg - 90) * Math.PI) / 180;
    const vx0 = cw * 0.5;
    const vy0 = ch * 0.66;
    const vx1 = vx0 + Math.cos(rad) * 58;
    const vy1 = vy0 + Math.sin(rad) * 58;
    ctx2d.strokeStyle = '#ffd600';
    ctx2d.lineWidth = 2.2;
    ctx2d.beginPath();
    ctx2d.moveTo(vx0, vy0);
    ctx2d.lineTo(vx1, vy1);
    ctx2d.stroke();
    ctx2d.fillStyle = '#ffd600';
    ctx2d.beginPath();
    ctx2d.arc(vx1, vy1, 3.5, 0, Math.PI * 2);
    ctx2d.fill();
    ctx2d.fillText(`VEKTOR ${targetVectorDeg}°`, vx1 + 6, vy1);
    ctx2d.restore();
  }

  function renderPreBattlePrep(panelEl) {
    const meta = getMeta();
    const roster = meta.squadState?.roster ?? [];
    const sq = meta.squadState ?? {};
    const squadUnits = roster.length > 0
      ? roster.slice(0, 4)
      : [
          { chassisId: 'scout', weaponId: 'SMG', weaponLv: 1, mainChip: 'A_FLANK', power: 115 },
          { chassisId: 'hunter', weaponId: 'BURST_RIFLE', weaponLv: 1, mainChip: 'A_FIRE', power: 135 },
          { chassisId: 'aegis', weaponId: 'SMG', weaponLv: 1, mainChip: 'A_SHIELD', power: 145 },
          { chassisId: 'mule', weaponId: 'PISTOL', weaponLv: 1, mainChip: 'A_RESUPPLY_ALLY', power: 95 },
        ];
    const totalPower = squadUnits.reduce(
      (sum, u) => sum + (u.power ?? calculatePowerScore({ chassisId: u.chassisId ?? 'scout', weaponUpgradeLv: u.weaponLv ?? 1 })),
      0,
    );
    const bracket = getPowerBracket(totalPower);
    const doc = AI_DOCTRINES[prepDoctrineId] ?? AI_DOCTRINES.EISENFAUST;
    const intelHints = {
      EISENFAUST: 'INTEL: 2x Heavy-Panzer im West-Korridor · Sperrfeuer aktiv (Flanke via GO_A empfohlen)',
      PHANTOM_ZELLE: 'INTEL: Flanken-Sapper (MOLE_SAPPER) aktiv · Jammer im Nordsektor',
      BLITZ_SCHWARM: 'INTEL: Minen-Drohnen an Engstelle · Früher Rush auf Zentral-Relais in 18s',
    };

    panelEl.innerHTML = `
      <div class="tw-panel-header">
        <div class="tw-panel-title">EBENE 2 — PRE-BATTLE-PREP (3 SPALTEN) · Modus: ${selectedMode}</div>
        <div style="display:flex;gap:8px;align-items:center;">
          <span class="tw-badge is-mark">BRACKET: ${bracket} (${totalPower} PS)</span>
          <button type="button" class="tw-btn" id="tw-prep-back">← Modi</button>
        </div>
      </div>
      ${renderBattleHubTabs('prep')}
      <div class="tw-prep-grid">
        <!-- Linke Spalte: Arena, Wetter, Doktrin & Intel -->
        <div class="tw-panel tw-prep-col">
          <strong>ARENA-VORSCHAU, WETTER &amp; DOKTRIN</strong>
          <div class="tw-prep-preview-box">
            <canvas id="tw-prep-arena-thumb" class="tw-prep-arena-thumb" width="92" height="70"></canvas>
            <div style="display:flex;flex-direction:column;gap:6px;">
              <span class="tw-badge is-info">ARENA-AUSWAHL</span>
              <select class="tw-select" id="tw-prep-arena">
                ${PREP_ARENA_OPTIONS.map((a) => `<option value="${a.id}" ${prepArenaId === a.id ? 'selected' : ''}>${a.label}</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="tw-weather-ticker">
            <span class="tw-badge is-info">3-MIN TICKER</span>
            <span>Klar (12:00) → Wind NO 1.2 → Dämmerung · Saison: INDUSTRIAL</span>
          </div>

          <div class="tw-doctrine-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <strong>GEGNER-DOKTRIN</strong>
              <select class="tw-select" id="tw-prep-doctrine">
                ${Object.keys(AI_DOCTRINES).map((d) => `<option value="${d}" ${prepDoctrineId === d ? 'selected' : ''}>${d}</option>`).join('')}
              </select>
            </div>
            <div class="tw-card-desc">${DOCTRINE_SUMMARIES[doc.id] ?? 'EISENFAUST / PHANTOM_ZELLE / BLITZ_SCHWARM'}</div>
            <div style="display:flex;flex-wrap:wrap;gap:4px;">
              <span class="tw-badge is-danger">ROE: ${doc.roe}</span>
              ${(doc.units ?? []).slice(0, 4).map((u) => `<span class="tw-badge">${u.toUpperCase()}</span>`).join('')}
            </div>
          </div>

          <div class="tw-card" style="padding:8px;">
            <strong>MISSIONSZIELE &amp; MODIFIKATOREN</strong>
            <div class="tw-card-desc">1) Zentral-Relais sichern · 2) Feind-Kommando ausschalten</div>
            <div style="display:flex;gap:4px;flex-wrap:wrap;">
              <span class="tw-badge is-ok">Munition: 1.0x</span>
              <span class="tw-badge is-info">Start-HP: 100%</span>
            </div>
          </div>

          <button type="button" class="tw-btn tw-btn-gold" id="tw-prep-intel">
            [INTEL-BRIEFING (15 SCRAP)] · Verfügbar: ${sq.scrap ?? 0}
          </button>
          ${intelDecrypted ? `<div class="tw-badge is-ok" style="white-space:normal;">${intelHints[doc.id] ?? intelHints.PHANTOM_ZELLE}</div>` : ''}
          ${intelNotice ? `<div class="tw-badge is-warn" style="white-space:normal;">${intelNotice}</div>` : ''}
        </div>

        <!-- Mittlere Spalte: Interaktive Aufstellungs- & Marschplan-Ansicht -->
        <div class="tw-panel tw-prep-col">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
            <strong>DEPLOYMENT-ZONE &amp; MARSCHPLAN</strong>
            <div style="display:flex;gap:4px;">
              <button type="button" class="tw-tab-btn${prepProjection === 'TOP_DOWN' ? ' is-active' : ''}" data-prep-proj="TOP_DOWN">TOP-DOWN</button>
              <button type="button" class="tw-tab-btn${prepProjection === 'ISO' ? ' is-active' : ''}" data-prep-proj="ISO">ISOMETRISCH</button>
            </div>
          </div>

          <div class="tw-prep-map-wrap">
            <canvas id="tw-prep-minimap" width="340" height="185"></canvas>
            <div class="tw-prep-map-hud">
              <div style="display:flex;gap:4px;flex-wrap:wrap;">
                <button type="button" class="tw-tab-btn${prepActiveCluster === 'ALPHA' ? ' is-active' : ''}" data-prep-cluster="ALPHA">ALPHA (GO_A)</button>
                <button type="button" class="tw-tab-btn${prepActiveCluster === 'BRAVO' ? ' is-active' : ''}" data-prep-cluster="BRAVO">BRAVO (GO_B)</button>
                <button type="button" class="tw-tab-btn${prepActiveCluster === 'CHARLIE' ? ' is-active' : ''}" data-prep-cluster="CHARLIE">CHARLIE</button>
              </div>
              <span class="tw-badge is-info">6.0s Ghost-Path</span>
            </div>
          </div>

          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <label style="flex:1;min-width:160px;font-family:var(--font-mono);font-size:11px;">
              FORMATION:
              <select class="tw-select" id="tw-prep-formation" style="width:100%;margin-top:3px;">
                ${Object.keys(CLUSTER_TEMPLATES).map((k) => `<option value="${k}" ${prepFormationTemplate === k ? 'selected' : ''}>${k}</option>`).join('')}
              </select>
            </label>
            <label style="flex:1;min-width:160px;font-family:var(--font-mono);font-size:11px;">
              ZIELVEKTOR: <strong id="tw-prep-vec-val">${targetVectorDeg}°</strong>
              <input type="range" id="tw-prep-vector" min="-45" max="45" value="${targetVectorDeg}" style="width:100%;accent-color:var(--mark);" />
            </label>
            <button type="button" class="tw-btn" id="tw-prep-set-vector">ZIELVEKTOR FESTLEGEN</button>
          </div>
        </div>

        <!-- Rechte Spalte: Squad-Karten, Quick-Loadouts, Checkliste & Launch -->
        <div class="tw-panel tw-prep-col" style="justify-content:space-between;">
          <div style="display:flex;flex-direction:column;gap:7px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong>SQUAD-KARTEN &amp; CHECKLISTE</strong>
              <span class="tw-badge is-mark">${totalPower} PS</span>
            </div>

            <div style="display:flex;gap:4px;flex-wrap:wrap;">
              ${QUICK_DOCTRINE_LOADOUTS.map((q) => `
                <button type="button" class="tw-tab-btn${prepQuickLoadout === q.id ? ' is-active' : ''}" data-prep-loadout="${q.id}">${q.label}</button>
              `).join('')}
            </div>

            ${squadUnits.map((u, idx) => {
              const cid = u.chassisId ?? 'hunter';
              const ps = u.power ?? calculatePowerScore({ chassisId: cid, weaponUpgradeLv: u.weaponLv ?? 1 });
              const mainChip = u.mainChip ?? u.chipStack?.[0]?.chipId ?? 'A_FIRE';
              const chipCat = CHIP_CATALOG[mainChip]?.category ?? 'AKTION';
              const chipBadgeCls = chipCat === 'SENSOR' ? 'is-info' : chipCat === 'FUNK' ? 'is-radio' : 'is-ok';
              return `
                <div class="tw-squad-card">
                  <div class="tw-squad-card-left">
                    <span class="tw-unit-thumb">${getUnitThumbSvg(cid)}</span>
                    <div>
                      <strong>[${idx + 1}] ${(u.name ?? cid).toUpperCase()}</strong>
                      <div class="tw-card-desc">${u.weaponId ?? 'BURST_RIFLE'} · <span class="tw-badge ${chipBadgeCls}">${mainChip}</span></div>
                    </div>
                  </div>
                  <span class="tw-badge is-mark">${ps} PS</span>
                </div>
              `;
            }).join('')}

            <div class="tw-checklist-item is-done"><span>✓ Einheiten platziert</span><span class="tw-badge is-ok">${squadUnits.length}/${squadUnits.length}</span></div>
            <div class="tw-checklist-item is-done"><span>✓ Wege geplant</span><span class="tw-badge is-ok">6.0s BFS</span></div>
            <div class="tw-checklist-item is-done"><span>✓ Go-Codes zugewiesen</span><span class="tw-badge is-info">GO_A / GO_B</span></div>
          </div>

          <div style="display:flex;flex-direction:column;gap:6px;">
            <label class="tw-check-inline">
              <input type="checkbox" id="tw-prep-spectator" /> Als Leitstand / Drohne starten
            </label>
            <button type="button" class="tw-btn tw-btn-primary" id="tw-prep-launch" style="padding:11px;font-size:13px;">&gt;&gt; GEFECHT STARTEN</button>
          </div>
        </div>
      </div>
    `;

    drawArenaPreviewThumb(panelEl.querySelector('#tw-prep-arena-thumb'), prepArenaId);
    drawPrepDeploymentCanvas(panelEl);
  }

  function renderOnlineLobby(panelEl) {
    const activeFmt = ONLINE_LOBBY_FORMATS.find((f) => f.id === lobbyFormat) ?? ONLINE_LOBBY_FORMATS[0];
    const showGold = Boolean(activeFmt.threeTeam);
    const blueDesc = lobbyFormat === '2v1'
      ? '6–8 Slots · 1200 HP Relais'
      : (lobbyFormat === '4v1' || lobbyFormat === '5v1')
        ? 'Allianz-Angriff (2–5 Spieler) · 1200 HP Relais'
        : showGold
          ? (lobbyFormat === '1v1v1' ? '1. Waben-Fraktion (1 Spieler)' : '1. Waben-Allianz (2 Spieler)')
          : '3–4 Slots/Spieler · 900 HP Relais';
    panelEl.innerHTML = `
      <div class="tw-panel-header">
        <div class="tw-panel-title">EBENE 2 — ONLINE-LOBBY (2–6 SPIELER · ${lobbyFormat} · ${lobbyModeType})</div>
        <button type="button" class="tw-btn" data-level2-tab="battle_hub">← Zurück</button>
      </div>
      ${renderBattleHubTabs('online_lobby')}
      <div class="tw-grid-3">
        <div class="tw-panel tw-card">
          <strong>FORMAT (2–6 SPIELER), RAUM-CODE &amp; COMMS</strong>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${ONLINE_LOBBY_FORMATS.map((f) => `
              <button type="button" class="tw-btn${lobbyFormat === f.id ? ' tw-btn-primary' : ''}" data-lobby-format="${f.id}">${f.label}</button>
            `).join('')}
          </div>
          <label>Raum-Code (6-stellig):
            <div style="display:flex;gap:6px;margin-top:4px;">
              <input class="tw-input tw-code-input" id="tw-lobby-code" value="${lobbyRoomCode}" maxlength="6" style="width:96px;" />
              <button type="button" class="tw-btn tw-btn-ok" id="tw-lobby-host">HOST</button>
              <button type="button" class="tw-btn" id="tw-lobby-join">BEITRETEN</button>
            </div>
          </label>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
            <label>Kartengröße:
              <select class="tw-select" id="tw-lobby-size" style="width:100%;margin-top:3px;">
                ${['60', '100', '160', '200'].map((sz) => `<option value="${sz}" ${lobbyMapSize === sz ? 'selected' : ''}>${sz}x${sz}</option>`).join('')}
              </select>
            </label>
            <label>Sim-Modus:
              <select class="tw-select" id="tw-lobby-sim" style="width:100%;margin-top:3px;">
                <option value="WEBRTC" ${lobbyModeType === 'WEBRTC' ? 'selected' : ''}>Live WebRTC (20–30Hz)</option>
                <option value="WEGO" ${lobbyModeType === 'WEGO' ? 'selected' : ''}>WEGO (45s/30s)</option>
              </select>
            </label>
          </div>
          <label>Allianz-Funk (commsSettings):
            <select class="tw-select" id="tw-lobby-comms" style="width:100%;margin-top:3px;">
              <option value="TEXT_SCHNELLFUNK" ${lobbyComms === 'TEXT_SCHNELLFUNK' ? 'selected' : ''}>TEXT_SCHNELLFUNK [V]</option>
              <option value="WEBRTC_VOICE_PTT" ${lobbyComms === 'WEBRTC_VOICE_PTT' ? 'selected' : ''}>WEBRTC_VOICE_PTT [C]</option>
              <option value="BEIDES" ${lobbyComms === 'BEIDES' ? 'selected' : ''}>BEIDES (Allianz-isoliert)</option>
              <option value="STUMM" ${lobbyComms === 'STUMM' ? 'selected' : ''}>STUMM</option>
            </select>
          </label>
          <span class="tw-badge is-info">Star-Topologie · 24kbps Opus · Max 2 Spectators</span>
        </div>

        <div class="tw-panel tw-card" style="align-items:center;justify-content:center;">
          <strong>HEX-SEKTOR-KARTENPROJEKTION</strong>
          <div class="tw-hex-projection">
            <svg viewBox="0 0 240 190" width="100%" height="190">
              <polygon points="120,16 206,62 206,134 120,174 34,134 34,62" fill="rgba(0,216,255,0.06)" stroke="#30363D" stroke-width="1.5"/>
              <!-- Wing Left (Blue) -->
              <polygon points="120,95 34,62 34,134" fill="rgba(41,121,255,0.22)" stroke="#2979FF" stroke-width="1.3"/>
              <!-- Wing Right (Red) -->
              <polygon points="120,95 206,62 206,134" fill="rgba(255,61,0,0.22)" stroke="#FF3D00" stroke-width="1.3"/>
              <!-- North/South Gold Sector -->
              <polygon points="120,16 206,62 120,95 34,62" fill="${showGold ? 'rgba(255,214,0,0.18)' : 'rgba(22,27,34,0.6)'}" stroke="${showGold ? '#FFD600' : '#30363D'}" stroke-width="1.2"/>
              <!-- Zentral-Relais -->
              <polygon points="120,64 152,80 152,110 120,126 88,110 88,80" fill="rgba(255,214,0,0.15)" stroke="#FFD600" stroke-width="1.6"/>
              <text x="44" y="102" fill="#63a4ff" font-size="9" font-weight="bold">WING LEFT</text>
              <text x="142" y="102" fill="#ff7961" font-size="9" font-weight="bold">WING RIGHT</text>
              <text x="82" y="152" fill="#FFD600" font-size="9" font-weight="bold">ZENTRAL-RELAIS</text>
              <text x="95" y="45" fill="${showGold ? '#FFD600' : '#8b949e'}" font-size="8">${showGold ? 'SEKTOR GOLD' : 'NEUTRAL'}</text>
            </svg>
          </div>
          <div class="tw-card-desc" style="text-align:center;">
            ${showGold ? `3-Parteien-Wabe (${lobbyFormat}) · >65% Dominanz = +25% Bonus-Scrap` : `2–6 SPIELER · ${lobbyFormat} · Allianz-Flügel-Projektion mit FORWARD_RELAY`}
          </div>
        </div>

        <div class="tw-panel tw-card">
          <strong>ALLIANZ-SLOTS &amp; SPECTATOR_DIRECTOR</strong>
          <div class="tw-alliance-slot">
            <div>
              <strong>TEAM BLAU</strong>
              <div class="tw-card-desc">${blueDesc}</div>
            </div>
            <span class="tw-badge is-info">HOST BEREIT</span>
          </div>
          <div class="tw-alliance-slot team-red">
            <div>
              <strong>TEAM ROT</strong>
              <div class="tw-card-desc">${(lobbyFormat === '4v1' || lobbyFormat === '5v1') ? 'Boss / Verteidiger (1 Spieler + Elite-Anker)' : showGold ? (lobbyFormat === '1v1v1' ? '2. Waben-Fraktion (1 Spieler)' : '2. Waben-Allianz (2 Spieler)') : 'Client / KI-Doktrin / .squad.json'}</div>
            </div>
            <span class="tw-badge is-danger">BEREIT</span>
          </div>
          ${showGold ? `
            <div class="tw-alliance-slot team-gold">
              <div>
                <strong>TEAM GOLD</strong>
                <div class="tw-card-desc">${lobbyFormat === '1v1v1' ? '3. Waben-Fraktion (1 Spieler)' : '3. Waben-Allianz (2 Slots)'}</div>
              </div>
              <span class="tw-badge is-mark">3. WABE</span>
            </div>
          ` : ''}
          <div class="tw-alliance-slot is-spectator">
            <span>SPECTATOR_DIRECTOR (2 Slots)</span>
            <span class="tw-badge">AUTO_DIRECTOR</span>
          </div>
          <button type="button" class="tw-btn tw-btn-primary" id="tw-prep-launch" style="margin-top:auto;padding:10px;">&gt;&gt; LOBBY STARTEN</button>
        </div>
      </div>
    `;
  }

  function renderLeagueView(panelEl) {
    const brackets = [
      { id: 'BRONZE', label: 'BRONZE', range: `${POWER_BRACKETS.BRONZE[0]}–${POWER_BRACKETS.BRONZE[1]} PS` },
      { id: 'SILBER', label: 'SILBER [AKTIV]', range: `${POWER_BRACKETS.SILBER[0]}–${POWER_BRACKETS.SILBER[1]} PS` },
      { id: 'GOLD', label: 'GOLD', range: `${POWER_BRACKETS.GOLD[0]}–${POWER_BRACKETS.GOLD[1]} PS` },
      { id: 'HEAVY', label: 'SCHWERES GERÄT', range: `${POWER_BRACKETS.HEAVY[0]}+ PS` },
    ];
    const meta = getMeta();
    const selfName = `${meta.commanderIdentity?.callsign ?? 'Commander'}${meta.commanderIdentity?.friendTag ?? '#0000'}`;
    const selfPower = computeSquadPower(meta);
    const selfRating = meta.squadState?.arenaRating ?? 1285;
    const bracketRows = {
      BRONZE: [
        { rank: 1, name: 'RookUnit#2011', power: 470, wl: '8 / 3', rating: 1095, self: false },
        { rank: 2, name: 'DustWalker#5504', power: 430, wl: '6 / 4', rating: 1040, self: false },
        { rank: 3, name: selfName, power: selfPower, wl: '3 / 2', rating: selfRating, self: true },
      ],
      SILBER: [
        { rank: 1, name: 'GhostCell#1042', power: 1180, wl: '14 / 2', rating: 1420, self: false },
        { rank: 2, name: selfName, power: selfPower, wl: '9 / 3', rating: selfRating, self: true },
        { rank: 3, name: 'IronFist#7721', power: 1120, wl: '11 / 5', rating: 1190, self: false },
      ],
      GOLD: [
        { rank: 1, name: 'ValkyrieApex#9001', power: 2380, wl: '22 / 4', rating: 1710, self: false },
        { rank: 2, name: 'KestrelPrime#3348', power: 2140, wl: '18 / 6', rating: 1625, self: false },
        { rank: 3, name: 'BastionCore#6190', power: 1960, wl: '15 / 7', rating: 1540, self: false },
      ],
      HEAVY: [
        { rank: 1, name: 'TitanSiege#8800', power: 3420, wl: '29 / 5', rating: 1980, self: false },
        { rank: 2, name: 'EisenfaustCmd#4120', power: 3150, wl: '24 / 8', rating: 1865, self: false },
        { rank: 3, name: 'MoleBreaker#7070', power: 2890, wl: '19 / 9', rating: 1790, self: false },
      ],
    };
    const rows = [
      ...(bracketRows[leagueBracket] ?? bracketRows.SILBER),
      ...(importedLeagueChallenger ? [{ rank: 4, name: importedLeagueChallenger.name, power: importedLeagueChallenger.power, wl: '0 / 0', rating: 1150, self: false }] : []),
    ];

    panelEl.innerHTML = `
      <div class="tw-panel-header">
        <div class="tw-panel-title">EBENE 2 — LIGA &amp; TURNIERBAUM (${leagueBracket})</div>
        <button type="button" class="tw-btn" data-level2-tab="battle_hub">← Zurück</button>
      </div>
      ${renderBattleHubTabs('league')}
      <div class="tw-tab-bar">
        ${brackets.map((b) => `
          <button type="button" class="tw-tab-btn${leagueBracket === b.id ? ' is-active' : ''}" data-league-bracket="${b.id}">
            ${b.label} <span class="tw-badge">${b.range}</span>
          </button>
        `).join('')}
      </div>
      <div class="tw-grid-2">
        <div class="tw-panel tw-card">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>1v1-TURNIERBAUM (VIERTELFINALE → FINALE)</strong>
            <span class="tw-badge is-info">${leagueBracket}</span>
          </div>
          <div class="tw-bracket-tree">
            <div class="tw-bracket-col">
              <div class="tw-bracket-stage-lbl">Viertelfinale</div>
              <div class="tw-bracket-match is-active"><strong>VF1: Commander vs IronFist</strong><span class="tw-badge is-ok">2 : 1</span></div>
              <div class="tw-bracket-match"><strong>VF2: Viper vs Bastion</strong><span class="tw-badge">2 : 0</span></div>
              <div class="tw-bracket-match"><strong>VF3: GhostCell vs Kestrel</strong><span class="tw-badge">2 : 0</span></div>
              <div class="tw-bracket-match"><strong>VF4: Titan vs Nomad</strong><span class="tw-badge">1 : 2</span></div>
            </div>
            <div class="tw-bracket-col">
              <div class="tw-bracket-stage-lbl">Halbfinale</div>
              <div class="tw-bracket-match is-active"><strong>HF1: Commander vs Viper</strong><span class="tw-badge is-info">BEREIT</span></div>
              <div class="tw-bracket-match"><strong>HF2: GhostCell vs Nomad</strong><span class="tw-badge">2 : 1</span></div>
            </div>
            <div class="tw-bracket-col">
              <div class="tw-bracket-stage-lbl">Finale</div>
              <div class="tw-bracket-match is-final"><strong>FINALE: Sieger HF1 vs GhostCell</strong><span class="tw-badge is-mark">+300 SCRAP</span></div>
            </div>
          </div>
          <div style="margin-top:auto;padding-top:8px;display:flex;justify-content:flex-end;">
            <button type="button" class="tw-btn tw-btn-primary" id="tw-prep-launch">&gt;&gt; TURNIER-MATCH STARTEN</button>
          </div>
        </div>

        <div class="tw-panel tw-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <strong>RANGLISTE (${leagueBracket})</strong>
            <div>
              <input type="file" id="tw-league-file" accept=".json" hidden />
              <button type="button" class="tw-btn tw-btn-primary" id="tw-league-import">[IMPORT .SQUAD.JSON]</button>
            </div>
          </div>
          <table class="tw-table">
            <thead><tr><th>#</th><th>Rufname</th><th>Power</th><th>S / N</th><th>Rating</th></tr></thead>
            <tbody>
              ${rows.map((r) => `
                <tr class="${r.self ? 'is-self' : ''}">
                  <td>${r.rank}</td>
                  <td>${r.name}</td>
                  <td><span class="tw-badge is-mark">${r.power}</span></td>
                  <td>${r.wl}</td>
                  <td>${r.rating}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          ${importedLeagueChallenger?.profileCard ? renderAiProfileCardHtml(importedLeagueChallenger.profileCard) : ''}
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
          <button type="button" class="tw-tab-btn${labTab === 'roster' ? ' is-active' : ''}" data-lab-tab="roster">LEISTUNGSREGISTER (UNIT_ROSTER)</button>
          <button type="button" class="tw-tab-btn${labTab === 'replay' ? ' is-active' : ''}" data-lab-tab="replay">FILM-REPLAY &amp; X-RAY (${replayList.length}/10)</button>
          <button type="button" class="tw-tab-btn${labTab === 'radar' ? ' is-active' : ''}" data-lab-tab="radar">4-ACHSEN-RADAR &amp; A/B-DELTA</button>
          <button type="button" class="tw-tab-btn${labTab === 'trophies' ? ' is-active' : ''}" data-lab-tab="trophies">RUHMESHALLE &amp; 12 TROPHÄEN</button>
        </div>
        ${labTab === 'roster' ? (() => {
          const perfRows = careerManager.getUnitPerformanceList({ filter: rosterFilter, sortBy: rosterSortBy });
          const blueprints = meta.missionState?.capturedBlueprints ?? [];
          return `
            <div class="tw-card" style="margin-bottom:8px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;">
              <div style="display:flex;gap:4px;flex-wrap:wrap;">
                ${['ALL', 'ACTIVE', 'RESERVE', 'ACE_3'].map((f) => `<button type="button" class="tw-tab-btn${rosterFilter === f ? ' is-active' : ''}" data-roster-filter="${f}">${f}</button>`).join('')}
              </div>
              <div style="display:flex;gap:6px;align-items:center;">
                <span style="font-size:11px;">Sortieren:</span>
                <select class="tw-select" id="tw-roster-sort">
                  <option value="KILLS" ${rosterSortBy === 'KILLS' ? 'selected' : ''}>Kills</option>
                  <option value="KD_RATIO" ${rosterSortBy === 'KD_RATIO' ? 'selected' : ''}>K/D-Ratio</option>
                  <option value="DAMAGE" ${rosterSortBy === 'DAMAGE' ? 'selected' : ''}>Schaden verursacht</option>
                  <option value="SUPPORT" ${rosterSortBy === 'SUPPORT' ? 'selected' : ''}>Support-Leistung</option>
                  <option value="VETERAN_RANK" ${rosterSortBy === 'VETERAN_RANK' ? 'selected' : ''}>Veteranen-Rang</option>
                  <option value="EGO_SHARE" ${rosterSortBy === 'EGO_SHARE' ? 'selected' : ''}>Einsatz-Ego-Anteil %</option>
                  <option value="SURVIVED" ${rosterSortBy === 'SURVIVED' ? 'selected' : ''}>Überlebte Einsätze</option>
                </select>
                <button type="button" class="tw-btn tw-btn-gold" id="tw-blackbox-scan">BLACKBOX-SPIONAGE-SCAN</button>
              </div>
            </div>
            ${perfRows.length === 0 ? '<div class="tw-card">Noch keine Einheiten-Statistiken aufgezeichnet. Starte ein Gefecht!</div>' : `
              <table class="tw-table">
                <thead><tr><th>Einheit</th><th>Chassis</th><th>Kills</th><th>Tode</th><th>Schaden</th><th>Support</th><th>Sterne</th><th>Ego %</th><th>Überlebt</th></tr></thead>
                <tbody>
                  ${perfRows.map((u) => `
                    <tr>
                      <td><strong>${u.name}</strong></td>
                      <td>${u.chassisId}</td>
                      <td>${u.kills}</td>
                      <td>${u.deaths}</td>
                      <td>${u.damageDealt}</td>
                      <td>${u.supportDone}</td>
                      <td>${'★'.repeat(u.veteranRank ?? 0)}${'☆'.repeat(Math.max(0, 3 - (u.veteranRank ?? 0)))}</td>
                      <td>${u.egoSharePct ?? 0}%</td>
                      <td>${u.matchesSurvived ?? 0}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            `}
            ${blueprints.length > 0 ? `
              <div class="tw-card" style="margin-top:8px;">
                <strong>BLACKBOX_REVERSE_ENGINEERING (${blueprints.length} Vorlagen)</strong>
                <div class="tw-card-desc">${blueprints[0].doctrine} (${blueprints[0].formation}): ${(blueprints[0].chips ?? []).join(' · ')}</div>
              </div>
            ` : ''}
          `;
        })() : ''}
        ${labTab === 'chronicle' ? `
          <div class="tw-card" style="margin-bottom:8px;display:flex;flex-direction:row;flex-wrap:wrap;justify-content:space-between;align-items:center;">
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
              <strong>HALL_OF_FAME</strong>
              <span class="tw-badge is-ok">Siege: ${prof.totalWins ?? prof.wins ?? 1}</span>
              <span class="tw-badge is-info">Höchste Welle: ${prof.bestSurvivalWave ?? prof.highestWave ?? 1}</span>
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
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
                    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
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
                    <div style="display:flex;align-items:center;gap:8px;"><span>Schaden (${log.damageDealt ?? 0})</span>${renderStatBar(dmgPct, 14, 'is-neutral')}</div>
                    <div style="display:flex;align-items:center;gap:8px;"><span>Heilung (${log.healingDone ?? 0})</span>${renderStatBar(healPct, 14, 'is-ok')}</div>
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
          <div class="tw-card" style="margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
            <div style="display:flex;gap:4px;">
              <button type="button" class="tw-tab-btn${abCompareMode === 'BOT_VERSION' ? ' is-active' : ''}" data-ab-mode="BOT_VERSION">Bot-Versionen</button>
              <button type="button" class="tw-tab-btn${abCompareMode === 'TYPE_COMPARE' ? ' is-active' : ''}" data-ab-mode="TYPE_COMPARE">Typ-Vergleich</button>
              <button type="button" class="tw-tab-btn${abCompareMode === 'TEAM_COMPARE' ? ' is-active' : ''}" data-ab-mode="TEAM_COMPARE">Team-Vergleich (.squad.json)</button>
            </div>
            ${rawLogs.length < 3 ? `<span class="tw-badge is-warn">⚠ wenig Daten (n=${rawLogs.length} &lt; 3 Läufe mit gleichem Seed)</span>` : `<span class="tw-badge is-ok">n=${rawLogs.length} Läufe</span>`}
          </div>
          <div class="tw-grid-2">
            <div class="tw-card" style="display:flex;flex-direction:column;align-items:center;">
              <strong>4-ACHSEN-RADAR-NETZ (${abCompareMode})</strong>
              ${buildRadarSvg(delta.a.axes, delta.b.axes)}
            </div>
            <div class="tw-card">
              <strong>A/B-DELTA VERGLEICHSTABELLE</strong>
              <table class="tw-table">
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
                <strong>#${t.index ?? ''} ${t.label}</strong>
                <div class="tw-card-desc">${t.criteria ?? t.id}</div>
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
        <div class="tw-panel tw-card">
          <strong>EXPORT</strong>
          <div class="tw-card-desc">Sichert den kompletten Spielstand oder exportiert das aktive Squad für Freunde &amp; Liga.</div>
          <button type="button" class="tw-btn tw-btn-primary" id="tw-ie-backup">&gt;&gt; Komplett-Profil (.twarfare.bak)</button>
          <button type="button" class="tw-btn" id="tw-ie-squad">Aktives Squad (.squad.json)</button>
        </div>
        <div class="tw-panel tw-card">
          <strong>IMPORT</strong>
          <div class="tw-card-desc">Unterstützt .squad.json, .bot.json, .cluster.json, .arena.json, .sector.json, .campaign.json, .replay.json &amp; .twarfare.bak.</div>
          <input type="file" id="tw-ie-file" accept=".json,.twarfare.bak,.warfare.bak" hidden />
          <button type="button" class="tw-btn tw-btn-gold" id="tw-ie-import-btn">DATEI AUSWÄHLEN &amp; IMPORTIEREN</button>
          <div id="tw-ie-status" class="tw-card-desc"></div>
          <div id="tw-ie-profile-card">${lastImportedAiProfile ? renderAiProfileCardHtml(lastImportedAiProfile) : ''}</div>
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
    const hudRoot = typeof document !== 'undefined' ? document.getElementById('tw-hud-root') : null;

    if (level === 3) {
      shellEl.hidden = true;
      if (hudRoot) hudRoot.hidden = false;
      ctxRef.onSetHangarMode?.(false);
      ctxRef.onScreenChange?.(level, subScreen);
      return;
    }

    if (tabVisorOpen) {
      tabVisorOpen = false;
      if (visorEl) visorEl.hidden = true;
    }
    if (quickChatOpen) {
      quickChatOpen = false;
      if (quickChatEl) quickChatEl.hidden = true;
    }

    shellEl.hidden = false;
    if (hudRoot) hudRoot.hidden = true;
    renderTopBar();

    if (subScreen === 'start') {
      if (startEl) startEl.hidden = false;
      if (panelEl) panelEl.hidden = true;
      ctxRef.onSetHangarMode?.(getMeta().userSettings?.graphics?.menuBackground === 'hangar');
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
    ctxRef.onScreenChange?.(level, subScreen);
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
      quickChatEl.addEventListener('click', (e) => {
        const btn = e.target.closest?.('[data-qchat]');
        if (!btn) return;
        ctxRef.audioEngine?.play?.('quick_chat_ping');
        if (radioEl) {
          radioEl.textContent = `FUNK: ${btn.textContent}`;
          radioEl.hidden = false;
        }
        quickChatOpen = false;
        quickChatEl.hidden = true;
        ctxRef.onOverlayStateChange?.();
      });
      document.body.appendChild(quickChatEl);
    }

    if (!spickEl) {
      spickEl = document.createElement('div');
      spickEl.id = 'tw-spickzettel';
      spickEl.className = 'tw-spickzettel';
      spickEl.hidden = true;
      spickEl.innerHTML = renderSpickzettelHtml();
      document.body.appendChild(spickEl);
    }
  }

  function mountVisorMinimap() {
    if (!visorEl) return;
    const c = visorEl.querySelector('#tw-visor-minimap');
    if (c && ctxRef.currentArena) {
      minimap.init({
        canvas: c,
        arena: ctxRef.currentArena,
        onMapClick: (worldPos) => {
          minimap.addPing(worldPos.x, worldPos.z, 'WAYPOINT');
          ctxRef.audioEngine?.play?.('smart_ping_chirp');
          ctxRef.onTacticalAction?.('waypoint', worldPos);
        },
      });
      minimap.render({ bots: ctxRef.bots ?? [], activeBotId: ctxRef.activeBotId ?? '' });
    }
  }

  function renderTabVisor() {
    if (!visorEl) return;
    const m = String(Math.floor(visorMatchTimeSec / 60)).padStart(2, '0');
    const s = String(Math.floor(visorMatchTimeSec % 60)).padStart(2, '0');
    const clusters = ['ALPHA', 'BRAVO', 'CHARLIE'];
    visorEl.innerHTML = `
      <div class="tw-modal-box tw-panel tw-visor-frame">
        <div class="tw-panel-header">
          <div class="tw-panel-title">TAKTIK-VISIER [TAB] // SQUAD-KOORDINATION</div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <span class="tw-badge is-ok">MAUS ENTSPERRT</span>
            <span class="tw-badge is-info" id="tw-visor-clock">MATCH-ZEIT: ${m}:${s}</span>
            <span class="tw-badge is-mark" id="tw-visor-energy">FUNK-ENERGIE: ${Math.round(visorFunkEnergy)}/100</span>
            <span class="tw-badge is-ok">TEAM-HP: 88%</span>
            <button type="button" class="tw-btn" id="tw-visor-close">[SCHLIESSEN · TAB]</button>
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
            <canvas id="tw-visor-minimap" width="420" height="310" style="border:1px solid rgba(0,216,255,0.4);background:#090d12;"></canvas>
            <div class="tw-card-desc">LMB: Wegpunkt / SMART_PING · RMB-Ziehen: TACTICAL_SKETCH_PEN (6.0s Allianz-Skizze) · ESC/TAB: Schließen</div>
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
    mountVisorMinimap();
  }

  function bindVisorEvents() {
    if (!visorEl || visorEl.__twVisorBound) return;
    visorEl.__twVisorBound = true;
    visorEl.addEventListener('mousedown', (e) => {
      e.stopPropagation();
    });
    visorEl.addEventListener('mouseup', (e) => {
      e.stopPropagation();
    });
    visorEl.addEventListener('click', (e) => {
      e.stopPropagation();
      if (e.target.closest?.('#tw-visor-close')) {
        ctxRef.onCloseTabVisor?.();
        return;
      }
      const stBtn = e.target.closest?.('[data-cluster-stance]');
      if (stBtn) {
        const cl = stBtn.getAttribute('data-cluster-id');
        const st = stBtn.getAttribute('data-cluster-stance');
        visorClusterStances[cl] = st;
        ctxRef.onTacticalAction?.('clusterStance', { clusterId: cl, stance: st });
        renderTabVisor();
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
      if (e.target.closest?.('#tw-visor-cargo')) {
        visorLowFlight = !visorLowFlight;
        ctxRef.onTacticalAction?.('cargoDrone', { lowFlight: visorLowFlight });
        renderTabVisor();
        return;
      }
      if (e.target.closest?.('#tw-visor-ghostping')) {
        visorFunkEnergy = Math.max(0, visorFunkEnergy - 25);
        ctxRef.onTacticalAction?.('ghostPing', {});
        renderTabVisor();
        return;
      }
      if (e.target.closest?.('#tw-visor-recon')) {
        visorFunkEnergy = Math.max(0, visorFunkEnergy - 60);
        ctxRef.onTacticalAction?.('reconSweep', {});
        renderTabVisor();
        return;
      }
      if (e.target.closest?.('#tw-visor-tow')) {
        ctxRef.onTacticalAction?.('towRecover', {});
        return;
      }
      if (e.target.closest?.('#tw-visor-ceasefire')) {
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
      const projBtn = e.target.closest?.('[data-prep-proj]');
      if (projBtn) {
        prepProjection = projBtn.getAttribute('data-prep-proj');
        renderPreBattlePrep(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      const clusterBtn = e.target.closest?.('[data-prep-cluster]');
      if (clusterBtn) {
        prepActiveCluster = clusterBtn.getAttribute('data-prep-cluster');
        renderPreBattlePrep(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      const loadoutBtn = e.target.closest?.('[data-prep-loadout]');
      if (loadoutBtn) {
        prepQuickLoadout = loadoutBtn.getAttribute('data-prep-loadout');
        renderPreBattlePrep(shellEl.querySelector('#tw-screen-panel'));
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
      if (e.target.id === 'tw-lobby-host') {
        lobbyRoomCode = String(Math.floor(100000 + Math.random() * 899999));
        ctxRef.audioEngine?.play?.('net_connect');
        renderOnlineLobby(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      if (e.target.id === 'tw-lobby-join') {
        ctxRef.audioEngine?.play?.('net_invite');
        return;
      }
      const bracketBtn = e.target.closest?.('[data-league-bracket]');
      if (bracketBtn) {
        leagueBracket = bracketBtn.getAttribute('data-league-bracket');
        renderLeagueView(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      if (e.target.id === 'tw-league-import') {
        shellEl.querySelector('#tw-league-file')?.click();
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
      if (e.target.id === 'tw-prep-set-vector') {
        ctxRef.audioEngine?.play?.('ui_setting_tick');
        drawPrepDeploymentCanvas(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      if (e.target.id === 'tw-prep-launch') {
        const startAsSpectator = Boolean(shellEl.querySelector('#tw-prep-spectator')?.checked);
        if (ctxRef.onStartMode) {
          const modeToStart = selectedMode === 'missions_coop'
            ? (selectedMissionId === 'horde_bastion' ? 'horde_bastion' : 'mission')
            : selectedMode === 'custom_campaign'
              ? (selectedCampaignId ? 'campaign' : 'challenge')
              : selectedMode;
          ctxRef.onStartMode(modeToStart, {
            arenaId: prepArenaId,
            doctrineId: prepDoctrineId,
            missionId: selectedMissionId,
            coop: selectedMissionCoop,
            challengeId: selectedChallengeId,
            campaignId: selectedCampaignId,
            startAsSpectator,
          });
        } else {
          ctxRef.onLoadArena?.(prepArenaId);
        }
        setScreen(3, 'combat');
        return;
      }
      if (e.target.id === 'tw-train-seed-random') {
        const input = shellEl.querySelector('#tw-train-seed');
        if (input) {
          const randSeed = 1000 + Math.floor(Math.random() * 999000);
          input.value = String(randSeed);
          ctxRef.audioEngine?.play?.('ui_setting_tick');
        }
        return;
      }
      if (e.target.id === 'tw-train-launch') {
        const focus = shellEl.querySelector('#tw-train-focus')?.value ?? 'BALANCED_SKIRMISH';
        const size = parseInt(shellEl.querySelector('#tw-train-size')?.value ?? '60', 10);
        const seed = parseInt(shellEl.querySelector('#tw-train-seed')?.value ?? '1337', 10);
        if (ctxRef.onStartMode) {
          ctxRef.onStartMode('training', { focus, size, seed });
        } else {
          ctxRef.onLoadArena?.(prepArenaId);
        }
        setScreen(3, 'combat');
        return;
      }
      if (e.target.id === 'tw-prep-intel') {
        const meta = getMeta();
        const currentScrap = meta.squadState?.scrap ?? 0;
        if (intelDecrypted) return;
        if (currentScrap >= 15) {
          ctxRef.state?.updateSlice?.('meta', (prev) => ({
            ...prev,
            squadState: { ...prev.squadState, scrap: (prev.squadState?.scrap ?? 0) - 15 },
          }), 'intel_briefing');
          await ctxRef.saveManager?.saveProfile?.(ctxRef.state?.getSlice?.('meta'));
          intelDecrypted = true;
          intelNotice = '';
          ctxRef.audioEngine?.play?.('intel_decrypt_beep');
          renderTopBar();
        } else {
          intelNotice = 'Mindestens 15 SCRAP benötigt (oder via Bootcamp / Gefechte verdienen).';
          ctxRef.audioEngine?.play?.('empty_click');
        }
        renderPreBattlePrep(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      const rerollBtn = e.target.closest?.('[data-contract-reroll]');
      if (rerollBtn) {
        careerManager.rerollDailyContract(rerollBtn.getAttribute('data-contract-reroll'));
        await ctxRef.saveManager?.saveProfile?.(ctxRef.state?.getSlice?.('meta'));
        ctxRef.audioEngine?.play?.('ui_setting_tick');
        renderLevel1();
        return;
      }
      const claimBtn = e.target.closest?.('[data-contract-claim]');
      if (claimBtn) {
        careerManager.claimContract(claimBtn.getAttribute('data-contract-claim'));
        await ctxRef.saveManager?.saveProfile?.(ctxRef.state?.getSlice?.('meta'));
        ctxRef.audioEngine?.play?.('contract_complete_fanfare');
        renderTopBar();
        renderLevel1();
        return;
      }
      const missionBtn = e.target.closest?.('[data-select-mission]');
      if (missionBtn) {
        selectedMissionId = missionBtn.getAttribute('data-select-mission');
        renderBattleHub(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      const chalBtn = e.target.closest?.('[data-select-challenge]');
      if (chalBtn) {
        selectedChallengeId = chalBtn.getAttribute('data-select-challenge');
        selectedCampaignId = '';
        renderBattleHub(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      const campBtn = e.target.closest?.('[data-select-campaign]');
      if (campBtn) {
        selectedCampaignId = campBtn.getAttribute('data-select-campaign');
        renderBattleHub(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      const rosterFilterBtn = e.target.closest?.('[data-roster-filter]');
      if (rosterFilterBtn) {
        rosterFilter = rosterFilterBtn.getAttribute('data-roster-filter');
        renderLabPanel(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      if (e.target.id === 'tw-blackbox-scan') {
        careerManager.scanBlackboxModule(prepDoctrineId);
        await ctxRef.saveManager?.saveProfile?.(ctxRef.state?.getSlice?.('meta'));
        ctxRef.audioEngine?.play?.('intel_decrypt_beep');
        renderLabPanel(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      const abBtn = e.target.closest?.('[data-ab-mode]');
      if (abBtn) {
        abCompareMode = abBtn.getAttribute('data-ab-mode');
        renderLabPanel(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      if (e.target.id === 'tw-hangar-snap') {
        const vp = document.getElementById('tw-viewport');
        if (vp?.toDataURL) {
          const url = vp.toDataURL('image/png');
          const a = document.createElement('a');
          a.href = url;
          a.download = `TW_HANGAR_${Date.now()}.png`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          ctxRef.audioEngine?.play?.('shutter_snap');
        }
        return;
      }
      if (e.target.id === 'tw-tool-settings') {
        settingsModal.open('graphics');
        ctxRef.onOverlayStateChange?.();
      }
      if (e.target.id === 'tw-tool-manual') {
        fieldManualModal.open('quickstart');
        ctxRef.onOverlayStateChange?.();
      }
      if (e.target.id === 'tw-tool-bg-mode') {
        const curBg = getMeta().userSettings?.graphics?.menuBackground === 'hangar' ? 'hangar' : 'flyover';
        const nextBg = curBg === 'hangar' ? 'flyover' : 'hangar';
        ctxRef.state?.updateSlice?.('meta', (prev) => {
          const next = structuredClone(prev ?? {});
          if (!next.userSettings) next.userSettings = {};
          if (!next.userSettings.graphics) next.userSettings.graphics = {};
          next.userSettings.graphics.menuBackground = nextBg;
          return next;
        }, 'menu_bg_toggle');
        await ctxRef.saveManager?.saveProfile?.(ctxRef.state?.getSlice?.('meta'));
        ctxRef.onSetHangarMode?.(nextBg === 'hangar');
        ctxRef.audioEngine?.play?.('ui_setting_tick');
        renderLevel1();
        return;
      }
      if (e.target.id === 'tw-tool-photo') {
        hangarPhotoMode = !hangarPhotoMode;
        ctxRef.audioEngine?.play?.('shutter_snap');
        renderLevel1();
        return;
      }
      if (e.target.id === 'tw-tool-reload-sfx') {
        const res = await ctxRef.audioEngine?.reloadSounds?.();
        ctxRef.audioEngine?.play?.('ui_setting_tick');
        const keyList = Array.isArray(res?.keys) && res.keys.length > 0 ? `: ${res.keys.join(', ')}` : '';
        const unknownWarn = Array.isArray(res?.unknownKeys) && res.unknownKeys.length > 0
          ? ` (unbekannt: ${res.unknownKeys.join(', ')})`
          : '';
        soundsReloadNote = `Sounds neu geladen (${res?.count ?? 0}${keyList})${unknownWarn}`;
        renderLevel1();
        return;
      }
      if (e.target.id === 'tw-top-mute') {
        const mutedNow = ctxRef.audioEngine?.toggleMute?.();
        ctxRef.state?.updateSlice?.('meta', (prev) => {
          const next = structuredClone(prev);
          if (next.userSettings?.audio) next.userSettings.audio.muted = Boolean(mutedNow);
          return next;
        }, 'topbar_mute');
        renderTopBar();
        return;
      }
      if (e.target.id === 'tw-top-callsign') {
        settingsModal.open('profile');
        ctxRef.onOverlayStateChange?.();
        return;
      }
      if (e.target.id === 'tw-live-gallery-open') {
        ensureUnitGalleryModal().open();
        ctxRef.onOverlayStateChange?.();
        return;
      }
      if (e.target.closest?.('#tw-skirmish-preview-btn')) {
        openSkirmishPreviewModal();
        return;
      }
      if (e.target.id === 'tw-exit-game-btn') {
        await exitGameSession();
        return;
      }
      if (e.target.id === 'tw-testmode-start') {
        const arenaSize = Math.min(200, Math.max(50, parseInt(shellEl.querySelector('#tw-testmode-size')?.value ?? '200', 10) || 200));
        const unitsPerSide = parseInt(shellEl.querySelector('#tw-testmode-units')?.value ?? '15', 10) || 15;
        const layout = shellEl.querySelector('#tw-testmode-layout')?.value ?? 'hex';
        const startAsSpectator = Boolean(shellEl.querySelector('#tw-testmode-spectator')?.checked);
        ctxRef.onStartMode?.('test_mode', { arenaSize, unitsPerSide, layout, startAsSpectator });
        setScreen(3, 'combat');
        return;
      }
      if (e.target.id === 'tw-bootcamp-start') {
        const ob = getMeta().onboardingState ?? {};
        const fallbackStage = Math.min(10, (ob.bootcampCompleted ?? []).filter(Boolean).length + 1);
        const selectedStage = parseInt(shellEl.querySelector('#tw-bootcamp-stage-select')?.value ?? String(fallbackStage), 10) || fallbackStage;
        ctxRef.onStartMode?.('bootcamp', { stage: selectedStage });
        setScreen(3, 'combat');
        return;
      }
      if (e.target.id === 'tw-bootcamp-skip') {
        ctxRef.state?.updateSlice?.('meta', (prev) => ({
          ...prev,
          onboardingState: { ...prev.onboardingState, bootcampSkipped: true },
        }), 'skip_bootcamp');
        await ctxRef.saveManager?.saveProfile?.(ctxRef.state?.getSlice?.('meta'));
        renderLevel1();
        return;
      }
      if (e.target.id === 'tw-ie-backup') {
        const res = await ctxRef.backupVault?.createBackup?.({ compress: true });
        if (res) ctxRef.onDownloadBytes?.(res.filename, res.bytes);
        return;
      }
      if (e.target.id === 'tw-ie-squad') {
        const meta = getMeta();
        const sq = meta.squadState ?? {};
        const cid = meta.commanderIdentity ?? {};
        const rawTag = String(cid.friendTag ?? '#0000');
        const creator = `${cid.callsign ?? 'Commander'}${rawTag.startsWith('#') ? rawTag : `#${rawTag}`}`;
        const log = Array.isArray(meta.matchLog) ? meta.matchLog : [];
        const wins = log.filter((m) => m?.outcome === 'VICTORY').length;
        const losses = log.filter((m) => m?.outcome === 'DEFEAT').length;
        const payload = JSON.stringify({
          schemaVersion: '1.9-ui',
          type: 'squad',
          creator,
          record: { wins, losses },
          preferredTerrain: prepArenaId || 'bunker_courtyard',
          preferredWeather: meta.userSettings?.graphics?.preferredWeather ?? 'Allwetter / Standard',
          roster: sq.roster ?? [],
          squadEmblem: sq.squadEmblem,
          powerScore: computeSquadPower(meta),
        }, null, 2);
        ctxRef.onDownloadBytes?.('active_squad.squad.json', new TextEncoder().encode(payload));
        return;
      }
      if (e.target.id === 'tw-ie-import-btn') {
        shellEl.querySelector('#tw-ie-file')?.click();
      }
    });

    shellEl.addEventListener('change', async (e) => {
      if (e.target.id === 'tw-prep-arena') {
        prepArenaId = e.target.value;
        ctxRef.onLoadArena?.(prepArenaId);
        renderPreBattlePrep(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      if (e.target.id === 'tw-prep-doctrine') {
        prepDoctrineId = e.target.value;
        renderPreBattlePrep(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      if (e.target.id === 'tw-prep-formation') {
        prepFormationTemplate = e.target.value;
        drawPrepDeploymentCanvas(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      if (e.target.id === 'tw-lobby-size') {
        lobbyMapSize = e.target.value;
        return;
      }
      if (e.target.id === 'tw-lobby-sim') {
        lobbyModeType = e.target.value;
        renderOnlineLobby(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      if (e.target.id === 'tw-lobby-comms') {
        lobbyComms = e.target.value;
        return;
      }
      if (e.target.id === 'tw-roster-sort') {
        rosterSortBy = e.target.value;
        renderLabPanel(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      if (e.target.id === 'tw-mission-coop') {
        selectedMissionCoop = Boolean(e.target.checked);
        return;
      }
      if (e.target.id === 'tw-league-file') {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const parsed = JSON.parse(await file.text());
          const ps = Number(parsed.powerScore) || 950;
          importedLeagueChallenger = {
            name: parsed.squadName ?? parsed.name ?? file.name.replace(/\.squad\.json$/i, ''),
            power: ps,
            profileCard: buildAiProfileCard(parsed, file.name),
          };
          renderLeagueView(shellEl.querySelector('#tw-screen-panel'));
        } catch {
          // ignore invalid JSON
        }
        return;
      }
      if (e.target.id === 'tw-ie-file') {
        const file = e.target.files?.[0];
        const statusEl = shellEl.querySelector('#tw-ie-status');
        const profileHost = shellEl.querySelector('#tw-ie-profile-card');
        if (!file) return;
        try {
          const bytes = new Uint8Array(await file.arrayBuffer());
          if (file.name.endsWith('.bak')) {
            await ctxRef.backupVault?.restoreBackup?.(bytes, file.name);
            lastImportedAiProfile = null;
            if (profileHost) profileHost.innerHTML = '';
            renderTopBar();
            if (statusEl) statusEl.textContent = `Backup wiederhergestellt: ${file.name}`;
          } else {
            const txt = new TextDecoder().decode(bytes);
            const parsed = JSON.parse(txt);
            if (isAiProfilePayload(parsed, file.name)) {
              lastImportedAiProfile = buildAiProfileCard(parsed, file.name);
              if (profileHost) profileHost.innerHTML = renderAiProfileCardHtml(lastImportedAiProfile);
            } else {
              lastImportedAiProfile = null;
              if (profileHost) profileHost.innerHTML = '';
            }
            if (statusEl) statusEl.textContent = `JSON validiert & geladen: ${file.name}`;
          }
        } catch (err) {
          lastImportedAiProfile = null;
          if (profileHost) profileHost.innerHTML = '';
          if (statusEl) statusEl.textContent = `Import fehlgeschlagen: ${err?.message ?? 'Ungültige Datei'}`;
        }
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
        drawPrepDeploymentCanvas(shellEl.querySelector('#tw-screen-panel'));
        return;
      }
      if (e.target.id === 'tw-lobby-code') {
        lobbyRoomCode = String(e.target.value || '').toUpperCase().slice(0, 6);
        return;
      }
      const audioKey = e.target.getAttribute?.('data-top-audio');
      if (audioKey) {
        const val = parseFloat(e.target.value);
        ctxRef.audioEngine?.setVolume?.(audioKey, val);
        ctxRef.state?.updateSlice?.('meta', (prev) => {
          const next = structuredClone(prev);
          if (next.userSettings?.audio) next.userSettings.audio[audioKey] = val;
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
        ctxRef.onOverlayStateChange?.();
        return;
      }
      if (evt.code === 'Escape') {
        if (chipEditor.isExplainOpen?.()) {
          evt.preventDefault();
          chipEditor.closeExplain();
          return;
        }
        if (unitGalleryModal?.isOpen?.()) {
          evt.preventDefault();
          unitGalleryModal.close();
          return;
        }
        if (skirmishPreviewEl) {
          evt.preventDefault();
          closeSkirmishPreviewModal();
          return;
        }
        if (extractModalOpen) {
          evt.preventDefault();
          return;
        }
        if (postMatchModalOpen && postMatchCloseFn) {
          evt.preventDefault();
          postMatchCloseFn();
          return;
        }
        if (fieldManualModal.isOpen()) {
          evt.preventDefault();
          fieldManualModal.close();
          ctxRef.onOverlayStateChange?.();
          return;
        }
        if (settingsModal.isOpen()) {
          evt.preventDefault();
          settingsModal.close();
          ctxRef.onOverlayStateChange?.();
          return;
        }
        if (ctxRef.isArenaTestOpen?.()) {
          evt.preventDefault();
          ctxRef.onCloseArenaTest?.();
          ctxRef.onOverlayStateChange?.();
          return;
        }
        if (ctxRef.isEnvEditOpen?.()) {
          evt.preventDefault();
          ctxRef.onCloseEnvEdit?.();
          return;
        }
        if (tabVisorOpen) {
          evt.preventDefault();
          ctxRef.onCloseTabVisor?.();
          return;
        }
        if (quickChatOpen) {
          evt.preventDefault();
          quickChatOpen = false;
          if (quickChatEl) quickChatEl.hidden = true;
          ctxRef.onOverlayStateChange?.();
          return;
        }
        if (ctxRef.isWeaponWheelOpen?.()) {
          evt.preventDefault();
          ctxRef.onCloseWeaponWheel?.();
          return;
        }
        if (ctxRef.isStatsConsoleOpen?.()) {
          evt.preventDefault();
          ctxRef.onCloseStatsConsole?.();
          return;
        }
        if (currentLevel === 2) {
          const tag = (evt.target?.tagName || '').toUpperCase();
          if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
            evt.preventDefault();
            setScreen(1, 'start');
          }
          return;
        }
        if (currentLevel === 3) {
          evt.preventDefault();
          openBattlePause();
        }
      }
    });
  }

  function hasBlockingModalOpen() {
    return Boolean(
      extractModalOpen
      || postMatchModalOpen
      || settingsModal.isOpen()
      || fieldManualModal.isOpen()
      || tabVisorOpen
      || quickChatOpen,
    );
  }

  function openBattlePause() {
    if (currentLevel === 3 && !settingsModal.isOpen()) {
      ctxRef.onPauseSolo?.(true);
      settingsModal.open('graphics', { inBattle: true });
      ctxRef.onOverlayStateChange?.();
    }
  }

  return {
    init(ctx = {}) {
      ctxRef = ctx;
      for (const unsub of uiEventUnsubs) {
        if (typeof unsub === 'function') unsub();
      }
      uiEventUnsubs = [];
      uiThrottle.reset();
      lastMetricsHtml = '';
      lastEnvHtml = '';
      if (ctx.eventBus?.on) {
        const burstEvents = [
          CORE_EVENTS.COMBAT_SHOT,
          CORE_EVENTS.COMBAT_HIT,
          CORE_EVENTS.COMBAT_KILL,
          CORE_EVENTS.PLAYER_HIT,
          CORE_EVENTS.POSSESSION_SWITCH,
          CORE_EVENTS.COMMAND_QUICK_CHAT,
        ];
        for (const evtName of burstEvents) {
          const off = ctx.eventBus.on(evtName, (payload) => {
            uiThrottle.markDirty(evtName === CORE_EVENTS.COMMAND_QUICK_CHAT ? 'radio' : 'metrics', payload ?? true);
          });
          if (typeof off === 'function') uiEventUnsubs.push(off);
        }
      }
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
        onClose: () => {
          if (currentLevel === 3) ctxRef.onPauseSolo?.(false);
          ctxRef.onOverlayStateChange?.();
        },
        onAbortBattle: () => {
          ctxRef.onAbortBattle?.();
        },
        onSettingsChanged: (s) => {
          tooltipManager.setConfig({
            delayMs: s.gameplay?.tooltipDelayMs ?? 300,
            showProTips: s.gameplay?.showProTips ?? true,
          });
          minimap.setColorblind(s.graphics?.colorblind ?? 'STANDARD');
          if (currentLevel === 1 && currentSubScreen === 'start') {
            ctxRef.onSetHangarMode?.(s.graphics?.menuBackground === 'hangar');
            renderLevel1();
          }
        },
      });

      fieldManualModal.init({
        audioEngine: ctx.audioEngine,
        onPauseSolo: (flag) => {
          ctxRef.onPauseSolo?.(flag);
          ctxRef.onOverlayStateChange?.();
        },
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
    isTabVisorOpen: () => tabVisorOpen,
    isQuickChatOpen: () => quickChatOpen,
    hasBlockingModalOpen,
    openBattlePause,

    setBattleContext({ arena, bots, activeBotId } = {}) {
      if (arena !== undefined) ctxRef.currentArena = arena;
      if (bots !== undefined) ctxRef.bots = bots;
      if (activeBotId !== undefined) ctxRef.activeBotId = activeBotId;
    },

    setTabVisorOpen(isOpen) {
      const nextOpen = Boolean(isOpen);
      const wasOpen = tabVisorOpen;
      tabVisorOpen = nextOpen;
      if (visorEl) {
        visorEl.hidden = !tabVisorOpen;
        if (tabVisorOpen && !wasOpen) {
          renderTabVisor();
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
      if (ctx.bots) ctxRef.bots = ctx.bots;
      if (typeof ctx.activeBotId === 'string') ctxRef.activeBotId = ctx.activeBotId;

      if (currentLevel === 3 && metricsEl) {
        const ws = ctx.weaponStats ?? {};
        const kills = ws.kills ?? 0;
        const deaths = ws.deaths ?? 0;
        const dmg = Math.round(ws.damageDealt ?? 0);
        const acc = ws.shotsFired > 0 ? Math.round((ws.shotsHit / ws.shotsFired) * 100) : 0;
        const surv = Math.round(ctx.matchTimeSec ?? 0);
        const nextMetricsHtml = `
          <span class="tw-badge is-ok">Kills: ${kills}</span>
          <span class="tw-badge is-danger">Tode: ${deaths}</span>
          <span class="tw-badge is-mark">Schaden: ${dmg}</span>
          <span class="tw-badge is-info">Treffer: ${acc}%</span>
          <span class="tw-badge">Zeit: ${surv}s</span>
        `;
        if (nextMetricsHtml !== lastMetricsHtml) {
          uiThrottle.markDirty('metrics', nextMetricsHtml);
        }
      }
      if (currentLevel === 3 && envEl) {
        const sess = modeManager.getActiveSession();
        const modeTag = sess?.prompt ? `<span class="tw-badge is-ok">${sess.prompt.slice(0, 52)}</span>` : '';
        const nextEnvHtml = `
          ${modeTag}
          <span class="tw-badge is-info">Uhr: ${ctx.clockLabel ?? '12:00'}</span>
          <span class="tw-badge is-warn">Wind: ${ctx.windLabel ?? '0.5 NO'}</span>
          <span class="tw-badge is-mark">Energie: ${Math.round(ctx.commandEnergy ?? 100)}</span>
        `;
        if (nextEnvHtml !== lastEnvHtml) {
          uiThrottle.markDirty('env', nextEnvHtml);
        }
      }
      uiThrottle.flush(dt, {
        metrics: (html) => {
          if (typeof html === 'string' && metricsEl) {
            lastMetricsHtml = html;
            metricsEl.innerHTML = html;
          }
        },
        env: (html) => {
          if (typeof html === 'string' && envEl) {
            lastEnvHtml = html;
            envEl.innerHTML = html;
          }
        },
        radio: (payload) => {
          if (payload?.chipId && radioEl) {
            radioEl.textContent = `${payload.botId ?? 'BOT'}: ${payload.chipId}`;
          }
        },
      });
      if (tabVisorOpen) {
        if (visorEl) {
          const clockEl = visorEl.querySelector('#tw-visor-clock');
          if (clockEl) {
            const m = String(Math.floor(visorMatchTimeSec / 60)).padStart(2, '0');
            const s = String(Math.floor(visorMatchTimeSec % 60)).padStart(2, '0');
            clockEl.textContent = `MATCH-ZEIT: ${m}:${s}`;
          }
          const energyEl = visorEl.querySelector('#tw-visor-energy');
          if (energyEl) {
            energyEl.textContent = `FUNK-ENERGIE: ${Math.round(visorFunkEnergy)}/100`;
          }
        }
        minimap.update(dt, { bots: ctx.bots ?? [], activeBotId: ctx.activeBotId ?? '' });
      }
    },

    showPostMatchSummary(summary, matchData = {}) {
      postMatchSummary = summary;
      if (typeof document === 'undefined') return;
      const existing = document.getElementById('tw-post-match-modal');
      if (existing) existing.remove();
      const overlay = document.createElement('div');
      overlay.id = 'tw-post-match-modal';
      overlay.className = 'tw-modal-backdrop';
      overlay.innerHTML = `
        <div class="tw-panel tw-modal" style="max-width:760px;">
          <div class="tw-panel-header">
            <div class="tw-panel-title">GEFECHTS-ABSCHLUSS // ${summary?.outcome ?? 'VICTORY'} (${summary?.mode ?? 'solo_std'})</div>
            <button type="button" class="tw-btn tw-btn-primary" id="tw-pm-continue">WEITER</button>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
            <span class="tw-badge is-ok">+${summary?.scrapEarned ?? 0} SCRAP</span>
            <span class="tw-badge is-info">+${summary?.xpEarned ?? 0} XP</span>
            ${summary?.missionRank ? `<span class="tw-badge is-mark">RANG: ${summary.missionRank}</span>` : ''}
            ${summary?.unlockedAllTech ? '<span class="tw-badge is-ok">ALLE 17 EINHEITEN &amp; 62 CHIPS FREIGESCHALTET!</span>' : ''}
            ${summary?.blackbox ? `<span class="tw-badge is-mark">BLACKBOX: ${summary.blackbox.doctrine}</span>` : ''}
          </div>
          <div id="tw-pm-mvp-host"></div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px;">
            <button type="button" class="tw-btn tw-btn-gold" id="tw-pm-dispatch">EINSATZ-BERICHT (PNG)</button>
            <button type="button" class="tw-btn tw-btn-primary" id="tw-pm-close">ZURÜCK ZUM HANGAR</button>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);
      const mvpHost = overlay.querySelector('#tw-pm-mvp-host');
      if (mvpHost) {
        const awards = selectMvpAwards(matchData.bots ?? []);
        const bonusAwards = selectBonusMvpAwards(matchData.bots ?? [], matchData.telemetry ?? {}, {
          stadiumGagsEnabled: getMeta().userSettings?.gameplay?.stadiumGagsEnabled !== false,
        });
        const tips = generateCoachTips({ ...(matchData.telemetry ?? {}), ...(matchData.matchResult ?? {}) });
        mvpHost.innerHTML = `
          <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:8px;">
            ${awards.map((entry) => `
              <div class="tw-card" style="border-top:3px solid ${entry.award.color};padding:8px;">
                <span class="tw-badge" style="color:${entry.award.color};">${entry.award.label}</span>
                <div style="font-weight:bold;margin-top:4px;">${String(entry.unit?.name ?? entry.unit?.chassisId ?? 'BOT').toUpperCase()}</div>
                <div class="tw-card-desc">${entry.metricLabel}</div>
              </div>
            `).join('')}
          </div>
          ${bonusAwards.length > 0 ? `
          <div id="tw-mvp-bonus-strip" class="tw-mvp-bonus-strip">
            ${bonusAwards.map((entry) => `
              <div class="tw-mvp-bonus-badge" style="border-left-color:${entry.award.color};">
                <div>
                  <span class="tw-badge" style="color:${entry.award.color};">${entry.award.label}</span>
                  <strong style="margin-left:6px;">${String(entry.unit?.name ?? entry.unit?.chassisId ?? 'SQUAD').toUpperCase()}</strong>
                </div>
                <span class="tw-num" style="color:#94a3b8;font-size:10px;">${entry.metricLabel}</span>
              </div>
            `).join('')}
          </div>` : ''}
          <div class="tw-grid-2" style="margin-top:8px;">
            ${tips.map((tip) => `
              <div class="tw-card"><strong>${tip.title}</strong><div class="tw-card-desc">${tip.body}</div></div>
            `).join('')}
          </div>
        `;
      }
      const closeModal = () => {
        postMatchModalOpen = false;
        postMatchCloseFn = null;
        overlay.remove();
        setScreen(1, 'start');
        ctxRef.onOverlayStateChange?.();
      };
      postMatchModalOpen = true;
      postMatchCloseFn = closeModal;
      ctxRef.onOverlayStateChange?.();
      overlay.querySelector('#tw-pm-continue')?.addEventListener('click', closeModal);
      overlay.querySelector('#tw-pm-close')?.addEventListener('click', closeModal);
      overlay.querySelector('#tw-pm-dispatch')?.addEventListener('click', () => {
        const meta = getMeta();
        dispatchCard.init({ state: ctxRef.state, audioEngine: ctxRef.audioEngine });
        const card = dispatchCard.exportPng?.({
          callsign: meta.commanderIdentity?.callsign ?? 'Commander',
          friendTag: meta.commanderIdentity?.friendTag ?? '#0000',
          rankId: meta.commanderProfile?.rankId ?? 1,
          mode: summary?.mode ?? 'solo_std',
          arenaId: matchData.arenaId ?? 'bunker_courtyard',
          outcome: summary?.outcome ?? 'VICTORY',
          durationSec: matchData.durationSec ?? 60,
          kills: matchData.kills ?? 0,
          damageDealt: matchData.damageDealt ?? 0,
        });
        if (card?.dataUrl) {
          const a = document.createElement('a');
          a.href = card.dataUrl;
          a.download = card.filename;
          document.body.appendChild(a);
          a.click();
          a.remove();
        }
        ctxRef.audioEngine?.play?.('dispatch_card_stamp');
      });
    },

    showExtractOrPushModal(payload = {}, onDecision = null) {
      if (extractModalEl && extractModalEl.parentNode) {
        extractModalEl.parentNode.removeChild(extractModalEl);
      }
      extractModalEl = null;
      extractModalOpen = false;
      if (typeof document === 'undefined') return;
      const existing = document.getElementById('tw-extract-push-modal');
      if (existing) existing.remove();

      const wave = Number(payload.wave ?? payload.session?.wave ?? 5);
      const scrapMult = Number(payload.scrapMultiplier ?? payload.session?.scrapMultiplier ?? 1).toFixed(2);
      const nextWave = Number(payload.nextWave ?? (wave + 1));
      const nextScrapMult = Number(payload.nextScrapMultiplier ?? (1 + wave * 0.25)).toFixed(2);
      const nextMutator = payload.nextMutator ?? 'Nachtschicht';

      const overlay = document.createElement('div');
      overlay.id = 'tw-extract-push-modal';
      overlay.className = 'tw-modal-backdrop';
      overlay.innerHTML = `
        <div class="tw-panel tw-modal" style="max-width:560px;">
          <div class="tw-panel-header">
            <div class="tw-panel-title">ENDLOS-ÜBERLEBEN // WELLE ${wave} GESCHAFFT!</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
            <span class="tw-badge is-ok">SCRAP-MULTIPLIKATOR: ${scrapMult}x</span>
            <span class="tw-badge is-info">NÄCHSTE WELLE: W${nextWave} (${nextScrapMult}x)</span>
            <span class="tw-badge is-mark">MUTATOR: ${String(nextMutator).toUpperCase()}</span>
          </div>
          <p class="tw-card-desc" style="margin:0 0 12px;">
            EXTRACT: Aktuellen Scrap sicher auszahlen und den Einsatz als Sieg beenden.<br />
            PUSH: Weiterkämpfen für höheren Scrap-Multiplikator, neuen Taktik-Mutator &amp; Schwarzmarkt-Refresh.
          </p>
          <div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;">
            <button type="button" class="tw-btn tw-btn-gold" id="tw-extract-btn">[EXTRACT — SCRAP SICHERN]</button>
            <button type="button" class="tw-btn tw-btn-primary" id="tw-push-btn">[PUSH — WELLE ${nextWave} STARTEN]</button>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);
      extractModalEl = overlay;
      extractModalOpen = true;
      ctxRef.onOverlayStateChange?.();

      const closeModal = () => {
        if (extractModalEl && extractModalEl.parentNode) {
          extractModalEl.parentNode.removeChild(extractModalEl);
        }
        extractModalEl = null;
        extractModalOpen = false;
        ctxRef.onOverlayStateChange?.();
      };

      overlay.querySelector('#tw-extract-btn')?.addEventListener('click', () => {
        closeModal();
        onDecision?.('EXTRACT');
      });
      overlay.querySelector('#tw-push-btn')?.addEventListener('click', () => {
        closeModal();
        onDecision?.('PUSH');
      });
    },

    closeExtractOrPushModal() {
      const had = Boolean(extractModalOpen || extractModalEl);
      if (extractModalEl && extractModalEl.parentNode) {
        extractModalEl.parentNode.removeChild(extractModalEl);
      }
      if (typeof document !== 'undefined') {
        const existing = document.getElementById('tw-extract-push-modal');
        if (existing) existing.remove();
      }
      extractModalEl = null;
      extractModalOpen = false;
      if (had) ctxRef.onOverlayStateChange?.();
    },

    isExtractModalOpen() {
      return Boolean(extractModalOpen);
    },

    isUnitGalleryOpen() {
      return Boolean(unitGalleryModal?.isOpen?.());
    },

    exportState() {
      return {
        initialized,
        currentLevel,
        currentSubScreen,
        selectedMode,
        prepArenaId,
        prepDoctrineId,
        prepProjection,
        lobbyFormat,
        leagueBracket,
        tabVisorOpen,
        quickChatOpen,
        spickOpen,
        currentFps,
      };
    },

    importState(snapshot) {
      if (!snapshot || typeof snapshot !== 'object') return;
      if (snapshot.selectedMode) selectedMode = snapshot.selectedMode;
      if (snapshot.prepArenaId) prepArenaId = snapshot.prepArenaId;
      if (snapshot.prepDoctrineId) prepDoctrineId = snapshot.prepDoctrineId;
      if (snapshot.prepProjection) prepProjection = snapshot.prepProjection;
      if (snapshot.lobbyFormat) lobbyFormat = snapshot.lobbyFormat;
      if (snapshot.leagueBracket) leagueBracket = snapshot.leagueBracket;
      if (typeof snapshot.currentLevel === 'number') {
        setScreen(snapshot.currentLevel, snapshot.currentSubScreen ?? 'start');
      }
    },

    dispose() {
      for (const unsub of uiEventUnsubs) {
        if (typeof unsub === 'function') unsub();
      }
      uiEventUnsubs = [];
      uiThrottle.reset();
      lastMetricsHtml = '';
      lastEnvHtml = '';
      settingsModal.dispose();
      fieldManualModal.dispose();
      tooltipManager.dispose();
      minimap.dispose();
      if (extractModalEl && extractModalEl.parentNode) extractModalEl.parentNode.removeChild(extractModalEl);
      extractModalEl = null;
      extractModalOpen = false;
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
      metricsEl = null;
      envEl = null;
      radioEl = null;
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
