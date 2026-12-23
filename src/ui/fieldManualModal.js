/**
 * TACTICAL WARFARE (v1.4-final) — 6-Tab Searchable Field Manual / Codex (P3)
 * Source: docs/specs/05_SPEC_UI_EDITORS_REPLAY.md §8
 * Access: [?] Button, Pause Menu, or Shift+F1 (auto-pauses Solo, sound: codex_page_flip)
 */

import {
  AIR_EVENTS_CONFIG,
  CHASSIS_IDS,
  CHASSIS_STATS,
  CHIP_CATALOG,
  CHIP_IDS,
  COMMANDER_RANKS_TABLE,
  EXTREME_WEATHER_CONFIG,
  GROUND_EVENTS_CONFIG,
  OVERCLOCK_SYNERGIES,
  WEAPONS_REGISTRY,
} from '../config/balanceConfig.js';

const CODEX_TABS = [
  { id: 'quickstart', label: '1) SCHNELLSTART & STEUERUNG' },
  { id: 'units', label: `2) EINHEITEN & KONTER (${CHASSIS_IDS.length})` },
  { id: 'chips', label: `3) CHIPS & OVERCLOCK (${CHIP_IDS.length})` },
  { id: 'weather', label: '4) WETTER, NACHT & EVENTS' },
  { id: 'modes', label: '5) MODI, RAENGE & WERKSTATT' },
  { id: 'multiplayer', label: '6) MULTIPLAYER & REPLAY-KINO' },
];

