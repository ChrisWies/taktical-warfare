/**
 * TACTICAL WARFARE (v1.4-final) — Procedural 3D Unit Builders & Joint Animation
 * Sources:
 * - docs/specs/02_SPEC_ARENA_WORLD_RENDERER.md
 * - docs/specs/07_SPEC_VISUAL_ART_DIRECTION.md
 * - docs/specs/01_SPEC_BALANCE_DATA.md
 * Builds hard-surface low-poly units with chamfered armor plates (ExtrudeGeometry),
 * dark mechanical joint balls/cylinders (#2B3340), double comic outlines
 * (EdgesGeometry 20° + Inverted-Hull 1.035 #0B0F17), neutral steel armor (#647082),
 * team/colorblind emissive visors/cores/stripes, and articulated pivots.
 * Preset `standard` uses MeshLambertMaterial + MeshBasicMaterial exclusively (0 real-time shadows).
 */

import * as THREE from 'three';
import {
  CHASSIS_STATS,
  COLORBLIND_PALETTES,
  ELEVATION_EXCEPTIONS,
  GRAPHICS_PRESETS,
  PERF_CONFIG,
  UI_THEME_COLORS,
} from '../../config/balanceConfig.js';

export const STARTER_CHASSIS_IDS = Object.freeze(['scout', 'hunter', 'aegis', 'mule']);
export const ALL_UNIT_IDS = Object.freeze([
  'scout',
  'hunter',
  'aegis',
  'mule',
  'mortar',
  'mine_dog',
  'leech',
  'engi',
  'ghost',
  'juggernaut',
  'mole_sapper',
  'spotter_drone',
  'interceptor_drone',
  'CARGO_DRONE',
  'awacs_rover',
  'heavy_mortar_walker',
  'light_apc',
  'siege_tank',
]);
export const CONTOUR_THRESHOLD_DEG = 20;
export const CONTOUR_COLOR_HEX = '#0B0F17';
export const INVERTED_HULL_SCALE = 1.035;
export const ARMOR_SLATE_HEX = '#647082';
export const ARMOR_HIGHLIGHT_HEX = '#738094';
export const ALLY_VEST_HEX = '#647082';
export const ENEMY_ARMOR_BASE_HEX = '#647082';
export const ENEMY_VEST_HEX = '#647082';
export const ENEMY_HIGHLIGHT_HEX = '#738094';
export const FRAME_DARK_HEX = '#2B3340';
export const WEAPON_METAL_HEX = '#222730';
export const CONTOUR_MAX_DIST_M = 40;
export const UNIT_TEAM_EMISSIVES = Object.freeze({
  TEAM_BLUE: '#38BDF8',
  TEAM_RED: '#FB7185',
  TEAM_GOLD: '#FACC15',
  NEUTRAL_HOSTILE: '#FF9100',
});

const _sharedContourMat = new THREE.LineBasicMaterial({
  color: CONTOUR_COLOR_HEX,
});
const _sharedInvertedHullMat = new THREE.MeshBasicMaterial({
  color: 0x0B0F17,
  side: THREE.BackSide,
});

const _sharedFrameMat = new THREE.MeshLambertMaterial({ color: FRAME_DARK_HEX });
const _sharedWeaponMat = new THREE.MeshLambertMaterial({ color: WEAPON_METAL_HEX });
const _sharedCrateWoodMat = new THREE.MeshLambertMaterial({ color: '#8A6738' });
const _sharedCrateAmmoMat = new THREE.MeshLambertMaterial({ color: '#D4A62A' });
const _sharedC4YellowMat = new THREE.MeshLambertMaterial({ color: '#FFD600' });
const _sharedGoldMat = new THREE.MeshBasicMaterial({ color: '#FFD600' });
const _sharedSootMat = new THREE.MeshBasicMaterial({
  color: '#111317',
  transparent: true,
  opacity: 0.38,
  depthWrite: false,
});

const _sharedJointSphereGeo = new THREE.SphereGeometry(1, 6, 4);
const _sharedJointCylGeo = new THREE.CylinderGeometry(1, 1, 1, 6);
_sharedJointCylGeo.rotateZ(Math.PI / 2);

const _edgesGeoCache = new WeakMap();

let _initialized = false;
let _presetId = 'standard';

export function getInvertedHullMaterial() {
  return _sharedInvertedHullMat;
}

function getEdgesGeometry(geo) {
  let edges = _edgesGeoCache.get(geo);
  if (!edges) {
    edges = new THREE.EdgesGeometry(geo, CONTOUR_THRESHOLD_DEG);
    _edgesGeoCache.set(geo, edges);
  }
  return edges;
}

/**
 * Attaches crisp hard-surface comic contour LineSegments (#0B0F17, 20°) to a mesh
 * and registers it in rootGroup.userData.contours for 40m / performance culling.
 */
export function addTacticalContour(mesh, rootGroup, showContours = true) {
  if (!mesh || !mesh.geometry) return null;
  const edges = getEdgesGeometry(mesh.geometry);
  const lines = new THREE.LineSegments(edges, _sharedContourMat);
  lines.name = 'tw_contour';
  lines.visible = showContours;
  lines.raycast = () => {};
  mesh.add(lines);
  if (rootGroup?.userData?.contours) {
    rootGroup.userData.contours.push(lines);
  }
  return lines;
}

/**
 * Attaches a fast BackSide Inverted-Hull comic outline (#0B0F17, scale 1.035)
 * sharing the source mesh geometry (0 extra VRAM copy) and registered for 40m culling.
 */
export function addInvertedHullOutline(
  mesh,
  rootGroup,
  showContours = true,
  scale = INVERTED_HULL_SCALE,
) {
  if (!mesh || !mesh.geometry) return null;
  const hull = new THREE.Mesh(mesh.geometry, _sharedInvertedHullMat);
  hull.name = 'tw_outline_hull';
  hull.scale.setScalar(scale);
  hull.visible = showContours;
  hull.raycast = () => {};
  hull.castShadow = false;
  hull.receiveShadow = false;
  mesh.add(hull);
  if (rootGroup?.userData?.invertedHulls) {
    rootGroup.userData.invertedHulls.push(hull);
  }
  return hull;
}

function addJointBall(parent, radius, pos = [0, 0, 0], rootGroup = null) {
  const m = new THREE.Mesh(_sharedJointSphereGeo, _sharedFrameMat);
  m.name = 'tw_joint';
  m.position.set(pos[0], pos[1], pos[2]);
  m.scale.setScalar(radius);
  m.castShadow = false;
  m.receiveShadow = false;
  parent.add(m);
  void rootGroup;
  return m;
}

function addJointCylinder(parent, radius, length, pos = [0, 0, 0], rootGroup = null) {
  const m = new THREE.Mesh(_sharedJointCylGeo, _sharedFrameMat);
  m.name = 'tw_joint';
  m.position.set(pos[0], pos[1], pos[2]);
  m.scale.set(length, radius, radius);
  m.castShadow = false;
  m.receiveShadow = false;
  parent.add(m);
  void rootGroup;
  return m;
}

/**
 * Creates beveled / chamfered armor plate geometry via ExtrudeGeometry.
 */
function createChamferedBoxGeometry(w, h, d, bevel = 0.03) {
  const b = Math.min(bevel, Math.min(w, h, d) * 0.35);
  const hw = Math.max(0.01, w * 0.5 - b);
  const hh = Math.max(0.01, h * 0.5 - b);
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.closePath();

  const depth = Math.max(0.01, d - b * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 1,
    curveSegments: 1,
  });
  geo.center();
  return geo;
}

/**
 * Creates an angled wedge / helmet hood geometry via ExtrudeGeometry.
 */
function createWedgeGeometry(width, height, depth, topSlope = 0.65, bevel = 0.03) {
  const b = Math.min(bevel, Math.min(width, height, depth) * 0.25);
  const shape = new THREE.Shape();
  const hd = Math.max(0.01, depth * 0.5 - b);
  const hh = Math.max(0.01, height * 0.5 - b);
  shape.moveTo(-hd, -hh);
  shape.lineTo(hd, -hh);
  shape.lineTo(hd * topSlope, hh);
  shape.lineTo(-hd * 0.85, hh);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, width - b * 2),
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 1,
  });
  geo.center();
  geo.rotateY(Math.PI / 2);
  return geo;
}

export function resolveTeamAccentColor(teamId, palette = COLORBLIND_PALETTES.STANDARD) {
  const pal = palette ?? COLORBLIND_PALETTES.STANDARD;
  const isStandardPal = !palette
    || palette === COLORBLIND_PALETTES.STANDARD
    || (palette.TEAM_BLUE === COLORBLIND_PALETTES.STANDARD.TEAM_BLUE
      && palette.TEAM_RED === COLORBLIND_PALETTES.STANDARD.TEAM_RED);
  if (isStandardPal) {
    if (teamId === 'TEAM_BLUE') return UNIT_TEAM_EMISSIVES.TEAM_BLUE;
    if (teamId === 'TEAM_RED') return UNIT_TEAM_EMISSIVES.TEAM_RED;
    if (teamId === 'TEAM_GOLD') return UNIT_TEAM_EMISSIVES.TEAM_GOLD;
    return UNIT_TEAM_EMISSIVES.NEUTRAL_HOSTILE;
  }
  if (teamId === 'TEAM_BLUE') return pal.TEAM_BLUE;
  if (teamId === 'TEAM_RED') return pal.TEAM_RED;
  if (teamId === 'TEAM_GOLD') return pal.TEAM_GOLD;
  return UNIT_TEAM_EMISSIVES.NEUTRAL_HOSTILE;
}

/**
 * Builds the unit's material set from balanceConfig values.
 * ALL teams wear neutral tactical steel-grey armor (#647082) with dark mechanics (#2B3340)
 * and anthracite weapons (#222730). Team/colorblind color is restricted strictly to
 * MeshBasicMaterial emissives (visors, chest cores, drone thrusters) and narrow accent strips.
 */
export function createUnitMaterials({
  team = 'TEAM_BLUE',
  palette = COLORBLIND_PALETTES.STANDARD,
  camoColor = null,
  armorTexture = null,
  presetId = 'standard',
} = {}) {
  const accentHex = resolveTeamAccentColor(team, palette);
  const baseHex = camoColor || ARMOR_SLATE_HEX;
  const vestHex = camoColor || ARMOR_SLATE_HEX;
  const highlightHex = camoColor || ARMOR_HIGHLIGHT_HEX;
  const visorHex = accentHex;

  const preset = GRAPHICS_PRESETS[presetId] ?? GRAPHICS_PRESETS.standard;
  const useStandard = preset.material === 'MeshStandardMaterial';

  const armorOpts = {
    color: baseHex,
    map: armorTexture ?? null,
  };
  const vestOpts = {
    color: vestHex,
    map: armorTexture ?? null,
  };
  const highlightOpts = {
    color: highlightHex,
    map: armorTexture ?? null,
  };
  const accentOpts = {
    color: accentHex,
    map: null,
  };

  let armorMat;
  let vestMat;
  let armorHighlightMat;
  let accentMat;
  if (useStandard) {
    armorMat = new THREE.MeshStandardMaterial({ ...armorOpts, roughness: 0.72, metalness: 0.28 });
    vestMat = new THREE.MeshStandardMaterial({ ...vestOpts, roughness: 0.68, metalness: 0.28 });
    armorHighlightMat = new THREE.MeshStandardMaterial({ ...highlightOpts, roughness: 0.64, metalness: 0.24 });
    accentMat = new THREE.MeshStandardMaterial({ ...accentOpts, roughness: 0.50, metalness: 0.25 });
  } else {
    armorMat = new THREE.MeshLambertMaterial(armorOpts);
    vestMat = new THREE.MeshLambertMaterial(vestOpts);
    armorHighlightMat = new THREE.MeshLambertMaterial(highlightOpts);
    accentMat = new THREE.MeshLambertMaterial(accentOpts);
  }

  const visorMat = new THREE.MeshBasicMaterial({ color: visorHex });
  const coreMat = new THREE.MeshBasicMaterial({ color: accentHex });

  return {
    armorMat,
    vestMat,
    armorHighlightMat,
    accentMat,
    visorMat,
    coreMat,
    frameMat: _sharedFrameMat,
    weaponMat: _sharedWeaponMat,
    baseHex,
    vestHex,
    highlightHex,
    accentHex,
    visorHex,
    disposableMats: [armorMat, vestMat, armorHighlightMat, accentMat, visorMat, coreMat],
  };
}

function createPivotGroup(name, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(x, y, z);
  return g;
}

function createBaseUnitGroup(chassisId, mats) {
  const root = new THREE.Group();
  root.name = `unit_${chassisId}`;
  root.userData = {
    chassisId,
    mats,
    contours: [],
    invertedHulls: [],
    ownedGeometries: [],
    ownedMaterials: [...mats.disposableMats],
    pivots: {
      bodyPivot: createPivotGroup('bodyPivot'),
      headPivot: createPivotGroup('headPivot'),
      leftLegPivot: createPivotGroup('leftLegPivot'),
      rightLegPivot: createPivotGroup('rightLegPivot'),
      leftArmPivot: createPivotGroup('leftArmPivot'),
      rightArmPivot: createPivotGroup('rightArmPivot'),
      turretPivot: createPivotGroup('turretPivot'),
      barrelPivot: createPivotGroup('barrelPivot'),
      wheelPivots: [],
      rotorPivots: [],
      spiderLegPivots: [],
      mineCylinders: [],
      drillPivot: null,
      minigunBarrelPivot: null,
      radarDishPivot: null,
      radarSweepRing: null,
      magPulseShieldMesh: null,
      cargoCratePivot: null,
      parachuteMesh: null,
      welderTipPivot: null,
      aegisShieldPivot: null,
      aegisGlowMesh: null,
      veteranGroup: null,
    },
    meta: {
      isDrone: false,
      hoverHeight: 0,
      hasIndependentTurret: false,
      veteranRank: 0,
      veteranMountPos: [0, 1.35, 0],
    },
    anim: {
      walkPhase: 0,
      recoil: 0,
      stutterPhase: 0,
      time: 0,
      hitFlashing: false,
      wasMarked: false,
      cloaked: false,
      deployed: false,
    },
  };
  return root;
}

