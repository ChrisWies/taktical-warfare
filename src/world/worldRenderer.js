/**
 * TACTICAL WARFARE (v1.4-final) — Chunked 3D World & Instanced Entity Renderer
 * Source: docs/specs/02_SPEC_ARENA_WORLD_RENDERER.md §1, §2, §4 & §10
 * 16x16 chunked InstancedMesh, entitySolidPool, entityGlowPool, 1-Draw-Call Decal & Debris pools,
 * low-poly modular chassis (scout, hunter, aegis, mule), Frustum + cullDist culling, clean dispose().
 * Runs headless cleanly in Node.js (graceful fallback when WebGL2/canvas is unavailable).
 */

import * as THREE from 'three';
import {
  COLORBLIND_PALETTES,
  GRAPHICS_PRESETS,
  PERF_CONFIG,
  USER_SETTINGS_DEFAULTS,
  WRECK_DECAY_CONFIG,
} from '../config/balanceConfig.js';
import { assetLoader as defaultAssetLoader } from '../core/assetLoader.js';
import { TILE, TILE_PROPERTIES } from './arenaRegistry.js';
import { ATLAS_SLOTS, textureAtlas as defaultAtlas } from './textureAtlas.js';

const MAX_BOT_INSTANCES = 128;
const MAX_DROP_INSTANCES = 64;
const MAX_WRECK_INSTANCES = 64;
const MAX_DECAL_INSTANCES = 256;
const MAX_DEBRIS_INSTANCES = 384;
const MAX_TRACER_INSTANCES = 48;
const MAX_BEACON_INSTANCES = 32;
const MAX_DOME_INSTANCES = 8;

const ZERO_SCALE_MATRIX = new THREE.Matrix4().makeScale(0, 0, 0);

// Pre-allocated scratch math objects (zero per-frame GC allocation)
const _m4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _pos2 = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _scale = new THREE.Vector3();
const _color = new THREE.Color();
const _up = new THREE.Vector3(0, 1, 0);
const _frustum = new THREE.Frustum();
const _projScreen = new THREE.Matrix4();

function createAtlasBoxGeometry(w, h, d, atlas, slot) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  const { u0, v0, u1, v1 } = atlas.getTileUV(slot);
  for (let i = 0; i < uv.count; i += 1) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    uv.setXY(i, u0 + u * (u1 - u0), v0 + v * (v1 - v0));
  }
  uv.needsUpdate = true;
  return geo;
}

function createAtlasPlaneGeometry(w, h, atlas, slot) {
  const geo = new THREE.PlaneGeometry(w, h);
  geo.rotateX(-Math.PI / 2);
  const uv = geo.attributes.uv;
  const { u0, v0, u1, v1 } = atlas.getTileUV(slot);
  for (let i = 0; i < uv.count; i += 1) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    uv.setXY(i, u0 + u * (u1 - u0), v0 + v * (v1 - v0));
  }
  uv.needsUpdate = true;
  return geo;
}