export function createFieldManualModal() {
  let modalEl = null;
  let open = false;
  let activeTab = 'quickstart';
  let searchQuery = '';
  let ctxRef = {};
  let initialized = false;

  function buildTabEntries(tabId) {
    if (tabId === 'quickstart') {
      return [
        { title: 'Ego-Steuerung', body: 'WASD bewegen, Maus zielen/schießen, R nachladen, 1–3 Waffen/Slots, 4 Granate, E Pedestal-Interaktion (2.0s).' },
        { title: 'Possession & Uplink', body: 'F oder 1–6 startet Possession-Uplink (1.5s, 2.5s unter Feuer). LEERTASTE springt per Alarm-Uplink zum bedrängten Bot.' },
        { title: 'TAB-Taktik-Visier & Befehle', body: 'TAB öffnet das Taktik-Visier (Maus frei, Minimap-Skizzen RMB 6s, Go-Codes, Cargo-Drohne, Ceasefire). Q/X/H/J/G für Direktbefehle.' },
        { title: 'Hilfe & Diagnose', body: 'V öffnet Quick-Chat (12 Nachrichten). F1 zeigt den Live-Spickzettel. Shift+F1 öffnet diesen Codex. F3 Stats-Console, F2 DevMode.' },
      ];
    }
    if (tabId === 'units') {
      return CHASSIS_IDS.map((id) => {
        const u = CHASSIS_STATS[id];
        const wNames = (u.defaultWeapons ?? []).map((w) => WEAPONS_REGISTRY[w]?.name ?? w).join(', ');
        return {
          title: `${u.name ?? id} [${id.toUpperCase()}]`,
          body: `HP: ${u.hp} | Speed: ${u.speed} | Kosten: ${u.baseCost} | Waffen: ${wNames}. ${u.shortDesc ?? ''}`,
          tip: u.proTip ?? '',
        };
      });
    }
    if (tabId === 'chips') {
      const chipEntries = CHIP_IDS.map((id) => {
        const ch = CHIP_CATALOG[id];
        return {
          title: `${ch.id} (${ch.category}) — ${ch.points} Pkt`,
          body: ch.shortDesc ?? '',
          tip: ch.proTip ?? '',
        };
      });
      const ocEntries = Object.entries(OVERCLOCK_SYNERGIES.synergies ?? {}).map(([k, v]) => ({
        title: `OVERCLOCK: ${v.name ?? k}`,
        body: `Rolle: ${v.role ?? k} | Min-Chips: ${v.minChips ?? 2} | Bonus: ${v.bonus ?? v.bonusDesc ?? ''}`,
        tip: 'Aktiviert das goldene Overclock-Zahnrad im Chip-Stapel.',
      }));
      return [...ocEntries, ...chipEntries];
    }
    if (tabId === 'weather') {
      const wx = Object.entries(EXTREME_WEATHER_CONFIG).map(([k, v]) => ({
        title: `Wetter: ${k}`,
        body: `Sichtweite-Faktor: ${v.sightMultiplier ?? 1} | ${v.shortDesc ?? 'Beeinflusst Sensorik, Drift und Laser/Säure.'}`,
        tip: 'Mit Nachtsicht (NIGHT_OPTICS) oder Leuchtgranaten (FLARE_GRENADE) kontern.',
      }));
      const air = Object.keys(AIR_EVENTS_CONFIG).map((k) => ({
        title: `Luft-Event: ${k}`,
        body: 'Dynamisches Luft-Ereignis mit Vorwarn-Banner und Wind-Einfluss.',
      }));
      const gnd = Object.keys(GROUND_EVENTS_CONFIG).map((k) => ({
        title: `Boden-Event: ${k}`,
        body: 'Terrainschaden/Bresche (z.B. EARTHQUAKE öffnet Wände, SINKHOLE_MUD erzeugt Schlamm).',
      }));
      return [...wx, ...air, ...gnd];
    }
    if (tabId === 'modes') {
      const ranks = COMMANDER_RANKS_TABLE.map((r) => `${r.id}. ${r.name} (${r.xpRequired} XP)`).join(' · ');
      return [
        { title: 'Spielmodi', body: 'Solo-Run (Standard/Groß), Squad vs Squad, MASSEN-WARFARE (50v50), Einsatz-Missionen (Solo/2P-Koop), Endlose Belagerung, Liga, Trainings-Generator & Kampagnen.' },
        { title: 'Kommandanten-Ränge (10)', body: ranks },
        { title: 'Werkstatt & Schwarzmarkt', body: 'Roster bis 25 Bots (versioniert v1.0+), Scrap-Shop, Black-Market-Prototypen (max 1/Bot), Cluster-Editor (4x4–12x12) & Schießstand (30x30).' },
        { title: 'Abschleppseil & Bergung', body: '3-Phasen-Wracks (COOK_OFF/BURNING/SUNK) können per Abschleppseil (TOW_CABLE) oder Bulldozer geborgen bzw. geräumt werden. Tunnel-Sapper (MOLE_SAPPER) mit 4 seismischen Kontern stoppen.' },
      ];
    }
    return [
      { title: 'Online-Lobby & WEGO', body: 'Host erzeugt 6-stelligen Raum-Code. Formate: 1v1, 2v1, 2v2, 2v2v2 + 2 Spectator-Slots. WebRTC DataChannel Sync + WEGO-Planungsphase.' },
      { title: 'Film-Replay-Player (.replay.json)', body: '0.25s Keyframe-Ringpuffer (letzte 10 Gefechte), 0.25x–4x Speed, 4 Highlight-Pin-Farben, Röntgen-Inspektor im Pause-Modus.' },
      { title: 'COOP_REPLAY_REVIEW', body: 'Synchronisierte Team-Nachbesprechung (<50 Bytes Sync) mit gemeinsamem 3D-Laserpointer (REPLAY_LASER_PING).' },
    ];
  }

  function renderContent() {
    if (!modalEl) return;
    const tabsEl = modalEl.querySelector('#tw-codex-tabs');
    const bodyEl = modalEl.querySelector('#tw-codex-body');
    if (tabsEl) {
      tabsEl.innerHTML = CODEX_TABS.map(
        (t) => `<button type="button" class="tw-tab-btn${t.id === activeTab ? ' is-active' : ''}" data-codex-tab="${t.id}">${t.label}</button>`,
      ).join('');
    }
    if (!bodyEl) return;
    const q = searchQuery.trim().toLowerCase();
    const entries = q
      ? CODEX_TABS.flatMap((t) => buildTabEntries(t.id).map((e) => ({ ...e, tabLabel: t.label })))
        .filter((e) => `${e.title} ${e.body} ${e.tip ?? ''}`.toLowerCase().includes(q))
      : buildTabEntries(activeTab);

    if (entries.length === 0) {
      bodyEl.innerHTML = `<div class="tw-card">Keine Treffer für "${searchQuery}".</div>`;
      return;
    }
    bodyEl.innerHTML = entries.slice(0, 60).map((e) => `
      <div class="tw-card">
        <div class="tw-card-title">${e.title} ${e.tabLabel ? `<span class="tw-badge">${e.tabLabel}</span>` : ''}</div>
        <div class="tw-card-desc">${e.body}</div>
        ${e.tip ? `<div style="color:var(--mark);font-size:10px;">PRO-TIPP: ${e.tip}</div>` : ''}
      </div>
    `).join('');
  }

  function ensureModal() {
    if (typeof document === 'undefined' || modalEl) return modalEl;
    modalEl = document.createElement('div');
    modalEl.id = 'tw-field-manual-modal';
    modalEl.className = 'tw-modal-backdrop';
    modalEl.hidden = true;
    modalEl.innerHTML = `
      <div class="tw-modal-box tw-panel" role="dialog" aria-label="Feldhandbuch Codex">
        <div class="tw-panel-header">
          <div class="tw-panel-title">FELDHANDBUCH / CODEX [Shift+F1]</div>
          <div style="display:flex;gap:8px;align-items:center;">
            <input class="tw-input" id="tw-codex-search" placeholder="Suche (z.B. Tunnel, Nacht, Scrap, Abschleppseil)..." style="width:280px;" />
            <button type="button" class="tw-btn" id="tw-codex-close">Schließen [ESC]</button>
          </div>
        </div>
        <div class="tw-tab-bar" id="tw-codex-tabs"></div>
        <div id="tw-codex-body" style="display:flex;flex-direction:column;gap:8px;max-height:60vh;overflow-y:auto;"></div>
      </div>
    `;
    document.body.appendChild(modalEl);

    modalEl.addEventListener('click', (e) => {
      if (e.target === modalEl || e.target.id === 'tw-codex-close') {
        closeModal();
        return;
      }
      const tabBtn = e.target.closest?.('[data-codex-tab]');
      if (tabBtn) {
        activeTab = tabBtn.getAttribute('data-codex-tab');
        ctxRef.audioEngine?.play?.('codex_page_flip');
        renderContent();
      }
    });

    modalEl.querySelector('#tw-codex-search')?.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      renderContent();
    });
    return modalEl;
  }

  function openModal(tab = activeTab) {
    activeTab = tab;
    ensureModal();
    ctxRef.audioEngine?.play?.('codex_page_flip');
    ctxRef.onPauseSolo?.(true);
    renderContent();
    if (modalEl) modalEl.hidden = false;
    open = true;
  }

  function closeModal() {
    if (modalEl) modalEl.hidden = true;
    open = false;
    ctxRef.onPauseSolo?.(false);
  }

  return {
    init(ctx = {}) {
      ctxRef = ctx;
      initialized = true;
    },
    open: openModal,
    close: closeModal,
    toggle(tab) {
      if (open) closeModal();
      else openModal(tab);
      return open;
    },
    isOpen: () => open,
    search(query) {
      searchQuery = String(query ?? '');
      renderContent();
      return searchQuery;
    },
    update() {},
    exportState() {
      return { initialized, open, activeTab, searchQuery };
    },
    importState(snapshot) {
      if (!snapshot || typeof snapshot !== 'object') return;
      if (snapshot.activeTab) activeTab = snapshot.activeTab;
      if (typeof snapshot.searchQuery === 'string') searchQuery = snapshot.searchQuery;
    },
    dispose() {
      closeModal();
      if (modalEl && modalEl.parentNode) modalEl.parentNode.removeChild(modalEl);
      modalEl = null;
      initialized = false;
    },
  };
}

export const fieldManualModal = createFieldManualModal();
export const init = (ctx) => fieldManualModal.init(ctx);
export const update = (dt, ctx) => fieldManualModal.update(dt, ctx);
export const exportState = () => fieldManualModal.exportState();
export const importState = (s) => fieldManualModal.importState(s);
export const dispose = () => fieldManualModal.dispose();
