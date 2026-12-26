/**
 * TACTICAL WARFARE (v1.4-final) — Procedural 3D Props, Map-Tiles, Shields, VFX & Hangar
 * Sources:
 * - docs/specs/02_SPEC_ARENA_WORLD_RENDERER.md
 * - docs/specs/01_SPEC_BALANCE_DATA.md
 * Builds hard-surface low-poly cover tiles, hex dome shields, relays, neutral turrets/pylons,
 * all 6 mines, TOW_CABLE, 3-phase wrecks, night/weather/EMP VFX, and the Live-3D-Hangar.
 */

import * as THREE from 'three';
import {
  COLORBLIND_PALETTES,
  DOME_SHIELD_CONFIG,
  GRAPHICS_PRESETS,
  SQUAD_EMBLEM_CATALOG,
  UI_THEME_COLORS,
  WRECK_DECAY_CONFIG,
} from '../../config/balanceConfig.js';
import { ATLAS_SLOTS, bakeSquadEmblemCanvas } from '../textureAtlas.js';
import {
  addInvertedHullOutline,
  addTacticalContour,
  buildUnitModel,
  disposeUnitGroup,
  resolveTeamAccentColor,
} from './unitBuilders.js';

export const MINE_TYPES = Object.freeze([
  'MINE_PROX',
  'MINE_C4',
  'MINE_ACID',
  'MINE_GLUE',
  'MINE_SMOKE',
  'ROLLING_MINE',
]);

export const MINE_COLORS = Object.freeze({
  MINE_PROX: '#FF3D00',
  MINE_C4: '#FFD600',
  MINE_ACID: '#76FF03',
  MINE_GLUE: '#FFB300',
  MINE_SMOKE: '#90A4AE',
  ROLLING_MINE: '#FF5252',
});

export const TROPHY_PEDESTAL_COUNT = 12;

const _sharedDarkSteelMat = new THREE.MeshLambertMaterial({ color: '#2B3340' });
const _sharedConcreteMat = new THREE.MeshLambertMaterial({ color: '#788292' });
const _sharedAccentYellowMat = new THREE.MeshLambertMaterial({ color: '#FFD600' });
const _sharedBushMat = new THREE.MeshLambertMaterial({ color: '#2E5A36' });
const _sharedMudMat = new THREE.MeshLambertMaterial({ color: '#4B3A2A' });
const _sharedIceMat = new THREE.MeshLambertMaterial({ color: '#88D4F2' });

let _initialized = false;
let _presetId = 'standard';
let _breachTexture = null;
let _hexShieldTexture = null;

function hasCanvas2D() {
  return typeof document !== 'undefined' && typeof document.createElement === 'function';
}

function createPropGroup(name) {
  const g = new THREE.Group();
  g.name = name;
  g.userData = {
    contours: [],
    invertedHulls: [],
    ownedGeometries: [],
    ownedMaterials: [],
    ownedTextures: [],
    childUnits: [],
  };
  return g;
}

function addPropMesh(parent, geo, mat, rootGroup, {
  pos = [0, 0, 0],
  rot = [0, 0, 0],
  contour = true,
  outline = false,
  showContours = true,
} = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.rotation.set(rot[0], rot[1], rot[2]);
  m.castShadow = false;
  m.receiveShadow = false;
  parent.add(m);
  rootGroup.userData.ownedGeometries.push(geo);
  if (contour) addTacticalContour(m, rootGroup, showContours);
  if (outline) addInvertedHullOutline(m, rootGroup, showContours);
  return m;
}

/**
 * Generates diagonal rust-red-brown hazard stripes + cracks + "BREACH" stamp texture.
 */
export function getBreachWallTexture() {
  if (_breachTexture) return _breachTexture;
  if (!hasCanvas2D()) {
    const data = new Uint8Array(64 * 64 * 4);
    for (let i = 0; i < data.length; i += 4) {
      data[i] = 158;
      data[i + 1] = 59;
      data[i + 2] = 51;
      data[i + 3] = 255;
    }
    _breachTexture = new THREE.DataTexture(data, 64, 64, THREE.RGBAFormat);
    _breachTexture.colorSpace = THREE.SRGBColorSpace;
    _breachTexture.needsUpdate = true;
    return _breachTexture;
  }

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Tactical grey cracked concrete base
    ctx.fillStyle = '#788292';
    ctx.fillRect(0, 0, size, size);

    // Clear rust-red-brown warning stripe bands top & bottom
    for (const yOff of [0, size - 24]) {
      ctx.fillStyle = '#2A2424';
      ctx.fillRect(0, yOff, size, 24);
      ctx.fillStyle = '#9E3B33';
      for (let x = -size; x < size * 2; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x, yOff);
        ctx.lineTo(x + 12, yOff);
        ctx.lineTo(x + 4, yOff + 24);
        ctx.lineTo(x - 8, yOff + 24);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Structural fracture cracks (#0B0F17)
    ctx.strokeStyle = '#0B0F17';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(22, 24);
    ctx.lineTo(52, 54);
    ctx.lineTo(44, 78);
    ctx.lineTo(74, 102);
    ctx.moveTo(52, 54);
    ctx.lineTo(94, 46);
    ctx.stroke();

    // Crisp rust-red-brown "BREACH" stencil
    ctx.fillStyle = 'rgba(158, 59, 51, 0.28)';
    ctx.fillRect(14, 48, 100, 30);
    ctx.strokeStyle = '#9E3B33';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 48, 100, 30);
    ctx.fillStyle = '#D96B52';
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BREACH', size / 2, 64);
  }
  _breachTexture = new THREE.CanvasTexture(canvas);
  _breachTexture.colorSpace = THREE.SRGBColorSpace;
  _breachTexture.needsUpdate = true;
  return _breachTexture;
}

