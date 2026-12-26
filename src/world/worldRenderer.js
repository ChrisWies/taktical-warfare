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
  EPILEPSY_SAFETY_CONFIG,
  GRAPHICS_PRESETS,
  MORTAR_BALLISTICS_CONFIG,
  MUZZLE_FLASH_CONFIG,
  PERF_CONFIG,
  USER_SETTINGS_DEFAULTS,
  WRECK_DECAY_CONFIG,
} from '../config/balanceConfig.js';
import { assetLoader as defaultAssetLoader } from '../core/assetLoader.js';
import { CORE_EVENTS, eventBus as defaultEventBus } from '../core/eventBus.js';
import { TILE, TILE_PROPERTIES } from './arenaRegistry.js';
import { environmentSystem } from './environmentSystem.js';
import { getHexVerticesWorld } from './mazeGenerator.js';
import { ATLAS_SLOTS, textureAtlas as defaultAtlas } from './textureAtlas.js';
import {
  applyVeteranVisuals,
  buildUnitModel,
  computeBotMuzzleOrigin,
  CONTOUR_MAX_DIST_M,
  disposeUnitGroup,
  getInvertedHullMaterial,
  INVERTED_HULL_SCALE,
  unitBuilders,
  updateUnitAnimation,
} from './models/unitBuilders.js';
import {
  buildDomeShield,
  buildFlareOrb,
  buildGroundSurgeRing,
  buildHangarScene,
  buildHeadlightCone,
  buildJammerProp,
  buildTilePrototypeGeometries,
  buildTowCable,
  createWeatherParticlePool,
  disposePropGroup,
  getBreachWallTexture,
  propBuilders,
  triggerDomeImpactSpark,
  updateDomeShieldVisual,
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
const MAX_SMOKE_INSTANCES = 512;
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
const _ptrVec = new THREE.Vector3();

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
  let enemyHomeMat = null;
  let medPadMat = null;
  let beaconMat = null;

  let scorchOverlayMesh = null;
  const dirtyChunkKeys = new Set();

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

  // Ring buffers for decals, debris, tracers, muzzle flashes, explosions, smoke, envParticles, lightning, killcam
  const decals = new Array(MAX_DECAL_INSTANCES).fill(null);
  let decalCursor = 0;
  let decalsDirty = false;
  const debris = new Array(MAX_DEBRIS_INSTANCES).fill(null);
  let debrisCursor = 0;
  let activeDebrisCount = 0;
  const tracers = [];
  const muzzleFlashes = [];
  const explosionFlashes = [];
  const pendingExplosions = [];
  const wreckSmokeEmitters = [];
  const smokeParticles = new Array(MAX_SMOKE_INSTANCES).fill(null);
  let smokeCursor = 0;
  let smokeAlphaAttr = null;
  const MAX_ENV_PARTICLES = 180;
  const envParticles = new Array(MAX_ENV_PARTICLES).fill(null);
  let envParticleCursor = 0;
  const lightningArcs = [];
  let envVfxAccum = 0;
  let ionFlashTimer = 0;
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
  let relayPositions = [];
  let activeBotsRef = [];
  let activeDropsRef = [];
  let activeWrecksRef = [];
  let activeDomesRef = [];
  let activeTowCablesRef = [];
  let activeMortarProjectilesRef = [];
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
    enemyHomeMat?.dispose?.();
    medPadMat?.dispose?.();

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

    const pal = activeAtlas?.getSeasonPalette?.() ?? {};
    breachWallMat = new THREE.MeshLambertMaterial({ map: getBreachWallTexture() });
    bushMat = new THREE.MeshLambertMaterial({ color: pal.bush ?? '#2E5A36' });
    mudMat = new THREE.MeshLambertMaterial({ color: '#3F2E1E' });
    iceMat = isPbr
      ? new THREE.MeshStandardMaterial({ color: '#AEE6FF', roughness: 0.12, metalness: 0.35 })
      : new THREE.MeshLambertMaterial({ color: '#A8E4FF', emissive: '#1E4E6E', emissiveIntensity: 0.28 });
    gateMat = new THREE.MeshLambertMaterial({ color: '#2F3B4A' });
    switchMat = new THREE.MeshLambertMaterial({ color: '#FFD600' });
    enemyHomeMat = new THREE.MeshLambertMaterial({ color: '#7a1f28' });
    medPadMat = new THREE.MeshBasicMaterial({ map: activeAtlas?.getMedPadTexture?.() ?? null });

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
    muzzleGeo.translate(0, 0, 0.30);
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
    const smokeAlphas = new Float32Array(MAX_SMOKE_INSTANCES).fill(1);
    smokeAlphaAttr = new THREE.InstancedBufferAttribute(smokeAlphas, 1);
    smokeGeo.setAttribute('aSmokeAlpha', smokeAlphaAttr);
    const smokeMat = makeGlowMat({ transparent: true, opacity: 0.58, depthWrite: false });
    if (typeof document !== 'undefined') {
      smokeMat.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nattribute float aSmokeAlpha;\nvarying float vSmokeAlpha;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSmokeAlpha = aSmokeAlpha;');
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying float vSmokeAlpha;')
          .replace('#include <dithering_fragment>', 'gl_FragColor.a *= vSmokeAlpha;\n#include <dithering_fragment>');
      };
    }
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

    // 1-Draw-Call Night Headlight Cones Pool (buildHeadlightCone geometry)
    const coneGeo = new THREE.ConeGeometry(1.6, 7.5, 10, 1, true);
    coneGeo.rotateX(Math.PI / 2);
    coneGeo.translate(0, 0, -3.75);
    const coneMat = makeGlowMat({ transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
    poolGeos.push(coneGeo);
    glowPool.headlightCones = new THREE.InstancedMesh(coneGeo, coneMat, MAX_BOT_INSTANCES);
    glowPool.headlightCones.name = 'tw_headlight_cones';
    initInstancedColors(glowPool.headlightCones, MAX_BOT_INSTANCES, '#FFF3C4');
    poolsRoot.add(glowPool.headlightCones);

    // 1-Draw-Call Flare Orbs & Ground Light Circles (buildFlareOrb)
    const flareOrbGeo = new THREE.SphereGeometry(0.28, 8, 8);
    const flareOrbMat = makeGlowMat({ transparent: true, opacity: 0.95, depthWrite: false });
    poolGeos.push(flareOrbGeo);
    glowPool.flareOrbs = new THREE.InstancedMesh(flareOrbGeo, flareOrbMat, 32);
    glowPool.flareOrbs.name = 'tw_flare_orbs';
    initInstancedColors(glowPool.flareOrbs, 32, '#FFCA28');
    poolsRoot.add(glowPool.flareOrbs);

    const flareCircleGeo = new THREE.CircleGeometry(1, 24);
    flareCircleGeo.rotateX(-Math.PI / 2);
    const flareCircleMat = makeGlowMat({ transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending });
    poolGeos.push(flareCircleGeo);
    glowPool.flareGroundCircles = new THREE.InstancedMesh(flareCircleGeo, flareCircleMat, 32);
    glowPool.flareGroundCircles.name = 'tw_flare_ground_circles';
    initInstancedColors(glowPool.flareGroundCircles, 32, '#FFE082');
    poolsRoot.add(glowPool.flareGroundCircles);

    // 1-Draw-Call Air/Ground Event Markers & Solar Relays Ring/Disc Pool
    const eventMarkerGeo = new THREE.RingGeometry(0.84, 1.0, 28);
    eventMarkerGeo.rotateX(-Math.PI / 2);
    const eventMarkerMat = makeGlowMat({ transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false });
    poolGeos.push(eventMarkerGeo);
    glowPool.eventMarkers = new THREE.InstancedMesh(eventMarkerGeo, eventMarkerMat, 64);
    glowPool.eventMarkers.name = 'tw_event_markers';
    initInstancedColors(glowPool.eventMarkers, 64, '#FF3D00');
    poolsRoot.add(glowPool.eventMarkers);

    // 1-Draw-Call Parachute Drop Pool (SUPPLY_DROP / FLARE_DROP 3s descent)
    const paraGeo = new THREE.BoxGeometry(0.95, 0.95, 0.95);
    const paraMat = makeSolidMat();
    poolGeos.push(paraGeo);
    solidPool.parachutes = new THREE.InstancedMesh(paraGeo, paraMat, 16);
    solidPool.parachutes.name = 'tw_parachute_drops';
    initInstancedColors(solidPool.parachutes, 16, '#00E676');
    poolsRoot.add(solidPool.parachutes);

    // 1-Draw-Call Lightning & EMP Chain-Lightning Pool
    const boltGeo = new THREE.BoxGeometry(0.08, 1.0, 0.08);
    const boltMat = makeGlowMat({ transparent: true, opacity: 0.92, depthWrite: false });
    poolGeos.push(boltGeo);
    glowPool.lightningArcs = new THREE.InstancedMesh(boltGeo, boltMat, 48);
    glowPool.lightningArcs.name = 'tw_lightning_arcs';
    initInstancedColors(glowPool.lightningArcs, 48, '#80D8FF');
    poolsRoot.add(glowPool.lightningArcs);

    // 1-Draw-Call Environment Particles Pool (Flamethrower cone, Autumn leaves, Summer dust, Dawn mist, Mud splashes)
    const envPartGeo = new THREE.BoxGeometry(0.22, 0.14, 0.22);
    const envPartMat = makeGlowMat({ transparent: true, opacity: 0.78, depthWrite: false });
    poolGeos.push(envPartGeo);
    solidPool.envParticles = new THREE.InstancedMesh(envPartGeo, envPartMat, MAX_ENV_PARTICLES);
    solidPool.envParticles.name = 'tw_env_particles';
    initInstancedColors(solidPool.envParticles, MAX_ENV_PARTICLES, '#FF9100');
    poolsRoot.add(solidPool.envParticles);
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
      enemyHomeZone: [],
      extraction: [],
      resupply: [],
      medPad: [],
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

    const enemyZone = arena.enemyHomeZone && arena.enemyHomeZone.active !== false ? arena.enemyHomeZone : null;
    for (let z = z0; z < z1; z += 1) {
      for (let x = x0; x < x1; x += 1) {
        if (arena.hexVoidMask?.[z]?.[x] === 1) continue;
        const t = arena.grid[z][x];
        const hasCeil = arena.ceilingMask?.[z]?.[x] === 1 || t === TILE.CEILING;
        if (hasCeil) buckets.ceiling.push([x + 0.5, 3.0, z + 0.5]);

        const inEnemyHome = Boolean(
          enemyZone && t !== TILE.EXTRACTION && TILE_PROPERTIES[t]?.walkable
          && x >= enemyZone.x0 && x <= enemyZone.x1 && z >= enemyZone.z0 && z <= enemyZone.z1,
        );
        if (t === TILE.START_ZONE) buckets.startZone.push([x + 0.5, 0.004, z + 0.5]);
        else if (inEnemyHome) buckets.enemyHomeZone.push([x + 0.5, 0.004, z + 0.5]);
        else if (t === TILE.EXTRACTION) buckets.extraction.push([x + 0.5, 0.006, z + 0.5]);
        else if (t === TILE.RESUPPLY) buckets.resupply.push([x + 0.5, 0.006, z + 0.5]);
        else if (t === TILE.MED_PAD) buckets.medPad.push([x + 0.5, 0.006, z + 0.5]);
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
      enemyHomeZone: enemyHomeMat,
      medPad: medPadMat,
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
      const geo = bName === 'enemyHomeZone' ? prototypeGeos.floor : prototypeGeos[bName];
      const mesh = new THREE.InstancedMesh(geo, mat, items.length);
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
    relayPositions = [];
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
          relayPositions.push({ x: x + 0.5, z: z + 0.5 });
        } else if (t === TILE.RESUPPLY) {
          beaconPositions.push({ x: x + 0.5, y: 0.4, z: z + 0.5, s: [0.32, 0.08, 0.32], color: '#ffb300', pulse: true });
          relayPositions.push({ x: x + 0.5, z: z + 0.5 });
        } else if (t === TILE.MED_PAD) {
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
    if (chunkRoot) chunkRoot.visible = true;
    if (botsRoot) botsRoot.visible = true;
    if (propsRoot) propsRoot.visible = true;
    if (poolsRoot) poolsRoot.visible = true;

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
    if (scorchOverlayMesh) {
      scorchOverlayMesh.geometry?.dispose?.();
      scorchOverlayMesh.material?.dispose?.();
      chunkRoot?.remove(scorchOverlayMesh);
      scorchOverlayMesh = null;
    }
    const scorchTex = activeAtlas.getScorchTexture?.();
    if (scorchTex && arena.width > 0 && arena.height > 0) {
      const sGeo = new THREE.PlaneGeometry(arena.width, arena.height);
      sGeo.rotateX(-Math.PI / 2);
      const sMat = new THREE.MeshBasicMaterial({
        map: scorchTex,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      });
      scorchOverlayMesh = new THREE.Mesh(sGeo, sMat);
      scorchOverlayMesh.name = 'tw_scorch_overlay';
      scorchOverlayMesh.position.set(arena.width * 0.5, 0.012, arena.height * 0.5);
      scorchOverlayMesh.renderOrder = 1;
      chunkRoot.add(scorchOverlayMesh);
    }

    renderStats.totalChunks = chunks.size;
    rebuildStaticBeacons();
    // Reset decals/debris/effects for fresh arena
    decals.fill(null);
    debris.fill(null);
    smokeParticles.fill(null);
    envParticles.fill(null);
    lightningArcs.length = 0;
    tracers.length = 0;
    muzzleFlashes.length = 0;
    explosionFlashes.length = 0;
    pendingExplosions.length = 0;
    wreckSmokeEmitters.length = 0;
    killcamBeam = null;
    clearMortarPreview();
    if (solidPool.decals) {
      initInstancedColors(solidPool.decals, MAX_DECAL_INSTANCES, '#ffffff');
      decalsDirty = false;
    }
  }

  function markTileDirty(gx, gz) {
    if (!arena) return;
    if (gz < 0 || gz >= arena.height || gx < 0 || gx >= arena.width) return;
    const cx = Math.floor(gx / chunkSize);
    const cz = Math.floor(gz / chunkSize);
    dirtyChunkKeys.add(chunkKey(cx, cz));
  }

  function rebuildDirtyChunks() {
    if (dirtyChunkKeys.size === 0) return;
    for (const key of dirtyChunkKeys) {
      const [cxStr, czStr] = key.split('_');
      rebuildChunk(Number(cxStr), Number(czStr));
    }
    dirtyChunkKeys.clear();
  }

  function onSeasonChanged() {
    const pal = activeAtlas?.getSeasonPalette?.();
    if (solidAtlasMat) {
      const nextMap = activeAtlas?.getAlbedoTexture?.();
      if (nextMap) solidAtlasMat.map = nextMap;
      if (solidAtlasMat.map) solidAtlasMat.map.needsUpdate = true;
      solidAtlasMat.needsUpdate = true;
    }
    if (bushMat && pal?.bush) {
      bushMat.color.set(pal.bush);
    }
    for (const key of chunks.keys()) {
      dirtyChunkKeys.add(key);
    }
    rebuildDirtyChunks();
  }

  function updateTile(gx, gz, tileId) {
    if (!arena) return;
    if (gz < 0 || gz >= arena.height || gx < 0 || gx >= arena.width) return;
    arena.grid[gz][gx] = tileId;
    const cx = Math.floor(gx / chunkSize);
    const cz = Math.floor(gz / chunkSize);
    rebuildChunk(cx, cz);
    if (tileId === TILE.RESUPPLY || tileId === TILE.MED_PAD || tileId === TILE.FLOOR) {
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
    } else if (ny > 0.5) {
      // Floor surface: keep decals flat horizontally at y=0.018 and inside bounds
      cy = 0.018;
      if (arena?.width && arena?.height) {
        cx = Math.max(half, Math.min(arena.width - half, cx));
        cz = Math.max(half, Math.min(arena.height - half, cz));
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
    size = 0.75,
    windAmp = 0.35,
    windFreq = 1.2,
    growScale = 1.4,
    fadeAlpha = true,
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
        size: size + Math.random() * 0.6,
        color,
        age: 0,
        ttl: ttl * (0.8 + Math.random() * 0.4),
        windPhase: Math.random() * Math.PI * 2,
        windAmp,
        windFreq,
        growScale,
        fadeAlpha,
      };
      smokeCursor = (smokeCursor + 1) % MAX_SMOKE_INSTANCES;
    }
  }

  function spawnMuzzleFlash(
    pos,
    dirOrYaw = 0,
    color = '#ffaa22',
    duration = MUZZLE_FLASH_CONFIG.defaultDurationSec,
    scale = 1.0,
  ) {
    if (!pos) return;
    const clampedDuration = Math.max(0.01, Math.min(duration, MUZZLE_FLASH_CONFIG.epilepsyCapSec));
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
      ttl: clampedDuration,
      maxTtl: clampedDuration,
      scale,
    });
  }

  const HEAVY_EXPLOSION_CHASSIS = new Set(['siege_tank', 'light_apc', 'heavy_mortar_walker', 'awacs_rover', 'juggernaut']);

  function spawnBotExplosion({ x, y = 0, z, color = '#4d5b68', radius = 0.6, chassisId = null, hitPoint = null } = {}) {
    const safeRadius = Math.max(0.25, Number(radius) || 0.55);
    const sizeFactor = Math.max(0.35, Math.min(4.5, Math.pow(safeRadius / 0.55, 1.35)));
    if (chassisId && HEAVY_EXPLOSION_CHASSIS.has(chassisId)) {
      // Stage 1 (t = 0.0s): Bright spark/metal burst at hit point + short dry bang
      const hx = hitPoint?.x ?? x;
      const hy = hitPoint?.y ?? (y + 0.85);
      const hz = hitPoint?.z ?? z;
      if (explosionFlashes.length >= MAX_EXPLOSION_FLASHES) explosionFlashes.shift();
      explosionFlashes.push({
        x: hx,
        y: hy,
        z: hz,
        radius: 0.6 * Math.min(1.8, Math.sqrt(sizeFactor)),
        age: 0,
        ttl: 0.14,
        color: '#fff3b0',
      });
      spawnDebrisBurst({
        x: hx,
        y: hy,
        z: hz,
        count: Math.max(8, Math.min(28, Math.round(10 * Math.sqrt(sizeFactor)))),
        color: '#ffe082',
        speed: 6.2 + Math.min(3.5, sizeFactor * 0.9),
        size: 0.65 * Math.min(1.8, Math.pow(sizeFactor, 0.45)),
        fallSec: 0.55,
        sinkAfterSec: 0.75,
      });
      defaultEventBus.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'bot_hit' });
      // Schedule Stage 2 (t = 0.25s): Main fireball explosion + debris + deep blast + smoke coupled to wreck decay
      pendingExplosions.push({
        delay: 0.25,
        x,
        y,
        z,
        radius: Math.max(0.85, safeRadius * Math.pow(sizeFactor, 0.35)),
        sizeFactor,
        color,
      });
      return;
    }

    if (explosionFlashes.length >= MAX_EXPLOSION_FLASHES) explosionFlashes.shift();
    explosionFlashes.push({
      x,
      y: y + 0.45 + 0.25 * Math.min(2.0, sizeFactor),
      z,
      radius: Math.max(0.32, safeRadius * (0.75 + 0.35 * Math.min(2.5, sizeFactor))),
      age: 0,
      ttl: 0.20,
      color: '#ff9e22',
    });
    const debrisCount = Math.max(4, Math.min(28, Math.round((6 + Math.floor(Math.random() * 5)) * Math.pow(sizeFactor, 0.65))));
    spawnDebrisBurst({
      x,
      y: y + 0.55,
      z,
      count: debrisCount,
      color,
      speed: 4.0 + Math.min(4.8, sizeFactor * 1.4),
      size: Math.max(0.55, Math.min(2.6, 1.05 * Math.pow(sizeFactor, 0.5))),
      fallSec: WRECK_DECAY_CONFIG.small.fallSec,
      sinkAfterSec: WRECK_DECAY_CONFIG.small.sinkAfterSec,
    });
    spawnSmokeCloud({
      x,
      y: y + 0.4,
      z,
      count: Math.max(4, Math.min(20, Math.round(6 * Math.pow(sizeFactor, 0.65)))),
      color: '#464e59',
      spread: Math.max(0.45, Math.min(2.0, 0.65 * Math.pow(sizeFactor, 0.5))),
      riseSpeed: 1.5 + Math.min(1.4, sizeFactor * 0.4),
      size: Math.max(0.45, Math.min(1.6, 0.62 * Math.pow(sizeFactor, 0.45))),
      ttl: Math.min(2.6, 1.2 + sizeFactor * 0.3),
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

  function setMortarProjectiles(projectiles = []) {
    activeMortarProjectilesRef = Array.isArray(projectiles) ? projectiles : [];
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

  function spawnSmoke(x, y = 0.4, z = 0, opts = {}) {
    spawnSmokeCloud({ x, y, z, ...opts });
  }

  function spawnDebris(x, y = 0.4, z = 0, opts = {}) {
    spawnDebrisBurst({ x, y, z, ...opts });
  }

  function spawnExplosionFlash(x, y = 0.5, z = 0, radius = 1.8, color = '#ff8f00', ttl = 0.25) {
    if (explosionFlashes.length >= MAX_EXPLOSION_FLASHES) explosionFlashes.shift();
    explosionFlashes.push({ x, y, z, radius, age: 0, ttl, color });
  }

  function spawnEnvParticle(p) {
    envParticles[envParticleCursor] = {
      x: p.x ?? 0,
      y: p.y ?? 0.5,
      z: p.z ?? 0,
      vx: p.vx ?? 0,
      vy: p.vy ?? 0,
      vz: p.vz ?? 0,
      sx: p.sx ?? 1,
      sy: p.sy ?? 1,
      sz: p.sz ?? 1,
      rx: p.rx ?? 0,
      ry: p.ry ?? 0,
      color: p.color ?? '#ff9100',
      age: 0,
      ttl: p.ttl ?? 0.8,
      gravity: p.gravity ?? 0,
      windFactor: p.windFactor ?? 0,
    };
    envParticleCursor = (envParticleCursor + 1) % MAX_ENV_PARTICLES;
  }

  function spawnFlamethrowerCone(origin, dir, range = 8.0) {
    if (!origin || !dir) return;
    const density = Math.max(0.25, particleDensity);
    const count = Math.max(2, Math.round(7 * density));
    const len = Math.hypot(dir.x ?? 0, dir.y ?? 0, dir.z ?? 0) || 1;
    const dx = (dir.x ?? 0) / len;
    const dy = (dir.y ?? 0) / len;
    const dz = (dir.z ?? 0) / len;
    for (let i = 0; i < count; i += 1) {
      const spread = 0.16;
      const vx = (dx + (Math.random() - 0.5) * spread) * (range * 2.1);
      const vy = (dy + (Math.random() - 0.5) * spread) * (range * 2.1) + 0.4;
      const vz = (dz + (Math.random() - 0.5) * spread) * (range * 2.1);
      spawnEnvParticle({
        x: origin.x + dx * 0.45,
        y: origin.y + dy * 0.45,
        z: origin.z + dz * 0.45,
        vx,
        vy,
        vz,
        sx: 1.6 + Math.random() * 1.2,
        sy: 1.6 + Math.random() * 1.2,
        sz: 1.6 + Math.random() * 1.2,
        color: i % 2 === 0 ? '#FF6D00' : '#FFD600',
        ttl: 0.42,
        windFactor: 0.15,
      });
    }
  }

  function spawnEmpChainArc(fromPos, toPos, color = '#00E5FF', ttl = 0.35) {
    if (!fromPos || !toPos) return;
    if (lightningArcs.length >= 48) lightningArcs.shift();
    lightningArcs.push({
      x1: fromPos.x ?? 0,
      y1: fromPos.y ?? 0.9,
      z1: fromPos.z ?? 0,
      x2: toPos.x ?? 0,
      y2: toPos.y ?? 0.9,
      z2: toPos.z ?? 0,
      color,
      ttl,
      maxTtl: ttl,
    });
  }

  function setWeatherEffect(mode = 'CLEAR') {
    weatherMode = mode || 'CLEAR';
    if (!weatherPool) return;
    weatherPool.mode = weatherMode;
    if (weatherMode === 'SNOW' || weatherMode === 'BLIZZARD') {
      weatherPool.mat.color.set('#E6F4FF');
      weatherPool.mat.opacity = 0.78;
    } else if (weatherMode === 'SANDSTORM') {
      weatherPool.mat.color.set('#D8A86C');
      weatherPool.mat.opacity = 0.72;
    } else if (weatherMode === 'ION_STORM') {
      weatherPool.mat.color.set('#9E7BFF');
      weatherPool.mat.opacity = 0.65;
    } else if (weatherMode === 'DENSE_FOG') {
      weatherPool.mat.color.set('#CBD5E1');
      weatherPool.mat.opacity = 0.28;
    } else if (weatherMode === 'RAIN_HEAVY') {
      weatherPool.mat.color.set('#90CAF9');
      weatherPool.mat.opacity = 0.68;
    } else {
      weatherPool.mat.color.set('#B3E5FC');
      weatherPool.mat.opacity = 0.52;
    }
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
      if (!bot || (bot.hp <= 0 && !bot.isCrashing)) continue;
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
      if (bot.isCrashing) {
        group.rotation.set(bot.crashRot?.x ?? 0, bot.crashRot?.y ?? yaw, bot.crashRot?.z ?? 0);
      } else {
        group.rotation.set(0, yaw, 0);
      }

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
          !bot.isCrashing &&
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
        if (!bot.isCrashing && (bot.markedTimer > 0 || (bot.veteranRank ?? 0) > 0) && starIdx < MAX_BOT_INSTANCES) {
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
        if (deadMatch && !deadMatch._explosionTriggered) {
          deadMatch._explosionTriggered = true;
          spawnBotExplosion({
            x: entry.lastX,
            y: entry.lastY,
            z: entry.lastZ,
            radius: CHASSIS_STATS[entry.chassisId]?.radius ?? 0.6,
            chassisId: entry.chassisId,
            hitPoint: deadMatch._lastHitPoint ?? null,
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
      const flicker = 0.78 + Math.sin(timeAccum * EPILEPSY_SAFETY_CONFIG.maxLampFlickerRadPerSec + lp.x * 2.1) * 0.12;
      _pos.set(lp.x, lp.y, lp.z);
      _quat.identity();
      _scale.set(0.6 * flicker, 0.08, 0.22);
      _m4.compose(_pos, _quat, _scale);
      glowPool.beacons.setMatrixAt(bIdx, _m4);
      _color.set('#ffe9a8');
      glowPool.beacons.setColorAt(bIdx, _color);
      bIdx += 1;
    }
    for (let i = 0; i < activeMortarProjectilesRef.length && bIdx < MAX_BEACON_INSTANCES; i += 1) {
      const mp = activeMortarProjectilesRef[i];
      if (!mp || !(mp.visibleArc ?? mp.weaponDef?.visibleArc)) continue;
      const curVx = (mp.vx ?? 0) + (mp.windVx ?? 0);
      const curVy = (mp.vy ?? 0) - (mp.gravity ?? MORTAR_BALLISTICS_CONFIG.gravity) * (mp.elapsed ?? 0);
      const curVz = (mp.vz ?? 0) + (mp.windVz ?? 0);
      _pos.set(mp.x, mp.y, mp.z);
      _dir.set(curVx, curVy, curVz);
      if (_dir.lengthSq() > 1e-6) {
        _dir.normalize();
      } else {
        _dir.set(0, 1, 0);
      }
      _quat.setFromUnitVectors(_zAxis, _dir);
      _rollQuat.setFromAxisAngle(_dir, (mp.elapsed ?? 0) * 14.0);
      _quat.premultiply(_rollQuat);
      _scale.set(0.24, 0.24, 0.62);
      _m4.compose(_pos, _quat, _scale);
      glowPool.beacons.setMatrixAt(bIdx, _m4);
      _color.set(getTeamColor(mp.team ?? mp.shooter?.team ?? 'NEUTRAL_HOSTILE'));
      glowPool.beacons.setColorAt(bIdx, _color);
      bIdx += 1;
      // Compact trailing smoke puff along mortar shell path
      if (((mp.elapsed ?? 0) * 60) % 2 < 1) {
        spawnSmoke(
          mp.x - _dir.x * 0.3,
          mp.y - _dir.y * 0.3,
          mp.z - _dir.z * 0.3,
          { count: 1, ttl: 0.42, scale: 0.22, growScale: 0.48, color: '#6b7280', spread: 0.08 },
        );
      }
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
        updateDomeShieldVisual(dGroup, dome, timeAccum, dome.team === activeSlotTeam);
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

    // Update 1-Draw-Call Weather Particle Pool (coupled to windVec)
    const wv = environmentSystem.getWindVec?.() ?? { x: 1.5, z: 0.5, speed: 1.5 };
    const envWeather = environmentSystem.getWeather?.() ?? weatherMode;
    const envSeason = environmentSystem.getSeason?.() ?? activeAtlas?.getSeasonId?.() ?? 'INDUSTRIAL';
    const envPhase = environmentSystem.getTimePhase?.() ?? 'DAY';
    const envHour = environmentSystem.getClockHour?.() ?? 12.0;

    // Ground wetness & evening glare tint on solidAtlasMat
    if (solidAtlasMat) {
      if (envWeather === 'RAIN_HEAVY') solidAtlasMat.color.set('#7E8A96');
      else if (envWeather === 'RAIN_LIGHT') solidAtlasMat.color.set('#A5B2BF');
      else if (envPhase === 'EVENING') solidAtlasMat.color.set('#FFD9C4');
      else solidAtlasMat.color.set('#FFFFFF');
    }

    const activeWeatherVis = envWeather !== 'CLEAR' || envSeason === 'WINTER';
    if (weatherPool && activeWeatherVis) {
      weatherPool.mesh.visible = true;
      const cx = camera?.position?.x ?? 0;
      const cz = camera?.position?.z ?? 0;
      const isSnow = envWeather === 'BLIZZARD' || envWeather === 'SNOW' || (envWeather === 'CLEAR' && envSeason === 'WINTER');
      const isSand = envWeather === 'SANDSTORM';
      const isFog = envWeather === 'DENSE_FOG';
      const isHeavy = envWeather === 'RAIN_HEAVY' || envWeather === 'BLIZZARD';

      if (isSnow) weatherPool.mat.color.set('#E6F4FF');
      else if (isSand) weatherPool.mat.color.set('#D8A86C');
      else if (envWeather === 'ION_STORM') weatherPool.mat.color.set('#9E7BFF');
      else if (isFog) weatherPool.mat.color.set('#CBD5E1');
      else weatherPool.mat.color.set('#90CAF9');

      // Tilt rain/snow streaks along windVec
      if (isSand) {
        _dir.set(wv.x || 1, -0.15, wv.z || 0.2).normalize();
      } else {
        _dir.set(wv.x * 0.42, -1, wv.z * 0.42).normalize();
      }
      _quat.setFromUnitVectors(_up, _dir);

      const windDriftX = wv.x * (isSand ? 3.2 : isSnow ? 1.3 : 1.1);
      const windDriftZ = wv.z * (isSand ? 3.2 : isSnow ? 1.3 : 1.1);
      const activeCount = isHeavy || isSand ? weatherPool.count : Math.floor(weatherPool.count * 0.75);
      for (let i = 0; i < weatherPool.count; i += 1) {
        if (i >= activeCount) {
          weatherPool.mesh.setMatrixAt(i, ZERO_SCALE_MATRIX);
          continue;
        }
        const p = weatherPool.particles[i];
        p.y -= (isSnow ? p.speed * 0.28 : isFog ? p.speed * 0.1 : isSand ? p.speed * 0.35 : p.speed * (isHeavy ? 1.35 : 1.0)) * dt;
        p.x += windDriftX * dt;
        p.z += windDriftZ * dt;
        if (p.y < 0.2) p.y = 16.0;
        if (p.x > 20) p.x -= 40;
        if (p.x < -20) p.x += 40;
        if (p.z > 20) p.z -= 40;
        if (p.z < -20) p.z += 40;
        _pos.set(cx + p.x, p.y, cz + p.z);
        if (isSnow) _scale.set(2.2, 0.35, 2.2);
        else if (isSand) _scale.set(1.4, 1.8, 1.4);
        else if (isFog) _scale.set(6.0, 0.4, 6.0);
        else _scale.set(0.75, isHeavy ? 1.9 : 1.3, 0.75);
        _m4.compose(_pos, _quat, _scale);
        weatherPool.mesh.setMatrixAt(i, _m4);
      }
      weatherPool.mesh.instanceMatrix.needsUpdate = true;
    } else if (weatherPool) {
      weatherPool.mesh.visible = false;
    }

    // 5b. 1-Draw-Call Night Headlight Cones (20:00–05:00, disabled for STEALTH_DARK)
    if (glowPool.headlightCones) {
      let hcIdx = 0;
      if (envPhase === 'NIGHT') {
        for (let i = 0; i < activeBotsRef.length && hcIdx < MAX_BOT_INSTANCES; i += 1) {
          const b = activeBotsRef[i];
          if (!b || b.hp <= 0) continue;
          const chassis = CHASSIS_STATS[b.chassisId];
          const lightsOn = b.headlightsOn ?? (b.envReflex !== 'STEALTH_DARK' && (chassis?.unitClass === 'Vehicle' || b.envReflex === 'AGGRESSIVE_LIGHTS' || b.isPlayerControlled));
          if (!lightsOn || b.envReflex === 'STEALTH_DARK') continue;
          _pos.set(b.x, (b.y ?? 0) + 0.65, b.z);
          _euler.set(0, b.yaw ?? 0, 0);
          _quat.setFromEuler(_euler);
          _scale.setScalar(1.0);
          _m4.compose(_pos, _quat, _scale);
          glowPool.headlightCones.setMatrixAt(hcIdx, _m4);
          hcIdx += 1;
        }
      }
      glowPool.headlightCones.count = hcIdx;
      glowPool.headlightCones.instanceMatrix.needsUpdate = true;
    }

    // 5c. 1-Draw-Call Flare Orbs & Ground Light Circles (18–30m)
    if (glowPool.flareOrbs && glowPool.flareGroundCircles) {
      const lightZones = environmentSystem.getActiveLightZones?.() ?? [];
      let fIdx = 0;
      for (let i = 0; i < lightZones.length && fIdx < 32; i += 1) {
        const lz = lightZones[i];
        const bobY = 3.2 + Math.sin(timeAccum * 2.5 + i) * 0.25;
        _pos.set(lz.x, bobY, lz.z);
        _quat.identity();
        _scale.setScalar(1.0 + Math.sin(timeAccum * 8 + i) * 0.08);
        _m4.compose(_pos, _quat, _scale);
        glowPool.flareOrbs.setMatrixAt(fIdx, _m4);

        _pos.set(lz.x, 0.05, lz.z);
        _scale.set(lz.radius, 1, lz.radius);
        _m4.compose(_pos, _quat, _scale);
        glowPool.flareGroundCircles.setMatrixAt(fIdx, _m4);
        fIdx += 1;
      }
      glowPool.flareOrbs.count = fIdx;
      glowPool.flareOrbs.instanceMatrix.needsUpdate = true;
      glowPool.flareGroundCircles.count = fIdx;
      glowPool.flareGroundCircles.instanceMatrix.needsUpdate = true;
    }

    // 5d. 1-Draw-Call Air/Ground Event Markers, Thermal Vents, Sinkholes & DAY Solar Trickle
    if (glowPool.eventMarkers) {
      let emIdx = 0;
      let pIdx = 0;
      const pendingAir = environmentSystem.getPendingAirEvents?.() ?? [];
      const pendingGnd = environmentSystem.getPendingGroundEvents?.() ?? [];
      const activeZones = environmentSystem.getActiveGroundZones?.() ?? [];
      const driftM = environmentSystem.getParachuteDriftMeters?.() ?? 1.5;
      const wNormX = wv.speed > 0.01 ? wv.x / wv.speed : 0;
      const wNormZ = wv.speed > 0.01 ? wv.z / wv.speed : 0;

      for (const evt of pendingAir) {
        if (emIdx >= 64) break;
        const pulse = 0.88 + Math.sin(timeAccum * 9) * 0.12;
        if (evt.type === 'AIRSTRIKE_RUN') {
          const len = Math.hypot(evt.dirX ?? 1, evt.dirZ ?? 0) || 1;
          const ux = (evt.dirX ?? 1) / len;
          const uz = (evt.dirZ ?? 0) / len;
          for (let b = 0; b < 5 && emIdx < 64; b += 1) {
            const off = (b - 2) * 3.5;
            _pos.set(evt.x + ux * off, 0.07, evt.z + uz * off);
            _quat.identity();
            const r = evt.stage === 'WARNING_CIRCLE' ? 3.2 * pulse : 2.2;
            _scale.set(r, 1, r);
            _m4.compose(_pos, _quat, _scale);
            glowPool.eventMarkers.setMatrixAt(emIdx, _m4);
            _color.set(evt.stage === 'WARNING_CIRCLE' ? '#FF1744' : '#FF5252');
            glowPool.eventMarkers.setColorAt(emIdx, _color);
            emIdx += 1;
          }
        } else {
          const r = evt.type === 'EMP_BOMBING' ? 15 : evt.type === 'FLARE_DROP' ? 25 : 4.5;
          const col = evt.type === 'EMP_BOMBING' ? '#00E5FF'
            : evt.type === 'SUPPLY_DROP' ? '#00E676'
            : evt.type === 'FLARE_DROP' ? '#FFAB00'
            : '#FF9100';
          _pos.set(evt.x, 0.07, evt.z);
          _quat.identity();
          _scale.set(r * pulse, 1, r * pulse);
          _m4.compose(_pos, _quat, _scale);
          glowPool.eventMarkers.setMatrixAt(emIdx, _m4);
          _color.set(col);
          glowPool.eventMarkers.setColorAt(emIdx, _color);
          emIdx += 1;

          // 3s Parachute descent for SUPPLY_DROP / FLARE_DROP
          if ((evt.type === 'SUPPLY_DROP' || evt.type === 'FLARE_DROP') && evt.timerSec <= 3.0 && solidPool.parachutes && pIdx < 16) {
            const prog = 1 - Math.max(0, evt.timerSec) / 3.0;
            const px = evt.x + wNormX * driftM * prog;
            const pz = evt.z + wNormZ * driftM * prog;
            const py = 18 * (1 - prog) + 0.5;
            _pos.set(px, py, pz);
            _euler.set(wv.z * 0.04, timeAccum * 0.8, -wv.x * 0.04);
            _quat.setFromEuler(_euler);
            _scale.setScalar(1.0);
            _m4.compose(_pos, _quat, _scale);
            solidPool.parachutes.setMatrixAt(pIdx, _m4);
            _color.set(evt.type === 'FLARE_DROP' ? '#FFAB00' : '#00E676');
            solidPool.parachutes.setColorAt(pIdx, _color);
            pIdx += 1;
          }
        }
      }

      for (const ge of pendingGnd) {
        if (emIdx >= 64) break;
        const pulse = 0.85 + Math.sin(timeAccum * 10) * 0.15;
        const r = ge.type === 'SINKHOLE_MUD' ? 12 : ge.type === 'THERMAL_VENT' ? 8 : 10;
        const col = ge.type === 'GROUND_SURGE' ? '#00E5FF' : ge.type === 'SINKHOLE_MUD' ? '#8D6E63' : '#FF6D00';
        _pos.set(ge.x, 0.07, ge.z);
        _quat.identity();
        _scale.set(r * pulse, 1, r * pulse);
        _m4.compose(_pos, _quat, _scale);
        glowPool.eventMarkers.setMatrixAt(emIdx, _m4);
        _color.set(col);
        glowPool.eventMarkers.setColorAt(emIdx, _color);
        emIdx += 1;
      }

      for (const gz of activeZones) {
        if (emIdx >= 64) break;
        if (gz.type === 'THERMAL_VENT') {
          _pos.set(gz.x, 0.07, gz.z);
          _quat.identity();
          _scale.set(gz.radius ?? 6, 1, gz.radius ?? 6);
          _m4.compose(_pos, _quat, _scale);
          glowPool.eventMarkers.setMatrixAt(emIdx, _m4);
          _color.set('#FF9100');
          glowPool.eventMarkers.setColorAt(emIdx, _color);
          emIdx += 1;
          if (emIdx < 64) {
            const coreR = (gz.coreRadius ?? 3) * (0.9 + Math.sin(timeAccum * 8) * 0.1);
            _scale.set(coreR, 1, coreR);
            _m4.compose(_pos, _quat, _scale);
            glowPool.eventMarkers.setMatrixAt(emIdx, _m4);
            _color.set('#FF3D00');
            glowPool.eventMarkers.setColorAt(emIdx, _color);
            emIdx += 1;
          }
        } else if (gz.type === 'SINKHOLE_MUD') {
          _pos.set(gz.x, 0.06, gz.z);
          _quat.identity();
          _scale.set(gz.radius ?? 12, 1, gz.radius ?? 12);
          _m4.compose(_pos, _quat, _scale);
          glowPool.eventMarkers.setMatrixAt(emIdx, _m4);
          _color.set('#4E342E');
          glowPool.eventMarkers.setColorAt(emIdx, _color);
          emIdx += 1;
        }
      }

      // DAY SOLAR_TRICKLE subtle golden glow on relays
      if (envPhase === 'DAY') {
        const pulse = 0.9 + Math.sin(timeAccum * 2.5) * 0.1;
        for (let i = 0; i < relayPositions.length && emIdx < 64; i += 1) {
          const rp = relayPositions[i];
          _pos.set(rp.x, 0.06, rp.z);
          _quat.identity();
          _scale.set(1.2 * pulse, 1, 1.2 * pulse);
          _m4.compose(_pos, _quat, _scale);
          glowPool.eventMarkers.setMatrixAt(emIdx, _m4);
          _color.set('#FFD54F');
          glowPool.eventMarkers.setColorAt(emIdx, _color);
          emIdx += 1;
        }
      }

      // Active Mortar Impact Target Rings (combined: steady team-colored outer ring + inner <=1Hz pulsing red impact ring)
      for (let i = 0; i < activeMortarProjectilesRef.length && emIdx < 64; i += 1) {
        const mp = activeMortarProjectilesRef[i];
        if (!mp || !(mp.impactMarker ?? mp.weaponDef?.impactMarker) || !mp.impactPos) continue;
        const remaining = Math.max(0, (mp.flightTime ?? 0) - (mp.elapsed ?? 0));
        const warnSec = mp.impactWarnSec ?? mp.weaponDef?.impactWarnSec ?? MORTAR_BALLISTICS_CONFIG.impactWarnSec;
        const baseR = Math.max(0.5, mp.splashRadius ?? 3.0);
        const impactX = mp.impactPos.x;
        const impactY = mp.impactPos.y ?? 0;
        const impactZ = mp.impactPos.z;

        // Outer ring: permanent throughout flight, steady team color
        _pos.set(impactX, impactY + 0.07, impactZ);
        _quat.identity();
        _scale.set(baseR, 1, baseR);
        _m4.compose(_pos, _quat, _scale);
        glowPool.eventMarkers.setMatrixAt(emIdx, _m4);
        _color.set(getTeamColor(mp.team ?? mp.shooter?.team ?? 'NEUTRAL_HOSTILE'));
        glowPool.eventMarkers.setColorAt(emIdx, _color);
        emIdx += 1;

        // Inner ring: pulsing red (<=1Hz epilepsy-safe) strictly inside outer ring during final warnSec
        if (remaining <= warnSec && emIdx < 64) {
          const warnOmega = Math.min(
            EPILEPSY_SAFETY_CONFIG.maxLampFlickerRadPerSec,
            EPILEPSY_SAFETY_CONFIG.maxPulseHz * Math.PI * 2,
          );
          const warnProgress = warnSec > 0 ? Math.max(0, Math.min(1, 1 - remaining / warnSec)) : 1;
          const pulseWave = 0.5 + 0.5 * Math.sin(timeAccum * warnOmega);
          const innerR = baseR * (0.34 + warnProgress * 0.28 + pulseWave * 0.14);
          _pos.set(impactX, impactY + 0.085, impactZ);
          _quat.identity();
          _scale.set(innerR, 1, innerR);
          _m4.compose(_pos, _quat, _scale);
          glowPool.eventMarkers.setMatrixAt(emIdx, _m4);
          _color.set('#ff1744');
          glowPool.eventMarkers.setColorAt(emIdx, _color);
          emIdx += 1;
        }
      }

      glowPool.eventMarkers.count = emIdx;
      glowPool.eventMarkers.instanceMatrix.needsUpdate = true;
      if (glowPool.eventMarkers.instanceColor) glowPool.eventMarkers.instanceColor.needsUpdate = true;
      if (solidPool.parachutes) {
        solidPool.parachutes.count = pIdx;
        solidPool.parachutes.instanceMatrix.needsUpdate = true;
        if (solidPool.parachutes.instanceColor) solidPool.parachutes.instanceColor.needsUpdate = true;
      }
    }

    // 5e. Periodic Environment VFX Spawner (DAWN_MIST, AUTUMN leaves, SUMMER tank dust, THERMAL_VENT steam, ION_STORM lightning, burning bots)
    envVfxAccum += dt;
    if (envVfxAccum >= 0.12) {
      envVfxAccum = 0;
      const cx = camera?.position?.x ?? (arena ? arena.width * 0.5 : 20);
      const cz = camera?.position?.z ?? (arena ? arena.height * 0.5 : 20);

      // DAWN_MIST (MORNING 05:00-08:00) or DENSE_FOG wisps
      if ((envPhase === 'MORNING' || envHour < 8.0) || envWeather === 'DENSE_FOG') {
        spawnEnvParticle({
          x: cx + (Math.random() - 0.5) * 28,
          y: 0.35 + Math.random() * 0.5,
          z: cz + (Math.random() - 0.5) * 28,
          vx: wv.x * 0.5,
          vy: 0.05,
          vz: wv.z * 0.5,
          sx: 6.5,
          sy: 0.6,
          sz: 6.5,
          color: envWeather === 'DENSE_FOG' ? '#B0BEC5' : '#CFD8DC',
          ttl: 2.4,
          windFactor: 0.5,
        });
      }

      // AUTUMN falling leaves + occasional leaf decal
      if (envSeason === 'AUTUMN') {
        const leafColors = ['#E65100', '#FFB300', '#BF360C', '#D84315'];
        const lx = cx + (Math.random() - 0.5) * 26;
        const lz = cz + (Math.random() - 0.5) * 26;
        spawnEnvParticle({
          x: lx,
          y: 5.5 + Math.random() * 3.0,
          z: lz,
          vx: wv.x * 0.7 + (Math.random() - 0.5) * 0.8,
          vy: -1.3 - Math.random() * 0.6,
          vz: wv.z * 0.7 + (Math.random() - 0.5) * 0.8,
          sx: 0.75,
          sy: 0.25,
          sz: 0.75,
          color: leafColors[Math.floor(Math.random() * leafColors.length)],
          ttl: 3.5,
          windFactor: 0.8,
        });
        if (Math.random() < 0.25 && arena && lx > 1 && lz > 1 && lx < arena.width - 1 && lz < arena.height - 1) {
          spawnDecal({
            x: lx,
            y: 0.018,
            z: lz,
            nx: 0,
            ny: 1,
            nz: 0,
            color: leafColors[Math.floor(Math.random() * leafColors.length)],
            scale: 0.55,
          });
        }
      }

      // RAIN_HEAVY puddles
      if (envWeather === 'RAIN_HEAVY' && arena && Math.random() < 0.35) {
        const px = Math.max(1, Math.min(arena.width - 1, cx + (Math.random() - 0.5) * 22));
        const pz = Math.max(1, Math.min(arena.height - 1, cz + (Math.random() - 0.5) * 22));
        spawnDecal({
          x: px,
          y: 0.018,
          z: pz,
          nx: 0,
          ny: 1,
          nz: 0,
          color: '#263849',
          scale: 1.4,
        });
      }

      // THERMAL_VENT rising steam/smoke plumes (capped #9)
      for (const gz of (environmentSystem.getActiveGroundZones?.() ?? [])) {
        if (gz.type === 'THERMAL_VENT') {
          spawnSmokeCloud({
            x: gz.x + (Math.random() - 0.5) * 2.0,
            y: 0.3,
            z: gz.z + (Math.random() - 0.5) * 2.0,
            count: 1,
            color: '#FFE0B2',
            riseSpeed: 3.8,
            ttl: 1.1,
          });
        }
      }

      // Bot movement dust (SUMMER tanks), mud splashes, and burning flames
      for (const b of activeBotsRef) {
        if (!b || b.hp <= 0) continue;
        const speed = Math.hypot(b.vx ?? 0, b.vz ?? 0);
        const gx = Math.floor(b.x);
        const gz = Math.floor(b.z);
        const tile = arena?.grid?.[gz]?.[gx];
        if (speed > 0.6) {
          if (envSeason === 'SUMMER' && (b.chassisId === 'siege_tank' || b.chassisId === 'light_apc' || b.chassisId === 'awacs_rover')) {
            spawnSmokeCloud({ x: b.x, y: 0.2, z: b.z, count: 1, color: '#B5A68A', riseSpeed: 0.8, ttl: 0.9 });
          }
          if (tile === TILE.MUD) {
            spawnEnvParticle({
              x: b.x + (Math.random() - 0.5) * 0.6,
              y: 0.25,
              z: b.z + (Math.random() - 0.5) * 0.6,
              vx: (Math.random() - 0.5) * 2.5,
              vy: 1.8 + Math.random() * 1.2,
              vz: (Math.random() - 0.5) * 2.5,
              sx: 0.6,
              sy: 0.6,
              sz: 0.6,
              color: '#4E342E',
              ttl: 0.45,
              gravity: 9.8,
            });
          }
        }
        if ((b.burningTimer ?? 0) > 0) {
          spawnEnvParticle({
            x: b.x + (Math.random() - 0.5) * 0.5,
            y: (b.y ?? 0) + 0.8,
            z: b.z + (Math.random() - 0.5) * 0.5,
            vx: wv.x * 0.3,
            vy: 2.2,
            vz: wv.z * 0.3,
            sx: 1.2,
            sy: 1.5,
            sz: 1.2,
            color: Math.random() < 0.5 ? '#FF6D00' : '#FFD600',
            ttl: 0.35,
          });
          spawnSmokeCloud({ x: b.x, y: (b.y ?? 0) + 1.1, z: b.z, count: 1, color: '#373A40', riseSpeed: 2.0, ttl: 0.9 });
        }
        if (envWeather === 'ION_STORM' && ((b.shieldHits ?? 0) > 0 || b.aegisShieldActive) && Math.random() < 0.35) {
          spawnEmpChainArc(
            { x: b.x + (Math.random() - 0.5) * 0.8, y: (b.y ?? 0) + 0.4, z: b.z + (Math.random() - 0.5) * 0.8 },
            { x: b.x + (Math.random() - 0.5) * 0.8, y: (b.y ?? 0) + 1.5, z: b.z + (Math.random() - 0.5) * 0.8 },
            '#B388FF',
            0.18,
          );
        }
      }
    }

    // ION_STORM sky lightning discharges
    if (envWeather === 'ION_STORM') {
      ionFlashTimer -= dt;
      if (ionFlashTimer <= 0) {
        ionFlashTimer = 0.5 + Math.random() * 1.4;
        const cx = camera?.position?.x ?? (arena ? arena.width * 0.5 : 20);
        const cz = camera?.position?.z ?? (arena ? arena.height * 0.5 : 20);
        const lx = cx + (Math.random() - 0.5) * 36;
        const lz = cz + (Math.random() - 0.5) * 36;
        spawnEmpChainArc({ x: lx, y: 18, z: lz }, { x: lx + (Math.random() - 0.5) * 3, y: 0, z: lz + (Math.random() - 0.5) * 3 }, '#B388FF', 0.22);
      }
    }

    // 5f. 1-Draw-Call Lightning & EMP Chain-Lightning Arcs
    if (glowPool.lightningArcs) {
      let lIdx = 0;
      for (let i = lightningArcs.length - 1; i >= 0; i -= 1) {
        const arc = lightningArcs[i];
        arc.ttl -= dt;
        if (arc.ttl <= 0) {
          lightningArcs.splice(i, 1);
          continue;
        }
        if (lIdx >= 48) continue;
        _pos.set(arc.x1, arc.y1, arc.z1);
        _pos2.set(arc.x2, arc.y2, arc.z2);
        const len = Math.max(0.1, _pos.distanceTo(_pos2));
        _dir.subVectors(_pos2, _pos).normalize();
        _pos.add(_pos2).multiplyScalar(0.5);
        _quat.setFromUnitVectors(_up, _dir);
        _scale.set(1.2, len, 1.2);
        _m4.compose(_pos, _quat, _scale);
        glowPool.lightningArcs.setMatrixAt(lIdx, _m4);
        _color.set(arc.color);
        glowPool.lightningArcs.setColorAt(lIdx, _color);
        lIdx += 1;
      }
      glowPool.lightningArcs.count = lIdx;
      glowPool.lightningArcs.instanceMatrix.needsUpdate = true;
      if (glowPool.lightningArcs.instanceColor) glowPool.lightningArcs.instanceColor.needsUpdate = true;
    }

    // 5g. 1-Draw-Call Environment Particles (Flamethrower, Leaves, Mist, Mud Splashes)
    if (solidPool.envParticles) {
      let epIdx = 0;
      for (let i = 0; i < MAX_ENV_PARTICLES; i += 1) {
        const ep = envParticles[i];
        if (!ep) continue;
        ep.age += dt;
        if (ep.age >= ep.ttl) {
          envParticles[i] = null;
          continue;
        }
        ep.vy -= ep.gravity * dt;
        ep.x += (ep.vx + wv.x * ep.windFactor) * dt;
        ep.y += ep.vy * dt;
        ep.z += (ep.vz + wv.z * ep.windFactor) * dt;
        const life = 1 - ep.age / ep.ttl;
        _pos.set(ep.x, Math.max(0.05, ep.y), ep.z);
        _euler.set(ep.rx + ep.age * 2.0, ep.ry + ep.age * 2.5, 0);
        _quat.setFromEuler(_euler);
        _scale.set(ep.sx * life, ep.sy * life, ep.sz * life);
        _m4.compose(_pos, _quat, _scale);
        solidPool.envParticles.setMatrixAt(epIdx, _m4);
        _color.set(ep.color);
        solidPool.envParticles.setColorAt(epIdx, _color);
        epIdx += 1;
      }
      solidPool.envParticles.count = epIdx;
      solidPool.envParticles.instanceMatrix.needsUpdate = true;
      if (solidPool.envParticles.instanceColor) solidPool.envParticles.instanceColor.needsUpdate = true;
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
    for (let i = 0; i < activeMortarProjectilesRef.length && tIdx < MAX_TRACER_INSTANCES; i += 1) {
      const mp = activeMortarProjectilesRef[i];
      if (!mp || !(mp.visibleArc ?? mp.weaponDef?.visibleArc)) continue;
      const curVx = (mp.vx ?? 0) + (mp.windVx ?? 0);
      const curVy = (mp.vy ?? 0) - (mp.gravity ?? MORTAR_BALLISTICS_CONFIG.gravity) * (mp.elapsed ?? 0);
      const curVz = (mp.vz ?? 0) + (mp.windVz ?? 0);
      const tailDt = Math.min(0.15, mp.elapsed ?? 0);
      const tx = tailDt > 0 ? mp.x - curVx * tailDt : (mp.prevX ?? mp.x);
      const ty = tailDt > 0 ? Math.max(0, mp.y - curVy * tailDt) : (mp.prevY ?? mp.y);
      const tz = tailDt > 0 ? mp.z - curVz * tailDt : (mp.prevZ ?? mp.z);
      _pos.set(tx, ty, tz);
      _pos2.set(mp.x, mp.y, mp.z);
      const len = Math.max(0.25, _pos.distanceTo(_pos2));
      _dir.subVectors(_pos2, _pos);
      if (_dir.lengthSq() > 1e-6) {
        _dir.normalize();
      } else {
        _dir.set(0, 1, 0);
      }
      _pos.add(_pos2).multiplyScalar(0.5);
      _quat.setFromUnitVectors(_zAxis, _dir);
      _scale.set(0.65, 0.65, len);
      _m4.compose(_pos, _quat, _scale);
      glowPool.tracers.setMatrixAt(tIdx, _m4);
      _color.set(mp.color ?? '#FF9100');
      glowPool.tracers.setColorAt(tIdx, _color);
      tIdx += 1;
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

    // 10. Pending Stage-2 Heavy Explosions (t = 0.25s) & Continuous Wreck Smoke Emitters (22.5s)
    for (let i = pendingExplosions.length - 1; i >= 0; i -= 1) {
      const pe = pendingExplosions[i];
      pe.delay -= dt;
      if (pe.delay <= 0) {
        pendingExplosions.splice(i, 1);
        if (explosionFlashes.length >= MAX_EXPLOSION_FLASHES) explosionFlashes.shift();
        explosionFlashes.push({
          x: pe.x,
          y: pe.y + 0.9,
          z: pe.z,
          radius: Math.max(2.2, pe.radius * 2.2),
          age: 0,
          ttl: 0.55,
          color: '#ff6d00',
        });
        if (explosionFlashes.length >= MAX_EXPLOSION_FLASHES) explosionFlashes.shift();
        explosionFlashes.push({
          x: pe.x,
          y: pe.y + 0.95,
          z: pe.z,
          radius: Math.max(1.2, pe.radius * 1.15),
          age: 0,
          ttl: 0.30,
          color: '#ffd54f',
        });
        const peSf = Math.max(0.5, Math.min(4.5, pe.sizeFactor ?? 1.0));
        const wreckSinkSec = WRECK_DECAY_CONFIG.large?.sinkAfterSec ?? 12;
        spawnDebrisBurst({
          x: pe.x,
          y: pe.y + 0.8,
          z: pe.z,
          count: Math.max(12, Math.min(36, Math.round(18 * Math.pow(peSf, 0.45)))),
          color: pe.color || '#3a424d',
          speed: 7.2 + Math.min(3.5, peSf * 0.9),
          size: Math.max(1.0, Math.min(2.8, 1.55 * Math.pow(peSf, 0.4))),
          fallSec: 2.2,
          sinkAfterSec: wreckSinkSec,
        });
        spawnDebrisBurst({
          x: pe.x,
          y: pe.y + 0.75,
          z: pe.z,
          count: Math.max(6, Math.min(18, Math.round(9 * Math.pow(peSf, 0.45)))),
          color: '#ff8f00',
          speed: 6.0 + Math.min(2.5, peSf * 0.7),
          size: Math.max(0.65, Math.min(1.6, 0.9 * Math.pow(peSf, 0.35))),
          fallSec: 1.4,
          sinkAfterSec: 1.8,
        });
        defaultEventBus.emit(CORE_EVENTS.AUDIO_PLAY, { key: 'breach_blast' });
        wreckSmokeEmitters.push({
          x: pe.x,
          y: pe.y + 0.55,
          z: pe.z,
          remainingSec: Math.max(2.0, wreckSinkSec - 2.0),
          accum: 0,
          rate: 3.5,
          sizeFactor: peSf,
        });
      }
    }

    for (let i = wreckSmokeEmitters.length - 1; i >= 0; i -= 1) {
      const em = wreckSmokeEmitters[i];
      em.remainingSec -= dt;
      if (em.remainingSec <= 0) {
        wreckSmokeEmitters.splice(i, 1);
        continue;
      }
      em.accum += dt * em.rate;
      while (em.accum >= 1) {
        em.accum -= 1;
        const emSf = Math.max(0.5, Math.min(3.0, em.sizeFactor ?? 1.0));
        spawnSmokeCloud({
          x: em.x,
          y: em.y,
          z: em.z,
          count: 1,
          color: '#2c3138',
          spread: 0.65 * Math.pow(emSf, 0.4),
          riseSpeed: 2.6,
          ttl: Math.min(3.2, Math.max(1.2, em.remainingSec)),
          size: 0.78 * Math.pow(emSf, 0.35),
          windAmp: 0.85,
          windFreq: 1.4,
          growScale: 2.2,
          fadeAlpha: true,
        });
      }
    }

    // 10b. 1-Draw-Call Bot Death Explosion Flashes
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

    // 11. 1-Draw-Call Rising Smoke Cloud Particles (buoyancy + sinusoidal wind drift + growth + alpha->0)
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
        const wave = Math.sin(sp.age * (sp.windFreq ?? 1.2) + (sp.windPhase ?? 0)) * (sp.windAmp ?? 0.35);
        sp.x += (sp.vx + wv.x * 0.45 + wave) * dt;
        sp.y += sp.vy * dt;
        sp.z += (sp.vz + wv.z * 0.45 + wave * 0.5) * dt;
        sp.vx *= 0.96;
        sp.vz *= 0.96;
        const t = sp.age / sp.ttl;
        const sc = sp.size * (0.65 + t * (sp.growScale ?? 1.4));
        const alpha = sp.fadeAlpha !== false ? Math.max(0, 1 - t) : 1;
        _pos.set(sp.x, sp.y, sp.z);
        _quat.identity();
        _scale.setScalar(sc);
        _m4.compose(_pos, _quat, _scale);
        solidPool.smoke.setMatrixAt(smIdx, _m4);
        _color.set(sp.color);
        solidPool.smoke.setColorAt(smIdx, _color);
        if (smokeAlphaAttr) smokeAlphaAttr.setX(smIdx, alpha);
        smIdx += 1;
      }
      solidPool.smoke.count = smIdx;
      solidPool.smoke.instanceMatrix.needsUpdate = true;
      if (solidPool.smoke.instanceColor) solidPool.smoke.instanceColor.needsUpdate = true;
      if (smokeAlphaAttr) smokeAlphaAttr.needsUpdate = true;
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

  function setCameraFov(fovDeg = 72) {
    if (!camera) return;
    const nextFov = Math.max(12, Math.min(110, Number(fovDeg) || 72));
    if (Math.abs(camera.fov - nextFov) > 0.05) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }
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
    if (scorchOverlayMesh) {
      scorchOverlayMesh.geometry?.dispose?.();
      scorchOverlayMesh.material?.dispose?.();
      chunkRoot?.remove(scorchOverlayMesh);
      scorchOverlayMesh = null;
    }
    if (hexRimLine) {
      hexRimLine.geometry?.dispose?.();
      hexRimLine.material?.dispose?.();
      chunkRoot?.remove(hexRimLine);
      hexRimLine = null;
    }
    envParticles.fill(null);
    lightningArcs.length = 0;
    dirtyChunkKeys.clear();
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
    enemyHomeMat?.dispose?.();
    medPadMat?.dispose?.();
    beaconMat?.dispose?.();
    solidAtlasMat = null;
    windowGlassMat = null;
    breachWallMat = null;
    bushMat = null;
    mudMat = null;
    iceMat = null;
    gateMat = null;
    switchMat = null;
    enemyHomeMat = null;
    medPadMat = null;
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
    pendingExplosions.length = 0;
    wreckSmokeEmitters.length = 0;
    smokeParticles.fill(null);
    activeMortarProjectilesRef = [];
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
    markTileDirty,
    rebuildDirtyChunks,
    onSeasonChanged,
    setTopDownMode,
    setLighting,
    setArenaTheme,
    isTopDownMode: () => topDownMode,
    setCameraTransform,
    setSceneEntities,
    setMortarProjectiles,
    setGraphicsOptions,
    clampWallDecal,
    spawnDecal,
    spawnCeilingDecal,
    spawnDebrisBurst,
    spawnSmokeCloud,
    spawnSmoke,
    spawnDebris,
    spawnExplosionFlash,
    spawnFlamethrowerCone,
    spawnEmpChainArc,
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
    setCameraFov,
    handleResize,
    getArena: () => arena,
    getTeamColor,
    getCamera: () => camera,
    getCameraRay: () => {
      if (!camera) return null;
      camera.updateMatrixWorld(true);
      const me = camera.matrixWorld.elements;
      const fx = -me[8];
      const fy = -me[9];
      const fz = -me[10];
      const len = Math.hypot(fx, fy, fz) || 1;
      return {
        origin: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
        dir: { x: fx / len, y: fy / len, z: fz / len },
      };
    },
    getPointerRay: (clientX, clientY) => {
      if (!camera || !renderer?.domElement) return null;
      const rect = renderer.domElement.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) return null;
      const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((clientY - rect.top) / rect.height) * 2 + 1;
      camera.updateMatrixWorld(true);
      _ptrVec.set(nx, ny, 0.5).unproject(camera).sub(camera.position).normalize();
      return {
        origin: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
        dir: { x: _ptrVec.x, y: _ptrVec.y, z: _ptrVec.z },
      };
    },
    getScene: () => scene,
    getRenderStats: () => ({ ...renderStats }),
    getChunkCount: () => chunks.size,
    getActiveDebrisCount: () => activeDebrisCount,
    hasWebGLContext: () => hasWebGL,
    getBotMuzzleOrigin: (bot, { advance = true } = {}) => {
      if (!bot) return { x: 0, y: 1.4, z: 0 };
      const botKey = bot.id ?? bot;
      const entry = botVisuals.get(botKey);
      if (entry?.group && !entry.isGlb && entry.group.userData?.muzzleAnchors?.length > 0) {
        const group = entry.group;
        group.position.set(bot.x ?? 0, bot.y ?? 0, bot.z ?? 0);
        group.rotation.y = bot.yaw ?? 0;
        const { pivots, meta } = group.userData;
        if (meta?.hasIndependentTurret && pivots?.turretPivot && typeof bot.turretYaw === 'number') {
          pivots.turretPivot.rotation.y = bot.turretYaw - (bot.yaw ?? 0);
        }
        if (bot.chassisId === 'mole_sapper' && pivots?.bodyPivot) {
          pivots.bodyPivot.position.y = bot.burrowed ? -1.2 : 0.22;
        }
        group.updateMatrixWorld(true);
        const anchors = group.userData.muzzleAnchors;
        const idx = (entry.muzzleIndex ?? 0) % anchors.length;
        if (advance) {
          entry.muzzleIndex = (idx + 1) % anchors.length;
        }
        anchors[idx].getWorldPosition(_pos);
        return { x: _pos.x, y: _pos.y, z: _pos.z };
      }
      return computeBotMuzzleOrigin(bot);
    },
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
