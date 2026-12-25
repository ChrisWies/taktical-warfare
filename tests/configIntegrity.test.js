import assert from 'node:assert/strict';
import test from 'node:test';

import {
  AUDIO_KEYS,
  AUDIO_REGISTRY,
  BLACK_MARKET_MOD_IDS,
  BLACK_MARKET_PROTOTYPES_CATALOG,
  CHASSIS_IDS,
  CHASSIS_STATS,
  CHIP_CATALOG,
  CHIP_COSTS,
  CHIP_IDS,
  COLORBLIND_PALETTES,
  COMMANDER_RANKS_TABLE,
  GADGETS_CATALOG,
  STORAGE_KEYS,
  TROPHY_CABINET_MILESTONES,
  WEAPON_IDS,
  WEAPONS_REGISTRY,
  calculatePowerScore,
  getPowerBracket,
  getUpgradedWeaponStats,
} from '../src/config/balanceConfig.js';
import * as adaptiveSynthScoreModule from '../src/audio/adaptiveSynthScore.js';
import * as audioEngineModule from '../src/audio/audioEngine.js';
import { createAudioEngine, trimLeadingSilence } from '../src/audio/audioEngine.js';
import * as assetLoaderModule from '../src/core/assetLoader.js';
import * as eventBusModule from '../src/core/eventBus.js';
import * as keybindManagerModule from '../src/core/keybindManager.js';
import * as rngModule from '../src/core/rng.js';
import * as stateModule from '../src/core/state.js';
import * as inputRouterModule from '../src/gameplay/inputRouter.js';
import * as backupVaultModule from '../src/storage/backupVault.js';
import * as saveManagerModule from '../src/storage/saveManager.js';
import * as devModeModule from '../src/tools/devMode.js';

test('SOT catalog counts match 01_SPEC_BALANCE_DATA.md exactly', () => {
  assert.equal(CHASSIS_IDS.length, 17);
  assert.equal(WEAPON_IDS.length, 20);
  assert.equal(CHIP_IDS.length, 62);
  assert.equal(Object.keys(CHIP_COSTS).length, 62);
  assert.equal(BLACK_MARKET_MOD_IDS.length, 6);
  assert.equal(COMMANDER_RANKS_TABLE.length, 10);
  assert.equal(TROPHY_CABINET_MILESTONES.length, 12);
  assert.equal(Object.keys(COLORBLIND_PALETTES).length, 4);
  assert.equal(AUDIO_KEYS.length, 129);
  assert.equal(new Set(AUDIO_KEYS).size, 129);
  for (const k of ['bot_explode', 'cmd_wait', 'cmd_follow', 'cmd_guard', 'cmd_flank', 'cmd_retreat']) {
    assert.ok(AUDIO_REGISTRY[k], `Missing unified v1.5 audio key ${k}`);
    assert.ok(AUDIO_REGISTRY[k].channel && AUDIO_REGISTRY[k].synth, `Invalid entry for ${k}`);
  }
  assert.equal(STORAGE_KEYS.INDEXEDDB_NAME, 'tactical_warfare_db_v1');
  assert.equal(STORAGE_KEYS.SCHEMA_VERSION, '1.4-final');

  const counts = { SENSOR: 0, AKTION: 0, BEDINGUNG: 0, FUNK: 0 };
  for (const id of CHIP_IDS) {
    counts[CHIP_CATALOG[id].category] += 1;
  }
  assert.deepEqual(counts, { SENSOR: 15, AKTION: 26, BEDINGUNG: 15, FUNK: 6 });
});

test('All units, weapons, chips, gadgets, and black market mods have shortDesc and proTip', () => {
  const catalogs = [
    ['CHASSIS_STATS', CHASSIS_STATS],
    ['WEAPONS_REGISTRY', WEAPONS_REGISTRY],
    ['CHIP_CATALOG', CHIP_CATALOG],
    ['GADGETS_CATALOG', GADGETS_CATALOG],
    ['BLACK_MARKET_PROTOTYPES_CATALOG', BLACK_MARKET_PROTOTYPES_CATALOG],
  ];
  for (const [label, table] of catalogs) {
    for (const [id, entry] of Object.entries(table)) {
      assert.ok(typeof entry.shortDesc === 'string' && entry.shortDesc.length > 0, `${label}.${id} missing shortDesc`);
      assert.ok(typeof entry.proTip === 'string' && entry.proTip.length > 0, `${label}.${id} missing proTip`);
    }
  }
});

