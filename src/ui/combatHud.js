/**
 * TACTICAL WARFARE (v1.9-ui) — Sci-Fi Honeycomb Combat HUD, Contrast Crosshair, Kill-Feed & Stats-Console
 * Source: docs/specs/03_SPEC_GAMEPLAY_POSSESSION.md §1, §3 & §4; 05A §10; 08 §10
 * Throttled DOM refreshes (~8 Hz + 18 Hz dirty-flag coalescing) with zero per-rAF layout thrashing.
 * Includes 6 SVG contrast crosshairs, <=0.10s hit-flash & hitmarker, 3-hex ammo cluster,
 * honeycomb formation HUD, tactical kill-feed (max 4 rows / 4.5s), sniper scope rangefinder,
 * uplink/eject/reboot overlays, alarm jump, command refusal toast, compact toolbar,
 * and toggleable Stats-Console (F3 / Backquote).
 */

import { AEGIS_SHIELD_CONFIG, CHASSIS_STATS, COMBAT_FEEDBACK_CONFIG, UI_THROTTLE_CONFIG } from '../config/balanceConfig.js';
import { getWeapon, WEAPONS_REGISTRY } from '../config/weaponsRegistry.js';
import { CORE_EVENTS } from '../core/eventBus.js';
import { state } from '../core/state.js';
import { P1_AVAILABLE_WEAPONS } from '../gameplay/weapons.js';
import { TILE } from '../world/arenaRegistry.js';
import { environmentSystem } from '../world/environmentSystem.js';
import {
  KILL_FEED_MAX_ENTRIES,
  KILL_FEED_TTL_SEC,
  renderCrosshairSvg,
  renderHexAmmoClusterSvg,
  renderHexFormationSvg,
  renderHitMarkerSvg,
  renderKillFeedRowHtml,
  resolveCrosshairPresetId,
} from './hudVisuals.js';
import { createMinimap } from './minimap.js';
import { createUiDirtyThrottle } from './uiDirtyThrottle.js';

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

