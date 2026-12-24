/**
 * TACTICAL WARFARE (v1.4-final) — Chunked 3D World & Instanced Entity Renderer
 * Source: docs/specs/02_SPEC_ARENA_WORLD_RENDERER.md §1, §2, §4 & §10
 * 16x16 chunked InstancedMesh, entitySolidPool, entityGlowPool, 1-Draw-Call Decal & Debris pools,
 * low-poly modular chassis (scout, hunter, aegis, mule), Frustum + cullDist culling, clean dispose().
 * Runs headless cleanly in Node.js (graceful fallback when WebGL2/canvas is unavailable).
 */

import * as THREE from 'three';
import {
  CHASSIS_STATS,
  COLORBLIND_PALETTES,
  GRAPHICS_PRESETS,
  PERF_CONFIG,
  USER_SETTINGS_DEFAULTS,
  WRECK_DECAY_CONFIG,
} from '../config/balanceConfig.js';
import { assetLoader as defaultAssetLoader } from '../core/assetLoader.js';
import { TILE, TILE_PROPERTIES } from './arenaRegistry.js';
import { getHexVerticesWorld } from './mazeGenerator.js';
import { ATLAS_SLOTS, textureAtlas as defaultAtlas } from './textureAtlas.js';
import {
  applyVeteranVisuals,
  buildUnitModel,
  CONTOUR_MAX_DIST_M,
  disposeUnitGroup,
  getInvertedHullMaterial,
  INVERTED_HULL_SCALE,
  unitBuilders,
  updateUnitAnimation,
} from './models/unitBuilders.js';
import {
  buildDomeShield,
  buildGroundSurgeRing,
  buildHangarScene,
  buildJammerProp,
  buildTilePrototypeGeometries,
  buildTowCable,
  createWeatherParticlePool,
  disposePropGroup,
  getBreachWallTexture,
  propBuilders,
  triggerDomeImpactSpark,
  updateGroundSurgeRing,
  updateTowCable,
} from './models/propBuilders.js';

const MAX_BOT_INSTANCES = 256;
const MAX_BLOB_SHADOW_INSTANCES = 150;
const MAX_DROP_INSTANCES = 128;
const MAX_WRECK_INSTANCES = 128;
const MAX_DECAL_INSTANCES = 256;
const MAX_DEBRIS_INSTANCES = 384;
const MAX_TRACER_INSTANCES = 64;
const MAX_MUZZLE_INSTANCES = 32;
const MAX_EXPLOSION_FLASHES = 24;
const MAX_SMOKE_INSTANCES = 192;
const MAX_MORTAR_ARC_POINTS = 32;
const MAX_BEACON_INSTANCES = 32;
const MAX_DOME_INSTANCES = 12;

const ZERO_SCALE_MATRIX = new THREE.Matrix4().makeScale(0, 0, 0);

