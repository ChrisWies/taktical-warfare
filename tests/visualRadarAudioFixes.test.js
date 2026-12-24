import assert from 'node:assert/strict';
import test from 'node:test';

import { createAudioEngine } from '../src/audio/audioEngine.js';
import { createAssetLoader } from '../src/core/assetLoader.js';
import { createMinimap, computeRadarHeadingAngle } from '../src/ui/minimap.js';
import {
  buildBunkerCourtyardArena,
  P1_BASIS_TILES,
  TILE,
  TILE_NAMES,
} from '../src/world/arenaRegistry.js';
import { bfsReachable, generateArena } from '../src/world/mazeGenerator.js';
import {
  ARMOR_HIGHLIGHT_HEX,
  ARMOR_SLATE_HEX,
  buildUnitModel,
  disposeUnitGroup,
  ENEMY_ARMOR_BASE_HEX,
  ENEMY_VEST_HEX,
  FRAME_DARK_HEX,
  UNIT_TEAM_EMISSIVES,
  WEAPON_METAL_HEX,
} from '../src/world/models/unitBuilders.js';
import { createTextureAtlas, SEASON_PALETTES } from '../src/world/textureAtlas.js';
import { createWorldRenderer } from '../src/world/worldRenderer.js';

function assertHexInteriorWatertight(arena, label) {
  assert.equal(arena.shape, 'hex', `${label} should be marked shape='hex'`);
  assert.ok(Array.isArray(arena.hexVoidMask), `${label} should include hexVoidMask`);
  const { width: w, height: h, grid, hexVoidMask } = arena;

  // Corners must be void and TILE.WALL
  for (const [cx, cz] of [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]]) {
    assert.equal(hexVoidMask[cz][cx], 1, `${label} corner (${cx},${cz}) must be void`);
    assert.equal(grid[cz][cx], TILE.WALL, `${label} corner (${cx},${cz}) must be WALL`);
  }

  // Center must not be void
  const midX = Math.floor(w / 2);
  const midZ = Math.floor(h / 2);
  assert.equal(hexVoidMask[midZ][midX], 0, `${label} center must be non-void`);

  // No playable non-WALL tile may touch a void cell (even diagonally)
  for (let z = 0; z < h; z += 1) {
    for (let x = 0; x < w; x += 1) {
      if (grid[z][x] === TILE.WALL) continue;
      for (let dz = -1; dz <= 1; dz += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const nx = x + dx;
          const nz = z + dz;
          if (nx < 0 || nz < 0 || nx >= w || nz >= h) continue;
          assert.equal(
            hexVoidMask[nz][nx],
            0,
            `${label} gap: non-wall (${x},${z})=${TILE_NAMES[grid[z][x]]} touches void (${nx},${nz})`,
          );
        }
      }
    }
  }

  // BFS reachability from startZone to extractionPoint
  const visited = bfsReachable(grid, arena.startZone.cx, arena.startZone.cz);
  assert.equal(
    visited[Math.floor(arena.extractionPoint.z)][Math.floor(arena.extractionPoint.x)],
    1,
    `${label} extractionPoint must be reachable via 2D-BFS`,
  );
}