function formatClockHHMM(hourVal = 12) {
  const hNorm = ((Number(hourVal) % 24) + 24) % 24;
  let hh = Math.floor(hNorm);
  let mm = Math.round((hNorm - hh) * 60);
  if (mm >= 60) {
    mm = 0;
    hh = (hh + 1) % 24;
  }
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

const SCENARIO_MODE_TITLES = Object.freeze({
  test_mode: 'TESTMODUS',
  solo_std: 'SOLO-RUN',
  solo_large: 'SOLO-RUN (GROSS)',
  squad_vs_squad: 'SQUAD VS SQUAD',
  mass_warfare: 'MASSENSCHLACHT',
  missions_coop: 'MISSION / KOOP',
  endless_siege: 'ENDLOS-BELAGERUNG',
  horde_bastion: 'HORDE-BASTION',
  endless_survival: 'ENDLOS-ÜBERLEBEN',
  online_lobby: 'ONLINE-PVP',
  league: 'LIGA',
  training_gen: 'TRAINING',
  training: 'TRAINING',
  custom_campaign: 'KAMPAGNE',
  bootcamp: 'BOOTCAMP',
});

export function formatScenarioModeTitle(session = null, isTestMode = false) {
  if (isTestMode || session?.mode === 'test_mode') return 'TESTMODUS';
  if (!session) return 'GEFECHT';
  const rawMode = String(session.subMode || session.mode || '').toLowerCase();
  let title = SCENARIO_MODE_TITLES[rawMode] ?? (session.mode ? String(session.mode).toUpperCase().replaceAll('_', ' ') : 'GEFECHT');
  if (session.format) title += ` · ${String(session.format).toUpperCase()}`;
  const wave = Number(session.wave ?? session.currentWave ?? 0);
  if (wave > 0) title += ` · W${wave}`;
  return title;
}

export function computeAliveTeamCounts(allBots = []) {
  const counts = {
    blue: { alive: 0, total: 0 },
    red: { alive: 0, total: 0 },
    gold: { alive: 0, total: 0 },
    neutral: { alive: 0, total: 0 },
  };
  for (let i = 0; i < (allBots?.length ?? 0); i += 1) {
    const b = allBots[i];
    if (!b) continue;
    const isAlive = b.hp > 0;
    let bucket = counts.blue;
    if (b.team === 'TEAM_RED') bucket = counts.red;
    else if (b.team === 'TEAM_GOLD') bucket = counts.gold;
    else if (b.team === 'NEUTRAL_HOSTILE' || b.team === 'NEUTRAL') bucket = counts.neutral;
    bucket.total += 1;
    if (isAlive) bucket.alive += 1;
  }
  return counts;
}

export function createCombatHud() {
  let rootEl = null;
  let statsOpen = false;
  let weaponWheelOpen = false;
  let envLeftCollapsed = false;
  let envRightCollapsed = false;
  let timeSliderDragging = false;
  let windSliderDragging = false;
  let lastCtx = {};
  let refreshAccum = 0;
  const hudThrottle = createUiDirtyThrottle({ targetHz: UI_THROTTLE_CONFIG.targetHz });
  let lastAliveKey = '';
  let lastCrosshairKey = '';
  let lastHitMarkerKind = '';
  let lastHexAmmoKey = '';
  let lastFormationKey = '';
  const killFeedEntries = [];
  let killFeedUnsubs = [];
  let killFeedSeq = 0;
  let fpsSamples = 0;
  let fpsTime = 0;
  let fps = 0;
  let lastFrameMs = 0;
  let onAction = null;
  let keyListener = null;
  let mouseListener = null;
  const hudRadar = createMinimap();

  // Cached element references
  const els = {};

  function pushKillFeedEntry(payload = {}) {
    killFeedSeq += 1;
    killFeedEntries.unshift({
      id: killFeedSeq,
      shooterId: payload.shooterId ?? null,
      shooterName: payload.shooterName ?? payload.shooterId ?? 'ARENA',
      shooterTeam: payload.shooterTeam ?? 'TEAM_BLUE',
      targetId: payload.targetId ?? null,
      targetName: payload.targetName ?? payload.targetId ?? 'BOT',
      targetTeam: payload.targetTeam ?? 'TEAM_RED',
      weaponId: payload.weaponId ?? 'KILL',
      isHeadshot: Boolean(payload.isHeadshot),
      isOverkill: Boolean(payload.isOverkill),
      age: 0,
      ttl: KILL_FEED_TTL_SEC,
    });
    if (killFeedEntries.length > KILL_FEED_MAX_ENTRIES) {
      killFeedEntries.length = KILL_FEED_MAX_ENTRIES;
    }
    hudThrottle.markDirty('killFeed', true);
  }

  function renderKillFeedDom() {
    if (!els.killFeed) return;
    if (killFeedEntries.length === 0) {
      els.killFeed.innerHTML = '';
      return;
    }
    els.killFeed.innerHTML = killFeedEntries
      .map((entry) => renderKillFeedRowHtml(entry, entry.age / Math.max(0.1, entry.ttl)))
      .join('');
  }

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

    els.killFeed = q('tw-kill-feed');
    if (!els.killFeed) {
      const kf = document.createElement('div');
      kf.id = 'tw-kill-feed';
      kf.className = 'tw-kill-feed';
      kf.setAttribute?.('aria-label', 'Taktik-Kill-Feed');
      rootEl.appendChild(kf);
      els.killFeed = kf;
    }

    // 1. Left-align ammo box (tw-hud-br), add 3-hex ammo cluster, #FF3D00 ammo bar & contextual pedestal hint
    els.hudBr = rootEl.querySelector('.tw-hud-br');
    if (els.hudBr) {
      els.hudBr.style.textAlign = 'left';
      if (!q('tw-hex-ammo-cluster')) {
        const cluster = document.createElement('div');
        cluster.id = 'tw-hex-ammo-cluster';
        cluster.className = 'tw-hex-ammo-cluster';
        cluster.innerHTML = `
          <div id="tw-hex-ammo-slot" class="tw-hex-ammo-slot"></div>
          <div id="tw-hex-weapon-slots" class="tw-hex-weapon-slots">
            <span class="tw-hex-slot-pill is-active" data-hex-slot="0">1</span>
            <span class="tw-hex-slot-pill" data-hex-slot="1">2</span>
            <span class="tw-hex-slot-pill" data-hex-slot="2">3</span>
          </div>
        `;
        els.hudBr.insertBefore(cluster, els.hudBr.firstChild ?? null);
        els.hexAmmoCluster = cluster;
        els.hexAmmoSlot = cluster.querySelector?.('#tw-hex-ammo-slot') ?? null;
        els.hexWeaponSlots = cluster.querySelector?.('#tw-hex-weapon-slots') ?? null;
      }
      if (els.weaponAmmo && !q('tw-ammo-bar')) {
        const bar = document.createElement('div');
        bar.id = 'tw-ammo-bar';
        bar.style.cssText = 'width:100%;height:5px;background:rgba(255,255,255,0.14);border-radius:2px;overflow:hidden;margin:3px 0 6px;';
        const fill = document.createElement('div');
        fill.id = 'tw-ammo-fill';
        fill.style.cssText = 'width:100%;height:100%;background:#FF3D00;transition:width 0.1s linear;';
        bar.appendChild(fill);
        els.weaponAmmo.insertAdjacentElement('afterend', bar);
        els.ammoBar = bar;
        els.ammoFill = fill;
      }
      if (!q('tw-cooldown-bar') && els.ammoBar) {
        const cdBar = document.createElement('div');
        cdBar.id = 'tw-cooldown-bar';
        cdBar.hidden = true;
        cdBar.style.cssText = 'width:100%;height:4px;background:rgba(255,255,255,0.12);border-radius:2px;overflow:hidden;margin:0 0 6px;';
        const cdFill = document.createElement('div');
        cdFill.id = 'tw-cooldown-fill';
        cdFill.style.cssText = 'width:100%;height:100%;background:#00e676;transition:width 0.04s linear;';
        cdBar.appendChild(cdFill);
        els.ammoBar.insertAdjacentElement('afterend', cdBar);
        els.cooldownBar = cdBar;
        els.cooldownFill = cdFill;
      }
      if (!q('tw-btn-weapon-wheel')) {
        const btn = document.createElement('button');
        btn.id = 'tw-btn-weapon-wheel';
        btn.type = 'button';
        btn.className = 'tw-btn';
        btn.hidden = true;
        btn.textContent = '[B] Waffen';
        btn.style.cssText = 'float:right;padding:2px 6px;font-size:10px;line-height:1.2;';
        btn.addEventListener('click', () => toggleWeaponWheel());
        els.hudBr.insertBefore(btn, els.hudBr.firstChild);
        els.btnWeaponWheel = btn;
      }
      const metaRow = els.hudBr.querySelector('.tw-wpn-meta');
      if (metaRow && !q('tw-pedestal-hint')) {
        const spans = Array.from(metaRow.querySelectorAll('span'));
        const pedSpan = spans.find((sp) => /pedestal/i.test(sp.textContent || ''));
        if (pedSpan) {
          const prev = pedSpan.previousSibling;
          if (prev && prev.nodeType === 3 && prev.textContent.includes('·')) {
            prev.textContent = prev.textContent.replace(/\s*·\s*$/, '');
          }
          pedSpan.id = 'tw-pedestal-hint';
          pedSpan.textContent = ' · [E] Pedestal';
          pedSpan.hidden = true;
          els.pedestalHint = pedSpan;
        }
      }
    }

    // 2. Compact Weapon Selection Wheel / Overlay (B or Middle-Click, plus HUD button in test mode)
    if (!q('tw-weapon-wheel')) {
      const wheel = document.createElement('div');
      wheel.id = 'tw-weapon-wheel';
      wheel.hidden = true;
      wheel.style.cssText = 'position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:rgba(9,14,22,0.52);pointer-events:auto;z-index:35;';
      wheel.innerHTML = `
        <div style="width:420px;max-width:calc(100vw - 24px);background:#05080d;border:1px solid #00d8ff;border-radius:6px;padding:10px 12px;box-shadow:0 8px 32px rgba(0,0,0,0.65);">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <strong style="color:#00d8ff;font-size:12px;letter-spacing:0.6px;">WAFFEN-AUSWAHL [B / MITTELKLICK]</strong>
            <button type="button" class="tw-btn" id="tw-wheel-close" style="padding:2px 8px;font-size:11px;">✕</button>
          </div>
          <div id="tw-weapon-wheel-grid" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;max-height:55vh;overflow-y:auto;"></div>
        </div>
      `;
      wheel.addEventListener('click', (e) => {
        if (e.target === wheel || e.target.id === 'tw-wheel-close') {
          toggleWeaponWheel(false);
          return;
        }
        const btn = e.target.closest?.('[data-wheel-weapon]');
        if (btn) {
          const wId = btn.getAttribute('data-wheel-weapon');
          if (wId) onAction?.('changeWeapon', wId);
          toggleWeaponWheel(false);
        }
      });
      rootEl.appendChild(wheel);
      els.weaponWheel = wheel;
      els.weaponWheelGrid = wheel.querySelector('#tw-weapon-wheel-grid');
    }

    if (!q('tw-sniper-scope')) {
      const scope = document.createElement('div');
      scope.id = 'tw-sniper-scope';
      scope.hidden = true;
      scope.style.cssText = 'position:fixed;inset:0;display:none;align-items:center;justify-content:center;pointer-events:none;z-index:22;';
      scope.innerHTML = `
        <div style="position:relative;width:min(76vh,76vw);height:min(76vh,76vw);border-radius:50%;box-shadow:0 0 0 9999px rgba(3,6,12,0.94), inset 0 0 36px rgba(0,0,0,0.85);border:2px solid rgba(0,216,255,0.7);">
          <div style="position:absolute;left:50%;top:0;bottom:0;width:1px;background:rgba(0,216,255,0.72);transform:translateX(-50%);"></div>
          <div style="position:absolute;top:50%;left:0;right:0;height:1px;background:rgba(0,216,255,0.72);transform:translateY(-50%);"></div>
          <div style="position:absolute;left:50%;top:50%;width:8px;height:8px;border-radius:50%;border:1.5px solid #ff3b5c;transform:translate(-50%,-50%);"></div>
          <div style="position:absolute;left:50%;top:50%;width:44%;height:9px;border-left:1px solid rgba(0,216,255,0.55);border-right:1px solid rgba(0,216,255,0.55);transform:translate(-50%,-50%);"></div>
          <div style="position:absolute;left:50%;top:50%;width:9px;height:44%;border-top:1px solid rgba(0,216,255,0.55);border-bottom:1px solid rgba(0,216,255,0.55);transform:translate(-50%,-50%);"></div>
          <div id="tw-sniper-scope-dist" class="tw-num tw-scope-rangefinder">DIST: --- m</div>
          <div id="tw-sniper-scope-label" class="tw-num" style="position:absolute;bottom:8%;left:50%;transform:translateX(-50%);font-size:11px;font-weight:700;color:#00d8ff;letter-spacing:1px;background:#05080d;border:1px solid rgba(0,216,255,0.5);padding:2px 8px;border-radius:3px;">ZIELFERNROHR // 3.6x [MAUSRAD: ZOOM]</div>
        </div>
      `;
      rootEl.appendChild(scope);
      els.sniperScope = scope;
      els.sniperScopeLabel = scope.querySelector('#tw-sniper-scope-label');
      els.sniperScopeDist = scope.querySelector('#tw-sniper-scope-dist');
    }

    if (!q('tw-drone-inspect-box')) {
      const box = document.createElement('div');
      box.id = 'tw-drone-inspect-box';
      box.hidden = true;
      box.style.cssText = 'position:fixed;left:50%;top:calc(50% + 26px);transform:translateX(-50%);min-width:210px;max-width:300px;background:#05080d;border:1px solid #00d8ff;border-left:3px solid #00d8ff;padding:6px 10px;font-size:11px;font-weight:700;color:#e6edf3;pointer-events:none;z-index:28;box-shadow:0 4px 16px rgba(0,0,0,0.6);';
      box.innerHTML = `
        <div id="tw-drone-inspect-title" style="color:#00d8ff;font-size:12px;font-weight:700;"></div>
        <div id="tw-drone-inspect-chip" style="color:#ffd600;margin-top:2px;"></div>
        <div id="tw-drone-inspect-stats" class="tw-num" style="color:#c9d1d9;font-size:10px;margin-top:2px;"></div>
      `;
      rootEl.appendChild(box);
      els.droneInspectBox = box;
      els.droneInspectTitle = box.querySelector('#tw-drone-inspect-title');
      els.droneInspectChip = box.querySelector('#tw-drone-inspect-chip');
      els.droneInspectStats = box.querySelector('#tw-drone-inspect-stats');
    }

    if (!q('tw-env-edit-banner')) {
      const banner = document.createElement('div');
      banner.id = 'tw-env-edit-banner';
      banner.hidden = true;
      banner.style.cssText = 'position:fixed;top:14px;left:50%;transform:translateX(-50%);background:#05080d;border:1px solid #ffd600;padding:5px 12px;font-size:11px;font-weight:700;color:#ffd600;z-index:30;pointer-events:none;letter-spacing:0.4px;';
      banner.textContent = 'UMWELT-BEARBEITUNG AKTIV · MAUS FREI · [ESC / F4] ZURÜCK INS SPIEL';
      rootEl.appendChild(banner);
      els.envEditBanner = banner;
    }

    // 2b. Phase 4 live crosshair range label (#16), damage direction arc & low-HP border (B1-B5)
    if (!q('tw-crosshair-range')) {
      const rangeTag = document.createElement('div');
      rangeTag.id = 'tw-crosshair-range';
      rangeTag.className = 'tw-crosshair-range';
      rangeTag.hidden = true;
      rootEl.appendChild(rangeTag);
      els.crosshairRange = rangeTag;
    }
    if (!q('tw-damage-dir')) {
      const dirEl = document.createElement('div');
      dirEl.id = 'tw-damage-dir';
      dirEl.className = 'tw-damage-dir';
      dirEl.hidden = true;
      dirEl.innerHTML = '<div class="tw-damage-dir-arc"></div>';
      rootEl.appendChild(dirEl);
      els.damageDir = dirEl;
    }
    if (!q('tw-low-hp-border')) {
      const lowHpEl = document.createElement('div');
      lowHpEl.id = 'tw-low-hp-border';
      lowHpEl.className = 'tw-low-hp-border';
      lowHpEl.hidden = true;
      rootEl.appendChild(lowHpEl);
      els.lowHpBorder = lowHpEl;
    }

    // 2c. Scenario alive bot counter (all combat modes, multi-team ready, opaque #05080d)
    if (!q('tw-test-alive-counter')) {
      const counter = document.createElement('div');
      counter.id = 'tw-test-alive-counter';
      counter.className = 'tw-alive-counter tw-num';
      counter.hidden = true;
      counter.style.cssText = 'position:fixed;top:52px;left:50%;transform:translateX(-50%);display:none;align-items:center;gap:10px;background:#05080d;pointer-events:none;z-index:26;';
      counter.innerHTML = '<span id="tw-alive-mode-title" style="color:#ffd600;">GEFECHT</span><span id="tw-test-alive-own" style="color:#00d8ff;">BLAU: 0/0</span><span style="color:#484f58;">|</span><span id="tw-test-alive-enemy" style="color:#ff4d6d;">ROT: 0/0</span><span id="tw-test-alive-gold" hidden style="color:#ffd600;">| GOLD: 0/0</span><span id="tw-test-alive-neutral" hidden style="color:#ff9100;">| NEUTRAL: 0/0</span>';
      rootEl.appendChild(counter);
      els.testAliveCounter = counter;
      els.aliveModeTitle = counter.querySelector('#tw-alive-mode-title');
      els.testAliveOwn = counter.querySelector('#tw-test-alive-own');
      els.testAliveEnemy = counter.querySelector('#tw-test-alive-enemy');
      els.testAliveGold = counter.querySelector('#tw-test-alive-gold');
      els.testAliveNeutral = counter.querySelector('#tw-test-alive-neutral');
    }

    // 2d. Compact Formation HUD indicator + mini formation dot diagram (docked above bot info in .tw-hud-bl)
    if (!q('tw-formation-hud')) {
      const fHud = document.createElement('div');
      fHud.id = 'tw-formation-hud';
      const hudBl = rootEl.querySelector?.('.tw-hud-bl');
      if (hudBl) {
        fHud.style.cssText = 'position:relative;left:auto;bottom:auto;width:100%;margin-bottom:2px;background:#05080d;border:1px solid rgba(0,216,255,0.45);border-left:3px solid #00d8ff;border-radius:4px;padding:6px 8px;font-size:10px;color:#e6edf3;pointer-events:none;box-shadow:0 4px 12px rgba(0,0,0,0.45);';
      } else {
        fHud.style.cssText = 'position:fixed;left:12px;bottom:240px;width:214px;background:#05080d;border:1px solid rgba(0,216,255,0.45);border-left:3px solid #00d8ff;border-radius:4px;padding:6px 8px;font-size:10px;color:#e6edf3;pointer-events:none;z-index:24;box-shadow:0 4px 12px rgba(0,0,0,0.45);';
      }
      fHud.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="min-width:0;">
            <div style="color:#8b949e;font-size:9px;letter-spacing:0.6px;">FORMATION</div>
            <div id="tw-formation-label" style="color:#00d8ff;font-size:11px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">FREI (AUTO)</div>
          </div>
          <svg id="tw-formation-svg" viewBox="0 0 68 68" width="68" height="68" style="flex-shrink:0;background:rgba(56,189,248,0.06);border:1px solid rgba(56,189,248,0.28);border-radius:4px;"></svg>
        </div>
        <div style="color:#8b949e;font-size:9px;margin-top:4px;letter-spacing:0.2px;">[X] Halbkreis · [H] Schutz · [Q] Halten · [G] Rückzug</div>
      `;
      if (hudBl && typeof hudBl.prepend === 'function') {
        hudBl.prepend(fHud);
      } else if (hudBl) {
        hudBl.insertBefore(fHud, hudBl.firstChild ?? null);
      } else {
        rootEl.appendChild(fHud);
      }
      els.formationHud = fHud;
      els.formationLabel = fHud.querySelector('#tw-formation-label');
      els.formationSvg = fHud.querySelector('#tw-formation-svg');
    }

    // 3. Test-mode exclusive left & right collapsible Environment Control Sidebars
    if (!q('tw-env-left')) {
      const left = document.createElement('aside');
      left.id = 'tw-env-left';
      left.hidden = true;
      left.style.cssText = 'position:fixed;left:12px;top:132px;width:228px;background:#05080d;border:1px solid rgba(0,216,255,0.5);border-left:3px solid #00d8ff;padding:6px 8px;font-size:11px;color:#e6edf3;pointer-events:auto;z-index:26;';
      left.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <strong style="color:#00d8ff;font-size:10px;letter-spacing:0.6px;">UMWELT: ZEIT &amp; SAISON [F4]</strong>
          <button type="button" class="tw-btn" id="tw-env-left-toggle" style="padding:1px 6px;font-size:10px;">−</button>
        </div>
        <div id="tw-env-left-body" style="margin-top:6px;display:flex;flex-direction:column;gap:6px;">
          <div style="display:flex;align-items:center;gap:6px;">
            <input type="range" id="tw-env-time-slider" min="0" max="24" step="0.25" value="12" style="flex:1;accent-color:#00d8ff;" aria-label="Uhrzeit" />
            <span id="tw-env-clock-val" class="tw-num" style="font-weight:700;color:#ffd600;min-width:40px;text-align:right;">12:00</span>
          </div>
          <button type="button" class="tw-btn" id="tw-env-timeflow-btn" style="width:100%;font-size:10px;">Zeitfluss: STATISCH</button>
          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;" id="tw-env-season-btns">
            <button type="button" class="tw-btn" data-env-season="SUMMER" style="font-size:10px;">Sommer</button>
            <button type="button" class="tw-btn" data-env-season="AUTUMN" style="font-size:10px;">Herbst</button>
            <button type="button" class="tw-btn" data-env-season="WINTER" style="font-size:10px;">Winter</button>
            <button type="button" class="tw-btn" data-env-season="INDUSTRIAL" style="font-size:10px;">Armeeblau</button>
          </div>
        </div>
      `;
      rootEl.appendChild(left);
      els.envLeft = left;
      els.envLeftBody = left.querySelector('#tw-env-left-body');
      els.envLeftToggle = left.querySelector('#tw-env-left-toggle');
      els.envTimeSlider = left.querySelector('#tw-env-time-slider');
      els.envClockVal = left.querySelector('#tw-env-clock-val');
      els.envTimeFlowBtn = left.querySelector('#tw-env-timeflow-btn');

      els.envLeftToggle?.addEventListener('click', () => {
        envLeftCollapsed = !envLeftCollapsed;
        if (els.envLeftBody) els.envLeftBody.style.display = envLeftCollapsed ? 'none' : 'flex';
        if (els.envLeftToggle) els.envLeftToggle.textContent = envLeftCollapsed ? '+' : '−';
      });
      els.envTimeSlider?.addEventListener('mousedown', () => { timeSliderDragging = true; });
      els.envTimeSlider?.addEventListener('mouseup', () => { timeSliderDragging = false; });
      els.envTimeSlider?.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        if (els.envClockVal) els.envClockVal.textContent = formatClockHHMM(val);
        onAction?.('envSetTime', val);
      });
      els.envTimeSlider?.addEventListener('change', (e) => {
        timeSliderDragging = false;
        onAction?.('envSetTime', parseFloat(e.target.value));
      });
      els.envTimeFlowBtn?.addEventListener('click', () => onAction?.('envToggleTimeFlow'));
      left.addEventListener('click', (e) => {
        const sBtn = e.target.closest?.('[data-env-season]');
        if (sBtn) onAction?.('envSetSeason', sBtn.getAttribute('data-env-season'));
      });
    }

    if (!q('tw-env-right')) {
      const right = document.createElement('aside');
      right.id = 'tw-env-right';
      right.hidden = true;
      right.style.cssText = 'position:fixed;right:12px;top:226px;width:228px;background:#05080d;border:1px solid rgba(255,214,0,0.5);border-right:3px solid #ffd600;padding:6px 8px;font-size:11px;color:#e6edf3;pointer-events:auto;z-index:26;';
      right.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <strong style="color:#ffd600;font-size:10px;letter-spacing:0.6px;">UMWELT: WETTER &amp; EVENTS</strong>
          <button type="button" class="tw-btn" id="tw-env-right-toggle" style="padding:1px 6px;font-size:10px;">−</button>
        </div>
        <div id="tw-env-right-body" style="margin-top:6px;display:flex;flex-direction:column;gap:6px;">
          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;" id="tw-env-weather-btns">
            <button type="button" class="tw-btn" data-env-weather="CLEAR" style="font-size:10px;">Klar</button>
            <button type="button" class="tw-btn" data-env-weather="RAIN_LIGHT" style="font-size:10px;">Leichter Regen</button>
            <button type="button" class="tw-btn" data-env-weather="RAIN_HEAVY" style="font-size:10px;">Starkregen</button>
            <button type="button" class="tw-btn" data-env-weather="DENSE_FOG" style="font-size:10px;">Nebel</button>
            <button type="button" class="tw-btn" data-env-weather="SANDSTORM" style="font-size:10px;">Sandsturm</button>
            <button type="button" class="tw-btn" data-env-weather="BLIZZARD" style="font-size:10px;">Schneesturm</button>
            <button type="button" class="tw-btn" data-env-weather="ION_STORM" style="font-size:10px;grid-column:span 2;">Ionensturm</button>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <span style="font-size:10px;color:#8b949e;">Wind</span>
            <input type="range" id="tw-env-wind-slider" min="0" max="12" step="0.5" value="1.5" style="flex:1;accent-color:#ffd600;" aria-label="Windstärke" />
            <span id="tw-env-wind-val" class="tw-num" style="font-size:10px;min-width:42px;text-align:right;">1.5 m/s</span>
          </div>
          <button type="button" class="tw-btn" id="tw-env-wind-auto" style="font-size:10px;border-color:#00d8ff;background:rgba(0,216,255,0.18);">[AUTO-WIND / BÖEN]: AN</button>
          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;">
            <button type="button" class="tw-btn" data-env-event="EARTHQUAKE" style="font-size:10px;">Erdbeben</button>
            <button type="button" class="tw-btn" data-env-event="THERMAL_VENT" style="font-size:10px;">Thermalschlot</button>
            <button type="button" class="tw-btn" data-env-event="GROUND_SURGE" style="font-size:10px;">EMP-Welle</button>
            <button type="button" class="tw-btn" data-env-event="SINKHOLE_MUD" style="font-size:10px;">Schlammloch</button>
            <button type="button" class="tw-btn" data-env-event="AIRSTRIKE_RUN" style="font-size:10px;">Luftschlag</button>
            <button type="button" class="tw-btn" data-env-event="EMP_BOMBING" style="font-size:10px;">EMP-Bombe</button>
            <button type="button" class="tw-btn" data-env-event="SUPPLY_DROP" style="font-size:10px;">Nachschub</button>
            <button type="button" class="tw-btn" data-env-event="FLARE_DROP" style="font-size:10px;">Leuchtkugel</button>
            <button type="button" class="tw-btn" data-env-event="ROGUE_REINFORCEMENT" style="font-size:10px;grid-column:span 2;">Rogue-Abwurf</button>
          </div>
        </div>
      `;
      rootEl.appendChild(right);
      els.envRight = right;
      els.envRightBody = right.querySelector('#tw-env-right-body');
      els.envRightToggle = right.querySelector('#tw-env-right-toggle');
      els.envWindSlider = right.querySelector('#tw-env-wind-slider');
      els.envWindVal = right.querySelector('#tw-env-wind-val');
      els.envWindAutoBtn = right.querySelector('#tw-env-wind-auto');

      els.envRightToggle?.addEventListener('click', () => {
        envRightCollapsed = !envRightCollapsed;
        if (els.envRightBody) els.envRightBody.style.display = envRightCollapsed ? 'none' : 'flex';
        if (els.envRightToggle) els.envRightToggle.textContent = envRightCollapsed ? '+' : '−';
      });
      els.envWindAutoBtn?.addEventListener('click', () => {
        const cur = environmentSystem.getWindVec?.() ?? { dynamic: true };
        environmentSystem.setWindDynamic?.(!cur.dynamic);
      });
      els.envWindSlider?.addEventListener('mousedown', () => { windSliderDragging = true; });
      els.envWindSlider?.addEventListener('mouseup', () => { windSliderDragging = false; });
      els.envWindSlider?.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        environmentSystem.setWindDynamic?.(false);
        if (els.envWindVal) els.envWindVal.textContent = `${val.toFixed(1)} m/s`;
        onAction?.('envSetWind', val);
      });
      els.envWindSlider?.addEventListener('change', (e) => {
        windSliderDragging = false;
        environmentSystem.setWindDynamic?.(false);
        onAction?.('envSetWind', parseFloat(e.target.value));
      });
      right.addEventListener('click', (e) => {
        const wBtn = e.target.closest?.('[data-env-weather]');
        if (wBtn) {
          onAction?.('envSetWeather', wBtn.getAttribute('data-env-weather'));
          return;
        }
        const evBtn = e.target.closest?.('[data-env-event]');
        if (evBtn) {
          const evType = evBtn.getAttribute('data-env-event');
          if (evType === 'THERMAL_VENT' || evType === 'SINKHOLE_MUD') {
            const tx = lastCtx.activeBot?.x ?? lastCtx.dronePose?.x ?? (lastCtx.arena?.width ?? 40) * 0.5;
            const tz = lastCtx.activeBot?.z ?? lastCtx.dronePose?.z ?? (lastCtx.arena?.height ?? 40) * 0.5;
            environmentSystem.triggerGroundEvent?.(evType, { x: tx, z: tz });
          } else {
            onAction?.('envTriggerEvent', evType);
          }
        }
      });
    }

    if (!q('tw-wind-compass')) {
      const wc = document.createElement('div');
      wc.id = 'tw-wind-compass';
      wc.style.cssText = 'position:fixed;right:12px;top:186px;display:flex;align-items:center;gap:6px;background:#05080d;border:1px solid #30363d;padding:4px 8px;font-size:11px;color:#e6edf3;pointer-events:none;z-index:24;';
      wc.innerHTML = `
        <span style="font-size:10px;color:#8b949e;">WIND</span>
        <span id="tw-wind-arrow" style="display:inline-block;font-size:14px;color:#00d8ff;transform:rotate(0deg);transition:transform 0.15s linear;">➤</span>
        <span id="tw-wind-speed" class="tw-num" style="font-size:10px;">1.2 m/s</span>
      `;
      rootEl.appendChild(wc);
      els.windCompass = wc;
      els.windArrow = wc.querySelector('#tw-wind-arrow');
      els.windSpeed = wc.querySelector('#tw-wind-speed');
    }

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
      const tag = (evt.target?.tagName || '').toUpperCase();
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (evt.code === 'F3' || evt.code === 'Backquote') {
        evt.preventDefault();
        toggleStatsConsole();
        return;
      }
      if (!inInput && rootEl && !rootEl.hidden && evt.code === 'KeyB' && !evt.ctrlKey && !evt.metaKey && !evt.altKey && !evt.repeat) {
        evt.preventDefault();
        toggleWeaponWheel();
        return;
      }
      if (weaponWheelOpen && evt.code === 'Escape') {
        evt.preventDefault();
        toggleWeaponWheel(false);
      }
    };
    window.addEventListener('keydown', keyListener);

    mouseListener = (evt) => {
      if (evt.button !== 1) return;
      const tag = (evt.target?.tagName || '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (rootEl && !rootEl.hidden) {
        evt.preventDefault?.();
        toggleWeaponWheel();
      }
    };
    window.addEventListener('mousedown', mouseListener);
    window.addEventListener('auxclick', (evt) => {
      if (evt.button === 1 && rootEl && !rootEl.hidden) evt.preventDefault?.();
    });
  }

  function renderWeaponWheel() {
    if (!els.weaponWheelGrid) return;
    const activeBot = lastCtx.activeBot ?? null;
    const isTestMode = Boolean(lastCtx.isTestMode);
    const meta = state.getSlice?.('meta');
    const match = state.getSlice?.('match');
    const allowAll = Boolean(
      isTestMode && (lastCtx.feedback?.testAllWeapons || meta?.runState?.testAllWeapons || meta?.devOverride?.testAllWeapons || match?.testAllWeapons),
    );
    const isDroneChassis = activeBot?.chassisId === 'spotter_drone' || activeBot?.chassisId === 'interceptor_drone' || activeBot?.chassisId === 'cargo_drone' || activeBot?.chassisId === 'CARGO_DRONE';
    const chassisList = CHASSIS_STATS[activeBot?.chassisId]?.defaultWeapons;
    const baseList = Array.isArray(chassisList) && chassisList.length > 0
      ? (isDroneChassis ? [...new Set(chassisList)] : [...new Set([...chassisList, 'CLUB'])])
      : (activeBot?.weaponLoadout?.length
        ? (isDroneChassis ? activeBot.weaponLoadout.filter((id) => id !== 'CLUB') : activeBot.weaponLoadout)
        : (isDroneChassis ? ['POINT_DEFENSE_LASER'] : ['PISTOL', 'CLUB']));
    const list = allowAll
      ? Object.keys(WEAPONS_REGISTRY).filter((id) => id !== 'EMERGENCY_PISTOL')
      : (baseList.length > 0 ? baseList : (isDroneChassis ? ['POINT_DEFENSE_LASER'] : ['PISTOL', 'CLUB']));
    const activeId = activeBot?.activeWeaponId ?? '';
    els.weaponWheelGrid.innerHTML = list.map((wId) => {
      const def = getWeapon(wId);
      const st = activeBot?.weaponStates?.[wId];
      const isCur = wId === activeId;
      const ammoTxt = def?.infiniteAmmo || !Number.isFinite(def?.magSize)
        ? '∞'
        : st ? `${st.mag ?? 0}/${st.reserve ?? 0}` : `${def?.magSize ?? '-'}`;
      return `<button type="button" class="tw-btn" data-wheel-weapon="${wId}" style="text-align:left;padding:6px 8px;display:flex;flex-direction:column;gap:2px;border-color:${isCur ? '#00d8ff' : 'rgba(255,255,255,0.22)'};background:${isCur ? 'linear-gradient(135deg, rgba(0,216,255,0.22), rgba(0,216,255,0.08)), #05080d' : '#05080d'};">
        <strong style="font-size:11px;color:${isCur ? '#00d8ff' : '#e6edf3'};">${def?.name ?? wId}</strong>
        <span style="font-size:10px;color:#8b949e;">DMG ${def?.damage ?? '-'} · ${def?.range ?? '-'}m · ${ammoTxt}</span>
      </button>`;
    }).join('');
  }

  function toggleWeaponWheel(forceState) {
    weaponWheelOpen = typeof forceState === 'boolean' ? forceState : !weaponWheelOpen;
    if (weaponWheelOpen) renderWeaponWheel();
    if (els.weaponWheel) {
      els.weaponWheel.hidden = !weaponWheelOpen;
      els.weaponWheel.style.display = weaponWheelOpen ? 'flex' : 'none';
    }
    onAction?.('weaponWheelToggled', weaponWheelOpen);
    return weaponWheelOpen;
  }

  function toggleStatsConsole(forceState) {
    statsOpen = typeof forceState === 'boolean' ? forceState : !statsOpen;
    if (els.statsPanel) els.statsPanel.hidden = !statsOpen;
    return statsOpen;
  }

  function isNearInteractivePedestal(bot, arena) {
    if (!bot || !arena?.grid) return false;
    const bx = Math.floor(bot.x);
    const bz = Math.floor(bot.z);
    for (let dz = -3; dz <= 3; dz += 1) {
      for (let dx = -3; dx <= 3; dx += 1) {
        const gx = bx + dx;
        const gz = bz + dz;
        if (gz < 0 || gz >= arena.height || gx < 0 || gx >= arena.width) continue;
        const tile = arena.grid[gz][gx];
        if (tile === TILE.PEDESTAL || (TILE.SWITCH !== undefined && tile === TILE.SWITCH)) {
          if (Math.hypot(bot.x - (gx + 0.5), bot.z - (gz + 0.5)) < 2.5) {
            return true;
          }
        }
      }
    }
    return false;
  }

  function renderHud(ctx, dt = 0.12) {
    if (!rootEl) return;
    lastCtx = ctx;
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
    const isTestMode = Boolean(ctx.isTestMode);

    const flushDt = Number.isFinite(dt) && dt > 0 ? dt : 0.12;

    // Hit-Flash vignette (<=0.10s)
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

    // Dynamic crosshair spread, circular sniper scope & digital rangefinder
    const isScoped = Boolean(feedback.sniperScoped) && !isDrone;
    if (els.sniperScope) {
      els.sniperScope.hidden = !isScoped;
      els.sniperScope.style.display = isScoped ? 'flex' : 'none';
      if (isScoped && els.sniperScopeLabel) {
        const z = Number(feedback.sniperScopeZoom ?? 3.6).toFixed(1);
        els.sniperScopeLabel.textContent = `ZIELFERNROHR // ${z}x [MAUSRAD: ZOOM]`;
      }
      if (isScoped && els.sniperScopeDist) {
        const tgt = feedback.crosshairTarget ?? null;
        if (tgt && tgt.targetId && Number.isFinite(tgt.distanceM)) {
          els.sniperScopeDist.textContent = `ZIEL: ${tgt.distanceM.toFixed(1)} m`;
          els.sniperScopeDist.style.color = tgt.state === 'out_of_range' ? '#FFD600' : '#FF1744';
        } else if (tgt && Number.isFinite(tgt.rangefinderM)) {
          els.sniperScopeDist.textContent = `DIST: ${tgt.rangefinderM.toFixed(1)} m`;
          els.sniperScopeDist.style.color = '#39FF14';
        } else {
          els.sniperScopeDist.textContent = 'DIST: --- m';
          els.sniperScopeDist.style.color = '#39FF14';
        }
      }
    }

    // Kill-feed aging (fade window <=0.9s & auto-expire at 4.5s)
    if (killFeedEntries.length > 0) {
      let kfDirty = false;
      for (let i = killFeedEntries.length - 1; i >= 0; i -= 1) {
        const entry = killFeedEntries[i];
        const prevRem = entry.ttl - entry.age;
        entry.age += flushDt;
        const rem = entry.ttl - entry.age;
        if (rem <= 0) {
          killFeedEntries.splice(i, 1);
          kfDirty = true;
        } else if (rem <= 0.9 || prevRem <= 0.9) {
          kfDirty = true;
        }
      }
      if (kfDirty) hudThrottle.markDirty('killFeed', true);
    }

    // Scenario alive bot counter (all combat modes, multi-team ready, throttled via hudThrottle)
    if (els.testAliveCounter) {
      const showAlive = Boolean(ctx.isTestMode || ctx.activeSession || allBots.length > 0);
      els.testAliveCounter.hidden = !showAlive;
      els.testAliveCounter.style.display = showAlive ? 'flex' : 'none';
      if (showAlive) {
        const counts = computeAliveTeamCounts(allBots);
        const modeTitle = formatScenarioModeTitle(ctx.activeSession, isTestMode);
        const aliveKey = `${modeTitle}|${counts.blue.alive}/${counts.blue.total}|${counts.red.alive}/${counts.red.total}|${counts.gold.alive}/${counts.gold.total}|${counts.neutral.alive}/${counts.neutral.total}`;
        if (aliveKey !== lastAliveKey) {
          hudThrottle.markDirty('alive', { counts, modeTitle, aliveKey });
        }
      }
    }
    hudThrottle.flush(flushDt, {
      alive: ({ counts: c, modeTitle: mt, aliveKey: ak }) => {
        lastAliveKey = ak;
        if (els.aliveModeTitle) els.aliveModeTitle.textContent = mt;
        if (els.testAliveOwn) els.testAliveOwn.textContent = `BLAU: ${c.blue.alive}/${c.blue.total}`;
        if (els.testAliveEnemy) els.testAliveEnemy.textContent = `ROT: ${c.red.alive}/${c.red.total}`;
        if (els.testAliveGold) {
          els.testAliveGold.hidden = c.gold.total === 0;
          els.testAliveGold.textContent = `| GOLD: ${c.gold.alive}/${c.gold.total}`;
        }
        if (els.testAliveNeutral) {
          els.testAliveNeutral.hidden = c.neutral.total === 0;
          els.testAliveNeutral.textContent = `| NEUTRAL: ${c.neutral.alive}/${c.neutral.total}`;
        }
      },
      killFeed: () => renderKillFeedDom(),
    });

    // Compact Formation HUD label + 68x68 honeycomb diagram (hex markers only)
    if (els.formationHud) {
      let formState = ctx.formation ?? null;
      if (!formState) {
        const mates = (ctx.ownBots ?? []).filter((b) => b && b.hp > 0 && b.id !== activeBot?.id);
        const top = mates.find((m) => m.directCommand?.type)?.directCommand?.type ?? 'AUTO';
        const fallbackLabels = {
          AUTO: 'FREI (AUTO)',
          FOLLOW: 'HALBKREIS [X]',
          COVER_ME: 'SCHUTZ [H]',
          WAIT: 'HALTEN [Q]',
          RETREAT: 'RÜCKZUG [G]',
        };
        formState = { mode: top, label: fallbackLabels[top] ?? top };
      }
      if (els.formationLabel) els.formationLabel.textContent = formState.label ?? 'FREI (AUTO)';
      if (els.formationSvg) {
        const mode = formState.mode ?? 'AUTO';
        const ownLivingCount = ownBots.filter((b) => b && b.hp > 0 && b.id !== activeBot?.id).length;
        const fKey = `${mode}|${ownLivingCount}`;
        if (fKey !== lastFormationKey) {
          lastFormationKey = fKey;
          els.formationSvg.innerHTML = renderHexFormationSvg(mode, ownLivingCount);
        }
      }
    }
    if (els.crosshair) {
      els.crosshair.hidden = isScoped;
      const bloom = isDrone ? 10 : Math.round((activeBot?.spreadBloom ?? 0) * 180 + 6);
      els.crosshair.style.setProperty('--spread', `${bloom}px`);
      els.crosshair.classList.toggle('is-drone', isDrone);
      const tgtState = !isDrone ? (feedback.crosshairTarget?.state ?? 'none') : 'none';
      els.crosshair.classList.toggle('is-target-in-range', tgtState === 'in_range');
      els.crosshair.classList.toggle('is-target-out-of-range', tgtState === 'out_of_range');
      els.crosshair.classList.toggle('is-target-destructible', tgtState === 'destructible');
      const chColors = COMBAT_FEEDBACK_CONFIG.crosshairColors ?? {};
      const neutralColor = ctx.userSettings?.graphics?.crosshairNeutralColor || chColors.neutral || '#39FF14';
      const activeColor = tgtState === 'in_range'
        ? (chColors.in_range || '#FF1744')
        : tgtState === 'out_of_range'
          ? (chColors.out_of_range || '#FFD600')
          : tgtState === 'destructible'
            ? (chColors.destructible || '#FF6D00')
            : neutralColor;
      const presetId = resolveCrosshairPresetId(activeBot?.chassisId ?? '', activeBot?.activeWeaponId ?? weaponDef?.id ?? '', isDrone);
      const clampedSpread = Math.max(4, Math.min(11, bloom));
      const chKey = `${presetId}|${activeColor}|${clampedSpread}`;
      if (chKey !== lastCrosshairKey) {
        lastCrosshairKey = chKey;
        els.crosshair.innerHTML = renderCrosshairSvg(presetId, {
          color: activeColor,
          spreadPx: clampedSpread,
          tankMouseColor: chColors.tankMouse,
          tankBarrelColor: chColors.tankBarrel,
        });
      }
    }
    if (els.crosshairRange) {
      const tgt = !isDrone && !isScoped ? feedback.crosshairTarget : null;
      if (tgt && tgt.state === 'out_of_range') {
        els.crosshairRange.hidden = false;
        els.crosshairRange.textContent = `AUSSER REICHWEITE · ${Math.round(tgt.distanceM ?? 0)}m`;
      } else {
        els.crosshairRange.hidden = true;
      }
    }
    if (els.hitMarker) {
      const hmKind = feedback.hitMarkerKind ?? 'hit';
      els.hitMarker.style.opacity = !isDrone && feedback.hitMarkerActive ? '1' : '0';
      els.hitMarker.classList.toggle('is-hit', hmKind === 'hit');
      els.hitMarker.classList.toggle('is-out-of-range', hmKind === 'out_of_range');
      els.hitMarker.classList.toggle('is-shield', hmKind === 'shield');
      els.hitMarker.classList.toggle('is-crit', hmKind === 'crit');
      els.hitMarker.classList.toggle('is-kill', hmKind === 'kill');
      els.hitMarker.classList.toggle('is-miss', hmKind === 'miss');
      if (hmKind !== lastHitMarkerKind) {
        lastHitMarkerKind = hmKind;
        els.hitMarker.innerHTML = renderHitMarkerSvg(hmKind);
      }
    }
    if (els.damageDir) {
      const dirRatio = Number(feedback.damageDirRatio ?? 0);
      if (!isDrone && dirRatio > 0.02) {
        els.damageDir.hidden = false;
        els.damageDir.style.opacity = dirRatio.toFixed(2);
        els.damageDir.style.transform = `translate(-50%, -50%) rotate(${Number(feedback.damageDirAngleDeg ?? 0).toFixed(1)}deg)`;
      } else {
        els.damageDir.hidden = true;
      }
    }
    if (els.lowHpBorder) {
      els.lowHpBorder.hidden = isDrone || !feedback.lowHp;
    }

    if (els.pointerHint) {
      els.pointerHint.hidden = Boolean(feedback.pointerLocked);
      els.pointerHint.textContent = isDrone
        ? 'DROHNEN-MODUS: Klick für Maus-Steuerung · Linksklick / W = Flug zum Zielkreuz · Rechtsklick / S = Zurück · [SPACE] Einfrieren · [C] Einsteigen · [T] Top-Down'
        : 'Klick für PointerLock · WASD · [C] Leitstand/Drohne · [T] Top-Down · [J] Uplink · Q/X/H/G & F+1..8 Befehle · MMB Ping/Radial';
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
        if (activeBot.chassisId === 'aegis') {
          const sMax = activeBot.aegisShieldMaxHp ?? AEGIS_SHIELD_CONFIG.maxHp;
          const sHp = Math.max(0, Math.round(activeBot.aegisShieldHp ?? sMax));
          const base = activeBot.aegisShieldBroken || sHp <= 0
            ? 'SCHILD: GEBROCHEN'
            : `SCHILD: ${sHp}/${sMax}`;
          els.activeShield.textContent = sHits > 0 ? `${base} ${'■'.repeat(sHits)}` : base;
        } else {
          els.activeShield.textContent = sHits > 0 ? `SCHILD: ${'■'.repeat(sHits)}` : 'SCHILD: —';
        }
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
      const dronePayload = isDrone && ctx.dronePose ? { ...ctx.dronePose, active: true } : null;
      hudRadar.render({ bots: allBots, activeBotId: activeBot?.id ?? '', drone: dronePayload });
    }

    // Weapon / Ammo / Red Ammo Progress Bar / Emergency Pistol fallback
    if (els.btnWeaponWheel) {
      els.btnWeaponWheel.hidden = !isTestMode || isDrone;
    }
    if (isDrone) {
      if (els.weaponName) els.weaponName.textContent = 'DROHNEN-STEUERUNG';
      if (els.weaponAmmo) els.weaponAmmo.textContent = 'LMB: BOT ÜBERNEHMEN · SPACE: PAUSE';
      if (els.ammoBar) els.ammoBar.hidden = true;
      if (els.cooldownBar) els.cooldownBar.hidden = true;
      if (els.weaponFallback) els.weaponFallback.hidden = true;
    } else {
      if (els.weaponName) els.weaponName.textContent = weaponDef?.name ?? '—';
      if (els.ammoBar) els.ammoBar.hidden = false;
      if (els.weaponAmmo) {
        if (weaponDef?.infiniteAmmo || !Number.isFinite(weaponDef?.magSize)) {
          els.weaponAmmo.textContent = '∞';
          if (els.ammoFill) els.ammoFill.style.width = '100%';
        } else if (weaponState?.reloadTimer > 0) {
          els.weaponAmmo.textContent = `NACHLADEN ${weaponState.reloadTimer.toFixed(1)}s`;
          if (els.ammoFill) {
            const pct = Math.max(0, Math.min(100, ((weaponState?.mag ?? 0) / Math.max(1, weaponDef.magSize)) * 100));
            els.ammoFill.style.width = `${pct.toFixed(1)}%`;
          }
        } else {
          els.weaponAmmo.textContent = `${weaponState?.mag ?? 0} / ${weaponState?.reserve ?? 0}`;
          if (els.ammoFill) {
            const pct = Math.max(0, Math.min(100, ((weaponState?.mag ?? 0) / Math.max(1, weaponDef.magSize)) * 100));
            els.ammoFill.style.width = `${pct.toFixed(1)}%`;
          }
        }
      }
      if (els.cooldownBar && els.cooldownFill) {
        const isFallback = Boolean(activeBot?.usingEmergencyPistol);
        const cdTotal = isFallback
          ? (weaponDef?.cooldownSec ?? 2.0)
          : (1 / Math.max(0.1, weaponDef?.fireRate ?? 10));
        if (weaponDef && cdTotal > 0.25) {
          const cdRem = Math.max(0, isFallback ? (activeBot?.emergencyCooldown ?? 0) : (weaponState?.cooldown ?? 0));
          const readyPct = Math.max(0, Math.min(100, (1 - cdRem / cdTotal) * 100));
          els.cooldownBar.hidden = false;
          els.cooldownFill.style.width = `${readyPct.toFixed(1)}%`;
          els.cooldownFill.style.background = cdRem > 0.01 ? '#ffd600' : '#00e676';
        } else {
          els.cooldownBar.hidden = true;
        }
      }
      if (els.weaponFallback) {
        els.weaponFallback.hidden = !activeBot?.usingEmergencyPistol;
      }
      const isLowAmmo = Boolean(feedback.lowAmmo) && !activeBot?.usingEmergencyPistol;
      els.weaponAmmo?.classList.toggle('is-low-ammo', isLowAmmo);
      els.ammoBar?.classList.toggle('is-low-ammo', isLowAmmo);
    }

    // 3-Hex Honeycomb Ammo Cluster (mag + 6-segment rim + reload sweep, reserve, slot 1-3)
    if (els.hexAmmoSlot) {
      const slotList = Array.isArray(activeBot?.weapons) && activeBot.weapons.length > 0
        ? activeBot.weapons
        : (activeBot?.weaponStates ? Object.keys(activeBot.weaponStates) : []);
      const foundIdx = slotList.indexOf(activeBot?.activeWeaponId ?? weaponDef?.id);
      const slotIndex = foundIdx >= 0 ? Math.min(3, foundIdx + 1) : 1;
      const isInf = Boolean(weaponDef?.infiniteAmmo || !Number.isFinite(weaponDef?.magSize));
      const magVal = weaponState?.mag ?? 0;
      const maxMagVal = isInf ? 1 : Math.max(1, weaponDef?.magSize ?? 30);
      const resVal = weaponState?.reserve ?? 0;
      const reloadRem = Math.max(0, Number(weaponState?.reloadTimer ?? 0));
      const reloadDur = Math.max(0.2, Number(weaponDef?.reloadSec ?? weaponDef?.reloadTime ?? 1.5));
      const isLowHex = !isDrone && Boolean(feedback.lowAmmo) && !activeBot?.usingEmergencyPistol;
      const hexKey = `${isDrone ? 1 : 0}|${isInf ? 1 : 0}|${magVal}|${maxMagVal}|${resVal}|${reloadRem.toFixed(1)}|${reloadDur.toFixed(1)}|${isLowHex ? 1 : 0}|${slotIndex}`;
      if (hexKey !== lastHexAmmoKey) {
        lastHexAmmoKey = hexKey;
        els.hexAmmoSlot.innerHTML = renderHexAmmoClusterSvg({
          mag: magVal,
          maxMag: maxMagVal,
          reserve: resVal,
          infiniteAmmo: isInf,
          reloadTimer: reloadRem,
          reloadDuration: reloadDur,
          lowAmmo: isLowHex,
          isDrone,
          slotIndex,
        });
        if (els.hexWeaponSlots?.querySelectorAll) {
          els.hexWeaponSlots.querySelectorAll('[data-hex-slot]').forEach((pill) => {
            const pIdx = Number(pill.getAttribute('data-hex-slot')) + 1;
            pill.classList.toggle('is-active', !isDrone && pIdx === slotIndex);
          });
        }
      }
    }

    // Contextual Pedestal Hint (< 2.5m)
    if (els.pedestalHint) {
      els.pedestalHint.hidden = isDrone || !isNearInteractivePedestal(activeBot, ctx.arena);
    }

    // Drone Pause Crosshair Inspection (own bots only)
    if (els.droneInspectBox) {
      const insp = ctx.inspectedBot;
      if (insp) {
        els.droneInspectBox.hidden = false;
        if (els.droneInspectTitle) {
          els.droneInspectTitle.textContent = `${insp.name || insp.id} · ${String(insp.chassisId || '').toUpperCase()}`;
        }
        if (els.droneInspectChip) {
          els.droneInspectChip.textContent = insp.activeChipLabel ? `AKTIVER CHIP: ${insp.activeChipLabel}` : 'AKTIVER CHIP: P1 BEREIT';
        }
        if (els.droneInspectStats) {
          const hpPct = insp.maxHp > 0 ? Math.round((insp.hp / insp.maxHp) * 100) : 100;
          const ammoPct = Math.round((insp.ammoRatio ?? 1) * 100);
          els.droneInspectStats.textContent = `HP ${hpPct}% · MUN ${ammoPct}% · [LMB] ÜBERNEHMEN`;
        }
      } else {
        els.droneInspectBox.hidden = true;
      }
    }

    // Test-mode exclusive Environment Sidebars
    const envEditOpen = Boolean(ctx.envEditOpen && isTestMode);
    if (els.envEditBanner) els.envEditBanner.hidden = !envEditOpen;
    if (els.envLeft) {
      els.envLeft.hidden = !isTestMode;
      els.envLeft.style.boxShadow = envEditOpen ? '0 0 18px rgba(0,216,255,0.45)' : '';
    }
    if (els.envRight) {
      els.envRight.hidden = !isTestMode;
      els.envRight.style.boxShadow = envEditOpen ? '0 0 18px rgba(255,214,0,0.45)' : '';
    }
    if (isTestMode && ctx.envState) {
      const env = ctx.envState;
      const hr = Number(env.clockHour ?? 12);
      if (!timeSliderDragging && els.envTimeSlider) {
        els.envTimeSlider.value = String(hr);
      }
      if (els.envClockVal) {
        els.envClockVal.textContent = formatClockHHMM(hr);
      }
      if (els.envTimeFlowBtn) {
        const isStatic = (env.timeFlowPreset ?? 'STATIC') === 'STATIC';
        els.envTimeFlowBtn.textContent = isStatic ? 'Zeitfluss: STATISCH' : 'Zeitfluss: ZYKLUS (60x)';
        els.envTimeFlowBtn.style.borderColor = isStatic ? '' : '#00d8ff';
      }
      if (els.envLeft) {
        els.envLeft.querySelectorAll('[data-env-season]').forEach((btn) => {
          const active = btn.getAttribute('data-env-season') === env.season;
          btn.style.borderColor = active ? '#00d8ff' : '';
          btn.style.background = active ? 'rgba(0,216,255,0.18)' : '';
        });
      }
      if (els.envRight) {
        els.envRight.querySelectorAll('[data-env-weather]').forEach((btn) => {
          const active = btn.getAttribute('data-env-weather') === env.weather;
          btn.style.borderColor = active ? '#ffd600' : '';
          btn.style.background = active ? 'rgba(255,214,0,0.18)' : '';
        });
        const wSpeed = Number(env.windVec?.speed ?? 1.5);
        const wDyn = Boolean(env.windVec?.dynamic ?? true);
        if (!windSliderDragging && els.envWindSlider) {
          els.envWindSlider.value = String(wSpeed);
        }
        if (els.envWindVal) {
          els.envWindVal.textContent = `${wSpeed.toFixed(1)} m/s`;
        }
        if (els.envWindAutoBtn) {
          els.envWindAutoBtn.textContent = wDyn ? '[AUTO-WIND / BÖEN]: AN' : '[AUTO-WIND / BÖEN]: AUS';
          els.envWindAutoBtn.style.borderColor = wDyn ? '#00d8ff' : '';
          els.envWindAutoBtn.style.background = wDyn ? 'rgba(0,216,255,0.18)' : '';
        }
      }
    }

    // Live Wind Compass Arrow (always visible in combat)
    const liveWind = environmentSystem.getWindVec?.() ?? ctx.envState?.windVec;
    if (liveWind && els.windCompass) {
      const deg = Math.round(((liveWind.angleRad ?? 0) * 180) / Math.PI);
      if (els.windArrow) els.windArrow.style.transform = `rotate(${deg}deg)`;
      if (els.windSpeed) els.windSpeed.textContent = `${Number(liveWind.speed ?? 0).toFixed(1)} m/s`;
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
      els.squadStrip.innerHTML = ownBots.slice(0, 5).map((b, idx) => {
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
      } else if ((slotState?.uplinkCooldownTimer ?? 0) > 0) {
        els.uplinkWrap.hidden = false;
        const maxCd = Math.max(0.1, slotState.uplinkCooldownMax ?? 7.0);
        const p = Math.max(0, Math.min(1, slotState.uplinkCooldownTimer / maxCd));
        if (els.uplinkFill) els.uplinkFill.style.width = `${Math.round(p * 100)}%`;
        if (els.uplinkLabel) {
          els.uplinkLabel.textContent = `UPLINK CD: ${slotState.uplinkCooldownTimer.toFixed(1)}s`;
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
      } else if (ctx.activeSession?.mode === 'endless_survival' && (ctx.activeSession?.waveIntermissionSec ?? 0) > 0) {
        els.centerBanner.hidden = false;
        const w = ctx.activeSession.wave;
        const nextLabel = w % 5 === 0 ? 'EXTRACT / PUSH' : `WELLE ${w + 1}`;
        els.centerBanner.textContent = `WELLE ${w} ABGEWEHRT · ${nextLabel} IN ${ctx.activeSession.waveIntermissionSec.toFixed(1)}s`;
      } else if (ctx.activeSession?.mode === 'horde_bastion' && ctx.activeSession?.phase === 'INTERMISSION' && (ctx.activeSession?.phaseTimerSec ?? 0) > 0) {
        els.centerBanner.hidden = false;
        els.centerBanner.textContent = `HORDE-PAUSE · WELLE ${ctx.activeSession.wave} IN ${Math.ceil(ctx.activeSession.phaseTimerSec)}s`;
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

    // Toast (F5 test weapon toggle / command ack / Prio-5 emergency refusal / hit-cancel)
    if (els.toast) {
      const toastMsg = feedback.testWeaponToast || slotState?.commandToast?.text || '';
      if (toastMsg) {
        els.toast.hidden = false;
        els.toast.textContent = toastMsg;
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
    killFeedUnsubs.forEach((fn) => fn?.());
    killFeedUnsubs = [];
    if (ctx.eventBus?.on) {
      const unsub = ctx.eventBus.on(CORE_EVENTS.COMBAT_KILL, pushKillFeedEntry);
      if (typeof unsub === 'function') killFeedUnsubs.push(unsub);
    }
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
      const stepDt = refreshAccum;
      refreshAccum = 0;
      renderHud(ctx, stepDt);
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
    if (typeof window !== 'undefined') {
      if (keyListener) {
        window.removeEventListener('keydown', keyListener);
        keyListener = null;
      }
      if (mouseListener) {
        window.removeEventListener('auxclick', mouseListener);
        mouseListener = null;
      }
    }
    killFeedUnsubs.forEach((fn) => fn?.());
    killFeedUnsubs = [];
    killFeedEntries.length = 0;
    els.weaponWheel?.remove?.();
    els.envLeft?.remove?.();
    els.envRight?.remove?.();
    els.ammoBar?.remove?.();
    els.hexAmmoCluster?.remove?.();
    els.btnWeaponWheel?.remove?.();
    weaponWheelOpen = false;
    hudThrottle.reset();
    lastAliveKey = '';
    lastCrosshairKey = '';
    lastHitMarkerKind = '';
    lastHexAmmoKey = '';
    lastFormationKey = '';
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
    toggleWeaponWheel,
    pushKillFeedEntry,
    getKillFeedEntries: () => [...killFeedEntries],
    isWeaponWheelOpen: () => weaponWheelOpen,
    isStatsOpen: () => statsOpen,
    renderNow: (ctx) => renderHud(ctx, 0.12),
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
