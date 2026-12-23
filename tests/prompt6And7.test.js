import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BRANDING,
  MINIMAP_SHAPES,
  PERF_CONFIG,
  RADAR_WEIGHTS,
  TROPHY_CABINET_MILESTONES,
} from '../src/config/balanceConfig.js';
import { combatHud } from '../src/ui/combatHud.js';
import {
  DISPATCH_HEIGHT,
  DISPATCH_WIDTH,
  buildDispatchPayload,
  dispatchCard,
} from '../src/ui/dispatchCard.js';
import { fieldManualModal } from '../src/ui/fieldManualModal.js';
import { minimap } from '../src/ui/minimap.js';
import {
  MVP_TITLES,
  generateCoachTips,
  mvpPodium,
  selectMvpAwards,
} from '../src/ui/mvpPodium.js';
import { settingsModal } from '../src/ui/settingsModal.js';
import { tooltipManager } from '../src/ui/tooltipManager.js';
import { uiManager } from '../src/ui/ui.js';
import { workshopView } from '../src/ui/workshopView.js';
import { devMode } from '../src/tools/devMode.js';
import { editorSystem } from '../src/tools/editor.js';
import {
  HIGHLIGHT_PINS,
  REPLAY_SPEEDS,
  computeRadarDelta,
  computeRadarMetrics,
  createReplayRecorder,
  replayRecorder,
} from '../src/gameplay/replayRecorder.js';

test('Prompt 6 & 7: strict Module Interface Contract across all new and existing UI/Editor/Replay modules', () => {
  const mods = [
    replayRecorder,
    mvpPodium,
    dispatchCard,
    uiManager,
    minimap,
    combatHud,
    workshopView,
    settingsModal,
    tooltipManager,
    fieldManualModal,
    editorSystem,
    devMode,
  ];
  for (const mod of mods) {
    assert.equal(typeof mod.init, 'function');
    assert.equal(typeof mod.update, 'function');
    assert.equal(typeof mod.exportState, 'function');
    assert.equal(typeof mod.importState, 'function');
    assert.equal(typeof mod.dispose, 'function');
    mod.init({});
    const st = mod.exportState();
    assert.equal(typeof st, 'object');
    mod.update(0.016, {});
    mod.dispose();
  }
});

test('Prompt 6.1: Editor System supports projection toggle, symmetry, and 2D-BFS Map-TÜV state', () => {
  editorSystem.init({});
  const s0 = editorSystem.exportState();
  assert.equal(s0.initialized, true);
  assert.equal(s0.viewProjection, '2D_ORTHO');
  assert.equal(typeof s0.tuvOk, 'boolean');

  editorSystem.importState({ viewProjection: '3D_ISO', symmetryMode: 'HEX3', activeMode: 'sector' });
  const s1 = editorSystem.exportState();
  assert.equal(s1.viewProjection, '3D_ISO');
  assert.equal(s1.symmetryMode, 'HEX3');
  assert.equal(s1.activeMode, 'sector');
  editorSystem.dispose();
});

test('Prompt 6.2: replayRecorder 0.25s ring buffer, highlight pins, X-Ray inspector & 4-axis radar weights', () => {
  const rec = createReplayRecorder();
  rec.init({});
  rec.startRecording({ id: 'test_run', arenaId: 'bunker_hof', title: 'TestGefecht' });

  const sampleUnits = [
    { id: 'u1', name: 'SCOUT', chassisId: 'scout', team: 'ALLY', hp: 110, maxHp: 140, armor: 18, ammo: 18, maxAmmo: 24, stance: 'FLANK', targetId: 'e1', activeChip: 'C_NO_LOS -> A_FLANK', x: 2, z: 3 },
    { id: 'e1', name: 'AEGIS', chassisId: 'aegis', team: 'ENEMY', hp: 200, maxHp: 300, armor: 55, ammo: 10, maxAmmo: 20, stance: 'HOLD', targetId: 'u1', activeChip: 'C_IN_RANGE -> A_FIRE', x: 10, z: -2 },
  ];

  // Sample 0.25s throttle check
  assert.equal(rec.recordFrame(0.0, sampleUnits), true);
  assert.equal(rec.recordFrame(0.1, sampleUnits), false);
  assert.equal(rec.recordFrame(0.26, sampleUnits), true);
  assert.equal(rec.recordEvent('GO_CODE', 'GO_A Flanke', 'YELLOW', { unitId: 'u1' }).pin, HIGHLIGHT_PINS.YELLOW.id);

  const stopped = rec.stopRecording('VICTORY', { damageDealt: 1450, kills: 3 });
  assert.equal(stopped.outcome, 'VICTORY');
  assert.equal(stopped.frames.length, 2);

  // Max 10 replays ring buffer check
  for (let i = 0; i < 12; i += 1) {
    rec.startRecording({ id: `ring_${i}` });
    rec.recordFrame(0.0, sampleUnits);
    rec.stopRecording('VICTORY', {});
  }
  assert.equal(rec.listReplays().length, PERF_CONFIG.maxSavedReplays);

  // Speeds, step & X-Ray inspector check
  assert.deepEqual(REPLAY_SPEEDS, [0.25, 0.5, 1, 2, 4]);
  rec.setSpeed(2);
  rec.pause();
  rec.selectUnit('u1');
  const xray = rec.inspectUnitAtFrame('u1', 0);
  assert.equal(xray.xRayActive, true);
  assert.equal(xray.wireframeHighlight, true);
  assert.match(xray.chipBanner, /AKTIVER CHIP:/);

  // .replay.json export & import roundtrip
  const exported = rec.exportReplayJson();
  assert.match(exported.filename, /^TW_REPLAY_\d{8}_\d{4}\.replay\.json$/);
  const reimported = rec.importReplayJson(exported.json);
  assert.ok(reimported.frames.length >= 1);

  // 4-axis radar chart metrics & delta
  assert.equal(Math.abs(RADAR_WEIGHTS.impact + RADAR_WEIGHTS.robustness + RADAR_WEIGHTS.efficiency + RADAR_WEIGHTS.reliability - 1.0) < 0.001, true);
  const metrics = computeRadarMetrics({ damageDealt: 1800, kills: 4, survivalRatio: 0.9, ammoEfficiency: 0.8, victory: true });
  assert.equal(metrics.axes.length, 4);
  const delta = computeRadarDelta({ damageDealt: 900, kills: 1 }, { damageDealt: 1800, kills: 4, victory: true });
  assert.equal(delta.rows.length, 5);
  assert.ok(delta.rows[0].delta > 0);

  rec.dispose();
});