test('Neutral steel armor + distinct team emissives/accents pair with matte concrete/steel arena palette', () => {
  assert.equal(ARMOR_SLATE_HEX, '#647082');
  assert.equal(ARMOR_HIGHLIGHT_HEX, '#738094');
  assert.equal(ENEMY_ARMOR_BASE_HEX, '#647082');
  assert.equal(ENEMY_VEST_HEX, '#647082');
  assert.equal(FRAME_DARK_HEX, '#2B3340');
  assert.equal(WEAPON_METAL_HEX, '#222730');
  assert.equal(UNIT_TEAM_EMISSIVES.TEAM_BLUE, '#38BDF8');
  assert.equal(UNIT_TEAM_EMISSIVES.TEAM_RED, '#FB7185');
  assert.equal(UNIT_TEAM_EMISSIVES.TEAM_GOLD, '#FACC15');
  assert.equal(UNIT_TEAM_EMISSIVES.NEUTRAL_HOSTILE, '#FF9100');
  assert.equal(SEASON_PALETTES.INDUSTRIAL.floor, '#8C96A6');
  assert.equal(SEASON_PALETTES.INDUSTRIAL.wall, '#788292');
  assert.equal(SEASON_PALETTES.INDUSTRIAL.lowWall, '#788292');
  assert.equal(SEASON_PALETTES.INDUSTRIAL.fog, '#94A3B8');

  for (const chassisId of ['scout', 'hunter', 'aegis', 'mule', 'siege_tank']) {
    const ally = buildUnitModel(chassisId, { team: 'TEAM_BLUE', presetId: 'standard' });
    const enemy = buildUnitModel(chassisId, { team: 'TEAM_RED', presetId: 'standard' });
    assert.ok(ally.userData.mats.armorHighlightMat, `${chassisId} must expose armorHighlightMat`);
    assert.ok(ally.userData.mats.vestMat, `${chassisId} must expose vestMat`);
    assert.equal(ally.userData.mats.baseHex, ARMOR_SLATE_HEX, `${chassisId} ally must use neutral steel base`);
    assert.equal(enemy.userData.mats.baseHex, ARMOR_SLATE_HEX, `${chassisId} enemy must use neutral steel base`);
    assert.equal(ally.userData.mats.visorHex, '#38BDF8', `${chassisId} ally visor must use TEAM_BLUE emissive`);
    assert.equal(enemy.userData.mats.visorHex, '#FB7185', `${chassisId} enemy visor must use TEAM_RED emissive`);
    assert.notEqual(ally.userData.mats.accentHex, enemy.userData.mats.accentHex, `${chassisId} team accents must differ`);
    for (const grp of [ally, enemy]) {
      grp.traverse((obj) => {
        if (obj.isMesh) {
          assert.equal(
            Boolean(obj.material.isMeshLambertMaterial || obj.material.isMeshBasicMaterial),
            true,
            `${chassisId} must use Lambert or Basic material in standard preset`,
          );
        }
      });
      disposeUnitGroup(grp);
    }
  }
});

test('bunker_courtyard and hex_fortress form watertight 6-sided hex arenas on rectangular grids', () => {
  const bunker = buildBunkerCourtyardArena();
  assert.equal(bunker.width, 40);
  assert.equal(bunker.height, 40);
  assertHexInteriorWatertight(bunker, 'bunker_courtyard');

  const present = new Set();
  for (let z = 0; z < bunker.height; z += 1) {
    for (let x = 0; x < bunker.width; x += 1) {
      present.add(TILE_NAMES[bunker.grid[z][x]]);
    }
  }
  for (const name of P1_BASIS_TILES) {
    assert.equal(present.has(name), true, `bunker_courtyard missing basis tile ${name}`);
  }

  const hexGen = generateArena({ mode: 'hex', size: 50, seed: 1403 });
  assert.equal(hexGen.width, 50);
  assert.equal(hexGen.height, 50);
  assertHexInteriorWatertight(hexGen, 'hex_fortress');

  const atlas = createTextureAtlas();
  atlas.init({ preset: 'standard', season: 'INDUSTRIAL' });
  const wr = createWorldRenderer({ atlas });
  wr.init({ arena: bunker, preset: 'standard' });
  assert.equal(wr.getChunkCount(), 9);
  assert.ok(wr.getScene().getObjectByName('tw_hex_rim'), 'Expected 6-sided tw_hex_rim line loop in scene');
  wr.dispose();
  atlas.dispose();
});