function addPart(parent, geo, mat, rootGroup, {
  pos = [0, 0, 0],
  rot = [0, 0, 0],
  contour = true,
  outline = false,
  showContours = true,
} = {}) {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.set(rot[0], rot[1], rot[2]);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  parent.add(mesh);
  rootGroup.userData.ownedGeometries.push(geo);
  if (contour) {
    addTacticalContour(mesh, rootGroup, showContours);
  }
  if (outline) {
    addInvertedHullOutline(mesh, rootGroup, showContours);
  }
  return mesh;
}

function buildWeaponMesh(type, rootGroup, mats, showContours) {
  const weaponGroup = new THREE.Group();
  weaponGroup.name = `weapon_${type}`;

  if (type === 'SMG') {
    addPart(weaponGroup, createChamferedBoxGeometry(0.11, 0.14, 0.42, 0.015), mats.weaponMat, rootGroup, {
      pos: [0, 0, -0.14], outline: true, showContours,
    });
    addPart(weaponGroup, new THREE.CylinderGeometry(0.025, 0.025, 0.22, 6), mats.weaponMat, rootGroup, {
      pos: [0, 0.02, -0.42], rot: [Math.PI / 2, 0, 0], contour: false, outline: true, showContours,
    });
    addPart(weaponGroup, new THREE.BoxGeometry(0.06, 0.16, 0.08), mats.frameMat, rootGroup, {
      pos: [0, -0.12, -0.16], contour: false,
    });
  } else if (type === 'BURST_RIFLE') {
    addPart(weaponGroup, createChamferedBoxGeometry(0.1, 0.14, 0.68, 0.015), mats.weaponMat, rootGroup, {
      pos: [0, 0, -0.26], outline: true, showContours,
    });
    addPart(weaponGroup, new THREE.CylinderGeometry(0.026, 0.03, 0.34, 6), mats.weaponMat, rootGroup, {
      pos: [0, 0.02, -0.72], rot: [Math.PI / 2, 0, 0], contour: false, outline: true, showContours,
    });
    addPart(weaponGroup, new THREE.BoxGeometry(0.06, 0.06, 0.24), mats.frameMat, rootGroup, {
      pos: [0, 0.1, -0.24], contour: false,
    });
  }
  return weaponGroup;
}

/**
 * 1. SCOUT: Sleek, forward-leaning recon humanoid, narrow head with wide glowing visor + antenna,
 * compact shoulder pads with thin team stripes, dark joint balls, thin agile legs, compact SMG.
 */
function buildScoutUnit(mats, showContours) {
  const root = createBaseUnitGroup('scout', mats);
  const { pivots } = root.userData;

  pivots.bodyPivot.position.set(0, 0.68, 0);
  pivots.bodyPivot.rotation.x = -0.10; // forward recon lean
  root.add(pivots.bodyPivot);

  // Pelvis & sleek beveled steel chest
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.36, 0.14, 0.24, 0.02), mats.frameMat, root, {
    pos: [0, 0.06, 0], showContours,
  });
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.42, 0.44, 0.28, 0.03), mats.armorMat, root, {
    pos: [0, 0.34, 0], outline: true, showContours,
  });
  // Emissive chest core
  addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.14, 0.08, 0.05), mats.coreMat, root, {
    pos: [0, 0.38, -0.14], contour: false,
  });
  // Recon backpack
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.26, 0.32, 0.14, 0.02), mats.frameMat, root, {
    pos: [0, 0.36, 0.19], outline: true, showContours,
  });

  // Head pivot + narrow angled helmet + wide visor + antenna
  pivots.headPivot.position.set(0, 0.62, -0.02);
  pivots.bodyPivot.add(pivots.headPivot);
  addPart(pivots.headPivot, createWedgeGeometry(0.24, 0.24, 0.30, 0.72, 0.03), mats.armorHighlightMat, root, {
    pos: [0, 0.12, 0], outline: true, showContours,
  });
  addPart(pivots.headPivot, new THREE.BoxGeometry(0.22, 0.065, 0.05), mats.visorMat, root, {
    pos: [0, 0.13, -0.14], contour: false,
  });
  // Radio antenna
  addPart(pivots.headPivot, new THREE.CylinderGeometry(0.012, 0.018, 0.34, 6), mats.frameMat, root, {
    pos: [0.09, 0.34, 0.08], contour: false,
  });
  addPart(pivots.headPivot, new THREE.SphereGeometry(0.022, 6, 6), mats.visorMat, root, {
    pos: [0.09, 0.52, 0.08], contour: false,
  });

  // Thin fast-moving legs with hip & knee joints
  for (const [side, key] of [[-1, 'leftLegPivot'], [1, 'rightLegPivot']]) {
    const legPivot = pivots[key];
    legPivot.position.set(side * 0.13, 0.66, 0);
    root.add(legPivot);
    addJointBall(legPivot, 0.065, [0, 0, 0], root);
    addPart(legPivot, createChamferedBoxGeometry(0.13, 0.30, 0.15, 0.02), mats.armorMat, root, {
      pos: [0, -0.17, 0], outline: true, showContours,
    });
    addJointBall(legPivot, 0.06, [0, -0.33, 0.01], root);
    addPart(legPivot, createChamferedBoxGeometry(0.11, 0.30, 0.13, 0.015), mats.frameMat, root, {
      pos: [0, -0.49, 0.02], outline: true, showContours,
    });
    addPart(legPivot, createChamferedBoxGeometry(0.14, 0.08, 0.22, 0.015), mats.armorMat, root, {
      pos: [0, -0.62, -0.04], outline: true, showContours,
    });
  }

  // Arms + shoulder/elbow joints + compact pauldrons with narrow team accent strip + SMG
  for (const [side, key] of [[-1, 'leftArmPivot'], [1, 'rightArmPivot']]) {
    const armPivot = pivots[key];
    armPivot.position.set(side * 0.27, 0.50, 0);
    pivots.bodyPivot.add(armPivot);
    addJointBall(armPivot, 0.065, [0, 0, 0], root);
    addPart(armPivot, createChamferedBoxGeometry(0.14, 0.12, 0.20, 0.03), mats.armorHighlightMat, root, {
      pos: [side * 0.02, 0.02, 0], outline: true, showContours,
    });
    addPart(armPivot, new THREE.BoxGeometry(0.035, 0.045, 0.16), mats.accentMat, root, {
      pos: [side * 0.085, 0.04, 0], contour: false,
    });
    addPart(armPivot, createChamferedBoxGeometry(0.10, 0.18, 0.11, 0.015), mats.armorMat, root, {
      pos: [side * 0.01, -0.11, -0.01], rot: [0.22, 0, 0], showContours,
    });
    addJointBall(armPivot, 0.052, [side * 0.01, -0.20, -0.03], root);
    addPart(armPivot, createChamferedBoxGeometry(0.095, 0.19, 0.105, 0.015), mats.armorMat, root, {
      pos: [side * 0.01, -0.28, -0.07], rot: [0.52, 0, 0], showContours,
    });
  }

  pivots.barrelPivot.position.set(0.02, -0.30, -0.16);
  pivots.rightArmPivot.add(pivots.barrelPivot);
  pivots.barrelPivot.add(buildWeaponMesh('SMG', root, mats, showContours));

  return root;
}

/**
 * 2. HUNTER: Balanced medium-armored tactical soldier, angular helmet with prominent visor,
 * neutral steel armor with glowing chest core, narrow shoulder stripes, joints, long BURST_RIFLE.
 */
function buildHunterUnit(mats, showContours) {
  const root = createBaseUnitGroup('hunter', mats);
  const { pivots } = root.userData;

  pivots.bodyPivot.position.set(0, 0.72, 0);
  root.add(pivots.bodyPivot);

  // Pelvis & armored torso
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.44, 0.16, 0.28, 0.02), mats.frameMat, root, {
    pos: [0, 0.06, 0], showContours,
  });
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.54, 0.54, 0.34, 0.03), mats.armorMat, root, {
    pos: [0, 0.38, 0], outline: true, showContours,
  });
  // Steel chest plates + central emissive core
  for (const side of [-1, 1]) {
    addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.20, 0.24, 0.08, 0.02), mats.armorHighlightMat, root, {
      pos: [side * 0.13, 0.44, -0.18], showContours,
    });
  }
  addPart(pivots.bodyPivot, new THREE.CylinderGeometry(0.065, 0.065, 0.05, 6), mats.coreMat, root, {
    pos: [0, 0.44, -0.19], rot: [Math.PI / 2, 0, 0], contour: false,
  });

  // Angular tactical helmet
  pivots.headPivot.position.set(0, 0.70, 0);
  pivots.bodyPivot.add(pivots.headPivot);
  addPart(pivots.headPivot, createWedgeGeometry(0.30, 0.28, 0.34, 0.78, 0.03), mats.armorHighlightMat, root, {
    pos: [0, 0.14, 0], outline: true, showContours,
  });
  addPart(pivots.headPivot, new THREE.BoxGeometry(0.26, 0.08, 0.05), mats.visorMat, root, {
    pos: [0, 0.15, -0.16], contour: false,
  });

  // Legs with hip & knee joints and steel thigh armor plates
  for (const [side, key] of [[-1, 'leftLegPivot'], [1, 'rightLegPivot']]) {
    const legPivot = pivots[key];
    legPivot.position.set(side * 0.16, 0.70, 0);
    root.add(legPivot);
    addJointBall(legPivot, 0.08, [0, 0, 0], root);
    addPart(legPivot, createChamferedBoxGeometry(0.18, 0.32, 0.20, 0.025), mats.armorMat, root, {
      pos: [0, -0.17, 0], outline: true, showContours,
    });
    // Outer thigh plate
    addPart(legPivot, createChamferedBoxGeometry(0.06, 0.24, 0.16, 0.015), mats.armorHighlightMat, root, {
      pos: [side * 0.10, -0.17, 0], showContours,
    });
    addJointBall(legPivot, 0.072, [0, -0.34, 0], root);
    addPart(legPivot, createChamferedBoxGeometry(0.15, 0.32, 0.16, 0.02), mats.frameMat, root, {
      pos: [0, -0.51, 0], outline: true, showContours,
    });
    addPart(legPivot, createChamferedBoxGeometry(0.18, 0.10, 0.26, 0.02), mats.armorMat, root, {
      pos: [0, -0.65, -0.04], outline: true, showContours,
    });
  }

  // Arms + shoulder/elbow joints + steel pauldrons with narrow team stripes + BURST_RIFLE
  for (const [side, key] of [[-1, 'leftArmPivot'], [1, 'rightArmPivot']]) {
    const armPivot = pivots[key];
    armPivot.position.set(side * 0.34, 0.56, 0);
    pivots.bodyPivot.add(armPivot);
    addJointBall(armPivot, 0.08, [0, 0, 0], root);
    addPart(armPivot, createChamferedBoxGeometry(0.18, 0.18, 0.26, 0.03), mats.armorHighlightMat, root, {
      pos: [side * 0.03, 0.04, 0], outline: true, showContours,
    });
    addPart(armPivot, new THREE.BoxGeometry(0.04, 0.05, 0.22), mats.accentMat, root, {
      pos: [side * 0.115, 0.07, 0], contour: false,
    });
    addPart(armPivot, createChamferedBoxGeometry(0.13, 0.20, 0.13, 0.02), mats.armorMat, root, {
      pos: [side * 0.01, -0.11, -0.02], rot: [0.35, side * -0.12, 0], showContours,
    });
    addJointBall(armPivot, 0.062, [side * 0.01, -0.21, -0.06], root);
    addPart(armPivot, createChamferedBoxGeometry(0.12, 0.21, 0.13, 0.02), mats.armorMat, root, {
      pos: [side * 0.01, -0.29, -0.12], rot: [0.68, side * -0.18, 0], showContours,
    });
  }

  pivots.barrelPivot.position.set(-0.08, -0.26, -0.20);
  pivots.rightArmPivot.add(pivots.barrelPivot);
  pivots.barrelPivot.add(buildWeaponMesh('BURST_RIFLE', root, mats, showContours));

  return root;
}

/**
 * 3. AEGIS: Massive heavy mech, bulky angled steel shoulder pauldrons with narrow team stripes,
 * deep chest with glowing reactor core, dark joints, SMG on right arm, curved 110° energy shield.
 */
