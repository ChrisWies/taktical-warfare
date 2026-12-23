/**
 * TACTICAL WARFARE (v1.4-final) — Post-Match MVP Podium & Data-Driven Coach Tips
 * Source: docs/specs/05_SPEC_UI_EDITORS_REPLAY.md §4 & 06_SPEC_MODES_MULTIPLAYER_META.md
 * - Top 3 Podium Titles: KRIEGSHELD, RETTER DES TAGES, EISERNER KERN
 * - Veteran Stars (1–3) & Battle Scars
 * - 2 data-driven POST_MATCH_COACH_TIP cards
 * - 3D Hangar Podium Group builder + 2D Fallback Cards + Victory Dispatch Export button
 */

import { dispatchCard } from './dispatchCard.js';
import { applyVeteranVisuals, buildUnitModel } from '../world/models/unitBuilders.js';

export const MVP_TITLES = Object.freeze([
  Object.freeze({ id: 'KRIEGSHELD', label: 'KRIEGSHELD', desc: 'Höchster Gefechtsschaden & Ausschaltungen', color: '#ffd600' }),
  Object.freeze({ id: 'RETTER DES TAGES', label: 'RETTER DES TAGES', desc: 'Meiste Reparaturen, Buffs & Rettungen', color: '#00e676' }),
  Object.freeze({ id: 'EISERNER KERN', label: 'EISERNER KERN', desc: 'Höchste Standfestigkeit & eingesteckter Beschuss', color: '#00d8ff' }),
]);

export function selectMvpAwards(rosterStats = []) {
  const list = Array.isArray(rosterStats) && rosterStats.length > 0
    ? rosterStats
    : [
        { id: 'b1', name: 'HUNTER', chassisId: 'hunter', damageDealt: 980, kills: 3, healingDone: 40, damageTaken: 120, veteranRank: 3, scars: 2 },
        { id: 'b2', name: 'MULE', chassisId: 'mule', damageDealt: 210, kills: 1, healingDone: 340, damageTaken: 180, veteranRank: 2, scars: 1 },
        { id: 'b3', name: 'AEGIS', chassisId: 'aegis', damageDealt: 460, kills: 1, healingDone: 60, damageTaken: 620, veteranRank: 2, scars: 3 },
      ];

  const byDmg = [...list].sort((a, b) => (b.damageDealt ?? 0) - (a.damageDealt ?? 0));
  const byHeal = [...list].sort((a, b) => (b.healingDone ?? 0) - (a.healingDone ?? 0));
  const byTank = [...list].sort((a, b) => (b.damageTaken ?? 0) - (a.damageTaken ?? 0));

  const hero = byDmg[0] ?? list[0];
  const savior = byHeal.find((u) => u.id !== hero.id) ?? byHeal[0] ?? list[1] ?? hero;
  const core = byTank.find((u) => u.id !== hero.id && u.id !== savior.id) ?? byTank[0] ?? list[2] ?? hero;

  return [
    { award: MVP_TITLES[0], unit: hero, metricLabel: `${Math.round(hero.damageDealt ?? 0)} DMG · ${hero.kills ?? 0} KILLS` },
    { award: MVP_TITLES[1], unit: savior, metricLabel: `${Math.round(savior.healingDone ?? 0)} REPARATUR / SUPPORT` },
    { award: MVP_TITLES[2], unit: core, metricLabel: `${Math.round(core.damageTaken ?? 0)} ABGEWEHRT` },
  ];
}

