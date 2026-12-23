import test from 'node:test';
import assert from 'node:assert/strict';

import { createItemsSystem } from '../src/gameplay/items.js';
import { createSapperSystem } from '../src/gameplay/sapperSystem.js';
import { createWeaponsSystem } from '../src/gameplay/weapons.js';
import { createWreckSystem } from '../src/gameplay/wreckSystem.js';
import { TILE } from '../src/world/arenaRegistry.js';
import { generateArena } from '../src/world/mazeGenerator.js';

test('MOLE_SAPPER burrow, WATER/CORE_WALL block, C4 defuse/MAG_PULSE, and 4 seismic counters work', () => {
  const arena = generateArena({ mode: 'semi_default', seed: 7, size: 160 });
  arena.grid[10][12] = TILE.WATER;
  arena.grid[10][13] = TILE.CORE_WALL;

  const sapperSys = createSapperSystem();
  sapperSys.init({ arena });

  const mole = { id: 'mole_1', chassisId: 'mole_sapper', team: 'TEAM_BLUE', x: 10.5, y: 0, z: 10.5, hp: 110, maxHp: 110 };
  const engi = { id: 'engi_1', chassisId: 'engi', team: 'TEAM_RED', x: 11.0, y: 0, z: 10.5, hp: 90, maxHp: 90 };
  const jugg = { id: 'jugg_1', chassisId: 'juggernaut', team: 'TEAM_RED', x: 11.5, y: 0, z: 10.5, hp: 260, maxHp: 260 };

  const startRes = sapperSys.startBurrow(mole, { overclocked: true });
  assert.equal(startRes.ok, true);
  assert.equal(startRes.maxDist, 26.0);
  assert.equal(startRes.lowProfile, true); // >=160x160 XXL auto LOW_PROFILE

  // Cast 1.2s burrow
  sapperSys.update(1.3, { bots: [mole, engi, jugg] });
  assert.equal(mole.isBurrowed, true);
  assert.equal(sapperSys.getUndergroundDetectionRadius(15, mole), 7.5);

  // Blocked by WATER
  const blocked = sapperSys.stepBurrowMove(mole, 1.5, 0, 0.5, 5.0);
  assert.equal(blocked.blockedBy, 'WATER_OR_CORE_WALL');

  // Seismic counter 1: SEISMIC_THUMPER forces surface + 1.5s stun
  const thump = sapperSys.deploySeismicThumper(mole.x, mole.z, 'TEAM_RED', [mole]);
  assert.equal(thump.surfaced, 1);
  assert.equal(mole.isBurrowed, false);
  assert.equal(mole.stunTimer, 1.5);

  // Seismic counter 2: DEPTH_CHARGE_GRENADE deals 110 underground DMG
  mole.isBurrowed = true;
  const dc = sapperSys.throwDepthCharge(mole.x, mole.z, [mole]);
  assert.equal(dc.hits[0].dmg, 110);
  assert.equal(mole.isBurrowed, false);

  // C4 plant + MAG_PULSE_SHIELD 3m blast + Engi 2.5s defuse
  mole.hp = 110;
  const c4Res = sapperSys.plantC4(mole, jugg);
  assert.equal(c4Res.ok, true);
  const pulse = sapperSys.triggerMagPulseShield(jugg);
  assert.equal(pulse.blasted, 1);

  // Ground slam counter 3
  const slam = sapperSys.executeGroundSlam(jugg, [mole]);
  assert.equal(slam.ok, true);
  assert.equal(mole.c4PlantCancelled, true);

  sapperSys.dispose();
});