function buildAegisUnit(mats, showContours) {
  const root = createBaseUnitGroup('aegis', mats);
  const { pivots } = root.userData;

  pivots.bodyPivot.position.set(0, 0.76, 0);
  root.add(pivots.bodyPivot);

  // Heavy pelvis & deep armored chest
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.58, 0.20, 0.38, 0.03), mats.frameMat, root, {
    pos: [0, 0.08, 0], showContours,
  });
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.76, 0.68, 0.48, 0.03), mats.armorMat, root, {
    pos: [0, 0.48, 0], outline: true, showContours,
  });
  // Glowing reactor core in chest
  addPart(pivots.bodyPivot, new THREE.CylinderGeometry(0.11, 0.11, 0.06, 8), mats.coreMat, root, {
    pos: [0, 0.50, -0.24], rot: [Math.PI / 2, 0, 0], contour: false,
  });

  // Heavy recessed armored head
  pivots.headPivot.position.set(0, 0.84, -0.02);
  pivots.bodyPivot.add(pivots.headPivot);
  addPart(pivots.headPivot, createChamferedBoxGeometry(0.34, 0.26, 0.34, 0.03), mats.armorHighlightMat, root, {
    pos: [0, 0.12, 0], outline: true, showContours,
  });
  addPart(pivots.headPivot, new THREE.BoxGeometry(0.28, 0.07, 0.05), mats.visorMat, root, {
    pos: [0, 0.12, -0.17], contour: false,
  });

  // Heavy armored legs with hip & knee cylinders
  for (const [side, key] of [[-1, 'leftLegPivot'], [1, 'rightLegPivot']]) {
    const legPivot = pivots[key];
    legPivot.position.set(side * 0.24, 0.76, 0);
    root.add(legPivot);
    addJointBall(legPivot, 0.105, [0, 0, 0], root);
    addPart(legPivot, createChamferedBoxGeometry(0.24, 0.35, 0.28, 0.03), mats.armorMat, root, {
      pos: [0, -0.19, 0], outline: true, showContours,
    });
    addJointCylinder(legPivot, 0.088, 0.26, [0, -0.37, 0], root);
    addPart(legPivot, createChamferedBoxGeometry(0.22, 0.34, 0.24, 0.025), mats.frameMat, root, {
      pos: [0, -0.54, 0], outline: true, showContours,
    });
    addPart(legPivot, createChamferedBoxGeometry(0.28, 0.12, 0.36, 0.025), mats.armorMat, root, {
      pos: [0, -0.70, -0.04], outline: true, showContours,
    });
  }

  // Massive steel shoulder pauldrons with narrow team accent stripe & arms with joints
  for (const [side, key] of [[-1, 'leftArmPivot'], [1, 'rightArmPivot']]) {
    const armPivot = pivots[key];
    armPivot.position.set(side * 0.48, 0.68, 0);
    pivots.bodyPivot.add(armPivot);
    addJointBall(armPivot, 0.11, [0, 0, 0], root);
    addPart(armPivot, createWedgeGeometry(0.32, 0.30, 0.46, 0.65, 0.03), mats.armorHighlightMat, root, {
      pos: [side * 0.06, 0.08, 0], outline: true, showContours,
    });
    addPart(armPivot, new THREE.BoxGeometry(0.05, 0.06, 0.40), mats.accentMat, root, {
      pos: [side * 0.22, 0.11, 0], contour: false,
    });
    addPart(armPivot, createChamferedBoxGeometry(0.20, 0.23, 0.22, 0.025), mats.armorMat, root, {
      pos: [side * 0.04, -0.14, -0.02], showContours,
    });
    addJointBall(armPivot, 0.085, [side * 0.04, -0.27, -0.03], root);
    addPart(armPivot, createChamferedBoxGeometry(0.18, 0.24, 0.20, 0.025), mats.armorMat, root, {
      pos: [side * 0.04, -0.39, -0.05], showContours,
    });
  }

  // Right arm SMG
  pivots.barrelPivot.position.set(0.04, -0.40, -0.18);
  pivots.rightArmPivot.add(pivots.barrelPivot);
  pivots.barrelPivot.add(buildWeaponMesh('SMG', root, mats, showContours));

  // Left arm curved 110° energy tower shield
  const shieldPivot = createPivotGroup('aegisShieldPivot', -0.06, -0.26, -0.28);
  pivots.leftArmPivot.add(shieldPivot);
  pivots.aegisShieldPivot = shieldPivot;

  // Solid shield emitter spine
  addPart(shieldPivot, createChamferedBoxGeometry(0.18, 1.15, 0.10, 0.02), mats.frameMat, root, {
    pos: [0, 0, 0.05], outline: true, showContours,
  });

  // 110° curved translucent energy barrier
  const arcRad = (CHASSIS_STATS.aegis.shieldArcDeg * Math.PI) / 180;
  const shieldGeo = new THREE.CylinderGeometry(0.78, 0.78, 1.24, 12, 1, true, Math.PI - arcRad * 0.5, arcRad);
  const shieldGlowMat = new THREE.MeshBasicMaterial({
    color: mats.coreMat.color,
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  root.userData.ownedMaterials.push(shieldGlowMat);
  const shieldMesh = addPart(shieldPivot, shieldGeo, shieldGlowMat, root, {
    pos: [0.46, 0, 0.54], contour: false,
  });
  pivots.aegisGlowMesh = shieldMesh;

  // Glowing top/bottom rim arcs on shield
  const rimGeo = new THREE.CylinderGeometry(0.79, 0.79, 0.05, 12, 1, true, Math.PI - arcRad * 0.5, arcRad);
  addPart(shieldPivot, rimGeo, mats.visorMat, root, { pos: [0.46, 0.61, 0.54], contour: false });
  addPart(shieldPivot, rimGeo, mats.visorMat, root, { pos: [0.46, -0.61, 0.54], contour: false });

  return root;
}

/**
 * 4. MULE: 6-wheeled low-profile logistics vehicle with flat cargo bed,
 * stacked ammo & supply crates, compact front sensor eye, and double comic outlines on wheels.
 */
function buildMuleUnit(mats, showContours) {
  const root = createBaseUnitGroup('mule', mats);
  const { pivots } = root.userData;

  pivots.bodyPivot.position.set(0, 0.24, 0);
  root.add(pivots.bodyPivot);

  // Low-profile steel chassis hull & flat cargo bed
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.86, 0.26, 1.18, 0.03), mats.armorMat, root, {
    pos: [0, 0.14, 0], outline: true, showContours,
  });
  // Side wheel mudguards / track skirts + narrow team flank stripes
  for (const side of [-1, 1]) {
    addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.14, 0.14, 1.10, 0.02), mats.frameMat, root, {
      pos: [side * 0.44, 0.22, 0], showContours,
    });
    addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.035, 0.045, 0.86), mats.accentMat, root, {
      pos: [side * 0.515, 0.23, 0], contour: false,
    });
  }

  // Front angled cab + compact sensor eye
  addPart(pivots.bodyPivot, createWedgeGeometry(0.68, 0.26, 0.36, 0.62, 0.03), mats.armorHighlightMat, root, {
    pos: [0, 0.38, -0.38], outline: true, showContours,
  });
  pivots.headPivot.position.set(0, 0.40, -0.54);
  pivots.bodyPivot.add(pivots.headPivot);
  addPart(pivots.headPivot, new THREE.CylinderGeometry(0.08, 0.09, 0.08, 8), mats.frameMat, root, {
    pos: [0, 0, 0], rot: [Math.PI / 2, 0, 0], outline: true, showContours,
  });
  addPart(pivots.headPivot, new THREE.CylinderGeometry(0.05, 0.05, 0.03, 8), mats.visorMat, root, {
    pos: [0, 0, -0.04], rot: [Math.PI / 2, 0, 0], contour: false,
  });

  // Stacked ammo & supply crates on rear cargo bed
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.56, 0.24, 0.44, 0.02), _sharedCrateAmmoMat, root, {
    pos: [-0.08, 0.39, 0.22], outline: true, showContours,
  });
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.32, 0.22, 0.32, 0.02), _sharedCrateWoodMat, root, {
    pos: [0.16, 0.61, 0.24], rot: [0, 0.18, 0], showContours,
  });
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.28, 0.18, 0.26, 0.015), mats.frameMat, root, {
    pos: [-0.14, 0.59, 0.18], showContours,
  });

  // 6 rugged wheels (3 per side) with double comic outline
  const wheelGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.14, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  root.userData.ownedGeometries.push(wheelGeo);

  for (const side of [-1, 1]) {
    for (const zOff of [-0.38, 0, 0.38]) {
      const wPivot = createPivotGroup(`wheel_${side}_${zOff}`, side * 0.48, 0.18, zOff);
      root.add(wPivot);
      const wheelMesh = new THREE.Mesh(wheelGeo, mats.frameMat);
      wPivot.add(wheelMesh);
      addTacticalContour(wheelMesh, root, showContours);
      addInvertedHullOutline(wheelMesh, root, showContours);
      pivots.wheelPivots.push(wPivot);
    }
  }

  return root;
}

/**
 * 5. MORTAR: Compact wide-stance artillery bot with hydraulic mortar tube on back/shoulder
 * (`barrelPivot` lifts on fire), hip/knee joints, and stabilizer feet.
 */
function buildMortarUnit(mats, showContours) {
  const root = createBaseUnitGroup('mortar', mats);
  const { pivots, meta } = root.userData;
  meta.veteranMountPos = [0, 1.45, 0];

  pivots.bodyPivot.position.set(0, 0.56, 0);
  root.add(pivots.bodyPivot);

  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.62, 0.48, 0.46, 0.03), mats.armorMat, root, {
    pos: [0, 0.28, 0], outline: true, showContours,
  });
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.42, 0.20, 0.08, 0.02), mats.armorHighlightMat, root, {
    pos: [0, 0.34, -0.25], showContours,
  });
  // Narrow chest stripe + glowing core pip
  addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.30, 0.05, 0.04), mats.accentMat, root, {
    pos: [0, 0.36, -0.295], contour: false,
  });
  addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.10, 0.06, 0.04), mats.coreMat, root, {
    pos: [0, 0.24, -0.285], contour: false,
  });

  // Compact optical head
  pivots.headPivot.position.set(0, 0.56, -0.10);
  pivots.bodyPivot.add(pivots.headPivot);
  addPart(pivots.headPivot, createChamferedBoxGeometry(0.28, 0.20, 0.24, 0.03), mats.armorHighlightMat, root, {
    pos: [0, 0.10, 0], outline: true, showContours,
  });
  addPart(pivots.headPivot, new THREE.BoxGeometry(0.22, 0.06, 0.04), mats.visorMat, root, {
    pos: [0, 0.10, -0.12], contour: false,
  });

  // Heavy hydraulic dorsal mortar barrel (`barrelPivot` elevates on fire)
  pivots.barrelPivot.position.set(0.10, 0.58, 0.12);
  pivots.barrelPivot.rotation.x = 0.62;
  pivots.bodyPivot.add(pivots.barrelPivot);
  addJointCylinder(pivots.barrelPivot, 0.09, 0.32, [0, 0.02, 0], root);
  addPart(pivots.barrelPivot, createChamferedBoxGeometry(0.26, 0.22, 0.28, 0.02), mats.frameMat, root, {
    pos: [0, 0.04, 0], outline: true, showContours,
  });
  addPart(pivots.barrelPivot, new THREE.CylinderGeometry(0.11, 0.13, 0.92, 10), mats.weaponMat, root, {
    pos: [0, 0.42, -0.06], outline: true, showContours,
  });
  addPart(pivots.barrelPivot, new THREE.CylinderGeometry(0.14, 0.14, 0.08, 10), mats.accentMat, root, {
    pos: [0, 0.84, -0.06], showContours,
  });

  // Wide-stance legs with hip/knee joints and stabilizer spades
  for (const [side, key] of [[-1, 'leftLegPivot'], [1, 'rightLegPivot']]) {
    const legPivot = pivots[key];
    legPivot.position.set(side * 0.28, 0.56, 0);
    root.add(legPivot);
    addJointBall(legPivot, 0.085, [0, 0, 0], root);
    addPart(legPivot, createChamferedBoxGeometry(0.18, 0.24, 0.22, 0.02), mats.armorMat, root, {
      pos: [side * 0.04, -0.14, 0], rot: [0, 0, side * -0.14], outline: true, showContours,
    });
    addJointCylinder(legPivot, 0.072, 0.20, [side * 0.06, -0.27, 0], root);
    addPart(legPivot, createChamferedBoxGeometry(0.16, 0.22, 0.20, 0.02), mats.armorMat, root, {
      pos: [side * 0.08, -0.38, 0], rot: [0, 0, side * -0.10], showContours,
    });
    // Wide stabilizer foot
    addPart(legPivot, createChamferedBoxGeometry(0.26, 0.10, 0.44, 0.02), mats.frameMat, root, {
      pos: [side * 0.10, -0.50, -0.02], outline: true, showContours,
    });
  }

  return root;
}

/**
 * 6. MINE_DOG: Quadruped crouched robot dog with wedge sensor head, dark joints, and dorsal rack
 * holding 3 individually visible blinking mine cylinders (driven by `remainingMines`).
 */
function buildMineDogUnit(mats, showContours) {
  const root = createBaseUnitGroup('mine_dog', mats);
  const { pivots, meta } = root.userData;
  meta.veteranMountPos = [0, 0.82, 0];

  pivots.bodyPivot.position.set(0, 0.42, 0);
  root.add(pivots.bodyPivot);

  // Crouched quadruped steel torso + narrow side accent strips
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.46, 0.26, 0.84, 0.03), mats.armorMat, root, {
    pos: [0, 0.08, 0], outline: true, showContours,
  });
  for (const side of [-1, 1]) {
    addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.035, 0.045, 0.56), mats.accentMat, root, {
      pos: [side * 0.235, 0.11, 0], contour: false,
    });
  }
  // Wedge sensor head
  pivots.headPivot.position.set(0, 0.14, -0.46);
  pivots.bodyPivot.add(pivots.headPivot);
  addPart(pivots.headPivot, createWedgeGeometry(0.30, 0.22, 0.34, 0.55, 0.03), mats.armorHighlightMat, root, {
    pos: [0, 0.02, -0.08], outline: true, showContours,
  });
  addPart(pivots.headPivot, new THREE.BoxGeometry(0.24, 0.06, 0.04), mats.visorMat, root, {
    pos: [0, 0.04, -0.24], contour: false,
  });

  // Dorsal rack with 3 individually visible mine cylinders + blinking LEDs
  for (let i = 0; i < 3; i += 1) {
    const mineGrp = createPivotGroup(`mine_slot_${i}`, 0, 0.27, -0.18 + i * 0.22);
    pivots.bodyPivot.add(mineGrp);
    addPart(mineGrp, new THREE.CylinderGeometry(0.11, 0.12, 0.08, 8), mats.weaponMat, root, {
      pos: [0, 0, 0], outline: true, showContours,
    });
    const ledMat = new THREE.MeshBasicMaterial({ color: '#ff3d00' });
    root.userData.ownedMaterials.push(ledMat);
    const led = addPart(mineGrp, new THREE.BoxGeometry(0.05, 0.03, 0.05), ledMat, root, {
      pos: [0, 0.055, 0], contour: false,
    });
    mineGrp.userData.led = led;
    pivots.mineCylinders.push(mineGrp);
  }

  // 4 crouched dog legs with hip & knee joints
  for (const [side, zOff] of [[-1, -0.30], [1, -0.30], [-1, 0.30], [1, 0.30]]) {
    const legPivot = createPivotGroup(`dogLeg_${side}_${zOff}`, side * 0.26, 0.40, zOff);
    root.add(legPivot);
    addJointBall(legPivot, 0.062, [0, 0, 0], root);
    addPart(legPivot, createChamferedBoxGeometry(0.10, 0.24, 0.12, 0.015), mats.frameMat, root, {
      pos: [0, -0.13, 0.03], rot: [0.22, 0, 0], outline: true, showContours,
    });
    addJointBall(legPivot, 0.05, [0, -0.23, 0.04], root);
    addPart(legPivot, createChamferedBoxGeometry(0.08, 0.22, 0.10, 0.015), mats.armorMat, root, {
      pos: [0, -0.32, -0.02], rot: [-0.18, 0, 0], outline: true, showContours,
    });
    pivots.spiderLegPivots.push({ pivot: legPivot, side, phaseOff: zOff < 0 ? 0 : Math.PI });
  }

  return root;
}

