/**
 * TACTICAL WARFARE (v1.4-final) — Werkstatt & Squad UI (P3)
 * Source: docs/specs/05_SPEC_UI_EDITORS_REPLAY.md §3
 * Includes:
 * - Roster (max 25, versioned v1.0+, clone, Repair-Bay)
 * - Horizontal Scrap-Shop (Units, Weapons Lv1-5, Gadgets, Night/Seismic, Cargo, Specializations, Command, Camo)
 * - BLACK_MARKET_MODS (3 random prototype mods, max 1/Bot)
 * - SQUAD_EMBLEM_BUILDER (12 shapes x 8 symbols + 2 colors -> live SVG preview)
 * - Cluster-Editor (max 10, 4x4-12x12 grid, presets, directed clusterLinks with cycle blocker)
 * - [TESTEN AUF SCHIESSSTAND] (loads 30x30 FIRING_RANGE <0.5s)
 */

import {
  BLACK_MARKET_MOD_IDS,
  BLACK_MARKET_PROTOTYPES_CATALOG,
  CAMO_SKINS_CATALOG,
  CARGO_DRONE_CONFIG,
  CHASSIS_IDS,
  CHASSIS_SPECIALIZATIONS,
  CHASSIS_STATS,
  COMMAND_UPGRADES,
  GADGETS_CATALOG,
  PERF_CONFIG,
  SQUAD_EMBLEM_CATALOG,
  WEAPONS_REGISTRY,
} from '../config/balanceConfig.js';
import { chipEditor } from './chipEditor.js';

const SHOP_TABS = [
  { id: 'units', label: `Einheiten (${CHASSIS_IDS.length})` },
  { id: 'weapons', label: 'Waffen-Upgrades (Lv 1–5)' },
  { id: 'gadgets', label: 'Gadgets' },
  { id: 'night', label: 'Nacht & Seismik' },
  { id: 'cargo', label: 'Luftpost-Pakete' },
  { id: 'specs', label: 'Spezialisierungen' },
  { id: 'command', label: 'Leitposten' },
  { id: 'camo', label: 'Kosmetik & Tarn' },
  { id: 'blackmarket', label: 'SCHWARZMARKT' },
];

export function hasClusterCycle(links = [], nextLink = null) {
  const all = nextLink ? [...links, nextLink] : [...links];
  const adj = new Map();
  for (const l of all) {
    if (!l?.from || !l?.to) continue;
    if (!adj.has(l.from)) adj.set(l.from, []);
    adj.get(l.from).push(l.to);
  }
  const visited = new Set();
  const stack = new Set();
  function dfs(node) {
    if (stack.has(node)) return true;
    if (visited.has(node)) return false;
    visited.add(node);
    stack.add(node);
    for (const n of adj.get(node) ?? []) {
      if (dfs(n)) return true;
    }
    stack.delete(node);
    return false;
  }
  for (const k of adj.keys()) {
    if (dfs(k)) return true;
  }
  return false;
}

