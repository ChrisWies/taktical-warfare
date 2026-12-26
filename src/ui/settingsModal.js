/**
 * TACTICAL WARFARE (v1.4-final) — 5-Tab Settings Modal (P3)
 * Source: docs/specs/05_SPEC_UI_EDITORS_REPLAY.md §7
 * Tabs:
 * 1) GRAFIK & ANZEIGE
 * 2) AUDIO & FUNK
 * 3) STEUERUNG & TASTEN (inkl. KEYBIND_REMAPPER & Touchpad-Modus)
 * 4) SPIEL & KOMFORT (inkl. Tester-Toggle: alle 17 Einheiten + 62 Chips + 10 Bootcamp)
 * 5) PROFIL, CLOUD & BACKUP (.twarfare.bak Export/Restore + Reset mit doppelter Bestätigung)
 */

import {
  CHASSIS_IDS,
  CHIP_IDS,
  COLORBLIND_PALETTES,
  DEFAULT_KEYBINDS_TABLE,
  ENV_REFLEX_MODES,
  GRAPHICS_PRESETS,
  STORAGE_KEYS,
  TEST_STARTING_SCRAP,
  VOICE_PACKS_PRESETS,
} from '../config/balanceConfig.js';
import { formatComboLabel } from '../core/keybindManager.js';
import { ARENA_THEME_IDS, textureAtlas } from '../world/textureAtlas.js';
import { worldRenderer } from '../world/worldRenderer.js';

const TABS = [
  { id: 'graphics', label: '1) GRAFIK & ANZEIGE' },
  { id: 'audio', label: '2) AUDIO & FUNK' },
  { id: 'controls', label: '3) STEUERUNG & TASTEN' },
  { id: 'gameplay', label: '4) SPIEL & KOMFORT' },
  { id: 'profile', label: '5) PROFIL, CLOUD & BACKUP' },
];