/**
 * 7. LEECH: 6-legged spider sabotage bot with low oval chassis, glowing capacitor cells on back,
 * and front pincer mandibles.
 */
function buildLeechUnit(mats, showContours) {
  const root = createBaseUnitGroup('leech', mats);
  const { pivots, meta } = root.userData;
  meta.veteranMountPos = [0, 0.72, 0];

  pivots.bodyPivot.position.set(0, 0.34, 0);
  root.add(pivots.bodyPivot);

  // Low oval-ish armored steel carapace
  const carapaceGeo = new THREE.CylinderGeometry(0.36, 0.44, 0.24, 8);
  carapaceGeo.scale(0.95, 1, 1.32);
  addPart(pivots.bodyPivot, carapaceGeo, mats.armorMat, root, {
    pos: [0, 0.08, 0], outline: true, showContours,
  });

  // Glowing team capacitor cells on back
  for (const [cx, cz] of [[-0.14, 0.10], [0.14, 0.10], [0, -0.12]]) {
    addPart(pivots.bodyPivot, new THREE.CylinderGeometry(0.075, 0.085, 0.18, 8), mats.coreMat, root, {
      pos: [cx, 0.24, cz], contour: false,
    });
  }

  // Front pincers / mandibles (steel/dark frame) + narrow team flank stripes
  for (const side of [-1, 1]) {
    addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.08, 0.08, 0.34, 0.015), mats.frameMat, root, {
      pos: [side * 0.20, 0.02, -0.58], rot: [0, side * -0.35, 0], outline: true, showContours,
    });
    addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.035, 0.04, 0.42), mats.accentMat, root, {
      pos: [side * 0.38, 0.12, 0.02], contour: false,
    });
  }
  addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.20, 0.06, 0.05), mats.visorMat, root, {
    pos: [0, 0.10, -0.50], contour: false,
  });

  // 6 articulated spider legs with hip & knee joint balls
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i += 1) {
      const zOff = -0.32 + i * 0.32;
      const legPivot = createPivotGroup(`leechLeg_${side}_${i}`, side * 0.34, 0.32, zOff);
      root.add(legPivot);
      addJointBall(legPivot, 0.052, [0, 0, 0], root);
      addPart(legPivot, createChamferedBoxGeometry(0.32, 0.07, 0.08, 0.01), mats.frameMat, root, {
        pos: [side * 0.16, 0.05, 0], rot: [0, 0, side * 0.35], showContours,
      });
      addJointBall(legPivot, 0.045, [side * 0.30, 0.09, 0], root);
      addPart(legPivot, createChamferedBoxGeometry(0.07, 0.38, 0.07, 0.01), mats.armorMat, root, {
        pos: [side * 0.32, -0.14, 0], rot: [0, 0, side * -0.18], outline: true, showContours,
      });
      pivots.spiderLegPivots.push({ pivot: legPivot, side, phaseOff: i * 1.1 });
    }
  }

  return root;
}

/**
 * 8. ENGI: Tracked crawler chassis with upright steel technician torso, boxy sensor head,
 * tool backpack, dark joints, wheels with comic outline, and welding-torch arm.
 */
function buildEngiUnit(mats, showContours) {
  const root = createBaseUnitGroup('engi', mats);
  const { pivots, meta } = root.userData;
  meta.veteranMountPos = [0, 1.50, 0];

  // Tracked base treads + 6 outlined wheels
  const wheelGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.24, 8);
  wheelGeo.rotateZ(Math.PI / 2);
  root.userData.ownedGeometries.push(wheelGeo);
  for (const side of [-1, 1]) {
    addPart(root, createChamferedBoxGeometry(0.22, 0.28, 0.86, 0.03), mats.frameMat, root, {
      pos: [side * 0.30, 0.16, 0], outline: true, showContours,
    });
    for (const zOff of [-0.26, 0, 0.26]) {
      const wPivot = createPivotGroup(`engiWheel_${side}_${zOff}`, side * 0.30, 0.14, zOff);
      root.add(wPivot);
      const wm = new THREE.Mesh(wheelGeo, mats.weaponMat);
      wPivot.add(wm);
      addTacticalContour(wm, root, showContours);
      addInvertedHullOutline(wm, root, showContours);
      pivots.wheelPivots.push(wPivot);
    }
  }

  // Upright technician torso
  pivots.bodyPivot.position.set(0, 0.34, 0);
  root.add(pivots.bodyPivot);
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.50, 0.56, 0.38, 0.03), mats.armorMat, root, {
    pos: [0, 0.32, 0], outline: true, showContours,
  });
  // Emissive chest core
  addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.14, 0.10, 0.05), mats.coreMat, root, {
    pos: [0, 0.38, -0.19], contour: false,
  });
  // Tool backpack
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.42, 0.44, 0.22, 0.025), mats.frameMat, root, {
    pos: [0, 0.36, 0.28], outline: true, showContours,
  });

  // Boxy sensor head
  pivots.headPivot.position.set(0, 0.66, 0);
  pivots.bodyPivot.add(pivots.headPivot);
  addPart(pivots.headPivot, createChamferedBoxGeometry(0.32, 0.26, 0.28, 0.03), mats.armorHighlightMat, root, {
    pos: [0, 0.14, 0], outline: true, showContours,
  });
  addPart(pivots.headPivot, new THREE.BoxGeometry(0.24, 0.09, 0.05), mats.visorMat, root, {
    pos: [0, 0.14, -0.15], contour: false,
  });

  // Left arm (standard) + Right arm (welding torch) with shoulder & elbow joints
  pivots.leftArmPivot.position.set(-0.34, 0.50, 0);
  pivots.bodyPivot.add(pivots.leftArmPivot);
  addJointBall(pivots.leftArmPivot, 0.072, [0, 0, 0], root);
  addPart(pivots.leftArmPivot, createChamferedBoxGeometry(0.16, 0.14, 0.20, 0.02), mats.armorHighlightMat, root, {
    pos: [-0.02, 0.04, 0], outline: true, showContours,
  });
  addPart(pivots.leftArmPivot, new THREE.BoxGeometry(0.04, 0.045, 0.16), mats.accentMat, root, {
    pos: [-0.095, 0.05, 0], contour: false,
  });
  addPart(pivots.leftArmPivot, createChamferedBoxGeometry(0.13, 0.19, 0.13, 0.02), mats.armorMat, root, {
    pos: [0, -0.10, -0.02], rot: [0.22, 0, 0], showContours,
  });
  addJointBall(pivots.leftArmPivot, 0.058, [0, -0.20, -0.05], root);
  addPart(pivots.leftArmPivot, createChamferedBoxGeometry(0.12, 0.20, 0.13, 0.02), mats.armorMat, root, {
    pos: [0, -0.28, -0.10], rot: [0.48, 0, 0], showContours,
  });

  pivots.rightArmPivot.position.set(0.34, 0.50, 0);
  pivots.bodyPivot.add(pivots.rightArmPivot);
  addJointBall(pivots.rightArmPivot, 0.072, [0, 0, 0], root);
  addPart(pivots.rightArmPivot, createChamferedBoxGeometry(0.16, 0.14, 0.20, 0.02), mats.armorHighlightMat, root, {
    pos: [0.02, 0.04, 0], outline: true, showContours,
  });
  addPart(pivots.rightArmPivot, new THREE.BoxGeometry(0.04, 0.045, 0.16), mats.accentMat, root, {
    pos: [0.095, 0.05, 0], contour: false,
  });
  addPart(pivots.rightArmPivot, createChamferedBoxGeometry(0.13, 0.18, 0.14, 0.02), mats.armorMat, root, {
    pos: [0, -0.09, -0.04], rot: [0.55, 0, 0], showContours,
  });
  addJointBall(pivots.rightArmPivot, 0.058, [0, -0.19, -0.12], root);
  addPart(pivots.rightArmPivot, createChamferedBoxGeometry(0.12, 0.18, 0.14, 0.02), mats.armorMat, root, {
    pos: [0, -0.24, -0.22], rot: [0.82, 0, 0], showContours,
  });

  // Welding torch nozzle + spark tip
  const welderTip = createPivotGroup('welderTipPivot', 0, -0.28, -0.44);
  pivots.rightArmPivot.add(welderTip);
  addPart(welderTip, new THREE.CylinderGeometry(0.03, 0.05, 0.24, 6), mats.weaponMat, root, {
    pos: [0, 0, 0.08], rot: [Math.PI / 2, 0, 0], contour: false, outline: true, showContours,
  });
  const torchGlow = addPart(welderTip, new THREE.SphereGeometry(0.045, 6, 6), mats.coreMat, root, {
    pos: [0, 0, -0.05], contour: false,
  });
  torchGlow.visible = false;
  welderTip.userData.glow = torchGlow;
  pivots.welderTipPivot = welderTip;

  return root;
}

/**
 * 9. GHOST: Slender sniper bot with hooded cloak silhouette, narrow monocle visor,
 * long scoped SNIPER_RIFLE/RAILGUN, dark joints, and dynamic cloak transparency (`opacity: 0.25`).
 */
function buildGhostUnit(mats, showContours) {
  const root = createBaseUnitGroup('ghost', mats);
  const { pivots, meta } = root.userData;
  meta.veteranMountPos = [0, 1.56, 0];

  pivots.bodyPivot.position.set(0, 0.72, 0);
  root.add(pivots.bodyPivot);

  // Slender steel torso + cloak mantle + narrow chest core
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.38, 0.50, 0.24, 0.03), mats.armorMat, root, {
    pos: [0, 0.32, 0], outline: true, showContours,
  });
  addPart(pivots.bodyPivot, createWedgeGeometry(0.46, 0.32, 0.34, 0.50, 0.03), mats.frameMat, root, {
    pos: [0, 0.42, 0.08], outline: true, showContours,
  });
  addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.09, 0.06, 0.04), mats.coreMat, root, {
    pos: [0, 0.38, -0.125], contour: false,
  });

  // Hooded head with narrow optical monocle visor
  pivots.headPivot.position.set(0, 0.64, -0.02);
  pivots.bodyPivot.add(pivots.headPivot);
  addPart(pivots.headPivot, createWedgeGeometry(0.26, 0.26, 0.32, 0.58, 0.03), mats.armorHighlightMat, root, {
    pos: [0, 0.12, 0], outline: true, showContours,
  });
  addPart(pivots.headPivot, new THREE.CylinderGeometry(0.045, 0.045, 0.05, 8), mats.visorMat, root, {
    pos: [0.05, 0.13, -0.15], rot: [Math.PI / 2, 0, 0], contour: false,
  });

  // Slender legs with hip & knee joints
  for (const [side, key] of [[-1, 'leftLegPivot'], [1, 'rightLegPivot']]) {
    const legPivot = pivots[key];
    legPivot.position.set(side * 0.13, 0.70, 0);
    root.add(legPivot);
    addJointBall(legPivot, 0.062, [0, 0, 0], root);
    addPart(legPivot, createChamferedBoxGeometry(0.12, 0.32, 0.14, 0.015), mats.armorMat, root, {
      pos: [0, -0.17, 0], outline: true, showContours,
    });
    addJointBall(legPivot, 0.055, [0, -0.34, 0], root);
    addPart(legPivot, createChamferedBoxGeometry(0.11, 0.32, 0.13, 0.015), mats.frameMat, root, {
      pos: [0, -0.51, 0], outline: true, showContours,
    });
  }

  // Arms with shoulder/elbow joints + narrow team shoulder strips + long scoped Sniper/Railgun
  for (const [side, key] of [[-1, 'leftArmPivot'], [1, 'rightArmPivot']]) {
    const armPivot = pivots[key];
    armPivot.position.set(side * 0.26, 0.52, 0);
    pivots.bodyPivot.add(armPivot);
    addJointBall(armPivot, 0.06, [0, 0, 0], root);
    addPart(armPivot, new THREE.BoxGeometry(0.035, 0.04, 0.14), mats.accentMat, root, {
      pos: [side * 0.05, 0.02, 0], contour: false,
    });
    addPart(armPivot, createChamferedBoxGeometry(0.10, 0.19, 0.12, 0.015), mats.armorMat, root, {
      pos: [0, -0.10, -0.02], rot: [0.35, 0, 0], showContours,
    });
    addJointBall(armPivot, 0.05, [0, -0.19, -0.06], root);
    addPart(armPivot, createChamferedBoxGeometry(0.095, 0.19, 0.11, 0.015), mats.armorMat, root, {
      pos: [0, -0.26, -0.11], rot: [0.68, 0, 0], showContours,
    });
  }

  pivots.barrelPivot.position.set(-0.04, -0.24, -0.22);
  pivots.rightArmPivot.add(pivots.barrelPivot);
  addPart(pivots.barrelPivot, createChamferedBoxGeometry(0.09, 0.13, 0.72, 0.015), mats.weaponMat, root, {
    pos: [0, 0, -0.30], outline: true, showContours,
  });
  addPart(pivots.barrelPivot, new THREE.CylinderGeometry(0.022, 0.025, 0.78, 6), mats.weaponMat, root, {
    pos: [0, 0.02, -0.96], rot: [Math.PI / 2, 0, 0], contour: false, outline: true, showContours,
  });
  // Optical sniper scope (anthracite)
  addPart(pivots.barrelPivot, new THREE.CylinderGeometry(0.032, 0.032, 0.34, 8), mats.weaponMat, root, {
    pos: [0, 0.12, -0.34], rot: [Math.PI / 2, 0, 0], contour: false, outline: true, showContours,
  });

  return root;
}