test('TAB radar FOV cone aligns with 3D forward vector (no 90-degree shift) and renders hex clip', () => {
  const eps = 1e-9;
  assert.ok(Math.abs(computeRadarHeadingAngle(0) - (-Math.PI / 2)) < eps, 'yaw=0 must point UP/North');
  assert.ok(Math.abs(computeRadarHeadingAngle(-Math.PI / 2) - 0) < eps, 'yaw=-PI/2 (right) must point RIGHT/East');
  assert.ok(Math.abs(Math.abs(computeRadarHeadingAngle(Math.PI / 2)) - Math.PI) < eps, 'yaw=+PI/2 (left) must point LEFT/West');
  assert.ok(Math.abs(computeRadarHeadingAngle(Math.PI) - Math.PI / 2) < eps, 'yaw=PI must point DOWN/South');

  // Looking from (20,35) at enemy (28,25)
  const dx = 28 - 20;
  const dz = 25 - 35;
  const aimYaw = Math.atan2(-dx, -dz);
  const expectedCanvasAngle = Math.atan2(dz, dx);
  assert.ok(Math.abs(computeRadarHeadingAngle(aimYaw) - expectedCanvasAngle) < eps);

  // Verify minimap.render issues exact FOV arc angles and draws 6-sided hex path
  const arcs = [];
  const strokePolys = [];
  let currentPathPoints = 0;
  const ctx2d = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    clearRect() {},
    save() {},
    restore() {},
    clip() {},
    fillRect() {},
    strokeRect() {},
    setLineDash() {},
    beginPath() { currentPathPoints = 0; },
    moveTo() { currentPathPoints += 1; },
    lineTo() { currentPathPoints += 1; },
    closePath() {},
    fill() {},
    stroke() { strokePolys.push(currentPathPoints); },
    arc(x, y, r, startAngle, endAngle) {
      arcs.push({ x, y, r, startAngle, endAngle });
    },
  };
  const fakeCanvas = {
    width: 420,
    height: 310,
    getContext: () => ctx2d,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 420, height: 310 }),
    addEventListener() {},
  };

  const mm = createMinimap();
  const arena = buildBunkerCourtyardArena();
  mm.init({ canvas: fakeCanvas, arena, roundRadar: false });

  mm.render({
    bots: [{ id: 'p1', team: 'TEAM_BLUE', x: 20, z: 30, yaw: 0, hp: 100 }],
    activeBotId: 'p1',
  });
  const northCone = arcs.find((a) => a.r > 20 && (a.endAngle - a.startAngle) < Math.PI);
  assert.ok(northCone, 'Expected FOV arc call for yaw=0');
  const northCenter = (northCone.startAngle + northCone.endAngle) * 0.5;
  assert.ok(Math.abs(northCenter - (-Math.PI / 2)) < eps, `Expected north FOV center -PI/2, got ${northCenter}`);
  assert.ok(strokePolys.includes(6), 'Expected 6-vertex hex outline stroke for bunker_courtyard');

  arcs.length = 0;
  mm.render({
    bots: [{ id: 'p1', team: 'TEAM_BLUE', x: 20, z: 30, yaw: -Math.PI / 2, hp: 100 }],
    activeBotId: 'p1',
  });
  const eastCone = arcs.find((a) => a.r > 20 && (a.endAngle - a.startAngle) < Math.PI);
  assert.ok(eastCone, 'Expected FOV arc call for yaw=-PI/2');
  const eastCenter = (eastCone.startAngle + eastCone.endAngle) * 0.5;
  assert.ok(Math.abs(eastCenter - 0) < eps, `Expected east FOV center 0, got ${eastCenter}`);
});