export function generateCoachTips(summary = {}) {
  const tips = [];
  const accuracyPct = Number(summary.accuracyPct ?? 62);
  const coverRatio = Number(summary.coverRatio ?? 0.45);
  const healingDone = Number(summary.healingDone ?? 80);
  const flankKills = Number(summary.flankKills ?? 1);
  const overloadTriggers = Number(summary.overloadTriggers ?? 0);

  if (coverRatio < 0.5) {
    tips.push({
      id: 'TIP_COVER',
      title: 'POST_MATCH_COACH_TIP // DECKUNGSNUTZUNG',
      severity: 'warn',
      body: `Nur ${Math.round(coverRatio * 100)}% Gefechtszeit in Teil-/Volldeckung. Nutze LOW_WALL-Prefabs + C_LOW_HP -> A_TAKE_COVER.`,
    });
  } else {
    tips.push({
      id: 'TIP_FLANK',
      title: 'POST_MATCH_COACH_TIP // FLANKIERUNGSVORTEIL',
      severity: 'ok',
      body: `${flankKills} Flanken-Ausschaltungen erzielt. Kombiniere GO_A mit A_SMOKE_COVER für 18% weniger Gegenfeuer.`,
    });
  }

  if (accuracyPct < 58) {
    tips.push({
      id: 'TIP_ACCURACY',
      title: 'POST_MATCH_COACH_TIP // STREUUNG & FEUERSTÖSSE',
      severity: 'warn',
      body: `Trefferquote bei ${accuracyPct}%. Kurzsalven mit C_IN_RANGE (18m) sparen Munition und erhöhen DPS.`,
    });
  } else if (healingDone < 100 && overloadTriggers === 0) {
    tips.push({
      id: 'TIP_SUPPORT',
      title: 'POST_MATCH_COACH_TIP // REPAIR-UPTIME',
      severity: 'info',
      body: 'Setze C_ALLY_LOW_HP -> A_REPAIR_ALLY auf den zweiten MULE-Slot, um Verluste in Welle 3+ zu halbieren.',
    });
  } else {
    tips.push({
      id: 'TIP_OVERCLOCK',
      title: 'POST_MATCH_COACH_TIP // OVERCLOCK-SYNERGIE',
      severity: 'ok',
      body: 'Aktiviere spezialisierte Chip-Pfade (Ghost / Hunter) im Battleplan für +10% Team-Effizienz.',
    });
  }

  return tips.slice(0, 2);
}

/**
 * Optional 3D Podium Group builder using buildUnitModel & applyVeteranVisuals.
 */
export function buildMvpPodiumGroup(THREE, awards = []) {
  if (!THREE || typeof THREE.Group !== 'function') return null;
  const root = new THREE.Group();
  root.name = 'POST_MATCH_MVP_PODIUM';
  const offsets = [0, -2.8, 2.8];
  const heights = [0.65, 0.4, 0.28];

  awards.slice(0, 3).forEach((entry, idx) => {
    const pedestalGeo = new THREE.CylinderGeometry(1.1, 1.3, heights[idx], 8);
    const pedestalMat = new THREE.MeshStandardMaterial({ color: 0x1c2430, metalness: 0.7, roughness: 0.35 });
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.set(offsets[idx], heights[idx] * 0.5, 0);
    root.add(pedestal);

    const chassisId = entry?.unit?.chassisId ?? 'scout';
    const unitGroup = buildUnitModel(THREE, chassisId, entry?.award?.color ?? '#2979ff');
    if (unitGroup) {
      applyVeteranVisuals(unitGroup, entry?.unit?.veteranRank ?? 1);
      unitGroup.position.set(offsets[idx], heights[idx], 0);
      root.add(unitGroup);
    }
  });
  return root;
}