test('Prompt 6.3: Minimap roundRadar option and MINIMAP_SHAPES.ALLY integrity', () => {
  assert.equal(MINIMAP_SHAPES.ALLY, 'circle');
  minimap.init({ roundRadar: true, localTeam: 'TEAM_BLUE' });
  const st = minimap.exportState();
  assert.equal(st.initialized, true);
  assert.equal(st.roundRadar, true);
  minimap.setRoundRadar(false);
  assert.equal(minimap.exportState().roundRadar, false);
  minimap.dispose();
});

test('Prompt 7.2: MVP Podium (3 titles + 2 Coach Tips) & Victory Dispatch Card 1200x675 PNG', () => {
  assert.equal(MVP_TITLES.length, 3);
  const awards = selectMvpAwards([
    { id: '1', name: 'HUNTER', chassisId: 'hunter', damageDealt: 1200, kills: 4, healingDone: 0, damageTaken: 100, veteranRank: 3, scars: 1 },
    { id: '2', name: 'MULE', chassisId: 'mule', damageDealt: 100, kills: 0, healingDone: 420, damageTaken: 150, veteranRank: 2, scars: 0 },
    { id: '3', name: 'AEGIS', chassisId: 'aegis', damageDealt: 400, kills: 1, healingDone: 50, damageTaken: 950, veteranRank: 2, scars: 4 },
  ]);
  assert.equal(awards[0].award.id, 'KRIEGSHELD');
  assert.equal(awards[0].unit.name, 'HUNTER');
  assert.equal(awards[1].award.id, 'RETTER DES TAGES');
  assert.equal(awards[1].unit.name, 'MULE');
  assert.equal(awards[2].award.id, 'EISERNER KERN');
  assert.equal(awards[2].unit.name, 'AEGIS');

  const tips = generateCoachTips({ accuracyPct: 48, coverRatio: 0.3 });
  assert.equal(tips.length, 2);

  mvpPodium.init({});
  const opened = mvpPodium.open({ damageDealt: 1200, kills: 4, coverRatio: 0.3, accuracyPct: 48 });
  assert.equal(opened.awards.length, 3);
  assert.equal(opened.coachTips.length, 2);
  mvpPodium.dispose();

  const payload = buildDispatchPayload({ callsign: 'AlphaCmd', tag: '9001', damageDealt: 1500, kills: 5 });
  assert.equal(payload.header, BRANDING.DISPATCH_CARD_HEADER);
  assert.equal(payload.width, DISPATCH_WIDTH);
  assert.equal(payload.height, DISPATCH_HEIGHT);
  assert.equal(DISPATCH_WIDTH, 1200);
  assert.equal(DISPATCH_HEIGHT, 675);
  assert.match(payload.filename, /^TW_DISPATCH_\d{8}_\d{4}\.png$/);
  assert.equal(payload.callsign, 'AlphaCmd#9001');

  dispatchCard.init({});
  const exp = dispatchCard.exportDispatchCard({ callsign: 'AlphaCmd', tag: '9001' });
  assert.equal(exp.width, 1200);
  assert.equal(exp.height, 675);
  assert.equal(TROPHY_CABINET_MILESTONES.length, 12);
  dispatchCard.dispose();
});