/**
 * 10. JUGGERNAUT: Gigantic siege mech (noticeably larger than Aegis), wide angled steel armor,
 * dark joints, rotating multi-barrel MINIGUN (`minigunBarrelPivot`), heavy launcher pod on left.
 */
function buildJuggernautUnit(mats, showContours) {
  const root = createBaseUnitGroup('juggernaut', mats);
  const { pivots, meta } = root.userData;
  meta.veteranMountPos = [0, 2.38, 0];

  pivots.bodyPivot.position.set(0, 0.96, 0);
  root.add(pivots.bodyPivot);

  // Massive armored hull + angled glacis chest + reactor core
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(1.12, 0.96, 0.76, 0.03), mats.armorMat, root, {
    pos: [0, 0.56, 0], outline: true, showContours,
  });
  addPart(pivots.bodyPivot, createWedgeGeometry(0.92, 0.52, 0.28, 0.58, 0.03), mats.armorHighlightMat, root, {
    pos: [0, 0.58, -0.44], outline: true, showContours,
  });
  addPart(pivots.bodyPivot, new THREE.CylinderGeometry(0.14, 0.14, 0.06, 8), mats.coreMat, root, {
    pos: [0, 0.58, -0.57], rot: [Math.PI / 2, 0, 0], contour: false,
  });

  // Armored recessed siege head
  pivots.headPivot.position.set(0, 1.08, -0.06);
  pivots.bodyPivot.add(pivots.headPivot);
  addPart(pivots.headPivot, createChamferedBoxGeometry(0.42, 0.28, 0.42, 0.03), mats.armorHighlightMat, root, {
    pos: [0, 0.14, 0], outline: true, showContours,
  });
  addPart(pivots.headPivot, new THREE.BoxGeometry(0.34, 0.08, 0.06), mats.visorMat, root, {
    pos: [0, 0.14, -0.22], contour: false,
  });

  // Colossal legs with heavy hip & knee joints
  for (const [side, key] of [[-1, 'leftLegPivot'], [1, 'rightLegPivot']]) {
    const legPivot = pivots[key];
    legPivot.position.set(side * 0.36, 0.96, 0);
    root.add(legPivot);
    addJointBall(legPivot, 0.14, [0, 0, 0], root);
    addPart(legPivot, createChamferedBoxGeometry(0.34, 0.44, 0.38, 0.03), mats.armorMat, root, {
      pos: [0, -0.23, 0], outline: true, showContours,
    });
    addJointCylinder(legPivot, 0.115, 0.36, [0, -0.46, 0], root);
    addPart(legPivot, createChamferedBoxGeometry(0.32, 0.42, 0.34, 0.03), mats.frameMat, root, {
      pos: [0, -0.68, 0], outline: true, showContours,
    });
    addPart(legPivot, createChamferedBoxGeometry(0.40, 0.16, 0.48, 0.03), mats.armorMat, root, {
      pos: [0, -0.88, -0.04], outline: true, showContours,
    });
  }

  // Left arm: heavy rocket launcher / flamer pod + shoulder/elbow joints + narrow team stripe
  pivots.leftArmPivot.position.set(-0.72, 0.84, 0);
  pivots.bodyPivot.add(pivots.leftArmPivot);
  addJointBall(pivots.leftArmPivot, 0.145, [0, 0, 0], root);
  addPart(pivots.leftArmPivot, createWedgeGeometry(0.42, 0.38, 0.62, 0.65, 0.03), mats.armorHighlightMat, root, {
    pos: [-0.06, 0.10, 0], outline: true, showContours,
  });
  addPart(pivots.leftArmPivot, new THREE.BoxGeometry(0.055, 0.07, 0.50), mats.accentMat, root, {
    pos: [-0.275, 0.14, 0], contour: false,
  });
  addJointBall(pivots.leftArmPivot, 0.11, [-0.08, -0.18, -0.08], root);
  addPart(pivots.leftArmPivot, createChamferedBoxGeometry(0.28, 0.28, 0.82, 0.025), mats.weaponMat, root, {
    pos: [-0.08, -0.34, -0.34], outline: true, showContours,
  });

  // Right arm: rotating 6-barrel MINIGUN + shoulder/elbow joints + narrow team stripe
  pivots.rightArmPivot.position.set(0.72, 0.84, 0);
  pivots.bodyPivot.add(pivots.rightArmPivot);
  addJointBall(pivots.rightArmPivot, 0.145, [0, 0, 0], root);
  addPart(pivots.rightArmPivot, createWedgeGeometry(0.42, 0.38, 0.62, 0.65, 0.03), mats.armorHighlightMat, root, {
    pos: [0.06, 0.10, 0], outline: true, showContours,
  });
  addPart(pivots.rightArmPivot, new THREE.BoxGeometry(0.055, 0.07, 0.50), mats.accentMat, root, {
    pos: [0.275, 0.14, 0], contour: false,
  });
  addJointBall(pivots.rightArmPivot, 0.11, [0.08, -0.18, -0.08], root);
  pivots.barrelPivot.position.set(0.08, -0.34, -0.32);
  pivots.rightArmPivot.add(pivots.barrelPivot);
  addPart(pivots.barrelPivot, createChamferedBoxGeometry(0.28, 0.28, 0.40, 0.025), mats.weaponMat, root, {
    pos: [0, 0, 0], outline: true, showContours,
  });

  const minigunSpin = createPivotGroup('minigunBarrelPivot', 0, 0, -0.48);
  pivots.barrelPivot.add(minigunSpin);
  pivots.minigunBarrelPivot = minigunSpin;
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    addPart(minigunSpin, new THREE.CylinderGeometry(0.025, 0.025, 0.72, 6), mats.weaponMat, root, {
      pos: [Math.cos(a) * 0.08, Math.sin(a) * 0.08, 0], rot: [Math.PI / 2, 0, 0], contour: false,
    });
  }
  addPart(minigunSpin, new THREE.CylinderGeometry(0.11, 0.11, 0.06, 8), mats.frameMat, root, {
    pos: [0, 0, -0.24], rot: [Math.PI / 2, 0, 0], contour: false, outline: true, showContours,
  });

  return root;
}

/**
 * 11. MOLE_SAPPER: Wedge-shaped flat armored steel chassis with large rotating conical front drill
 * (`drillPivot`), 3 yellow C4 charges on back, and `A_BURROW` y = -1.2m dive animation.
 */
function buildMoleSapperUnit(mats, showContours) {
  const root = createBaseUnitGroup('mole_sapper', mats);
  const { pivots, meta } = root.userData;
  meta.veteranMountPos = [0, 0.78, 0];

  pivots.bodyPivot.position.set(0, 0.22, 0);
  root.add(pivots.bodyPivot);

  // Flat wedge hull + side tracks + narrow team flank stripes + core eye
  addPart(pivots.bodyPivot, createWedgeGeometry(0.76, 0.34, 1.06, 0.56, 0.03), mats.armorMat, root, {
    pos: [0, 0.18, 0.05], outline: true, showContours,
  });
  for (const side of [-1, 1]) {
    addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.18, 0.24, 0.96, 0.02), mats.frameMat, root, {
      pos: [side * 0.44, 0.12, 0.05], outline: true, showContours,
    });
    addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.035, 0.045, 0.68), mats.accentMat, root, {
      pos: [side * 0.535, 0.16, 0.05], contour: false,
    });
  }
  addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.28, 0.06, 0.05), mats.visorMat, root, {
    pos: [0, 0.34, -0.32], contour: false,
  });

  // Large conical rotating front drill head (anthracite)
  const drillPivot = createPivotGroup('drillPivot', 0, 0.18, -0.58);
  pivots.bodyPivot.add(drillPivot);
  pivots.drillPivot = drillPivot;
  addPart(drillPivot, new THREE.ConeGeometry(0.24, 0.58, 8), mats.weaponMat, root, {
    pos: [0, 0, -0.24], rot: [-Math.PI / 2, 0, 0], outline: true, showContours,
  });
  addPart(drillPivot, new THREE.TorusGeometry(0.17, 0.03, 6, 8), mats.frameMat, root, {
    pos: [0, 0, -0.06], contour: false,
  });

  // 3 yellow C4 charges strapped to back
  for (let i = 0; i < 3; i += 1) {
    addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.16, 0.12, 0.22, 0.015), _sharedC4YellowMat, root, {
      pos: [-0.22 + i * 0.22, 0.38, 0.28], outline: true, showContours,
    });
  }

  return root;
}

/**
 * 12. SPOTTER_DRONE: Compact quadcopter (hover y = 4.0m) with 4 shrouded rotors,
 * steel sensor dome, emissive thrusters, and underslung camera/laser pod with faint searchlight cone.
 */
function buildSpotterDroneUnit(mats, showContours) {
  const root = createBaseUnitGroup('spotter_drone', mats);
  const { pivots, meta } = root.userData;
  meta.isDrone = true;
  meta.hoverHeight = ELEVATION_EXCEPTIONS.spotter_drone;
  meta.veteranMountPos = [0, 0.42, 0];

  pivots.bodyPivot.position.set(0, 0, 0);
  root.add(pivots.bodyPivot);

  // Central sensor dome & steel hull + narrow team trim ring
  addPart(pivots.bodyPivot, new THREE.CylinderGeometry(0.28, 0.34, 0.18, 8), mats.armorMat, root, {
    pos: [0, 0, 0], outline: true, showContours,
  });
  addPart(pivots.bodyPivot, new THREE.SphereGeometry(0.18, 8, 6), mats.armorHighlightMat, root, {
    pos: [0, 0.10, 0], contour: false, outline: true, showContours,
  });
  addPart(pivots.bodyPivot, new THREE.CylinderGeometry(0.31, 0.31, 0.04, 8), mats.accentMat, root, {
    pos: [0, 0.04, 0], contour: false,
  });

  // 4 arms + shrouded rotors + emissive thruster hubs
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const px = sx * 0.44;
    const pz = sz * 0.44;
    addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.07, 0.06, 0.56, 0.01), mats.frameMat, root, {
      pos: [px * 0.5, 0, pz * 0.5], rot: [0, Math.atan2(px, pz), 0], contour: false,
    });
    // Shroud ring
    addPart(pivots.bodyPivot, new THREE.TorusGeometry(0.20, 0.03, 6, 12), mats.armorMat, root, {
      pos: [px, 0.02, pz], rot: [Math.PI / 2, 0, 0], contour: false, outline: true, showContours,
    });
    // Downward emissive drone thruster glow
    addPart(pivots.bodyPivot, new THREE.CylinderGeometry(0.055, 0.04, 0.04, 6), mats.coreMat, root, {
      pos: [px, -0.02, pz], contour: false,
    });
    const rotorPivot = createPivotGroup(`rotor_${sx}_${sz}`, px, 0.04, pz);
    pivots.bodyPivot.add(rotorPivot);
    addPart(rotorPivot, new THREE.BoxGeometry(0.34, 0.02, 0.05), mats.visorMat, root, { contour: false });
    addPart(rotorPivot, new THREE.BoxGeometry(0.05, 0.02, 0.34), mats.visorMat, root, { contour: false });
    pivots.rotorPivots.push(rotorPivot);
  }

  // Underslung camera/laser pod + faint searchlight cone
  pivots.headPivot.position.set(0, -0.18, -0.06);
  pivots.bodyPivot.add(pivots.headPivot);
  addPart(pivots.headPivot, createChamferedBoxGeometry(0.16, 0.14, 0.20, 0.015), mats.weaponMat, root, {
    outline: true, showContours,
  });
  addPart(pivots.headPivot, new THREE.SphereGeometry(0.05, 6, 6), mats.visorMat, root, {
    pos: [0, -0.02, -0.10], contour: false,
  });
  const coneMat = new THREE.MeshBasicMaterial({
    color: mats.coreMat.color,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  root.userData.ownedMaterials.push(coneMat);
  addPart(pivots.headPivot, new THREE.ConeGeometry(0.95, 3.6, 10, 1, true), coneMat, root, {
    pos: [0, -1.85, -0.28], rot: [0.16, 0, 0], contour: false,
  });

  return root;
}

/**
 * 13. INTERCEPTOR_DRONE: Sleek arrow-shaped interceptor jet/quad (hover y = 4.0m) with
 * 2 side thruster pods (emissive exhausts), V-tail, narrow wing stripes, and twin lasers.
 */
function buildInterceptorDroneUnit(mats, showContours) {
  const root = createBaseUnitGroup('interceptor_drone', mats);
  const { pivots, meta } = root.userData;
  meta.isDrone = true;
  meta.hoverHeight = ELEVATION_EXCEPTIONS.interceptor_drone;
  meta.veteranMountPos = [0, 0.36, 0];

  pivots.bodyPivot.position.set(0, 0, 0);
  root.add(pivots.bodyPivot);

  // Sleek arrow steel fuselage + canopy visor
  addPart(pivots.bodyPivot, createWedgeGeometry(0.36, 0.18, 1.12, 0.32, 0.03), mats.armorMat, root, {
    pos: [0, 0, 0], outline: true, showContours,
  });
  addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.20, 0.05, 0.18), mats.visorMat, root, {
    pos: [0, 0.09, -0.24], contour: false,
  });

  // Swept delta steel wings + narrow team wing-tip stripes + 2 side thruster pods
  for (const side of [-1, 1]) {
    addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.56, 0.05, 0.44, 0.01), mats.armorHighlightMat, root, {
      pos: [side * 0.40, -0.02, 0.12], rot: [0, side * -0.35, 0], outline: true, showContours,
    });
    addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.46, 0.03, 0.045), mats.accentMat, root, {
      pos: [side * 0.38, 0.01, -0.04], rot: [0, side * -0.35, 0], contour: false,
    });
    // Side thruster pod + emissive exhaust core + spinning turbine
    addPart(pivots.bodyPivot, new THREE.CylinderGeometry(0.11, 0.13, 0.46, 8), mats.frameMat, root, {
      pos: [side * 0.46, -0.02, 0.18], rot: [Math.PI / 2, 0, 0], outline: true, showContours,
    });
    addPart(pivots.bodyPivot, new THREE.CylinderGeometry(0.08, 0.08, 0.04, 8), mats.coreMat, root, {
      pos: [side * 0.46, -0.02, 0.42], rot: [Math.PI / 2, 0, 0], contour: false,
    });
    const rotorPivot = createPivotGroup(`jetFan_${side}`, side * 0.46, 0.06, 0.14);
    pivots.bodyPivot.add(rotorPivot);
    addPart(rotorPivot, new THREE.BoxGeometry(0.24, 0.02, 0.04), mats.visorMat, root, { contour: false });
    pivots.rotorPivots.push(rotorPivot);

    // V-tail stabilizer
    addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.05, 0.28, 0.26, 0.01), mats.armorMat, root, {
      pos: [side * 0.20, 0.14, 0.44], rot: [0, 0, side * -0.45], outline: true, showContours,
    });
    // Twin forward point-defense lasers
    addPart(pivots.bodyPivot, new THREE.CylinderGeometry(0.02, 0.02, 0.34, 6), mats.weaponMat, root, {
      pos: [side * 0.14, -0.06, -0.56], rot: [Math.PI / 2, 0, 0], contour: false, outline: true, showContours,
    });
  }

  return root;
}