export function createMvpPodium() {
  let modalEl = null;
  let visible = false;
  let currentMatch = null;
  let awards = [];
  let coachTips = [];
  let ctxRef = {};
  let initialized = false;

  function renderModal() {
    if (!modalEl) return;
    modalEl.hidden = !visible;
    if (!visible) return;

    const outcome = currentMatch?.outcome ?? 'VICTORY';
    modalEl.innerHTML = `
      <div class="tw-modal-box tw-panel tw-mvp-box">
        <div class="tw-panel-header">
          <div class="tw-panel-title">POST_MATCH_MVP // ${outcome === 'VICTORY' ? 'EINSATZ-SIEG' : 'EINSATZ-BERICHT'}</div>
          <div style="display:flex;gap:8px;">
            <button type="button" class="tw-btn tw-btn-primary" id="tw-mvp-export-dispatch">SIEGES-POSTKARTE EXPORTIEREN (.png)</button>
            <button type="button" class="tw-btn" id="tw-mvp-close">Schließen</button>
          </div>
        </div>
        <div class="tw-mvp-podium-grid">
          ${awards.map((entry, idx) => {
            const stars = '★'.repeat(Math.max(1, Math.min(3, entry.unit?.veteranRank ?? 1)));
            const scars = Number(entry.unit?.scars ?? 0);
            return `
              <div class="tw-card tw-mvp-card is-rank-${idx + 1}" style="border-top:3px solid ${entry.award.color};">
                <span class="tw-badge" style="color:${entry.award.color};border-color:${entry.award.color};">${entry.award.label}</span>
                <div class="tw-mvp-botname">${String(entry.unit?.name ?? entry.unit?.chassisId ?? 'BOT').toUpperCase()}</div>
                <div class="tw-mvp-stars" title="Veteranen-Rang">${stars} <small>· ${scars} Kampfspuren</small></div>
                <div class="tw-card-desc">${entry.award.desc}</div>
                <div class="tw-badge is-info" style="margin-top:6px;">${entry.metricLabel}</div>
              </div>
            `;
          }).join('')}
        </div>
        <div class="tw-grid-2" style="margin-top:12px;">
          ${coachTips.map((tip) => `
            <div class="tw-card tw-coach-tip is-${tip.severity}">
              <strong>${tip.title}</strong>
              <div class="tw-card-desc" style="margin-top:4px;">${tip.body}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  function ensureDom() {
    if (typeof document === 'undefined' || modalEl) return;
    modalEl = document.createElement('div');
    modalEl.id = 'tw-mvp-podium-modal';
    modalEl.className = 'tw-modal-backdrop';
    modalEl.hidden = true;
    modalEl.addEventListener('click', (e) => {
      if (e.target.id === 'tw-mvp-close' || e.target === modalEl) {
        visible = false;
        renderModal();
        ctxRef.onClose?.();
        return;
      }
      if (e.target.id === 'tw-mvp-export-dispatch') {
        const exp = dispatchCard.exportDispatchCard({
          ...(currentMatch ?? {}),
          mvpUnit: awards[0]?.unit,
          awards,
        });
        if (exp) ctxRef.onDownloadDispatch?.(exp);
      }
    });
    document.body.appendChild(modalEl);
  }

  return {
    init(ctx = {}) {
      ctxRef = ctx;
      ensureDom();
      initialized = true;
    },

    open(matchData = {}) {
      currentMatch = matchData;
      awards = selectMvpAwards(matchData.rosterStats);
      coachTips = generateCoachTips(matchData.summary ?? matchData);
      visible = true;
      renderModal();
      return { awards, coachTips };
    },

    close() {
      visible = false;
      renderModal();
    },

    update() {},

    exportState() {
      return {
        initialized,
        visible,
        awardCount: awards.length,
        coachTipCount: coachTips.length,
        topMvpName: awards[0]?.unit?.name ?? null,
      };
    },

    importState(snapshot) {
      if (!snapshot || typeof snapshot !== 'object') return;
      if (typeof snapshot.visible === 'boolean') visible = snapshot.visible;
    },

    dispose() {
      if (modalEl && modalEl.parentNode) modalEl.parentNode.removeChild(modalEl);
      modalEl = null;
      visible = false;
      initialized = false;
    },
  };
}

export const mvpPodium = createMvpPodium();
export const init = (ctx) => mvpPodium.init(ctx);
export const update = (dt) => mvpPodium.update(dt);
export const exportState = () => mvpPodium.exportState();
export const importState = (s) => mvpPodium.importState(s);
export const dispose = () => mvpPodium.dispose();
