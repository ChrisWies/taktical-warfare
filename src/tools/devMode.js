/**
 * TACTICAL WARFARE (v1.4-final) — F2 DevMode Accordion Panel (P0 Basis)
 * Source: docs/specs/00_SPEC_CORE_ARCHITECTURE.md §4, §5 & §6
 * Zero per-rAF DOM manipulation: refreshes UI at PERF_CONFIG.devModeRefreshHz (4 Hz) when visible.
 */

import { PERF_CONFIG, STORAGE_KEYS, TEST_STARTING_SCRAP } from '../config/balanceConfig.js';
import { audioEngine as defaultAudioEngine } from '../audio/audioEngine.js';
import { CORE_EVENTS, eventBus as defaultEventBus } from '../core/eventBus.js';
import { state as defaultState } from '../core/state.js';
import { backupVault as defaultBackupVault } from '../storage/backupVault.js';

const DEV_SCRAP_GRANT = 500;

export function createDevMode({
  stateStore = defaultState,
  audio = defaultAudioEngine,
  vault = defaultBackupVault,
  bus = defaultEventBus,
} = {}) {
  let activeState = stateStore;
  let activeAudio = audio;
  let activeVault = vault;
  let activeBus = bus;

  let visible = false;
  let panelEl = null;
  let perfEl = null;
  let stateEl = null;
  let audioEl = null;
  let refreshAccumSec = 0;
  let frameSamples = 0;
  let frameTimeAccumSec = 0;
  let fps = 0;
  let lastFrameMs = 0;
  let raycastCount = 0;
  let botMonitorCount = 0;
  let onKeyDownBound = null;

  let liveBots = [];
  let botListEl = null;

  function refreshIntervalSec() {
    return 1 / PERF_CONFIG.devModeRefreshHz;
  }

  function renderPanel() {
    if (!visible || !panelEl) return;
    const snap = activeState?.getState();
    const audioState = activeAudio?.exportState?.();

    if (perfEl) {
      perfEl.textContent = `FPS: ${fps.toFixed(1)} | Frame: ${lastFrameMs.toFixed(2)}ms | Raycasts: ${raycastCount} | Bots: ${botMonitorCount}`;
    }
    if (stateEl && snap) {
      const scrap = snap.meta?.squadState?.scrap ?? 0;
      const tester = Boolean(snap.meta?.userSettings?.gameplay?.testerMode);
      const mode = snap.net?.netMode ?? 'OFFLINE';
      stateEl.textContent = `Screen: ${snap.app?.screen} | Net: ${mode} | Scrap: ${scrap} | TesterMode: ${tester} | Schema: ${snap.meta?.schemaVersion}`;
    }
    if (botListEl) {
      if (Array.isArray(liveBots) && liveBots.length > 0) {
        botListEl.innerHTML = liveBots.slice(0, 10).map((b) => {
          const hp = Math.round(b.hp ?? 0);
          const maxHp = Math.round(b.maxHp ?? 100);
          const chip = b.activeChipLabel ?? b.directCommand?.type ?? 'AUTO';
          return `<div class="tw-dev-botrow"><span>${b.name ?? b.id}</span><span>${b.chassisId ?? ''} · ${hp}/${maxHp} · ${chip}</span></div>`;
        }).join('');
      } else {
        botListEl.textContent = 'Keine aktiven Einheiten.';
      }
    }
    if (audioEl && audioState) {
      audioEl.textContent = `Keys: ${audioState.keyCount} | Drop-In: ${audioState.dropInLoadedCount ?? 0} | Muted: ${audioState.muted} | Threat: ${audioState.threatLevel.toFixed(2)} | Score: ${audioState.scoreState?.stageId ?? 'n/a'} | Plays: ${audioState.playCount}`;
    }
  }

  function grantScrap() {
    const meta = activeState?.getSlice('meta');
    if (!meta?.squadState) return;
    const nextScrap = (meta.squadState.scrap ?? 0) + DEV_SCRAP_GRANT;
    activeState.updateSlice(
      'meta',
      { ...meta, squadState: { ...meta.squadState, scrap: nextScrap } },
      'dev_scrap',
    );
    activeBus?.emit(CORE_EVENTS.META_SCRAP_CHANGE, { scrap: nextScrap, delta: DEV_SCRAP_GRANT });
    renderPanel();
  }

  function toggleTesterMode() {
    const meta = activeState?.getSlice('meta');
    if (!meta?.userSettings?.gameplay) return;
    const next = !(meta.userSettings.gameplay.testerMode || meta.userSettings.gameplay.testerUnlockAll);
    const nextSquad = meta.squadState
      ? {
          ...meta.squadState,
          scrap: next
            ? Math.max(Number(meta.squadState.scrap) || 0, TEST_STARTING_SCRAP)
            : meta.squadState.scrap,
        }
      : meta.squadState;
    activeState.updateSlice(
      'meta',
      {
        ...meta,
        squadState: nextSquad,
        userSettings: {
          ...meta.userSettings,
          gameplay: {
            ...meta.userSettings.gameplay,
            testerMode: next,
            testerUnlockAll: next,
          },
        },
      },
      'dev_tester_mode',
    );
    renderPanel();
  }

  function buildDomPanel() {
    if (typeof document === 'undefined' || panelEl) return;
    const el = document.createElement('aside');
    el.className = 'tw-dev-panel tw-panel';
    el.style.cssText = 'max-height:78vh;overflow-y:auto;';
    el.hidden = !visible;
    el.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <strong style="color:#FFD600;">DEVMODE [F2]</strong>
        <button type="button" data-dev-action="close" class="tw-btn" style="padding:2px 6px;">X</button>
      </div>
      <details class="tw-dev-section" open>
        <summary>Performance &amp; Raycast Monitor</summary>
        <div class="tw-dev-kv" data-dev-slot="perf">—</div>
      </details>
      <details class="tw-dev-section" open>
        <summary>State Monitor</summary>
        <div class="tw-dev-kv" data-dev-slot="state">—</div>
      </details>
      <details class="tw-dev-section" open>
        <summary>Live Bot-Status</summary>
        <div class="tw-dev-kv" data-dev-slot="bots">—</div>
      </details>
      <details class="tw-dev-section" open>
        <summary>Audio Monitor</summary>
        <div class="tw-dev-kv" data-dev-slot="audio">—</div>
        <button type="button" data-dev-action="reload-sounds" class="tw-btn" style="margin-top:6px;">Reload sounds</button>
      </details>
      <details class="tw-dev-section">
        <summary>P0 Dev Actions</summary>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;">
          <button type="button" data-dev-action="add-scrap" class="tw-btn">+500 Scrap</button>
          <button type="button" data-dev-action="toggle-tester" class="tw-btn">Toggle TesterMode</button>
          <button type="button" data-dev-action="export-backup" class="tw-btn">Export .twarfare.bak</button>
        </div>
      </details>
    `;

    el.addEventListener('click', (evt) => {
      const action = evt.target?.getAttribute?.('data-dev-action');
      if (action === 'close') setVisible(false);
      if (action === 'reload-sounds') void activeAudio?.reloadSounds?.();
      if (action === 'add-scrap') grantScrap();
      if (action === 'toggle-tester') toggleTesterMode();
      if (action === 'export-backup') void activeVault?.createBackup?.();
    });

    perfEl = el.querySelector('[data-dev-slot="perf"]');
    stateEl = el.querySelector('[data-dev-slot="state"]');
    botListEl = el.querySelector('[data-dev-slot="bots"]');
    audioEl = el.querySelector('[data-dev-slot="audio"]');
    document.body.appendChild(el);
    panelEl = el;
  }

  function setVisible(flag) {
    visible = Boolean(flag);
    if (panelEl) panelEl.hidden = !visible;
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEYS.DEVMODE_KEY, visible ? '1' : '0');
      } catch {
        // Ignore storage errors.
      }
    }
    if (visible) renderPanel();
    return visible;
  }

  function toggle() {
    return setVisible(!visible);
  }

  function init(ctx = {}) {
    if (ctx.state) activeState = ctx.state;
    if (ctx.audioEngine) activeAudio = ctx.audioEngine;
    if (ctx.backupVault) activeVault = ctx.backupVault;
    if (ctx.eventBus) activeBus = ctx.eventBus;

    if (typeof localStorage !== 'undefined') {
      try {
        visible = localStorage.getItem(STORAGE_KEYS.DEVMODE_KEY) === '1';
      } catch {
        visible = false;
      }
    }

    buildDomPanel();

    if (typeof window !== 'undefined' && !onKeyDownBound) {
      onKeyDownBound = (evt) => {
        if (evt.code === 'F2') {
          evt.preventDefault();
          toggle();
        }
      };
      window.addEventListener('keydown', onKeyDownBound);
    }

    if (visible) renderPanel();
    return api;
  }

  function update(dt = 0, ctx = {}) {
    if (dt > 0) {
      frameSamples += 1;
      frameTimeAccumSec += dt;
      lastFrameMs = dt * 1000;
      refreshAccumSec += dt;
    }
    if (typeof ctx.raycastCount === 'number') raycastCount = ctx.raycastCount;
    if (typeof ctx.botCount === 'number') botMonitorCount = ctx.botCount;
    if (Array.isArray(ctx.bots)) liveBots = ctx.bots;

    if (refreshAccumSec >= refreshIntervalSec()) {
      fps = frameTimeAccumSec > 0 ? frameSamples / frameTimeAccumSec : 0;
      frameSamples = 0;
      frameTimeAccumSec = 0;
      refreshAccumSec = 0;
      renderPanel();
    }
  }

  function exportState() {
    return {
      visible,
      fps,
      lastFrameMs,
      raycastCount,
      botMonitorCount,
    };
  }

  function importState(saved) {
    if (!saved || typeof saved !== 'object') return;
    if (typeof saved.visible === 'boolean') setVisible(saved.visible);
    if (typeof saved.raycastCount === 'number') raycastCount = saved.raycastCount;
    if (typeof saved.botMonitorCount === 'number') botMonitorCount = saved.botMonitorCount;
  }

  function dispose() {
    if (typeof window !== 'undefined' && onKeyDownBound) {
      window.removeEventListener('keydown', onKeyDownBound);
      onKeyDownBound = null;
    }
    panelEl?.remove?.();
    panelEl = null;
    perfEl = null;
    stateEl = null;
    audioEl = null;
    visible = false;
    refreshAccumSec = 0;
  }

  const api = {
    init,
    update,
    exportState,
    importState,
    dispose,
    toggle,
    setVisible,
    isVisible: () => visible,
    grantScrap,
    toggleTesterMode,
  };

  return api;
}

export const devMode = createDevMode();

export const init = (ctx) => devMode.init(ctx);
export const update = (dt, ctx) => devMode.update(dt, ctx);
export const exportState = () => devMode.exportState();
export const importState = (s) => devMode.importState(s);
export const dispose = () => devMode.dispose();

export default devMode;
