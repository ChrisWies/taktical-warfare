import assert from 'node:assert/strict';
import test from 'node:test';

import { STORAGE_KEYS } from '../src/config/balanceConfig.js';
import { createEventBus } from '../src/core/eventBus.js';
import { createStore } from '../src/core/state.js';
import {
  computeChecksum,
  createBackupVault,
  getBackupFilename,
} from '../src/storage/backupVault.js';
import {
  createSaveManager,
  formatExportFilename,
  migrateSave,
} from '../src/storage/saveManager.js';

test('SaveManager uses tactical_warfare_db_v1 and schemaVersion 1.4-final', async () => {
  const manager = createSaveManager();
  manager.init();
  assert.equal(manager.getDbName(), 'tactical_warfare_db_v1');
  assert.equal(manager.getSchemaVersion(), '1.4-final');

  const profile = await manager.loadProfile();
  assert.equal(profile.schemaVersion, '1.4-final');
  assert.equal(profile.onboardingState.bootcampCompleted.length, 10);
  assert.deepEqual(profile.squadState.unlockedUnits, ['scout', 'hunter', 'aegis', 'mule', 'mortar']);
  manager.dispose();
});

test('migrateSave upgrades 1.4 / 1.4-addon* saves, expands bootcamp 6->10, and skips bootcamp when progressed', () => {
  const legacySave = {
    schemaVersion: '1.4-addon5',
    squadState: {
      scrap: 240,
      arenaRating: 1000,
      unlockedUnits: ['ghost'],
    },
    onboardingState: {
      bootcampCompleted: [true, true, true, false, false, false],
      bootcampSkipped: false,
    },
  };

  const migrated = migrateSave(legacySave);
  assert.equal(migrated.schemaVersion, '1.4-final');
  assert.equal(migrated.onboardingState.bootcampCompleted.length, 10);
  assert.deepEqual(migrated.onboardingState.bootcampCompleted, [
    true, true, true, false, false, false, false, false, false, false,
  ]);
  assert.equal(migrated.onboardingState.bootcampSkipped, true);
  assert.equal(migrated.squadState.scrap, 240);
  for (const starter of ['scout', 'hunter', 'aegis', 'mule', 'mortar', 'ghost']) {
    assert.ok(migrated.squadState.unlockedUnits.includes(starter));
  }

  // Legacy arenaRating > 1000 also triggers bootcampSkipped = true.
  const ratedLegacy = migrateSave({
    schemaVersion: '1.4',
    squadState: { arenaRating: 1120, scrap: 0 },
  });
  assert.equal(ratedLegacy.onboardingState.bootcampSkipped, true);
  assert.equal(ratedLegacy.onboardingState.bootcampCompleted.length, 10);

  // Fresh null input falls back safely to defaults.
  const fallback = migrateSave(null);
  assert.equal(fallback.schemaVersion, '1.4-final');
  assert.equal(fallback.onboardingState.bootcampSkipped, false);
});

test('Ring buffers enforce max 10 replays and max 100 battleLogs and statsRuns', async () => {
  const manager = createSaveManager();
  manager.init();

  for (let i = 0; i < 15; i += 1) {
    await manager.saveReplay({ id: `r_${i}`, savedAt: i });
  }
  const replays = await manager.listReplays();
  assert.equal(replays.length, 10);
  assert.equal(replays[0].id, 'r_5');
  assert.equal(replays[9].id, 'r_14');

  for (let i = 0; i < 110; i += 1) {
    await manager.appendBattleLog({ id: `b_${i}`, savedAt: i });
    await manager.appendStatsRun('bot_alpha', { runIndex: i, savedAt: i });
  }
  const logs = await manager.listBattleLogs();
  assert.equal(logs.length, 100);
  assert.equal(logs[0].id, 'b_10');
  assert.equal(logs[99].id, 'b_109');

  const allStores = await manager.exportAllStores();
  const statsEntry = allStores.statsRuns.find(([k]) => k === 'bot_alpha');
  assert.equal(statsEntry[1].length, 100);
  assert.equal(statsEntry[1][0].runIndex, 10);

  manager.dispose();
});