test('Critical weapon & chip rules match spec', () => {
  assert.equal(WEAPONS_REGISTRY.LASER.bounces, 3);
  assert.equal(WEAPONS_REGISTRY.RAILGUN.piercing, true);
  assert.equal(WEAPONS_REGISTRY.RAILGUN.domePenetration, 0.5);
  assert.equal(WEAPONS_REGISTRY.SHOTGUN.damage, 8);
  assert.equal(WEAPONS_REGISTRY.SHOTGUN.pellets, 8);
  assert.equal(WEAPONS_REGISTRY.EMERGENCY_PISTOL.infiniteAmmo, true);
  assert.ok(CHIP_CATALOG.A_MINE.forbiddenChassis.includes('mine_dog'));
  assert.deepEqual(CHIP_CATALOG.A_PLACE_MINE.allowedChassis, ['mine_dog']);
  assert.deepEqual(CHIP_CATALOG.A_OVERLOAD.allowedChassis, ['juggernaut']);

  // Sniper optic upgrade caps at 48m.
  const upgradedSniper = getUpgradedWeaponStats('SNIPER_RIFLE', 5);
  assert.equal(upgradedSniper.optimalRange, 48);
  assert.equal(upgradedSniper.powerScoreBonus, 160);
});

test('Power-Score formula and brackets calculate accurately', () => {
  const score = calculatePowerScore({
    chassisId: 'hunter',
    weaponUpgradeLv: 3,
    moduleCost: 60,
    chipCost: 10,
  });
  // 85 + (2 * 40) + 60 + (10 * 15) = 375
  assert.equal(score, 375);
  assert.equal(getPowerBracket(375), 'BRONZE');
  assert.equal(getPowerBracket(750), 'SILBER');
  assert.equal(getPowerBracket(1800), 'GOLD');
  assert.equal(getPowerBracket(3000), 'HEAVY');
});

test('Audio engine covers 129 synth fallbacks, leading silence trim, MG cap=4, and threat decay', () => {
  const engine = createAudioEngine();
  engine.init();

  for (const key of AUDIO_KEYS) {
    assert.equal(engine.hasSynthFallback(key), true, `Missing synth fallback for ${key}`);
    assert.ok(AUDIO_REGISTRY[key].channel, `Missing channel for ${key}`);
  }

  // Leading silence trim (> 0.02 threshold).
  const samples = new Float32Array([0, 0.005, 0.015, 0.02, 0.25, 0.5]);
  const trimmed = trimLeadingSilence(samples, 1000, 0.02);
  assert.equal(trimmed.offsetSamples, 4);
  assert.equal(trimmed.offsetSec, 0.004);

  // MG voice cap max = 4.
  for (let i = 0; i < 6; i += 1) {
    engine.play('mg');
  }
  assert.equal(engine.getActiveVoiceCount('mg'), 4);

  // Threat crossfade & 3.0s smooth decay + 3-stage adaptive score.
  engine.setThreatLevel(1.0);
  assert.equal(engine.exportState().scoreState.stageId, 'STAGE_3_OVERDRIVE');
  assert.equal(engine.exportState().musicMix.combatGain, 1);

  engine.update(1.5);
  const mid = engine.exportState();
  assert.ok(Math.abs(mid.threatLevel - 0.5) < 0.001);
  assert.equal(mid.scoreState.stageId, 'STAGE_2_CONTACT');

  engine.update(2.0);
  const calm = engine.exportState();
  assert.equal(calm.threatLevel, 0);
  assert.equal(calm.scoreState.stageId, 'STAGE_1_RECON');
  assert.equal(calm.musicMix.ambientGain, 1);

  engine.dispose();
});

test('All P0 runtime modules satisfy strict Module Interface Contract', () => {
  const required = ['init', 'update', 'exportState', 'importState', 'dispose'];
  const modules = [
    ['eventBus', eventBusModule],
    ['state', stateModule],
    ['keybindManager', keybindManagerModule],
    ['rng', rngModule],
    ['assetLoader', assetLoaderModule],
    ['inputRouter', inputRouterModule],
    ['saveManager', saveManagerModule],
    ['backupVault', backupVaultModule],
    ['adaptiveSynthScore', adaptiveSynthScoreModule],
    ['audioEngine', audioEngineModule],
    ['devMode', devModeModule],
  ];
  for (const [name, mod] of modules) {
    for (const fnName of required) {
      assert.equal(typeof mod[fnName], 'function', `${name} missing ${fnName}()`);
    }
  }
});
