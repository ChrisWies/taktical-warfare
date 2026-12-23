/**
 * TACTICAL WARFARE (v1.4-final) — 3-Column Chip Editor (P3)
 * Source: docs/specs/05_SPEC_UI_EDITORS_REPLAY.md §4
 * - Col 1: Library (all 62 chips, color-coded, SVG icon + shortDesc)
 * - Col 2: Priority Stack (Prio 5 -> 1, Drag&Drop + arrows, C_x under A_x/F_x,
 *          [ACE-RESERVE-SLOT], Overclock Gear, 0-Point Env Reflex)
 * - Col 3: Detail Panel (3 explanation levels, ONLY inline steppers/dropdowns, NO free-text,
 *          5 Error Badges: !, !!, ?, blue arrow, red X)
 */

import {
  CHIP_CATALOG,
  CHIP_CATEGORY_COLORS,
  CHIP_IDS,
  ENV_REFLEX_MODES,
  OVERCLOCK_SYNERGIES,
} from '../config/balanceConfig.js';

const CATEGORY_ICON = {
  SENSOR: 'sensor',
  AKTION: 'aktion',
  BEDINGUNG: 'bedingung',
  FUNK: 'funk',
};

export const CHIP_ERROR_BADGES = Object.freeze({
  NEVER_FIRED: { code: '!', cls: 'tw-err-never', label: 'Nie gefeuert' },
  ALWAYS_FIRED: { code: '!!', cls: 'tw-err-always', label: 'Feuert ständig' },
  COND_NEVER_TRUE: { code: '?', cls: 'tw-err-cond', label: 'Bedingung nie wahr' },
  SHADOWED: { code: '↓', cls: 'tw-err-shadow', label: 'Von höherer Prio überschattet' },
  UNREACHABLE: { code: 'X', cls: 'tw-err-unreach', label: 'Unerreichbar' },
});

/**
 * Pure deterministic static analyzer for a bot's chip stack (returns Map<slotIndex, badge[]>).
 */
export function analyzeChipStack(stack = [], bot = {}) {
  const diagnostics = new Map();
  let unconditionalSeenAbove = false;

  for (let i = 0; i < stack.length; i += 1) {
    const slot = stack[i];
    const def = CHIP_CATALOG[slot?.chipId];
    const errs = [];
    if (!def) {
      errs.push(CHIP_ERROR_BADGES.UNREACHABLE);
      diagnostics.set(i, errs);
      continue;
    }

    const conds = Array.isArray(slot.conditions) ? slot.conditions : [];
    // Check conflicting conditions (e.g. HP low + HP full)
    if (conds.includes('C_HP_BELOW_30') && conds.includes('C_HP_ABOVE_70')) {
      errs.push(CHIP_ERROR_BADGES.COND_NEVER_TRUE);
    }

    // Check shadowed by unconditional action above
    if (unconditionalSeenAbove && (def.category === 'AKTION' || def.category === 'FUNK')) {
      errs.push(CHIP_ERROR_BADGES.SHADOWED);
    }
    if (conds.length === 0 && (def.category === 'AKTION' || def.category === 'FUNK')) {
      unconditionalSeenAbove = true;
    }

    // Telemetry-based or structural checks
    if (slot.telemetry?.fires === 0 && slot.telemetry?.ticks > 20) {
      errs.push(CHIP_ERROR_BADGES.NEVER_FIRED);
    }
    if (slot.telemetry?.fires > 0 && slot.telemetry?.fires === slot.telemetry?.ticks) {
      errs.push(CHIP_ERROR_BADGES.ALWAYS_FIRED);
    }

    // Unreachable if requires Ace slot without 3-star veteran
    if (slot.isAceReserve && (bot?.veteranStars ?? 0) < 3) {
      errs.push(CHIP_ERROR_BADGES.UNREACHABLE);
    }

    diagnostics.set(i, errs);
  }
  return diagnostics;
}

export function detectActiveOverclock(stack = [], bot = {}) {
  const ids = new Set(stack.map((s) => s?.chipId).filter(Boolean));
  const matches = [];
  for (const [key, syn] of Object.entries(OVERCLOCK_SYNERGIES)) {
    const reqs = syn.requiredChips ?? syn.chips ?? [];
    if (reqs.length > 0 && reqs.every((c) => ids.has(c))) {
      matches.push({ key, ...syn });
    } else if (syn.role && bot?.chassisId && syn.chassisIds?.includes?.(bot.chassisId) && ids.size >= 2) {
      matches.push({ key, ...syn });
    }
  }
  return matches;
}