/**
 * Generates tileable cyan hexagonal geodesic honeycomb texture for DOME_SHIELD.
 */
export function getHexShieldTexture() {
  if (_hexShieldTexture) return _hexShieldTexture;
  if (!hasCanvas2D()) {
    const data = new Uint8Array(64 * 64 * 4);
    for (let i = 0; i < data.length; i += 4) {
      data[i] = 0;
      data[i + 1] = 229;
      data[i + 2] = 255;
      data[i + 3] = 110;
    }
    _hexShieldTexture = new THREE.DataTexture(data, 64, 64, THREE.RGBAFormat);
    _hexShieldTexture.wrapS = THREE.RepeatWrapping;
    _hexShieldTexture.wrapT = THREE.RepeatWrapping;
    _hexShieldTexture.needsUpdate = true;
    return _hexShieldTexture;
  }

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(0, 216, 255, 0.16)';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.85)';
    ctx.lineWidth = 2;
    const r = 18;
    const dx = r * 1.5;
    const dy = r * Math.sqrt(3);
    for (let row = -1; row <= 5; row += 1) {
      for (let col = -1; col <= 5; col += 1) {
        const cx = col * dx;
        const cy = row * dy + (col % 2 === 0 ? 0 : dy * 0.5);
        ctx.beginPath();
        for (let i = 0; i < 6; i += 1) {
          const a = (Math.PI / 3) * i;
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
  }
  _hexShieldTexture = new THREE.CanvasTexture(canvas);
  _hexShieldTexture.colorSpace = THREE.SRGBColorSpace;
  _hexShieldTexture.wrapS = THREE.RepeatWrapping;
  _hexShieldTexture.wrapT = THREE.RepeatWrapping;
  _hexShieldTexture.repeat.set(4, 3);
  _hexShieldTexture.needsUpdate = true;
  return _hexShieldTexture;
}

/**
 * 1. Chunk-batching compatible tactical tile prototype geometries.
 */
function remapBoxUV(geo, atlas, slot) {
  const uv = geo.attributes.uv;
  const { u0, v0, u1, v1 } = atlas.getTileUV(slot);
  for (let i = 0; i < uv.count; i += 1) {
    uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
  }
  uv.needsUpdate = true;
  return geo;
}

function createChamferedBarricadeGeometry(w, h, d) {
  const shape = new THREE.Shape();
  shape.moveTo(-w * 0.5, -h * 0.5);
  shape.lineTo(w * 0.5, -h * 0.5);
  shape.lineTo(w * 0.42, h * 0.5);
  shape.lineTo(-w * 0.42, h * 0.5);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: d,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 1,
  });
  geo.center();
  return geo;
}

export function buildTilePrototypeGeometries(atlas) {
  const floorGeo = new THREE.PlaneGeometry(1, 1);
  floorGeo.rotateX(-Math.PI / 2);

  return {
    floor: remapBoxUV(floorGeo.clone(), atlas, ATLAS_SLOTS.FLOOR),
    startZone: remapBoxUV(floorGeo.clone(), atlas, ATLAS_SLOTS.START_ZONE),
    extraction: remapBoxUV(floorGeo.clone(), atlas, ATLAS_SLOTS.EXTRACTION),
    resupply: remapBoxUV(floorGeo.clone(), atlas, ATLAS_SLOTS.RESUPPLY),
    medPad: floorGeo.clone(),
    mud: floorGeo.clone(),
    ice: floorGeo.clone(),
    ceiling: remapBoxUV(new THREE.BoxGeometry(1, 0.24, 1), atlas, ATLAS_SLOTS.CEILING),
    wall: remapBoxUV(new THREE.BoxGeometry(1, 3.0, 1), atlas, ATLAS_SLOTS.WALL),
    breachWall: new THREE.BoxGeometry(1, 2.95, 1),
    lowWall: remapBoxUV(createChamferedBarricadeGeometry(0.96, 1.02, 0.84), atlas, ATLAS_SLOTS.LOW_WALL),
    sill: remapBoxUV(new THREE.BoxGeometry(1, 0.95, 1), atlas, ATLAS_SLOTS.SILL),
    windowPane: new THREE.BoxGeometry(0.92, 1.95, 0.10),
    embrasure: remapBoxUV(new THREE.BoxGeometry(1, 2.6, 0.85), atlas, ATLAS_SLOTS.WALL),
    crate: remapBoxUV(new THREE.BoxGeometry(0.86, 1.1, 0.86), atlas, ATLAS_SLOTS.CRATE),
    column: remapBoxUV(new THREE.BoxGeometry(0.76, 2.6, 0.76), atlas, ATLAS_SLOTS.COLUMN_SPAWN),
    pedestal: remapBoxUV(new THREE.BoxGeometry(0.82, 1.2, 0.82), atlas, ATLAS_SLOTS.PEDESTAL),
    bush: new THREE.DodecahedronGeometry(0.54, 0),
    gate: new THREE.BoxGeometry(0.96, 2.75, 0.24),
    switchBox: new THREE.BoxGeometry(0.38, 1.05, 0.32),
  };
}