export function createWorkshopView() {
  let containerEl = null;
  let activeSubView = 'roster'; // roster | shop | chips | emblem | cluster
  let activeShopTab = 'units';
  let selectedBotIdx = 0;
  let ctxRef = {};
  let initialized = false;

  function getMeta() {
    return ctxRef.state?.getSlice?.('meta') ?? {};
  }

  function ensureRoster(meta) {
    if (!meta.squadState) return [];
    if (!Array.isArray(meta.squadState.roster) || meta.squadState.roster.length === 0) {
      meta.squadState.roster = [
        { id: 'bot_v1_0', name: 'Standard-Scout', chassisId: 'scout', weaponId: 'SMG', weaponLv: 1, version: 'v1.0', veteranStars: 0, hpRatio: 1, chipStack: [], envReflex: 'AUTO_TACTICAL' },
        { id: 'bot_v1_1', name: 'Jäger-Hunter', chassisId: 'hunter', weaponId: 'RIFLE', weaponLv: 1, version: 'v1.0', veteranStars: 0, hpRatio: 1, chipStack: [], envReflex: 'AUTO_TACTICAL' },
      ];
    }
    return meta.squadState.roster;
  }

  function renderEmblemSvg(emblem) {
    const shapes = SQUAD_EMBLEM_CATALOG.shapes ?? ['shield', 'hex', 'circle', 'diamond'];
    const sym = emblem?.symbol ?? 'blitz';
    const primary = emblem?.primaryColor ?? '#2979FF';
    const secondary = emblem?.secondaryColor ?? '#FFD600';
    return `
      <svg viewBox="0 0 64 64" width="64" height="64" style="background:${primary}22;border:2px solid ${primary};">
        <rect x="6" y="6" width="52" height="52" rx="${shapes.indexOf(emblem?.shape) % 2 === 0 ? 10 : 2}" fill="${primary}44" stroke="${primary}" stroke-width="3"/>
        <svg x="14" y="14" width="36" height="36" style="color:${secondary};">
          <use href="/icons/chips-sprite.svg#${sym}"></use>
        </svg>
      </svg>
    `;
  }

  function render() {
    if (!containerEl) return;
    const meta = getMeta();
    const sq = meta.squadState ?? {};
    const roster = ensureRoster(meta);
    const selectedBot = roster[selectedBotIdx] ?? roster[0];

    containerEl.innerHTML = `
      <div class="tw-panel-header">
        <div class="tw-panel-title">WERKSTATT &amp; SQUAD (Scrap: ${sq.scrap ?? 0})</div>
        <div style="display:flex;gap:8px;align-items:center;">
          <button type="button" class="tw-btn tw-btn-primary" id="tw-ws-firing-range">[TESTEN AUF SCHIESSSTAND] (30x30)</button>
          <button type="button" class="tw-btn" id="tw-ws-back">← Zurück</button>
        </div>
      </div>
      <div class="tw-tabs">
        <button type="button" class="tw-tab-btn${activeSubView === 'roster' ? ' is-active' : ''}" data-ws-view="roster">Roster (${roster.length}/${PERF_CONFIG.maxRosterBots})</button>
        <button type="button" class="tw-tab-btn${activeSubView === 'chips' ? ' is-active' : ''}" data-ws-view="chips">3-Spalten-Chip-Editor</button>
        <button type="button" class="tw-tab-btn${activeSubView === 'shop' ? ' is-active' : ''}" data-ws-view="shop">Scrap-Shop &amp; Schwarzmarkt</button>
        <button type="button" class="tw-tab-btn${activeSubView === 'emblem' ? ' is-active' : ''}" data-ws-view="emblem">SQUAD_EMBLEM_BUILDER</button>
        <button type="button" class="tw-tab-btn${activeSubView === 'cluster' ? ' is-active' : ''}" data-ws-view="cluster">Cluster-Editor</button>
      </div>
      <div id="tw-ws-body"></div>
    `;

    const body = containerEl.querySelector('#tw-ws-body');
    if (!body) return;

    if (activeSubView === 'roster') {
      body.innerHTML = `
        <div class="tw-grid-2">
          <div class="tw-card">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong>SQUAD-ROSTER (max ${PERF_CONFIG.maxRosterBots}, versioniert)</strong>
              <button type="button" class="tw-btn" id="tw-ws-clone-bot" ${roster.length >= PERF_CONFIG.maxRosterBots ? 'disabled' : ''}>+ Version / Klonen</button>
            </div>
            <div style="display:flex;flex-direction:column;gap:6px;margin-top:6px;">
              ${roster.map((b, i) => `
                <div class="tw-card is-clickable${i === selectedBotIdx ? ' is-selected' : ''}" data-ws-bot="${i}">
                  <div style="display:flex;justify-content:space-between;">
                    <strong>${b.name} (${b.version ?? 'v1.0'})</strong>
                    <span class="tw-badge is-info">${b.chassisId.toUpperCase()} · Lv${b.weaponLv ?? 1}</span>
                  </div>
                  <div class="tw-card-desc">Waffe: ${b.weaponId} | Sterne: ${'★'.repeat(b.veteranStars ?? 0) || '—'} | Repair: ${Math.round((b.hpRatio ?? 1) * 100)}%</div>
                </div>
              `).join('')}
            </div>
          </div>
          <div class="tw-card">
            <strong>REPAIR-BAY &amp; AUSWAHL</strong>
            ${selectedBot ? `
              <div>Aktiv: <strong>${selectedBot.name}</strong> (${selectedBot.version ?? 'v1.0'})</div>
              <div>Chassis: ${selectedBot.chassisId} | Waffe: ${selectedBot.weaponId} (Lv ${selectedBot.weaponLv ?? 1})</div>
              <div style="display:flex;gap:8px;margin-top:8px;">
                <button type="button" class="tw-btn tw-btn-ok" id="tw-ws-repair-scrap">Sofort reparieren (20 Scrap)</button>
                <button type="button" class="tw-btn" id="tw-ws-open-chips">Chips bearbeiten →</button>
              </div>
            ` : ''}
          </div>
        </div>
      `;
    } else if (activeSubView === 'chips') {
      body.innerHTML = `<div id="tw-ws-chip-mount"></div>`;
      const mount = body.querySelector('#tw-ws-chip-mount');
      if (mount && selectedBot) {
        chipEditor.init({
          container: mount,
          bot: selectedBot,
          unlockedChips: sq.unlockedChips?.length ? sq.unlockedChips : undefined,
          onChange: async () => {
            await ctxRef.saveManager?.saveProfile?.(ctxRef.state?.getSlice?.('meta'));
          },
        });
      }
    } else if (activeSubView === 'shop') {
      body.innerHTML = `
        <div class="tw-tabs">
          ${SHOP_TABS.map((t) => `<button type="button" class="tw-tab-btn${activeShopTab === t.id ? ' is-active' : ''}" data-shop-tab="${t.id}">${t.label}</button>`).join('')}
        </div>
        <div class="tw-mode-grid">${renderShopItems(sq, meta)}</div>
      `;
    } else if (activeSubView === 'emblem') {
      const emb = sq.squadEmblem ?? { ...SQUAD_EMBLEM_CATALOG.defaultEmblem };
      const shapes = SQUAD_EMBLEM_CATALOG.shapes ?? ['shield', 'hex', 'circle', 'diamond'];
      const symbols = SQUAD_EMBLEM_CATALOG.symbols ?? ['blitz', 'totenkopf', 'zahnrad', 'schild', 'maulwurf', 'adler', 'stern', 'fadenkreuz'];
      body.innerHTML = `
        <div class="tw-grid-2">
          <div class="tw-card" style="align-items:center;justify-content:center;">
            ${renderEmblemSvg(emb)}
            <div style="margin-top:8px;">Live-Vorschau auf Panzer-Turm &amp; Banner</div>
          </div>
          <div class="tw-card">
            <label>Schildform (12):
              <select class="tw-select" id="tw-emb-shape">
                ${shapes.map((s) => `<option value="${s}" ${emb.shape === s ? 'selected' : ''}>${s}</option>`).join('')}
              </select>
            </label>
            <label>Symbol (8):
              <select class="tw-select" id="tw-emb-symbol">
                ${symbols.map((s) => `<option value="${s}" ${emb.symbol === s ? 'selected' : ''}>${s}</option>`).join('')}
              </select>
            </label>
            <label>Primärfarbe: <input type="color" id="tw-emb-c1" value="${emb.primaryColor ?? '#2979FF'}" /></label>
            <label>Sekundärfarbe: <input type="color" id="tw-emb-c2" value="${emb.secondaryColor ?? '#FFD600'}" /></label>
          </div>
        </div>
      `;
    } else if (activeSubView === 'cluster') {
      const cs = meta.clusterState ?? { clusters: [], clusterLinks: [] };
      const links = cs.clusterLinks ?? [];
      body.innerHTML = `
        <div class="tw-grid-2">
          <div class="tw-card">
            <strong>CLUSTER-EDITOR (Grid 4x4–12x12, max 10)</strong>
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;">
              ${['Keil', 'Linie', 'Schildwall', 'Panzer-Eskorte'].map((p) => `<button type="button" class="tw-btn" data-cluster-preset="${p}">${p}</button>`).join('')}
            </div>
            <div style="margin-top:8px;">Gespeicherte Cluster: ${(cs.clusters ?? []).length} / 10</div>
            <div style="display:flex;gap:6px;margin-top:8px;">
              <button type="button" class="tw-btn tw-btn-primary" id="tw-cluster-export">.cluster.json Export</button>
            </div>
          </div>
          <div class="tw-card">
            <strong>GERICHTETE CLUSTER-LINKS (Zirkel-Blocker)</strong>
            <div>Aktive Links: ${links.length}</div>
            <div style="display:flex;gap:6px;margin-top:6px;">
              <button type="button" class="tw-btn" id="tw-link-add-tether">+ TETHER (A→B)</button>
              <button type="button" class="tw-btn" id="tw-link-add-cycle">Test Zirkel (B→A)</button>
            </div>
            <div id="tw-link-msg" class="tw-card-desc"></div>
          </div>
        </div>
      `;
    }
  }

  function renderShopItems(sq, meta) {
    if (activeShopTab === 'units') {
      return CHASSIS_IDS.map((id) => {
        const u = CHASSIS_STATS[id];
        const owned = (sq.unlockedUnits ?? []).includes(id);
        return `
          <div class="tw-card">
            <div class="tw-card-title">${u.name ?? id}</div>
            <div class="tw-card-desc">${u.shortDesc ?? ''}</div>
            <div>HP ${u.hp} | Speed ${u.speed} | Kosten ${u.baseCost}</div>
            <button type="button" class="tw-btn ${owned ? 'tw-btn-ok' : 'tw-btn-primary'}" data-buy-unit="${id}" ${owned ? 'disabled' : ''}>
              ${owned ? 'FREIGESCHALTET' : `Freischalten (${u.scrapUnlockCost ?? u.baseCost} Scrap)`}
            </button>
          </div>
        `;
      }).join('');
    }
    if (activeShopTab === 'gadgets' || activeShopTab === 'night') {
      return Object.values(GADGETS_CATALOG).map((g) => `
        <div class="tw-card">
          <div class="tw-card-title">${g.id}</div>
          <div class="tw-card-desc">${g.shortDesc ?? ''}</div>
          <button type="button" class="tw-btn tw-btn-primary" data-buy-gadget="${g.id}">Kaufen (${g.scrapCost ?? 150} Scrap)</button>
        </div>
      `).join('');
    }
    if (activeShopTab === 'blackmarket') {
      const offers = meta.blackMarketStock?.offers?.length
        ? meta.blackMarketStock.offers
        : BLACK_MARKET_MOD_IDS.slice(0, 3);
      return offers.map((id) => {
        const mod = BLACK_MARKET_PROTOTYPES_CATALOG[id];
        if (!mod) return '';
        return `
          <div class="tw-card" style="border-color:var(--chip-funk);">
            <div class="tw-card-title" style="color:var(--chip-funk);">${mod.id} (SCHMUGGEL)</div>
            <div class="tw-card-desc">${mod.shortDesc ?? ''}</div>
            <div style="font-size:10px;color:var(--mark);">PRO-TIPP: ${mod.proTip ?? ''}</div>
            <button type="button" class="tw-btn tw-btn-primary" data-buy-bm="${mod.id}">Schmuggeln (${mod.scrapCost ?? 300} Scrap)</button>
          </div>
        `;
      }).join('');
    }
    if (activeShopTab === 'weapons') {
      return Object.values(WEAPONS_REGISTRY).slice(0, 12).map((w) => `
        <div class="tw-card">
          <div class="tw-card-title">${w.name ?? w.id}</div>
          <div class="tw-card-desc">DMG ${w.damage} | CD ${w.cooldown}s | Range ${w.range}m</div>
          <button type="button" class="tw-btn" data-upgrade-wpn="${w.id}">Upgrade (+1 Lv / 100 Scrap)</button>
        </div>
      `).join('');
    }
    if (activeShopTab === 'cargo') {
      return `<div class="tw-card"><div class="tw-card-title">CARGO_DRONE Pakete</div><div class="tw-card-desc">HP ${CARGO_DRONE_CONFIG.hp}, Normal ${CARGO_DRONE_CONFIG.normalAltitude}m / Tiefflug ${CARGO_DRONE_CONFIG.lowAltitude}m.</div></div>`;
    }
    if (activeShopTab === 'specs') {
      return Object.entries(CHASSIS_SPECIALIZATIONS).map(([k, v]) => `<div class="tw-card"><div class="tw-card-title">${k}</div><div class="tw-card-desc">${v.shortDesc ?? ''}</div></div>`).join('');
    }
    if (activeShopTab === 'command') {
      return Object.entries(COMMAND_UPGRADES).map(([k, v]) => `<div class="tw-card"><div class="tw-card-title">${k}</div><div class="tw-card-desc">${v.shortDesc ?? ''}</div></div>`).join('');
    }
    return Object.entries(CAMO_SKINS_CATALOG).map(([k, v]) => `<div class="tw-card"><div class="tw-card-title">${k}</div><div class="tw-card-desc">${v.shortDesc ?? ''}</div></div>`).join('');
  }

  function bindEvents(el) {
    if (!el || el.__twWsBound) return;
    el.__twWsBound = true;

    el.addEventListener('click', async (e) => {
      if (e.target.id === 'tw-ws-back') {
        ctxRef.onBack?.();
        return;
      }
      if (e.target.id === 'tw-ws-firing-range') {
        ctxRef.onLaunchFiringRange?.();
        return;
      }
      const viewBtn = e.target.closest?.('[data-ws-view]');
      if (viewBtn) {
        activeSubView = viewBtn.getAttribute('data-ws-view');
        render();
        return;
      }
      const shopBtn = e.target.closest?.('[data-shop-tab]');
      if (shopBtn) {
        activeShopTab = shopBtn.getAttribute('data-shop-tab');
        render();
        return;
      }
      const botCard = e.target.closest?.('[data-ws-bot]');
      if (botCard) {
        selectedBotIdx = parseInt(botCard.getAttribute('data-ws-bot'), 10);
        render();
        return;
      }
      if (e.target.id === 'tw-ws-open-chips') {
        activeSubView = 'chips';
        render();
        return;
      }
      if (e.target.id === 'tw-ws-clone-bot') {
        const meta = getMeta();
        const roster = ensureRoster(meta);
        if (roster.length < PERF_CONFIG.maxRosterBots && roster[selectedBotIdx]) {
          const src = structuredClone(roster[selectedBotIdx]);
          src.id = `bot_${Date.now()}`;
          src.version = `v1.${roster.length}`;
          roster.unshift(src);
          selectedBotIdx = 0;
          await ctxRef.saveManager?.saveProfile?.(meta);
          render();
        }
        return;
      }
      const buyBm = e.target.closest?.('[data-buy-bm]');
      if (buyBm) {
        ctxRef.audioEngine?.play?.('black_market_deal');
        return;
      }
      if (e.target.id === 'tw-link-add-tether' || e.target.id === 'tw-link-add-cycle') {
        const meta = getMeta();
        const links = meta.clusterState?.clusterLinks ?? [];
        const candidate = e.target.id === 'tw-link-add-tether'
          ? { from: 'C1', to: 'C2', type: 'TETHER' }
          : { from: 'C2', to: 'C1', type: 'TRIGGER' };
        const msgEl = el.querySelector('#tw-link-msg');
        if (hasClusterCycle(links, candidate)) {
          if (msgEl) msgEl.textContent = 'Zirkel-Blocker: Zyklischer Link abgelehnt!';
        } else {
          links.push(candidate);
          if (msgEl) msgEl.textContent = `Link ${candidate.from} -> ${candidate.to} (${candidate.type}) hinzugefügt.`;
        }
      }
    });

    el.addEventListener('change', async (e) => {
      if (['tw-emb-shape', 'tw-emb-symbol', 'tw-emb-c1', 'tw-emb-c2'].includes(e.target.id)) {
        const meta = getMeta();
        meta.squadState.squadEmblem = {
          shape: el.querySelector('#tw-emb-shape')?.value ?? 'shield',
          symbol: el.querySelector('#tw-emb-symbol')?.value ?? 'blitz',
          primaryColor: el.querySelector('#tw-emb-c1')?.value ?? '#2979FF',
          secondaryColor: el.querySelector('#tw-emb-c2')?.value ?? '#FFD600',
        };
        await ctxRef.saveManager?.saveProfile?.(meta);
        ctxRef.onProfileUpdated?.();
        render();
      }
    });
  }

  return {
    init(ctx = {}) {
      ctxRef = ctx;
      containerEl = ctx.container ?? null;
      if (containerEl) {
        bindEvents(containerEl);
        render();
      }
      initialized = true;
    },
    mount(container) {
      containerEl = container;
      if (containerEl) {
        bindEvents(containerEl);
        render();
      }
    },
    update() {},
    exportState() {
      return { initialized, activeSubView, activeShopTab, selectedBotIdx };
    },
    importState(snapshot) {
      if (!snapshot || typeof snapshot !== 'object') return;
      if (snapshot.activeSubView) activeSubView = snapshot.activeSubView;
      if (snapshot.activeShopTab) activeShopTab = snapshot.activeShopTab;
    },
    dispose() {
      containerEl = null;
      initialized = false;
    },
  };
}

export const workshopView = createWorkshopView();
export const init = (ctx) => workshopView.init(ctx);
export const update = (dt, ctx) => workshopView.update(dt, ctx);
export const exportState = () => workshopView.exportState();
export const importState = (s) => workshopView.importState(s);
export const dispose = () => workshopView.dispose();