export function createChipEditor() {
  let containerEl = null;
  let botRef = null;
  let unlockedChips = new Set(CHIP_IDS);
  let categoryFilter = 'ALL';
  let selectedSlotIdx = 0;
  let dragSourceIdx = null;
  let onChange = null;
  let combatLocked = false;
  let initialized = false;

  function ensureBotDefaults(bot) {
    if (!bot) return;
    if (!Array.isArray(bot.chipStack)) bot.chipStack = [];
    if (!bot.envReflex) bot.envReflex = 'AUTO_TACTICAL';
  }

  function getPointBudget(bot) {
    const base = bot?.chipPointBudget ?? 10;
    const aceBonus = (bot?.veteranStars ?? 0) >= 3 ? 1 : 0;
    return { max: base + aceBonus, aceBonus };
  }

  function getUsedPoints(stack) {
    return (stack ?? []).reduce((sum, slot) => {
      const def = CHIP_CATALOG[slot?.chipId];
      const condPts = (slot?.conditions ?? []).reduce((cs, cid) => cs + (CHIP_CATALOG[cid]?.points ?? 0), 0);
      return sum + (def?.points ?? 0) + condPts;
    }, 0);
  }

  function render() {
    if (!containerEl || !botRef) return;
    ensureBotDefaults(botRef);
    const stack = botRef.chipStack;
    const { max, aceBonus } = getPointBudget(botRef);
    const used = getUsedPoints(stack);
    const diagnostics = analyzeChipStack(stack, botRef);
    const overclocks = detectActiveOverclock(stack, botRef);

    const filteredLib = CHIP_IDS.filter((id) => {
      const c = CHIP_CATALOG[id];
      return categoryFilter === 'ALL' || c.category === categoryFilter;
    });

    const selectedSlot = stack[selectedSlotIdx] ?? null;
    const selectedDef = selectedSlot ? CHIP_CATALOG[selectedSlot.chipId] : null;
    const selectedErrs = selectedSlot ? (diagnostics.get(selectedSlotIdx) ?? []) : [];

    containerEl.innerHTML = `
      <div class="tw-panel-header">
        <div style="display:flex;align-items:center;gap:10px;">
          <strong>3-SPALTEN-CHIP-EDITOR — ${botRef.name ?? 'Bot'}</strong>
          <span class="tw-badge is-mark">Punkte: ${used} / ${max}${aceBonus ? ' (+1 ACE)' : ''}</span>
          ${overclocks.length > 0 ? `<span class="tw-badge is-warn"><svg class="tw-icon"><use href="/icons/chips-sprite.svg#overclock"></use></svg> OVERCLOCK AKTIV</span>` : ''}
          ${combatLocked ? '<span class="tw-badge is-danger">IM KAMPF GESPERRT</span>' : ''}
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <label style="font-size:11px;">0-Punkte-Umwelt-Reflex:
            <select class="tw-select" id="tw-chip-env-reflex" ${combatLocked ? 'disabled' : ''}>
              ${Object.keys(ENV_REFLEX_MODES).map((m) => `<option value="${m}" ${botRef.envReflex === m ? 'selected' : ''}>${m}</option>`).join('')}
            </select>
          </label>
        </div>
      </div>
      <div class="tw-chip-editor">
        <!-- Col 1: Library -->
        <div class="tw-chip-col">
          <div style="display:flex;flex-wrap:wrap;gap:4px;">
            ${['ALL', 'SENSOR', 'AKTION', 'BEDINGUNG', 'FUNK'].map((cat) => `<button type="button" class="tw-tab-btn${categoryFilter === cat ? ' is-active' : ''}" data-lib-cat="${cat}">${cat}</button>`).join('')}
          </div>
          ${filteredLib.map((id) => {
            const c = CHIP_CATALOG[id];
            const isUnlocked = unlockedChips.has(id);
            const icon = CATEGORY_ICON[c.category] ?? 'sensor';
            const color = CHIP_CATEGORY_COLORS[c.category] ?? '#00D8FF';
            return `
              <div class="tw-chip-item" data-cat="${c.category}" data-add-chip="${id}"
                   data-tip-title="${c.id}" data-tip-cat="${c.category}" data-tip-desc="${c.shortDesc}"
                   data-tip-stats="${c.points} Pkt | Unlock: ${c.unlock}" data-tip-protip="${c.proTip ?? ''}"
                   style="${isUnlocked ? '' : 'opacity:0.45;'}">
                <div style="display:flex;align-items:center;gap:6px;min-width:0;">
                  <svg class="tw-icon" style="color:${color};"><use href="/icons/chips-sprite.svg#${icon}"></use></svg>
                  <div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                    <div><strong>${c.id}</strong> (${c.points}P)</div>
                    <div style="font-size:10px;color:var(--muted);">${c.shortDesc}</div>
                  </div>
                </div>
                <button type="button" class="tw-btn" data-add-chip="${id}" ${!isUnlocked || combatLocked ? 'disabled' : ''}>+</button>
              </div>
            `;
          }).join('')}
        </div>

        <!-- Col 2: Priority Stack (Prio 5 -> 1) -->
        <div class="tw-chip-col">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>STAPEL (Prio 5 → 1)</strong>
            <span class="tw-badge">${stack.length} Chips</span>
          </div>
          ${stack.length === 0 ? '<div class="tw-card-desc">Noch keine Chips im Stapel. Links auf "+" klicken.</div>' : ''}
          ${stack.map((slot, idx) => {
            const def = CHIP_CATALOG[slot.chipId];
            const prio = Math.max(1, 5 - idx);
            const errs = diagnostics.get(idx) ?? [];
            const icon = CATEGORY_ICON[def?.category] ?? 'sensor';
            const color = CHIP_CATEGORY_COLORS[def?.category] ?? '#00D8FF';
            const conds = Array.isArray(slot.conditions) ? slot.conditions : [];
            return `
              <div class="tw-chip-item${idx === selectedSlotIdx ? ' is-selected' : ''}"
                   draggable="${!combatLocked}" data-slot-idx="${idx}" data-cat="${def?.category ?? 'SENSOR'}">
                <div style="display:flex;align-items:center;gap:6px;">
                  <span class="tw-badge is-mark">P${prio}</span>
                  <svg class="tw-icon" style="color:${color};"><use href="/icons/chips-sprite.svg#${icon}"></use></svg>
                  <strong>${slot.chipId}</strong>
                  ${slot.isAceReserve ? `<span class="tw-badge is-warn">[ACE-RESERVE-SLOT]</span>` : ''}
                  ${errs.map((er) => `<span class="tw-err-badge ${er.cls}" title="${er.label}">${er.code}</span>`).join('')}
                </div>
                <div style="display:flex;gap:4px;">
                  <button type="button" class="tw-btn" data-move-up="${idx}" ${idx === 0 || combatLocked ? 'disabled' : ''}>↑</button>
                  <button type="button" class="tw-btn" data-move-down="${idx}" ${idx === stack.length - 1 || combatLocked ? 'disabled' : ''}>↓</button>
                  <button type="button" class="tw-btn tw-btn-danger" data-remove-slot="${idx}" ${combatLocked ? 'disabled' : ''}>×</button>
                </div>
              </div>
              ${conds.map((cid, cIdx) => `
                <div class="tw-chip-tag-cond">
                  <span>↳ ${cid} (${CHIP_CATALOG[cid]?.shortDesc ?? ''})</span>
                  <button type="button" class="tw-btn" data-remove-cond="${idx}:${cIdx}" ${combatLocked ? 'disabled' : ''}>×</button>
                </div>
              `).join('')}
            `;
          }).join('')}
        </div>

        <!-- Col 3: Detail Panel (3 Explanation Levels, Inline Steppers ONLY) -->
        <div class="tw-chip-col">
          <strong>DETAIL-PANEL (3 Ebenen)</strong>
          ${!selectedDef ? '<div class="tw-card-desc">Wähle einen Chip im Stapel für Parameter, Fehlerdiagnose &amp; Synergien.</div>' : `
            <div class="tw-card">
              <div class="tw-card-title">${selectedDef.id} <span class="tw-badge">${selectedDef.category}</span></div>
              <div class="tw-card-desc">${selectedDef.shortDesc}</div>
              <div style="font-size:10px;color:var(--mark);">PRO-TIPP: ${selectedDef.proTip ?? '—'}</div>
              <div style="font-size:10px;color:var(--chip-sensor);">Kosten: ${selectedDef.points} Pkt | Prio: ${Math.max(1, 5 - selectedSlotIdx)}</div>
            </div>
            <div class="tw-card">
              <strong>Parameter (nur Stepper / Dropdown)</strong>
              ${renderParamSteppers(selectedSlot, selectedDef)}
              <label style="margin-top:6px;">
                <input type="checkbox" id="tw-slot-ace-toggle" ${selectedSlot.isAceReserve ? 'checked' : ''} ${combatLocked ? 'disabled' : ''} />
                [ACE-RESERVE-SLOT] (3-Sterne-Veteran)
              </label>
            </div>
            <div class="tw-card">
              <strong>Fehlerdiagnose &amp; Konter</strong>
              ${selectedErrs.length === 0 ? '<span class="tw-badge is-ok">KEINE FEHLER</span>' : selectedErrs.map((er) => `<div class="tw-badge is-danger">${er.code} — ${er.label}</div>`).join('')}
              <div class="tw-card-desc" style="margin-top:4px;">Synergie: ${overclocks.map((o) => o.key).join(', ') || 'Keine aktive Overclock-Synergie'}</div>
            </div>
          `}
        </div>
      </div>
    `;
  }

  function renderParamSteppers(slot, def) {
    const entries = Object.entries(def.params ?? {});
    if (entries.length === 0) return '<div class="tw-card-desc">Keine konfigurierbaren Parameter.</div>';
    return entries.map(([key, val]) => {
      const current = slot.params?.[key] ?? val;
      if (typeof val === 'number') {
        const step = Number.isInteger(val) ? 1 : 0.5;
        return `
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;">
            <span>${key}</span>
            <div style="display:flex;align-items:center;gap:6px;">
              <button type="button" class="tw-btn" data-step="${key}:-${step}" ${combatLocked ? 'disabled' : ''}>-</button>
              <strong>${current}</strong>
              <button type="button" class="tw-btn" data-step="${key}:${step}" ${combatLocked ? 'disabled' : ''}>+</button>
            </div>
          </div>
        `;
      }
      if (typeof val === 'boolean') {
        return `
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;">
            <span>${key}</span>
            <select class="tw-select" data-param-select="${key}" ${combatLocked ? 'disabled' : ''}>
              <option value="true" ${current ? 'selected' : ''}>AN</option>
              <option value="false" ${!current ? 'selected' : ''}>AUS</option>
            </select>
          </div>
        `;
      }
      return `<div style="display:flex;justify-content:space-between;margin-top:4px;"><span>${key}</span><span>${String(current)}</span></div>`;
    }).join('');
  }

  function bindEvents(el) {
    if (!el || el.__twChipBound) return;
    el.__twChipBound = true;

    el.addEventListener('click', (e) => {
      const catBtn = e.target.closest?.('[data-lib-cat]');
      if (catBtn) {
        categoryFilter = catBtn.getAttribute('data-lib-cat');
        render();
        return;
      }
      const addBtn = e.target.closest?.('[data-add-chip]');
      if (addBtn && !combatLocked && botRef) {
        const chipId = addBtn.getAttribute('data-add-chip');
        const def = CHIP_CATALOG[chipId];
        if (!def || !unlockedChips.has(chipId)) return;
        if (def.category === 'BEDINGUNG') {
          const target = botRef.chipStack[selectedSlotIdx];
          if (target) {
            target.conditions = target.conditions ?? [];
            if (!target.conditions.includes(chipId)) target.conditions.push(chipId);
          }
        } else {
          botRef.chipStack.push({ chipId, params: { ...(def.params ?? {}) }, conditions: [], isAceReserve: false });
          selectedSlotIdx = botRef.chipStack.length - 1;
        }
        onChange?.(botRef);
        render();
        return;
      }
      const moveUp = e.target.closest?.('[data-move-up]');
      if (moveUp && !combatLocked) {
        const idx = parseInt(moveUp.getAttribute('data-move-up'), 10);
        if (idx > 0) {
          const tmp = botRef.chipStack[idx - 1];
          botRef.chipStack[idx - 1] = botRef.chipStack[idx];
          botRef.chipStack[idx] = tmp;
          selectedSlotIdx = idx - 1;
          onChange?.(botRef);
          render();
        }
        return;
      }
      const moveDown = e.target.closest?.('[data-move-down]');
      if (moveDown && !combatLocked) {
        const idx = parseInt(moveDown.getAttribute('data-move-down'), 10);
        if (idx < botRef.chipStack.length - 1) {
          const tmp = botRef.chipStack[idx + 1];
          botRef.chipStack[idx + 1] = botRef.chipStack[idx];
          botRef.chipStack[idx] = tmp;
          selectedSlotIdx = idx + 1;
          onChange?.(botRef);
          render();
        }
        return;
      }
      const remSlot = e.target.closest?.('[data-remove-slot]');
      if (remSlot && !combatLocked) {
        const idx = parseInt(remSlot.getAttribute('data-remove-slot'), 10);
        botRef.chipStack.splice(idx, 1);
        selectedSlotIdx = Math.max(0, Math.min(selectedSlotIdx, botRef.chipStack.length - 1));
        onChange?.(botRef);
        render();
        return;
      }
      const remCond = e.target.closest?.('[data-remove-cond]');
      if (remCond && !combatLocked) {
        const [sIdx, cIdx] = remCond.getAttribute('data-remove-cond').split(':').map(Number);
        botRef.chipStack[sIdx]?.conditions?.splice(cIdx, 1);
        onChange?.(botRef);
        render();
        return;
      }
      const stepBtn = e.target.closest?.('[data-step]');
      if (stepBtn && !combatLocked) {
        const [key, deltaStr] = stepBtn.getAttribute('data-step').split(':');
        const slot = botRef.chipStack[selectedSlotIdx];
        const def = CHIP_CATALOG[slot?.chipId];
        if (slot && def) {
          slot.params = slot.params ?? { ...(def.params ?? {}) };
          const cur = Number(slot.params[key] ?? def.params?.[key] ?? 0);
          slot.params[key] = Math.round((cur + parseFloat(deltaStr)) * 100) / 100;
          onChange?.(botRef);
          render();
        }
        return;
      }
      const slotRow = e.target.closest?.('[data-slot-idx]');
      if (slotRow) {
        selectedSlotIdx = parseInt(slotRow.getAttribute('data-slot-idx'), 10);
        render();
      }
    });

    el.addEventListener('change', (e) => {
      if (e.target.id === 'tw-chip-env-reflex' && botRef && !combatLocked) {
        botRef.envReflex = e.target.value;
        onChange?.(botRef);
      }
      if (e.target.id === 'tw-slot-ace-toggle' && botRef && !combatLocked) {
        const slot = botRef.chipStack[selectedSlotIdx];
        if (slot) slot.isAceReserve = e.target.checked;
        onChange?.(botRef);
        render();
      }
      const pSel = e.target.getAttribute?.('data-param-select');
      if (pSel && botRef && !combatLocked) {
        const slot = botRef.chipStack[selectedSlotIdx];
        if (slot) {
          slot.params = slot.params ?? {};
          slot.params[pSel] = e.target.value === 'true';
          onChange?.(botRef);
        }
      }
    });

    el.addEventListener('dragstart', (e) => {
      const row = e.target.closest?.('[data-slot-idx]');
      if (row) dragSourceIdx = parseInt(row.getAttribute('data-slot-idx'), 10);
    });
    el.addEventListener('dragover', (e) => {
      if (dragSourceIdx !== null) e.preventDefault();
    });
    el.addEventListener('drop', (e) => {
      const row = e.target.closest?.('[data-slot-idx]');
      if (!row || dragSourceIdx === null || combatLocked) return;
      const targetIdx = parseInt(row.getAttribute('data-slot-idx'), 10);
      if (targetIdx !== dragSourceIdx) {
        const [moved] = botRef.chipStack.splice(dragSourceIdx, 1);
        botRef.chipStack.splice(targetIdx, 0, moved);
        selectedSlotIdx = targetIdx;
        onChange?.(botRef);
        render();
      }
      dragSourceIdx = null;
    });
  }

  return {
    init(ctx = {}) {
      containerEl = ctx.container ?? null;
      botRef = ctx.bot ?? null;
      if (Array.isArray(ctx.unlockedChips)) unlockedChips = new Set(ctx.unlockedChips);
      combatLocked = Boolean(ctx.combatLocked);
      onChange = ctx.onChange ?? null;
      if (containerEl) {
        bindEvents(containerEl);
        render();
      }
      initialized = true;
    },
    setBot(bot, unlockedList) {
      botRef = bot;
      if (Array.isArray(unlockedList)) unlockedChips = new Set(unlockedList);
      selectedSlotIdx = 0;
      render();
    },
    setCombatLocked(locked) {
      combatLocked = Boolean(locked);
      render();
    },
    render,
    update() {},
    exportState() {
      return {
        initialized,
        selectedSlotIdx,
        categoryFilter,
        combatLocked,
        stackLength: botRef?.chipStack?.length ?? 0,
      };
    },
    importState(snapshot) {
      if (!snapshot || typeof snapshot !== 'object') return;
      if (typeof snapshot.selectedSlotIdx === 'number') selectedSlotIdx = snapshot.selectedSlotIdx;
      if (snapshot.categoryFilter) categoryFilter = snapshot.categoryFilter;
    },
    dispose() {
      containerEl = null;
      botRef = null;
      initialized = false;
    },
  };
}

export const chipEditor = createChipEditor();
export const init = (ctx) => chipEditor.init(ctx);
export const update = (dt, ctx) => chipEditor.update(dt, ctx);
export const exportState = () => chipEditor.exportState();
export const importState = (s) => chipEditor.importState(s);
export const dispose = () => chipEditor.dispose();
