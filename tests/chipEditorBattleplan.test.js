import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { CHIP_IDS, OVERCLOCK_SYNERGIES } from '../src/config/balanceConfig.js';
import {
  addChipToPriorityRow,
  analyzeChipStack,
  BATTLEPLAN_TEMPLATES,
  battleplanChoreographer,
  CHIP_ERROR_BADGES,
  CHIP_ICON_PATHS,
  chipEditor,
  clearPriorityRow,
  computeGhostPath6s,
  countRowChips,
  detectActiveOverclock,
  getChipIconSvg,
  getChipParamDefs,
  getRowEntries,
  hasClusterCycle,
  MAX_CHIPS_PER_ROW,
  moveChipToPriorityRow,
  normalizeBotChipStack,
  PRIORITY_ROWS,
  removeChipFromStack,
  swapPriorityRows,
} from '../src/ui/chipEditor.js';

test('chips-sprite.svg and getChipIconSvg provide 62 unique crisp vector icons for all CHIP_IDS', () => {
  assert.equal(CHIP_IDS.length, 62);
  const spritePath = path.resolve(process.cwd(), 'public/icons/chips-sprite.svg');
  const spriteXml = fs.readFileSync(spritePath, 'utf8');

  // Preserve existing category & emblem symbols
  for (const sym of ['sensor', 'aktion', 'bedingung', 'funk', 'fehler', 'overclock', 'ace', 'blitz', 'totenkopf', 'zahnrad', 'schild', 'maulwurf', 'adler', 'stern', 'fadenkreuz']) {
    assert.ok(spriteXml.includes(`<symbol id="${sym}"`), `Missing legacy symbol ${sym}`);
  }

  const seenSvgPaths = new Set();
  const seenSpriteBodies = new Set();
  for (const id of CHIP_IDS) {
    assert.ok(CHIP_ICON_PATHS[id], `Missing CHIP_ICON_PATHS entry for ${id}`);
    assert.ok(!seenSvgPaths.has(CHIP_ICON_PATHS[id]), `Duplicate icon path for ${id}`);
    seenSvgPaths.add(CHIP_ICON_PATHS[id]);

    const svg = getChipIconSvg(id, { size: 20 });
    assert.ok(svg.startsWith('<svg ') && svg.includes('viewBox="0 0 24 24"') && svg.includes('stroke="currentColor"'), `Invalid SVG markup for ${id}`);

    const re = new RegExp(`<symbol id="${id}"[^>]*>([\\s\\S]*?)</symbol>`);
    const m = spriteXml.match(re);
    assert.ok(m, `Missing <symbol id="${id}"> in public/icons/chips-sprite.svg`);
    const body = m[1].trim();
    assert.ok(!seenSpriteBodies.has(body), `Duplicate sprite geometry for ${id}`);
    seenSpriteBodies.add(body);
  }
});

test('detectActiveOverclock detects all 4 OVERCLOCK_SYNERGIES including condition chips in slot.conditions', () => {
  const synergies = OVERCLOCK_SYNERGIES.synergies;
  assert.ok(synergies.ghost && synergies.engi && synergies.hunter && synergies.mole_sapper);

  // Hunter: S_COVER + C_IN_COVER + A_PEEK (condition attached to A_PEEK)
  const hunterRes = detectActiveOverclock([
    { chipId: 'S_COVER', conditions: [] },
    { chipId: 'A_PEEK', conditions: ['C_IN_COVER'] },
  ], { chassisId: 'hunter' });
  assert.ok(hunterRes.some((r) => r.key === 'hunter' && r.matchesChassis === true));

  // Ghost: S_OPTIMAL_RANGE + C_TARGET_MARKED + A_FIRE
  const ghostRes = detectActiveOverclock([
    { chipId: 'S_OPTIMAL_RANGE', conditions: [] },
    { chipId: 'A_FIRE', conditions: ['C_TARGET_MARKED'] },
  ], { chassisId: 'ghost' });
  assert.ok(ghostRes.some((r) => r.key === 'ghost' && r.matchesChassis === true));

  // Engi: S_ALLY + C_SHIELD_ACTIVE + A_HEAL
  const engiRes = detectActiveOverclock([
    { chipId: 'S_ALLY', conditions: [] },
    { chipId: 'A_HEAL', conditions: ['C_SHIELD_ACTIVE'] },
  ], { chassisId: 'engi' });
  assert.ok(engiRes.some((r) => r.key === 'engi' && r.matchesChassis === true));

  // Mole Sapper: A_BURROW + A_PLANT_C4
  const moleRes = detectActiveOverclock([
    { chipId: 'A_BURROW', conditions: [] },
    { chipId: 'A_PLANT_C4', conditions: [] },
  ], { chassisId: 'mole_sapper' });
  assert.ok(moleRes.some((r) => r.key === 'mole_sapper' && r.matchesChassis === true));
});

