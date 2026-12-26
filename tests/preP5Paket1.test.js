/**
 * TACTICAL WARFARE (v1.9-p1) — PRE-P5-WELLE Paket 1 Regression Tests
 * Covers:
 * 1. Offline sci-fi fonts (.woff2, zero external font URLs, global bold/uppercase, JSON/code exemption)
 * 2. Opaque #05080d ground under framed HUD & badge boxes
 * 3. Chip-Editor: row hover tooltips, order/chassis filter, canonical sorting, extended validation
 *    (0 errors across all 17 DEFAULT_CHIP_CONFIGS), repaired error-solution matcher, LIFO [X], [? CHIP EXPLAIN]
 * 4. Live-Galerie: team color fix, hideSearchlightCone, hoverHeight=0, Box3 auto-framing,
 *    muzzle anchor fire & twin-barrel alternation, extended unit meta card
 * 5. PvP / Multiplayer: 2–6 SPIELER & all 9 ONLINE_LOBBY_FORMATS
 * 6. Seed field: Karten-Seed (Layout-Nr.) + [ZUFALL]
 * 7. Bot counter: dynamic scenario mode title & multi-team counts across all combat modes
 * 8. Testmodus Clear Field: clearWrecks, clearProjectiles, arenaTestPanel button, main.js clearField()
 * 9. [F1] Spickzettel: Q/X/H/G, F+1..8, J Uplink, Middle-Click Smart-Ping/Radialmenü
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

import {
  AUDIO_REGISTRY,
  CARGO_DRONE_CONFIG,
  CHASSIS_STATS,
  getDefaultChipStack,
} from '../src/config/balanceConfig.js';
import { createWeaponsSystem } from '../src/gameplay/weapons.js';
import { createWreckSystem } from '../src/gameplay/wreckSystem.js';
import {
  CHIP_ERROR_BADGES,
  addChipToPriorityRow,
  analyzeChipStack,
  canInsertChipIntoRow,
  chipEditor,
  clearPriorityRow,
  describePriorityRowLogic,
  getChipErrorSolution,
  getInsertableChipsForRow,
  getRowStageState,
  normalizeBotChipStack,
  popLastChipFromPriorityRow,
} from '../src/ui/chipEditor.js';
import {
  computeAliveTeamCounts,
  formatScenarioModeTitle,
} from '../src/ui/combatHud.js';
import {
  ONLINE_LOBBY_FORMATS,
  SPICKZETTEL_SECTIONS,
  renderSpickzettelHtml,
} from '../src/ui/ui.js';
import {
  GALLERY_UNITS,
  computeUnitBoundingFraming,
  getUnitMeta,
  getUnitMuzzleTransform,
} from '../src/ui/unitGalleryModal.js';
import {
  buildUnitModel,
  createUnitMaterials,
  disposeUnitGroup,
  updateUnitAnimation,
} from '../src/world/models/unitBuilders.js';

test('P1.1: Offline .woff2 sci-fi fonts exist, theme.css enforces bold/uppercase with JSON/code exemptions', () => {
  const expectedFonts = [
    'orbitron-latin.woff2',
    'chakra-petch-700-latin.woff2',
    'chakra-petch-700-latin-ext.woff2',
    'rajdhani-700-latin.woff2',
    'rajdhani-700-latin-ext.woff2',
    'share-tech-mono-latin.woff2',
  ];
  for (const name of expectedFonts) {
    const full = `public/fonts/${name}`;
    assert.ok(fs.existsSync(full), `Missing font file ${full}`);
    const buf = fs.readFileSync(full);
    assert.ok(buf.length > 5000, `Font file ${name} unexpectedly small (${buf.length} bytes)`);
    assert.equal(buf.subarray(0, 4).toString('ascii'), 'wOF2', `Font file ${name} missing wOF2 header`);
  }

  const theme = fs.readFileSync('src/ui/theme.css', 'utf8');
  assert.equal(/https?:\/\/fonts\.(googleapis|gstatic)/i.test(theme), false, 'theme.css must not load remote fonts');
  for (const fam of ['Orbitron', 'Chakra Petch', 'Rajdhani', 'Share Tech Mono']) {
    assert.ok(theme.includes(fam), `theme.css missing @font-face / reference for ${fam}`);
  }
  assert.match(theme, /font-weight:\s*700/);
  assert.match(theme, /text-transform:\s*uppercase/);
  assert.match(theme, /tabular-nums/);
  assert.match(theme, /text-transform:\s*none/);

  const html = fs.readFileSync('index.html', 'utf8');
  assert.equal(/https?:\/\/fonts\.(googleapis|gstatic)/i.test(html), false, 'index.html must not load remote fonts');
  assert.equal(/--font-mono:\s*'JetBrains Mono/.test(html), false, 'index.html duplicate inline --font-mono should be removed');
});

test('P1.2: Framed HUD boxes and .tw-badge variants use opaque #05080d ground', () => {
  const theme = fs.readFileSync('src/ui/theme.css', 'utf8');
  assert.match(theme, /--surface-opaque-black:\s*#05080d/i);
  for (const sel of ['.tw-badge', '.tw-hud-chip-live', '.tw-pointer-hint', '.tw-alert-prompt', '.tw-alive-counter', '.tw-gallery-meta-card']) {
    assert.ok(theme.includes(sel), `theme.css missing ${sel}`);
  }
  const hudSrc = fs.readFileSync('src/ui/combatHud.js', 'utf8');
  assert.equal(hudSrc.includes('rgba(13,17,23,'), false, 'combatHud.js should not use translucent rgba(13,17,23,...)');
  assert.equal(hudSrc.includes('rgba(22,27,34,0.85)'), false, 'combatHud.js weapon wheel button should use opaque #05080d');
});

test('P1.3: Chip-Editor tooltips, stage filter, validation (0 errs on 17 chassis), error matcher, LIFO X & explain modal', () => {
  // Empty row tooltip
  const emptyTip = describePriorityRowLogic([], 'PRIO_5');
  assert.match(emptyTip.shortDesc, /LEER.*ÜBERSPRUNGEN/);

  // Populated row tooltip
  const bot = { id: 'b1', chassisId: 'hunter', veteranStars: 0, chipStack: [] };
  assert.equal(addChipToPriorityRow(bot, 'S_HP', 'PRIO_5', { enforceOrder: true, enforceChassis: true }).ok, true);
  assert.equal(addChipToPriorityRow(bot, 'C_HP_BELOW', 'PRIO_5', { enforceOrder: true, enforceChassis: true }).ok, true);
  assert.equal(addChipToPriorityRow(bot, 'A_RETREAT', 'PRIO_5', { enforceOrder: true, enforceChassis: true }).ok, true);
  const fullTip = describePriorityRowLogic(bot.chipStack, 'PRIO_5');
  assert.match(fullTip.shortDesc, /WENN .*S_HP.* MIT .*C_HP_BELOW.* → .*A_RETREAT/);

  // Order filter: once AKTION is placed, only FUNK is allowed (no SENSOR/BEDINGUNG/second AKTION)
  const stAfterAction = getRowStageState(bot.chipStack, 'PRIO_5');
  assert.deepEqual(stAfterAction.allowedCategories, ['FUNK']);
  assert.equal(canInsertChipIntoRow(bot, 'S_RADAR', 'PRIO_5', { checkOrder: true }).allowed, false);
  assert.equal(canInsertChipIntoRow(bot, 'C_HAS_LOS', 'PRIO_5', { checkOrder: true }).allowed, false);
  assert.equal(canInsertChipIntoRow(bot, 'A_FIRE', 'PRIO_5', { checkOrder: true }).allowed, false);
  assert.ok(getInsertableChipsForRow(bot, 'PRIO_5', { checkOrder: true, checkChassis: true }).includes('F_DISTRESS_BEACON'));

  // Chassis filter: mole_sapper-only chip blocked on scout
  const scoutBot = { id: 's1', chassisId: 'scout', veteranStars: 0, chipStack: [] };
  assert.equal(canInsertChipIntoRow(scoutBot, 'A_BURROW', 'PRIO_5', { checkChassis: true }).allowed, false);

  // Canonical sorting
  const unsortedBot = {
    id: 'u1',
    chassisId: 'hunter',
    veteranStars: 0,
    chipStack: [
      { chipId: 'F_MARK', prio: 4, conditions: [] },
      { chipId: 'A_FIRE', prio: 4, conditions: [] },
      { chipId: 'S_RADAR', prio: 4, conditions: [] },
    ],
  };
  normalizeBotChipStack(unsortedBot);
  assert.deepEqual(unsortedBot.chipStack.map((s) => s.chipId), ['S_RADAR', 'A_FIRE', 'F_MARK']);

  // Extended validation checks
  const badOrder = analyzeChipStack([
    { chipId: 'A_FIRE', prio: 4, conditions: [] },
    { chipId: 'S_RADAR', prio: 4, conditions: [] },
  ], { chassisId: 'hunter', veteranStars: 0 });
  assert.ok(badOrder.get(1).includes(CHIP_ERROR_BADGES.INVALID_ORDER));

  const orphan = analyzeChipStack([{ chipId: 'S_RADAR', prio: 4, conditions: [] }], { chassisId: 'hunter' });
  assert.ok(orphan.get(0).includes(CHIP_ERROR_BADGES.ORPHAN_WITHOUT_ACTION));

  const competing = analyzeChipStack([
    { chipId: 'A_FIRE', prio: 3, conditions: ['C_HAS_LOS'] },
    { chipId: 'A_MOVE', prio: 3, conditions: ['C_NO_LOS'] },
  ], { chassisId: 'hunter' });
  assert.ok(competing.get(0).includes(CHIP_ERROR_BADGES.COMPETING_ACTIONS));
  assert.ok(competing.get(1).includes(CHIP_ERROR_BADGES.COMPETING_ACTIONS));

  const badChassis = analyzeChipStack([{ chipId: 'A_BURROW', prio: 3, conditions: [] }], { chassisId: 'scout' });
  assert.ok(badChassis.get(0).includes(CHIP_ERROR_BADGES.CHASSIS_INCOMPATIBLE));

  // All 17 DEFAULT_CHIP_CONFIGS must validate with 0 errors under extended analyzeChipStack
  for (const chassisId of Object.keys(CHASSIS_STATS)) {
    const stack = getDefaultChipStack(chassisId);
    const diag = analyzeChipStack(stack, { chassisId, veteranStars: 0 });
    const errs = [...diag.entries()].filter(([, arr]) => arr.length > 0);
    assert.equal(errs.length, 0, `Expected 0 validation errors for default ${chassisId}, got ${JSON.stringify(errs)}`);
  }

  // Error-solution matcher covers all CHIP_ERROR_BADGES keys + BUDGET
  for (const badge of Object.values(CHIP_ERROR_BADGES)) {
    const sol = getChipErrorSolution(badge);
    assert.ok(typeof sol === 'string' && sol.length > 15, `Missing solution for ${badge.key}`);
  }
  assert.match(getChipErrorSolution({ code: 'BUDGET', key: 'BUDGET' }), /Budget|Chips/i);

  // LIFO popLastChipFromPriorityRow removes AKTION -> BEDINGUNG -> SENSOR step by step
  const r1 = popLastChipFromPriorityRow(bot, 'PRIO_5');
  assert.equal(r1.ok, true);
  assert.equal(r1.removedChipId, 'A_RETREAT');
  const r2 = popLastChipFromPriorityRow(bot, 'PRIO_5');
  assert.equal(r2.ok, true);
  assert.equal(r2.removedChipId, 'C_HP_BELOW');
  const r3 = popLastChipFromPriorityRow(bot, 'PRIO_5');
  assert.equal(r3.ok, true);
  assert.equal(r3.removedChipId, 'S_HP');
  assert.equal(popLastChipFromPriorityRow(bot, 'PRIO_5').ok, false);
  assert.equal(typeof clearPriorityRow, 'function');

  // Explain modal API & UI wiring
  assert.equal(typeof chipEditor.isExplainOpen, 'function');
  assert.equal(typeof chipEditor.closeExplain, 'function');
  const chipSrc = fs.readFileSync('src/ui/chipEditor.js', 'utf8');
  assert.match(chipSrc, /id="tw-chip-explain-btn"/);
  assert.match(chipSrc, /id="tw-chip-explain-modal"/);
  assert.match(chipSrc, /data-pop-row=/);
  assert.match(chipSrc, /data-tip-desc=/);

  const tipSrc = fs.readFileSync('src/ui/tooltipManager.js', 'utf8');
  assert.match(tipSrc, /lastTipSignature/);
});

test('P1.4: Live-Galerie team colors, drone framing/cone, hoverHeight=0, muzzle anchors & extended meta', () => {
  const blueMat = createUnitMaterials({ team: 'TEAM_BLUE' });
  const redMat = createUnitMaterials({ team: 'TEAM_RED' });
  const redLegacy = createUnitMaterials({ teamId: 'TEAM_RED' });
  const goldMat = createUnitMaterials({ team: 'TEAM_GOLD' });
  const neutralMat = createUnitMaterials({ team: 'NEUTRAL_HOSTILE' });
  assert.notEqual(blueMat.visorMat.color.getHex(), redMat.visorMat.color.getHex());
  assert.equal(redLegacy.visorMat.color.getHex(), redMat.visorMat.color.getHex());
  assert.notEqual(goldMat.visorMat.color.getHex(), blueMat.visorMat.color.getHex());
  assert.notEqual(neutralMat.visorMat.color.getHex(), redMat.visorMat.color.getHex());

  // spotter_drone hideSearchlightCone
  const withCone = buildUnitModel('spotter_drone', { team: 'TEAM_BLUE' });
  const withoutCone = buildUnitModel('spotter_drone', { team: 'TEAM_BLUE', hideSearchlightCone: true });
  let hasConeTrue = false;
  let hasConeFalse = false;
  withCone.traverse((n) => { if (n.userData?.isSearchlightCone) hasConeTrue = true; });
  withoutCone.traverse((n) => { if (n.userData?.isSearchlightCone) hasConeFalse = true; });
  assert.equal(hasConeTrue, true);
  assert.equal(hasConeFalse, false);
  disposeUnitGroup(withCone);
  disposeUnitGroup(withoutCone);

  // hoverHeight = 0 keeps drones centered near y=0 (including CARGO_DRONE even if lowFlight passed)
  for (const droneId of ['spotter_drone', 'interceptor_drone', 'CARGO_DRONE']) {
    const model = buildUnitModel(droneId, { team: 'TEAM_BLUE', hideSearchlightCone: true });
    updateUnitAnimation(model, { isMoving: true, hoverHeight: 0, lowFlight: droneId === 'CARGO_DRONE', timeSec: 0 }, 0.016);
    assert.ok(Math.abs(model.userData.pivots.bodyPivot.position.y) < 0.2, `${droneId} should hover near y=0`);
    disposeUnitGroup(model);
  }

  // Box3 framing and muzzle transforms across all 18 gallery units
  assert.equal(GALLERY_UNITS.length, 18);
  for (const uid of GALLERY_UNITS) {
    const meta = getUnitMeta(uid);
    if (uid === 'CARGO_DRONE') {
      assert.equal(meta.hasWeapon, false);
      assert.equal(meta.soundKey, null);
    } else {
      assert.equal(meta.hasWeapon, true);
      const entry = AUDIO_REGISTRY[meta.soundKey];
      assert.ok(entry, `Invalid soundKey for ${uid}: ${meta.soundKey}`);
      assert.ok(!entry.loop, `Looping soundKey not allowed for gallery unit ${uid}: ${meta.soundKey}`);
    }
    assert.ok(typeof meta.sightRange === 'number');
    assert.ok(typeof meta.armorLabel === 'string' && meta.armorLabel.length > 0);
    assert.ok(Array.isArray(meta.weapons) && meta.weapons.length >= 1);
    assert.ok(typeof meta.shortDesc === 'string' && meta.shortDesc.length > 5);
    assert.ok(typeof meta.proTip === 'string' && meta.proTip.length > 5);

    const model = buildUnitModel(uid, { team: 'TEAM_BLUE', hideSearchlightCone: true });
    updateUnitAnimation(model, { isMoving: false, hoverHeight: 0, lowFlight: false, timeSec: 0 }, 0);
    const framing = computeUnitBoundingFraming(model, 42, 1.6);
    assert.ok(Number.isFinite(framing.dist) && framing.dist >= 1.8 && framing.dist < 25, `Bad framing dist for ${uid}: ${framing.dist}`);
    const mz = getUnitMuzzleTransform(model, 0);
    assert.ok(Math.abs(mz.direction.length() - 1) < 0.01);
    if (uid === 'mortar') {
      assert.ok(mz.direction.y > 0.5 && mz.direction.z < -0.3, `mortar muzzle direction should point forward-up (+Y/-Z), got ${JSON.stringify(mz.direction)}`);
    } else {
      assert.ok(mz.direction.z < -0.5, `${uid} muzzle direction should point forward (-Z), got ${mz.direction.z}`);
    }
    disposeUnitGroup(model);
  }

  // Twin-barrel alternation on siege_tank and interceptor_drone
  for (const twinId of ['siege_tank', 'interceptor_drone']) {
    const m = buildUnitModel(twinId, { team: 'TEAM_BLUE' });
    const a0 = getUnitMuzzleTransform(m, 0);
    const a1 = getUnitMuzzleTransform(m, 1);
    assert.ok(a0.position.distanceTo(a1.position) > 0.1, `${twinId} should have two distinct muzzle anchors`);
    disposeUnitGroup(m);
  }

  assert.equal(getUnitMeta('CARGO_DRONE').hp, CARGO_DRONE_CONFIG.hp);
  const galSrc = fs.readFileSync('src/ui/unitGalleryModal.js', 'utf8');
  assert.equal(galSrc.includes('teamId:'), false);
  assert.equal(galSrc.includes('muzzleMesh.position.set(0.25, 1.1, 0.95)'), false);
  assert.equal(galSrc.includes('-4.8'), false);
  assert.equal(galSrc.includes('currentUnitGroup.position.z = -recoilOffset'), false);
});

test('P1.5, P1.6 & P1.9: PvP 2-6P & 9 modes, Seed [ZUFALL], and F1 Spickzettel', () => {
  const expectedIds = ['1v1', '2v1', '2v2', '3v2', '3v3', '4v1', '5v1', '2v2v2', '1v1v1'];
  assert.deepEqual(ONLINE_LOBBY_FORMATS.map((f) => f.id), expectedIds);

  const uiSrc = fs.readFileSync('src/ui/ui.js', 'utf8');
  assert.equal(uiSrc.includes('1v1–5v1,'), false, 'Old 1v1–5v1 skirmish label must be replaced');
  assert.match(uiSrc, /2–6 SPIELER/);
  assert.match(uiSrc, /Karten-Seed \(Layout-Nr\.\):/);
  assert.match(uiSrc, /id="tw-train-seed-random"/);
  assert.match(uiSrc, /\[ZUFALL\]/);

  const spickHtml = renderSpickzettelHtml();
  assert.equal(SPICKZETTEL_SECTIONS.length >= 4, true);
  for (const token of ['WASD', 'J', 'Q', 'X', 'H', 'G', 'F+1..8', 'MITTELKLICK', 'Smart-Ping', 'Radialmenü', 'SHIFT+F1', 'STRG+E']) {
    assert.ok(spickHtml.includes(token), `Spickzettel missing ${token}`);
  }
  assert.equal(spickHtml.includes('F/1-6 Uplink'), false, 'Stale F/1-6 Uplink must be removed');
});

test('P1.7 & P1.8: Alive counter across all modes/multi-team and Clear Field helpers', () => {
  assert.equal(formatScenarioModeTitle({ mode: 'test_mode' }, true), 'TESTMODUS');
  assert.equal(formatScenarioModeTitle({ mode: 'solo_std' }, false), 'SOLO-RUN');
  assert.equal(formatScenarioModeTitle({ mode: 'online_lobby', format: '2v2v2' }, false), 'ONLINE-PVP · 2V2V2');
  assert.equal(formatScenarioModeTitle({ mode: 'endless_siege', wave: 4 }, false), 'ENDLOS-BELAGERUNG · W4');

  const counts = computeAliveTeamCounts([
    { team: 'TEAM_BLUE', hp: 100 },
    { team: 'TEAM_BLUE', hp: 0 },
    { team: 'TEAM_RED', hp: 50 },
    { team: 'TEAM_GOLD', hp: 80 },
    { team: 'NEUTRAL_HOSTILE', hp: 0 },
  ]);
  assert.deepEqual(counts, {
    blue: { alive: 1, total: 2 },
    red: { alive: 1, total: 1 },
    gold: { alive: 1, total: 1 },
    neutral: { alive: 0, total: 1 },
  });

  const hudSrc = fs.readFileSync('src/ui/combatHud.js', 'utf8');
  assert.match(hudSrc, /ctx\.isTestMode \|\| ctx\.activeSession \|\| allBots\.length > 0/);
  assert.match(hudSrc, /id="tw-alive-mode-title"/);
  assert.match(hudSrc, /id="tw-test-alive-gold"/);

  // wreckSystem.clearWrecks()
  const ws = createWreckSystem();
  ws.init({});
  ws.createWreckFromBot({ id: 'b1', chassisId: 'scout', team: 'TEAM_BLUE', x: 5, z: 5 });
  assert.equal(ws.getWrecks().length, 1);
  assert.equal(ws.clearWrecks(), 1);
  assert.equal(ws.getWrecks().length, 0);

  // weaponsSystem.clearProjectiles()
  const wSys = createWeaponsSystem();
  assert.equal(typeof wSys.clearProjectiles, 'function');
  assert.equal(wSys.clearProjectiles(), 0);

  // arenaTestPanel button & main.js clearField wiring
  const panelSrc = fs.readFileSync('src/tools/arenaTestPanel.js', 'utf8');
  assert.match(panelSrc, /id="tw-atest-clear-field"/);
  assert.match(panelSrc, /\[FELD LEEREN \(ALLE BOTS\)\]/);
  const mainSrc = fs.readFileSync('src/main.js', 'utf8');
  assert.match(mainSrc, /function clearField\(\)/);
  assert.match(mainSrc, /playerController\.setDroneMode\(true\)/);
  assert.match(mainSrc, /wreckSystem\.clearWrecks\?\.\(\)/);
  assert.match(mainSrc, /weaponsSystem\.clearProjectiles\?\.\(\)/);
  assert.match(mainSrc, /possessionController\.setSpectatorMode\(true, 0\)/);
  assert.match(mainSrc, /activeSession:\s*modeManager\.getActiveSession\?\.\(\)\s*\?\?\s*null/);
});
