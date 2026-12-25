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
  STARTER_BOTS,
  WEAPONS_REGISTRY,
  getDefaultChipStack,
} from '../config/balanceConfig.js';
import {
  battleplanChoreographer,
  chipEditor,
  hasClusterCycle as checkClusterCycle,
} from './chipEditor.js';

export const WORKSHOP_BOOTCAMP_REQUIREMENTS = Object.freeze({
  unitTiers: Object.freeze({
    Start: 0,
    T1: 1,
    T2: 3,
    'T2+': 5,
    T3: 6,
    'T3+': 8,
  }),
  gadget: 3,
  weaponUpgrade: 3,
});

export function isTesterModeEnabled(meta) {
  return Boolean(meta?.userSettings?.gameplay?.testerMode || meta?.userSettings?.gameplay?.testerUnlockAll);
}

export function getWorkshopPurchaseGate(meta, { kind = 'unit', itemId = '' } = {}) {
  const completedStages = Array.isArray(meta?.onboardingState?.bootcampCompleted)
    ? meta.onboardingState.bootcampCompleted.filter(Boolean).length
    : 0;

  if (isTesterModeEnabled(meta)) {
    return { allowed: true, reason: 'tester_mode', requiredStages: 0, completedStages };
  }
  if (Boolean(meta?.onboardingState?.bootcampSkipped)) {
    return { allowed: true, reason: 'bootcamp_skipped', requiredStages: 0, completedStages };
  }

  let requiredStages = 0;
  if (kind === 'unit') {
    const tier = CHASSIS_STATS[itemId]?.unlockTier ?? 'Start';
    requiredStages = WORKSHOP_BOOTCAMP_REQUIREMENTS.unitTiers[tier] ?? 0;
  } else if (kind === 'gadget') {
    requiredStages = WORKSHOP_BOOTCAMP_REQUIREMENTS.gadget;
  } else if (kind === 'weaponUpgrade') {
    requiredStages = WORKSHOP_BOOTCAMP_REQUIREMENTS.weaponUpgrade;
  }

  const allowed = completedStages >= requiredStages;
  return {
    allowed,
    reason: allowed ? 'unlocked' : 'bootcamp_locked',
    requiredStages,
    completedStages,
  };
}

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
  return checkClusterCycle(links, nextLink);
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

  function normalizeWeaponId(wId) {
    return wId === 'RIFLE' ? 'BURST_RIFLE' : wId;
  }

  function ensureRoster(meta) {
    if (!meta.squadState) return [];
    if (!Array.isArray(meta.squadState.roster) || meta.squadState.roster.length === 0) {
      meta.squadState.roster = STARTER_BOTS.map((tpl, idx) => ({
        id: `bot_v1_${idx}`,
        name: tpl.name,
        chassisId: tpl.chassisId,
        weaponId: normalizeWeaponId(tpl.weaponId),
        weaponLv: 1,
        version: 'v1.0',
        veteranStars: 0,
        hpRatio: 1,
        chipStack: getDefaultChipStack(tpl.chassisId),
        envReflex: 'AUTO_TACTICAL',
      }));
    } else {
      for (const b of meta.squadState.roster) {
        if (b && b.weaponId === 'RIFLE') b.weaponId = 'BURST_RIFLE';
        if (b && (!Array.isArray(b.chipStack) || b.chipStack.length === 0)) {
          b.chipStack = getDefaultChipStack(b.chassisId);
        }
      }
    }
    return meta.squadState.roster;
  }

  function renderEmblemSvg(emblem) {
    const shapeId = Number.isFinite(emblem?.shapeId) ? emblem.shapeId : 0;
    const iconId = emblem?.iconId ?? emblem?.symbol ?? SQUAD_EMBLEM_CATALOG.icons?.[0] ?? 'blitz';
    const primary = emblem?.primaryColor ?? '#2979FF';
    const accent = emblem?.accentColor ?? emblem?.secondaryColor ?? '#FFD600';
    const rx = [4, 14, 28, 2, 10, 20, 6, 16, 30, 0, 12, 24][shapeId % 12];
    const polygon = shapeId % 3 === 1
      ? `<polygon points="32,4 58,18 52,50 32,60 12,50 6,18" fill="${primary}44" stroke="${primary}" stroke-width="3"/>`
      : shapeId % 3 === 2
        ? `<polygon points="32,4 60,32 32,60 4,32" fill="${primary}44" stroke="${primary}" stroke-width="3"/>`
        : `<rect x="6" y="6" width="52" height="52" rx="${rx}" fill="${primary}44" stroke="${primary}" stroke-width="3"/>`;
    return `
      <svg viewBox="0 0 64 64" width="76" height="76" class="tw-emblem-preview">
        ${polygon}
        <svg x="14" y="14" width="36" height="36" style="color:${accent};">
          <use href="/icons/chips-sprite.svg#${iconId}"></use>
        </svg>
      </svg>
    `;
  }

  let blackMarketModalEl = null;

  function closeBlackMarketPopup() {
    if (blackMarketModalEl) blackMarketModalEl.hidden = true;
  }

  function openBlackMarketPopup(offerIds = BLACK_MARKET_MOD_IDS.slice(0, 3)) {
    if (typeof document === 'undefined') return null;
    if (!blackMarketModalEl) {
      blackMarketModalEl = document.createElement('div');
      blackMarketModalEl.id = 'tw-blackmarket-popup';
      blackMarketModalEl.className = 'tw-modal-backdrop';
      blackMarketModalEl.hidden = true;
      blackMarketModalEl.addEventListener('click', async (e) => {
        if (e.target === blackMarketModalEl || e.target.id === 'tw-bm-close') {
          closeBlackMarketPopup();
          return;
        }
        const acceptBtn = e.target.closest?.('[data-bm-accept]');
        if (acceptBtn) {
          const modId = acceptBtn.getAttribute('data-bm-accept');
          const meta = getMeta();
          const mod = BLACK_MARKET_PROTOTYPES_CATALOG[modId];
          if (meta?.squadState && mod) {
            const cost = mod.scrapCost ?? 300;
            if ((meta.squadState.scrap ?? 0) >= cost) {
              meta.squadState.scrap -= cost;
              meta.squadState.blackMarketInventory = [...(meta.squadState.blackMarketInventory ?? []), modId];
              await ctxRef.saveManager?.saveProfile?.(meta);
              ctxRef.onProfileUpdated?.();
            }
          }
          ctxRef.audioEngine?.play?.('black_market_deal');
          closeBlackMarketPopup();
          render();
        }
      });
      document.body.appendChild(blackMarketModalEl);
    }

    const cards = offerIds.slice(0, 3).map((id) => {
      const mod = BLACK_MARKET_PROTOTYPES_CATALOG[id];
      if (!mod) return '';
      return `
        <div class="tw-card tw-bm-card">
          <div class="tw-card-title" style="color:#ffd600;">${mod.label ?? mod.id}</div>
          <div class="tw-card-desc">${mod.shortDesc ?? ''}</div>
          <div class="tw-badge is-ok">+ PRO: ${mod.bonus ?? '+25% Effizienz'}</div>
          <div class="tw-badge is-danger">- CON: ${mod.drawback ?? '+12% Überhitzung'}</div>
          <button type="button" class="tw-btn tw-btn-primary" data-bm-accept="${mod.id}">Schmuggeln (${mod.scrapCost ?? 300} Scrap)</button>
        </div>
      `;
    }).join('');

    blackMarketModalEl.innerHTML = `
      <div class="tw-modal-box tw-panel tw-bm-modal" role="dialog" aria-label="Schwarzmarkt Angebot">
        <div class="tw-panel-header">
          <div class="tw-panel-title" style="color:#ffd600;">SCHWARZMARKT-KONVOI // BLACK_MARKET_MODS</div>
          <button type="button" class="tw-btn" id="tw-bm-close">Ablehnen</button>
        </div>
        <div class="tw-bm-grid">${cards}</div>
      </div>
    `;
    blackMarketModalEl.hidden = false;
    return offerIds;
  }

  function render() {
    if (!containerEl) return;
    const meta = getMeta();
    const sq = meta.squadState ?? {};
    const roster = ensureRoster(meta);
    const selectedBot = roster[selectedBotIdx] ?? roster[0];

    containerEl.innerHTML = `
      <div class="tw-panel">
        <div class="tw-panel-header">
          <div class="tw-panel-title">WERKSTATT &amp; SQUAD (Scrap: ${sq.scrap ?? 0})</div>
          <div style="display:flex;gap:8px;align-items:center;">
            <button type="button" class="tw-btn tw-btn-primary" id="tw-ws-firing-range">[TESTEN AUF SCHIESSSTAND] (30x30)</button>
            <button type="button" class="tw-btn" id="tw-ws-back">← Zurück</button>
          </div>
        </div>
        <div class="tw-tab-bar">
          <button type="button" class="tw-tab-btn${activeSubView === 'roster' ? ' is-active' : ''}" data-ws-view="roster">Roster (${roster.length}/${PERF_CONFIG.maxRosterBots})</button>
          <button type="button" class="tw-tab-btn${activeSubView === 'chips' ? ' is-active' : ''}" data-ws-view="chips">3-Spalten-Chip-Editor</button>
          <button type="button" class="tw-tab-btn${activeSubView === 'shop' ? ' is-active' : ''}" data-ws-view="shop">Scrap-Shop &amp; Schwarzmarkt</button>
          <button type="button" class="tw-tab-btn${activeSubView === 'emblem' ? ' is-active' : ''}" data-ws-view="emblem">SQUAD_EMBLEM_BUILDER</button>
          <button type="button" class="tw-tab-btn${activeSubView === 'cluster' ? ' is-active' : ''}" data-ws-view="cluster">Battleplan Choreographer</button>
        </div>
        <div id="tw-ws-body"></div>
      </div>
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
                  <div class="tw-card-desc">Waffe: ${b.weaponId} | Chips: ${(b.chipStack ?? []).length} | Sterne: ${'★'.repeat(b.veteranStars ?? 0) || '—'} | Repair: ${Math.round((b.hpRatio ?? 1) * 100)}%</div>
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
      battleplanChoreographer.dispose();
      body.innerHTML = `<div id="tw-ws-chip-mount"></div>`;
      const mount = body.querySelector('#tw-ws-chip-mount');
      if (mount && selectedBot) {
        chipEditor.init({
          container: mount,
          bot: selectedBot,
          bots: roster,
          scrap: sq.scrap ?? 0,
          unlockedChips: sq.unlockedChips?.length ? sq.unlockedChips : undefined,
          onBack: () => {
            chipEditor.dispose();
            activeSubView = 'roster';
            render();
          },
          onSave: async () => {
            await ctxRef.saveManager?.saveProfile?.(ctxRef.state?.getSlice?.('meta'));
            ctxRef.onProfileUpdated?.();
          },
          onChange: async () => {
            await ctxRef.saveManager?.saveProfile?.(ctxRef.state?.getSlice?.('meta'));
          },
        });
      }
    } else if (activeSubView === 'shop') {
      chipEditor.dispose();
      battleplanChoreographer.dispose();
      body.innerHTML = `
        <div class="tw-tab-bar">
          ${SHOP_TABS.map((t) => `<button type="button" class="tw-tab-btn${activeShopTab === t.id ? ' is-active' : ''}" data-shop-tab="${t.id}">${t.label}</button>`).join('')}
        </div>
        <div class="tw-mode-grid">${renderShopItems(sq, meta)}</div>
      `;
    } else if (activeSubView === 'emblem') {
      chipEditor.dispose();
      battleplanChoreographer.dispose();
      const emb = sq.squadEmblem ?? { ...SQUAD_EMBLEM_CATALOG.defaultEmblem };
      const shapeCount = SQUAD_EMBLEM_CATALOG.shieldShapeCount ?? 12;
      const icons = SQUAD_EMBLEM_CATALOG.icons ?? ['blitz', 'totenkopf', 'zahnrad', 'schild', 'maulwurf', 'adler', 'stern', 'fadenkreuz'];
      const curShapeId = Number.isFinite(emb.shapeId) ? emb.shapeId : 0;
      const curIconId = emb.iconId ?? emb.symbol ?? icons[0];
      body.innerHTML = `
        <div class="tw-grid-2">
          <div class="tw-card" style="align-items:center;justify-content:center;">
            ${renderEmblemSvg({ ...emb, shapeId: curShapeId, iconId: curIconId })}
            <div style="margin-top:8px;">Live-Vorschau auf Panzer-Turm &amp; Clan-Banner</div>
          </div>
          <div class="tw-card">
            <label>Schildform (${shapeCount}):
              <select class="tw-select" id="tw-emb-shape">
                ${Array.from({ length: shapeCount }, (_, idx) => `<option value="${idx}" ${curShapeId === idx ? 'selected' : ''}>Schildform #${idx + 1}</option>`).join('')}
              </select>
            </label>
            <label>Symbol (${icons.length}):
              <select class="tw-select" id="tw-emb-symbol">
                ${icons.map((s) => `<option value="${s}" ${curIconId === s ? 'selected' : ''}>${s}</option>`).join('')}
              </select>
            </label>
            <label>Primärfarbe: <input type="color" id="tw-emb-c1" value="${emb.primaryColor ?? '#2979FF'}" /></label>
            <label>Akzentfarbe: <input type="color" id="tw-emb-c2" value="${emb.accentColor ?? emb.secondaryColor ?? '#FFD600'}" /></label>
          </div>
        </div>
      `;
    } else if (activeSubView === 'cluster') {
      chipEditor.dispose();
      body.innerHTML = `<div id="tw-ws-bp-mount"></div>`;
      const mount = body.querySelector('#tw-ws-bp-mount');
      if (mount) {
        battleplanChoreographer.init({
          container: mount,
          meta,
          onSave: async () => {
            await ctxRef.saveManager?.saveProfile?.(ctxRef.state?.getSlice?.('meta'));
          },
          onTestRun: () => ctxRef.onLaunchFiringRange?.(),
          onExportJson: (name, json) => ctxRef.onDownloadText?.(name, json),
        });
      }
    }
  }

  function renderShopItems(sq, meta) {
    if (activeShopTab === 'units') {
      return CHASSIS_IDS.map((id) => {
        const u = CHASSIS_STATS[id];
        const owned = (sq.unlockedUnits ?? []).includes(id);
        const gate = owned ? { allowed: true } : getWorkshopPurchaseGate(meta, { kind: 'unit', itemId: id });
        const disabled = owned || !gate.allowed;
        const label = owned
          ? 'FREIGESCHALTET'
          : gate.allowed
            ? `Freischalten (${u.scrapCost ?? u.baseCost} Scrap)`
            : `Gesperrt (Bootcamp M${gate.requiredStages})`;
        return `
          <div class="tw-card">
            <div class="tw-card-title">${u.name ?? id}</div>
            <div class="tw-card-desc">${u.shortDesc ?? ''}</div>
            <div>HP ${u.hp} | Speed ${u.speed} | Kosten ${u.baseCost}</div>
            <button type="button" class="tw-btn ${owned ? 'tw-btn-ok' : 'tw-btn-primary'}" data-buy-unit="${id}" ${disabled ? 'disabled' : ''}>
              ${label}
            </button>
          </div>
        `;
      }).join('');
    }
    if (activeShopTab === 'gadgets' || activeShopTab === 'night') {
      return Object.values(GADGETS_CATALOG).map((g) => {
        const gate = getWorkshopPurchaseGate(meta, { kind: 'gadget', itemId: g.id });
        const label = gate.allowed
          ? `Kaufen (${g.scrapCost ?? 150} Scrap)`
          : `Gesperrt (Bootcamp M${gate.requiredStages})`;
        return `
        <div class="tw-card">
          <div class="tw-card-title">${g.id}</div>
          <div class="tw-card-desc">${g.shortDesc ?? ''}</div>
          <button type="button" class="tw-btn tw-btn-primary" data-buy-gadget="${g.id}" ${gate.allowed ? '' : 'disabled'}>${label}</button>
        </div>
      `;
      }).join('');
    }
    if (activeShopTab === 'blackmarket') {
      const offers = meta.blackMarketStock?.offers?.length
        ? meta.blackMarketStock.offers
        : BLACK_MARKET_MOD_IDS.slice(0, 3);
      return `
        <div class="tw-card" style="grid-column:1 / -1;border-color:#ffd600;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="color:#ffd600;">SCHWARZMARKT-KONVOI (Erscheint nach Sieg / alle 5 Survival-Wellen)</strong>
            <button type="button" class="tw-btn tw-btn-primary" id="tw-ws-open-bm-popup">Konvoi-Popup öffnen</button>
          </div>
        </div>
        ${offers.map((id) => {
          const mod = BLACK_MARKET_PROTOTYPES_CATALOG[id];
          if (!mod) return '';
          return `
            <div class="tw-card tw-bm-card">
              <div class="tw-card-title" style="color:#ffd600;">${mod.label ?? mod.id} (SCHMUGGEL)</div>
              <div class="tw-card-desc">${mod.shortDesc ?? ''}</div>
              <div class="tw-badge is-ok">+ PRO: ${mod.bonus ?? 'Prototyp-Boost'}</div>
              <div class="tw-badge is-danger">- CON: ${mod.drawback ?? 'Instabil'}</div>
              <button type="button" class="tw-btn tw-btn-primary" data-buy-bm="${mod.id}">Schmuggeln (${mod.scrapCost ?? 300} Scrap)</button>
            </div>
          `;
        }).join('')}
      `;
    }
    if (activeShopTab === 'weapons') {
      const upgrades = sq.weaponUpgrades ?? {};
      const gate = getWorkshopPurchaseGate(meta, { kind: 'weaponUpgrade' });
      return Object.values(WEAPONS_REGISTRY).slice(0, 12).map((w) => {
        const lv = Math.max(1, Math.min(5, upgrades[w.id] ?? 1));
        const segments = Array.from({ length: 5 }, (_, i) => `<i class="tw-upg-seg${i < lv ? ' is-filled' : ''}"></i>`).join('');
        const disabled = lv >= 5 || !gate.allowed;
        const label = lv >= 5
          ? 'MAX LEVEL'
          : gate.allowed
            ? `Upgrade auf Lv.${lv + 1} (100 Scrap)`
            : `Gesperrt (Bootcamp M${gate.requiredStages})`;
        return `
          <div class="tw-card">
            <div class="tw-card-title">${w.name ?? w.id} <span class="tw-badge is-info">Lv ${lv}/5</span></div>
            <div class="tw-card-desc">DMG ${w.damage} | CD ${w.cooldown}s | Range ${w.range}m</div>
            <div class="tw-upg-bar">${segments}</div>
            <button type="button" class="tw-btn" data-upgrade-wpn="${w.id}" ${disabled ? 'disabled' : ''}>
              ${label}
            </button>
          </div>
        `;
      }).join('');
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
    return Object.entries(CAMO_SKINS_CATALOG).map(([k, v]) => {
      const swatch = v.swatch ?? v.primaryColor ?? '#2f81f7';
      return `<div class="tw-card">
        <div style="display:flex;align-items:center;gap:8px;">
          <span class="tw-tile-swatch" style="background:${swatch};width:20px;height:20px;"></span>
          <div class="tw-card-title">${v.label ?? k}</div>
        </div>
        <div class="tw-card-desc">${v.shortDesc ?? ''}</div>
        <button type="button" class="tw-btn" data-equip-camo="${k}">Tarnung wählen</button>
      </div>`;
    }).join('');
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
      if (e.target.id === 'tw-ws-open-bm-popup') {
        openBlackMarketPopup();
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
      const buyUnitBtn = e.target.closest?.('[data-buy-unit]');
      if (buyUnitBtn) {
        const unitId = buyUnitBtn.getAttribute('data-buy-unit');
        const u = CHASSIS_STATS[unitId];
        const meta = getMeta();
        if (meta?.squadState && u && getWorkshopPurchaseGate(meta, { kind: 'unit', itemId: unitId }).allowed) {
          const unlocked = meta.squadState.unlockedUnits ?? (meta.squadState.unlockedUnits = []);
          const cost = u.scrapCost ?? u.baseCost ?? 0;
          if (!unlocked.includes(unitId) && (meta.squadState.scrap ?? 0) >= cost) {
            meta.squadState.scrap -= cost;
            unlocked.push(unitId);
            const roster = ensureRoster(meta);
            if (roster.length < PERF_CONFIG.maxRosterBots) {
              roster.push({
                id: `bot_${unitId}_${Date.now()}`,
                name: u.name ?? unitId,
                chassisId: unitId,
                weaponId: normalizeWeaponId(u.defaultWeapons?.[0] ?? 'SMG'),
                weaponLv: 1,
                version: 'v1.0',
                veteranStars: 0,
                hpRatio: 1,
                chipStack: getDefaultChipStack(unitId),
                envReflex: 'AUTO_TACTICAL',
              });
            }
            await ctxRef.saveManager?.saveProfile?.(meta);
            ctxRef.onProfileUpdated?.();
            render();
          }
        }
        return;
      }
      const buyGadgetBtn = e.target.closest?.('[data-buy-gadget]');
      if (buyGadgetBtn) {
        const gId = buyGadgetBtn.getAttribute('data-buy-gadget');
        const g = GADGETS_CATALOG[gId];
        const meta = getMeta();
        if (meta?.squadState && g && getWorkshopPurchaseGate(meta, { kind: 'gadget', itemId: gId }).allowed) {
          const cost = g.scrapCost ?? 150;
          if ((meta.squadState.scrap ?? 0) >= cost) {
            meta.squadState.scrap -= cost;
            const list = meta.squadState.unlockedGadgets ?? (meta.squadState.unlockedGadgets = []);
            if (!list.includes(gId)) list.push(gId);
            await ctxRef.saveManager?.saveProfile?.(meta);
            ctxRef.onProfileUpdated?.();
            render();
          }
        }
        return;
      }
      const camoBtn = e.target.closest?.('[data-equip-camo]');
      if (camoBtn) {
        const camoId = camoBtn.getAttribute('data-equip-camo');
        const meta = getMeta();
        if (meta?.squadState && camoId) {
          meta.squadState.activeCamo = camoId;
          await ctxRef.saveManager?.saveProfile?.(meta);
          ctxRef.onProfileUpdated?.();
          render();
        }
        return;
      }
      const upgBtn = e.target.closest?.('[data-upgrade-wpn]');
      if (upgBtn) {
        const wId = upgBtn.getAttribute('data-upgrade-wpn');
        const meta = getMeta();
        if (meta?.squadState && getWorkshopPurchaseGate(meta, { kind: 'weaponUpgrade', itemId: wId }).allowed) {
          meta.squadState.weaponUpgrades = meta.squadState.weaponUpgrades ?? {};
          const cur = meta.squadState.weaponUpgrades[wId] ?? 1;
          if (cur < 5 && (meta.squadState.scrap ?? 0) >= 100) {
            meta.squadState.scrap -= 100;
            meta.squadState.weaponUpgrades[wId] = cur + 1;
            await ctxRef.saveManager?.saveProfile?.(meta);
            ctxRef.onProfileUpdated?.();
            render();
          }
        }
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
          shapeId: parseInt(el.querySelector('#tw-emb-shape')?.value ?? '0', 10),
          iconId: el.querySelector('#tw-emb-symbol')?.value ?? 'blitz',
          symbol: el.querySelector('#tw-emb-symbol')?.value ?? 'blitz',
          primaryColor: el.querySelector('#tw-emb-c1')?.value ?? '#2979FF',
          accentColor: el.querySelector('#tw-emb-c2')?.value ?? '#FFD600',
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
    openBlackMarketPopup,
    closeBlackMarketPopup,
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
      chipEditor.dispose();
      battleplanChoreographer.dispose();
      if (blackMarketModalEl && blackMarketModalEl.parentNode) {
        blackMarketModalEl.parentNode.removeChild(blackMarketModalEl);
      }
      blackMarketModalEl = null;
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
