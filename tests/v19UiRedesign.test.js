/**
 * TACTICAL WARFARE (v1.9-ui) — Regression Tests for Sci-Fi Glass/Bezel UI Redesign,
 * Main Menu, Honeycomb Ammo/Formation HUD, Contrast Crosshair & Hitmarker,
 * Tactical Kill-Feed, Sniper Scope Rangefinder, Bonus-MVP-Awards, AI Profile Card & Gag Settings.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import {
  AUDIO_KEYS,
  COMBAT_FEEDBACK_CONFIG,
  USER_SETTINGS_DEFAULTS,
} from '../src/config/balanceConfig.js';
import { createEventBus, CORE_EVENTS } from '../src/core/eventBus.js';
import { createPlayerController } from '../src/gameplay/playerController.js';
import { createWeaponsSystem } from '../src/gameplay/weapons.js';
import { migrateSave } from '../src/storage/saveManager.js';
import {
  buildAiProfileCard,
  computeAggressionFromChips,
  inferPreferredEnvironment,
  isAiProfilePayload,
  renderAiProfileCardHtml,
} from '../src/ui/aiProfileCard.js';
import { createCombatHud } from '../src/ui/combatHud.js';
import {
  CROSSHAIR_PRESET_IDS,
  KILL_FEED_MAX_ENTRIES,
  KILL_FEED_TTL_SEC,
  renderCrosshairSvg,
  renderHexAmmoClusterSvg,
  renderHexFormationSvg,
  renderHitMarkerSvg,
  renderKillFeedRowHtml,
  resolveCrosshairPresetId,
} from '../src/ui/hudVisuals.js';
import {
  BONUS_MVP_AWARDS,
  MVP_TITLES,
  selectBonusMvpAwards,
  selectMvpAwards,
} from '../src/ui/mvpPodium.js';
import { MAIN_NAV_BUTTONS } from '../src/ui/ui.js';
import { TILE } from '../src/world/arenaRegistry.js';

function makeStubElement(id = '', tag = 'div') {
  const classes = new Set();
  const attrs = new Map();
  const children = [];
  const subQueryCache = new Map();
  const el = {
    id,
    tagName: tag.toUpperCase(),
    hidden: false,
    disabled: false,
    value: '',
    textContent: '',
    innerHTML: '',
    className: '',
    style: {
      setProperty(k, v) { this[k] = v; },
    },
    children,
    options: [],
    classList: {
      add(c) { classes.add(c); },
      remove(c) { classes.delete(c); },
      contains(c) { return classes.has(c); },
      toggle(c, force) {
        const next = typeof force === 'boolean' ? force : !classes.has(c);
        if (next) classes.add(c);
        else classes.delete(c);
        return next;
      },
    },
    setAttribute(k, v) { attrs.set(k, String(v)); },
    getAttribute(k) { return attrs.get(k) ?? null; },
    appendChild(child) {
      children.push(child);
      if (child) child.parentElement = el;
      return child;
    },
    insertBefore(child) {
      children.unshift(child);
      if (child) child.parentElement = el;
      return child;
    },
    insertAdjacentElement(_pos, child) {
      children.push(child);
      if (child) child.parentElement = el;
      return child;
    },
    prepend(child) {
      children.unshift(child);
      if (child) child.parentElement = el;
    },
    addEventListener() {},
    removeEventListener() {},
    querySelector(sel) {
      if (sel.startsWith('#')) {
        const targetId = sel.slice(1);
        for (const c of children) {
          if (c?.id === targetId) return c;
          const nested = c?.findChildById?.(targetId);
          if (nested) return nested;
        }
        if (subQueryCache.has(targetId)) return subQueryCache.get(targetId);
        const created = makeStubElement(targetId);
        subQueryCache.set(targetId, created);
        return created;
      }
      if (sel === '.tw-hud-bl' || sel === '.tw-hud-br') {
        return children.find((c) => c?.className === sel.slice(1)) ?? null;
      }
      return null;
    },
    findChildById(targetId) {
      if (subQueryCache.has(targetId)) return subQueryCache.get(targetId);
      for (const c of children) {
        if (c?.id === targetId) return c;
        const nested = c?.findChildById?.(targetId);
        if (nested) return nested;
      }
      return null;
    },
    querySelectorAll() { return []; },
    remove() {},
    get firstChild() { return children[0] ?? null; },
  };
  return el;
}

function withMockDom(fn) {
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  const registry = new Map();
  const root = makeStubElement('tw-hud-root');
  const hudBr = makeStubElement('hud-br', 'section');
  hudBr.className = 'tw-hud-br';
  const hudBl = makeStubElement('hud-bl', 'section');
  hudBl.className = 'tw-hud-bl';
  root.appendChild(hudBr);
  root.appendChild(hudBl);
  registry.set('tw-hud-root', root);
  for (const id of [
    'tw-hit-vignette', 'tw-crosshair', 'tw-hit-marker', 'tw-kill-feed',
    'tw-weapon-ammo', 'tw-weapon-name', 'tw-weapon-fallback',
    'tw-test-alive-counter', 'tw-alive-mode-title', 'tw-test-alive-own',
    'tw-test-alive-enemy', 'tw-test-alive-gold', 'tw-test-alive-neutral',
    'tw-formation-hud', 'tw-formation-label', 'tw-formation-svg',
  ]) {
    const node = makeStubElement(id);
    registry.set(id, node);
    root.appendChild(node);
  }
  globalThis.window = {
    addEventListener() {},
    removeEventListener() {},
  };
  globalThis.document = {
    getElementById(id) { return registry.get(id) ?? null; },
    createElement(tag) { return makeStubElement('', tag); },
    addEventListener() {},
    removeEventListener() {},
  };
  try {
    return fn({ registry, root });
  } finally {
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
  }
}

test('v1.9-ui #1: theme.css defines Sci-Fi Glass/Bezel tokens and preserves offline fonts', () => {
  const css = fs.readFileSync('src/ui/theme.css', 'utf8');
  for (const token of [
    '--glass-bg:',
    '--glass-blur: blur(8px)',
    '--bezel-steel:',
    '--cta-sky: #38bdf8',
    '--chamfer-sm:',
    '--chamfer-md:',
    '--surface-opaque-black: #05080d',
  ]) {
    assert.ok(css.includes(token), `theme.css missing token ${token}`);
  }
  assert.equal(/https:\/\/fonts\.(googleapis|gstatic)/.test(css), false);
});

test('v1.9-ui #2 & #3: main menu redesign pills, line icons, 5 buttons & selectable background toggle', () => {
  assert.equal(MAIN_NAV_BUTTONS.length, 5);
  assert.equal(USER_SETTINGS_DEFAULTS.graphics.menuBackground, 'flyover');
  assert.equal(USER_SETTINGS_DEFAULTS.graphics.crosshairNeutralColor, '#39FF14');

  const uiSrc = fs.readFileSync('src/ui/ui.js', 'utf8');
  assert.match(uiSrc, /tw-pill tw-pill-scrap/);
  assert.match(uiSrc, /tw-pill tw-pill-power/);
  assert.match(uiSrc, /tw-pill tw-pill-bracket/);
  assert.match(uiSrc, /tw-pill tw-pill-rating/);
  assert.match(uiSrc, /tw-version-pill">v1\.9</);
  assert.match(uiSrc, /id="tw-tool-bg-mode"/);
  assert.match(uiSrc, /HG: 3D-HANGAR/);
  assert.match(uiSrc, /HG: ARENA-ÜBERFLUG/);
  assert.match(uiSrc, /stroke-width="1\.8"/);
  assert.equal(uiSrc.includes('>v1.5<'), false);

  const mainSrc = fs.readFileSync('src/main.js', 'utf8');
  assert.match(mainSrc, /function applyMenuBackgroundMode\(wantsHangar\)/);
  assert.match(mainSrc, /onSetHangarMode:\s*\(flag\)\s*=>\s*applyMenuBackgroundMode\(flag\)/);
  assert.match(mainSrc, /if \(hangarOrbit\) \{/);
  assert.match(mainSrc, /eventBus,/);
  assert.match(mainSrc, /userSettings:\s*state\.getSlice\('meta'\)\?\.userSettings \?\? null/);
});

test('v1.9-ui #4: 3-hex honeycomb ammo cluster renders 6 segments, reload sweep, reserve & slot hexes', () => {
  const normal = renderHexAmmoClusterSvg({ mag: 15, maxMag: 30, reserve: 120, slotIndex: 2 });
  assert.match(normal, /id="tw-hex-ammo-svg"/);
  for (let i = 0; i < 6; i += 1) {
    assert.ok(normal.includes(`data-hex-seg="${i}"`), `missing hex segment ${i}`);
  }
  assert.match(normal, /data-hex-reload-ring="true"/);
  assert.ok(normal.includes('>15<'));
  assert.ok(normal.includes('>120<'));
  assert.ok(normal.includes('>2<'));

  const reloading = renderHexAmmoClusterSvg({ mag: 0, maxMag: 30, reserve: 60, reloadTimer: 0.7, reloadDuration: 1.4, slotIndex: 1 });
  assert.ok(reloading.includes('RELOAD'));
  assert.ok(reloading.includes('0.7s'));
  assert.ok(reloading.includes('#FFD600'));

  const drone = renderHexAmmoClusterSvg({ isDrone: true });
  assert.ok(drone.includes('DRN'));
});

test('v1.9-ui #5: 6 contrast crosshair presets & <=0.10s Doppel-X hitmarker colors', () => {
  assert.equal(CROSSHAIR_PRESET_IDS.length, 6);
  assert.equal(COMBAT_FEEDBACK_CONFIG.hitMarkerDurationSec, 0.10);
  assert.equal(COMBAT_FEEDBACK_CONFIG.hitMarkerColors.hit, '#FFD600');
  assert.equal(COMBAT_FEEDBACK_CONFIG.hitMarkerColors.shield, '#2979FF');
  assert.equal(COMBAT_FEEDBACK_CONFIG.hitMarkerColors.crit, '#FF6D00');
  assert.equal(COMBAT_FEEDBACK_CONFIG.hitMarkerColors.kill, '#FF1744');

  assert.equal(resolveCrosshairPresetId('hunter', 'BURST_RIFLE', false), 'assault');
  assert.equal(resolveCrosshairPresetId('hunter', 'SHOTGUN', false), 'shotgun');
  assert.equal(resolveCrosshairPresetId('ghost', 'SNIPER_RIFLE', false), 'sniper');
  assert.equal(resolveCrosshairPresetId('mortar', 'MORTAR', false), 'mortar');
  assert.equal(resolveCrosshairPresetId('siege_tank', 'TANK_CANNON', false), 'tank');
  assert.equal(resolveCrosshairPresetId('spotter_drone', '', true), 'drone');

  for (const preset of CROSSHAIR_PRESET_IDS) {
    const svg = renderCrosshairSvg(preset);
    assert.ok(svg.includes(`data-preset="${preset}"`));
    assert.ok(svg.includes('width="42" height="42"'));
    assert.ok(svg.includes('stroke="#05080d" stroke-width="7"'));
    assert.ok(svg.includes('stroke-width="3"'));
  }
  const tankSvg = renderCrosshairSvg('tank');
  assert.ok(tankSvg.includes('#FFB300'));
  assert.ok(tankSvg.includes('#00E676'));

  const hmHit = renderHitMarkerSvg('hit');
  const hmKill = renderHitMarkerSvg('kill');
  assert.ok(hmHit.includes('#FFD600'));
  assert.ok(hmKill.includes('#FF1744'));
  assert.ok((hmKill.match(/<line /g) ?? []).length > (hmHit.match(/<line /g) ?? []).length, 'kill hitmarker must draw Doppel-X');
});

test('v1.9-ui #6: honeycomb formation HUD uses 68x68 SVG with strictly hexagon markers (no circles)', () => {
  for (const mode of ['AUTO', 'FOLLOW', 'COVER_ME', 'WAIT', 'RETREAT', 'FLANK_LEFT', 'FLANK_RIGHT']) {
    const svg = renderHexFormationSvg(mode, 4);
    assert.ok(svg.includes('class="tw-fhex-player"'));
    assert.equal((svg.match(/class="tw-fhex-bot"/g) ?? []).length, 4);
    assert.equal(svg.includes('<circle'), false, `formation ${mode} must not use <circle> dots`);
  }
  const hudSrc = fs.readFileSync('src/ui/combatHud.js', 'utf8');
  assert.match(hudSrc, /id="tw-formation-svg" viewBox="0 0 68 68" width="68" height="68"/);
});

test('v1.9-ui #7: tactical kill-feed caps at 4 rows, fades & expires at 4.5s, and uses COMBAT_KILL + dirty throttle', () => {
  assert.equal(KILL_FEED_MAX_ENTRIES, 4);
  assert.equal(KILL_FEED_TTL_SEC, 4.5);

  const hsHtml = renderKillFeedRowHtml({ shooterName: 'Ghost', targetName: 'Scout', isHeadshot: true }, 0.1);
  const okHtml = renderKillFeedRowHtml({ shooterName: 'Tank', targetName: 'Hunter', isOverkill: true }, 0.9);
  assert.ok(hsHtml.includes('HEADSHOT'));
  assert.ok(okHtml.includes('OVERKILL'));
  assert.ok(okHtml.includes('opacity:0.50'));

  withMockDom(({ registry }) => {
    const bus = createEventBus();
    const hud = createCombatHud();
    hud.init({ eventBus: bus });

    for (let i = 1; i <= 6; i += 1) {
      bus.emit(CORE_EVENTS.COMBAT_KILL, {
        shooterName: `Blue${i}`,
        shooterTeam: 'TEAM_BLUE',
        targetName: `Red${i}`,
        targetTeam: 'TEAM_RED',
        weaponId: i === 6 ? 'SNIPER_RIFLE' : 'PISTOL',
        isOverkill: i === 6,
      });
    }
    assert.equal(hud.getKillFeedEntries().length, 4, 'kill-feed must cap at 4 entries');
    hud.renderNow({ activeBot: { id: 'b1', name: 'A', chassisId: 'hunter', hp: 60, maxHp: 60 }, allBots: [], ownBots: [] });
    const kfHtml = registry.get('tw-kill-feed').innerHTML;
    assert.ok(kfHtml.includes('Blue6'));
    assert.ok(kfHtml.includes('OVERKILL'));
    assert.equal(kfHtml.includes('Blue1'), false);

    // Expire entries after >= 4.5s
    for (let t = 0; t < 40; t += 1) {
      hud.renderNow({ activeBot: { id: 'b1', name: 'A', chassisId: 'hunter', hp: 60, maxHp: 60 }, allBots: [], ownBots: [] });
    }
    assert.equal(hud.getKillFeedEntries().length, 0);
    assert.equal(registry.get('tw-kill-feed').innerHTML, '');
    hud.dispose();
  });
});

test('v1.9-ui #8: sniper scope digital rangefinder reports enemy and DDA wall distance via playerController feedback', () => {
  const arena = {
    width: 30,
    height: 30,
    grid: Array.from({ length: 30 }, () => Array(30).fill(TILE.FLOOR)),
  };
  arena.grid[15][22] = TILE.WALL;
  const wSys = createWeaponsSystem();
  wSys.init({ arena });

  const shooter = {
    id: 's1',
    team: 'TEAM_BLUE',
    chassisId: 'ghost',
    hp: 70,
    maxHp: 70,
    x: 10.5,
    y: 0,
    z: 15.5,
    yaw: -Math.PI / 2,
    pitch: 0,
    activeWeaponId: 'SNIPER_RIFLE',
  };
  wSys.initBotWeapons(shooter, ['SNIPER_RIFLE']);

  const pc = createPlayerController();
  pc.init({
    arena,
    weaponsSystem: wSys,
    possessionController: { getActive: () => shooter, getSlotState: () => ({ phase: 'ACTIVE' }) },
  });
  pc.setLookAngles(-Math.PI / 2, 0);

  pc.update(0.016, { arena, bots: [shooter] });
  const wallTgt = pc.getHudFeedback().crosshairTarget;
  assert.ok(Number.isFinite(wallTgt.rangefinderM) && wallTgt.rangefinderM > 10 && wallTgt.rangefinderM < 13, `expected DDA wall dist ~11.5m, got ${wallTgt.rangefinderM}`);

  const enemy = { id: 'e1', team: 'TEAM_RED', chassisId: 'hunter', hp: 60, maxHp: 60, x: 16.5, y: 0, z: 15.5 };
  pc.update(0.016, { arena, bots: [shooter, enemy] });
  const botTgt = pc.getHudFeedback().crosshairTarget;
  assert.equal(botTgt.targetId, 'e1');
  assert.ok(Number.isFinite(botTgt.rangefinderM) && Math.abs(botTgt.rangefinderM - 6.0) < 0.35, `expected enemy dist ~6.0m, got ${botTgt.rangefinderM}`);

  withMockDom(({ root }) => {
    const hud = createCombatHud();
    hud.init();
    hud.renderNow({
      activeBot: shooter,
      allBots: [shooter, enemy],
      ownBots: [shooter],
      feedback: { sniperScoped: true, sniperScopeZoom: 5.2, crosshairTarget: botTgt },
    });
    assert.match(root.querySelector('#tw-sniper-scope-dist').textContent, /ZIEL:\s*6\.0 m/);
    hud.renderNow({
      activeBot: shooter,
      allBots: [shooter],
      ownBots: [shooter],
      feedback: { sniperScoped: true, sniperScopeZoom: 5.2, crosshairTarget: wallTgt },
    });
    assert.match(root.querySelector('#tw-sniper-scope-dist').textContent, /DIST:\s*\d+\.\d m/);
    hud.dispose();
  });
});

test('v1.9-ui #9: bonus MVP awards return 1-2 witty badges and respect stadiumGagsEnabled=false', () => {
  assert.equal(MVP_TITLES.length, 3);
  assert.equal(selectMvpAwards().length, 3);
  assert.equal(BONUS_MVP_AWARDS.length, 4);
  const labels = BONUS_MVP_AWARDS.map((a) => a.label);
  for (const expected of ['Schrottplatz-König', 'Architekt des Chaos', 'Pazifist wider Willen', 'Maulwurf-Schreck']) {
    assert.ok(labels.includes(expected), `missing bonus award ${expected}`);
  }

  const bots = [
    { id: 'u1', name: 'Demo', hp: 80, kills: 2, destructiblesBroken: 5, explosiveDamage: 420, moleKills: 1 },
    { id: 'u2', name: 'Medic', hp: 60, kills: 0, healingDone: 180, damageTaken: 90 },
  ];
  const bonus = selectBonusMvpAwards(bots, {}, { stadiumGagsEnabled: true });
  assert.ok(bonus.length >= 1 && bonus.length <= 2);
  assert.deepEqual(selectBonusMvpAwards(bots, {}, { stadiumGagsEnabled: false }), []);
});

test('v1.9-ui #10: AI profile card ("KI-Steckbrief") computes aggression & environment for .squad.json and .bot.json', () => {
  const agg = computeAggressionFromChips([{ chipId: 'A_FIRE' }, { chipId: 'A_FLANK' }, { chipId: 'A_GRENADE' }, { chipId: 'A_COVER' }]);
  assert.equal(agg.score, 75);
  assert.equal(agg.label, 'OFFENSIV');

  const env = inferPreferredEnvironment({}, ['A_BURROW', 'C_LOW_VISIBILITY']);
  assert.equal(env.terrain, 'Bunker / Engpässe');
  assert.equal(env.weather, 'Nacht / Nebel');

  assert.equal(isAiProfilePayload({ type: 'squad', roster: [] }, 'alpha.squad.json'), true);
  assert.equal(isAiProfilePayload({ chassisId: 'ghost' }, 'sniper.bot.json'), true);
  assert.equal(isAiProfilePayload({ tiles: [] }, 'map.arena.json'), false);

  const card = buildAiProfileCard({
    type: 'squad',
    squadName: 'Eisenwolf',
    creator: 'Chris#4242',
    record: { wins: 9, losses: 3 },
    preferredTerrain: 'Waben-Festung',
    preferredWeather: 'Sturm',
    powerScore: 1450,
    roster: [
      { chassisId: 'hunter', chipStack: [{ chipId: 'A_FIRE' }, { chipId: 'A_FLANK' }] },
      { chassisId: 'aegis', chipStack: [{ chipId: 'A_SHIELD' }] },
    ],
  }, 'eisenwolf.squad.json');
  const html = renderAiProfileCardHtml(card);
  assert.ok(html.includes('Eisenwolf'));
  assert.ok(html.includes('Chris#4242'));
  assert.ok(html.includes('9 S / 3 N (75%)'));
  assert.ok(html.includes('Waben-Festung'));
  assert.ok(html.includes('Sturm'));
  assert.ok(html.includes('67%'));
});

test('v1.9-ui #11: settings gag defaults backfill via migrateSave, stay decoupled from graphics preset, and keep 129 audio keys', () => {
  assert.equal(AUDIO_KEYS.length, 129);
  assert.equal(USER_SETTINGS_DEFAULTS.gameplay.stadiumGagsEnabled, true);
  assert.equal(USER_SETTINGS_DEFAULTS.audio.gagReverseBeep, true);
  assert.equal(USER_SETTINGS_DEFAULTS.audio.gagElevatorMusic, true);
  assert.equal(USER_SETTINGS_DEFAULTS.audio.gagHomeQuietZone, true);

  const migrated = migrateSave({
    schemaVersion: '1.0',
    userSettings: { graphics: { preset: 'performance' } },
  });
  assert.equal(migrated.userSettings.gameplay.stadiumGagsEnabled, true);
  assert.equal(migrated.userSettings.audio.gagReverseBeep, true);
  assert.equal(migrated.userSettings.audio.gagElevatorMusic, true);
  assert.equal(migrated.userSettings.audio.gagHomeQuietZone, true);
  assert.equal(migrated.userSettings.graphics.menuBackground, 'flyover');
  assert.equal(migrated.userSettings.graphics.crosshairNeutralColor, '#39FF14');

  const settingsSrc = fs.readFileSync('src/ui/settingsModal.js', 'utf8');
  assert.match(settingsSrc, /data-check="gameplay\.stadiumGagsEnabled"/);
  assert.match(settingsSrc, /data-check="audio\.gagReverseBeep"/);
  assert.match(settingsSrc, /data-check="audio\.gagElevatorMusic"/);
  assert.match(settingsSrc, /data-check="audio\.gagHomeQuietZone"/);
  assert.match(settingsSrc, /data-set="graphics\.menuBackground"/);
  assert.match(settingsSrc, /data-set="graphics\.crosshairNeutralColor"/);
});
