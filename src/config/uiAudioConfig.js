/**
 * TACTICAL WARFARE (v1.7-P4) — Graphics, Colorblind, Keybinds, Comms, Audio Registry (129 Keys) & Settings
 * Sources: docs/specs/01C_SPEC_WORLD_META_UI_AUDIO.md
 * Re-exported via src/config/balanceConfig.js barrel for 100% backward compatibility.
 */

import { PERF_CONFIG } from './unitsConfig.js';

// =============================================================================
// 10. GRAPHICS, COLORBLIND PALETTES, KEYBINDS, COMMS & PREFABS (01_SPEC §11)
// =============================================================================

export const GRAPHICS_PRESETS = Object.freeze({
  performance: Object.freeze({ id: 'performance', material: 'MeshLambertMaterial', textureSize: 128, shadows: false, bloom: false, anisotropy: 1, maxPixelRatio: 1.0, cullDist: 60, weatherPool: 'reduced' }),
  low: Object.freeze({ id: 'low', material: 'MeshLambertMaterial', textureSize: 128, shadows: false, bloom: false, anisotropy: 1, maxPixelRatio: 1.0, cullDist: 60, weatherPool: 'reduced' }),
  standard: Object.freeze({ id: 'standard', material: 'MeshLambertMaterial', textureSize: 128, shadows: false, bloom: false, anisotropy: 1, maxPixelRatio: 1.5, cullDist: 70, weatherPool: 'one_draw_call' }),
  high: Object.freeze({ id: 'high', material: 'MeshStandardMaterial', textureSize: 256, shadows: 'pooled_dynamic', bloom: false, anisotropy: 4, maxPixelRatio: 1.5, cullDist: 75, weatherPool: 'full' }),
  ultra: Object.freeze({ id: 'ultra', material: 'MeshStandardMaterial', textureSize: 512, shadows: 'PCFSoftShadowMap', bloom: true, anisotropy: 8, maxPixelRatio: 2.0, cullDist: 95, weatherPool: 'full' }),
});

export const UI_THEME_COLORS = Object.freeze({
  bg: '#0D1117',
  panel: '#161B22',
  border: '#30363D',
  mark: '#FFD600',
  neutral: '#FF9100',
});

export const MINIMAP_SHAPES = Object.freeze({
  ALLY: 'circle',
  ENEMY_1: 'triangle',
  ENEMY_2: 'diamond',
});

export const COLORBLIND_PALETTES = Object.freeze({
  STANDARD: Object.freeze({
    TEAM_BLUE: '#2979FF',
    TEAM_RED: '#FF3D00',
    TEAM_GOLD: '#FFD600',
    DOME_ALLY: '#00E5FF',
    DOME_ENEMY: '#FF5252',
  }),
  DEUTERANOPIA: Object.freeze({
    TEAM_BLUE: '#0072B2',
    TEAM_RED: '#E69F00',
    TEAM_GOLD: '#CC79A7',
    DOME_ALLY: '#56B4E9',
    DOME_ENEMY: '#D55E00',
  }),
  PROTANOPIA: Object.freeze({
    TEAM_BLUE: '#0072B2',
    TEAM_RED: '#F0E442',
    TEAM_GOLD: '#56B4E9',
    DOME_ALLY: '#009E73',
    DOME_ENEMY: '#E69F00',
  }),
  TRITANOPIA: Object.freeze({
    TEAM_BLUE: '#009E73',
    TEAM_RED: '#D55E00',
    TEAM_GOLD: '#CC79A7',
    DOME_ALLY: '#56B4E9',
    DOME_ENEMY: '#FF3D00',
  }),
});

export const KEYBIND_CONTEXTS = Object.freeze([
  'GLOBAL',
  'EGO',
  'DRONE',
  'TAB_VISOR',
  'REBOOT',
  'SPECTATOR',
  'EDITOR',
]);

export const RESERVED_GLOBAL_KEYS = Object.freeze([
  'Escape',
  'Tab',
  'F1',
  'Shift+F1',
  'F2',
]);