export function createSettingsModal() {
  let modalEl = null;
  let open = false;
  let inBattle = false;
  let activeTab = 'graphics';
  let capturingAction = null;
  let ctxRef = {};
  let initialized = false;

  function playTick() {
    ctxRef.audioEngine?.play?.('ui_setting_tick');
  }

  function getMeta() {
    return ctxRef.state?.getSlice?.('meta') ?? {};
  }

  function getSettings() {
    return getMeta().userSettings ?? {};
  }

  function applyVisualSettings(settings) {
    if (typeof document === 'undefined') return;
    const cb = settings.graphics?.colorblind ?? 'STANDARD';
    document.documentElement.setAttribute('data-colorblind', cb);
    const hudScale = Math.max(0.85, Math.min(1.2, (settings.graphics?.hudScalePct ?? 100) / 100));
    document.documentElement.style.setProperty('--hud-scale', String(hudScale));
    const fpsEl = document.getElementById('tw-fps-counter');
    if (fpsEl) fpsEl.hidden = settings.graphics?.fpsCounter === false;
    const themeId = settings.graphics?.arenaTheme ?? 'ARMY_BLUE';
    if (ARENA_THEME_IDS.includes(themeId) && textureAtlas?.getArenaThemeId?.() !== themeId) {
      if (worldRenderer?.setArenaTheme) {
        worldRenderer.setArenaTheme(themeId);
      } else {
        textureAtlas?.setArenaTheme?.(themeId);
      }
    }
  }

  async function updateUserSettings(mutator) {
    const meta = getMeta();
    const nextSettings = structuredClone(meta.userSettings ?? {});
    mutator(nextSettings);
    ctxRef.state?.updateSlice?.('meta', (prev) => ({
      ...prev,
      userSettings: nextSettings,
    }), 'settings_modal');
    applyVisualSettings(nextSettings);
    playTick();
    ctxRef.onSettingsChanged?.(nextSettings);
    await ctxRef.saveManager?.saveProfile?.(ctxRef.state?.getSlice?.('meta'));
  }

  function renderBody() {
    if (!modalEl) return;
    const body = modalEl.querySelector('#tw-settings-body');
    if (!body) return;
    const meta = getMeta();
    const s = getSettings();
    const g = s.graphics ?? {};
    const a = s.audio ?? {};
    const c = s.controls ?? {};
    const gp = s.gameplay ?? {};
    const cloud = s.cloud ?? {};

    if (activeTab === 'graphics') {
      body.innerHTML = `
        <div class="tw-grid-2">
          <label class="tw-card">Grafik-Preset
            <select class="tw-select" data-set="graphics.preset">
              ${Object.keys(GRAPHICS_PRESETS).map((k) => `<option value="${k}" ${g.preset === k ? 'selected' : ''}>${k.toUpperCase()} ${k === 'standard' ? '(iGPU 60 FPS)' : ''}</option>`).join('')}
            </select>
          </label>
          <label class="tw-card">Farbenblind-Profil
            <select class="tw-select" data-set="graphics.colorblind">
              ${Object.keys(COLORBLIND_PALETTES).map((k) => `<option value="${k}" ${g.colorblind === k ? 'selected' : ''}>${k}</option>`).join('')}
            </select>
          </label>
          <label class="tw-card">Arena-Farbtheme
            <select class="tw-select" data-set="graphics.arenaTheme">
              ${ARENA_THEME_IDS.map((k) => {
                const labels = {
                  ARMY_BLUE: 'ARMY_BLUE (Armeeblau Standard)',
                  TACTICAL_SLATE: 'TACTICAL_SLATE (Schiefer-Grau)',
                  DESERT_SAND: 'DESERT_SAND (Ocker / Sand)',
                  ARCTIC_ICE: 'ARCTIC_ICE (Eis / Stahl)',
                };
                const currentTheme = g.arenaTheme ?? textureAtlas?.getArenaThemeId?.() ?? 'ARMY_BLUE';
                return `<option value="${k}" ${currentTheme === k ? 'selected' : ''}>${labels[k] ?? k}</option>`;
              }).join('')}
            </select>
          </label>
          <label class="tw-card">Partikel-Dichte
            <select class="tw-select" data-set="graphics.particles">
              <option value="50" ${g.particles === 50 ? 'selected' : ''}>50%</option>
              <option value="100" ${g.particles !== 50 ? 'selected' : ''}>100%</option>
            </select>
          </label>
          <label class="tw-card">Schatten / Bloom
            <div style="display:flex;gap:8px;align-items:center;">
              <select class="tw-select" data-set="graphics.shadows">
                <option value="off" ${g.shadows === 'off' ? 'selected' : ''}>Aus</option>
                <option value="soft" ${g.shadows !== 'off' ? 'selected' : ''}>Weich</option>
              </select>
              <label><input type="checkbox" data-check="graphics.bloom" ${g.bloom ? 'checked' : ''} /> Bloom</label>
            </div>
          </label>
          <label class="tw-card">Sichtweite: <strong id="tw-set-cull-val">${g.cullDist ?? 70}m</strong>
            <input type="range" min="60" max="95" step="5" value="${g.cullDist ?? 70}" data-range="graphics.cullDist" />
          </label>
          <label class="tw-card">HUD-Skalierung: <strong id="tw-set-hud-val">${g.hudScalePct ?? 100}%</strong>
            <input type="range" min="85" max="120" step="5" value="${g.hudScalePct ?? 100}" data-range="graphics.hudScalePct" />
          </label>
          <label class="tw-card">ScreenShake: <strong>${g.screenShakePct ?? 100}%</strong>
            <input type="range" min="0" max="100" step="10" value="${g.screenShakePct ?? 100}" data-range="graphics.screenShakePct" />
          </label>
          <label class="tw-card">FPS-Zähler (oben rechts)
            <label><input type="checkbox" data-check="graphics.fpsCounter" ${g.fpsCounter !== false ? 'checked' : ''} /> Aktiv (Default AN)</label>
          </label>
          <label class="tw-card">Hauptmenü-Hintergrund
            <select class="tw-select" data-set="graphics.menuBackground">
              <option value="flyover" ${(g.menuBackground ?? 'flyover') === 'flyover' ? 'selected' : ''}>Live-Arena-Überflug (Standard)</option>
              <option value="hangar" ${g.menuBackground === 'hangar' ? 'selected' : ''}>3D-Hangar</option>
            </select>
          </label>
          <label class="tw-card">Fadenkreuz-Neutralfarbe
            <select class="tw-select" data-set="graphics.crosshairNeutralColor">
              <option value="#39FF14" ${(g.crosshairNeutralColor ?? '#39FF14').toUpperCase() === '#39FF14' ? 'selected' : ''}>Neongrün (#39FF14)</option>
              <option value="#FFB300" ${(g.crosshairNeutralColor ?? '').toUpperCase() === '#FFB300' ? 'selected' : ''}>Amber (#FFB300)</option>
            </select>
          </label>
        </div>
      `;
    } else if (activeTab === 'audio') {
      body.innerHTML = `
        <div class="tw-grid-2">
          <label class="tw-card">Master-Lautstärke (${Math.round((a.master ?? 0.8) * 100)}%)
            <input type="range" min="0" max="1" step="0.05" value="${a.master ?? 0.8}" data-float="audio.master" />
          </label>
          <label class="tw-card">SFX-Lautstärke (${Math.round((a.sfx ?? 0.9) * 100)}%)
            <input type="range" min="0" max="1" step="0.05" value="${a.sfx ?? 0.9}" data-float="audio.sfx" />
          </label>
          <label class="tw-card">Musik &amp; Adaptive Synth Score (${Math.round((a.music ?? 0.6) * 100)}%)
            <input type="range" min="0" max="1" step="0.05" value="${a.music ?? 0.6}" data-float="audio.music" />
          </label>
          <label class="tw-card">Voice-Synth (${Math.round((a.voiceSynth ?? 0.8) * 100)}%)
            <input type="range" min="0" max="1" step="0.05" value="${a.voiceSynth ?? 0.8}" data-float="audio.voiceSynth" />
          </label>
          <label class="tw-card">WebRTC-Voice Modus
            <select class="tw-select" data-set="audio.webrtcMode">
              <option value="TEXT_SCHNELLFUNK" ${a.webrtcMode === 'TEXT_SCHNELLFUNK' ? 'selected' : ''}>Text-Schnellfunk</option>
              <option value="PTT" ${a.webrtcMode === 'PTT' ? 'selected' : ''}>Push-to-Talk [C]</option>
              <option value="OPEN" ${a.webrtcMode === 'OPEN' ? 'selected' : ''}>Daueraktiv</option>
              <option value="MUTED" ${a.webrtcMode === 'MUTED' ? 'selected' : ''}>Stumm</option>
            </select>
          </label>
          <div class="tw-card">Mikrofon &amp; Filter
            <label><input type="checkbox" data-check="audio.noiseSuppression" ${a.noiseSuppression !== false ? 'checked' : ''} /> Rauschunterdrückung</label>
            <label><input type="checkbox" data-check="audio.muted" ${a.muted ? 'checked' : ''} /> Gesamt-Stumm</label>
          </div>
        </div>
        <div class="tw-card" style="margin-top:8px;border-color:rgba(56,189,248,0.45);">
          <strong>STADION- &amp; GAG-AUDIO (EINZEL-TOGGLES, DEFAULT AN)</strong>
          <div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:4px;">
            <label><input type="checkbox" data-check="audio.gagReverseBeep" ${a.gagReverseBeep !== false ? 'checked' : ''} /> LKW-Rückwärts-Piepser (&lt;=1 Hz)</label>
            <label><input type="checkbox" data-check="audio.gagElevatorMusic" ${a.gagElevatorMusic !== false ? 'checked' : ''} /> Pausen-Fahrstuhlmusik + Vinyl-Scratch</label>
            <label><input type="checkbox" data-check="audio.gagHomeQuietZone" ${a.gagHomeQuietZone !== false ? 'checked' : ''} /> Homezone-Ruhepol &amp; Heal-Ding</label>
          </div>
        </div>
      `;
    } else if (activeTab === 'controls') {
      const bindings = ctxRef.keybindManager?.exportState?.()?.bindings ?? {};
      const activePreset = ctxRef.keybindManager?.exportState?.()?.preset ?? 'DEFAULT';
      const rows = Object.keys(DEFAULT_KEYBINDS_TABLE).map((actionId) => {
        const entry = bindings[actionId] ?? DEFAULT_KEYBINDS_TABLE[actionId];
        const primary = formatComboLabel(entry?.primary);
        const isCap = capturingAction === actionId;
        return `
          <tr>
            <td>${actionId}</td>
            <td>${entry?.context ?? 'GLOBAL'}</td>
            <td><code>${isCap ? 'TASTE DRUECKEN...' : primary}</code></td>
            <td><button type="button" class="tw-btn" data-rebind="${actionId}">${isCap ? 'Warte...' : 'Neu belegen'}</button></td>
          </tr>
        `;
      }).join('');
      body.innerHTML = `
        <div class="tw-grid-2">
          <label class="tw-card">Maus-Sensitivität (${c.mouseSensitivity ?? 1.0})
            <input type="range" min="0.2" max="3.0" step="0.1" value="${c.mouseSensitivity ?? 1.0}" data-float="controls.mouseSensitivity" />
          </label>
          <div class="tw-card">Achse &amp; Touchpad
            <label><input type="checkbox" data-check="controls.invertY" ${c.invertY ? 'checked' : ''} /> Y-Achse invertieren</label>
            <label><input type="checkbox" id="tw-set-touchpad" ${c.touchpadMode ? 'checked' : ''} /> Notebook-Touchpad-Modus (SMART_PING auf Y)</label>
          </div>
        </div>
        <div class="tw-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <strong>KEYBIND_REMAPPER (Preset: ${activePreset})</strong>
            <div style="display:flex;gap:6px;">
              <button type="button" class="tw-btn" data-preset="DEFAULT">DEFAULT</button>
              <button type="button" class="tw-btn" data-preset="LEGACY_CMD">LEGACY_CMD</button>
              <button type="button" class="tw-btn tw-btn-danger" id="tw-keybind-reset">AUF STANDARD ZURUECKSETZEN</button>
            </div>
          </div>
          <div style="max-height:240px;overflow-y:auto;margin-top:6px;">
            <table class="tw-sc-table">
              <thead><tr><th>Aktion</th><th>Kontext</th><th>Primär</th><th>Remap</th></tr></thead>
              <tbody>${rows}</tbody>
            </table>
          </div>
        </div>
      `;
    } else if (activeTab === 'gameplay') {
      const testerUnlocked = Boolean(gp.testerMode || gp.testerUnlockAll);
      body.innerHTML = `
        <div class="tw-grid-2">
          <label class="tw-card">Standard Umwelt-Reflex
            <select class="tw-select" data-set="gameplay.defaultEnvReflex">
              ${Object.keys(ENV_REFLEX_MODES).map((k) => `<option value="${k}" ${gp.defaultEnvReflex === k ? 'selected' : ''}>${k}</option>`).join('')}
            </select>
          </label>
          <label class="tw-card">Standard Funk-Persönlichkeit
            <select class="tw-select" data-set="gameplay.voicePack">
              ${Object.keys(VOICE_PACKS_PRESETS).map((k) => `<option value="${k}" ${gp.voicePack === k ? 'selected' : ''}>${VOICE_PACKS_PRESETS[k].label ?? k}</option>`).join('')}
            </select>
          </label>
          <label class="tw-card">Tooltip-Verzögerung
            <select class="tw-select" data-int="gameplay.tooltipDelayMs">
              <option value="0" ${gp.tooltipDelayMs === 0 ? 'selected' : ''}>0 ms (Sofort)</option>
              <option value="300" ${gp.tooltipDelayMs === 300 ? 'selected' : ''}>300 ms</option>
              <option value="700" ${gp.tooltipDelayMs === 700 ? 'selected' : ''}>700 ms</option>
              <option value="-1" ${gp.tooltipDelayMs === -1 ? 'selected' : ''}>Aus</option>
            </select>
          </label>
          <div class="tw-card">Kampf-Komfort
            <label><input type="checkbox" data-check="gameplay.emergencyEject" ${gp.emergencyEject !== false ? 'checked' : ''} /> Schleudersitz-Uplink (0.8s)</label>
            <label><input type="checkbox" data-check="gameplay.killcamEnabled" ${gp.killcamEnabled !== false ? 'checked' : ''} /> Killcam-Todesvektor</label>
            <label><input type="checkbox" data-check="gameplay.showProTips" ${gp.showProTips !== false ? 'checked' : ''} /> Profi-Tipps in Tooltips anzeigen</label>
          </div>
        </div>
        <div class="tw-card" style="margin-top:8px;border-color:rgba(56,189,248,0.5);">
          <strong>GAGS &amp; STADION-DEKO (ENTKOPPELT VOM GRAFIK-PRESET)</strong>
          <label><input type="checkbox" data-check="gameplay.stadiumGagsEnabled" ${gp.stadiumGagsEnabled !== false ? 'checked' : ''} /> Gags &amp; Stadion-Deko aktiv (auch auf PERFORMANCE / LOW)</label>
          <div class="tw-card-desc">Steuert Megafone, Mauer-Zuschauer, Stadion-Durchsagen, Werkbank-Deko, Wand-Graffitis, Fahrzeug-Wackelkopf, Bonus-MVP-Awards &amp; Bot-Gags.</div>
        </div>
        <div class="tw-card" style="border-color:var(--mark);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
            <div>
              <strong>TESTER-MODUS: ALLE 17 EINHEITEN &amp; 62 CHIPS SOFORT FREISCHALTEN</strong>
              <div class="tw-card-desc">Schaltet alle 17 Einheiten, alle 62 Chips frei und überspringt die 10 Bootcamp-Stufen.</div>
            </div>
            <button type="button" class="tw-btn ${testerUnlocked ? 'tw-btn-ok' : 'tw-btn-primary'}" id="tw-tester-toggle">
              ${testerUnlocked ? 'AKTIV (17/62 FREI)' : 'JETZT FREISCHALTEN'}
            </button>
          </div>
        </div>
      `;
    } else if (activeTab === 'profile') {
      const id = meta.commanderIdentity ?? {};
      body.innerHTML = `
        <div class="tw-grid-2">
          <div class="tw-card">Kommandanten-Identität
            <div style="display:flex;gap:6px;margin-top:4px;">
              <input class="tw-input" id="tw-set-callsign" value="${id.callsign ?? 'Commander'}" maxlength="20" />
              <button type="button" class="tw-btn" id="tw-set-save-callsign">Speichern</button>
            </div>
            <div style="display:flex;gap:6px;align-items:center;margin-top:6px;">
              <span>Friend-Tag: <strong>${id.friendTag ?? '#0000'}</strong></span>
              <button type="button" class="tw-btn" id="tw-copy-tag">Kopieren</button>
              <button type="button" class="tw-btn" id="tw-open-emblem">SQUAD_EMBLEM_BUILDER</button>
            </div>
          </div>
          <div class="tw-card">Cloud-Rangliste
            <label><input type="checkbox" data-check="cloud.enabled" ${cloud.enabled ? 'checked' : ''} /> Cloud-Sync aktiv (Default: Aus)</label>
            <input class="tw-input" placeholder="https://api.example.com/tw-rank" value="${cloud.endpointUrl ?? ''}" data-text="cloud.endpointUrl" />
          </div>
        </div>
        <div class="tw-card">
          <strong>BACKUP &amp; SPIELSTAND (.twarfare.bak)</strong>
          <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:6px;">
            <button type="button" class="tw-btn tw-btn-primary" id="tw-backup-export">KOMPLETT-PROFIL SICHERN (.twarfare.bak)</button>
            <label class="tw-btn" style="display:inline-flex;align-items:center;">
              BACKUP WIEDERHERSTELLEN
              <input type="file" id="tw-backup-import" accept=".twarfare.bak,.warfare.bak,.json" style="display:none;" />
            </label>
            <button type="button" class="tw-btn tw-btn-danger" id="tw-profile-reset">SPIELSTAND ZURUECKSETZEN</button>
          </div>
        </div>
      `;
    }
  }

  function renderTabs() {
    if (!modalEl) return;
    const tabsEl = modalEl.querySelector('#tw-settings-tabs');
    if (!tabsEl) return;
    tabsEl.innerHTML = TABS.map(
      (t) => `<button type="button" class="tw-tab-btn${t.id === activeTab ? ' is-active' : ''}" data-tab="${t.id}">${t.label}</button>`,
    ).join('');
  }

  function ensureModal() {
    if (typeof document === 'undefined' || modalEl) return modalEl;
    modalEl = document.createElement('div');
    modalEl.id = 'tw-settings-modal';
    modalEl.className = 'tw-modal-backdrop';
    modalEl.hidden = true;
    modalEl.innerHTML = `
      <div class="tw-modal-box tw-panel" role="dialog" aria-label="Einstellungen">
        <div class="tw-panel-header">
          <div class="tw-panel-title" id="tw-settings-title">EINSTELLUNGEN (5-TAB-MENUE)</div>
          <div style="display:flex;gap:8px;align-items:center;">
            <button type="button" class="tw-btn tw-btn-danger" id="tw-settings-abort-battle" hidden>GEFECHT ABBRECHEN</button>
            <button type="button" class="tw-btn" id="tw-settings-close">Schließen [ESC]</button>
          </div>
        </div>
        <div class="tw-tab-bar" id="tw-settings-tabs"></div>
        <div id="tw-settings-body"></div>
      </div>
    `;
    document.body.appendChild(modalEl);

    modalEl.addEventListener('click', async (e) => {
      if (e.target.id === 'tw-settings-abort-battle') {
        closeModal();
        ctxRef.onAbortBattle?.();
        return;
      }
      if (e.target === modalEl || e.target.id === 'tw-settings-close') {
        closeModal();
        return;
      }
      const tabBtn = e.target.closest?.('[data-tab]');
      if (tabBtn) {
        activeTab = tabBtn.getAttribute('data-tab');
        capturingAction = null;
        playTick();
        renderTabs();
        renderBody();
        return;
      }
      const presetBtn = e.target.closest?.('[data-preset]');
      if (presetBtn) {
        ctxRef.keybindManager?.applyPreset?.(presetBtn.getAttribute('data-preset'));
        playTick();
        renderBody();
        return;
      }
      if (e.target.id === 'tw-keybind-reset') {
        ctxRef.keybindManager?.resetToDefault?.();
        playTick();
        renderBody();
        return;
      }
      const rebindBtn = e.target.closest?.('[data-rebind]');
      if (rebindBtn) {
        capturingAction = rebindBtn.getAttribute('data-rebind');
        renderBody();
        return;
      }
      if (e.target.id === 'tw-tester-toggle') {
        await activateTesterMode();
        renderBody();
        return;
      }
      if (e.target.id === 'tw-set-save-callsign') {
        const val = modalEl.querySelector('#tw-set-callsign')?.value?.trim();
        if (val) {
          ctxRef.state?.updateSlice?.('meta', (prev) => ({
            ...prev,
            commanderIdentity: { ...prev.commanderIdentity, callsign: val },
          }), 'callsign_edit');
          await ctxRef.saveManager?.saveProfile?.(ctxRef.state?.getSlice?.('meta'));
          playTick();
          ctxRef.onProfileUpdated?.();
        }
        return;
      }
      if (e.target.id === 'tw-copy-tag') {
        const id = getMeta().commanderIdentity ?? {};
        const tag = `${id.callsign ?? 'Commander'}${id.friendTag ?? '#0000'}`;
        navigator.clipboard?.writeText?.(tag).catch(() => {});
        playTick();
        return;
      }
      if (e.target.id === 'tw-open-emblem') {
        closeModal();
        ctxRef.onOpenEmblemBuilder?.();
        return;
      }
      if (e.target.id === 'tw-backup-export') {
        const result = await ctxRef.backupVault?.createBackup?.({ compress: true });
        if (result) ctxRef.onDownloadBytes?.(result.filename, result.bytes);
        playTick();
        return;
      }
      if (e.target.id === 'tw-profile-reset') {
        const first = window.confirm?.('Wirklich kompletten Spielstand zurücksetzen?');
        if (!first) return;
        const token = window.prompt?.(`Zur Bestätigung exakt eingeben: ${STORAGE_KEYS.RESET_CONFIRM_TOKEN}`);
        if (token === STORAGE_KEYS.RESET_CONFIRM_TOKEN) {
          await ctxRef.saveManager?.resetProfile?.(true, token);
          const fresh = await ctxRef.saveManager?.loadProfile?.();
          if (fresh) ctxRef.state?.updateSlice?.('meta', fresh, 'profile_reset');
          playTick();
          ctxRef.onProfileUpdated?.();
          renderBody();
        }
      }
    });

    modalEl.addEventListener('change', async (e) => {
      const el = e.target;
      if (el.id === 'tw-set-touchpad') {
        ctxRef.keybindManager?.setTouchpadMode?.(el.checked);
        await updateUserSettings((s) => { s.controls.touchpadMode = el.checked; });
        return;
      }
      if (el.id === 'tw-backup-import' && el.files?.[0]) {
        const bytes = new Uint8Array(await el.files[0].arrayBuffer());
        await ctxRef.backupVault?.restoreBackup?.(bytes);
        const reloaded = await ctxRef.saveManager?.loadProfile?.();
        if (reloaded) ctxRef.state?.updateSlice?.('meta', reloaded, 'backup_restore');
        playTick();
        ctxRef.onProfileUpdated?.();
        renderBody();
        return;
      }
      const setPath = el.getAttribute?.('data-set');
      if (setPath) {
        const [sec, key] = setPath.split('.');
        await updateUserSettings((s) => { if (!s[sec]) s[sec] = {}; s[sec][key] = el.value; });
        return;
      }
      const intPath = el.getAttribute?.('data-int');
      if (intPath) {
        const [sec, key] = intPath.split('.');
        await updateUserSettings((s) => { if (!s[sec]) s[sec] = {}; s[sec][key] = parseInt(el.value, 10); });
        return;
      }
      const checkPath = el.getAttribute?.('data-check');
      if (checkPath) {
        const [sec, key] = checkPath.split('.');
        await updateUserSettings((s) => { if (!s[sec]) s[sec] = {}; s[sec][key] = el.checked; });
        return;
      }
      const rangePath = el.getAttribute?.('data-range');
      if (rangePath) {
        const [sec, key] = rangePath.split('.');
        await updateUserSettings((s) => { if (!s[sec]) s[sec] = {}; s[sec][key] = parseInt(el.value, 10); });
        renderBody();
        return;
      }
      const floatPath = el.getAttribute?.('data-float');
      if (floatPath) {
        const [sec, key] = floatPath.split('.');
        await updateUserSettings((s) => { if (!s[sec]) s[sec] = {}; s[sec][key] = parseFloat(el.value); });
        renderBody();
      }
    });

    window.addEventListener('keydown', (evt) => {
      if (!open || !capturingAction) return;
      evt.preventDefault();
      evt.stopPropagation();
      const res = ctxRef.keybindManager?.rebind?.(capturingAction, 'primary', {
        code: evt.code,
        ctrl: evt.ctrlKey,
        shift: evt.shiftKey,
        alt: evt.altKey,
      });
      if (res?.ok) {
        capturingAction = null;
        playTick();
        renderBody();
      }
    });

    return modalEl;
  }

  async function activateTesterMode() {
    ctxRef.state?.updateSlice?.('meta', (prev) => {
      const next = structuredClone(prev);
      next.userSettings.gameplay.testerMode = true;
      next.userSettings.gameplay.testerUnlockAll = true;
      next.squadState.scrap = Math.max(Number(next.squadState.scrap) || 0, TEST_STARTING_SCRAP);
      next.squadState.unlockedUnits = [...CHASSIS_IDS];
      next.squadState.unlockedChips = [...CHIP_IDS];
      next.onboardingState.bootcampSkipped = true;
      next.onboardingState.bootcampCompleted = next.onboardingState.bootcampCompleted.map(() => true);
      return next;
    }, 'tester_mode_unlock');
    playTick();
    await ctxRef.saveManager?.saveProfile?.(ctxRef.state?.getSlice?.('meta'));
    ctxRef.onProfileUpdated?.();
  }

  function openModal(tab = activeTab, options = {}) {
    activeTab = tab;
    inBattle = Boolean(options?.inBattle);
    ensureModal();
    const titleEl = modalEl?.querySelector('#tw-settings-title');
    const abortBtn = modalEl?.querySelector('#tw-settings-abort-battle');
    const closeBtn = modalEl?.querySelector('#tw-settings-close');
    if (titleEl) titleEl.textContent = inBattle ? 'PAUSE // GEFECHT & EINSTELLUNGEN' : 'EINSTELLUNGEN (5-TAB-MENUE)';
    if (abortBtn) abortBtn.hidden = !inBattle;
    if (closeBtn) closeBtn.textContent = inBattle ? 'Weiterspielen [ESC]' : 'Schließen [ESC]';
    renderTabs();
    renderBody();
    if (modalEl) modalEl.hidden = false;
    open = true;
  }

  function closeModal() {
    capturingAction = null;
    const wasOpen = open;
    if (modalEl) modalEl.hidden = true;
    open = false;
    inBattle = false;
    if (wasOpen) ctxRef.onClose?.();
  }

  return {
    init(ctx = {}) {
      ctxRef = ctx;
      applyVisualSettings(getSettings());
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
    activateTesterMode,
    update() {},
    exportState() {
      return { initialized, open, activeTab };
    },
    importState(snapshot) {
      if (!snapshot || typeof snapshot !== 'object') return;
      if (snapshot.activeTab) activeTab = snapshot.activeTab;
    },
    dispose() {
      closeModal();
      if (modalEl && modalEl.parentNode) modalEl.parentNode.removeChild(modalEl);
      modalEl = null;
      initialized = false;
    },
  };
}

export const settingsModal = createSettingsModal();
export const init = (ctx) => settingsModal.init(ctx);
export const update = (dt, ctx) => settingsModal.update(dt, ctx);
export const exportState = () => settingsModal.exportState();
export const importState = (s) => settingsModal.importState(s);
export const dispose = () => settingsModal.dispose();