test('resetProfile requires double confirmation token', async () => {
  const manager = createSaveManager();
  manager.init();
  const profile = await manager.loadProfile();
  profile.squadState.scrap = 999;
  await manager.saveProfile(profile);

  const denied1 = await manager.resetProfile(false, STORAGE_KEYS.RESET_CONFIRM_TOKEN);
  assert.equal(denied1.ok, false);
  const denied2 = await manager.resetProfile(true, 'WRONG_TOKEN');
  assert.equal(denied2.ok, false);
  assert.equal((await manager.loadProfile()).squadState.scrap, 999);

  const ok = await manager.resetProfile(true, STORAGE_KEYS.RESET_CONFIRM_TOKEN);
  assert.equal(ok.ok, true);
  assert.equal((await manager.loadProfile()).squadState.scrap, 0);
  manager.dispose();
});

test('BackupVault roundtrips gzipped .twarfare.bak, legacy .warfare.bak JSON, and rejects tampering', async () => {
  const bus = createEventBus();
  const audioEvents = [];
  bus.on('audio:play', (evt) => audioEvents.push(evt.key));

  const manager = createSaveManager();
  manager.init();
  const store = createStore(bus);
  store.init({ eventBus: bus });

  const vault = createBackupVault({ saves: manager, stateStore: store, bus });
  vault.init();

  const profile = await manager.loadProfile();
  profile.commanderIdentity.callsign = 'Valkyrie';
  profile.squadState.scrap = 777;
  await manager.saveProfile(profile);
  await manager.saveCustomMap({ id: 'arena_1', name: 'Iron Grid' });

  const date = new Date('2026-12-23T02:00:00Z');
  assert.equal(getBackupFilename(date), 'TACTICAL_WARFARE_BACKUP_2026-12-23.twarfare.bak');
  assert.equal(formatExportFilename('replay', 'match', date), 'TW_REPLAY_20261223_0200.replay.json');

  // Gzipped .twarfare.bak roundtrip.
  const backup = await vault.createBackup({ compress: true, date });
  assert.equal(backup.filename, 'TACTICAL_WARFARE_BACKUP_2026-12-23.twarfare.bak');
  assert.ok(audioEvents.includes('backup_complete_chime'));

  await manager.resetProfile(true, STORAGE_KEYS.RESET_CONFIRM_TOKEN);
  assert.equal((await manager.loadProfile()).squadState.scrap, 0);

  const restored = await vault.restoreBackup(backup.bytes, backup.filename);
  assert.equal(restored.ok, true);
  assert.equal(restored.profile.commanderIdentity.callsign, 'Valkyrie');
  assert.equal(restored.profile.squadState.scrap, 777);
  assert.equal((await manager.listCustomMaps()).length, 1);

  // Legacy .warfare.bak plain JSON + legacy dbName warfare_db_v1.
  const legacyPayload = {
    schemaVersion: '1.4-addon9',
    dbName: 'warfare_db_v1',
    stores: {
      profile: [['main', { schemaVersion: '1.4-addon9', squadState: { scrap: 321 } }]],
      replays: [],
      battleLogs: [],
      statsRuns: [],
      customMaps: [],
    },
    localStorage: {},
  };
  const legacyChecksum = await computeChecksum(JSON.stringify(legacyPayload));
  const legacyJson = JSON.stringify({
    schemaVersion: '1.4-addon9',
    dbName: 'warfare_db_v1',
    checksum: legacyChecksum,
    payload: legacyPayload,
  });
  const legacyRes = await vault.restoreBackup(legacyJson, 'old_backup.warfare.bak');
  assert.equal(legacyRes.ok, true);
  assert.equal(legacyRes.profile.schemaVersion, '1.4-final');
  assert.equal(legacyRes.profile.squadState.scrap, 321);
  assert.equal(legacyRes.profile.onboardingState.bootcampSkipped, true);

  // Tampered checksum rejected.
  const tamperedJson = legacyJson.replace('321', '99999');
  await assert.rejects(() => vault.restoreBackup(tamperedJson, 'tampered.twarfare.bak'), /checksum/i);

  // Invalid extension rejected.
  await assert.rejects(() => vault.restoreBackup(legacyJson, 'bad.txt'), /extension/i);

  vault.dispose();
  manager.dispose();
  bus.dispose();
});