export const DEFAULT_KEYBINDS_TABLE = Object.freeze({
  MOVE_FORWARD: Object.freeze({ primary: 'KeyW', secondary: null, contexts: Object.freeze(['EGO']) }),
  MOVE_BACKWARD: Object.freeze({ primary: 'KeyS', secondary: null, contexts: Object.freeze(['EGO']) }),
  MOVE_LEFT: Object.freeze({ primary: 'KeyA', secondary: null, contexts: Object.freeze(['EGO']) }),
  MOVE_RIGHT: Object.freeze({ primary: 'KeyD', secondary: null, contexts: Object.freeze(['EGO']) }),
  SPRINT: Object.freeze({ primary: 'ShiftLeft', secondary: null, contexts: Object.freeze(['EGO']) }),
  CROUCH: Object.freeze({ primary: 'ControlLeft', secondary: null, contexts: Object.freeze(['EGO']) }),
  JUMP: Object.freeze({ primary: 'Space', secondary: null, contexts: Object.freeze(['EGO']) }),
  FIRE: Object.freeze({ primary: 'MouseLeft', secondary: null, contexts: Object.freeze(['EGO']) }),
  ADS: Object.freeze({ primary: 'MouseRight', secondary: null, contexts: Object.freeze(['EGO']) }),
  RELOAD: Object.freeze({ primary: 'KeyR', secondary: null, contexts: Object.freeze(['EGO']) }),
  INTERACT: Object.freeze({ primary: 'KeyE', secondary: null, contexts: Object.freeze(['EGO']) }),
  POSSESSION_UPLINK: Object.freeze({ primary: 'KeyJ', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
  CMD_WAIT: Object.freeze({ primary: 'KeyQ', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
  CMD_FOLLOW: Object.freeze({ primary: 'KeyX', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
  CMD_COVER_ME: Object.freeze({ primary: 'KeyH', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
  CMD_FLANK_LEFT: Object.freeze({ primary: 'KeyF+Digit1', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
  CMD_FLANK_RIGHT: Object.freeze({ primary: 'KeyF+Digit2', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
  CMD_FLANK_BACK_LEFT: Object.freeze({ primary: 'KeyF+Digit3', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
  CMD_FLANK_BACK_RIGHT: Object.freeze({ primary: 'KeyF+Digit4', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
  CMD_RETREAT: Object.freeze({ primary: 'KeyG', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
  TACTICAL_VISOR: Object.freeze({ primary: 'Tab', secondary: null, contexts: Object.freeze(['GLOBAL']) }),
  GO_CODE_A: Object.freeze({ primary: 'Digit1', secondary: null, contexts: Object.freeze(['TAB_VISOR', 'DRONE']) }),
  GO_CODE_B: Object.freeze({ primary: 'Digit2', secondary: null, contexts: Object.freeze(['TAB_VISOR', 'DRONE']) }),
  GO_CODE_C: Object.freeze({ primary: 'Digit3', secondary: null, contexts: Object.freeze(['TAB_VISOR', 'DRONE']) }),
  REBOOT_SLOT_1: Object.freeze({ primary: 'Digit1', secondary: null, contexts: Object.freeze(['REBOOT']) }),
  REBOOT_SLOT_2: Object.freeze({ primary: 'Digit2', secondary: null, contexts: Object.freeze(['REBOOT']) }),
  REBOOT_SLOT_3: Object.freeze({ primary: 'Digit3', secondary: null, contexts: Object.freeze(['REBOOT']) }),
  REBOOT_SLOT_4: Object.freeze({ primary: 'Digit4', secondary: null, contexts: Object.freeze(['REBOOT']) }),
  REBOOT_SLOT_5: Object.freeze({ primary: 'Digit5', secondary: null, contexts: Object.freeze(['REBOOT']) }),
  REBOOT_SLOT_6: Object.freeze({ primary: 'Digit6', secondary: null, contexts: Object.freeze(['REBOOT']) }),
  WEAPON_SLOT_1: Object.freeze({ primary: 'Digit1', secondary: null, contexts: Object.freeze(['EGO']) }),
  WEAPON_SLOT_2: Object.freeze({ primary: 'Digit2', secondary: null, contexts: Object.freeze(['EGO']) }),
  WEAPON_SLOT_3: Object.freeze({ primary: 'Digit3', secondary: null, contexts: Object.freeze(['EGO']) }),
  QUICK_CHAT: Object.freeze({ primary: 'KeyV', secondary: null, contexts: Object.freeze(['GLOBAL']) }),
  TOP_DOWN_SNIPPET: Object.freeze({ primary: 'KeyT', secondary: null, contexts: Object.freeze(['EGO']) }),
  DRONE_CAMERA: Object.freeze({ primary: 'KeyK', secondary: null, contexts: Object.freeze(['GLOBAL']) }),
  SMART_PING: Object.freeze({ primary: 'MouseMiddle', secondary: 'KeyY', contexts: Object.freeze(['GLOBAL']) }),
  VOICE_PTT: Object.freeze({ primary: 'KeyC', secondary: null, contexts: Object.freeze(['GLOBAL']) }),
  TACTICAL_CEASEFIRE: Object.freeze({ primary: 'KeyP', secondary: null, contexts: Object.freeze(['GLOBAL']) }),
  MUTE_AUDIO: Object.freeze({ primary: 'KeyN', secondary: null, contexts: Object.freeze(['GLOBAL']) }),
  CONTEXT_HELP: Object.freeze({ primary: 'F1', secondary: null, contexts: Object.freeze(['GLOBAL']) }),
  FIELD_MANUAL: Object.freeze({ primary: 'Shift+F1', secondary: null, contexts: Object.freeze(['GLOBAL']) }),
  DEV_MODE: Object.freeze({ primary: 'F2', secondary: null, contexts: Object.freeze(['GLOBAL']) }),
  PAUSE_MENU: Object.freeze({ primary: 'Escape', secondary: null, contexts: Object.freeze(['GLOBAL']) }),
});

export const KEYBIND_PRESETS = Object.freeze({
  DEFAULT: DEFAULT_KEYBINDS_TABLE,
  LEGACY_CMD: Object.freeze({
    ...DEFAULT_KEYBINDS_TABLE,
    RELOAD: Object.freeze({ primary: 'Shift+KeyR', secondary: null, contexts: Object.freeze(['EGO']) }),
    INTERACT: Object.freeze({ primary: 'KeyF', secondary: null, contexts: Object.freeze(['EGO']) }),
    POSSESSION_UPLINK: Object.freeze({ primary: 'KeyB', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
    CMD_WAIT: Object.freeze({ primary: 'KeyQ', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
    CMD_FOLLOW: Object.freeze({ primary: 'KeyE', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
    CMD_COVER_ME: Object.freeze({ primary: 'KeyR', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
    CMD_FLANK_LEFT: Object.freeze({ primary: 'KeyF+Digit1', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
    CMD_FLANK_RIGHT: Object.freeze({ primary: 'KeyF+Digit2', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
    CMD_RETREAT: Object.freeze({ primary: 'KeyG', secondary: null, contexts: Object.freeze(['EGO', 'DRONE']) }),
    TOP_DOWN_SNIPPET: Object.freeze({ primary: 'KeyV', secondary: null, contexts: Object.freeze(['EGO']) }),
  }),
});

export const QUICK_CHAT_CATALOG = Object.freeze([
  Object.freeze({ id: 1, text: 'Angriff auf mein Ziel!' }),
  Object.freeze({ id: 2, text: 'Sammelpunkt bei GO_A!' }),
  Object.freeze({ id: 3, text: 'Flanke decken / Rückzug!' }),
  Object.freeze({ id: 4, text: 'Halte Position / Verteidigen!' }),
  Object.freeze({ id: 5, text: 'Brauche Luftpost / Munition hier!' }),
  Object.freeze({ id: 6, text: 'Reparatur / Techniker benötigt!' }),
  Object.freeze({ id: 7, text: 'Bitte Bereich mit Flare ausleuchten!' }),
  Object.freeze({ id: 8, text: 'Ziel markiert — Artillerie-Feuer!' }),
  Object.freeze({ id: 9, text: 'Tunnelbohrer-Alarm (Untergrund)!' }),
  Object.freeze({ id: 10, text: 'Panzer / Ace-Veteran gesichtet!' }),
  Object.freeze({ id: 11, text: 'Verstanden / Bin unterwegs!' }),
  Object.freeze({ id: 12, text: 'Bitte Waffenstillstand (Kurze Pause)!' }),
]);

export const VOICE_PACKS_PRESETS = Object.freeze({
  MILITAERISCH_KUEHL: Object.freeze({ id: 'MILITAERISCH_KUEHL', style: 'knapp, präzise Funkcodes' }),
  PATZIG_SOELDNER: Object.freeze({ id: 'PATZIG_SOELDNER', style: 'sarkastisch, locker' }),
  SYNTH_ANALYTISCH: Object.freeze({ id: 'SYNTH_ANALYTISCH', style: 'trocken, Prozent-/Telemetrie-Stil' }),
});

export const SQUAD_EMBLEM_CATALOG = Object.freeze({
  shieldShapeCount: 12,
  icons: Object.freeze([
    'blitz',
    'totenkopf',
    'zahnrad',
    'schild',
    'maulwurf',
    'adler',
    'stern',
    'fadenkreuz',
  ]),
  defaultEmblem: Object.freeze({
    shapeId: 0,
    iconId: 0,
    primaryColor: '#2979FF',
    accentColor: '#FFD600',
  }),
});

// =============================================================================
// 11. COMPLETE WEB AUDIO KEY REGISTRY — ALL 129 UNIQUE KEYS (01C_SPEC §6)
// Sum: 114 core + 6 v1.5 keys (bot_explode, cmd_*) + 9 Phase-4 keys = 129
// =============================================================================

function audioEntry(category, channel, wave, freqStart, freqEnd, duration, gain = 0.25, extra = {}) {
  return Object.freeze({
    category,
    channel,
    loop: Boolean(extra.loop),
    voiceCap: extra.voiceCap ?? null,
    synth: Object.freeze({
      wave,
      freqStart,
      freqEnd,
      duration,
      gain,
      noise: Boolean(extra.noise),
      filterFreq: extra.filterFreq ?? null,
      detune: extra.detune ?? 0,
    }),
  });
}

export const AUDIO_REGISTRY = Object.freeze({
  // Waffen (17, Master A.5)
  club: audioEntry('weapons', 'sfx', 'triangle', 180, 60, 0.14, 0.3, { noise: true, filterFreq: 500 }),
  pistol: audioEntry('weapons', 'sfx', 'sawtooth', 420, 90, 0.12, 0.26, { noise: true, filterFreq: 1800 }),
  smg: audioEntry('weapons', 'sfx', 'square', 520, 120, 0.08, 0.22, { noise: true, filterFreq: 2200 }),
  burst_rifle: audioEntry('weapons', 'sfx', 'sawtooth', 380, 110, 0.1, 0.26, { noise: true, filterFreq: 1600 }),
  mg: audioEntry('weapons', 'sfx', 'sawtooth', 260, 75, 0.1, 0.24, { noise: true, filterFreq: 1200, voiceCap: PERF_CONFIG.mgVoiceCap }),
  laser: audioEntry('weapons', 'sfx', 'sine', 1200, 320, 0.16, 0.22),
  railgun: audioEntry('weapons', 'sfx', 'sawtooth', 980, 65, 0.32, 0.34, { noise: true, filterFreq: 2400 }),
  shotgun: audioEntry('weapons', 'sfx', 'triangle', 220, 45, 0.24, 0.35, { noise: true, filterFreq: 900 }),
  mortar: audioEntry('weapons', 'sfx', 'sine', 140, 42, 0.38, 0.36, { noise: true, filterFreq: 450 }),
  emp: audioEntry('weapons', 'sfx', 'sine', 880, 110, 0.35, 0.28, { detune: 120 }),
  sniper_rifle: audioEntry('weapons', 'sfx', 'sawtooth', 640, 55, 0.28, 0.34, { noise: true, filterFreq: 2000 }),
  flamethrower: audioEntry('weapons', 'sfx', 'triangle', 120, 80, 0.22, 0.22, { noise: true, filterFreq: 700 }),
  rocket_launcher: audioEntry('weapons', 'sfx', 'sawtooth', 190, 48, 0.42, 0.36, { noise: true, filterFreq: 650 }),
  minigun: audioEntry('weapons', 'sfx', 'square', 300, 110, 0.07, 0.2, { noise: true, filterFreq: 1500 }),
  ricochet: audioEntry('weapons', 'sfx', 'sine', 1800, 520, 0.14, 0.2),
  weapon_switch: audioEntry('weapons', 'sfx', 'triangle', 500, 720, 0.07, 0.18),
  empty_click: audioEntry('weapons', 'sfx', 'square', 900, 400, 0.04, 0.14),

  // Welt (4, Master A.5)
  crate_break: audioEntry('world', 'sfx', 'triangle', 240, 70, 0.22, 0.28, { noise: true, filterFreq: 800 }),
  window_break: audioEntry('world', 'sfx', 'sine', 2400, 900, 0.2, 0.24, { noise: true, filterFreq: 4000 }),
  switch_activate: audioEntry('world', 'sfx', 'square', 440, 880, 0.12, 0.2),
  door_open: audioEntry('world', 'sfx', 'sawtooth', 110, 180, 0.35, 0.22, { filterFreq: 400 }),

  // Bewegung (8, Master A.5)
  step_player: audioEntry('movement', 'sfx', 'triangle', 110, 55, 0.07, 0.14, { noise: true, filterFreq: 350 }),
  step_scout: audioEntry('movement', 'sfx', 'triangle', 160, 80, 0.05, 0.1, { noise: true, filterFreq: 600 }),
  step_hunter: audioEntry('movement', 'sfx', 'triangle', 130, 65, 0.06, 0.12, { noise: true, filterFreq: 500 }),
  step_aegis: audioEntry('movement', 'sfx', 'square', 85, 40, 0.1, 0.18, { filterFreq: 260 }),
  step_leech: audioEntry('movement', 'sfx', 'sine', 220, 110, 0.06, 0.1),
  step_dog: audioEntry('movement', 'sfx', 'triangle', 210, 120, 0.04, 0.09),
  drone_hum: audioEntry('movement', 'sfx', 'sine', 165, 175, 0.6, 0.1, { loop: true }),
  tank_engine: audioEntry('movement', 'sfx', 'sawtooth', 58, 64, 0.8, 0.14, { loop: true, filterFreq: 220 }),

  // Bots & Kolonnen (6, Master A.5)
  bot_alert: audioEntry('bots', 'sfx', 'square', 660, 920, 0.12, 0.2),
  bot_hit: audioEntry('bots', 'sfx', 'triangle', 320, 120, 0.08, 0.22, { noise: true, filterFreq: 1400 }),
  bot_destroy: audioEntry('bots', 'sfx', 'sawtooth', 160, 35, 0.42, 0.34, { noise: true, filterFreq: 750 }),
  column_spawn: audioEntry('bots', 'sfx', 'sawtooth', 95, 220, 0.45, 0.26, { filterFreq: 600 }),
  aegis_deflect: audioEntry('bots', 'sfx', 'sine', 1400, 640, 0.12, 0.22),
  leech_attach: audioEntry('bots', 'sfx', 'square', 480, 180, 0.2, 0.2, { detune: 80 }),

  // Pickups & Nachschub (5, Master A.5)
  pickup_item: audioEntry('pickups', 'sfx', 'sine', 520, 880, 0.12, 0.2),
  pickup_medkit: audioEntry('pickups', 'sfx', 'sine', 440, 740, 0.18, 0.22),
  pickup_ammo: audioEntry('pickups', 'sfx', 'triangle', 380, 560, 0.14, 0.2),
  pickup_shield: audioEntry('pickups', 'sfx', 'sine', 620, 1080, 0.2, 0.22),
  mine_beep: audioEntry('pickups', 'sfx', 'square', 1100, 1100, 0.06, 0.18),

  // Possession, Flow & Musik (14, Master A.5)
  possession_uplink: audioEntry('flow', 'voiceSynth', 'sine', 280, 1120, 0.35, 0.24),
  possession_switch: audioEntry('flow', 'voiceSynth', 'triangle', 640, 960, 0.14, 0.22),
  possession_reboot: audioEntry('flow', 'voiceSynth', 'sawtooth', 180, 680, 0.4, 0.24),
  command_ack: audioEntry('flow', 'voiceSynth', 'sine', 760, 980, 0.09, 0.2),
  resupply: audioEntry('flow', 'sfx', 'triangle', 330, 660, 0.24, 0.22),
  level_start: audioEntry('flow', 'music', 'sawtooth', 220, 440, 0.55, 0.24),
  victory: audioEntry('flow', 'music', 'triangle', 440, 880, 0.8, 0.28),
  player_hit: audioEntry('flow', 'sfx', 'sawtooth', 180, 60, 0.14, 0.28, { noise: true, filterFreq: 600 }),
  shield_hit: audioEntry('flow', 'sfx', 'sine', 960, 360, 0.16, 0.24),
  player_death: audioEntry('flow', 'sfx', 'sawtooth', 220, 40, 0.65, 0.32),
  defeat_death: audioEntry('flow', 'music', 'sawtooth', 260, 75, 0.9, 0.28),
  menu_music: audioEntry('music', 'music', 'sine', 110, 110, 2.0, 0.14, { loop: true, filterFreq: 420 }),
  ambient_music: audioEntry('music', 'music', 'sine', 82, 82, 2.0, 0.14, { loop: true, filterFreq: 360 }),
  combat_music: audioEntry('music', 'music', 'sawtooth', 110, 146, 1.2, 0.18, { loop: true, filterFreq: 680 }),

  // Add-on 2 (1)
  overload_alarm: audioEntry('bots', 'sfx', 'square', 680, 940, 0.4, 0.28),

  // Add-on 3-v2 (9)
  ghost_ping: audioEntry('ui', 'voiceSynth', 'sine', 1020, 1320, 0.18, 0.2),
  breach_blast: audioEntry('world', 'sfx', 'sawtooth', 130, 32, 0.5, 0.38, { noise: true, filterFreq: 600 }),
  jammer_hum: audioEntry('environment', 'sfx', 'square', 92, 98, 0.6, 0.12, { loop: true, filterFreq: 300 }),
  radar_sweep: audioEntry('ui', 'voiceSynth', 'sine', 540, 1280, 0.28, 0.18),
  interceptor_zap: audioEntry('weapons', 'sfx', 'square', 1600, 420, 0.1, 0.22),
  relay_capture: audioEntry('flow', 'voiceSynth', 'triangle', 440, 880, 0.36, 0.24),
  flyover_jet: audioEntry('environment', 'sfx', 'sawtooth', 260, 85, 0.9, 0.26, { noise: true, filterFreq: 1100 }),
  cargo_drone_hum: audioEntry('movement', 'sfx', 'triangle', 120, 132, 0.7, 0.12, { loop: true }),
  flare_hiss: audioEntry('environment', 'sfx', 'triangle', 800, 500, 0.45, 0.18, { noise: true, filterFreq: 2600 }),

  // Add-on 5 (2)
  dome_deploy: audioEntry('bots', 'sfx', 'sine', 220, 840, 0.32, 0.26),
  dome_break: audioEntry('bots', 'sfx', 'sawtooth', 920, 120, 0.36, 0.3, { noise: true, filterFreq: 2200 }),

  // Add-on 6-v3 (3)
  net_connect: audioEntry('net', 'ui', 'sine', 480, 760, 0.16, 0.18),
  net_invite: audioEntry('net', 'ui', 'triangle', 620, 930, 0.2, 0.2),
  wego_lock: audioEntry('net', 'voiceSynth', 'square', 520, 260, 0.18, 0.22),

  // Add-on 7 (4)
  chip_stamp: audioEntry('ui', 'sfx', 'triangle', 740, 520, 0.08, 0.18),
  wreck_salvage: audioEntry('world', 'sfx', 'sawtooth', 260, 540, 0.28, 0.2),
  iff_static: audioEntry('environment', 'sfx', 'square', 900, 300, 0.25, 0.16, { noise: true, filterFreq: 2400 }),
  vip_rescued: audioEntry('flow', 'music', 'sine', 523, 1046, 0.5, 0.26),

  // Add-on 8-v2 (9)
  earthquake_rumble: audioEntry('environment', 'sfx', 'sawtooth', 52, 34, 0.9, 0.34, { noise: true, filterFreq: 180 }),
  sandstorm_howl: audioEntry('environment', 'sfx', 'triangle', 260, 190, 1.0, 0.16, { loop: true, noise: true, filterFreq: 520 }),
  thermal_hiss: audioEntry('environment', 'sfx', 'triangle', 700, 420, 0.8, 0.16, { loop: true, noise: true, filterFreq: 2800 }),
  ground_surge: audioEntry('environment', 'sfx', 'sawtooth', 160, 480, 0.65, 0.28),
  flood_fill_snap: audioEntry('ui', 'sfx', 'sine', 820, 1200, 0.08, 0.16),
  flare_ignite: audioEntry('weapons', 'sfx', 'triangle', 320, 1100, 0.2, 0.22, { noise: true, filterFreq: 1800 }),
  cargo_drone_flyby: audioEntry('environment', 'sfx', 'triangle', 210, 110, 0.7, 0.22, { noise: true, filterFreq: 750 }),
  crate_land_thud: audioEntry('world', 'sfx', 'sine', 120, 42, 0.24, 0.32),
  decoy_trap_buzz: audioEntry('bots', 'sfx', 'square', 340, 120, 0.22, 0.2),

  // Add-on 9-v3 (13)
  eject_whoosh: audioEntry('flow', 'sfx', 'triangle', 280, 960, 0.3, 0.26, { noise: true, filterFreq: 1600 }),
  turret_hack_chirp: audioEntry('bots', 'voiceSynth', 'sine', 1200, 1800, 0.14, 0.18),
  mole_dig_rumble: audioEntry('sapper', 'sfx', 'sawtooth', 75, 55, 0.8, 0.2, { loop: true, noise: true, filterFreq: 260 }),
  c4_beep_fast: audioEntry('sapper', 'sfx', 'square', 1480, 1480, 0.06, 0.22),
  thumper_pulse: audioEntry('sapper', 'sfx', 'sine', 110, 38, 0.34, 0.32),
  depth_charge_boom: audioEntry('sapper', 'sfx', 'sawtooth', 125, 28, 0.55, 0.38, { noise: true, filterFreq: 420 }),
  ground_slam_thud: audioEntry('sapper', 'sfx', 'sine', 140, 32, 0.36, 0.36, { noise: true, filterFreq: 380 }),
  mag_pulse_snap: audioEntry('sapper', 'sfx', 'square', 920, 180, 0.2, 0.26),
  ceasefire_horn: audioEntry('net', 'voiceSynth', 'sawtooth', 180, 150, 0.65, 0.26, { filterFreq: 520 }),
  quick_chat_ping: audioEntry('net', 'voiceSynth', 'sine', 880, 1180, 0.1, 0.18),
  overdrive_siren: audioEntry('flow', 'sfx', 'sawtooth', 480, 960, 0.65, 0.24),
  ammo_cookoff_boom: audioEntry('world', 'sfx', 'sawtooth', 145, 30, 0.52, 0.36, { noise: true, filterFreq: 640 }),
  smart_ping_chirp: audioEntry('ui', 'voiceSynth', 'sine', 1120, 1520, 0.1, 0.18),

  // Add-on 10-v2 (4)
  contract_complete_fanfare: audioEntry('flow', 'music', 'triangle', 523, 1046, 0.55, 0.24),
  replay_laser_ping: audioEntry('ui', 'sfx', 'sine', 1420, 920, 0.1, 0.16),
  mvp_spotlight_hum: audioEntry('flow', 'music', 'sine', 140, 145, 0.9, 0.14, { loop: true }),
  black_market_deal: audioEntry('ui', 'sfx', 'triangle', 320, 640, 0.22, 0.2),

  // Add-on 11 (4)
  recon_jet_flyby: audioEntry('environment', 'sfx', 'sawtooth', 320, 95, 0.85, 0.26, { noise: true, filterFreq: 1300 }),
  tow_cable_latch: audioEntry('bots', 'sfx', 'square', 420, 260, 0.15, 0.2),
  minimap_sketch_tick: audioEntry('ui', 'sfx', 'sine', 1200, 1000, 0.03, 0.12),
  coach_tip_chime: audioEntry('ui', 'voiceSynth', 'sine', 660, 990, 0.18, 0.16),

  // Add-on 12 (3)
  rank_up_fanfare: audioEntry('flow', 'music', 'triangle', 440, 1175, 0.72, 0.28),
  intel_decrypt_beep: audioEntry('ui', 'voiceSynth', 'square', 980, 1340, 0.1, 0.16),
  shutter_snap: audioEntry('ui', 'sfx', 'triangle', 1400, 420, 0.07, 0.2, { noise: true, filterFreq: 3200 }),

  // Add-on 13 (2)
  leaderboard_rank_up: audioEntry('ui', 'music', 'sine', 587, 1175, 0.45, 0.22),
  rival_alert_ping: audioEntry('net', 'voiceSynth', 'square', 720, 480, 0.18, 0.2),

  // Add-on 14 (3)
  all_chat_open_chime: audioEntry('net', 'ui', 'sine', 520, 780, 0.16, 0.16),
  director_cam_whoosh: audioEntry('ui', 'sfx', 'triangle', 220, 620, 0.24, 0.18, { noise: true, filterFreq: 950 }),
  dispatch_card_stamp: audioEntry('ui', 'sfx', 'square', 220, 88, 0.14, 0.24, { noise: true, filterFreq: 700 }),

  // Add-on 15 (2)
  ui_setting_tick: audioEntry('ui', 'sfx', 'sine', 840, 980, 0.04, 0.14),
  backup_complete_chime: audioEntry('ui', 'sfx', 'sine', 523, 784, 0.26, 0.22),

  // Add-on 17 (1)
  codex_page_flip: audioEntry('ui', 'sfx', 'triangle', 920, 440, 0.09, 0.14, { noise: true, filterFreq: 2600 }),

  // v1.5 Keys (6, unified into AUDIO_REGISTRY in Phase 1)
  bot_explode: audioEntry('combat', 'sfx', 'sawtooth', 135, 28, 0.48, 0.36, { noise: true, filterFreq: 520 }),
  cmd_wait: audioEntry('comms', 'voiceSynth', 'triangle', 520, 440, 0.14, 0.2),
  cmd_follow: audioEntry('comms', 'voiceSynth', 'sine', 540, 760, 0.14, 0.2),
  cmd_guard: audioEntry('comms', 'voiceSynth', 'square', 420, 620, 0.16, 0.18, { filterFreq: 1400 }),
  cmd_flank: audioEntry('comms', 'voiceSynth', 'sawtooth', 620, 920, 0.15, 0.18, { filterFreq: 1800 }),
  cmd_retreat: audioEntry('comms', 'voiceSynth', 'triangle', 680, 340, 0.18, 0.2),

  // Phase 4: Main-submenu themes (subtabs keep parent melody) & reload/weapon-ready keys (9 -> 129 total)
  menu_main: audioEntry('music', 'music', 'sine', 110, 146.83, 1.6, 0.14),
  menu_workshop: audioEntry('music', 'music', 'triangle', 130.81, 164.81, 1.4, 0.13),
  menu_chip_editor: audioEntry('music', 'music', 'sine', 146.83, 220, 1.4, 0.12),
  menu_gallery: audioEntry('music', 'music', 'triangle', 123.47, 185, 1.5, 0.12),
  menu_codex: audioEntry('music', 'music', 'sine', 98, 130.81, 1.5, 0.11),
  menu_settings: audioEntry('music', 'music', 'sine', 103.83, 155.56, 1.4, 0.11),
  weapon_reload_start: audioEntry('combat', 'sfx', 'square', 360, 210, 0.08, 0.18, { filterFreq: 1200 }),
  weapon_reload_done: audioEntry('combat', 'sfx', 'triangle', 480, 720, 0.09, 0.2),
  weapon_ready: audioEntry('combat', 'sfx', 'sine', 640, 880, 0.07, 0.18),
});

export const AUDIO_KEYS = Object.freeze(Object.keys(AUDIO_REGISTRY));

export const ADAPTIVE_SYNTH_SCORE_STAGES = Object.freeze({
  STAGE_1_RECON: Object.freeze({
    id: 'STAGE_1_RECON',
    label: 'Aufklärung / Kein Kontakt',
    droneFreqHz: 65.41,
    pulseHz: 0,
    chordHz: Object.freeze([]),
    filterHz: 260,
    gain: 0.09,
  }),
  STAGE_2_CONTACT: Object.freeze({
    id: 'STAGE_2_CONTACT',
    label: 'Feindkontakt / Alarm',
    droneFreqHz: 82.41,
    pulseHz: 2.0,
    chordHz: Object.freeze([164.81, 196.0]),
    filterHz: 680,
    gain: 0.13,
  }),
  STAGE_3_OVERDRIVE: Object.freeze({
    id: 'STAGE_3_OVERDRIVE',
    label: 'FINAL_PUSH_OVERDRIVE / Finale',
    droneFreqHz: 110.0,
    pulseHz: 4.0,
    chordHz: Object.freeze([220.0, 261.63, 329.63]),
    filterHz: 1200,
    gain: 0.17,
  }),
});

export const ADAPTIVE_SCORE_THRESHOLDS = Object.freeze({
  contactThreat: 0.25,
  overdriveThreat: 0.85,
});

export const AUDIO_DEFAULTS = Object.freeze({
  master: 0.8,
  sfx: 0.85,
  music: 0.6,
  voiceSynth: 0.75,
  adaptiveScore: true,
  muted: false,
  bunkerReverbDefaultMix: 0.0,
  reverbDurationSec: 1.4,
  reverbDecay: 2.6,
});

export const USER_SETTINGS_DEFAULTS = Object.freeze({
  graphics: Object.freeze({
    preset: 'standard',
    particleDensity: 1.0,
    shadows: false,
    bloom: false,
    cullDist: 70,
    fpsCounter: true,
    colorblind: 'STANDARD',
    hudScale: 1.0,
    screenShake: 1.0,
    menuBackground: 'flyover',
    crosshairNeutralColor: '#39FF14',
  }),
  audio: Object.freeze({
    master: AUDIO_DEFAULTS.master,
    sfx: AUDIO_DEFAULTS.sfx,
    music: AUDIO_DEFAULTS.music,
    voiceSynth: AUDIO_DEFAULTS.voiceSynth,
    adaptiveScore: AUDIO_DEFAULTS.adaptiveScore,
    muted: AUDIO_DEFAULTS.muted,
    voiceMode: 'TEXT_SCHNELLFUNK',
    micDeviceId: '',
    micGain: 1.0,
    noiseSuppression: true,
    gagReverseBeep: true,
    gagElevatorMusic: true,
    gagHomeQuietZone: true,
  }),
  controls: Object.freeze({
    mouseSens: 1.0,
    invertY: false,
    droneScrollSpeed: 1.0,
    touchpadMode: false,
    keybindPreset: 'DEFAULT',
    keybinds: Object.freeze({}),
  }),
  gameplay: Object.freeze({
    defaultEnvReflex: 'AUTO_TACTICAL',
    emergencyEject: true,
    killcamEnabled: true,
    defaultVoicePack: 'MILITAERISCH_KUEHL',
    testerMode: false,
    tooltipDelayMs: 300,
    showProTips: true,
    stadiumGagsEnabled: true,
  }),
  cloud: Object.freeze({
    enabled: false,
    endpointUrl: '',
    lastSyncAt: 0,
  }),
});

export const EPILEPSY_SAFETY_CONFIG = Object.freeze({
  maxFlashSec: 0.10,
  maxPulseHz: 1.0,
  maxLampFlickerRadPerSec: 4.0,
  maxLedBlinkHz: 1.0,
});

export const MUZZLE_FLASH_CONFIG = Object.freeze({
  defaultDurationSec: 0.06,
  maxDurationSec: 0.08,
  epilepsyCapSec: 0.10,
  scaleByWeaponClass: Object.freeze({
    default: 1.0,
    pistol: 0.75,
    smg: 0.85,
    rifle: 1.0,
    shotgun: 1.25,
    sniper: 1.15,
    railgun: 1.35,
    cannon: 1.65,
    mortar: 1.55,
    minigun: 1.1,
  }),
});

export const COMBAT_FEEDBACK_CONFIG = Object.freeze({
  hitFlashDurationSec: 0.10,
  hitMarkerDurationSec: 0.10,
  lowHpThreshold: 0.30,
  lowAmmoThreshold: 0.25,
  directionIndicatorSec: 0.85,
  maxCrosshairPulseHz: 1.0,
  screenShakeCap: 0.22,
  killFeedMaxEntries: 4,
  killFeedTtlSec: 4.5,
  crosshairColors: Object.freeze({
    neutral: '#39FF14',
    neutralAlt: '#FFB300',
    in_range: '#FF1744',
    destructible: '#FF6D00',
    out_of_range: '#FFD600',
    tankMouse: '#FFB300',
    tankBarrel: '#00E676',
    outline: '#05080d',
  }),
  hitMarkerColors: Object.freeze({
    hit: '#FFD600',
    armor: '#FFD600',
    out_of_range: '#FFD600',
    shield: '#2979FF',
    crit: '#FF6D00',
    kill: '#FF1744',
    miss: '#94a3b8',
  }),
});
