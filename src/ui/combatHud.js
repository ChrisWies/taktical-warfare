/**
 * TACTICAL WARFARE (v1.4-final) — Minimal Combat HUD & Stats-Console (P1)
 * Source: docs/specs/03_SPEC_GAMEPLAY_POSSESSION.md §1, §3 & §4
 * Throttled DOM refreshes (~8 Hz) with zero per-rAF layout thrashing.
 * Includes crosshair, 0.52s hit-flash, squad strip, ammo/emergency pistol alert,
 * uplink/eject/reboot overlays, alarm jump, command refusal toast, compact toolbar,
 * and toggleable Stats-Console (F3 / Backquote).
 */

import { getWeapon } from '../config/weaponsRegistry.js';
import { P1_AVAILABLE_WEAPONS } from '../gameplay/weapons.js';
import { createMinimap } from './minimap.js';

function renderSegmentedBar(pct, total = 12) {
  const filled = Math.max(0, Math.min(total, Math.round((pct / 100) * total)));
  return `[${'|'.repeat(filled)}${'.'.repeat(total - filled)}]`;
}

function getChassisBadge(chassisId = 'scout') {
  const key = String(chassisId).toLowerCase();
  if (key.includes('scout') || key.includes('recon')) return '◈';
  if (key.includes('hunter') || key.includes('sniper')) return '⌖';
  if (key.includes('aegis') || key.includes('heavy')) return '⛨';
  if (key.includes('mule') || key.includes('support')) return '☍';
  return '▣';
}