/**
 * Interactive/animated tile props: JAMMER (rotating coil + 10m ring), GATE (sliding blast door),
 * SWITCH, EMBRASURE.
 */
export function buildJammerProp({ showContours = true } = {}) {
  const root = createPropGroup('prop_jammer');
  addPropMesh(root, new THREE.CylinderGeometry(0.36, 0.44, 0.50, 8), _sharedDarkSteelMat, root, {
    pos: [0, 0.25, 0], outline: true, showContours,
  });
  addPropMesh(root, new THREE.CylinderGeometry(0.12, 0.16, 1.65, 8), _sharedConcreteMat, root, {
    pos: [0, 1.28, 0], outline: true, showContours,
  });
  const coilPivot = new THREE.Group();
  coilPivot.name = 'coilPivot';
  coilPivot.position.set(0, 2.15, 0);
  root.add(coilPivot);
  const coilMat = new THREE.MeshBasicMaterial({ color: '#D500F9' });
  root.userData.ownedMaterials.push(coilMat);
  addPropMesh(coilPivot, new THREE.TorusGeometry(0.34, 0.05, 6, 12), coilMat, root, {
    rot: [Math.PI / 4, 0, 0], contour: false,
  });
  addPropMesh(coilPivot, new THREE.TorusGeometry(0.34, 0.05, 6, 12), coilMat, root, {
    rot: [-Math.PI / 4, 0, 0], contour: false,
  });

  // 10m Jammer interference radius ring on ground
  const ringMat = new THREE.MeshBasicMaterial({
    color: '#D500F9',
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  root.userData.ownedMaterials.push(ringMat);
  addPropMesh(root, new THREE.RingGeometry(9.75, 10.0, 32), ringMat, root, {
    pos: [0, 0.04, 0], rot: [-Math.PI / 2, 0, 0], contour: false,
  });

  root.userData.coilPivot = coilPivot;
  return root;
}

/**
 * 2. DOME_SHIELD: Translucent cyan geodesic honeycomb dome (4.0m radius) with ground generator core (50 HP)
 * and impact spark flash helper.
 */
export function buildDomeShield({
  team = 'TEAM_BLUE',
  isAlly = true,
  palette = COLORBLIND_PALETTES.STANDARD,
  radius = 4.0,
  showContours = true,
} = {}) {
  const root = createPropGroup('prop_dome_shield');
  const tintHex = isAlly ? (palette?.DOME_ALLY ?? '#00E5FF') : (palette?.DOME_ENEMY ?? '#FF5252');

  const domeMat = new THREE.MeshBasicMaterial({
    color: tintHex,
    map: getHexShieldTexture(),
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  root.userData.ownedMaterials.push(domeMat);

  const domeMesh = addPropMesh(root, new THREE.SphereGeometry(radius, 24, 16), domeMat, root, {
    pos: [0, 0, 0], contour: false,
  });

  // Central ground generator core (50 HP)
  addPropMesh(root, new THREE.CylinderGeometry(0.42, 0.54, 0.34, 8), _sharedDarkSteelMat, root, {
    pos: [0, 0.17, 0], outline: true, showContours,
  });
  const coreMat = new THREE.MeshBasicMaterial({ color: tintHex });
  root.userData.ownedMaterials.push(coreMat);
  addPropMesh(root, new THREE.OctahedronGeometry(0.24, 0), coreMat, root, {
    pos: [0, 0.56, 0], contour: false,
  });

  // P5a: Ground shrinking status ring reflecting remaining duration/HP
  const ringMat = new THREE.MeshBasicMaterial({
    color: tintHex,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  root.userData.ownedMaterials.push(ringMat);
  const statusRing = addPropMesh(root, new THREE.RingGeometry(radius * 0.88, radius * 0.98, 28), ringMat, root, {
    pos: [0, 0.08, 0],
    rot: [-Math.PI / 2, 0, 0],
    contour: false,
  });

  // Impact spark ring mesh (hidden until hit)
  const sparkMat = new THREE.MeshBasicMaterial({
    color: '#FFFFFF',
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  root.userData.ownedMaterials.push(sparkMat);
  const impactMesh = addPropMesh(root, new THREE.RingGeometry(0.15, 0.55, 12), sparkMat, root, {
    contour: false,
  });
  impactMesh.visible = false;

  root.userData.domeMesh = domeMesh;
  root.userData.domeMat = domeMat;
  root.userData.coreMat = coreMat;
  root.userData.statusRing = statusRing;
  root.userData.ringMat = ringMat;
  root.userData.impactMesh = impactMesh;
  root.userData.impactTimer = 0;
  root.userData.team = team;
  return root;
}

export function updateDomeShieldVisual(domeGroup, domeState, timeSec = 0, isAlly = true) {
  if (!domeGroup?.userData || !domeState) return;
  const maxHp = Math.max(1, domeState.maxHp ?? DOME_SHIELD_CONFIG.hp);
  const hpRatio = Math.max(0, Math.min(1, (domeState.hp ?? maxHp) / maxHp));
  const maxDur = Math.max(0.1, domeState.maxDuration ?? DOME_SHIELD_CONFIG.durationSec);
  const timeRatio = Math.max(0, Math.min(1, (domeState.remainingSec ?? maxDur) / maxDur));
  const healthRatio = Math.min(hpRatio, timeRatio);
  const tiers = DOME_SHIELD_CONFIG.colorTiers;

  let colorHex = isAlly ? tiers.healthyAlly : tiers.healthyEnemy;
  if (healthRatio < tiers.criticalRatio) colorHex = tiers.critical;
  else if (healthRatio < tiers.amberRatio) colorHex = tiers.amber;

  domeGroup.userData.domeMat?.color?.set?.(colorHex);
  domeGroup.userData.coreMat?.color?.set?.(colorHex);
  domeGroup.userData.ringMat?.color?.set?.(colorHex);

  const ringScale = Math.max(0.15, timeRatio);
  domeGroup.userData.statusRing?.scale?.set?.(ringScale, ringScale, 1);

  if (domeGroup.userData.domeMat) {
    // Epilepsy-safe <=0.85 Hz modulation during rain/ION_STORM disturbance
    const pulseHz = Math.min(1.0, DOME_SHIELD_CONFIG.rainPulseMaxHz);
    const baseOpacity = domeState.rainDisturbed
      ? 0.26 + 0.14 * Math.sin(timeSec * Math.PI * 2 * pulseHz)
      : 0.34;
    domeGroup.userData.domeMat.opacity = Math.max(0.12, Math.min(0.45, baseOpacity));
  }
}

export function triggerDomeImpactSpark(domeGroup, hitPoint) {
  if (!domeGroup?.userData?.impactMesh || !hitPoint) return;
  const im = domeGroup.userData.impactMesh;
  im.position.set(
    hitPoint.x - domeGroup.position.x,
    hitPoint.y - domeGroup.position.y,
    hitPoint.z - domeGroup.position.z,
  );
  im.lookAt(domeGroup.position);
  im.visible = true;
  domeGroup.userData.impactTimer = 0.28;
}

/**
 * 2b. FORWARD_RELAY & Command Relay: High-tech radio tower with glowing energy rings,
 * team status light, and pulsing hologram ground ring.
 */
export function buildForwardRelay({
  team = 'TEAM_BLUE',
  palette = COLORBLIND_PALETTES.STANDARD,
  showContours = true,
} = {}) {
  const root = createPropGroup('prop_forward_relay');
  const accentHex = resolveTeamAccentColor(team, palette);

  addPropMesh(root, new THREE.CylinderGeometry(0.46, 0.62, 0.42, 8), _sharedDarkSteelMat, root, {
    pos: [0, 0.21, 0], outline: true, showContours,
  });
  addPropMesh(root, new THREE.CylinderGeometry(0.12, 0.22, 2.8, 6), _sharedConcreteMat, root, {
    pos: [0, 1.65, 0], outline: true, showContours,
  });

  const glowMat = new THREE.MeshBasicMaterial({ color: accentHex });
  root.userData.ownedMaterials.push(glowMat);
  const energyRings = [];
  for (const yPos of [1.2, 1.8, 2.4]) {
    const r = addPropMesh(root, new THREE.TorusGeometry(0.42 - (yPos - 1.2) * 0.08, 0.035, 6, 16), glowMat, root, {
      pos: [0, yPos, 0], rot: [Math.PI / 2, 0, 0], contour: false,
    });
    energyRings.push(r);
  }
  addPropMesh(root, new THREE.SphereGeometry(0.16, 8, 8), glowMat, root, {
    pos: [0, 3.15, 0], contour: false,
  });

  const holoMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  root.userData.ownedMaterials.push(holoMat);
  const holoRing = addPropMesh(root, new THREE.RingGeometry(1.1, 1.32, 24), holoMat, root, {
    pos: [0, 0.04, 0], rot: [-Math.PI / 2, 0, 0], contour: false,
  });

  root.userData.energyRings = energyRings;
  root.userData.holoRing = holoRing;
  return root;
}

/**
 * 2c. Neutral Objects: AUTO_TURRET, EMP_PYLON, SENSOR_PYLON, SEISMIC_THUMPER
 */
export function buildAutoTurret({
  team = 'NEUTRAL',
  palette = COLORBLIND_PALETTES.STANDARD,
  showContours = true,
} = {}) {
  const root = createPropGroup('prop_auto_turret');
  const accentHex = resolveTeamAccentColor(team, palette);

  // Tripod pedestal
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2;
    addPropMesh(root, new THREE.BoxGeometry(0.12, 0.65, 0.14), _sharedDarkSteelMat, root, {
      pos: [Math.cos(a) * 0.32, 0.30, Math.sin(a) * 0.32],
      rot: [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35],
      outline: true,
      showContours,
    });
  }
  addPropMesh(root, new THREE.CylinderGeometry(0.24, 0.30, 0.28, 8), _sharedConcreteMat, root, {
    pos: [0, 0.62, 0], outline: true, showContours,
  });

  // Rotatable chamfered twin-barrel turret head + narrow accent stripe + targeting laser
  const turretPivot = new THREE.Group();
  turretPivot.name = 'turretPivot';
  turretPivot.position.set(0, 0.86, 0);
  root.add(turretPivot);

  const accentMat = new THREE.MeshLambertMaterial({ color: accentHex });
  const laserMat = new THREE.MeshBasicMaterial({ color: '#FF1744', transparent: true, opacity: 0.55 });
  root.userData.ownedMaterials.push(accentMat, laserMat);

  addPropMesh(turretPivot, createChamferedBarricadeGeometry(0.48, 0.30, 0.56), _sharedConcreteMat, root, {
    outline: true, showContours,
  });
  for (const sx of [-0.245, 0.245]) {
    addPropMesh(turretPivot, new THREE.BoxGeometry(0.03, 0.055, 0.42), accentMat, root, {
      pos: [sx, 0.06, 0], contour: false,
    });
  }
  for (const sx of [-0.14, 0.14]) {
    addPropMesh(turretPivot, new THREE.CylinderGeometry(0.035, 0.04, 0.68, 6), _sharedDarkSteelMat, root, {
      pos: [sx, 0, -0.52], rot: [Math.PI / 2, 0, 0], contour: false, outline: true, showContours,
    });
  }
  addPropMesh(turretPivot, new THREE.CylinderGeometry(0.012, 0.012, 8.0, 4), laserMat, root, {
    pos: [0, 0.06, -4.4], rot: [Math.PI / 2, 0, 0], contour: false,
  });

  root.userData.turretPivot = turretPivot;
  return root;
}

export function buildEmpPylon({ showContours = true } = {}) {
  const root = createPropGroup('prop_emp_pylon');
  addPropMesh(root, new THREE.CylinderGeometry(0.32, 0.48, 0.42, 6), _sharedDarkSteelMat, root, {
    pos: [0, 0.21, 0], outline: true, showContours,
  });
  addPropMesh(root, new THREE.CylinderGeometry(0.14, 0.24, 2.2, 6), _sharedConcreteMat, root, {
    pos: [0, 1.45, 0], outline: true, showContours,
  });
  const arcMat = new THREE.MeshBasicMaterial({ color: '#00E5FF' });
  root.userData.ownedMaterials.push(arcMat);
  const arcTip = addPropMesh(root, new THREE.OctahedronGeometry(0.26, 0), arcMat, root, {
    pos: [0, 2.75, 0], contour: false,
  });
  root.userData.arcTip = arcTip;
  return root;
}

export function buildSensorPylon({ isSeismicThumper = false, showContours = true } = {}) {
  const root = createPropGroup(isSeismicThumper ? 'prop_seismic_thumper' : 'prop_sensor_pylon');
  addPropMesh(root, new THREE.CylinderGeometry(0.28, 0.36, 0.95, 8), _sharedDarkSteelMat, root, {
    pos: [0, 0.48, 0], outline: true, showContours,
  });
  const glowColor = isSeismicThumper ? '#FFD600' : '#00E5FF';
  const ringMat = new THREE.MeshBasicMaterial({
    color: glowColor,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  root.userData.ownedMaterials.push(ringMat);
  const shockwaveRing = addPropMesh(root, new THREE.RingGeometry(0.5, 0.72, 20), ringMat, root, {
    pos: [0, 0.05, 0], rot: [-Math.PI / 2, 0, 0], contour: false,
  });
  root.userData.shockwaveRing = shockwaveRing;
  return root;
}

/**
 * 2d. All 6 Mine Types with blinking status LED.
 */
export function buildMine(mineType = 'MINE_PROX', { showContours = true } = {}) {
  const type = MINE_TYPES.includes(mineType) ? mineType : 'MINE_PROX';
  const root = createPropGroup(`prop_${type}`);
  const colorHex = MINE_COLORS[type];

  if (type === 'MINE_C4') {
    addPropMesh(root, new THREE.BoxGeometry(0.32, 0.14, 0.24), _sharedAccentYellowMat, root, {
      pos: [0, 0.07, 0], showContours,
    });
  } else if (type === 'ROLLING_MINE') {
    addPropMesh(root, new THREE.IcosahedronGeometry(0.22, 0), _sharedDarkSteelMat, root, {
      pos: [0, 0.22, 0], outline: showContours, showContours,
    });
  } else {
    addPropMesh(root, new THREE.CylinderGeometry(0.22, 0.26, 0.10, 10), _sharedDarkSteelMat, root, {
      pos: [0, 0.05, 0], showContours,
    });
  }

  const ledMat = new THREE.MeshBasicMaterial({ color: colorHex });
  root.userData.ownedMaterials.push(ledMat);
  const led = addPropMesh(root, new THREE.SphereGeometry(0.05, 6, 6), ledMat, root, {
    pos: [0, type === 'ROLLING_MINE' ? 0.42 : 0.14, 0], contour: false,
  });
  root.userData.led = led;
  root.userData.mineType = type;
  return root;
}

/**
 * 3a. TOW_CABLE: Slightly sagging 3D catenary line with glowing magnetic clamps.
 */
export function buildTowCable({ color = '#00E5FF' } = {}) {
  const root = createPropGroup('prop_tow_cable');
  const segments = 10;
  const positions = new Float32Array((segments + 1) * 3);
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const lineMat = new THREE.LineBasicMaterial({ color });
  root.userData.ownedGeometries.push(lineGeo);
  root.userData.ownedMaterials.push(lineMat);

  const line = new THREE.Line(lineGeo, lineMat);
  line.frustumCulled = false;
  root.add(line);

  const clampMat = new THREE.MeshBasicMaterial({ color });
  root.userData.ownedMaterials.push(clampMat);
  const clampA = addPropMesh(root, new THREE.SphereGeometry(0.10, 6, 6), clampMat, root, { contour: false });
  const clampB = addPropMesh(root, new THREE.SphereGeometry(0.10, 6, 6), clampMat, root, { contour: false });

  root.userData.line = line;
  root.userData.positions = positions;
  root.userData.segments = segments;
  root.userData.clampA = clampA;
  root.userData.clampB = clampB;
  return root;
}

export function updateTowCable(cableGroup, fromPos, toPos) {
  if (!cableGroup?.userData?.positions || !fromPos || !toPos) return;
  const { positions, segments, line, clampA, clampB } = cableGroup.userData;
  const fy = (fromPos.y ?? 0) + 0.55;
  const ty = (toPos.y ?? 0) + 0.55;
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const sag = Math.sin(t * Math.PI) * 0.28;
    positions[i * 3] = fromPos.x + (toPos.x - fromPos.x) * t;
    positions[i * 3 + 1] = fy + (ty - fy) * t - sag;
    positions[i * 3 + 2] = fromPos.z + (toPos.z - fromPos.z) * t;
  }
  line.geometry.attributes.position.needsUpdate = true;
  clampA.position.set(fromPos.x, fy, fromPos.z);
  clampB.position.set(toPos.x, ty, toPos.z);
}

/**
 * 3b. 3-Phase Wreck Visual: Blackened tilted hull + fire glow + rising smoke plume.
 */
export function buildWreckModel({ isLarge = false, showContours = true } = {}) {
  const root = createPropGroup('prop_wreck');
  const scale = isLarge ? 1.55 : 1.0;
  const hullMat = new THREE.MeshLambertMaterial({ color: '#1F242B' });
  const fireMat = new THREE.MeshBasicMaterial({ color: '#FF6D00', transparent: true, opacity: 0.78 });
  const smokeMat = new THREE.MeshBasicMaterial({ color: '#2B3038', transparent: true, opacity: 0.45, depthWrite: false });
  root.userData.ownedMaterials.push(hullMat, fireMat, smokeMat);

  addPropMesh(root, new THREE.BoxGeometry(0.76 * scale, 0.42 * scale, 0.92 * scale), hullMat, root, {
    pos: [0, 0.24 * scale, 0], rot: [0.18, 0.12, 0.24], outline: true, showContours,
  });
  const fireGlow = addPropMesh(root, new THREE.OctahedronGeometry(0.24 * scale, 0), fireMat, root, {
    pos: [0, 0.48 * scale, 0], contour: false,
  });
  const smokePuff = addPropMesh(root, new THREE.DodecahedronGeometry(0.32 * scale, 0), smokeMat, root, {
    pos: [0, 0.95 * scale, 0], contour: false,
  });

  root.userData.fireGlow = fireGlow;
  root.userData.smokePuff = smokePuff;
  return root;
}

/**
 * 3c. Night & Weather VFX: Headlight Cone, FLARE_GRENADE, GROUND_SURGE (0 -> 45m), Weather Pool
 */
export function buildHeadlightCone({ length = 7.5, radius = 1.6, color = '#FFF3C4' } = {}) {
  const root = createPropGroup('vfx_headlight_cone');
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  root.userData.ownedMaterials.push(mat);
  addPropMesh(root, new THREE.ConeGeometry(radius, length, 10, 1, true), mat, root, {
    pos: [0, 0, -length * 0.5], rot: [Math.PI / 2, 0, 0], contour: false,
  });
  return root;
}

export function buildFlareOrb({ color = '#FFAB00' } = {}) {
  const root = createPropGroup('vfx_flare_orb');
  const mat = new THREE.MeshBasicMaterial({ color });
  const haloMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.24, depthWrite: false });
  root.userData.ownedMaterials.push(mat, haloMat);
  addPropMesh(root, new THREE.SphereGeometry(0.14, 8, 8), mat, root, { contour: false });
  addPropMesh(root, new THREE.SphereGeometry(0.65, 10, 8), haloMat, root, { contour: false });
  return root;
}

export function buildGroundSurgeRing({ color = '#00E5FF' } = {}) {
  const root = createPropGroup('vfx_ground_surge');
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  root.userData.ownedMaterials.push(mat);
  const ring = addPropMesh(root, new THREE.RingGeometry(0.85, 1.0, 32), mat, root, {
    pos: [0, 0.08, 0], rot: [-Math.PI / 2, 0, 0], contour: false,
  });
  root.userData.ring = ring;
  root.userData.radius = 0;
  root.userData.maxRadius = 45;
  return root;
}

export function updateGroundSurgeRing(surgeGroup, radius) {
  if (!surgeGroup?.userData?.ring) return;
  const r = Math.max(0.1, Math.min(45, radius));
  surgeGroup.userData.radius = r;
  surgeGroup.userData.ring.scale.set(r, r, 1);
  surgeGroup.userData.ring.material.opacity = Math.max(0, 0.72 * (1 - r / 45));
}

export function createWeatherParticlePool(presetId = 'standard') {
  const count = presetId === 'performance' || presetId === 'low' ? 120 : 280;
  const geo = new THREE.BoxGeometry(0.05, 0.35, 0.05);
  const mat = new THREE.MeshBasicMaterial({
    color: '#B3E5FC',
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.name = 'tw_weather_pool';
  mesh.frustumCulled = false;
  mesh.visible = false;
  const particles = Array.from({ length: count }, (_, i) => ({
    x: ((i * 37) % 40) - 20,
    y: ((i * 19) % 16) + 1,
    z: ((i * 53) % 40) - 20,
    speed: 9 + (i % 5) * 1.8,
  }));
  return {
    mesh,
    geo,
    mat,
    particles,
    count,
    mode: 'CLEAR',
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}

/**
 * 4. Live-3D-Hangar & Trophy Cabinet (Ebene 1 & mvpPodium.js):
 * Industrial hangar hall with platforms, cranes, spotlights, active squad (with SQUAD_EMBLEM),
 * and 12 glowing Cyan/Gold TROPHY_CABINET hologram pedestals.
 */
export function buildHangarScene({
  squad = [
    { chassisId: 'scout', team: 'TEAM_BLUE' },
    { chassisId: 'hunter', team: 'TEAM_BLUE' },
    { chassisId: 'aegis', team: 'TEAM_BLUE' },
    { chassisId: 'siege_tank', team: 'TEAM_BLUE' },
  ],
  emblem = SQUAD_EMBLEM_CATALOG.defaultEmblem,
  unlockedTrophies = 3,
  palette = COLORBLIND_PALETTES.STANDARD,
  armorTexture = null,
  presetId = 'standard',
} = {}) {
  const root = createPropGroup('tw_hangar_scene');
  const showContours = presetId !== 'performance' && presetId !== 'low';

  // Hangar floor & raised central squad platform
  addPropMesh(root, new THREE.BoxGeometry(22, 0.4, 18), _sharedDarkSteelMat, root, {
    pos: [0, -0.2, 0], contour: false,
  });
  addPropMesh(root, new THREE.CylinderGeometry(4.8, 5.2, 0.28, 8), _sharedConcreteMat, root, {
    pos: [0, 0.14, 0], outline: true, showContours,
  });

  // Structural back wall, pillars & overhead gantry crane
  addPropMesh(root, new THREE.BoxGeometry(22, 8.5, 0.6), _sharedDarkSteelMat, root, {
    pos: [0, 4.0, -8.5], showContours,
  });
  for (const px of [-8.5, -3.5, 3.5, 8.5]) {
    addPropMesh(root, new THREE.BoxGeometry(0.75, 8.5, 0.9), _sharedConcreteMat, root, {
      pos: [px, 4.0, -7.8], outline: true, showContours,
    });
  }
  // Overhead gantry crane beam + hook trolley
  addPropMesh(root, new THREE.BoxGeometry(18, 0.55, 0.7), _sharedAccentYellowMat, root, {
    pos: [0, 7.2, -1.5], outline: true, showContours,
  });
  addPropMesh(root, new THREE.BoxGeometry(1.1, 0.75, 1.0), _sharedDarkSteelMat, root, {
    pos: [2.2, 6.75, -1.5], outline: true, showContours,
  });

  // Emissive hangar ceiling spotlights
  const spotMat = new THREE.MeshBasicMaterial({ color: '#E0F7FA', transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide });
  root.userData.ownedMaterials.push(spotMat);
  for (const sx of [-3.2, 0, 3.2]) {
    addPropMesh(root, new THREE.ConeGeometry(2.2, 7.2, 10, 1, true), spotMat, root, {
      pos: [sx, 3.8, 0], contour: false,
    });
  }

  // Bake SQUAD_EMBLEM texture for vehicle turrets / banner
  const emblemCanvas = bakeSquadEmblemCanvas(emblem, 64);
  let emblemTex = null;
  let emblemMat = null;
  if (emblemCanvas) {
    emblemTex = new THREE.CanvasTexture(emblemCanvas);
    emblemTex.colorSpace = THREE.SRGBColorSpace;
    emblemTex.needsUpdate = true;
    emblemMat = new THREE.MeshBasicMaterial({ map: emblemTex, transparent: true });
    root.userData.ownedTextures.push(emblemTex);
    root.userData.ownedMaterials.push(emblemMat);

    // Wall clan banner
    addPropMesh(root, new THREE.PlaneGeometry(2.4, 2.4), emblemMat, root, {
      pos: [0, 4.6, -8.1], contour: false,
    });
  }

  // Active squad units on platform
  const spacing = 2.1;
  const startX = -((squad.length - 1) * spacing) * 0.5;
  for (let i = 0; i < squad.length; i += 1) {
    const entry = squad[i];
    const unitMesh = buildUnitModel(entry.chassisId, {
      team: entry.team ?? 'TEAM_BLUE',
      palette,
      armorTexture,
      presetId,
      veteranRank: entry.veteranRank ?? 0,
    });
    unitMesh.position.set(startX + i * spacing, 0.28, (i % 2 === 0 ? -0.4 : 0.6));
    unitMesh.rotation.y = 0.25;
    if (emblemMat && unitMesh.userData?.pivots?.turretPivot) {
      const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.45), emblemMat);
      decal.position.set(0.65, 0.30, 0);
      decal.rotation.y = Math.PI / 2;
      unitMesh.userData.pivots.turretPivot.add(decal);
      root.userData.ownedGeometries.push(decal.geometry);
    }
    root.add(unitMesh);
    root.userData.childUnits.push(unitMesh);
  }

  // TROPHY_CABINET: 12 glowing Cyan/Gold hologram pedestals along right/back wing
  const trophyGroup = new THREE.Group();
  trophyGroup.name = 'TROPHY_CABINET';
  trophyGroup.position.set(0, 0, -6.2);
  root.add(trophyGroup);

  const cyanHoloMat = new THREE.MeshBasicMaterial({ color: '#00D8FF', transparent: true, opacity: 0.72, wireframe: true });
  const goldHoloMat = new THREE.MeshBasicMaterial({ color: '#FFD600', transparent: true, opacity: 0.88 });
  const lockedMat = new THREE.MeshBasicMaterial({ color: '#30363D', transparent: true, opacity: 0.35, wireframe: true });
  root.userData.ownedMaterials.push(cyanHoloMat, goldHoloMat, lockedMat);

  for (let i = 0; i < TROPHY_PEDESTAL_COUNT; i += 1) {
    const col = i % 6;
    const row = Math.floor(i / 6);
    const tx = -5.0 + col * 2.0;
    const tz = row * 1.4;
    addPropMesh(trophyGroup, new THREE.CylinderGeometry(0.32, 0.40, 0.55, 8), _sharedDarkSteelMat, root, {
      pos: [tx, 0.28, tz], outline: true, showContours,
    });
    const isUnlocked = i < unlockedTrophies;
    const mat = !isUnlocked ? lockedMat : (i % 3 === 0 ? goldHoloMat : cyanHoloMat);
    const holo = addPropMesh(trophyGroup, new THREE.OctahedronGeometry(0.24, 0), mat, root, {
      pos: [tx, 0.92, tz], contour: false,
    });
    holo.name = `trophy_holo_${i + 1}`;
  }
  root.userData.trophyCabinet = trophyGroup;

  return root;
}

export function disposePropGroup(propGroup) {
  if (!propGroup?.userData) return;
  for (const unit of propGroup.userData.childUnits ?? []) {
    disposeUnitGroup(unit);
  }
  for (const g of propGroup.userData.ownedGeometries ?? []) g?.dispose?.();
  for (const m of propGroup.userData.ownedMaterials ?? []) m?.dispose?.();
  for (const t of propGroup.userData.ownedTextures ?? []) t?.dispose?.();
  propGroup.userData.childUnits = [];
  propGroup.userData.ownedGeometries = [];
  propGroup.userData.ownedMaterials = [];
  propGroup.userData.ownedTextures = [];
  propGroup.userData.contours = [];
  propGroup.userData.invertedHulls = [];
}

export function init(ctx = {}) {
  _initialized = true;
  if (ctx.preset && ctx.preset in GRAPHICS_PRESETS) _presetId = ctx.preset;
  return propBuilders;
}

export function update() {
  // Prop animations are ticked by worldRenderer.js.
}

export function exportState() {
  return {
    initialized: _initialized,
    presetId: _presetId,
    mineTypes: [...MINE_TYPES],
    trophyPedestalCount: TROPHY_PEDESTAL_COUNT,
  };
}

export function importState(saved) {
  if (!saved || typeof saved !== 'object') return;
  if (typeof saved.initialized === 'boolean') _initialized = saved.initialized;
  if (saved.presetId && saved.presetId in GRAPHICS_PRESETS) _presetId = saved.presetId;
}

export function dispose() {
  _initialized = false;
  _breachTexture?.dispose?.();
  _hexShieldTexture?.dispose?.();
  _breachTexture = null;
  _hexShieldTexture = null;
  _sharedDarkSteelMat.dispose();
  _sharedConcreteMat.dispose();
  _sharedAccentYellowMat.dispose();
  _sharedBushMat.dispose();
  _sharedMudMat.dispose();
  _sharedIceMat.dispose();
}

export const propBuilders = {
  init,
  update,
  exportState,
  importState,
  dispose,
  buildTilePrototypeGeometries,
  buildJammerProp,
  buildDomeShield,
  updateDomeShieldVisual,
  triggerDomeImpactSpark,
  buildForwardRelay,
  buildAutoTurret,
  buildEmpPylon,
  buildSensorPylon,
  buildMine,
  buildTowCable,
  updateTowCable,
  buildWreckModel,
  buildHeadlightCone,
  buildFlareOrb,
  buildGroundSurgeRing,
  updateGroundSurgeRing,
  createWeatherParticlePool,
  buildHangarScene,
  disposePropGroup,
  getBreachWallTexture,
  getHexShieldTexture,
  MINE_TYPES,
  TROPHY_PEDESTAL_COUNT,
};

export default propBuilders;