/**
 * 14. CARGO_DRONE: Heavy transport quadcopter (y = 6.0m / low flight 2.5m) with underslung
 * grapple claws, emissive thrusters, and parachute supply crate (`3.0s` descent + `windVec` tilt).
 */
function buildCargoDroneUnit(mats, showContours) {
  const root = createBaseUnitGroup('CARGO_DRONE', mats);
  const { pivots, meta } = root.userData;
  meta.isDrone = true;
  meta.hoverHeight = ELEVATION_EXCEPTIONS.cargo_drone;
  meta.veteranMountPos = [0, 0.56, 0];

  pivots.bodyPivot.position.set(0, 0, 0);
  root.add(pivots.bodyPivot);

  // Heavy twin-boom steel cargo frame + narrow team front stripe
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.92, 0.28, 1.18, 0.03), mats.armorMat, root, {
    pos: [0, 0.10, 0], outline: true, showContours,
  });
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.76, 0.12, 0.42, 0.02), mats.armorHighlightMat, root, {
    pos: [0, 0.26, -0.22], outline: true, showContours,
  });
  addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.68, 0.04, 0.05), mats.accentMat, root, {
    pos: [0, 0.28, -0.435], contour: false,
  });
  addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.28, 0.06, 0.05), mats.visorMat, root, {
    pos: [0, 0.12, -0.60], contour: false,
  });

  // 4 heavy rotors with emissive thruster cores
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const px = sx * 0.72;
    const pz = sz * 0.68;
    addPart(pivots.bodyPivot, new THREE.TorusGeometry(0.30, 0.04, 6, 12), mats.frameMat, root, {
      pos: [px, 0.12, pz], rot: [Math.PI / 2, 0, 0], contour: false, outline: true, showContours,
    });
    addPart(pivots.bodyPivot, new THREE.CylinderGeometry(0.08, 0.06, 0.05, 6), mats.coreMat, root, {
      pos: [px, 0.06, pz], contour: false,
    });
    const rotorPivot = createPivotGroup(`cargoRotor_${sx}_${sz}`, px, 0.16, pz);
    pivots.bodyPivot.add(rotorPivot);
    addPart(rotorPivot, new THREE.BoxGeometry(0.54, 0.025, 0.07), mats.visorMat, root, { contour: false });
    addPart(rotorPivot, new THREE.BoxGeometry(0.07, 0.025, 0.54), mats.visorMat, root, { contour: false });
    pivots.rotorPivots.push(rotorPivot);
  }

  // Underslung grapple claws
  for (const side of [-1, 1]) {
    addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.08, 0.34, 0.12, 0.015), mats.frameMat, root, {
      pos: [side * 0.32, -0.18, 0], rot: [0, 0, side * 0.24], outline: true, showContours,
    });
  }

  // Suspended supply crate + collapsible parachute canopy
  const cratePivot = createPivotGroup('cargoCratePivot', 0, -0.44, 0);
  pivots.bodyPivot.add(cratePivot);
  pivots.cargoCratePivot = cratePivot;
  addPart(cratePivot, createChamferedBoxGeometry(0.54, 0.40, 0.54, 0.025), _sharedCrateAmmoMat, root, {
    outline: true, showContours,
  });
  const chuteMat = new THREE.MeshBasicMaterial({
    color: '#e6eef8',
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });
  root.userData.ownedMaterials.push(chuteMat);
  const chuteMesh = addPart(cratePivot, new THREE.SphereGeometry(0.68, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), chuteMat, root, {
    pos: [0, 0.72, 0], contour: false,
  });
  chuteMesh.visible = false;
  pivots.parachuteMesh = chuteMesh;

  return root;
}

/**
 * 15. AWACS_ROVER: Armored 6x6 recon wheeled vehicle (`wheelPivots` spin), sloped windshield,
 * large continuously rotating 360° rooftop radar dish (`radarDishPivot`), plus animated ground radar sweep ring.
 */
function buildAwacsRoverUnit(mats, showContours) {
  const root = createBaseUnitGroup('awacs_rover', mats);
  const { pivots, meta } = root.userData;
  meta.hasIndependentTurret = true;
  meta.veteranMountPos = [0, 1.48, 0];

  pivots.bodyPivot.position.set(0, 0.36, 0);
  root.add(pivots.bodyPivot);

  // Armored steel hull & sloped front windshield + narrow flank team stripes
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(1.16, 0.56, 1.92, 0.03), mats.armorMat, root, {
    pos: [0, 0.30, 0], outline: true, showContours,
  });
  addPart(pivots.bodyPivot, createWedgeGeometry(1.06, 0.38, 0.64, 0.42, 0.03), mats.armorHighlightMat, root, {
    pos: [0, 0.58, -0.64], outline: true, showContours,
  });
  for (const side of [-1, 1]) {
    addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.04, 0.06, 1.48), mats.accentMat, root, {
      pos: [side * 0.585, 0.40, 0.08], contour: false,
    });
  }
  addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.84, 0.16, 0.06), mats.visorMat, root, {
    pos: [0, 0.62, -0.92], rot: [-0.36, 0, 0], contour: false,
  });

  // Rooftop 360° rotating radar dish
  pivots.turretPivot.position.set(0, 0.72, 0.12);
  pivots.bodyPivot.add(pivots.turretPivot);
  addPart(pivots.turretPivot, new THREE.CylinderGeometry(0.16, 0.22, 0.30, 8), mats.frameMat, root, {
    pos: [0, 0.15, 0], outline: true, showContours,
  });
  const radarDish = createPivotGroup('radarDishPivot', 0, 0.40, 0);
  pivots.turretPivot.add(radarDish);
  pivots.radarDishPivot = radarDish;
  addPart(radarDish, createChamferedBoxGeometry(1.26, 0.32, 0.12, 0.02), mats.armorHighlightMat, root, {
    pos: [0, 0, 0], rot: [-0.22, 0, 0], outline: true, showContours,
  });
  addPart(radarDish, new THREE.BoxGeometry(1.18, 0.045, 0.04), mats.accentMat, root, {
    pos: [0, 0.12, -0.06], rot: [-0.22, 0, 0], contour: false,
  });
  addPart(radarDish, new THREE.BoxGeometry(0.10, 0.12, 0.34), mats.visorMat, root, {
    pos: [0, 0.04, -0.18], contour: false,
  });

  // Animated ground radar sweep ring
  const ringMat = new THREE.MeshBasicMaterial({
    color: mats.coreMat.color,
    transparent: true,
    opacity: 0.26,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  root.userData.ownedMaterials.push(ringMat);
  const sweepRing = addPart(root, new THREE.RingGeometry(1.6, 1.82, 24), ringMat, root, {
    pos: [0, 0.04, 0], rot: [-Math.PI / 2, 0, 0], contour: false,
  });
  pivots.radarSweepRing = sweepRing;

  // 6x6 wheels with double comic outline
  const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.22, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  root.userData.ownedGeometries.push(wheelGeo);
  for (const side of [-1, 1]) {
    for (const zOff of [-0.66, 0, 0.66]) {
      const wPivot = createPivotGroup(`awacsWheel_${side}_${zOff}`, side * 0.64, 0.28, zOff);
      root.add(wPivot);
      const wm = new THREE.Mesh(wheelGeo, mats.frameMat);
      wPivot.add(wm);
      addTacticalContour(wm, root, showContours);
      addInvertedHullOutline(wm, root, showContours);
      pivots.wheelPivots.push(wPivot);
    }
  }

  return root;
}

/**
 * 16. HEAVY_MORTAR_WALKER: 4-legged spider artillery walker with long heavy mortar on rotatable turret,
 * dark joints, narrow turret stripes, and deploy stance lowering hull + anchoring legs.
 */
function buildHeavyMortarWalkerUnit(mats, showContours) {
  const root = createBaseUnitGroup('heavy_mortar_walker', mats);
  const { pivots, meta } = root.userData;
  meta.hasIndependentTurret = true;
  meta.veteranMountPos = [0, 1.85, 0];

  pivots.bodyPivot.position.set(0, 0.86, 0);
  root.add(pivots.bodyPivot);

  // Octagonal spider chassis hub
  addPart(pivots.bodyPivot, new THREE.CylinderGeometry(0.76, 0.84, 0.38, 8), mats.armorMat, root, {
    pos: [0, 0.16, 0], outline: true, showContours,
  });

  // Independent rotatable artillery turret + narrow team flank stripes
  pivots.turretPivot.position.set(0, 0.44, 0);
  pivots.bodyPivot.add(pivots.turretPivot);
  addPart(pivots.turretPivot, createChamferedBoxGeometry(0.96, 0.48, 1.12, 0.03), mats.armorHighlightMat, root, {
    pos: [0, 0.22, 0.06], outline: true, showContours,
  });
  addPart(pivots.turretPivot, createChamferedBoxGeometry(0.84, 0.16, 0.24, 0.02), mats.frameMat, root, {
    pos: [0, 0.48, 0.18], showContours,
  });
  for (const side of [-1, 1]) {
    addPart(pivots.turretPivot, new THREE.BoxGeometry(0.04, 0.065, 0.82), mats.accentMat, root, {
      pos: [side * 0.485, 0.30, 0.06], contour: false,
    });
  }
  addPart(pivots.turretPivot, new THREE.BoxGeometry(0.46, 0.09, 0.06), mats.visorMat, root, {
    pos: [0, 0.30, -0.52], contour: false,
  });

  // Heavy long mortar cannon (anthracite)
  pivots.barrelPivot.position.set(0, 0.36, -0.32);
  pivots.barrelPivot.rotation.x = 0.48;
  pivots.turretPivot.add(pivots.barrelPivot);
  addPart(pivots.barrelPivot, new THREE.CylinderGeometry(0.14, 0.18, 1.65, 10), mats.weaponMat, root, {
    pos: [0, 0, -0.74], rot: [Math.PI / 2, 0, 0], outline: true, showContours,
  });
  addPart(pivots.barrelPivot, new THREE.CylinderGeometry(0.20, 0.20, 0.14, 10), mats.frameMat, root, {
    pos: [0, 0, -1.52], rot: [Math.PI / 2, 0, 0], outline: true, showContours,
  });

  // 4 heavy spider anchor legs (mounted at 45° corners) with hip & knee joints
  const corners = [
    [-1, -1, Math.PI * 0.25],
    [1, -1, -Math.PI * 0.25],
    [-1, 1, Math.PI * 0.75],
    [1, 1, -Math.PI * 0.75],
  ];
  for (let i = 0; i < corners.length; i += 1) {
    const [sx, sz, angleY] = corners[i];
    const legPivot = createPivotGroup(`walkerLeg_${i}`, sx * 0.62, 0.82, sz * 0.62);
    legPivot.rotation.y = angleY;
    root.add(legPivot);
    addJointCylinder(legPivot, 0.11, 0.26, [0, 0, 0], root);
    addPart(legPivot, createChamferedBoxGeometry(0.22, 0.22, 0.68, 0.02), mats.frameMat, root, {
      pos: [0, 0.08, -0.30], rot: [0.32, 0, 0], outline: true, showContours,
    });
    addJointCylinder(legPivot, 0.095, 0.24, [0, 0.04, -0.58], root);
    addPart(legPivot, createChamferedBoxGeometry(0.20, 0.92, 0.22, 0.02), mats.armorMat, root, {
      pos: [0, -0.36, -0.62], rot: [-0.20, 0, 0], outline: true, showContours,
    });
    // Heavy anchor spade foot
    addPart(legPivot, createChamferedBoxGeometry(0.32, 0.14, 0.36, 0.02), mats.frameMat, root, {
      pos: [0, -0.80, -0.72], outline: true, showContours,
    });
    pivots.spiderLegPivots.push({ pivot: legPivot, side: sx, phaseOff: i * 1.5, isWalkerAnchor: true });
  }

  return root;
}

/**
 * 17. LIGHT_APC: Fast 8x8 armored personnel carrier with sloped glacis bow,
 * compact steel turret with narrow flank stripes, AUTO_CANNON, smoke launchers, outlined wheels.
 */
function buildLightApcUnit(mats, showContours) {
  const root = createBaseUnitGroup('light_apc', mats);
  const { pivots, meta } = root.userData;
  meta.hasIndependentTurret = true;
  meta.veteranMountPos = [0, 1.52, 0];

  pivots.bodyPivot.position.set(0, 0.36, 0);
  root.add(pivots.bodyPivot);

  // Steel hull + sloped bow armor + narrow flank accent stripes
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(1.24, 0.54, 2.24, 0.03), mats.armorMat, root, {
    pos: [0, 0.28, 0.06], outline: true, showContours,
  });
  addPart(pivots.bodyPivot, createWedgeGeometry(1.20, 0.44, 0.64, 0.35, 0.03), mats.armorHighlightMat, root, {
    pos: [0, 0.28, -1.16], outline: true, showContours,
  });
  for (const side of [-1, 1]) {
    addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.04, 0.055, 1.68), mats.accentMat, root, {
      pos: [side * 0.625, 0.42, 0.08], contour: false,
    });
  }
  addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.76, 0.12, 0.06), mats.visorMat, root, {
    pos: [0, 0.46, -1.10], contour: false,
  });

  // Compact independent steel turret with narrow team accent stripes + AUTO_CANNON
  pivots.turretPivot.position.set(0, 0.62, -0.10);
  pivots.bodyPivot.add(pivots.turretPivot);
  addPart(pivots.turretPivot, createChamferedBoxGeometry(0.78, 0.36, 0.88, 0.03), mats.armorHighlightMat, root, {
    pos: [0, 0.18, 0], outline: true, showContours,
  });
  for (const side of [-1, 1]) {
    addPart(pivots.turretPivot, new THREE.BoxGeometry(0.04, 0.055, 0.62), mats.accentMat, root, {
      pos: [side * 0.395, 0.24, 0], contour: false,
    });
  }
  // Side smoke-launcher batteries (3 tubes per side)
  for (const side of [-1, 1]) {
    for (let s = 0; s < 3; s += 1) {
      addPart(pivots.turretPivot, new THREE.CylinderGeometry(0.035, 0.035, 0.18, 6), mats.frameMat, root, {
        pos: [side * 0.44, 0.22, -0.14 + s * 0.12], rot: [0.45, 0, side * -0.4], contour: false,
      });
    }
  }

  pivots.barrelPivot.position.set(0, 0.22, -0.44);
  pivots.turretPivot.add(pivots.barrelPivot);
  addPart(pivots.barrelPivot, new THREE.CylinderGeometry(0.05, 0.065, 1.32, 8), mats.weaponMat, root, {
    pos: [0, 0, -0.62], rot: [Math.PI / 2, 0, 0], outline: true, showContours,
  });

  // 8x8 wheels (4 per side) with double comic outline
  const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.22, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  root.userData.ownedGeometries.push(wheelGeo);
  for (const side of [-1, 1]) {
    for (const zOff of [-0.88, -0.28, 0.32, 0.90]) {
      const wPivot = createPivotGroup(`apcWheel_${side}_${zOff}`, side * 0.68, 0.28, zOff);
      root.add(wPivot);
      const wm = new THREE.Mesh(wheelGeo, mats.frameMat);
      wPivot.add(wm);
      addTacticalContour(wm, root, showContours);
      addInvertedHullOutline(wm, root, showContours);
      pivots.wheelPivots.push(wPivot);
    }
  }

  return root;
}