function initInstancedColors(mesh, count, defaultHex = '#ffffff') {
  _color.set(defaultHex);
  for (let i = 0; i < count; i += 1) {
    mesh.setColorAt(i, _color);
    mesh.setMatrixAt(i, ZERO_SCALE_MATRIX);
  }
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

const CHASSIS_VISUALS = Object.freeze({
  scout: Object.freeze({ torsoW: 0.44, torsoH: 0.56, torsoD: 0.3, headS: 0.28, legH: 0.58, shoulderW: 0.0, tint: '#4b6577' }),
  hunter: Object.freeze({ torsoW: 0.54, torsoH: 0.66, torsoD: 0.36, headS: 0.32, legH: 0.62, shoulderW: 0.16, tint: '#4f5d6b' }),
  aegis: Object.freeze({ torsoW: 0.72, torsoH: 0.76, torsoD: 0.46, headS: 0.34, legH: 0.64, shoulderW: 0.24, tint: '#3f5161' }),
  mule: Object.freeze({ torsoW: 0.58, torsoH: 0.62, torsoD: 0.42, headS: 0.28, legH: 0.58, shoulderW: 0.0, tint: '#5a634b' }),
});

const ITEM_COLORS = Object.freeze({
  MEDKIT: '#00e676',
  AMMO_BOX: '#ffd600',
  SHIELD_WEAK: '#29b6f6',
  SHIELD_STRONG: '#00e5ff',
  FRAG_GRENADE: '#ff5252',
  UPLINK_BOOSTER: '#b388ff',
});

export function createWorldRenderer({
  atlas = defaultAtlas,
  loader = defaultAssetLoader,
} = {}) {
  let activeAtlas = atlas;
  let activeLoader = loader;
  let canvasEl = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let hasWebGL = false;

  // Lighting rig
  let hemiLight = null;
  let dirLight = null;
  let ambientLight = null;

  // Settings
  let presetId = USER_SETTINGS_DEFAULTS.graphics.preset;
  let cullDist = USER_SETTINGS_DEFAULTS.graphics.cullDist;
  let particleDensity = USER_SETTINGS_DEFAULTS.graphics.particleDensity;
  let shadowsEnabled = USER_SETTINGS_DEFAULTS.graphics.shadows;
  let bloomEnabled = USER_SETTINGS_DEFAULTS.graphics.bloom;
  let screenShakeScale = USER_SETTINGS_DEFAULTS.graphics.screenShake;
  let topDownMode = false;
  let palette = COLORBLIND_PALETTES.STANDARD;
  let unsubPalette = null;

  // Arena & 16x16 chunks
  let arena = null;
  const chunkSize = PERF_CONFIG.chunkSize;
  let chunkRoot = null;
  const chunks = new Map();
  let prototypeGeos = {};
  let solidAtlasMat = null;
  let windowGlassMat = null;
  let beaconMat = null;

  // Entity solid pools & glow pools
  let poolsRoot = null;
  const solidPool = {};
  const glowPool = {};
  const poolGeos = [];
  const poolMats = [];

  // Ring buffers for decals, debris, tracers, killcam
  const decals = new Array(MAX_DECAL_INSTANCES).fill(null);
  let decalCursor = 0;
  let decalsDirty = false;
  const debris = new Array(MAX_DEBRIS_INSTANCES).fill(null);
  let debrisCursor = 0;
  let activeDebrisCount = 0;
  const tracers = [];
  let killcamBeam = null;
  let ricochetPreviewLine = null;
  let ricochetPreviewPositions = null;
  let screenShakeTimer = 0;
  let screenShakeAmp = 0;
  let timeAccum = 0;
  let lampPositions = [];
  let beaconPositions = [];
  let activeBotsRef = [];
  let activeDropsRef = [];
  let activeWrecksRef = [];
  let activeDomesRef = [];
  let activeSlotTeam = 'TEAM_BLUE';
  let activeBotId = '';
  let renderStats = {
    drawCalls: 0,
    triangles: 0,
    visibleChunks: 0,
    totalChunks: 0,
    activeDecals: 0,
    activeDebris: 0,
    hasWebGL: false,
  };
  let disposed = false;

  function createWorldMaterials() {
    const preset = GRAPHICS_PRESETS[presetId] ?? GRAPHICS_PRESETS.standard;
    const albedo = activeAtlas.getAlbedoTexture();
    const isPbr = preset.material === 'MeshStandardMaterial';

    if (solidAtlasMat) solidAtlasMat.dispose();
    if (windowGlassMat) windowGlassMat.dispose();

    const common = { map: albedo };
    if (isPbr) {
      common.roughnessMap = activeAtlas.getRoughnessTexture() ?? undefined;
      common.normalMap = activeAtlas.getNormalTexture() ?? undefined;
      common.roughness = 0.85;
      common.metalness = 0.15;
      solidAtlasMat = new THREE.MeshStandardMaterial(common);
    } else {
      solidAtlasMat = new THREE.MeshLambertMaterial(common);
    }

    windowGlassMat = new THREE.MeshBasicMaterial({
      color: 0x7fd8ff,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }

  function buildPrototypeGeometries() {
    for (const g of Object.values(prototypeGeos)) g?.dispose?.();
    prototypeGeos = {
      floor: createAtlasPlaneGeometry(1, 1, activeAtlas, ATLAS_SLOTS.FLOOR),
      startZone: createAtlasPlaneGeometry(1, 1, activeAtlas, ATLAS_SLOTS.START_ZONE),
      extraction: createAtlasPlaneGeometry(1, 1, activeAtlas, ATLAS_SLOTS.EXTRACTION),
      resupply: createAtlasPlaneGeometry(1, 1, activeAtlas, ATLAS_SLOTS.RESUPPLY),
      ceiling: createAtlasBoxGeometry(1, 0.24, 1, activeAtlas, ATLAS_SLOTS.CEILING),
      wall: createAtlasBoxGeometry(1, 3.0, 1, activeAtlas, ATLAS_SLOTS.WALL),
      lowWall: createAtlasBoxGeometry(1, 1.05, 1, activeAtlas, ATLAS_SLOTS.LOW_WALL),
      sill: createAtlasBoxGeometry(1, 0.95, 1, activeAtlas, ATLAS_SLOTS.SILL),
      windowPane: new THREE.BoxGeometry(0.92, 1.95, 0.1),
      crate: createAtlasBoxGeometry(0.86, 1.1, 0.86, activeAtlas, ATLAS_SLOTS.CRATE),
      column: createAtlasBoxGeometry(0.76, 2.6, 0.76, activeAtlas, ATLAS_SLOTS.COLUMN_SPAWN),
      pedestal: createAtlasBoxGeometry(0.82, 1.2, 0.82, activeAtlas, ATLAS_SLOTS.PEDESTAL),
    };
  }

  function buildEntityPools() {
    if (poolsRoot) {
      scene.remove(poolsRoot);
    }
    for (const g of poolGeos) g.dispose();
    for (const m of poolMats) m.dispose();
    poolGeos.length = 0;
    poolMats.length = 0;

    poolsRoot = new THREE.Group();
    poolsRoot.name = 'tw_entity_pools';
    scene.add(poolsRoot);

    const makeSolidMat = () => {
      const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
      poolMats.push(m);
      return m;
    };
    const makeGlowMat = (opts = {}) => {
      const m = new THREE.MeshBasicMaterial({ color: 0xffffff, ...opts });
      poolMats.push(m);
      return m;
    };

    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const cylGeo = new THREE.CylinderGeometry(0.08, 0.08, 1, 6);
    cylGeo.rotateX(Math.PI / 2);
    const decalGeo = new THREE.PlaneGeometry(0.28, 0.28);
    const debrisGeo = new THREE.BoxGeometry(0.14, 0.14, 0.06);
    const domeGeo = new THREE.SphereGeometry(4.0, 24, 16);
    poolGeos.push(unitBox, cylGeo, decalGeo, debrisGeo, domeGeo);

    const solidMat = makeSolidMat();
    const glowMat = makeGlowMat();
    const tracerMat = makeGlowMat({ transparent: true, opacity: 0.9, depthWrite: false });
    const domeMat = makeGlowMat({
      color: 0xffffff,
      transparent: true,
      opacity: 0.22,
      wireframe: true,
      depthWrite: false,
    });
    const decalMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      side: THREE.DoubleSide,
    });
    poolMats.push(decalMat);
    const debrisMat = makeSolidMat();

    // Solid entity pools (low-poly modular assemblies)
    solidPool.torso = new THREE.InstancedMesh(unitBox, solidMat, MAX_BOT_INSTANCES);
    solidPool.head = new THREE.InstancedMesh(unitBox, solidMat, MAX_BOT_INSTANCES);
    solidPool.legs = new THREE.InstancedMesh(unitBox, solidMat, MAX_BOT_INSTANCES * 2);
    solidPool.weapon = new THREE.InstancedMesh(unitBox, solidMat, MAX_BOT_INSTANCES);
    solidPool.pauldron = new THREE.InstancedMesh(unitBox, solidMat, MAX_BOT_INSTANCES * 2);
    solidPool.aegisShield = new THREE.InstancedMesh(unitBox, solidMat, MAX_BOT_INSTANCES);
    solidPool.muleCargo = new THREE.InstancedMesh(unitBox, solidMat, MAX_BOT_INSTANCES);
    solidPool.drops = new THREE.InstancedMesh(unitBox, solidMat, MAX_DROP_INSTANCES);
    solidPool.wrecks = new THREE.InstancedMesh(unitBox, solidMat, MAX_WRECK_INSTANCES);

    for (const mesh of Object.values(solidPool)) {
      initInstancedColors(mesh, mesh.instanceMatrix.count);
      poolsRoot.add(mesh);
    }

    // Glow pool: visors, beacons, shields, tracers, domes
    glowPool.visors = new THREE.InstancedMesh(unitBox, glowMat, MAX_BOT_INSTANCES);
    glowPool.aegisGlow = new THREE.InstancedMesh(unitBox, makeGlowMat({ transparent: true, opacity: 0.45, depthWrite: false }), MAX_BOT_INSTANCES);
    glowPool.beacons = new THREE.InstancedMesh(unitBox, makeGlowMat({ transparent: true, opacity: 0.72, depthWrite: false }), MAX_BEACON_INSTANCES);
    glowPool.tracers = new THREE.InstancedMesh(cylGeo, tracerMat, MAX_TRACER_INSTANCES);
    glowPool.domes = new THREE.InstancedMesh(domeGeo, domeMat, MAX_DOME_INSTANCES);
    glowPool.starMarkers = new THREE.InstancedMesh(unitBox, glowMat, MAX_BOT_INSTANCES);

    for (const mesh of Object.values(glowPool)) {
      initInstancedColors(mesh, mesh.instanceMatrix.count);
      poolsRoot.add(mesh);
    }

    // 1-Draw-Call Decal Pool
    solidPool.decals = new THREE.InstancedMesh(decalGeo, decalMat, MAX_DECAL_INSTANCES);
    initInstancedColors(solidPool.decals, MAX_DECAL_INSTANCES, '#1a1a1a');
    poolsRoot.add(solidPool.decals);

    // 1-Draw-Call Debris / Glass-Shatter / Sparks Pool
    solidPool.debris = new THREE.InstancedMesh(debrisGeo, debrisMat, MAX_DEBRIS_INSTANCES);
    initInstancedColors(solidPool.debris, MAX_DEBRIS_INSTANCES, '#8fd8ff');
    poolsRoot.add(solidPool.debris);

    // Ricochet preview polyline (up to 4 points = 3 bounces)
    ricochetPreviewPositions = new Float32Array(12);
    const previewGeo = new THREE.BufferGeometry();
    previewGeo.setAttribute('position', new THREE.BufferAttribute(ricochetPreviewPositions, 3));
    previewGeo.setDrawRange(0, 0);
    const previewMat = new THREE.LineBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.85 });
    poolGeos.push(previewGeo);
    poolMats.push(previewMat);
    ricochetPreviewLine = new THREE.Line(previewGeo, previewMat);
    ricochetPreviewLine.frustumCulled = false;
    poolsRoot.add(ricochetPreviewLine);
  }

  function chunkKey(cx, cz) {
    return `${cx}_${cz}`;
  }

  function disposeChunk(chunk) {
    if (!chunk) return;
    for (const mesh of chunk.meshes) {
      chunk.group.remove(mesh);
      mesh.dispose?.();
    }
    chunkRoot?.remove(chunk.group);
  }

  function rebuildChunk(cx, cz) {
    if (!arena || !chunkRoot) return;
    const key = chunkKey(cx, cz);
    const existing = chunks.get(key);
    if (existing) disposeChunk(existing);

    const x0 = cx * chunkSize;
    const z0 = cz * chunkSize;
    const x1 = Math.min(arena.width, x0 + chunkSize);
    const z1 = Math.min(arena.height, z0 + chunkSize);

    const buckets = {
      floor: [],
      startZone: [],
      extraction: [],
      resupply: [],
      ceiling: [],
      wall: [],
      lowWall: [],
      sill: [],
      windowPane: [],
      crate: [],
      column: [],
      pedestal: [],
    };

    for (let z = z0; z < z1; z += 1) {
      for (let x = x0; x < x1; x += 1) {
        const t = arena.grid[z][x];
        const hasCeil = arena.ceilingMask?.[z]?.[x] === 1 || t === TILE.CEILING;
        if (hasCeil) buckets.ceiling.push([x + 0.5, 3.0, z + 0.5]);

        if (t === TILE.START_ZONE) buckets.startZone.push([x + 0.5, 0.004, z + 0.5]);
        else if (t === TILE.EXTRACTION) buckets.extraction.push([x + 0.5, 0.006, z + 0.5]);
        else if (t === TILE.RESUPPLY) buckets.resupply.push([x + 0.5, 0.006, z + 0.5]);
        else buckets.floor.push([x + 0.5, 0, z + 0.5]);

        if (t === TILE.WALL || t === TILE.HIGH_WALL || t === TILE.BREACH_WALL || t === TILE.CORE_WALL) {
          buckets.wall.push([x + 0.5, 1.5, z + 0.5]);
        } else if (t === TILE.LOW_WALL) {
          buckets.lowWall.push([x + 0.5, 0.525, z + 0.5]);
        } else if (t === TILE.SILL) {
          buckets.sill.push([x + 0.5, 0.475, z + 0.5]);
        } else if (t === TILE.WINDOW) {
          buckets.sill.push([x + 0.5, 0.475, z + 0.5]);
          const leftWall = x > 0 && (arena.grid[z][x - 1] === TILE.WALL || arena.grid[z][x - 1] === TILE.WINDOW || arena.grid[z][x - 1] === TILE.SILL);
          buckets.windowPane.push([x + 0.5, 1.925, z + 0.5, leftWall ? 0 : Math.PI / 2]);
        } else if (t === TILE.CRATE) {
          buckets.crate.push([x + 0.5, 0.55, z + 0.5]);
        } else if (t === TILE.COLUMN_SPAWN) {
          buckets.column.push([x + 0.5, 1.3, z + 0.5]);
        } else if (t === TILE.PEDESTAL) {
          buckets.pedestal.push([x + 0.5, 0.6, z + 0.5]);
        }
      }
    }

    const group = new THREE.Group();
    group.name = `tw_chunk_${key}`;
    const meshes = [];
    const ceilingMeshes = [];

    for (const [bName, items] of Object.entries(buckets)) {
      if (items.length === 0) continue;
      const mat = bName === 'windowPane' ? windowGlassMat : solidAtlasMat;
      const mesh = new THREE.InstancedMesh(prototypeGeos[bName], mat, items.length);
      mesh.frustumCulled = false;
      for (let i = 0; i < items.length; i += 1) {
        const entry = items[i];
        _pos.set(entry[0], entry[1], entry[2]);
        if (bName === 'windowPane') {
          _euler.set(0, entry[3], 0);
          _quat.setFromEuler(_euler);
        } else {
          _quat.identity();
        }
        _scale.set(1, 1, 1);
        _m4.compose(_pos, _quat, _scale);
        mesh.setMatrixAt(i, _m4);
      }
      mesh.instanceMatrix.needsUpdate = true;
      group.add(mesh);
      meshes.push(mesh);
      if (bName === 'ceiling') {
        mesh.visible = !topDownMode;
        ceilingMeshes.push(mesh);
      }
    }

    const centerX = (x0 + x1) * 0.5;
    const centerZ = (z0 + z1) * 0.5;
    const radius = Math.hypot((x1 - x0) * 0.5, (z1 - z0) * 0.5, 1.6);
    chunkRoot.add(group);
    chunks.set(key, {
      cx,
      cz,
      group,
      meshes,
      ceilingMeshes,
      sphere: new THREE.Sphere(new THREE.Vector3(centerX, 1.5, centerZ), radius),
      radius,
    });
  }

  function rebuildStaticBeacons() {
    lampPositions = [];
    beaconPositions = [];
    if (!arena) return;
    for (let z = 0; z < arena.height; z += 1) {
      for (let x = 0; x < arena.width; x += 1) {
        const t = arena.grid[z][x];
        if (t === TILE.PEDESTAL) {
          beaconPositions.push({ x: x + 0.5, y: 1.55, z: z + 0.5, s: [0.26, 0.26, 0.26], color: '#ffd600', pulse: true });
        } else if (t === TILE.RESUPPLY) {
          beaconPositions.push({ x: x + 0.5, y: 0.4, z: z + 0.5, s: [0.32, 0.08, 0.32], color: '#00e676', pulse: true });
        }
      }
    }
    if (arena.extractionPoint) {
      beaconPositions.push({
        x: arena.extractionPoint.x,
        y: 1.6,
        z: arena.extractionPoint.z,
        s: [0.35, 3.0, 0.35],
        color: '#00e676',
        pulse: true,
      });
    }
    // Sample ceiling lamps (every 5m inside bunker)
    for (let z = 2; z < arena.height; z += 5) {
      for (let x = 2; x < arena.width; x += 5) {
        if (arena.ceilingMask?.[z]?.[x] === 1 || arena.grid[z][x] === TILE.CEILING) {
          lampPositions.push({ x: x + 0.5, y: 2.82, z: z + 0.5 });
        }
      }
    }
  }

  function loadArena(nextArena) {
    arena = nextArena;
    if (!scene) return;
    if (arena.season && arena.season !== activeAtlas.getSeasonId()) {
      activeAtlas.rebuild({ season: arena.season });
    }
    const pal = activeAtlas.getSeasonPalette();
    scene.background = new THREE.Color(pal.skyBottom);
    scene.fog = new THREE.FogExp2(pal.fog, 0.014);
    if (hemiLight) {
      hemiLight.color.set(pal.skyTop);
      hemiLight.groundColor.set(pal.floor);
    }

    for (const ch of chunks.values()) disposeChunk(ch);
    chunks.clear();
    if (!chunkRoot) {
      chunkRoot = new THREE.Group();
      chunkRoot.name = 'tw_chunks';
      scene.add(chunkRoot);
    }

    createWorldMaterials();
    buildPrototypeGeometries();

    const cxCount = Math.ceil(arena.width / chunkSize);
    const czCount = Math.ceil(arena.height / chunkSize);
    for (let cz = 0; cz < czCount; cz += 1) {
      for (let cx = 0; cx < cxCount; cx += 1) {
        rebuildChunk(cx, cz);
      }
    }
    renderStats.totalChunks = chunks.size;
    rebuildStaticBeacons();
    // Reset decals/debris for fresh arena
    decals.fill(null);
    debris.fill(null);
    tracers.length = 0;
    killcamBeam = null;
    if (solidPool.decals) {
      initInstancedColors(solidPool.decals, MAX_DECAL_INSTANCES, '#1a1a1a');
      decalsDirty = false;
    }
  }

  function updateTile(gx, gz, tileId) {
    if (!arena) return;
    if (gz < 0 || gz >= arena.height || gx < 0 || gx >= arena.width) return;
    arena.grid[gz][gx] = tileId;
    const cx = Math.floor(gx / chunkSize);
    const cz = Math.floor(gz / chunkSize);
    rebuildChunk(cx, cz);
    if (tileId === TILE.RESUPPLY || tileId === TILE.FLOOR) {
      rebuildStaticBeacons();
    }
  }

  function setTopDownMode(flag) {
    topDownMode = Boolean(flag);
    for (const chunk of chunks.values()) {
      for (const m of chunk.ceilingMeshes) m.visible = !topDownMode;
    }
  }

  function spawnDecal({ x, y, z, nx = 0, ny = 0, nz = 1, color = '#121212', scale = 1.0 }) {
    decals[decalCursor] = { x: x + nx * 0.015, y: y + ny * 0.015, z: z + nz * 0.015, nx, ny, nz, color, scale };
    decalCursor = (decalCursor + 1) % MAX_DECAL_INSTANCES;
    decalsDirty = true;
  }

  function spawnDebrisBurst({
    x,
    y,
    z,
    count = 10,
    color = '#8fd8ff',
    speed = 4.2,
    size = 1.0,
    fallSec = 1.5,
    sinkAfterSec = WRECK_DECAY_CONFIG.small.sinkAfterSec,
    isGlass = false,
  }) {
    const density = Math.max(0.25, particleDensity);
    const finalCount = Math.max(1, Math.round(count * density));
    for (let i = 0; i < finalCount; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.65) * speed;
      debris[debrisCursor] = {
        x: x + (Math.random() - 0.5) * 0.45,
        y: y + (Math.random() - 0.5) * (isGlass ? 1.2 : 0.4),
        z: z + (Math.random() - 0.5) * 0.45,
        vx: Math.cos(angle) * spd,
        vy: 1.5 + Math.random() * speed * 0.65,
        vz: Math.sin(angle) * spd,
        rx: Math.random() * 6,
        ry: Math.random() * 6,
        rvx: (Math.random() - 0.5) * 10,
        rvy: (Math.random() - 0.5) * 10,
        size: size * (isGlass ? 0.8 + Math.random() * 0.7 : 0.9 + Math.random() * 0.6),
        color,
        age: 0,
        fallSec,
        sinkAfterSec,
      };
      debrisCursor = (debrisCursor + 1) % MAX_DEBRIS_INSTANCES;
    }
  }

  function spawnWindowShatter(gx, gz) {
    const shardCount = 18 + Math.floor(Math.random() * 9); // 18–26 shards
    spawnDebrisBurst({
      x: gx + 0.5,
      y: 1.85,
      z: gz + 0.5,
      count: shardCount,
      color: '#8ce6ff',
      speed: 4.5,
      size: 1.1,
      isGlass: true,
    });
    return shardCount;
  }

  function spawnWreckDebris(x, y, z, color = '#4d5b68') {
    const pieces = WRECK_DECAY_CONFIG.small.debrisCountRange[0] +
      Math.floor(Math.random() * (WRECK_DECAY_CONFIG.small.debrisCountRange[1] - WRECK_DECAY_CONFIG.small.debrisCountRange[0] + 1));
    spawnDebrisBurst({
      x,
      y: y + 0.9,
      z,
      count: pieces,
      color,
      speed: 4.8,
      size: 1.9,
      fallSec: WRECK_DECAY_CONFIG.small.fallSec,
      sinkAfterSec: WRECK_DECAY_CONFIG.small.sinkAfterSec,
    });
  }

  function spawnTracer(from, to, color = '#ffd600', ttl = 0.09, thickness = 0.45) {
    if (tracers.length >= MAX_TRACER_INSTANCES) tracers.shift();
    tracers.push({ from: { ...from }, to: { ...to }, color, ttl, maxTtl: ttl, thickness });
  }

  function spawnKillcamBeam(from, to, ttl = 2.5) {
    killcamBeam = { from: { ...from }, to: { ...to }, ttl };
  }

  function setRicochetPreview(points) {
    if (!ricochetPreviewLine || !ricochetPreviewPositions) return;
    if (!Array.isArray(points) || points.length < 2) {
      ricochetPreviewLine.geometry.setDrawRange(0, 0);
      return;
    }
    const count = Math.min(4, points.length);
    for (let i = 0; i < count; i += 1) {
      ricochetPreviewPositions[i * 3] = points[i].x;
      ricochetPreviewPositions[i * 3 + 1] = points[i].y;
      ricochetPreviewPositions[i * 3 + 2] = points[i].z;
    }
    ricochetPreviewLine.geometry.attributes.position.needsUpdate = true;
    ricochetPreviewLine.geometry.setDrawRange(0, count);
  }

  function triggerScreenShake(amp = 0.14, duration = 0.18) {
    if (screenShakeScale <= 0) return;
    screenShakeAmp = Math.max(screenShakeAmp, amp * screenShakeScale);
    screenShakeTimer = Math.max(screenShakeTimer, duration);
  }

  function setSceneEntities({ bots = [], drops = [], wrecks = [], domes = [], localBotId = '', localTeam = 'TEAM_BLUE' } = {}) {
    activeBotsRef = bots;
    activeDropsRef = drops;
    activeWrecksRef = wrecks;
    activeDomesRef = domes;
    activeBotId = localBotId;
    activeSlotTeam = localTeam;
  }

  function getTeamColor(teamId) {
    if (teamId === 'TEAM_BLUE') return palette.TEAM_BLUE;
    if (teamId === 'TEAM_RED') return palette.TEAM_RED;
    if (teamId === 'TEAM_GOLD') return palette.TEAM_GOLD;
    return '#ff9100';
  }

  function syncPools(dt) {
    if (!poolsRoot) return;
    timeAccum += dt;

    // 1. Bots (modular low-poly chassis)
    let torsoIdx = 0;
    let headIdx = 0;
    let legIdx = 0;
    let wpnIdx = 0;
    let pauldronIdx = 0;
    let aegisIdx = 0;
    let aegisGlowIdx = 0;
    let muleIdx = 0;
    let visorIdx = 0;
    let starIdx = 0;

    for (let i = 0; i < activeBotsRef.length && torsoIdx < MAX_BOT_INSTANCES; i += 1) {
      const bot = activeBotsRef[i];
      if (!bot || bot.hp <= 0) continue;
      // Hide local active bot body in first-person Ego mode (keep visible in Top-Down)
      if (bot.id === activeBotId && !topDownMode) continue;

      const vis = CHASSIS_VISUALS[bot.chassisId] ?? CHASSIS_VISUALS.hunter;
      const teamHex = getTeamColor(bot.team);
      const bx = bot.x;
      const by = bot.y ?? 0;
      const bz = bot.z;
      const yaw = bot.yaw ?? 0;
      const fwdX = -Math.sin(yaw);
      const fwdZ = -Math.cos(yaw);
      const rightX = Math.cos(yaw);
      const rightZ = -Math.sin(yaw);
      const walkSwing = Math.sin(bot.walkPhase ?? 0) * (bot.isMoving ? 0.35 : 0);
      const recoil = Math.min(0.18, bot.recoilOffset ?? 0);
      const flash = (bot.hitFlashTimer ?? 0) > 0;
      const bodyColor = flash ? '#ff5555' : (bot.camoColor ?? vis.tint);

      _euler.set(0, yaw, 0);
      _quat.setFromEuler(_euler);

      // Torso
      _pos.set(bx, by + vis.legH + vis.torsoH * 0.5, bz);
      _scale.set(vis.torsoW, vis.torsoH, vis.torsoD);
      _m4.compose(_pos, _quat, _scale);
      solidPool.torso.setMatrixAt(torsoIdx, _m4);
      _color.set(bodyColor);
      solidPool.torso.setColorAt(torsoIdx, _color);
      torsoIdx += 1;

      // Head
      _pos.set(bx, by + vis.legH + vis.torsoH + vis.headS * 0.52, bz);
      _scale.set(vis.headS, vis.headS * 0.88, vis.headS);
      _m4.compose(_pos, _quat, _scale);
      solidPool.head.setMatrixAt(headIdx, _m4);
      solidPool.head.setColorAt(headIdx, _color);
      headIdx += 1;

      // Team Emissive Visor
      _pos.set(
        bx + fwdX * (vis.headS * 0.52),
        by + vis.legH + vis.torsoH + vis.headS * 0.52,
        bz + fwdZ * (vis.headS * 0.52),
      );
      _scale.set(vis.headS * 0.92, vis.headS * 0.24, 0.06);
      _m4.compose(_pos, _quat, _scale);
      glowPool.visors.setMatrixAt(visorIdx, _m4);
      _color.set(bot.markedTimer > 0 ? '#ffd600' : teamHex);
      glowPool.visors.setColorAt(visorIdx, _color);
      visorIdx += 1;

      // Marked / Veteran overhead pip
      if (bot.markedTimer > 0 || (bot.veteranRank ?? 0) > 0) {
        _pos.set(bx, by + vis.legH + vis.torsoH + vis.headS + 0.34, bz);
        _scale.set(0.16, 0.16, 0.16);
        _m4.compose(_pos, _quat, _scale);
        glowPool.starMarkers.setMatrixAt(starIdx, _m4);
        _color.set(bot.markedTimer > 0 ? '#ff3d00' : '#ffd600');
        glowPool.starMarkers.setColorAt(starIdx, _color);
        starIdx += 1;
      }

      // Legs (2x with pendulum walk swing)
      for (const side of [-1, 1]) {
        const legOff = vis.torsoW * 0.28 * side;
        _euler.set(side * walkSwing, yaw, 0);
        _quat.setFromEuler(_euler);
        _pos.set(bx + rightX * legOff, by + vis.legH * 0.5, bz + rightZ * legOff);
        _scale.set(0.15, vis.legH, 0.16);
        _m4.compose(_pos, _quat, _scale);
        solidPool.legs.setMatrixAt(legIdx, _m4);
        _color.set('#2b333c');
        solidPool.legs.setColorAt(legIdx, _color);
        legIdx += 1;
      }

      _euler.set(0, yaw, 0);
      _quat.setFromEuler(_euler);

      // Weapon barrel with recoil kick
      _pos.set(
        bx + rightX * (vis.torsoW * 0.44) + fwdX * (0.34 - recoil),
        by + vis.legH + vis.torsoH * 0.56,
        bz + rightZ * (vis.torsoW * 0.44) + fwdZ * (0.34 - recoil),
      );
      _scale.set(0.1, 0.12, 0.62);
      _m4.compose(_pos, _quat, _scale);
      solidPool.weapon.setMatrixAt(wpnIdx, _m4);
      _color.set('#1f262e');
      solidPool.weapon.setColorAt(wpnIdx, _color);
      wpnIdx += 1;

      // Shoulder pauldrons for hunter/aegis
      if (vis.shoulderW > 0 && pauldronIdx + 1 < MAX_BOT_INSTANCES * 2) {
        for (const side of [-1, 1]) {
          _pos.set(
            bx + rightX * (vis.torsoW * 0.56 * side),
            by + vis.legH + vis.torsoH * 0.86,
            bz + rightZ * (vis.torsoW * 0.56 * side),
          );
          _scale.set(vis.shoulderW, 0.2, vis.torsoD * 0.9);
          _m4.compose(_pos, _quat, _scale);
          solidPool.pauldron.setMatrixAt(pauldronIdx, _m4);
          _color.set(teamHex);
          solidPool.pauldron.setColorAt(pauldronIdx, _color);
          pauldronIdx += 1;
        }
      }

      // Aegis tilted 110° front energy shield
      if (bot.chassisId === 'aegis') {
        _euler.set(0.12, yaw, 0);
        _quat.setFromEuler(_euler);
        _pos.set(bx + fwdX * 0.54, by + vis.legH + vis.torsoH * 0.45, bz + fwdZ * 0.54);
        _scale.set(0.95, 1.15, 0.08);
        _m4.compose(_pos, _quat, _scale);
        solidPool.aegisShield.setMatrixAt(aegisIdx, _m4);
        _color.set('#263847');
        solidPool.aegisShield.setColorAt(aegisIdx, _color);
        aegisIdx += 1;

        if (bot.aegisShieldActive !== false) {
          _scale.set(1.06, 1.24, 0.04);
          _m4.compose(_pos, _quat, _scale);
          glowPool.aegisGlow.setMatrixAt(aegisGlowIdx, _m4);
          _color.set(bot.team === activeSlotTeam ? palette.DOME_ALLY : palette.DOME_ENEMY);
          glowPool.aegisGlow.setColorAt(aegisGlowIdx, _color);
          aegisGlowIdx += 1;
        }
      }

      // Mule rear ammo cargo container
      if (bot.chassisId === 'mule') {
        _euler.set(0, yaw, 0);
        _quat.setFromEuler(_euler);
        _pos.set(bx - fwdX * 0.42, by + vis.legH + vis.torsoH * 0.52, bz - fwdZ * 0.42);
        _scale.set(0.56, 0.52, 0.44);
        _m4.compose(_pos, _quat, _scale);
        solidPool.muleCargo.setMatrixAt(muleIdx, _m4);
        _color.set('#d4a62a');
        solidPool.muleCargo.setColorAt(muleIdx, _color);
        muleIdx += 1;
      }

      // Low HP sparks (<30% HP)
      if (bot.maxHp > 0 && bot.hp / bot.maxHp < PERF_CONFIG.lowHpSparksRatio && Math.random() < dt * 8) {
        spawnDebrisBurst({ x: bx, y: by + 1.0, z: bz, count: 1, color: '#ffab00', speed: 2.2, size: 0.55, sinkAfterSec: 0.8 });
      }
    }

    solidPool.torso.count = torsoIdx;
    solidPool.head.count = headIdx;
    solidPool.legs.count = legIdx;
    solidPool.weapon.count = wpnIdx;
    solidPool.pauldron.count = pauldronIdx;
    solidPool.aegisShield.count = aegisIdx;
    solidPool.muleCargo.count = muleIdx;
    glowPool.visors.count = visorIdx;
    glowPool.aegisGlow.count = aegisGlowIdx;
    glowPool.starMarkers.count = starIdx;

    for (const m of [
      solidPool.torso, solidPool.head, solidPool.legs, solidPool.weapon,
      solidPool.pauldron, solidPool.aegisShield, solidPool.muleCargo,
      glowPool.visors, glowPool.aegisGlow, glowPool.starMarkers,
    ]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }

    // 2. Drops (5 Basis-Items bobbing pickups)
    let dropIdx = 0;
    for (let i = 0; i < activeDropsRef.length && dropIdx < MAX_DROP_INSTANCES; i += 1) {
      const d = activeDropsRef[i];
      if (!d || d.collected) continue;
      _pos.set(d.x, 0.36 + Math.sin(timeAccum * 3.0 + i) * 0.08, d.z);
      _euler.set(0, timeAccum * 1.6 + i, 0);
      _quat.setFromEuler(_euler);
      _scale.set(0.42, 0.3, 0.42);
      _m4.compose(_pos, _quat, _scale);
      solidPool.drops.setMatrixAt(dropIdx, _m4);
      _color.set(ITEM_COLORS[d.itemId] ?? '#ffd600');
      solidPool.drops.setColorAt(dropIdx, _color);
      dropIdx += 1;
    }
    solidPool.drops.count = dropIdx;
    solidPool.drops.instanceMatrix.needsUpdate = true;
    if (solidPool.drops.instanceColor) solidPool.drops.instanceColor.needsUpdate = true;

    // 3. Wrecks (sink after 8.0s)
    let wreckIdx = 0;
    for (let i = 0; i < activeWrecksRef.length && wreckIdx < MAX_WRECK_INSTANCES; i += 1) {
      const w = activeWrecksRef[i];
      if (!w) continue;
      const age = w.age ?? 0;
      const sinkStart = WRECK_DECAY_CONFIG.small.sinkAfterSec;
      const sinkOffset = age > sinkStart ? Math.min(1.0, (age - sinkStart) * 0.35) : 0;
      if (sinkOffset >= 1.0) continue;
      _pos.set(w.x, 0.28 - sinkOffset * 0.6, w.z);
      _euler.set(0.35, w.yaw ?? 0, 0.2);
      _quat.setFromEuler(_euler);
      _scale.set(0.68, 0.36, 0.56);
      _m4.compose(_pos, _quat, _scale);
      solidPool.wrecks.setMatrixAt(wreckIdx, _m4);
      _color.set('#2c3238');
      solidPool.wrecks.setColorAt(wreckIdx, _color);
      wreckIdx += 1;
    }
    solidPool.wrecks.count = wreckIdx;
    solidPool.wrecks.instanceMatrix.needsUpdate = true;
    if (solidPool.wrecks.instanceColor) solidPool.wrecks.instanceColor.needsUpdate = true;

    // 4. Beacons & flickering ceiling lamps
    let bIdx = 0;
    for (const bp of beaconPositions) {
      if (bIdx >= MAX_BEACON_INSTANCES) break;
      const pulse = bp.pulse ? 0.85 + Math.sin(timeAccum * 3.5) * 0.15 : 1.0;
      _pos.set(bp.x, bp.y, bp.z);
      _quat.identity();
      _scale.set(bp.s[0] * pulse, bp.s[1], bp.s[2] * pulse);
      _m4.compose(_pos, _quat, _scale);
      glowPool.beacons.setMatrixAt(bIdx, _m4);
      _color.set(bp.color);
      glowPool.beacons.setColorAt(bIdx, _color);
      bIdx += 1;
    }
    for (const lp of lampPositions) {
      if (bIdx >= MAX_BEACON_INSTANCES) break;
      const flicker = 0.78 + Math.sin(timeAccum * 13.0 + lp.x * 2.1) * 0.12;
      _pos.set(lp.x, lp.y, lp.z);
      _quat.identity();
      _scale.set(0.6 * flicker, 0.08, 0.22);
      _m4.compose(_pos, _quat, _scale);
      glowPool.beacons.setMatrixAt(bIdx, _m4);
      _color.set('#ffe9a8');
      glowPool.beacons.setColorAt(bIdx, _color);
      bIdx += 1;
    }
    glowPool.beacons.count = bIdx;
    glowPool.beacons.instanceMatrix.needsUpdate = true;
    if (glowPool.beacons.instanceColor) glowPool.beacons.instanceColor.needsUpdate = true;

    // 5. DOME_SHIELD analytical visuals (SphereGeometry 4.0m)
    let dIdx = 0;
    for (const dome of activeDomesRef) {
      if (!dome || dome.active === false || dIdx >= MAX_DOME_INSTANCES) continue;
      const sc = (dome.radius ?? 4.0) / 4.0;
      _pos.set(dome.x, dome.y ?? 0, dome.z);
      _quat.identity();
      _scale.set(sc, sc, sc);
      _m4.compose(_pos, _quat, _scale);
      glowPool.domes.setMatrixAt(dIdx, _m4);
      _color.set(dome.team === activeSlotTeam ? palette.DOME_ALLY : palette.DOME_ENEMY);
      glowPool.domes.setColorAt(dIdx, _color);
      dIdx += 1;
    }
    glowPool.domes.count = dIdx;
    glowPool.domes.instanceMatrix.needsUpdate = true;
    if (glowPool.domes.instanceColor) glowPool.domes.instanceColor.needsUpdate = true;

    // 6. Tracers + Killcam Beam
    let tIdx = 0;
    for (let i = tracers.length - 1; i >= 0; i -= 1) {
      const tr = tracers[i];
      tr.ttl -= dt;
      if (tr.ttl <= 0) {
        tracers.splice(i, 1);
        continue;
      }
      if (tIdx >= MAX_TRACER_INSTANCES) continue;
      _pos.set(tr.from.x, tr.from.y, tr.from.z);
      _pos2.set(tr.to.x, tr.to.y, tr.to.z);
      const len = Math.max(0.05, _pos.distanceTo(_pos2));
      _dir.subVectors(_pos2, _pos).normalize();
      _pos.add(_pos2).multiplyScalar(0.5);
      _quat.setFromUnitVectors(new THREE.Vector3(0, 0, 1), _dir);
      _scale.set(tr.thickness, tr.thickness, len);
      _m4.compose(_pos, _quat, _scale);
      glowPool.tracers.setMatrixAt(tIdx, _m4);
      _color.set(tr.color);
      glowPool.tracers.setColorAt(tIdx, _color);
      tIdx += 1;
    }
    if (killcamBeam) {
      killcamBeam.ttl -= dt;
      if (killcamBeam.ttl <= 0) {
        killcamBeam = null;
      } else if (tIdx < MAX_TRACER_INSTANCES) {
        _pos.set(killcamBeam.from.x, killcamBeam.from.y, killcamBeam.from.z);
        _pos2.set(killcamBeam.to.x, killcamBeam.to.y, killcamBeam.to.z);
        const len = Math.max(0.1, _pos.distanceTo(_pos2));
        _dir.subVectors(_pos2, _pos).normalize();
        _pos.add(_pos2).multiplyScalar(0.5);
        _quat.setFromUnitVectors(new THREE.Vector3(0, 0, 1), _dir);
        _scale.set(1.2, 1.2, len);
        _m4.compose(_pos, _quat, _scale);
        glowPool.tracers.setMatrixAt(tIdx, _m4);
        _color.set('#ff1744');
        glowPool.tracers.setColorAt(tIdx, _color);
        tIdx += 1;
      }
    }
    glowPool.tracers.count = tIdx;
    glowPool.tracers.instanceMatrix.needsUpdate = true;
    if (glowPool.tracers.instanceColor) glowPool.tracers.instanceColor.needsUpdate = true;

    // 7. 1-Draw-Call Decals
    if (decalsDirty) {
      let decCount = 0;
      for (let i = 0; i < MAX_DECAL_INSTANCES; i += 1) {
        const dc = decals[i];
        if (!dc) continue;
        _pos.set(dc.x, dc.y, dc.z);
        _dir.set(dc.nx, dc.ny, dc.nz).normalize();
        _quat.setFromUnitVectors(new THREE.Vector3(0, 0, 1), _dir);
        _scale.set(dc.scale, dc.scale, 1);
        _m4.compose(_pos, _quat, _scale);
        solidPool.decals.setMatrixAt(decCount, _m4);
        _color.set(dc.color);
        solidPool.decals.setColorAt(decCount, _color);
        decCount += 1;
      }
      solidPool.decals.count = decCount;
      solidPool.decals.instanceMatrix.needsUpdate = true;
      if (solidPool.decals.instanceColor) solidPool.decals.instanceColor.needsUpdate = true;
      renderStats.activeDecals = decCount;
      decalsDirty = false;
    }

    // 8. 1-Draw-Call Debris / Shatter / Sparks
    let debIdx = 0;
    for (let i = 0; i < MAX_DEBRIS_INSTANCES; i += 1) {
      const p = debris[i];
      if (!p) continue;
      p.age += dt;
      if (p.age > p.sinkAfterSec + 2.0) {
        debris[i] = null;
        continue;
      }
      if (p.age < p.fallSec || p.y > 0.05) {
        p.vy -= 14.5 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.rx += p.rvx * dt;
        p.ry += p.rvy * dt;
        if (p.y < 0.04) {
          p.y = 0.04;
          p.vy = -p.vy * 0.25;
          p.vx *= 0.6;
          p.vz *= 0.6;
        }
      }
      const sink = p.age > p.sinkAfterSec ? Math.min(0.4, (p.age - p.sinkAfterSec) * 0.2) : 0;
      _pos.set(p.x, p.y - sink, p.z);
      _euler.set(p.rx, p.ry, 0);
      _quat.setFromEuler(_euler);
      _scale.set(p.size, p.size, p.size);
      _m4.compose(_pos, _quat, _scale);
      solidPool.debris.setMatrixAt(debIdx, _m4);
      _color.set(p.color);
      solidPool.debris.setColorAt(debIdx, _color);
      debIdx += 1;
    }
    solidPool.debris.count = debIdx;
    solidPool.debris.instanceMatrix.needsUpdate = true;
    if (solidPool.debris.instanceColor) solidPool.debris.instanceColor.needsUpdate = true;
    activeDebrisCount = debIdx;
    renderStats.activeDebris = debIdx;
  }

  function updateChunkCulling() {
    if (!camera || chunks.size === 0) return;
    camera.updateMatrixWorld();
    _projScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_projScreen);

    let vis = 0;
    const camPos = camera.position;
    for (const chunk of chunks.values()) {
      const dist = camPos.distanceTo(chunk.sphere.center);
      const inRange = dist <= cullDist + chunk.radius;
      const inFrustum = inRange && _frustum.intersectsSphere(chunk.sphere);
      chunk.group.visible = inFrustum;
      if (inFrustum) vis += 1;
    }
    renderStats.visibleChunks = vis;
    renderStats.totalChunks = chunks.size;
  }

  function setCameraTransform(x, y, z, yaw, pitch) {
    if (!camera) return;
    let sx = 0;
    let sy = 0;
    if (screenShakeTimer > 0) {
      sx = (Math.random() - 0.5) * screenShakeAmp * 2;
      sy = (Math.random() - 0.5) * screenShakeAmp * 2;
    }
    camera.position.set(x + sx, y + sy, z);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = yaw;
    camera.rotation.x = pitch;
    camera.rotation.z = 0;
  }

  function setGraphicsOptions(opts = {}) {
    let rebuildTex = false;
    if (opts.preset && opts.preset in GRAPHICS_PRESETS && opts.preset !== presetId) {
      presetId = opts.preset;
      cullDist = GRAPHICS_PRESETS[presetId].cullDist;
      rebuildTex = true;
    }
    if (typeof opts.cullDist === 'number') cullDist = Math.max(40, Math.min(110, opts.cullDist));
    if (typeof opts.particleDensity === 'number') particleDensity = Math.max(0.25, Math.min(1.0, opts.particleDensity));
    if (typeof opts.shadows === 'boolean') shadowsEnabled = opts.shadows;
    if (typeof opts.bloom === 'boolean') bloomEnabled = opts.bloom;
    if (typeof opts.screenShake === 'number') screenShakeScale = Math.max(0, Math.min(1.0, opts.screenShake));
    if (opts.colorblind && opts.colorblind in COLORBLIND_PALETTES) {
      palette = activeAtlas.applyColorblindPalette(opts.colorblind);
    }
    if (renderer) {
      const preset = GRAPHICS_PRESETS[presetId] ?? GRAPHICS_PRESETS.standard;
      const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
      renderer.setPixelRatio(Math.min(dpr, preset.maxPixelRatio));
      renderer.shadowMap.enabled = Boolean(shadowsEnabled && preset.shadows);
    }
    if (rebuildTex && arena) {
      activeAtlas.rebuild({ preset: presetId });
      loadArena(arena);
    }
  }

  function handleResize() {
    if (!renderer || !camera || !canvasEl) return;
    const w = Math.max(1, canvasEl.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1280));
    const h = Math.max(1, canvasEl.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 720));
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }

  function init(ctx = {}) {
    if (ctx.atlas) activeAtlas = ctx.atlas;
    if (ctx.assetLoader) activeLoader = ctx.assetLoader;
    if (ctx.canvas) canvasEl = ctx.canvas;
    if (ctx.preset && ctx.preset in GRAPHICS_PRESETS) presetId = ctx.preset;
    cullDist = GRAPHICS_PRESETS[presetId]?.cullDist ?? 70;
    palette = activeAtlas.getActivePalette?.() ?? COLORBLIND_PALETTES.STANDARD;
    unsubPalette = activeAtlas.onPaletteChange?.((pal) => {
      palette = pal;
    });

    scene = new THREE.Scene();
    scene.background = new THREE.Color('#141922');
    scene.fog = new THREE.FogExp2('#0f1620', 0.014);

    const w = canvasEl?.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1280);
    const h = canvasEl?.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 720);
    camera = new THREE.PerspectiveCamera(72, Math.max(0.5, w / Math.max(1, h)), 0.1, 160);
    camera.rotation.order = 'YXZ';

    // 3-stage lighting rig (02_SPEC §9)
    hemiLight = new THREE.HemisphereLight(0x6b8aa8, 0x262d38, 1.0);
    scene.add(hemiLight);
    dirLight = new THREE.DirectionalLight(0xfff1dc, 1.15);
    dirLight.position.set(22, 38, 18);
    scene.add(dirLight);
    ambientLight = new THREE.AmbientLight(0x283444, 0.55);
    scene.add(ambientLight);

    // Attempt WebGL2 renderer creation gracefully (never fail in headless Node or software fallback)
    if (canvasEl && typeof window !== 'undefined' && typeof WebGLRenderingContext !== 'undefined') {
      try {
        const preset = GRAPHICS_PRESETS[presetId] ?? GRAPHICS_PRESETS.standard;
        renderer = new THREE.WebGLRenderer({
          canvas: canvasEl,
          antialias: presetId !== 'performance' && presetId !== 'low',
          powerPreference: 'default',
          preserveDrawingBuffer: false,
        });
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = presetId === 'high' || presetId === 'ultra'
          ? THREE.ACESFilmicToneMapping
          : THREE.NoToneMapping;
        renderer.shadowMap.enabled = false;
        const dpr = window.devicePixelRatio || 1;
        renderer.setPixelRatio(Math.min(dpr, preset.maxPixelRatio));
        renderer.setSize(w, h, false);
        hasWebGL = true;
      } catch {
        renderer = null;
        hasWebGL = false;
      }
    }
    renderStats.hasWebGL = hasWebGL;

    // Optional drop-in model lookup hook (non-blocking)
    activeLoader?.resolveModel?.('scout');
    buildEntityPools();

    if (ctx.arena) loadArena(ctx.arena);
    if (typeof window !== 'undefined' && hasWebGL) {
      window.addEventListener('resize', handleResize);
    }
    disposed = false;
    return api;
  }

  function update(dt = 0) {
    if (disposed) return;
    if (screenShakeTimer > 0) {
      screenShakeTimer = Math.max(0, screenShakeTimer - dt);
      if (screenShakeTimer === 0) screenShakeAmp = 0;
    }
    syncPools(dt);
    updateChunkCulling();
    if (renderer && scene && camera) {
      renderer.render(scene, camera);
      renderStats.drawCalls = renderer.info.render.calls;
      renderStats.triangles = renderer.info.render.triangles;
    }
  }

  function exportState() {
    return {
      presetId,
      cullDist,
      particleDensity,
      shadowsEnabled,
      bloomEnabled,
      topDownMode,
      colorblind: activeAtlas.getColorblindId?.() ?? 'STANDARD',
      arenaId: arena?.id ?? null,
      stats: { ...renderStats },
    };
  }

  function importState(saved) {
    if (!saved || typeof saved !== 'object') return;
    setGraphicsOptions({
      preset: saved.presetId,
      cullDist: saved.cullDist,
      particleDensity: saved.particleDensity,
      shadows: saved.shadowsEnabled,
      bloom: saved.bloomEnabled,
      colorblind: saved.colorblind,
    });
    if (typeof saved.topDownMode === 'boolean') setTopDownMode(saved.topDownMode);
  }

  function dispose() {
    disposed = true;
    if (typeof window !== 'undefined') window.removeEventListener('resize', handleResize);
    unsubPalette?.();
    unsubPalette = null;
    for (const ch of chunks.values()) disposeChunk(ch);
    chunks.clear();
    for (const g of Object.values(prototypeGeos)) g?.dispose?.();
    prototypeGeos = {};
    for (const g of poolGeos) g.dispose();
    for (const m of poolMats) m.dispose();
    poolGeos.length = 0;
    poolMats.length = 0;
    solidAtlasMat?.dispose?.();
    windowGlassMat?.dispose?.();
    beaconMat?.dispose?.();
    solidAtlasMat = null;
    windowGlassMat = null;
    beaconMat = null;
    if (poolsRoot && scene) scene.remove(poolsRoot);
    if (chunkRoot && scene) scene.remove(chunkRoot);
    poolsRoot = null;
    chunkRoot = null;
    renderer?.dispose?.();
    renderer = null;
    scene = null;
    camera = null;
    hasWebGL = false;
    renderStats = { drawCalls: 0, triangles: 0, visibleChunks: 0, totalChunks: 0, activeDecals: 0, activeDebris: 0, hasWebGL: false };
  }

  const api = {
    init,
    update,
    exportState,
    importState,
    dispose,
    loadArena,
    updateTile,
    setTopDownMode,
    setCameraTransform,
    setSceneEntities,
    setGraphicsOptions,
    spawnDecal,
    spawnDebrisBurst,
    spawnWindowShatter,
    spawnWreckDebris,
    spawnTracer,
    spawnKillcamBeam,
    setRicochetPreview,
    triggerScreenShake,
    handleResize,
    getArena: () => arena,
    getCamera: () => camera,
    getScene: () => scene,
    getRenderStats: () => ({ ...renderStats }),
    getChunkCount: () => chunks.size,
    getActiveDebrisCount: () => activeDebrisCount,
    hasWebGLContext: () => hasWebGL,
  };
  return api;
}

export const worldRenderer = createWorldRenderer();

export const init = (ctx) => worldRenderer.init(ctx);
export const update = (dt, ctx) => worldRenderer.update(dt, ctx);
export const exportState = () => worldRenderer.exportState();
export const importState = (s) => worldRenderer.importState(s);
export const dispose = () => worldRenderer.dispose();

export default worldRenderer;
