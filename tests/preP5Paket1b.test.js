import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';

import {
  AUDIO_REGISTRY,
  STORAGE_KEYS,
  getDefaultChipStack,
} from '../src/config/balanceConfig.js';
import { createSaveManager } from '../src/storage/saveManager.js';
import { createAudioEngine } from '../src/audio/audioEngine.js';
import { resetBotChipsToDefaults } from '../src/ui/chipEditor.js';
import {
  buildUnitModel,
  computeBotMuzzleOrigin,
  disposeUnitGroup,
  updateUnitAnimation,
} from '../src/world/models/unitBuilders.js';
import {
  GALLERY_UNITS,
  getUnitMeta,
  getUnitMuzzleTransform,
} from '../src/ui/unitGalleryModal.js';
import { computeMenuFlyoverCameraPose } from '../src/gameplay/playerController.js';
import { createWeaponsSystem } from '../src/gameplay/weapons.js';
import { createWorldRenderer } from '../src/world/worldRenderer.js';

test('v1.9-p1b #1: settingsModal calls resetProfile(true, token) and saveManager enforces double confirm', async () => {
  const settingsSrc = fs.readFileSync('src/ui/settingsModal.js', 'utf8');
  assert.match(settingsSrc, /resetProfile\?\.\(true,\s*token\)/);

  const sm = createSaveManager();
  sm.init();
  const rejected = await sm.resetProfile(STORAGE_KEYS.RESET_CONFIRM_TOKEN);
  assert.equal(rejected.ok, false);
  assert.equal(rejected.reason, 'DOUBLE_CONFIRM_REQUIRED');

  const accepted = await sm.resetProfile(true, STORAGE_KEYS.RESET_CONFIRM_TOKEN);
  assert.equal(accepted.ok, true);
  assert.ok(accepted.profile);
});