/**
 * 18. SIEGE_TANK: Heavy main battle tank with wide tracked sponsons, massive sloped steel turret,
 * narrow turret team stripes, long TANK_CANNON + coaxial MG + optional glowing MAG_PULSE_SHIELD ring.
 */
function buildSiegeTankUnit(mats, showContours) {
  const root = createBaseUnitGroup('siege_tank', mats);
  const { pivots, meta } = root.userData;
  meta.hasIndependentTurret = true;
  meta.veteranMountPos = [0, 1.72, 0];

  // Wide tracked sponsons + narrow flank team stripes + 8 outlined road wheels
  const wg = new THREE.CylinderGeometry(0.22, 0.22, 0.48, 8);
  wg.rotateZ(Math.PI / 2);
  root.userData.ownedGeometries.push(wg);
  for (const side of [-1, 1]) {
    addPart(root, createChamferedBoxGeometry(0.46, 0.56, 2.52, 0.03), mats.frameMat, root, {
      pos: [side * 0.88, 0.30, 0], outline: true, showContours,
    });
    addPart(root, createChamferedBoxGeometry(0.50, 0.14, 2.40, 0.02), mats.armorMat, root, {
      pos: [side * 0.88, 0.60, 0], showContours,
    });
    addPart(root, new THREE.BoxGeometry(0.04, 0.055, 2.10), mats.accentMat, root, {
      pos: [side * 1.135, 0.60, 0], contour: false,
    });
    for (const zOff of [-0.90, -0.30, 0.30, 0.90]) {
      const wPivot = createPivotGroup(`tankRoadWheel_${side}_${zOff}`, side * 0.88, 0.24, zOff);
      root.add(wPivot);
      const wm = new THREE.Mesh(wg, mats.weaponMat);
      wPivot.add(wm);
      addTacticalContour(wm, root, showContours);
      addInvertedHullOutline(wm, root, showContours);
      pivots.wheelPivots.push(wPivot);
    }
  }

  // Heavy steel tank hull
  pivots.bodyPivot.position.set(0, 0.42, 0);
  root.add(pivots.bodyPivot);
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(1.36, 0.54, 2.38, 0.03), mats.armorMat, root, {
    pos: [0, 0.22, 0], outline: true, showContours,
  });
  addPart(pivots.bodyPivot, createWedgeGeometry(1.32, 0.40, 0.56, 0.38, 0.03), mats.armorHighlightMat, root, {
    pos: [0, 0.22, -1.26], outline: true, showContours,
  });
  // Glowing front core vent / headlamp strip
  addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.32, 0.07, 0.05), mats.coreMat, root, {
    pos: [0, 0.28, -1.53], contour: false,
  });

  // Massive sloped independent steel turret + narrow team flank stripes
  pivots.turretPivot.position.set(0, 0.60, -0.06);
  pivots.bodyPivot.add(pivots.turretPivot);
  addPart(pivots.turretPivot, createWedgeGeometry(1.26, 0.54, 1.46, 0.68, 0.03), mats.armorHighlightMat, root, {
    pos: [0, 0.26, 0.06], outline: true, showContours,
  });
  addPart(pivots.turretPivot, createChamferedBoxGeometry(1.02, 0.12, 0.54, 0.02), mats.frameMat, root, {
    pos: [0, 0.55, 0.24], showContours,
  });
  for (const side of [-1, 1]) {
    addPart(pivots.turretPivot, new THREE.BoxGeometry(0.045, 0.07, 0.96), mats.accentMat, root, {
      pos: [side * 0.635, 0.28, 0.12], contour: false,
    });
  }
  addPart(pivots.turretPivot, new THREE.BoxGeometry(0.42, 0.08, 0.06), mats.visorMat, root, {
    pos: [0.22, 0.56, -0.16], contour: false,
  });

  // Long TANK_CANNON with anthracite muzzle brake + coaxial MG
  pivots.barrelPivot.position.set(0, 0.30, -0.66);
  pivots.turretPivot.add(pivots.barrelPivot);
  addPart(pivots.barrelPivot, new THREE.CylinderGeometry(0.085, 0.11, 2.15, 10), mats.weaponMat, root, {
    pos: [0, 0, -1.04], rot: [Math.PI / 2, 0, 0], outline: true, showContours,
  });
  // Muzzle brake
  addPart(pivots.barrelPivot, createChamferedBoxGeometry(0.24, 0.22, 0.32, 0.02), mats.weaponMat, root, {
    pos: [0, 0, -2.12], outline: true, showContours,
  });
  // Coaxial MG
  addPart(pivots.barrelPivot, new THREE.CylinderGeometry(0.028, 0.028, 0.85, 6), mats.weaponMat, root, {
    pos: [0.24, 0, -0.44], rot: [Math.PI / 2, 0, 0], contour: false, outline: true, showContours,
  });

  // Optional glowing MAG_PULSE_SHIELD ring
  const magMat = new THREE.MeshBasicMaterial({
    color: mats.coreMat.color,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  root.userData.ownedMaterials.push(magMat);
  const magRing = addPart(root, new THREE.TorusGeometry(1.75, 0.06, 8, 24), magMat, root, {
    pos: [0, 0.88, 0], rot: [Math.PI / 2, 0, 0], contour: false,
  });
  magRing.visible = false;
  pivots.magPulseShieldMesh = magRing;

  return root;
}

/**
 * Applies Veteran Stars & Battle-Scars visuals:
 * - Rank 1: 1 glowing star on shoulder/turret + light soot scars
 * - Rank 2: 2 stars + gold glowing visor rim
 * - Rank 3 (Ace): 3 stars + gold veteran stripes on armor/turret
 */
export function applyVeteranVisuals(meshGroup, rank = 0) {
  if (!meshGroup?.userData) return;
  const clamped = Math.max(0, Math.min(3, Math.floor(rank || 0)));
  const { pivots, meta, ownedGeometries } = meshGroup.userData;

  if (pivots.veteranGroup) {
    pivots.veteranGroup.parent?.remove(pivots.veteranGroup);
    pivots.veteranGroup = null;
  }
  meta.veteranRank = clamped;
  if (clamped <= 0) return;

  const vetGroup = createPivotGroup('veteranVisuals');
  const mountParent = meta.hasIndependentTurret ? pivots.turretPivot : pivots.bodyPivot;
  const [mx, my, mz] = meta.veteranMountPos ?? [0, 1.35, 0];
  vetGroup.position.set(mx, meta.hasIndependentTurret ? 0.66 : my * 0.52, mz);
  mountParent.add(vetGroup);
  pivots.veteranGroup = vetGroup;

  // 1..3 glowing gold veteran stars
  const starGeo = new THREE.OctahedronGeometry(0.065, 0);
  ownedGeometries.push(starGeo);
  for (let i = 0; i < clamped; i += 1) {
    const offset = (i - (clamped - 1) * 0.5) * 0.16;
    const star = new THREE.Mesh(starGeo, _sharedGoldMat);
    star.name = `veteran_star_${i + 1}`;
    star.position.set(offset, 0.18, 0);
    vetGroup.add(star);
  }

  // Rank 1+: light soot battle-scars on chassis
  const sootGeo = new THREE.PlaneGeometry(0.28, 0.18);
  ownedGeometries.push(sootGeo);
  const soot = new THREE.Mesh(sootGeo, _sharedSootMat);
  soot.name = 'veteran_soot';
  soot.position.set(0.18, -0.10, -0.26);
  vetGroup.add(soot);

  // Rank 2+: gold glowing visor rim
  if (clamped >= 2) {
    const rimGeo = new THREE.BoxGeometry(0.32, 0.03, 0.06);
    ownedGeometries.push(rimGeo);
    const rim = new THREE.Mesh(rimGeo, _sharedGoldMat);
    rim.name = 'veteran_visor_rim';
    rim.position.set(0, 0.02, -0.18);
    vetGroup.add(rim);
  }

  // Rank 3 (Ace): gold veteran stripes on armor/turret
  if (clamped >= 3) {
    const stripeGeo = new THREE.BoxGeometry(0.08, 0.04, 0.52);
    ownedGeometries.push(stripeGeo);
    for (const sx of [-0.22, 0.22]) {
      const stripe = new THREE.Mesh(stripeGeo, _sharedGoldMat);
      stripe.name = `veteran_ace_stripe_${sx > 0 ? 'r' : 'l'}`;
      stripe.position.set(sx, 0.06, 0);
      vetGroup.add(stripe);
    }
  }
}

/**
 * Builds the 3D unit mesh group for any of the 17 CHASSIS_STATS units + CARGO_DRONE.
 */
export function buildUnitModel(chassisId, opts = {}) {
  const showContours = opts.presetId !== 'performance' && opts.presetId !== 'low';
  const mats = createUnitMaterials(opts);
  const normalized = chassisId === 'cargo_drone' ? 'CARGO_DRONE' : chassisId;

  let group;
  switch (normalized) {
    case 'scout':
      group = buildScoutUnit(mats, showContours);
      break;
    case 'hunter':
      group = buildHunterUnit(mats, showContours);
      break;
    case 'aegis':
      group = buildAegisUnit(mats, showContours);
      break;
    case 'mule':
      group = buildMuleUnit(mats, showContours);
      break;
    case 'mortar':
      group = buildMortarUnit(mats, showContours);
      break;
    case 'mine_dog':
      group = buildMineDogUnit(mats, showContours);
      break;
    case 'leech':
      group = buildLeechUnit(mats, showContours);
      break;
    case 'engi':
      group = buildEngiUnit(mats, showContours);
      break;
    case 'ghost':
      group = buildGhostUnit(mats, showContours);
      break;
    case 'juggernaut':
      group = buildJuggernautUnit(mats, showContours);
      break;
    case 'mole_sapper':
      group = buildMoleSapperUnit(mats, showContours);
      break;
    case 'spotter_drone':
      group = buildSpotterDroneUnit(mats, showContours);
      break;
    case 'interceptor_drone':
      group = buildInterceptorDroneUnit(mats, showContours);
      break;
    case 'CARGO_DRONE':
      group = buildCargoDroneUnit(mats, showContours);
      break;
    case 'awacs_rover':
      group = buildAwacsRoverUnit(mats, showContours);
      break;
    case 'heavy_mortar_walker':
      group = buildHeavyMortarWalkerUnit(mats, showContours);
      break;
    case 'light_apc':
      group = buildLightApcUnit(mats, showContours);
      break;
    case 'siege_tank':
      group = buildSiegeTankUnit(mats, showContours);
      break;
    default:
      group = buildHunterUnit(mats, showContours);
      break;
  }

  if (opts.veteranRank > 0) {
    applyVeteranVisuals(group, opts.veteranRank);
  }
  return group;
}

/**
 * Central joint animation system for all 18 unit types.
 */
export function updateUnitAnimation(meshGroup, unitState, dt = 0.016) {
  if (!meshGroup?.userData?.pivots || !unitState) return;
  const { pivots, anim, mats, meta, chassisId } = meshGroup.userData;
  anim.time += dt;

  // 1. Movement / Gait / Wheel Rotation / Spider Legs
  const speed = typeof unitState.moveSpeed === 'number'
    ? unitState.moveSpeed
    : (unitState.isMoving ? (CHASSIS_STATS[unitState.chassisId]?.speed ?? 1.0) : 0);

  if (typeof unitState.walkPhase === 'number' && unitState.isMoving) {
    anim.walkPhase = unitState.walkPhase;
  } else if (speed > 0.05) {
    anim.walkPhase += dt * (4.5 + speed * 4.2);
  }

  const movingFactor = unitState.isMoving || speed > 0.05 ? Math.min(1.4, Math.max(0.3, speed)) : 0;
  const swing = Math.sin(anim.walkPhase) * 0.42 * movingFactor;
  const bob = Math.abs(Math.cos(anim.walkPhase)) * 0.045 * movingFactor;

  if (pivots.leftLegPivot && pivots.rightLegPivot) {
    pivots.leftLegPivot.rotation.x = swing;
    pivots.rightLegPivot.rotation.x = -swing;
  }
  if (pivots.leftArmPivot && pivots.rightArmPivot) {
    pivots.leftArmPivot.rotation.x = -swing * 0.55;
    pivots.rightArmPivot.rotation.x = swing * 0.4;
  }

  // Quadruped / 6-leg spider / 4-leg mortar walker gait & deploy stance
  const isDeployed = Boolean(unitState.deployed || unitState.stance === 'HALTEN');
  if (pivots.spiderLegPivots.length > 0) {
    for (const leg of pivots.spiderLegPivots) {
      if (leg.isWalkerAnchor) {
        leg.pivot.rotation.x = isDeployed
          ? -0.34
          : Math.sin(anim.walkPhase + leg.phaseOff) * 0.25 * movingFactor;
      } else {
        leg.pivot.rotation.x = Math.sin(anim.walkPhase + leg.phaseOff) * 0.38 * movingFactor;
      }
    }
  }

  // Body elevation: drone hover bobbing, mole_sapper burrow (-1.2m), heavy_mortar_walker deploy
  if (pivots.bodyPivot) {
    const baseY = pivots.bodyPivot.userData.baseY ?? pivots.bodyPivot.position.y;
    pivots.bodyPivot.userData.baseY = baseY;
    if (meta.isDrone) {
      const hoverY = unitState.lowFlight && chassisId === 'CARGO_DRONE'
        ? ELEVATION_EXCEPTIONS.cargo_drone_low
        : (unitState.hoverHeight ?? meta.hoverHeight);
      const yOffset = (unitState.y ?? 0) > 0.5 ? 0 : hoverY;
      pivots.bodyPivot.position.y = yOffset + Math.sin(anim.time * 3.2) * 0.12;
    } else if (chassisId === 'mole_sapper' && unitState.burrowed) {
      pivots.bodyPivot.position.y = -1.2;
    } else if (chassisId === 'heavy_mortar_walker' && isDeployed) {
      pivots.bodyPivot.position.y = baseY - 0.30;
    } else {
      pivots.bodyPivot.position.y = baseY + bob;
    }
  }

  // Wheel rotation
  if (pivots.wheelPivots.length > 0 && movingFactor > 0) {
    const wheelDelta = dt * speed * 5.2;
    for (const wp of pivots.wheelPivots) {
      wp.rotation.x -= wheelDelta;
    }
  }

  // Drone rotors spin continuously
  if (pivots.rotorPivots.length > 0) {
    const rotorDelta = dt * 24.0;
    for (let i = 0; i < pivots.rotorPivots.length; i += 1) {
      pivots.rotorPivots[i].rotation.y += (i % 2 === 0 ? 1 : -1) * rotorDelta;
    }
  }

  // CARGO_DRONE parachute 3.0s descent + windVec tilt
  if (pivots.cargoCratePivot) {
    const dropProgress = Math.max(0, Math.min(1, unitState.cargoDropProgress ?? 0));
    const isDropping = Boolean(unitState.cargoDropping || dropProgress > 0);
    if (pivots.parachuteMesh) pivots.parachuteMesh.visible = isDropping;
    pivots.cargoCratePivot.position.y = -0.44 - dropProgress * (meta.hoverHeight - 0.8);
    const wx = unitState.windVec?.x ?? 0;
    const wz = unitState.windVec?.z ?? 0;
    pivots.cargoCratePivot.rotation.z = isDropping ? -wx * 0.18 : 0;
    pivots.cargoCratePivot.rotation.x = isDropping ? wz * 0.18 : 0;
  }

  // Independent turret rotation (awacs, heavy_mortar_walker, light_apc, siege_tank)
  if (meta.hasIndependentTurret && pivots.turretPivot && typeof unitState.turretYaw === 'number') {
    pivots.turretPivot.rotation.y = unitState.turretYaw - (unitState.yaw ?? 0);
  }

  // AWACS 360° radar dish & ground sweep ring
  if (pivots.radarDishPivot) {
    pivots.radarDishPivot.rotation.y += dt * 2.4;
  }
  if (pivots.radarSweepRing) {
    const sweep = (anim.time * 0.75) % 1;
    const sc = 0.6 + sweep * 2.2;
    pivots.radarSweepRing.scale.set(sc, sc, 1);
  }

  // 2. Firing Recoil Kick + Specialist Weapon Hooks
  const targetRecoil = Math.min(0.22, unitState.recoilOffset ?? 0);
  if (targetRecoil > anim.recoil) {
    anim.recoil = targetRecoil;
  } else {
    anim.recoil = Math.max(0, anim.recoil - dt * 1.45);
  }

  if (pivots.barrelPivot) {
    const baseZ = pivots.barrelPivot.userData.baseZ ?? pivots.barrelPivot.position.z;
    const baseRotX = pivots.barrelPivot.userData.baseRotX ?? pivots.barrelPivot.rotation.x;
    pivots.barrelPivot.userData.baseZ = baseZ;
    pivots.barrelPivot.userData.baseRotX = baseRotX;
    if (chassisId === 'mortar') {
      pivots.barrelPivot.rotation.x = baseRotX + anim.recoil * 1.1;
    } else {
      pivots.barrelPivot.position.z = baseZ + anim.recoil * 0.65;
    }
  }
  if (pivots.rightArmPivot && anim.recoil > 0.001) {
    pivots.rightArmPivot.rotation.x += anim.recoil * 0.85;
  }

  // Juggernaut minigun barrel spin
  if (pivots.minigunBarrelPivot && (unitState.isFiring || anim.recoil > 0.01)) {
    pivots.minigunBarrelPivot.rotation.z += dt * 28.0;
  }

  // Mole sapper front drill spin
  if (pivots.drillPivot && (unitState.burrowed || movingFactor > 0)) {
    pivots.drillPivot.rotation.z += dt * (unitState.burrowed ? 22.0 : 8.0);
  }

  // Mine dog dorsal mine cylinders (visible count == remainingMines) + blinking LEDs
  if (pivots.mineCylinders.length > 0) {
    const rem = typeof unitState.remainingMines === 'number' ? unitState.remainingMines : 3;
    const blinkOn = Math.floor(anim.time * 4) % 2 === 0;
    for (let i = 0; i < pivots.mineCylinders.length; i += 1) {
      const m = pivots.mineCylinders[i];
      m.visible = i < rem;
      if (m.userData.led) m.userData.led.visible = blinkOn;
    }
  }

  // Engi welding torch glow
  if (pivots.welderTipPivot?.userData?.glow) {
    pivots.welderTipPivot.userData.glow.visible = Boolean(unitState.isRepairing || unitState.isHacking);
  }

  // Siege Tank MAG_PULSE_SHIELD ring
  if (pivots.magPulseShieldMesh) {
    pivots.magPulseShieldMesh.visible = Boolean(unitState.magPulseActive);
    if (pivots.magPulseShieldMesh.visible) {
      pivots.magPulseShieldMesh.rotation.z += dt * 2.2;
    }
  }

  // Ghost cloak dynamic transparency (opacity: 0.25 when cloaked; hide inverted hulls so stealth stays translucent)
  if (chassisId === 'ghost') {
    const isCloaked = Boolean(unitState.cloaked || unitState.stealthActive);
    if (isCloaked !== anim.cloaked) {
      anim.cloaked = isCloaked;
      for (const m of [mats.armorMat, mats.vestMat, mats.armorHighlightMat, mats.accentMat].filter(Boolean)) {
        m.transparent = isCloaked;
        m.opacity = isCloaked ? 0.25 : 1.0;
        m.needsUpdate = true;
      }
      for (const h of meshGroup.userData?.invertedHulls ?? []) {
        h.visible = !isCloaked;
      }
    }
  }

  // 3. Low-HP Damage Stutter (<30% HP)
  const hpRatio = unitState.maxHp > 0 ? unitState.hp / unitState.maxHp : 1;
  if (hpRatio < PERF_CONFIG.lowHpSparksRatio && unitState.hp > 0) {
    anim.stutterPhase += dt * 19;
    const tilt = Math.sin(anim.stutterPhase) * 0.065;
    if (pivots.bodyPivot) pivots.bodyPivot.rotation.z = tilt;
    if (pivots.headPivot) pivots.headPivot.rotation.z = -tilt * 1.4;
  } else {
    if (pivots.bodyPivot) pivots.bodyPivot.rotation.z = 0;
    if (pivots.headPivot) pivots.headPivot.rotation.z = 0;
  }

  // 4. Aegis Shield Active State
  if (pivots.aegisShieldPivot) {
    const shieldUp = unitState.aegisShieldActive !== false;
    pivots.aegisShieldPivot.rotation.y = shieldUp ? 0 : 0.72;
    if (pivots.aegisGlowMesh) {
      pivots.aegisGlowMesh.visible = shieldUp;
    }
  }

  // 5. Hit Flash & Marked Visor Highlight
  if (mats?.armorMat) {
    const flashing = (unitState.hitFlashTimer ?? 0) > 0;
    if (flashing !== anim.hitFlashing) {
      anim.hitFlashing = flashing;
      mats.armorMat.color.set(flashing ? '#ff5555' : (unitState.camoColor || mats.baseHex));
      if (mats.vestMat) {
        mats.vestMat.color.set(flashing ? '#ff6666' : (mats.vestHex || unitState.camoColor || mats.baseHex));
      }
      if (mats.armorHighlightMat) {
        mats.armorHighlightMat.color.set(flashing ? '#ff7070' : (unitState.camoColor || mats.highlightHex));
      }
    }
  }
  if (mats?.visorMat) {
    const marked = (unitState.markedTimer ?? 0) > 0;
    if (marked !== anim.wasMarked) {
      anim.wasMarked = marked;
      mats.visorMat.color.set(marked ? UI_THEME_COLORS.mark : (mats.visorHex || mats.accentHex));
    }
  }
}

export function disposeUnitGroup(meshGroup) {
  if (!meshGroup?.userData) return;
  for (const geo of meshGroup.userData.ownedGeometries ?? []) {
    geo?.dispose?.();
  }
  for (const mat of meshGroup.userData.ownedMaterials ?? []) {
    mat?.dispose?.();
  }
  meshGroup.userData.ownedGeometries = [];
  meshGroup.userData.ownedMaterials = [];
  meshGroup.userData.contours = [];
  meshGroup.userData.invertedHulls = [];
}

export function init(ctx = {}) {
  _initialized = true;
  if (ctx.preset && ctx.preset in GRAPHICS_PRESETS) {
    _presetId = ctx.preset;
  }
  return unitBuilders;
}

export function update() {
  // Per-unit updates are driven by updateUnitAnimation(meshGroup, unitState, dt).
}

export function exportState() {
  return {
    initialized: _initialized,
    presetId: _presetId,
    supportedChassis: [...ALL_UNIT_IDS],
  };
}

export function importState(saved) {
  if (!saved || typeof saved !== 'object') return;
  if (typeof saved.initialized === 'boolean') _initialized = saved.initialized;
  if (saved.presetId && saved.presetId in GRAPHICS_PRESETS) _presetId = saved.presetId;
}

export function dispose() {
  _initialized = false;
  _sharedContourMat.dispose();
  _sharedInvertedHullMat.dispose();
  _sharedFrameMat.dispose();
  _sharedWeaponMat.dispose();
  _sharedCrateWoodMat.dispose();
  _sharedCrateAmmoMat.dispose();
  _sharedC4YellowMat.dispose();
  _sharedGoldMat.dispose();
  _sharedSootMat.dispose();
  _sharedJointSphereGeo.dispose();
  _sharedJointCylGeo.dispose();
}

export const unitBuilders = {
  init,
  update,
  exportState,
  importState,
  dispose,
  buildUnitModel,
  updateUnitAnimation,
  applyVeteranVisuals,
  disposeUnitGroup,
  createUnitMaterials,
  addTacticalContour,
  addInvertedHullOutline,
  getInvertedHullMaterial,
  resolveTeamAccentColor,
  INVERTED_HULL_SCALE,
  UNIT_TEAM_EMISSIVES,
  STARTER_CHASSIS_IDS,
  ALL_UNIT_IDS,
};

export default unitBuilders;