test('getChipParamDefs exposes only stepper/select controls and analyzeChipStack flags contradictions', () => {
  for (const id of CHIP_IDS) {
    const defs = getChipParamDefs(id);
    for (const d of defs) {
      assert.ok(d.type === 'stepper' || d.type === 'select', `Invalid control type ${d.type} for ${id}`);
    }
  }
  const radarDefs = getChipParamDefs('S_RADAR');
  assert.ok(radarDefs.some((d) => d.key === 'rangeM' && d.type === 'stepper'));
  assert.ok(radarDefs.some((d) => d.key === 'filter' && d.type === 'select'));

  const diag = analyzeChipStack([
    { chipId: 'A_FIRE', conditions: ['C_NO_LOS', 'C_HAS_LOS'] },
    { chipId: 'A_MOVE', conditions: ['C_ENEMY_NEAR', 'C_NO_ENEMY'] },
  ], { veteranStars: 0 });
  assert.ok(diag.get(0).includes(CHIP_ERROR_BADGES.COND_NEVER_TRUE));
  assert.ok(diag.get(1).includes(CHIP_ERROR_BADGES.COND_NEVER_TRUE));
});

test('battleplanChoreographer satisfies Module Contract, templates, cycle blocker, 2D-BFS 6.0s ghost path & JSON export', () => {
  for (const fn of ['init', 'update', 'exportState', 'importState', 'dispose']) {
    assert.equal(typeof battleplanChoreographer[fn], 'function');
  }
  for (const fn of ['init', 'update', 'exportState', 'importState', 'dispose']) {
    assert.equal(typeof chipEditor[fn], 'function');
  }

  battleplanChoreographer.init({});
  const st = battleplanChoreographer.exportState();
  assert.equal(st.initialized, true);
  assert.equal(st.clusterCount, 3);

  // Templates
  assert.deepEqual(Object.keys(BATTLEPLAN_TEMPLATES), ['Speerspitze', 'Geist-Flanke', 'Feuerschutz', 'Pendel-Logistik']);
  assert.equal(battleplanChoreographer.applyTemplate('BRAVO', 'Pendel-Logistik'), true);
  const bravo = battleplanChoreographer.getClusters().find((c) => c.id === 'BRAVO');
  assert.equal(bravo.pendulumMode, true);
  assert.equal(bravo.formationRotation, 180);

  // Cycle blocker (default links form a valid DAG; adding CHARLIE->ALPHA must be blocked)
  assert.equal(hasClusterCycle(battleplanChoreographer.getLinks()), false);
  assert.equal(battleplanChoreographer.addLink({ from: 'CHARLIE', to: 'ALPHA', type: 'TRIGGER' }).ok, false);
  assert.equal(hasClusterCycle([{ from: 'A', to: 'B' }, { from: 'B', to: 'C' }], { from: 'C', to: 'A' }), true);
  assert.equal(hasClusterCycle([{ fromId: 'A', toId: 'B' }], { fromId: 'B', toId: 'C' }), false);

  // 2D-BFS 6.0s ghost path avoids walls
  const obstacles = [
    { x: 3, z: 4, type: 'HIGH_WALL' },
    { x: 4, z: 4, type: 'BREACH_WALL' },
  ];
  const path = computeGhostPath6s({ x: 3.5, z: 6.5, initialHeading: 0 }, obstacles, 8);
  assert.ok(path.length >= 2, 'BFS ghost path should contain multiple waypoints');
  assert.equal(path[0].t, 0);
  assert.equal(path[path.length - 1].t, 6);
  for (const pt of path) {
    const hitsWall = obstacles.some((o) => Math.floor(pt.x) === o.x && Math.floor(pt.z) === o.z);
    assert.equal(hitsWall, false, `Ghost path waypoint (${pt.x}, ${pt.z}) should not walk through wall`);
  }

  // Export JSON
  const json = battleplanChoreographer.exportBattleplanJson();
  const parsed = JSON.parse(json);
  assert.equal(parsed.schema, 'tactical_warfare.battleplan.v1.4');
  assert.ok(Array.isArray(parsed.clusters) && parsed.clusters.length === 3);
  assert.ok(Array.isArray(parsed.clusterLinks));

  battleplanChoreographer.importState(st);
  battleplanChoreographer.dispose();
});