export function createCombatHud() {
  let rootEl = null;
  let statsOpen = false;
  let refreshAccum = 0;
  let fpsSamples = 0;
  let fpsTime = 0;
  let fps = 0;
  let lastFrameMs = 0;
  let onAction = null;
  let keyListener = null;
  const hudRadar = createMinimap();

  // Cached element references
  const els = {};

  function bindUi() {
    if (typeof document === 'undefined' || rootEl) return;
    rootEl = document.getElementById('tw-hud-root');
    if (!rootEl) return;

    const q = (id) => document.getElementById(id);
    els.vignette = q('tw-hit-vignette');
    els.crosshair = q('tw-crosshair');
    els.hitMarker = q('tw-hit-marker');
    els.centerBanner = q('tw-center-banner');
    els.uplinkWrap = q('tw-uplink-wrap');
    els.uplinkLabel = q('tw-uplink-label');
    els.uplinkFill = q('tw-uplink-fill');
    els.rebootOverlay = q('tw-reboot-overlay');
    els.rebootFill = q('tw-reboot-fill');
    els.rebootList = q('tw-reboot-list');
    els.alertPrompt = q('tw-alert-prompt');
    els.toast = q('tw-toast');
    els.interactWrap = q('tw-interact-wrap');
    els.interactFill = q('tw-interact-fill');
    els.squadStrip = q('tw-squad-strip');
    els.activeHpText = q('tw-active-hp');
    els.activeHpFill = q('tw-active-hp-fill');
    els.activeShield = q('tw-active-shield');
    els.activeName = q('tw-active-name');
    els.weaponName = q('tw-weapon-name');
    els.weaponAmmo = q('tw-weapon-ammo');
    els.weaponFallback = q('tw-weapon-fallback');
    els.fragCount = q('tw-frag-count');
    els.cheatBadges = q('tw-cheat-badges');
    els.chipLiveFlow = q('tw-chip-live-flow');
    els.energyVal = q('tw-hud-energy-val');
    els.energyBar = q('tw-hud-energy-bar');
    els.radarCanvas = q('tw-hud-radar-canvas');
    els.statsPanel = q('tw-stats-console');
    els.statsBody = q('tw-stats-body');
    els.pointerHint = q('tw-pointer-hint');
    els.arenaSelect = q('tw-arena-select');
    els.weaponSelect = q('tw-weapon-select');
    els.btnEjectToggle = q('tw-btn-eject-mode');
    els.btnCommander = q('tw-btn-commander-mode');
    els.commanderLabel = q('tw-commander-mode-label');

    if (els.radarCanvas) {
      hudRadar.init({ canvas: els.radarCanvas, roundRadar: true });
    }

    if (els.weaponSelect && els.weaponSelect.options.length === 0) {
      for (const wId of P1_AVAILABLE_WEAPONS) {
        const opt = document.createElement('option');
        opt.value = wId;
        opt.textContent = getWeapon(wId)?.name ?? wId;
        els.weaponSelect.appendChild(opt);
      }
    }

    els.arenaSelect?.addEventListener('change', (e) => onAction?.('changeArena', e.target.value));
    els.weaponSelect?.addEventListener('change', (e) => onAction?.('changeWeapon', e.target.value));
    q('tw-btn-stats')?.addEventListener('click', () => toggleStatsConsole());
    q('tw-btn-devmode')?.addEventListener('click', () => onAction?.('toggleDevMode'));
    q('tw-btn-arena-test')?.addEventListener('click', () => onAction?.('toggleArenaTest'));
    q('tw-btn-topdown')?.addEventListener('click', () => onAction?.('toggleTopDown'));
    els.btnCommander?.addEventListener('click', () => onAction?.('toggleCommanderMode'));
    q('tw-btn-backup')?.addEventListener('click', () => onAction?.('exportBackup'));
    q('tw-btn-abort-battle')?.addEventListener('click', () => onAction?.('abortBattle'));
    els.btnEjectToggle?.addEventListener('click', () => onAction?.('toggleEjectMode'));

    // Direct Reboot button click delegation
    els.rebootList?.addEventListener('click', (e) => {
      const card = e.target?.closest?.('[data-reboot-idx]');
      const idxAttr = card?.getAttribute?.('data-reboot-idx');
      if (idxAttr !== null && idxAttr !== undefined) {
        onAction?.('selectReboot', parseInt(idxAttr, 10));
      }
    });

    keyListener = (evt) => {
      if (evt.code === 'F3' || evt.code === 'Backquote') {
        evt.preventDefault();
        toggleStatsConsole();
      }
    };
    window.addEventListener('keydown', keyListener);
  }

  function toggleStatsConsole(forceState) {
    statsOpen = typeof forceState === 'boolean' ? forceState : !statsOpen;
    if (els.statsPanel) els.statsPanel.hidden = !statsOpen;
    return statsOpen;
  }

  function renderHud(ctx) {
    if (!rootEl) return;
    const activeBot = ctx.activeBot ?? null;
    const slotState = ctx.slotState ?? null;
    const ownBots = ctx.ownBots ?? [];
    const allBots = ctx.allBots ?? [];
    const feedback = ctx.feedback ?? {};
    const weaponDef = ctx.activeWeaponDef ?? null;
    const weaponState = ctx.activeWeaponState ?? null;
    const renderStats = ctx.renderStats ?? {};
    const weaponStats = ctx.weaponStats ?? {};
    const prefilterSavingsPct = ctx.prefilterSavingsPct ?? 0;
    const cheats = ctx.cheats ?? {};

    // Hit-Flash vignette (0.52s)
    if (els.vignette) {
      const ratio = feedback.hitFlashRatio ?? 0;
      els.vignette.style.opacity = ratio > 0.01 ? (ratio * 0.58).toFixed(2) : '0';
    }

    const isDrone = Boolean(feedback.droneMode);
    const isFrozen = Boolean(feedback.droneFrozen);

    // Commander / Drone toggle button icon & state
    if (els.btnCommander) {
      els.btnCommander.classList.toggle('is-drone-active', isDrone);
      const svgEl = els.btnCommander.querySelector('svg');
      if (svgEl) {
        svgEl.innerHTML = isDrone
          ? '<rect x="5" y="7" width="14" height="11" rx="2" /><circle cx="9.5" cy="12" r="1.4" /><circle cx="14.5" cy="12" r="1.4" /><path d="M12 7V3M8 3h8" />'
          : '<circle cx="12" cy="12" r="3" /><path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6z" />';
      }
      if (els.commanderLabel) {
        els.commanderLabel.textContent = isDrone ? '[C] Einsteigen' : '[C] Leitstand';
      }
    }

    // Dynamic crosshair spread & hit marker
    if (els.crosshair) {
      const bloom = isDrone ? 10 : Math.round((activeBot?.spreadBloom ?? 0) * 180 + 6);
      els.crosshair.style.setProperty('--spread', `${bloom}px`);
      els.crosshair.classList.toggle('is-drone', isDrone);
    }
    if (els.hitMarker) {
      els.hitMarker.style.opacity = !isDrone && feedback.hitMarkerActive ? '1' : '0';
    }

    if (els.pointerHint) {
      els.pointerHint.hidden = Boolean(feedback.pointerLocked);
      els.pointerHint.textContent = isDrone
        ? 'DROHNEN-MODUS: Klick für Maus-Steuerung · Linksklick / W = Flug zum Zielkreuz · Rechtsklick / S = Zurück · [SPACE] Einfrieren · [C] Einsteigen · [T] Top-Down'
        : 'Klick auf 3D-Szene für PointerLock · WASD · [C] Leitstand/Drohne · [T] Top-Down · F Uplink · Q/X/H/J+1-2/G Befehle';
    }

    // Active bot HP / Shield OR Drone Observer telemetry
    if (isDrone) {
      const alt = Number(feedback.droneAltitude ?? 7).toFixed(1);
      const maxAlt = Number(feedback.droneMaxAltitude ?? 10).toFixed(0);
      if (els.activeName) els.activeName.textContent = 'LEITSTAND // COMMANDER-DROHNE';
      if (els.activeHpText) els.activeHpText.textContent = isFrozen ? 'SIMULATION: EINGEFROREN' : 'ALLE EINHEITEN: KI-AUTO';
      if (els.activeHpFill) {
        els.activeHpFill.style.width = `${Math.max(5, Math.min(100, (Number(alt) / Math.max(1, Number(maxAlt))) * 100)).toFixed(0)}%`;
        els.activeHpFill.style.background = isFrozen ? '#ffd600' : '#00d8ff';
      }
      if (els.activeShield) els.activeShield.textContent = `HÖHE: ${alt}m / ${maxAlt}m`;
      if (els.fragCount) els.fragCount.textContent = '[SPACE]: FREEZE';
    } else if (activeBot) {
      const pct = activeBot.maxHp > 0 ? Math.max(0, Math.min(100, (activeBot.hp / activeBot.maxHp) * 100)) : 0;
      if (els.activeName) els.activeName.textContent = `${activeBot.name} [${activeBot.chassisId.toUpperCase()}]`;
      if (els.activeHpText) els.activeHpText.textContent = `${Math.round(activeBot.hp)} / ${activeBot.maxHp} HP`;
      if (els.activeHpFill) {
        els.activeHpFill.style.width = `${pct.toFixed(1)}%`;
        els.activeHpFill.style.background = pct < 30 ? '#ff1744' : pct < 60 ? '#ffd600' : '#00e676';
      }
      if (els.activeShield) {
        const sHits = activeBot.shieldHits ?? 0;
        els.activeShield.textContent = sHits > 0 ? `SCHILD: ${'■'.repeat(sHits)}` : 'SCHILD: —';
      }
      if (els.fragCount) els.fragCount.textContent = `FRAG [4]: ${activeBot.fragCount ?? 0}`;
      if (els.weaponSelect && activeBot.activeWeaponId && els.weaponSelect.value !== activeBot.activeWeaponId) {
        els.weaponSelect.value = activeBot.activeWeaponId;
      }
    }

    // Live-Chip Indicator (top/mid-left)
    if (els.chipLiveFlow) {
      if (isDrone) {
        els.chipLiveFlow.textContent = isFrozen ? 'FREEZE [SPACE] · KAMERA FREI' : 'COMMANDER-ÜBERFLUG [AKTIV]';
      } else {
        let chipLabel = activeBot?.activeChipLabel || '';
        if (!chipLabel) {
          const firstChip = activeBot?.chips?.[0] ?? activeBot?.chipStack?.[0];
          if (firstChip?.chipId) {
            const cond = Array.isArray(firstChip.conditions) && firstChip.conditions.length > 0
              ? `${firstChip.conditions[0]} → `
              : '';
            chipLabel = `${cond}${firstChip.chipId}`;
          } else if (activeBot?.isPlayerControlled) {
            chipLabel = 'SPIELER-KONTROLLE';
          } else {
            chipLabel = 'AUTO: A_MOVE';
          }
        }
        els.chipLiveFlow.textContent = `${chipLabel} [AKTIV]`;
      }
    }

    // Funk-Energie segmented bar
    const funkEnergy = Math.max(0, Math.min(100, Math.round(ctx.funkEnergy ?? 85)));
    if (els.energyVal) els.energyVal.textContent = `${funkEnergy}/100`;
    if (els.energyBar) {
      const activeSegs = Math.round((funkEnergy / 100) * 10);
      els.energyBar.innerHTML = Array.from({ length: 10 }, (_, idx) => `<i class="${idx < activeSegs ? 'is-on' : ''}"></i>`).join('');
    }

    // Round Tactical Radar Minimap (top-right) & Arena dropdown sync
    if (els.arenaSelect && ctx.arena?.id && els.arenaSelect.value !== ctx.arena.id) {
      const hasOpt = Array.from(els.arenaSelect.options ?? []).some((o) => o.value === ctx.arena.id);
      if (hasOpt) els.arenaSelect.value = ctx.arena.id;
    }
    if (els.radarCanvas && ctx.arena) {
      hudRadar.setArena(ctx.arena);
      hudRadar.render({ bots: allBots, activeBotId: activeBot?.id ?? '' });
    }

    // Weapon / Ammo / Emergency Pistol fallback
    if (isDrone) {
      if (els.weaponName) els.weaponName.textContent = 'DROHNEN-STEUERUNG';
      if (els.weaponAmmo) els.weaponAmmo.textContent = 'LMB: FLUG · SPACE: FREEZE';
      if (els.weaponFallback) els.weaponFallback.hidden = true;
    } else {
      if (els.weaponName) els.weaponName.textContent = weaponDef?.name ?? '—';
      if (els.weaponAmmo) {
        if (weaponDef?.infiniteAmmo || !Number.isFinite(weaponDef?.magSize)) {
          els.weaponAmmo.textContent = '∞';
        } else if (weaponState?.reloadTimer > 0) {
          els.weaponAmmo.textContent = `NACHLADEN ${weaponState.reloadTimer.toFixed(1)}s`;
        } else {
          els.weaponAmmo.textContent = `${weaponState?.mag ?? 0} / ${weaponState?.reserve ?? 0}`;
        }
      }
      if (els.weaponFallback) {
        els.weaponFallback.hidden = !activeBot?.usingEmergencyPistol;
      }
    }

    // Cheat badges
    if (els.cheatBadges) {
      const badges = [];
      if (cheats.godMode) badges.push('GOD');
      if (cheats.infAmmo) badges.push('INF_AMMO');
      if (cheats.noclip) badges.push('NOCLIP');
      els.cheatBadges.textContent = badges.length > 0 ? badges.join(' · ') : '';
    }

    // Squad strip (compact cards with mini portrait + segmented HP bar + status tag)
    if (els.squadStrip) {
      els.squadStrip.innerHTML = ownBots.slice(0, 4).map((b, idx) => {
        const isAct = b.id === activeBot?.id;
        const pct = b.maxHp > 0 ? Math.round((b.hp / b.maxHp) * 100) : 0;
        const cmd = isAct ? 'AKTIV' : (b.directCommand?.type ?? 'AUTO');
        return `<div class="tw-sq-card${isAct ? ' is-active' : ''}${b.hp <= 0 ? ' is-dead' : ''}">
          <div class="tw-sq-head">
            <span class="tw-sq-portrait">${getChassisBadge(b.chassisId)}</span>
            <span class="tw-sq-title">[${idx + 1}] ${String(b.name ?? b.chassisId).toUpperCase()}</span>
            <span class="tw-badge is-info">${cmd}</span>
          </div>
          <div class="tw-sq-segbar">${renderSegmentedBar(pct)} ${pct}%</div>
        </div>`;
      }).join('');
    }

    // Uplink progress bar (1.5s / 2.5s under fire)
    if (els.uplinkWrap) {
      if (slotState?.phase === 'UPLINKING' && slotState.uplinkDuration > 0) {
        els.uplinkWrap.hidden = false;
        const p = 1 - Math.max(0, slotState.uplinkTimer / slotState.uplinkDuration);
        if (els.uplinkFill) els.uplinkFill.style.width = `${Math.round(p * 100)}%`;
        if (els.uplinkLabel) {
          els.uplinkLabel.textContent = slotState.uplinkUnderFire
            ? `UPLINK (${slotState.uplinkTimer.toFixed(1)}s) — UNTER FEUER!`
            : `UPLINK (${slotState.uplinkTimer.toFixed(1)}s)...`;
        }
      } else {
        els.uplinkWrap.hidden = true;
      }
    }

    // Center Eject / Freeze / Defeat banner
    if (els.centerBanner) {
      els.centerBanner.classList.remove('is-freeze');
      if (isFrozen) {
        els.centerBanner.hidden = false;
        els.centerBanner.classList.add('is-freeze');
        els.centerBanner.textContent = 'GEFECHT EINGEFROREN [LEERTASTE = Fortsetzen]';
      } else if (slotState?.phase === 'EJECTING') {
        els.centerBanner.hidden = false;
        els.centerBanner.textContent = `EMERGENCY EJECT — ${slotState.ejectTimer.toFixed(2)}s`;
      } else if (slotState?.phase === 'DEFEATED') {
        els.centerBanner.hidden = false;
        els.centerBanner.textContent = 'NIEDERLAGE — Keine eigene Einheit übrig';
      } else {
        els.centerBanner.hidden = true;
      }
    }

    // Emergency Re-Boot warning overlay with countdown bar & 4 unit cards
    if (els.rebootOverlay) {
      if (slotState?.phase === 'REBOOTING') {
        els.rebootOverlay.hidden = false;
        const timerSec = Math.max(0, slotState.rebootTimer ?? 1.0);
        const hdr = els.rebootOverlay.querySelector('.tw-reboot-title');
        if (hdr) {
          hdr.textContent = `EINHEIT AUSGEFALLEN // RE-BOOT [${timerSec.toFixed(1)}s]`;
        }
        if (els.rebootFill) {
          const pct = Math.max(0, Math.min(100, (1 - timerSec / 1.0) * 100));
          els.rebootFill.style.width = `${pct.toFixed(0)}%`;
        }
        if (els.rebootList) {
          els.rebootList.innerHTML = ownBots.slice(0, 4).map((b, i) => {
            const hpPct = b.maxHp > 0 ? Math.round((b.hp / b.maxHp) * 100) : 0;
            const chip = b.activeChipLabel ?? 'C_IN_RANGE -> A_FIRE';
            return `<button type="button" class="tw-reboot-card" data-reboot-idx="${i}" ${b.hp <= 0 ? 'disabled' : ''}>
              <strong>[${i + 1}] ${b.name}</strong>
              <div>${renderSegmentedBar(hpPct, 8)} ${Math.round(b.hp)} HP</div>
              <small>${chip} · Uplink 1.5s</small>
            </button>`;
          }).join('');
        }
      } else {
        els.rebootOverlay.hidden = true;
      }
    }

    // Alarm-Jump prompt
    if (els.alertPrompt) {
      if (slotState?.alertOffer) {
        els.alertPrompt.hidden = false;
        els.alertPrompt.textContent = `[LEERTASTE] Alarm-Uplink -> ${slotState.alertOffer.botName} (${slotState.alertOffer.reason})`;
      } else {
        els.alertPrompt.hidden = true;
      }
    }

    // Pedestal interact bar
    if (els.interactWrap) {
      if (feedback.interacting) {
        els.interactWrap.hidden = false;
        if (els.interactFill) els.interactFill.style.width = `${Math.round((feedback.interactProgress ?? 0) * 100)}%`;
      } else {
        els.interactWrap.hidden = true;
      }
    }

    // Toast (command ack / Prio-5 emergency refusal / hit-cancel)
    if (els.toast) {
      if (slotState?.commandToast?.text) {
        els.toast.hidden = false;
        els.toast.textContent = slotState.commandToast.text;
      } else {
        els.toast.hidden = true;
      }
    }

    // Eject mode button text
    if (els.btnEjectToggle && typeof ctx.emergencyEject === 'boolean') {
      els.btnEjectToggle.textContent = ctx.emergencyEject ? 'Eject: 0.8s' : 'Re-Boot: 1.0s';
    }

    // Stats-Console table
    if (statsOpen && els.statsBody) {
      const fired = weaponStats.shotsFired ?? 0;
      const hit = weaponStats.shotsHit ?? 0;
      const acc = fired > 0 ? ((hit / fired) * 100).toFixed(1) : '0.0';
      const rows = allBots.map((b) => {
        const pos = `${Math.round(b.x ?? 0)},${Math.round(b.z ?? 0)}`;
        const status = b.directCommand?.type ?? (b.activeChipLabel || (b.isPlayerControlled ? 'SPIELER' : 'AUTO'));
        return `<tr><td>${b.name}</td><td>${b.team.replace('TEAM_', '')}</td><td>${pos}</td><td>${Math.round(b.hp)}/${b.maxHp}</td><td>${b.activeWeaponId ?? '-'}</td><td>${status}</td></tr>`;
      }).join('');
      els.statsBody.innerHTML = `
        <div class="tw-sc-grid">
          <div><span>FPS / Frame</span><strong>${fps.toFixed(1)} (${lastFrameMs.toFixed(1)} ms)</strong></div>
          <div><span>Draw Calls / Tris</span><strong>${renderStats.drawCalls ?? 0} / ${renderStats.triangles ?? 0}</strong></div>
          <div><span>Chunks (16x16)</span><strong>${renderStats.visibleChunks ?? 0} / ${renderStats.totalChunks ?? 0}</strong></div>
          <div><span>Decals / Debris</span><strong>${renderStats.activeDecals ?? 0} / ${renderStats.activeDebris ?? 0}</strong></div>
          <div><span>Voxel-DDA / Prefilter</span><strong>${weaponStats.raycastCount ?? 0} (${prefilterSavingsPct}% gespart)</strong></div>
          <div><span>Treffer / Genauigkeit</span><strong>${hit}/${fired} (${acc}%)</strong></div>
          <div><span>DMG / Kills / Ricochet</span><strong>${weaponStats.damageDealt ?? 0} / ${weaponStats.kills ?? 0} / ${weaponStats.ricochetHits ?? 0}</strong></div>
          <div><span>Fenster / Kisten / Säulen</span><strong>${weaponStats.windowsShattered ?? 0} / ${weaponStats.cratesBroken ?? 0} / ${weaponStats.columnsConverted ?? 0}</strong></div>
          <div><span>Uplinks / Cancels / Ejects</span><strong>${slotState?.uplinkCount ?? 0} / ${slotState?.cancelCount ?? 0} / ${slotState?.ejectCount ?? 0}</strong></div>
          <div><span>WebGL2</span><strong>${renderStats.hasWebGL ? 'AKTIV' : 'FALLBACK'}</strong></div>
        </div>
        <table class="tw-sc-table">
          <thead><tr><th>Einheit</th><th>Team</th><th>Pos</th><th>HP</th><th>Waffe</th><th>Chip/Befehl</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      `;
    }
  }

  function init(ctx = {}) {
    if (typeof ctx.onAction === 'function') onAction = ctx.onAction;
    if (typeof ctx.statsOpen === 'boolean') statsOpen = ctx.statsOpen;
    bindUi();
    if (els.statsPanel) els.statsPanel.hidden = !statsOpen;
    return api;
  }

  function update(dt = 0, ctx = {}) {
    if (dt > 0) {
      fpsSamples += 1;
      fpsTime += dt;
      lastFrameMs = dt * 1000;
      refreshAccum += dt;
    }
    if (refreshAccum >= 0.12) {
      fps = fpsTime > 0 ? fpsSamples / fpsTime : 0;
      fpsSamples = 0;
      fpsTime = 0;
      refreshAccum = 0;
      renderHud(ctx);
    }
  }

  function exportState() {
    return { statsOpen, fps, lastFrameMs };
  }

  function importState(saved) {
    if (!saved || typeof saved !== 'object') return;
    if (typeof saved.statsOpen === 'boolean') toggleStatsConsole(saved.statsOpen);
  }

  function dispose() {
    if (typeof window !== 'undefined' && keyListener) {
      window.removeEventListener('keydown', keyListener);
      keyListener = null;
    }
    rootEl = null;
    onAction = null;
  }

  const api = {
    init,
    update,
    exportState,
    importState,
    dispose,
    toggleStatsConsole,
    isStatsOpen: () => statsOpen,
    renderNow: (ctx) => renderHud(ctx),
  };
  return api;
}

export const combatHud = createCombatHud();

export const init = (ctx) => combatHud.init(ctx);
export const update = (dt, ctx) => combatHud.update(dt, ctx);
export const exportState = () => combatHud.exportState();
export const importState = (s) => combatHud.importState(s);
export const dispose = () => combatHud.dispose();

export default combatHud;