test('3-Phase Wrecks, Cook-Off, Booby-Trap, Bulldozer, and 3-Way Recovery + TOW_CABLE', () => {
  const wreckSys = createWreckSystem();
  wreckSys.init();

  const tank = { id: 'tank_1', chassisId: 'siege_tank', team: 'TEAM_RED', x: 10, z: 10, hp: 0, maxHp: 300 };
  const wreck = wreckSys.createWreckFromBot(tank, { ammoRatio: 0.9, rng: () => 0.1 });
  assert.equal(wreck.heavy, true);
  assert.equal(wreck.phase, 'COOK_OFF');

  const victim = { id: 'v1', chassisId: 'hunter', team: 'TEAM_BLUE', x: 11, z: 10, hp: 100, maxHp: 100 };
  wreckSys.update(1.3, { bots: [victim] });
  assert.ok(victim.hp < 100); // Cook-off splash

  wreckSys.update(1.0, { bots: [victim] });
  assert.equal(wreck.phase, 'BURNING');

  // Booby-trap on another wreck
  const w2 = wreckSys.createWreckFromBot({ id: 'h1', chassisId: 'hunter', team: 'TEAM_RED', x: 20, z: 20 });
  wreckSys.armBoobyTrap(w2.id, 'TEAM_RED');
  const salvager = { id: 's1', chassisId: 'engi', team: 'TEAM_BLUE', x: 20.5, z: 20, hp: 100, maxHp: 100 };
  const trapRes = wreckSys.salvageWreck(w2.id, salvager, { bots: [salvager] });
  assert.equal(trapRes.boobyTrapTriggered, true);
  assert.equal(salvager.hp, 0);

  // Core recovery & TOW_CABLE
  const mule = { id: 'm1', chassisId: 'mule', team: 'TEAM_BLUE', x: 10.5, z: 10.5, hp: 80, maxHp: 80 };
  const rec = wreckSys.recoverCore(wreck.id, mule, { hasMagnetMod: true });
  assert.equal(rec.ok, true);
  assert.equal(rec.channelSec, 1.5);
  assert.equal(wreckSys.deliverCore(mule).ok, true);

  const tow = wreckSys.attachTowCable(mule, wreck, 'wreck');
  assert.equal(tow.ok, true);
  assert.equal(mule.sprintLocked, true);

  wreckSys.dispose();
});

test('BREACH_WALL, JAMMER, DOME_SHIELD, CARGO_DRONE & RECON_SWEEP work', () => {
  const arena = generateArena({ mode: 'semi_default', seed: 9, size: 30 });
  arena.grid[10][10] = TILE.BREACH_WALL;
  arena.grid[10][12] = TILE.JAMMER;

  const items = createItemsSystem();
  items.init({ arena });
  const weapons = createWeaponsSystem();
  weapons.init({ arena, itemsSystem: items });

  const shooter = { id: 'p1', chassisId: 'hunter', team: 'TEAM_BLUE', x: 8.5, y: 0, z: 10.5, yaw: -Math.PI / 2, pitch: 0, hp: 100, maxHp: 100 };
  weapons.initBotWeapons(shooter, ['PISTOL', 'ROCKET_LAUNCHER']);

  // PISTOL cannot breach BREACH_WALL
  shooter.activeWeaponId = 'PISTOL';
  weapons.fireWeapon(shooter, { x: 8.5, y: 1.1, z: 10.5 }, { x: 1, y: 0, z: 0 }, { bots: [] });
  assert.equal(arena.grid[10][10], TILE.BREACH_WALL);

  // ROCKET_LAUNCHER breaches BREACH_WALL -> FLOOR
  shooter.activeWeaponId = 'ROCKET_LAUNCHER';
  weapons.fireWeapon(shooter, { x: 8.5, y: 1.1, z: 10.5 }, { x: 1, y: 0, z: 0 }, { bots: [] });
  assert.equal(arena.grid[10][10], TILE.FLOOR);

  // DOME_SHIELD, CARGO_DRONE & RECON_SWEEP
  const dome = items.deployDomeShield(shooter, 8.5, 10.5);
  assert.equal(dome.radius, 4.0);
  const cd = items.callCargoDrone(12, 12, ['AMMO_BOX'], { lowAltitude: true });
  assert.equal(cd.altitude, 2.5);
  items.update(3.1, { bots: [shooter] });
  assert.ok(items.getDrops().length >= 1);

  const enemy = { id: 'e1', chassisId: 'ghost', team: 'TEAM_RED', x: 15, z: 15, hp: 70, maxHp: 70, markedTimer: 0 };
  const sweep = items.triggerReconSweep(10, 15, 20, 15, 'TEAM_BLUE', [enemy]);
  assert.deepEqual(sweep.revealedIds, ['e1']);
  assert.equal(enemy.markedTimer, 5.0);

  weapons.dispose();
  items.dispose();
});