test('v1.9-p1b #2 & #11: Quests title has no counters, flyover badge updated, and start footer stays inside viewport', () => {
  const uiSrc = fs.readFileSync('src/ui/ui.js', 'utf8');
  assert.match(uiSrc, /QUESTS \/\/ TACTICAL_CONTRACTS<\/strong>/);
  assert.equal(uiSrc.includes('claimedCount'), false);
  // LIVE-ARENA-ÜBERFLUG // EINSATZBEREIT status badge was intentionally removed in v1.9-p1c.

  const css = fs.readFileSync('src/ui/theme.css', 'utf8');
  assert.match(css, /\.tw-start-screen\s*\{[\s\S]*?min-height:\s*0;[\s\S]*?overflow:\s*hidden;/);
  assert.match(css, /\.tw-start-layout\s*\{[\s\S]*?min-height:\s*0;[\s\S]*?overflow:\s*hidden;/);
  assert.match(css, /\.tw-start-footer\s*\{[\s\S]*?flex-shrink:\s*0;/);
});

test('v1.9-p1b #4: combatHud docks #tw-formation-hud inside .tw-hud-bl above bot info with fixed fallback', () => {
  const src = fs.readFileSync('src/ui/combatHud.js', 'utf8');
  assert.match(src, /rootEl\.querySelector\?\.\('\.tw-hud-bl'\)/);
  assert.match(src, /position:relative;left:auto;bottom:auto;width:100%;margin-bottom:2px;/);
  assert.match(src, /position:fixed;left:12px;bottom:240px;/);
  assert.match(src, /hudBl\.prepend\(fHud\)/);
});

test('v1.9-p1b #10 & #22 (audio): audioEngine exposes stopVoice/stopKey, fixes music sync race, keeps 129 Keys', () => {
  const src = fs.readFileSync('src/audio/audioEngine.js', 'utf8');
  assert.match(src, /129 Keys/);
  assert.match(src, /function hasLiveMusicHandle\(\)/);
  assert.match(src, /if \(existing\.isPlaceholder\) \{\s*existing\.token = musicSyncToken;/);
  assert.match(src, /if \(gestureUnlocked && musicContext !== 'silent'\) \{\s*syncMusicLayers\(\);/);

  const ae = createAudioEngine();
  assert.equal(typeof ae.stopVoice, 'function');
  assert.equal(typeof ae.stopKey, 'function');
  const res = ae.play('pistol', { volume: 0.5, loop: false });
  assert.equal(res.played, true);
  assert.equal(ae.getActiveVoiceCount('pistol'), 1);
  assert.equal(ae.stopVoice(res.voiceId), true);
  assert.equal(ae.getActiveVoiceCount('pistol'), 0);

  ae.play('smg', { volume: 0.5, loop: false });
  assert.equal(ae.getActiveVoiceCount('smg'), 1);
  assert.equal(ae.stopKey('smg'), 1);
  assert.equal(ae.getActiveVoiceCount('smg'), 0);
  ae.dispose();
});

test('v1.9-p1b #12, #13 & #14: chipEditor [STANDARD] reset, data-tip-ignore on ?, and animated Box3 hologram preview', () => {
  const bot = {
    chassisId: 'hunter',
    chipStack: [{ chipId: 'A_RETREAT', prio: 5, conditions: [], params: {} }],
  };
  const restored = resetBotChipsToDefaults(bot);
  const expected = getDefaultChipStack('hunter');
  assert.equal(restored.length, expected.length);
  assert.equal(bot.chipStack.length, expected.length);
  assert.deepEqual(
    bot.chipStack.map((s) => ({ prio: s.prio, chipId: s.chipId })),
    expected.map((s) => ({ prio: s.prio, chipId: s.chipId })),
  );
  for (const s of bot.chipStack) {
    assert.equal('sensors' in s, false);
  }

  const chipSrc = fs.readFileSync('src/ui/chipEditor.js', 'utf8');
  assert.match(chipSrc, /id="tw-chip-reset-defaults"[\s\S]*?\[STANDARD\]/);
  assert.match(chipSrc, /id="tw-chip-explain-btn"\s+data-tip-ignore="true"/);
  assert.match(chipSrc, /data-prio-info="\$\{row\.targetKey\}"\s+data-tip-ignore="true"\s+aria-label=/);
  assert.equal(/data-prio-info="[^"]*"[^>]*title=/.test(chipSrc), false, '[data-prio-info] must not have native title tooltip');
  assert.match(chipSrc, /tooltipManager\.hide\(\)/);
  assert.match(chipSrc, /computeUnitBoundingFraming\(holoModel,\s*40,\s*aspect\)/);
  assert.match(chipSrc, /hideSearchlightCone:\s*true/);
  assert.match(chipSrc, /updateUnitAnimation\(holoModel,/);

  const tipSrc = fs.readFileSync('src/ui/tooltipManager.js', 'utf8');
  assert.match(tipSrc, /if \(target\?\.closest\?\.\('\[data-tip-ignore\]'\)\) return null;/);
});

test('v1.9-p1b #16, #20 & #21: muzzle offset, forward mortar, engi hull/cleats, mole cleats, and differential wheels', () => {
  const wrSrc = fs.readFileSync('src/world/worldRenderer.js', 'utf8');
  assert.match(wrSrc, /muzzleGeo\.translate\(0,\s*0,\s*0\.30\);/);

  const ubSrc = fs.readFileSync('src/world/models/unitBuilders.js', 'utf8');
  assert.match(ubSrc, /addMuzzleAnchor\(weaponGroup,\s*rootGroup,\s*0,\s*0\.015,\s*-0\.575,\s*'muzzle_SMG'\)/);

  // Helper to compute mesh min.y without outlines/cones
  const getGroundMinY = (model) => {
    model.updateMatrixWorld(true);
    let minY = Infinity;
    model.traverse((n) => {
      if (n.isMesh && !n.isLineSegments && n.name !== 'tw_searchlight_cone' && n.name !== 'tw_outline_hull') {
        const b = new THREE.Box3().setFromObject(n);
        if (b.min.y < minY) minY = b.min.y;
      }
    });
    return minY;
  };

  // mortar forward tilt + muzzle alignment + grounding
  const mortar = buildUnitModel('mortar', { team: 'TEAM_BLUE', hideSearchlightCone: true });
  assert.ok(mortar.userData.pivots.barrelPivot.rotation.x < 0, 'mortar barrelPivot must tilt forward (-X rotation)');
  updateUnitAnimation(mortar, { isMoving: false, hoverHeight: 0, lowFlight: false, timeSec: 0 }, 0);
  const mz = getUnitMuzzleTransform(mortar, 0);
  assert.ok(mz.position.z < 0, `mortar muzzle anchor z should be < 0, got ${mz.position.z}`);
  assert.ok(mz.direction.y > 0.5 && mz.direction.z < -0.3, `mortar muzzle direction should point forward-up, got ${JSON.stringify(mz.direction)}`);
  const off = computeBotMuzzleOrigin({ chassisId: 'mortar', x: 0, y: 0, z: 0, yaw: 0 });
  assert.ok(Math.hypot(mz.position.x - off.x, mz.position.y - off.y, mz.position.z - off.z) < 0.05);
  assert.ok(getGroundMinY(mortar) >= -0.02, 'mortar should be grounded');
  disposeUnitGroup(mortar);

  // engi solid undercarriage + tracks + wheels + grounding
  const engi = buildUnitModel('engi', { team: 'TEAM_BLUE', hideSearchlightCone: true });
  assert.equal(engi.userData.pivots.bodyPivot.position.y, 0.32);
  assert.equal(engi.userData.pivots.trackLinksLeft.length, 12);
  assert.equal(engi.userData.pivots.trackLinksRight.length, 12);
  assert.ok(engi.userData.pivots.trackConfig);
  assert.ok(engi.userData.pivots.leftWheelPivots.length >= 2);
  assert.ok(engi.userData.pivots.rightWheelPivots.length >= 2);
  updateUnitAnimation(engi, { isMoving: false, actualSpeed: 0, timeSec: 0 }, 0);
  const cleatBefore = engi.userData.pivots.trackLinksLeft[0].position.z;
  updateUnitAnimation(engi, { isMoving: true, actualSpeed: 3.0, timeSec: 0.1 }, 0.1);
  const cleatAfter = engi.userData.pivots.trackLinksLeft[0].position.z;
  assert.notEqual(cleatAfter, cleatBefore, 'engi track cleats must animate when moving');
  assert.ok(getGroundMinY(engi) >= -0.02, 'engi should be grounded');
  disposeUnitGroup(engi);

  // mole_sapper animated tracks
  const mole = buildUnitModel('mole_sapper', { team: 'TEAM_BLUE', hideSearchlightCone: true });
  assert.equal(mole.userData.pivots.trackLinksLeft.length, 12);
  assert.equal(mole.userData.pivots.trackLinksRight.length, 12);
  assert.ok(mole.userData.pivots.trackConfig);
  updateUnitAnimation(mole, { isMoving: false, actualSpeed: 0, timeSec: 0 }, 0);
  const mBefore = mole.userData.pivots.trackLinksLeft[0].position.z;
  updateUnitAnimation(mole, { isMoving: true, actualSpeed: 3.0, timeSec: 0.1 }, 0.1);
  assert.notEqual(mole.userData.pivots.trackLinksLeft[0].position.z, mBefore, 'mole_sapper track cleats must animate when moving');
  disposeUnitGroup(mole);

  // mule & awacs_rover differential wheels
  for (const wid of ['mule', 'awacs_rover']) {
    const u = buildUnitModel(wid, { team: 'TEAM_BLUE', hideSearchlightCone: true });
    assert.ok(u.userData.pivots.leftWheelPivots.length >= 2, `${wid} must expose leftWheelPivots`);
    assert.ok(u.userData.pivots.rightWheelPivots.length >= 2, `${wid} must expose rightWheelPivots`);
    const rotBefore = u.userData.pivots.leftWheelPivots[0].rotation.x;
    updateUnitAnimation(u, { isMoving: true, actualSpeed: 3.0, timeSec: 0.1 }, 0.1);
    assert.notEqual(u.userData.pivots.leftWheelPivots[0].rotation.x, rotBefore, `${wid} wheels must rotate when moving`);
    disposeUnitGroup(u);
  }
});

test('v1.9-p1b #17, #18 & #22 (gallery): 2-col layout, below-canvas meta, non-looping armed sound, silent CARGO_DRONE, and background pause', () => {
  const galSrc = fs.readFileSync('src/ui/unitGalleryModal.js', 'utf8');
  assert.match(galSrc, /id="tw-gallery-body"[^>]*grid-template-columns:270px minmax\(0,1fr\)/);
  assert.match(galSrc, /id="tw-gallery-strip"[^>]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(galSrc, /id="tw-gallery-footer"[\s\S]*class="tw-gallery-meta-card"/);
  assert.match(galSrc, /stopPreviewSound\(\)/);
  assert.match(galSrc, /loop:\s*false/);
  assert.match(galSrc, /setPixelRatio\(Math\.min\(window\.devicePixelRatio \|\| 1,\s*1\.5\)\)/);

  assert.equal(getUnitMeta('CARGO_DRONE').hasWeapon, false);
  assert.equal(getUnitMeta('CARGO_DRONE').soundKey, null);
  for (const uid of GALLERY_UNITS) {
    if (uid === 'CARGO_DRONE') continue;
    const meta = getUnitMeta(uid);
    assert.equal(meta.hasWeapon, true);
    assert.ok(AUDIO_REGISTRY[meta.soundKey] && !AUDIO_REGISTRY[meta.soundKey].loop, `${uid} must use non-looping audio key`);
  }

  const mainSrc = fs.readFileSync('src/main.js', 'utf8');
  assert.match(mainSrc, /if \(!uiManager\.isUnitGalleryOpen\?\.\(\)\) \{\s*worldRenderer\.update\(dt\);\s*\}/);
});

test('v1.9-p1b #25: computeMenuFlyoverCameraPose orbits arena center and abortBattle keeps last arena', () => {
  const p0 = computeMenuFlyoverCameraPose({ arenaW: 60, arenaH: 60, timeSec: 0 });
  const p1 = computeMenuFlyoverCameraPose({ arenaW: 60, arenaH: 60, timeSec: 5 });
  assert.notEqual(p0.x, p1.x);
  assert.notEqual(p0.z, p1.z);
  assert.notEqual(p0.yaw, p1.yaw);
  const r0 = Math.hypot(p0.x - 30, p0.z - 30);
  const r1 = Math.hypot(p1.x - 30, p1.z - 30);
  assert.ok(Math.abs(r0 - r1) < 0.01, 'flyover orbit radius must remain centered on (30,30)');

  const mainSrc = fs.readFileSync('src/main.js', 'utf8');
  const abortSection = mainSrc.slice(mainSrc.indexOf('function abortBattle('), mainSrc.indexOf('function abortBattle(') + 1200);
  assert.match(abortSection, /worldRenderer\.setHangarMode\?\.\(false\);/);
  assert.equal(abortSection.includes('setHangarMode(true'), false);
  assert.match(mainSrc, /if \(!inCombatLevel\) \{\s*menuFlyoverTime \+= dt;[\s\S]*?computeMenuFlyoverCameraPose/);
});

test('v1.9-p1b #26: mortar projectiles carry shooter team and worldRenderer/playerController color previews by team', () => {
  let captured = [];
  const ws = createWeaponsSystem();
  ws.init({
    worldRenderer: {
      setMortarProjectiles(list) { captured = [...list]; },
    },
  });
  const res = ws.fireWeapon(
    { id: 'm1', chassisId: 'mortar', team: 'TEAM_RED', x: 5, y: 0, z: 5, activeWeaponId: 'MORTAR', weaponStates: { MORTAR: { id: 'MORTAR', mag: 5, reserve: 10, cooldown: 0 } } },
    { x: 5, y: 1.8, z: 5 },
    { x: 0.7, y: 0.4, z: 0.7 },
    { targetPos: { x: 18, y: 0, z: 18 }, ignoreCooldown: true },
  );
  assert.equal(res.fired, true);
  assert.equal(captured.length, 1);
  assert.equal(captured[0].team, 'TEAM_RED');

  const wr = createWorldRenderer();
  assert.equal(typeof wr.getTeamColor, 'function');
  assert.notEqual(wr.getTeamColor('TEAM_BLUE'), wr.getTeamColor('TEAM_RED'));

  const wrSrc = fs.readFileSync('src/world/worldRenderer.js', 'utf8');
  assert.match(wrSrc, /getTeamColor\(mp\.team \?\? mp\.shooter\?\.team \?\? 'NEUTRAL_HOSTILE'\)/);

  const pcSrc = fs.readFileSync('src/gameplay/playerController.js', 'utf8');
  assert.match(pcSrc, /worldRenderer\?\.getTeamColor\?\.\(bot\.team\)/);
});
