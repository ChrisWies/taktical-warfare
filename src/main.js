/**
 * TACTICAL WARFARE (v1.4-final) — Phase P0 Bootstrap
 * No 3D scene, editors, or multiplayer in P0. Wires core, input, storage, audio, and devMode.
 */

import {
  AUDIO_KEYS,
  BLACK_MARKET_MOD_IDS,
  BRANDING,
  CHASSIS_IDS,
  CHIP_IDS,
  COLORBLIND_PALETTES,
  COMMANDER_RANKS_TABLE,
  PERF_CONFIG,
  STORAGE_KEYS,
  TROPHY_CABINET_MILESTONES,
  WEAPON_IDS,
} from './config/balanceConfig.js';
import { adaptiveSynthScore } from './audio/adaptiveSynthScore.js';
import { audioEngine } from './audio/audioEngine.js';
import { assetLoader } from './core/assetLoader.js';
import { eventBus } from './core/eventBus.js';
import { keybindManager } from './core/keybindManager.js';
import { state } from './core/state.js';
import { inputRouter } from './gameplay/inputRouter.js';
import { backupVault } from './storage/backupVault.js';
import { saveManager } from './storage/saveManager.js';
import { devMode } from './tools/devMode.js';

function setText(id, value) {
  if (typeof document === 'undefined') return;
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function appendLog(line) {
  if (typeof document === 'undefined') return;
  const el = document.getElementById('tw-boot-log');
  if (!el) return;
  el.textContent = `${el.textContent}\n${line}`;
}

function downloadBytes(filename, bytes) {
  if (typeof document === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([bytes], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

async function bootstrap() {
  if (typeof document !== 'undefined') {
    document.title = BRANDING.DOCUMENT_TITLE;
  }

  eventBus.init();
  saveManager.init();
  const profile = await saveManager.loadProfile();

  state.init({ eventBus, meta: profile });
  state.updateSlice('app', { screen: 'P0_READY', phaseLabel: 'P0' }, 'bootstrap');

  keybindManager.init({ state, eventBus });
  assetLoader.init();
  await assetLoader.loadAll();

  adaptiveSynthScore.init({
    enabled: profile.userSettings.audio.adaptiveScore,
    musicVolume: profile.userSettings.audio.music,
    muted: profile.userSettings.audio.muted,
  });

  audioEngine.init({
    assetLoader,
    eventBus,
    state,
    adaptiveSynthScore,
  });

  inputRouter.init({ eventBus, keybindManager, netMode: 'OFFLINE', localSlot: 0 });
  backupVault.init({ saveManager, state, eventBus });
  devMode.init({ state, audioEngine, backupVault, eventBus });

  const paletteCount = Object.keys(COLORBLIND_PALETTES).length;
  setText(
    'status-config',
    `${CHASSIS_IDS.length}U / ${WEAPON_IDS.length}W / ${CHIP_IDS.length}C / ${BLACK_MARKET_MOD_IDS.length}M / ${COMMANDER_RANKS_TABLE.length}R / ${TROPHY_CABINET_MILESTONES.length}T / ${paletteCount}P`,
  );
  setText('status-storage', `${STORAGE_KEYS.INDEXEDDB_NAME} (${profile.schemaVersion})`);
  setText('status-audio', `${AUDIO_KEYS.length} Keys + 3-Stufen Synth-Score`);
  setText('status-input', `CommandFrame (${inputRouter.getNetMode()})`);
  setText('status-keybinds', `Preset: ${keybindManager.getPreset()} | Ping: ${keybindManager.getLabel('SMART_PING')}`);
  appendLog(`[OK] Phase P0 initialisiert — ${BRANDING.GAME_TITLE} (${STORAGE_KEYS.SCHEMA_VERSION}).`);

  if (typeof document !== 'undefined') {
    document.getElementById('btn-reload-sounds')?.addEventListener('click', async () => {
      const res = await audioEngine.reloadSounds();
      appendLog(`[Audio] Reload sounds abgeschlossen (${res.count} Drop-In Dateien).`);
    });

    document.getElementById('btn-export-backup')?.addEventListener('click', async () => {
      const result = await backupVault.createBackup({ compress: true });
      downloadBytes(result.filename, result.bytes);
      appendLog(`[Backup] Export erstellt: ${result.filename} (${result.bytes.byteLength} Bytes).`);
    });

    document.getElementById('btn-toggle-devmode')?.addEventListener('click', () => {
      devMode.toggle();
    });
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', (evt) => {
      if (evt.code === 'KeyN' && !evt.ctrlKey && !evt.metaKey && !evt.altKey) {
        const isMuted = audioEngine.toggleMute();
        appendLog(`[Audio] Mute: ${isMuted ? 'AN' : 'AUS'}`);
      }
    });

    let lastTs = performance.now();
    const tick = (now) => {
      const dt = Math.min(PERF_CONFIG.maxFrameDtSec, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      inputRouter.update(dt);
      audioEngine.update(dt);
      devMode.update(dt, {
        raycastCount: 0,
        botCount: state.getSlice('entities').bots.size,
      });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}

void bootstrap();