test('5 fixed priority rows support multiple chips per row, condition auto-attach, single removal, swap, move & legacy normalization', () => {
  assert.deepEqual(PRIORITY_ROWS.map((r) => r.prio), [5, 4, 3, 2, 1]);
  assert.equal(PRIORITY_ROWS.length, 5);
  assert.ok(MAX_CHIPS_PER_ROW >= 4);

  // Add multiple chips (sensor + condition + action + funk) into PRIO 5
  const bot = { id: 'b1', chassisId: 'hunter', veteranStars: 3, chipStack: [] };
  assert.equal(addChipToPriorityRow(bot, 'S_HP', 'PRIO_5').ok, true);
  assert.equal(addChipToPriorityRow(bot, 'C_HP_BELOW', 'PRIO_5').ok, true); // added BEFORE action!
  assert.equal(addChipToPriorityRow(bot, 'A_RETREAT', 'PRIO_5').ok, true); // auto-adopts C_HP_BELOW!
  assert.equal(addChipToPriorityRow(bot, 'F_DISTRESS_BEACON', 'PRIO_5').ok, true);

  assert.equal(countRowChips(bot.chipStack, 'PRIO_5'), 4);
  const p5Entries = getRowEntries(bot.chipStack, 'PRIO_5');
  assert.equal(p5Entries.length, 3); // S_HP, A_RETREAT (with C_HP_BELOW attached), F_DISTRESS_BEACON
  const retreatEntry = p5Entries.find((e) => e.slot.chipId === 'A_RETREAT');
  assert.ok(retreatEntry, 'A_RETREAT should be present in PRIO_5');
  assert.deepEqual(retreatEntry.slot.conditions, ['C_HP_BELOW']);
  assert.equal(retreatEntry.slot.prio, 5);

  // Duplicate in same row blocked
  assert.equal(addChipToPriorityRow(bot, 'S_HP', 'PRIO_5').reason, 'duplicate_in_row');

  // Adding chips to PRIO 4..1 never spawns extra priority rows beyond 5
  assert.equal(addChipToPriorityRow(bot, 'A_FIRE', 'PRIO_4').ok, true);
  assert.equal(addChipToPriorityRow(bot, 'A_MOVE', 'PRIO_3').ok, true);
  assert.equal(addChipToPriorityRow(bot, 'A_HEAL', 'PRIO_2').ok, true);
  assert.equal(addChipToPriorityRow(bot, 'A_WAIT', 'PRIO_1').ok, true);
  const distinctPrios = new Set(bot.chipStack.filter((s) => !s.isAceReserve).map((s) => s.prio));
  assert.deepEqual([...distinctPrios].sort((a, b) => b - a), [5, 4, 3, 2, 1]);

  // Removing ONE chip preserves all remaining chips in the row and keeps the condition in the row
  const retreatIdx = bot.chipStack.findIndex((s) => s.chipId === 'A_RETREAT');
  assert.equal(removeChipFromStack(bot, retreatIdx).ok, true);
  const p5AfterDel = getRowEntries(bot.chipStack, 'PRIO_5');
  assert.ok(p5AfterDel.some((e) => e.slot.chipId === 'S_HP'));
  const beaconAfterDel = p5AfterDel.find((e) => e.slot.chipId === 'F_DISTRESS_BEACON');
  assert.ok(beaconAfterDel);
  assert.deepEqual(beaconAfterDel.slot.conditions, ['C_HP_BELOW']);

  // Removing just the attached condition leaves the owner chip intact
  const beaconIdx = bot.chipStack.findIndex((s) => s.chipId === 'F_DISTRESS_BEACON');
  assert.equal(removeChipFromStack(bot, beaconIdx, 0).ok, true);
  assert.equal(bot.chipStack[beaconIdx].chipId, 'F_DISTRESS_BEACON');
  assert.deepEqual(bot.chipStack[beaconIdx].conditions, []);

  // Move chip from PRIO 4 -> PRIO 5 keeping params
  const fireIdx = bot.chipStack.findIndex((s) => s.chipId === 'A_FIRE');
  bot.chipStack[fireIdx].params = { mode: 'Sperrfeuer' };
  const moveRes = moveChipToPriorityRow(bot, fireIdx, null, 'PRIO_5');
  assert.equal(moveRes.ok, true);
  assert.equal(bot.chipStack[moveRes.slotIdx].prio, 5);
  assert.equal(bot.chipStack[moveRes.slotIdx].params.mode, 'Sperrfeuer');

  // Swap PRIO 5 <-> PRIO 4
  assert.equal(swapPriorityRows(bot, 5, 4), true);
  assert.equal(countRowChips(bot.chipStack, 'PRIO_5'), 0);
  assert.equal(countRowChips(bot.chipStack, 'PRIO_4'), 3);

  // Clear PRIO 4 leaves other rows intact
  assert.equal(clearPriorityRow(bot, 'PRIO_4').ok, true);
  assert.equal(countRowChips(bot.chipStack, 'PRIO_4'), 0);
  assert.equal(countRowChips(bot.chipStack, 'PRIO_3'), 1);

  // Legacy >5-item untagged chipStack normalizes strictly into prio 5..1
  const legacyBot = {
    id: 'leg',
    chipStack: [
      { chipId: 'S_RADAR' },
      { chipId: 'A_FIRE' },
      { chipId: 'A_FLANK' },
      { chipId: 'A_COVER' },
      { chipId: 'A_MOVE' },
      { chipId: 'A_WAIT' },
      { chipId: 'F_REPORT' },
    ],
  };
  normalizeBotChipStack(legacyBot);
  assert.deepEqual(
    legacyBot.chipStack.map((s) => s.prio),
    [5, 4, 3, 2, 1, 1, 1],
  );
  assert.ok(legacyBot.chipStack.every((s) => s.prio >= 1 && s.prio <= 5));
});