test('audioEngine fetches, decodes, trims, loops drop-in sounds, falls back to synth on missing/failed files', async () => {
  const manifest = {
    combat_music: { file: '/sounds/combat_music.mp3', start: 0, duration: null, volume: 0.9, loop: true },
    smg: { file: '/sounds/smg.wav', start: 0, duration: null, volume: 1.0, loop: false },
    possession_uplink: { file: '/sounds/possession_uplink.ogg', start: 0, duration: null, volume: 0.8, loop: false },
  };

  let bufferPlayCalls = [];
  let oscCalls = 0;
  let scoreMutedValues = [];

  const origFetch = globalThis.fetch;
  const origWindow = globalThis.window;

  class MockAudioContext {
    constructor() {
      this.currentTime = 0;
      this.sampleRate = 1000;
      this.state = 'running';
      this.destination = { id: 'dest' };
    }
    createGain() {
      return {
        gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} },
        connect() {},
        disconnect() {},
      };
    }
    createConvolver() {
      return { buffer: null, connect() {}, disconnect() {} };
    }
    createBiquadFilter() {
      return { type: 'lowpass', frequency: { value: 1000 }, connect() {} };
    }
    createBuffer(channels, length, sampleRate) {
      const data = new Float32Array(length);
      return { numberOfChannels: channels, length, sampleRate, duration: length / sampleRate, getChannelData: () => data };
    }
    createOscillator() {
      oscCalls += 1;
      return {
        type: 'sine',
        frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        detune: { value: 0 },
        connect() {},
        start() {},
        stop() {},
        onended: null,
      };
    }
    createBufferSource() {
      const src = {
        buffer: null,
        loop: false,
        onended: null,
        connect() {},
        disconnect() {},
        start(when, offset, dur) {
          bufferPlayCalls.push({ buffer: src.buffer, loop: src.loop, when, offset, dur });
        },
        stop() {},
      };
      return src;
    }
    async decodeAudioData(arr) {
      assert.ok(arr.byteLength >= 4, 'ArrayBuffer should not be detached');
      const samples = new Float32Array([0, 0, 0, 0, 0.5, 0.6, 0.4, 0.2]);
      return {
        numberOfChannels: 1,
        sampleRate: 100,
        duration: 1.0,
        getChannelData: () => samples,
      };
    }
    async resume() { this.state = 'running'; }
    close() {}
  }

  globalThis.fetch = async (url) => {
    if (String(url).includes('manifest.json')) {
      return { ok: true, json: async () => manifest };
    }
    if (String(url).includes('broken_key')) {
      return { ok: false, status: 404 };
    }
    return { ok: true, arrayBuffer: async () => new Uint8Array([1, 2, 3, 4]).buffer };
  };
  globalThis.window = {
    AudioContext: MockAudioContext,
    addEventListener() {},
    removeEventListener() {},
  };

  try {
    const loader = createAssetLoader();
    loader.init();
    const mockScore = {
      init() {},
      setMix({ isMuted }) { scoreMutedValues.push(isMuted); },
      setEnabled() {},
      setThreat() {},
      update() {},
      exportState: () => ({ stageId: 'STAGE_1_RECON' }),
      dispose() {},
    };

    const engine = createAudioEngine({ loader, bus: null, stateStore: null, score: mockScore });
    engine.init();

    const reloadRes = await engine.reloadSounds();
    assert.equal(reloadRes.count, 3);
    assert.deepEqual(reloadRes.unknownKeys, []);
    // Case-insensitive lookup
    assert.ok(loader.getSoundEntry('SMG'));

    // Play drop-in SFX -> should use AudioBufferSourceNode with leading silence trim (0.04s), NOT oscillator
    const res1 = engine.play('smg');
    assert.equal(res1.mode, 'specific');
    assert.equal(res1.playback, 'buffer_loading');
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(oscCalls, 0, 'Drop-in smg must not invoke procedural oscillator');
    assert.equal(bufferPlayCalls.length, 1);
    assert.ok(Math.abs(bufferPlayCalls[0].offset - 0.04) < 1e-6, `Expected trim offset 0.04s, got ${bufferPlayCalls[0].offset}`);

    // Second play hits decoded cache synchronously
    const res2 = engine.play('smg');
    assert.equal(res2.playback, 'buffer');

    // Combat music context starts looped combat_music and mutes adaptiveSynthScore
    engine.setMusicContext('combat');
    await new Promise((r) => setTimeout(r, 20));
    const musicLoop = bufferPlayCalls.find((c) => c.loop === true);
    assert.ok(musicLoop, 'Expected looped combat_music drop-in buffer');
    assert.equal(scoreMutedValues.at(-1), true, 'adaptiveSynthScore must mute while drop-in music plays');

    // Unmapped key falls back to synth
    const resSynth = engine.play('railgun');
    assert.equal(resSynth.mode, 'synth');
    assert.equal(resSynth.playback, 'synth');
    assert.equal(oscCalls, 1);

    // Failed drop-in fetch falls back gracefully to synth without throwing
    loader.importState({ soundsManifest: { ...manifest, laser: { file: '/sounds/broken_key.wav', volume: 1, loop: false } } });
    const oscBefore = oscCalls;
    engine.play('laser');
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(oscCalls, oscBefore + 1, 'Failed drop-in fetch should fall back to synth');

    engine.dispose();
  } finally {
    globalThis.fetch = origFetch;
    globalThis.window = origWindow;
  }
});