// Pre-allocated scratch math objects (zero per-frame GC allocation)
const _m4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _pos2 = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _zAxis = new THREE.Vector3(0, 0, 1);
const _rollQuat = new THREE.Quaternion();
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
  const NORMAL_FOG_DENSITY = 0.005;
  const TOPDOWN_FOG_DENSITY = 0.0012;
  let normalFogDensity = NORMAL_FOG_DENSITY;
  let lastViewportW = 0;
  let lastViewportH = 0;
  let lastDpr = 1;
  let topDownMode = false;
  let palette = COLORBLIND_PALETTES.STANDARD;
  let unsubPalette = null;

  // Arena & 16x16 chunks
  let arena = null;
  const chunkSize = PERF_CONFIG.chunkSize;
  let chunkRoot = null;
  let hexRimLine = null;
  const chunks = new Map();
  let prototypeGeos = {};
  let solidAtlasMat = null;
  let windowGlassMat = null;
  let breachWallMat = null;
  let bushMat = null;
  let mudMat = null;
  let iceMat = null;
  let gateMat = null;
  let switchMat = null;
  let beaconMat = null;

  // Entity solid pools & glow pools
  let poolsRoot = null;
  let botsRoot = null;
  let propsRoot = null;
  let hangarRoot = null;
  let weatherPool = null;
  let weatherMode = 'CLEAR';
  let groundSurgeGroup = null;
  let groundSurgeActive = false;
  const botVisuals = new Map();
  const domeVisuals = new Map();
  const jammerVisuals = [];
  const towCableVisuals = [];
  let gltfLoaderPromise = null;
  const solidPool = {};
  const glowPool = {};
  const poolGeos = [];
  const poolMats = [];

  // Ring buffers for decals, debris, tracers, muzzle flashes, explosions, smoke, killcam
  const decals = new Array(MAX_DECAL_INSTANCES).fill(null);
  let decalCursor = 0;
  let decalsDirty = false;
  const debris = new Array(MAX_DEBRIS_INSTANCES).fill(null);
  let debrisCursor = 0;
  let activeDebrisCount = 0;
  const tracers = [];
  const muzzleFlashes = [];
  const explosionFlashes = [];
  const smokeParticles = new Array(MAX_SMOKE_INSTANCES).fill(null);
  let smokeCursor = 0;
  let killcamBeam = null;
  let ricochetPreviewLine = null;
  let ricochetPreviewPositions = null;
  let mortarArcLine = null;
  let mortarArcPositions = null;
  let mortarImpactRing = null;
  let screenShakeTimer = 0;
  let screenShakeAmp = 0;
  let timeAccum = 0;
  let lampPositions = [];
  let beaconPositions = [];
  let activeBotsRef = [];
  let activeDropsRef = [];
  let activeWrecksRef = [];
  let activeDomesRef = [];
  let activeTowCablesRef = [];
  let activeSlotTeam = 'TEAM_BLUE';
  let activeBotId = '';
  let renderStats = {
    drawCalls: 0,
    triangles: 0,
    visibleChunks: 0,
    totalChunks: 0,
    activeDecals: 0,
    activeDebris: 0,
    activeBlobShadows: 0,
    hasWebGL: false,
  };
  let disposed = false;

  function createWorldMaterials() {
    const preset = GRAPHICS_PRESETS[presetId] ?? GRAPHICS_PRESETS.standard;
    const albedo = activeAtlas.getAlbedoTexture();
    const isPbr = preset.material === 'MeshStandardMaterial';

    solidAtlasMat?.dispose?.();
    windowGlassMat?.dispose?.();
    breachWallMat?.dispose?.();
    bushMat?.dispose?.();
    mudMat?.dispose?.();
    iceMat?.dispose?.();
    gateMat?.dispose?.();
    switchMat?.dispose?.();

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

    breachWallMat = new THREE.MeshLambertMaterial({ map: getBreachWallTexture() });
    bushMat = new THREE.MeshLambertMaterial({ color: '#2E5A36' });
    mudMat = new THREE.MeshLambertMaterial({ color: '#4B3A2A' });
    iceMat = new THREE.MeshLambertMaterial({ color: '#88D4F2' });
    gateMat = new THREE.MeshLambertMaterial({ color: '#2F3B4A' });
    switchMat = new THREE.MeshLambertMaterial({ color: '#FFD600' });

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
    prototypeGeos = buildTilePrototypeGeometries(activeAtlas);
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
    const decalGeo = new THREE.PlaneGeometry(0.36, 0.36);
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
      map: activeAtlas?.getBulletHoleTexture?.() ?? null,
      alphaTest: 0.02,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      side: THREE.DoubleSide,
    });
    poolMats.push(decalMat);
    const debrisMat = makeSolidMat();

    // Solid entity pools (drops, wrecks; bots are built via unitBuilders)
    solidPool.drops = new THREE.InstancedMesh(unitBox, solidMat, MAX_DROP_INSTANCES);
    solidPool.wrecks = new THREE.InstancedMesh(unitBox, solidMat, MAX_WRECK_INSTANCES);

    for (const mesh of Object.values(solidPool)) {
      initInstancedColors(mesh, mesh.instanceMatrix.count);
      poolsRoot.add(mesh);
    }

    if (botsRoot) {
      scene.remove(botsRoot);
    }
    clearBotVisuals();
    botsRoot = new THREE.Group();
    botsRoot.name = 'tw_bots';
    scene.add(botsRoot);

    // Glow pool: beacons, tracers, domes, overhead markers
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
    initInstancedColors(solidPool.decals, MAX_DECAL_INSTANCES, '#ffffff');
    poolsRoot.add(solidPool.decals);

    // 1-Draw-Call Debris / Glass-Shatter / Sparks Pool
    solidPool.debris = new THREE.InstancedMesh(debrisGeo, debrisMat, MAX_DEBRIS_INSTANCES);
    initInstancedColors(solidPool.debris, MAX_DEBRIS_INSTANCES, '#8fd8ff');
    poolsRoot.add(solidPool.debris);

    // 1-Draw-Call Ground Contact Blob-Shadows Pool (max 150 instances, radial alpha, zero instanceColor)
    const blobShadowGeo = new THREE.PlaneGeometry(1, 1);
    blobShadowGeo.rotateX(-Math.PI / 2);
    const blobShadowMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: activeAtlas?.getBlobShadowTexture?.() ?? null,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    poolGeos.push(blobShadowGeo);
    poolMats.push(blobShadowMat);
    solidPool.blobShadows = new THREE.InstancedMesh(blobShadowGeo, blobShadowMat, MAX_BLOB_SHADOW_INSTANCES);
    solidPool.blobShadows.name = 'tw_blob_shadows';
    for (let i = 0; i < MAX_BLOB_SHADOW_INSTANCES; i += 1) {
      solidPool.blobShadows.setMatrixAt(i, ZERO_SCALE_MATRIX);
    }
    solidPool.blobShadows.count = 0;
    solidPool.blobShadows.frustumCulled = false;
    solidPool.blobShadows.renderOrder = 1;
    solidPool.blobShadows.instanceMatrix.needsUpdate = true;
    poolsRoot.add(solidPool.blobShadows);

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

    // Compact 3D Team HP Bar Pool (1 draw call over visible units)
    const teamMarkerGeo = new THREE.BoxGeometry(0.92, 0.075, 0.06);
    poolGeos.push(teamMarkerGeo);
    glowPool.teamMarkers = new THREE.InstancedMesh(teamMarkerGeo, glowMat, MAX_BOT_INSTANCES);
    glowPool.teamMarkers.name = 'tw_team_markers';
    initInstancedColors(glowPool.teamMarkers, MAX_BOT_INSTANCES);
    poolsRoot.add(glowPool.teamMarkers);

    // Unlit 3D Muzzle Flash Pool (MeshBasicMaterial, 0.05s duration, all presets)
    const muzzleGeo = new THREE.OctahedronGeometry(0.16, 0);
    muzzleGeo.scale(0.85, 0.85, 2.1);
    const muzzleMat = makeGlowMat({ transparent: true, opacity: 0.95, depthWrite: false });
    poolGeos.push(muzzleGeo);
    glowPool.muzzleFlashes = new THREE.InstancedMesh(muzzleGeo, muzzleMat, MAX_MUZZLE_INSTANCES);
    glowPool.muzzleFlashes.name = 'tw_muzzle_flashes';
    initInstancedColors(glowPool.muzzleFlashes, MAX_MUZZLE_INSTANCES, '#ffaa22');
    poolsRoot.add(glowPool.muzzleFlashes);

    // Bot Death Explosion Flash Pool
    const flashGeo = new THREE.SphereGeometry(1, 10, 8);
    const flashMat = makeGlowMat({ transparent: true, opacity: 0.88, depthWrite: false });
    poolGeos.push(flashGeo);
    glowPool.explosionFlashes = new THREE.InstancedMesh(flashGeo, flashMat, MAX_EXPLOSION_FLASHES);
    glowPool.explosionFlashes.name = 'tw_explosion_flashes';
    initInstancedColors(glowPool.explosionFlashes, MAX_EXPLOSION_FLASHES, '#ff8f00');
    poolsRoot.add(glowPool.explosionFlashes);

    // Rising Smoke Cloud Particle Pool
    const smokeGeo = new THREE.DodecahedronGeometry(0.32, 0);
    const smokeMat = makeGlowMat({ transparent: true, opacity: 0.52, depthWrite: false });
    poolGeos.push(smokeGeo);
    solidPool.smoke = new THREE.InstancedMesh(smokeGeo, smokeMat, MAX_SMOKE_INSTANCES);
    solidPool.smoke.name = 'tw_smoke_particles';
    initInstancedColors(solidPool.smoke, MAX_SMOKE_INSTANCES, '#4a525d');
    poolsRoot.add(solidPool.smoke);

    // 3D Mortar Aim Parabola + Ground Impact Ring
    mortarArcPositions = new Float32Array(MAX_MORTAR_ARC_POINTS * 3);
    const mortarArcGeo = new THREE.BufferGeometry();
    mortarArcGeo.setAttribute('position', new THREE.BufferAttribute(mortarArcPositions, 3));
    mortarArcGeo.setDrawRange(0, 0);
    const mortarArcMat = new THREE.LineBasicMaterial({ color: 0xff9100, transparent: true, opacity: 0.9 });
    poolGeos.push(mortarArcGeo);
    poolMats.push(mortarArcMat);
    mortarArcLine = new THREE.Line(mortarArcGeo, mortarArcMat);
    mortarArcLine.name = 'tw_mortar_arc';
    mortarArcLine.frustumCulled = false;
    poolsRoot.add(mortarArcLine);

    const mortarRingGeo = new THREE.RingGeometry(0.84, 1.0, 28);
    mortarRingGeo.rotateX(-Math.PI / 2);
    const mortarRingMat = makeGlowMat({ color: 0xff9100, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false });
    poolGeos.push(mortarRingGeo);
    mortarImpactRing = new THREE.Mesh(mortarRingGeo, mortarRingMat);
    mortarImpactRing.name = 'tw_mortar_impact_ring';
    mortarImpactRing.visible = false;
    poolsRoot.add(mortarImpactRing);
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
      mud: [],
      ice: [],
      ceiling: [],
      wall: [],
      breachWall: [],
      lowWall: [],
      sill: [],
      windowPane: [],
      embrasure: [],
      crate: [],
      column: [],
      pedestal: [],
      bush: [],
      gate: [],
      switchBox: [],
    };

    for (let z = z0; z < z1; z += 1) {
      for (let x = x0; x < x1; x += 1) {
        if (arena.hexVoidMask?.[z]?.[x] === 1) continue;
        const t = arena.grid[z][x];
        const hasCeil = arena.ceilingMask?.[z]?.[x] === 1 || t === TILE.CEILING;
        if (hasCeil) buckets.ceiling.push([x + 0.5, 3.0, z + 0.5]);

        if (t === TILE.START_ZONE) buckets.startZone.push([x + 0.5, 0.004, z + 0.5]);
        else if (t === TILE.EXTRACTION) buckets.extraction.push([x + 0.5, 0.006, z + 0.5]);
        else if (t === TILE.RESUPPLY) buckets.resupply.push([x + 0.5, 0.006, z + 0.5]);
        else if (t === TILE.MUD) buckets.mud.push([x + 0.5, 0.005, z + 0.5]);
        else if (t === TILE.ICE) buckets.ice.push([x + 0.5, 0.005, z + 0.5]);
        else buckets.floor.push([x + 0.5, 0, z + 0.5]);

        if (t === TILE.WALL || t === TILE.HIGH_WALL || t === TILE.CORE_WALL) {
          buckets.wall.push([x + 0.5, 1.5, z + 0.5]);
        } else if (t === TILE.BREACH_WALL) {
          buckets.breachWall.push([x + 0.5, 1.475, z + 0.5]);
        } else if (t === TILE.LOW_WALL) {
          buckets.lowWall.push([x + 0.5, 0.525, z + 0.5]);
        } else if (t === TILE.SILL) {
          buckets.sill.push([x + 0.5, 0.475, z + 0.5]);
        } else if (t === TILE.WINDOW) {
          buckets.sill.push([x + 0.5, 0.475, z + 0.5]);
          const leftWall = x > 0 && (arena.grid[z][x - 1] === TILE.WALL || arena.grid[z][x - 1] === TILE.WINDOW || arena.grid[z][x - 1] === TILE.SILL);
          buckets.windowPane.push([x + 0.5, 1.925, z + 0.5, leftWall ? 0 : Math.PI / 2]);
        } else if (t === TILE.EMBRASURE) {
          buckets.embrasure.push([x + 0.5, 1.3, z + 0.5]);
        } else if (t === TILE.CRATE) {
          buckets.crate.push([x + 0.5, 0.55, z + 0.5]);
        } else if (t === TILE.COLUMN_SPAWN) {
          buckets.column.push([x + 0.5, 1.3, z + 0.5]);
        } else if (t === TILE.PEDESTAL) {
          buckets.pedestal.push([x + 0.5, 0.6, z + 0.5]);
        } else if (t === TILE.BUSH) {
          buckets.bush.push([x + 0.5, 0.48, z + 0.5]);
        } else if (t === TILE.GATE || t === TILE.INVULNERABLE_GATE) {
          buckets.gate.push([x + 0.5, 1.375, z + 0.5]);
        } else if (t === TILE.SWITCH) {
          buckets.switchBox.push([x + 0.5, 0.525, z + 0.5]);
        }
      }
    }

    const bucketMaterials = {
      windowPane: windowGlassMat,
      breachWall: breachWallMat,
      bush: bushMat,
      mud: mudMat,
      ice: iceMat,
      gate: gateMat,
      switchBox: switchMat,
    };

    const group = new THREE.Group();
    group.name = `tw_chunk_${key}`;
    const meshes = [];
    const ceilingMeshes = [];
    const outlineMeshes = [];
    const allowContours = presetId !== 'performance' && presetId !== 'low';

    for (const [bName, items] of Object.entries(buckets)) {
      if (items.length === 0) continue;
      const mat = bucketMaterials[bName] ?? solidAtlasMat;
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
      if (bName === 'lowWall') {
        const hullMesh = new THREE.InstancedMesh(
          prototypeGeos.lowWall,
          getInvertedHullMaterial(),
          items.length,
        );
        hullMesh.name = 'tw_barricade_outline_hull';
        hullMesh.frustumCulled = false;
        hullMesh.visible = allowContours;
        for (let i = 0; i < items.length; i += 1) {
          const entry = items[i];
          _pos.set(entry[0], entry[1], entry[2]);
          _quat.identity();
          _scale.setScalar(INVERTED_HULL_SCALE);
          _m4.compose(_pos, _quat, _scale);
          hullMesh.setMatrixAt(i, _m4);
        }
        hullMesh.instanceMatrix.needsUpdate = true;
        group.add(hullMesh);
        meshes.push(hullMesh);
        outlineMeshes.push(hullMesh);
      }
    }

    const centerX = (x0 + x1) * 0.5;
    const centerZ = (z0 + z1) * 0.5;
    const radius = Math.hypot((x1 - x0) * 0.5, (z1 - z0) * 0.5, 1.6) + 1.2;
    chunkRoot.add(group);
    chunks.set(key, {
      cx,
      cz,
      group,
      meshes,
      ceilingMeshes,
      outlineMeshes,
      sphere: new THREE.Sphere(new THREE.Vector3(centerX, 1.5, centerZ), radius),
      radius,
    });
  }

  function clearPropVisuals() {
    for (const j of jammerVisuals) {
      propsRoot?.remove(j);
      disposePropGroup(j);
    }
    jammerVisuals.length = 0;
    for (const d of domeVisuals.values()) {
      propsRoot?.remove(d);
      disposePropGroup(d);
    }
    domeVisuals.clear();
    for (const c of towCableVisuals) {
      propsRoot?.remove(c);
      disposePropGroup(c);
    }
    towCableVisuals.length = 0;
  }

  function rebuildStaticBeacons() {
    lampPositions = [];
    beaconPositions = [];
    for (const j of jammerVisuals) {
      propsRoot?.remove(j);
      disposePropGroup(j);
    }
    jammerVisuals.length = 0;
    if (!arena) return;
    const allowContours = presetId !== 'performance' && presetId !== 'low';
    for (let z = 0; z < arena.height; z += 1) {
      for (let x = 0; x < arena.width; x += 1) {
        const t = arena.grid[z][x];
        if (t === TILE.PEDESTAL) {
          beaconPositions.push({ x: x + 0.5, y: 1.55, z: z + 0.5, s: [0.26, 0.26, 0.26], color: '#ffd600', pulse: true });
        } else if (t === TILE.RESUPPLY) {
          beaconPositions.push({ x: x + 0.5, y: 0.4, z: z + 0.5, s: [0.32, 0.08, 0.32], color: '#00e676', pulse: true });
        } else if (t === TILE.JAMMER && propsRoot) {
          const jProp = buildJammerProp({ showContours: allowContours });
          jProp.position.set(x + 0.5, 0, z + 0.5);
          propsRoot.add(jProp);
          jammerVisuals.push(jProp);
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
    scene.background = new THREE.Color(pal.fog ?? pal.skyBottom);
    scene.fog = new THREE.FogExp2(pal.fog, topDownMode ? TOPDOWN_FOG_DENSITY : NORMAL_FOG_DENSITY);
    if (hemiLight) {
      hemiLight.color.set(pal.skyTop);
      hemiLight.groundColor.set(pal.hemiGround ?? 0x475569);
    }

    if (hexRimLine) {
      hexRimLine.geometry?.dispose?.();
      hexRimLine.material?.dispose?.();
      chunkRoot?.remove(hexRimLine);
      hexRimLine = null;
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
    if (arena.shape === 'hex' || arena.mode === 'hex' || arena.hexVoidMask) {
      const verts = getHexVerticesWorld(arena.width, arena.height, 0.15);
      const pts = verts.map((v) => new THREE.Vector3(v.x, 3.05, v.z));
      const rimGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const rimMat = new THREE.LineBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.85 });
      hexRimLine = new THREE.LineLoop(rimGeo, rimMat);
      hexRimLine.name = 'tw_hex_rim';
      chunkRoot.add(hexRimLine);
    }
    renderStats.totalChunks = chunks.size;
    rebuildStaticBeacons();
    // Reset decals/debris/effects for fresh arena
    decals.fill(null);
    debris.fill(null);
    smokeParticles.fill(null);
    tracers.length = 0;
    muzzleFlashes.length = 0;
    explosionFlashes.length = 0;
    killcamBeam = null;
    clearMortarPreview();
    if (solidPool.decals) {
      initInstancedColors(solidPool.decals, MAX_DECAL_INSTANCES, '#ffffff');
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
    if (scene?.fog && 'density' in scene.fog) {
      scene.fog.density = topDownMode ? TOPDOWN_FOG_DENSITY : normalFogDensity;
    }
  }

  function setLighting(rig = {}) {
    if (!scene) return;
    if (hemiLight) {
      if (rig.sky !== undefined) hemiLight.color.setHex(rig.sky);
      if (rig.ground !== undefined) hemiLight.groundColor.setHex(rig.ground);
      if (typeof rig.hemiInt === 'number') hemiLight.intensity = rig.hemiInt;
    }
    if (dirLight) {
      if (rig.sun !== undefined) dirLight.color.setHex(rig.sun);
      if (typeof rig.sunInt === 'number') dirLight.intensity = rig.sunInt;
    }
    if (scene.background?.setHex) {
      if (rig.fogColor !== undefined) scene.background.setHex(rig.fogColor);
      else if (rig.sky !== undefined) scene.background.setHex(rig.sky);
    }
    if (typeof rig.fogDensity === 'number') {
      normalFogDensity = rig.fogDensity;
    }
    if (scene.fog) {
      if (rig.fogColor !== undefined) scene.fog.color?.setHex?.(rig.fogColor);
      if (!topDownMode && typeof rig.fogDensity === 'number') {
        scene.fog.density = normalFogDensity;
      }
    }
  }

  function getTileWallHeight(tileId) {
    if (tileId === TILE.LOW_WALL) return 1.15;
    if (tileId === TILE.CRATE) return 1.0;
    if (tileId === TILE.SILL) return 0.85;
    if (tileId === TILE.WALL || tileId === TILE.BREACH_WALL || tileId === TILE.COLUMN_SPAWN || tileId === TILE.RESUPPLY || tileId === TILE.WINDOW) {
      return 3.0;
    }
    return 0;
  }

  function clampWallDecal({ x, y, z, nx = 0, ny = 0, nz = 1, scale = 1.0 }) {
    const half = 0.18 * scale;
    let cx = x;
    let cy = y;
    let cz = z;
    if (Math.abs(ny) < 0.5) {
      // Vertical wall surface: clamp Y to [half, wallHeight - half] and clamp horizontal edges to solid tile
      let wallHeight = 3.0;
      const sampleX = x - nx * 0.12;
      const sampleZ = z - nz * 0.12;
      const gx = Math.floor(sampleX);
      const gz = Math.floor(sampleZ);
      const grid = arena?.grid;
      if (grid?.[gz]?.[gx] !== undefined) {
        const h = getTileWallHeight(grid[gz][gx]);
        if (h > 0) wallHeight = h;
        if (Math.abs(nx) > 0.5) {
          const hasNegZ = getTileWallHeight(grid[gz - 1]?.[gx]) >= wallHeight * 0.5;
          const hasPosZ = getTileWallHeight(grid[gz + 1]?.[gx]) >= wallHeight * 0.5;
          const minZ = hasNegZ ? gz : gz + half;
          const maxZ = hasPosZ ? gz + 1 : gz + 1 - half;
          if (minZ <= maxZ) cz = Math.max(minZ, Math.min(maxZ, cz));
          else cz = gz + 0.5;
        } else if (Math.abs(nz) > 0.5) {
          const hasNegX = getTileWallHeight(grid[gz]?.[gx - 1]) >= wallHeight * 0.5;
          const hasPosX = getTileWallHeight(grid[gz]?.[gx + 1]) >= wallHeight * 0.5;
          const minX = hasNegX ? gx : gx + half;
          const maxX = hasPosX ? gx + 1 : gx + 1 - half;
          if (minX <= maxX) cx = Math.max(minX, Math.min(maxX, cx));
          else cx = gx + 0.5;
        }
      }
      const minY = half;
      const maxY = Math.max(minY, wallHeight - half);
      cy = Math.max(minY, Math.min(maxY, cy));
    } else if (ny < -0.5 && arena?.grid) {
      // Ceiling surface (TILE.CEILING / ceilingMask)
      const gx = Math.floor(x);
      const gz = Math.floor(z);
      const hasCeilAt = (tx, tz) => arena?.ceilingMask?.[tz]?.[tx] === 1 || arena?.grid?.[tz]?.[tx] === TILE.CEILING;
      if (hasCeilAt(gx, gz)) {
        const minX = hasCeilAt(gx - 1, gz) ? gx : gx + half;
        const maxX = hasCeilAt(gx + 1, gz) ? gx + 1 : gx + 1 - half;
        const minZ = hasCeilAt(gx, gz - 1) ? gz : gz + half;
        const maxZ = hasCeilAt(gx, gz + 1) ? gz + 1 : gz + 1 - half;
        cx = Math.max(minX, Math.min(maxX, cx));
        cz = Math.max(minZ, Math.min(maxZ, cz));
      }
    }
    return { x: cx, y: cy, z: cz };
  }

  function spawnDecal({ x, y, z, nx = 0, ny = 0, nz = 1, color = '#ffffff', scale = 1.0, roll = null }) {
    const finalRoll = typeof roll === 'number' ? roll : Math.random() * Math.PI * 2;
    const clamped = clampWallDecal({ x, y, z, nx, ny, nz, scale });
    decals[decalCursor] = {
      x: clamped.x + nx * 0.015,
      y: clamped.y + ny * 0.015,
      z: clamped.z + nz * 0.015,
      nx,
      ny,
      nz,
      color,
      scale,
      roll: finalRoll,
    };
    decalCursor = (decalCursor + 1) % MAX_DECAL_INSTANCES;
    decalsDirty = true;
  }

  function spawnCeilingDecal({ x, z, y = 2.98, color = '#ffffff', scale = 1.0, roll = null }) {
    spawnDecal({ x, y, z, nx: 0, ny: -1, nz: 0, color, scale, roll });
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

  function spawnSmokeCloud({
    x,
    y = 0.4,
    z,
    count = 8,
    color = '#4a525d',
    spread = 0.75,
    riseSpeed = 1.85,
    ttl = 1.45,
  }) {
    const density = Math.max(0.25, particleDensity);
    const finalCount = Math.max(1, Math.round(count * density));
    for (let i = 0; i < finalCount; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const dist = Math.random() * spread;
      smokeParticles[smokeCursor] = {
        x: x + Math.cos(angle) * dist * 0.5,
        y: y + Math.random() * 0.35,
        z: z + Math.sin(angle) * dist * 0.5,
        vx: Math.cos(angle) * (0.4 + Math.random() * 0.7),
        vy: riseSpeed * (0.75 + Math.random() * 0.55),
        vz: Math.sin(angle) * (0.4 + Math.random() * 0.7),
        size: 0.75 + Math.random() * 0.6,
        color,
        age: 0,
        ttl: ttl * (0.8 + Math.random() * 0.4),
      };
      smokeCursor = (smokeCursor + 1) % MAX_SMOKE_INSTANCES;
    }
  }

  function spawnMuzzleFlash(pos, dirOrYaw = 0, color = '#ffaa22', duration = 0.05, scale = 1.0) {
    if (!pos) return;
    let dx = 0;
    let dy = 0;
    let dz = -1;
    if (typeof dirOrYaw === 'number') {
      dx = -Math.sin(dirOrYaw);
      dz = -Math.cos(dirOrYaw);
    } else if (dirOrYaw && typeof dirOrYaw === 'object') {
      const len = Math.hypot(dirOrYaw.x ?? 0, dirOrYaw.y ?? 0, dirOrYaw.z ?? 0);
      if (len > 1e-5) {
        dx = (dirOrYaw.x ?? 0) / len;
        dy = (dirOrYaw.y ?? 0) / len;
        dz = (dirOrYaw.z ?? 0) / len;
      }
    }
    if (muzzleFlashes.length >= MAX_MUZZLE_INSTANCES) muzzleFlashes.shift();
    muzzleFlashes.push({
      x: pos.x ?? 0,
      y: pos.y ?? 0,
      z: pos.z ?? 0,
      dx,
      dy,
      dz,
      color,
      ttl: duration,
      maxTtl: Math.max(0.01, duration),
      scale,
    });
  }

  function spawnBotExplosion({ x, y = 0, z, color = '#4d5b68', radius = 0.6 } = {}) {
    if (explosionFlashes.length >= MAX_EXPLOSION_FLASHES) explosionFlashes.shift();
    explosionFlashes.push({
      x,
      y: y + 0.7,
      z,
      radius: Math.max(0.45, radius),
      age: 0,
      ttl: 0.22,
      color: '#ff9e22',
    });
    const debrisCount = 8 + Math.floor(Math.random() * 7); // 8–14 pieces
    spawnDebrisBurst({
      x,
      y: y + 0.65,
      z,
      count: debrisCount,
      color,
      speed: 5.4,
      size: 1.5,
      fallSec: WRECK_DECAY_CONFIG.small.fallSec,
      sinkAfterSec: WRECK_DECAY_CONFIG.small.sinkAfterSec,
    });
    spawnSmokeCloud({
      x,
      y: y + 0.45,
      z,
      count: 8,
      color: '#464e59',
      spread: 0.85,
      riseSpeed: 1.9,
      ttl: 1.45,
    });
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
    if (from && to) {
      spawnMuzzleFlash(
        from,
        { x: (to.x ?? 0) - (from.x ?? 0), y: (to.y ?? 0) - (from.y ?? 0), z: (to.z ?? 0) - (from.z ?? 0) },
        '#ffaa22',
        0.05,
        Math.max(0.75, thickness * 1.6),
      );
    }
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

  function clearMortarPreview() {
    if (mortarArcLine) mortarArcLine.geometry.setDrawRange(0, 0);
    if (mortarImpactRing) mortarImpactRing.visible = false;
  }

  function setMortarPreview(points, impactPos = null, radius = 3.2, color = '#ff9100') {
    if (!mortarArcLine || !mortarArcPositions) return;
    if (!Array.isArray(points) || points.length < 2) {
      clearMortarPreview();
      return;
    }
    const count = Math.min(MAX_MORTAR_ARC_POINTS, points.length);
    for (let i = 0; i < count; i += 1) {
      mortarArcPositions[i * 3] = points[i].x;
      mortarArcPositions[i * 3 + 1] = points[i].y;
      mortarArcPositions[i * 3 + 2] = points[i].z;
    }
    mortarArcLine.material?.color?.set?.(color);
    mortarArcLine.geometry.attributes.position.needsUpdate = true;
    mortarArcLine.geometry.setDrawRange(0, count);
    if (mortarImpactRing) {
      const target = impactPos ?? points[count - 1];
      mortarImpactRing.position.set(target.x, (target.y ?? 0) + 0.04, target.z);
      mortarImpactRing.scale.setScalar(Math.max(0.5, radius));
      mortarImpactRing.material?.color?.set?.(color);
      mortarImpactRing.visible = true;
    }
  }

  function setArenaTheme(themeId) {
    if (typeof activeAtlas?.setArenaTheme === 'function') {
      activeAtlas.setArenaTheme(themeId);
    }
    if (arena) {
      loadArena(arena);
    } else if (scene) {
      const pal = activeAtlas?.getSeasonPalette?.();
      if (pal) {
        if (pal.fog ?? pal.skyBottom) scene.background?.set?.(pal.fog ?? pal.skyBottom);
        if (pal.fog && scene.fog) scene.fog.color?.set?.(pal.fog);
        if (hemiLight && pal.skyTop) hemiLight.color?.set?.(pal.skyTop);
        if (hemiLight && pal.hemiGround) hemiLight.groundColor?.set?.(pal.hemiGround);
      }
    }
  }

  function triggerScreenShake(amp = 0.14, duration = 0.18) {
    if (screenShakeScale <= 0) return;
    screenShakeAmp = Math.max(screenShakeAmp, amp * screenShakeScale);
    screenShakeTimer = Math.max(screenShakeTimer, duration);
  }

  function setSceneEntities({ bots = [], drops = [], wrecks = [], domes = [], towCables = [], localBotId = '', localTeam = 'TEAM_BLUE' } = {}) {
    activeBotsRef = bots;
    activeDropsRef = drops;
    activeWrecksRef = wrecks;
    activeDomesRef = domes;
    activeTowCablesRef = towCables;
    activeBotId = localBotId;
    activeSlotTeam = localTeam;
  }

  function triggerDomeImpact(domeId, hitPoint) {
    const dGroup = domeVisuals.get(domeId);
    if (dGroup) triggerDomeImpactSpark(dGroup, hitPoint);
  }

  function triggerGroundSurge(x = 0, z = 0) {
    if (!groundSurgeGroup) return;
    groundSurgeGroup.position.set(x, 0, z);
    groundSurgeGroup.visible = true;
    groundSurgeActive = true;
    updateGroundSurgeRing(groundSurgeGroup, 0.5);
  }

  function setWeatherEffect(mode = 'CLEAR') {
    weatherMode = mode || 'CLEAR';
    if (!weatherPool) return;
    weatherPool.mode = weatherMode;
    if (weatherMode === 'SNOW') weatherPool.mat.color.set('#E6F4FF');
    else if (weatherMode === 'SANDSTORM') weatherPool.mat.color.set('#D8A86C');
    else weatherPool.mat.color.set('#B3E5FC');
  }

  function setHangarMode(active, opts = {}) {
    if (!scene) return;
    if (hangarRoot) {
      scene.remove(hangarRoot);
      disposePropGroup(hangarRoot);
      hangarRoot = null;
    }
    if (active) {
      hangarRoot = buildHangarScene({
        squad: opts.squad,
        emblem: opts.emblem,
        unlockedTrophies: opts.unlockedTrophies ?? 3,
        palette,
        armorTexture: activeAtlas.getArmorDetailTexture?.() ?? null,
        presetId,
      });
      scene.add(hangarRoot);
    }
    if (chunkRoot) chunkRoot.visible = !active;
    if (botsRoot) botsRoot.visible = !active;
    if (propsRoot) propsRoot.visible = !active;
    if (poolsRoot) poolsRoot.visible = !active;
  }

  function getTeamColor(teamId) {
    if (teamId === 'TEAM_BLUE') return palette.TEAM_BLUE;
    if (teamId === 'TEAM_RED') return palette.TEAM_RED;
    if (teamId === 'TEAM_GOLD') return palette.TEAM_GOLD;
    return '#ff9100';
  }

  function clearBotVisuals() {
    for (const entry of botVisuals.values()) {
      botsRoot?.remove(entry.group);
      disposeUnitGroup(entry.group);
    }
    botVisuals.clear();
  }

  function tryApplyGlbOverride(entry, url) {
    if (!url || entry.glbRequested || typeof window === 'undefined') return;
    entry.glbRequested = true;
    if (!gltfLoaderPromise) {
      gltfLoaderPromise = import('three/examples/jsm/loaders/GLTFLoader.js')
        .then((mod) => new mod.GLTFLoader())
        .catch(() => null);
    }
    gltfLoaderPromise.then((gltfLoader) => {
      if (!gltfLoader || disposed || !botVisuals.has(entry.botId)) return;
      gltfLoader.load(
        url,
        (gltf) => {
          if (disposed || !botVisuals.has(entry.botId) || !gltf?.scene) return;
          const current = botVisuals.get(entry.botId);
          if (current !== entry) return;
          const glbGroup = gltf.scene;
          glbGroup.name = `glb_${entry.chassisId}`;
          glbGroup.position.copy(entry.group.position);
          glbGroup.rotation.copy(entry.group.rotation);
          glbGroup.visible = entry.group.visible;
          botsRoot?.remove(entry.group);
          disposeUnitGroup(entry.group);
          botsRoot?.add(glbGroup);
          entry.group = glbGroup;
          entry.isGlb = true;
        },
        undefined,
        () => {
          // Graceful fallback: keep procedural unitBuilder mesh
        },
      );
    });
  }

  function syncPools(dt) {
    if (!poolsRoot) return;
    timeAccum += dt;

    // 1. Bots (articulated low-poly units via unitBuilders.js + optional GLB override)
    let starIdx = 0;
    let teamMarkerIdx = 0;
    let shadowIdx = 0;
    const seenBots = new Set();
    const armorTex = activeAtlas.getArmorDetailTexture?.() ?? null;
    const camPos = camera?.position ?? null;
    const allowContours = presetId !== 'performance' && presetId !== 'low';

    for (let i = 0; i < activeBotsRef.length && seenBots.size < MAX_BOT_INSTANCES; i += 1) {
      const bot = activeBotsRef[i];
      if (!bot || bot.hp <= 0) continue;
      const botKey = bot.id || `bot_${i}`;
      seenBots.add(botKey);

      let entry = botVisuals.get(botKey);
      const camo = bot.camoColor ?? null;
      if (
        !entry ||
        entry.chassisId !== bot.chassisId ||
        entry.team !== bot.team ||
        entry.camoColor !== camo ||
        entry.presetId !== presetId
      ) {
        if (entry) {
          botsRoot?.remove(entry.group);
          disposeUnitGroup(entry.group);
        }
        const group = buildUnitModel(bot.chassisId, {
          team: bot.team,
          palette,
          camoColor: camo,
          armorTexture: armorTex,
          presetId,
          veteranRank: bot.veteranRank ?? 0,
        });
        botsRoot?.add(group);
        entry = {
          botId: botKey,
          group,
          chassisId: bot.chassisId,
          team: bot.team,
          camoColor: camo,
          presetId,
          veteranRank: bot.veteranRank ?? 0,
          glbRequested: false,
          isGlb: false,
          lastContourVisible: allowContours,
          lastHullVisible: allowContours,
          lastX: bot.x ?? 0,
          lastY: bot.y ?? 0,
          lastZ: bot.z ?? 0,
        };
        botVisuals.set(botKey, entry);

        const modelRes = activeLoader?.resolveModel?.(bot.chassisId);
        if (modelRes?.type === 'glb' && modelRes.url) {
          tryApplyGlbOverride(entry, modelRes.url);
        }
      }

      const group = entry.group;
      // Hide local active bot body in first-person Ego mode (keep visible in Top-Down)
      const isVisible = !(bot.id === activeBotId && !topDownMode);
      group.visible = isVisible;

      const bx = bot.x;
      const by = bot.y ?? 0;
      const bz = bot.z;
      const yaw = bot.yaw ?? 0;
      entry.lastX = bx;
      entry.lastY = by;
      entry.lastZ = bz;

      group.position.set(bx, by, bz);
      group.rotation.y = yaw;

      // Ground contact blob shadow (1 Draw-Call InstancedMesh, y = 0.02m, radius * 2.4)
      if (
        solidPool.blobShadows &&
        shadowIdx < MAX_BLOB_SHADOW_INSTANCES &&
        !(bot.chassisId === 'mole_sapper' && bot.burrowed)
      ) {
        const r = bot.radius ?? CHASSIS_STATS[bot.chassisId]?.radius ?? 0.55;
        const s = r * 2.4;
        _pos.set(bx, 0.02, bz);
        _quat.identity();
        _scale.set(s, 1, s);
        _m4.compose(_pos, _quat, _scale);
        solidPool.blobShadows.setMatrixAt(shadowIdx, _m4);
        shadowIdx += 1;
      }

      if (isVisible) {
        if (!entry.isGlb) {
          const nextRank = bot.veteranRank ?? 0;
          if (nextRank !== entry.veteranRank) {
            entry.veteranRank = nextRank;
            applyVeteranVisuals(group, nextRank);
          }

          updateUnitAnimation(group, bot, dt);

          // Hide both EdgesGeometry(20°) and Inverted-Hull outlines beyond 40m or in performance/low preset
          const dist = camPos ? Math.hypot(bx - camPos.x, by - camPos.y, bz - camPos.z) : 0;
          const contourVis = allowContours && dist <= CONTOUR_MAX_DIST_M;
          const hullVis = contourVis && !group.userData?.anim?.cloaked;
          if (contourVis !== entry.lastContourVisible) {
            entry.lastContourVisible = contourVis;
            for (const c of group.userData?.contours ?? []) {
              c.visible = contourVis;
            }
          }
          if (hullVis !== entry.lastHullVisible) {
            entry.lastHullVisible = hullVis;
            for (const h of group.userData?.invertedHulls ?? []) {
              h.visible = hullVis;
            }
          }
        }

        // Thin 3D Team-Colored HP Bar over visible units (Blue = Friend, Red = Enemy 1, Gold = Enemy 2)
        if (
          glowPool.teamMarkers &&
          teamMarkerIdx < MAX_BOT_INSTANCES &&
          (!bot.cloaked || bot.team === activeSlotTeam) &&
          !(bot.chassisId === 'mole_sapper' && bot.burrowed)
        ) {
          const markerOffset = (bot.chassisId === 'juggernaut' || bot.chassisId === 'heavy_mortar_walker')
            ? 2.85
            : (bot.chassisId === 'mine_dog' || bot.chassisId === 'leech')
              ? 1.15
              : 2.18;
          const hpRatio = bot.maxHp > 0 ? Math.max(0.06, Math.min(1, bot.hp / bot.maxHp)) : 1;
          const camYaw = camera?.rotation?.y ?? 0;
          _euler.set(0, camYaw, 0);
          _quat.setFromEuler(_euler);
          _pos.set(bx, by + markerOffset, bz);
          _scale.set(hpRatio, 1, 1);
          _m4.compose(_pos, _quat, _scale);
          glowPool.teamMarkers.setMatrixAt(teamMarkerIdx, _m4);
          _color.set(getTeamColor(bot.team));
          glowPool.teamMarkers.setColorAt(teamMarkerIdx, _color);
          teamMarkerIdx += 1;
        }

        // Marked / Veteran overhead pip
        if ((bot.markedTimer > 0 || (bot.veteranRank ?? 0) > 0) && starIdx < MAX_BOT_INSTANCES) {
          _euler.set(0, yaw, 0);
          _quat.setFromEuler(_euler);
          _pos.set(bx, by + 1.95, bz);
          _scale.set(0.16, 0.16, 0.16);
          _m4.compose(_pos, _quat, _scale);
          glowPool.starMarkers.setMatrixAt(starIdx, _m4);
          _color.set(bot.markedTimer > 0 ? '#ff3d00' : '#ffd600');
          glowPool.starMarkers.setColorAt(starIdx, _color);
          starIdx += 1;
        }
      }

      // Low HP sparks (<30% HP)
      if (bot.maxHp > 0 && bot.hp / bot.maxHp < PERF_CONFIG.lowHpSparksRatio && Math.random() < dt * 8) {
        spawnDebrisBurst({ x: bx, y: by + 1.0, z: bz, count: 1, color: '#ffab00', speed: 2.2, size: 0.55, sinkAfterSec: 0.8 });
      }
      // Mole Sapper surface dirt/dust trail while burrowed
      if (bot.chassisId === 'mole_sapper' && bot.burrowed && Math.random() < dt * 12) {
        spawnDebrisBurst({ x: bx, y: 0.12, z: bz, count: 2, color: '#7a6248', speed: 2.4, size: 0.85, sinkAfterSec: 1.0 });
      }
      // Engi welding sparks while repairing or hacking
      if (bot.chassisId === 'engi' && (bot.isRepairing || bot.isHacking) && Math.random() < dt * 14) {
        spawnDebrisBurst({ x: bx, y: by + 0.9, z: bz, count: 2, color: '#00e5ff', speed: 3.1, size: 0.45, sinkAfterSec: 0.6 });
      }
    }

    for (const [key, entry] of botVisuals.entries()) {
      if (!seenBots.has(key)) {
        const deadMatch = activeBotsRef.find((b) => b && (b.id || '') === key && b.hp <= 0);
        if (deadMatch) {
          spawnBotExplosion({
            x: entry.lastX,
            y: entry.lastY,
            z: entry.lastZ,
            radius: CHASSIS_STATS[entry.chassisId]?.radius ?? 0.6,
          });
        }
        botsRoot?.remove(entry.group);
        disposeUnitGroup(entry.group);
        botVisuals.delete(key);
      }
    }

    glowPool.starMarkers.count = starIdx;
    glowPool.starMarkers.instanceMatrix.needsUpdate = true;
    if (glowPool.starMarkers.instanceColor) glowPool.starMarkers.instanceColor.needsUpdate = true;
    if (glowPool.teamMarkers) {
      glowPool.teamMarkers.count = teamMarkerIdx;
      glowPool.teamMarkers.instanceMatrix.needsUpdate = true;
      if (glowPool.teamMarkers.instanceColor) glowPool.teamMarkers.instanceColor.needsUpdate = true;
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

    // 3. Wrecks (sink after 8.0s) + ground contact blob shadows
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

      if (solidPool.blobShadows && shadowIdx < MAX_BLOB_SHADOW_INSTANCES) {
        const wr = w.radius ?? CHASSIS_STATS[w.chassisId]?.radius ?? (w.isLarge ? 1.15 : 0.6);
        const ws = wr * 2.4 * (1 - sinkOffset * 0.5);
        _pos.set(w.x, 0.02, w.z);
        _quat.identity();
        _scale.set(ws, 1, ws);
        _m4.compose(_pos, _quat, _scale);
        solidPool.blobShadows.setMatrixAt(shadowIdx, _m4);
        shadowIdx += 1;
      }
    }
    solidPool.wrecks.count = wreckIdx;
    solidPool.wrecks.instanceMatrix.needsUpdate = true;
    if (solidPool.wrecks.instanceColor) solidPool.wrecks.instanceColor.needsUpdate = true;

    if (solidPool.blobShadows) {
      solidPool.blobShadows.count = shadowIdx;
      solidPool.blobShadows.instanceMatrix.needsUpdate = true;
      renderStats.activeBlobShadows = shadowIdx;
    }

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

    // 5. DOME_SHIELD hex-honeycomb visuals (SphereGeometry 4.0m + generator core) + Jammer coils + Tow Cables + Weather + Ground Surge
    const seenDomes = new Set();
    for (let i = 0; i < activeDomesRef.length && seenDomes.size < MAX_DOME_INSTANCES; i += 1) {
      const dome = activeDomesRef[i];
      if (!dome || dome.active === false) continue;
      const dKey = dome.id || `dome_${i}`;
      seenDomes.add(dKey);
      let dGroup = domeVisuals.get(dKey);
      if (!dGroup && propsRoot) {
        dGroup = buildDomeShield({
          team: dome.team,
          isAlly: dome.team === activeSlotTeam,
          palette,
          radius: dome.radius ?? 4.0,
          showContours: allowContours,
        });
        propsRoot.add(dGroup);
        domeVisuals.set(dKey, dGroup);
      }
      if (dGroup) {
        dGroup.position.set(dome.x, dome.y ?? 0, dome.z);
        const dist = camPos ? Math.hypot(dome.x - camPos.x, (dome.y ?? 0) - camPos.y, dome.z - camPos.z) : 0;
        const propOutlineVis = allowContours && dist <= CONTOUR_MAX_DIST_M;
        if (dGroup.userData.lastOutlineVis !== propOutlineVis) {
          dGroup.userData.lastOutlineVis = propOutlineVis;
          for (const c of dGroup.userData.contours ?? []) c.visible = propOutlineVis;
          for (const h of dGroup.userData.invertedHulls ?? []) h.visible = propOutlineVis;
        }
        if (dGroup.userData.impactTimer > 0) {
          dGroup.userData.impactTimer = Math.max(0, dGroup.userData.impactTimer - dt);
          if (dGroup.userData.impactTimer === 0 && dGroup.userData.impactMesh) {
            dGroup.userData.impactMesh.visible = false;
          }
        }
      }
    }
    for (const [k, dGroup] of domeVisuals.entries()) {
      if (!seenDomes.has(k)) {
        propsRoot?.remove(dGroup);
        disposePropGroup(dGroup);
        domeVisuals.delete(k);
      }
    }
    glowPool.domes.count = 0;
    glowPool.domes.instanceMatrix.needsUpdate = true;

    // Spin JAMMER coils & cull outlines beyond 40m / performance preset
    for (const jProp of jammerVisuals) {
      if (jProp.userData?.coilPivot) {
        jProp.userData.coilPivot.rotation.y += dt * 3.2;
      }
      const dist = camPos
        ? Math.hypot(jProp.position.x - camPos.x, jProp.position.y - camPos.y, jProp.position.z - camPos.z)
        : 0;
      const propOutlineVis = allowContours && dist <= CONTOUR_MAX_DIST_M;
      if (jProp.userData.lastOutlineVis !== propOutlineVis) {
        jProp.userData.lastOutlineVis = propOutlineVis;
        for (const c of jProp.userData.contours ?? []) c.visible = propOutlineVis;
        for (const h of jProp.userData.invertedHulls ?? []) h.visible = propOutlineVis;
      }
    }

    // Update TOW_CABLE catenary lines
    while (towCableVisuals.length < activeTowCablesRef.length && propsRoot) {
      const cable = buildTowCable();
      propsRoot.add(cable);
      towCableVisuals.push(cable);
    }
    for (let i = 0; i < towCableVisuals.length; i += 1) {
      const link = activeTowCablesRef[i];
      const cable = towCableVisuals[i];
      if (link && link.from && link.to) {
        cable.visible = true;
        updateTowCable(cable, link.from, link.to);
      } else {
        cable.visible = false;
      }
    }

    // Update GROUND_SURGE EMP ring (0 -> 45m)
    if (groundSurgeActive && groundSurgeGroup) {
      const nextR = groundSurgeGroup.userData.radius + dt * 28.0;
      if (nextR >= 45) {
        groundSurgeActive = false;
        groundSurgeGroup.visible = false;
      } else {
        updateGroundSurgeRing(groundSurgeGroup, nextR);
      }
    }

    // Update 1-Draw-Call Weather Particle Pool (RAIN / SNOW / SANDSTORM)
    if (weatherPool && weatherMode !== 'CLEAR') {
      weatherPool.mesh.visible = true;
      const cx = camera?.position?.x ?? 0;
      const cz = camera?.position?.z ?? 0;
      const isSnow = weatherMode === 'SNOW';
      const isSand = weatherMode === 'SANDSTORM';
      for (let i = 0; i < weatherPool.count; i += 1) {
        const p = weatherPool.particles[i];
        p.y -= (isSnow ? p.speed * 0.25 : p.speed) * dt;
        if (isSand) p.x += dt * 14.0;
        if (p.y < 0.2) p.y = 16.0;
        if (p.x > 20) p.x -= 40;
        _pos.set(cx + p.x, p.y, cz + p.z);
        _quat.identity();
        _scale.set(isSnow ? 2.0 : 1.0, isSand ? 0.4 : 1.0, isSnow ? 2.0 : 1.0);
        _m4.compose(_pos, _quat, _scale);
        weatherPool.mesh.setMatrixAt(i, _m4);
      }
      weatherPool.mesh.instanceMatrix.needsUpdate = true;
    } else if (weatherPool) {
      weatherPool.mesh.visible = false;
    }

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
        _quat.setFromUnitVectors(_zAxis, _dir);
        _rollQuat.setFromAxisAngle(_zAxis, dc.roll ?? 0);
        _quat.multiply(_rollQuat);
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

    // 9. 1-Draw-Call Muzzle Flashes (0.05s unlit MeshBasicMaterial)
    if (glowPool.muzzleFlashes) {
      let mfIdx = 0;
      for (let i = muzzleFlashes.length - 1; i >= 0; i -= 1) {
        const mf = muzzleFlashes[i];
        mf.ttl -= dt;
        if (mf.ttl <= 0) {
          muzzleFlashes.splice(i, 1);
          continue;
        }
        if (mfIdx >= MAX_MUZZLE_INSTANCES) continue;
        const life = Math.max(0.25, mf.ttl / mf.maxTtl);
        const s = mf.scale * (0.7 + 0.5 * life);
        _pos.set(mf.x, mf.y, mf.z);
        _dir.set(mf.dx, mf.dy, mf.dz).normalize();
        _quat.setFromUnitVectors(_zAxis, _dir);
        _scale.set(s, s, s);
        _m4.compose(_pos, _quat, _scale);
        glowPool.muzzleFlashes.setMatrixAt(mfIdx, _m4);
        _color.set(mf.color);
        glowPool.muzzleFlashes.setColorAt(mfIdx, _color);
        mfIdx += 1;
      }
      glowPool.muzzleFlashes.count = mfIdx;
      glowPool.muzzleFlashes.instanceMatrix.needsUpdate = true;
      if (glowPool.muzzleFlashes.instanceColor) glowPool.muzzleFlashes.instanceColor.needsUpdate = true;
    }

    // 10. 1-Draw-Call Bot Death Explosion Flashes
    if (glowPool.explosionFlashes) {
      let efIdx = 0;
      for (let i = explosionFlashes.length - 1; i >= 0; i -= 1) {
        const ef = explosionFlashes[i];
        ef.age += dt;
        if (ef.age >= ef.ttl) {
          explosionFlashes.splice(i, 1);
          continue;
        }
        if (efIdx >= MAX_EXPLOSION_FLASHES) continue;
        const t = ef.age / ef.ttl;
        const sc = ef.radius * (0.65 + t * 2.1) * (1 - t * 0.45);
        _pos.set(ef.x, ef.y, ef.z);
        _quat.identity();
        _scale.setScalar(Math.max(0.05, sc));
        _m4.compose(_pos, _quat, _scale);
        glowPool.explosionFlashes.setMatrixAt(efIdx, _m4);
        _color.set(ef.color);
        glowPool.explosionFlashes.setColorAt(efIdx, _color);
        efIdx += 1;
      }
      glowPool.explosionFlashes.count = efIdx;
      glowPool.explosionFlashes.instanceMatrix.needsUpdate = true;
      if (glowPool.explosionFlashes.instanceColor) glowPool.explosionFlashes.instanceColor.needsUpdate = true;
    }

    // 11. 1-Draw-Call Rising Smoke Cloud Particles
    if (solidPool.smoke) {
      let smIdx = 0;
      for (let i = 0; i < MAX_SMOKE_INSTANCES; i += 1) {
        const sp = smokeParticles[i];
        if (!sp) continue;
        sp.age += dt;
        if (sp.age >= sp.ttl) {
          smokeParticles[i] = null;
          continue;
        }
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.z += sp.vz * dt;
        sp.vx *= 0.96;
        sp.vz *= 0.96;
        const t = sp.age / sp.ttl;
        const sc = sp.size * (0.65 + t * 1.4) * (t > 0.75 ? Math.max(0.05, (1 - t) * 4) : 1);
        _pos.set(sp.x, sp.y, sp.z);
        _quat.identity();
        _scale.setScalar(sc);
        _m4.compose(_pos, _quat, _scale);
        solidPool.smoke.setMatrixAt(smIdx, _m4);
        _color.set(sp.color);
        solidPool.smoke.setColorAt(smIdx, _color);
        smIdx += 1;
      }
      solidPool.smoke.count = smIdx;
      solidPool.smoke.instanceMatrix.needsUpdate = true;
      if (solidPool.smoke.instanceColor) solidPool.smoke.instanceColor.needsUpdate = true;
    }
  }

  function updateChunkCulling() {
    if (!camera || chunks.size === 0) return;
    camera.updateMatrixWorld();
    _projScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    _frustum.setFromProjectionMatrix(_projScreen);

    let vis = 0;
    const camPos = camera.position;
    const allowContours = presetId !== 'performance' && presetId !== 'low';
    for (const chunk of chunks.values()) {
      const dist = camPos.distanceTo(chunk.sphere.center);
      const inRange = topDownMode ? true : dist <= cullDist + chunk.radius;
      const inFrustum = inRange && _frustum.intersectsSphere(chunk.sphere);
      chunk.group.visible = inFrustum;
      if (inFrustum) {
        vis += 1;
        const showChunkOutlines = allowContours && (dist - chunk.radius) <= CONTOUR_MAX_DIST_M;
        for (const om of chunk.outlineMeshes ?? []) {
          om.visible = showChunkOutlines;
        }
      }
    }
    renderStats.visibleChunks = vis;
    renderStats.totalChunks = chunks.size;
  }

  function setCameraTransform(x, y, z, yaw, pitch) {
    if (!camera) return;
    const neededFar = Math.max(320, y * 3.5 + 100);
    if (camera.far < neededFar) {
      camera.far = neededFar;
      camera.updateProjectionMatrix();
    }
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
      clearBotVisuals();
    }
    if (opts.arenaTheme) {
      setArenaTheme(opts.arenaTheme);
    }
    if (renderer) {
      const preset = GRAPHICS_PRESETS[presetId] ?? GRAPHICS_PRESETS.standard;
      const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
      renderer.setPixelRatio(Math.min(dpr, preset.maxPixelRatio));
      renderer.shadowMap.enabled = Boolean(shadowsEnabled && preset.shadows);
    }
    if (rebuildTex) {
      clearBotVisuals();
      if (arena) {
        activeAtlas.rebuild({ preset: presetId });
        loadArena(arena);
      }
    }
  }

  function handleResize() {
    if (!renderer || !camera || !canvasEl) return;
    const w = Math.max(1, canvasEl.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1280));
    const h = Math.max(1, canvasEl.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 720));
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const preset = GRAPHICS_PRESETS[presetId] ?? GRAPHICS_PRESETS.standard;
    renderer.setPixelRatio(Math.min(dpr, preset.maxPixelRatio));
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    lastViewportW = w;
    lastViewportH = h;
    lastDpr = dpr;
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
    scene.background = new THREE.Color(0x8ca6c2);
    scene.fog = new THREE.FogExp2(0x8ca6c2, NORMAL_FOG_DENSITY);

    const w = canvasEl?.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1280);
    const h = canvasEl?.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 720);
    camera = new THREE.PerspectiveCamera(72, Math.max(0.5, w / Math.max(1, h)), 0.1, 280);
    camera.rotation.order = 'YXZ';

    // 12:00-Uhr-Mittagslicht (DELTA_SPEC_v1.5 Paket A.1)
    hemiLight = new THREE.HemisphereLight(0x9ec9f2, 0x5c6e84, 1.15);
    scene.add(hemiLight);
    dirLight = new THREE.DirectionalLight(0xfff8eb, 1.75);
    dirLight.position.set(18, 32, 24);
    dirLight.castShadow = false;
    scene.add(dirLight);
    ambientLight = new THREE.AmbientLight(0x9ec9f2, 0.12);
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
        lastViewportW = w;
        lastViewportH = h;
        lastDpr = dpr;
        hasWebGL = true;
      } catch {
        renderer = null;
        hasWebGL = false;
      }
    }
    renderStats.hasWebGL = hasWebGL;

    // Initialize unitBuilders, propBuilders & optional drop-in model lookup hook (non-blocking)
    unitBuilders.init({ preset: presetId });
    propBuilders.init({ preset: presetId });
    activeLoader?.resolveModel?.('scout');
    buildEntityPools();

    propsRoot = new THREE.Group();
    propsRoot.name = 'tw_props';
    scene.add(propsRoot);

    groundSurgeGroup = buildGroundSurgeRing();
    groundSurgeGroup.visible = false;
    propsRoot.add(groundSurgeGroup);

    weatherPool = createWeatherParticlePool(presetId);
    scene.add(weatherPool.mesh);

    if (ctx.arena) loadArena(ctx.arena);
    if (typeof window !== 'undefined' && hasWebGL) {
      window.addEventListener('resize', handleResize);
    }
    disposed = false;
    return api;
  }

  function update(dt = 0) {
    if (disposed) return;
    if (renderer && canvasEl) {
      const curW = Math.max(1, canvasEl.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : lastViewportW));
      const curH = Math.max(1, canvasEl.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : lastViewportH));
      const curDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
      if (curW !== lastViewportW || curH !== lastViewportH || curDpr !== lastDpr) {
        handleResize();
      }
    }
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
    clearBotVisuals();
    clearPropVisuals();
    if (hangarRoot) {
      scene?.remove(hangarRoot);
      disposePropGroup(hangarRoot);
      hangarRoot = null;
    }
    if (groundSurgeGroup) {
      propsRoot?.remove(groundSurgeGroup);
      disposePropGroup(groundSurgeGroup);
      groundSurgeGroup = null;
    }
    if (weatherPool) {
      scene?.remove(weatherPool.mesh);
      weatherPool.dispose();
      weatherPool = null;
    }
    unitBuilders.dispose();
    propBuilders.dispose();
    if (hexRimLine) {
      hexRimLine.geometry?.dispose?.();
      hexRimLine.material?.dispose?.();
      chunkRoot?.remove(hexRimLine);
      hexRimLine = null;
    }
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
    breachWallMat?.dispose?.();
    bushMat?.dispose?.();
    mudMat?.dispose?.();
    iceMat?.dispose?.();
    gateMat?.dispose?.();
    switchMat?.dispose?.();
    beaconMat?.dispose?.();
    solidAtlasMat = null;
    windowGlassMat = null;
    breachWallMat = null;
    bushMat = null;
    mudMat = null;
    iceMat = null;
    gateMat = null;
    switchMat = null;
    beaconMat = null;
    if (botsRoot && scene) scene.remove(botsRoot);
    if (propsRoot && scene) scene.remove(propsRoot);
    if (poolsRoot && scene) scene.remove(poolsRoot);
    if (chunkRoot && scene) scene.remove(chunkRoot);
    botsRoot = null;
    propsRoot = null;
    poolsRoot = null;
    chunkRoot = null;
    ricochetPreviewLine = null;
    ricochetPreviewPositions = null;
    mortarArcLine = null;
    mortarArcPositions = null;
    mortarImpactRing = null;
    muzzleFlashes.length = 0;
    explosionFlashes.length = 0;
    smokeParticles.fill(null);
    renderer?.dispose?.();
    renderer = null;
    scene = null;
    camera = null;
    hasWebGL = false;
    renderStats = { drawCalls: 0, triangles: 0, visibleChunks: 0, totalChunks: 0, activeDecals: 0, activeDebris: 0, activeBlobShadows: 0, hasWebGL: false };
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
    setLighting,
    setArenaTheme,
    isTopDownMode: () => topDownMode,
    setCameraTransform,
    setSceneEntities,
    setGraphicsOptions,
    clampWallDecal,
    spawnDecal,
    spawnCeilingDecal,
    spawnDebrisBurst,
    spawnSmokeCloud,
    spawnMuzzleFlash,
    spawnBotExplosion,
    spawnWindowShatter,
    spawnWreckDebris,
    spawnTracer,
    spawnKillcamBeam,
    setRicochetPreview,
    setMortarPreview,
    clearMortarPreview,
    triggerScreenShake,
    triggerDomeImpact,
    triggerGroundSurge,
    setWeatherEffect,
    setHangarMode,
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
