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
  AEGIS_SHIELD_CONFIG,
  CHASSIS_STATS,
  COLORBLIND_PALETTES,
  ELEVATION_EXCEPTIONS,
  EPILEPSY_SAFETY_CONFIG,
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
export const CONTOUR_COLOR_HEX = '#18222E';
export const INVERTED_HULL_SCALE = 1.035;
export const ARMOR_SLATE_HEX = '#5B7696';
export const ARMOR_HIGHLIGHT_HEX = '#7492B5';
export const ALLY_VEST_HEX = '#5B7696';
export const ENEMY_ARMOR_BASE_HEX = '#5B7696';
export const ENEMY_VEST_HEX = '#5B7696';
export const ENEMY_HIGHLIGHT_HEX = '#7492B5';
export const FRAME_DARK_HEX = '#334357';
export const WEAPON_METAL_HEX = '#2A3442';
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
  color: 0x18222E,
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

/**
 * Creates a V-shaped tapered torso/armor block (wider at top, narrower at bottom waist)
 * via ExtrudeGeometry with chamfered bevels.
 */
function createTaperedVBoxGeometry(topW, bottomW, height, depth, bevel = 0.028) {
  const b = Math.min(bevel, Math.min(topW, bottomW, height, depth) * 0.25);
  const htw = Math.max(0.01, topW * 0.5 - b);
  const hbw = Math.max(0.01, bottomW * 0.5 - b);
  const hh = Math.max(0.01, height * 0.5 - b);
  const shape = new THREE.Shape();
  shape.moveTo(-hbw, -hh);
  shape.lineTo(hbw, -hh);
  shape.lineTo(htw, hh);
  shape.lineTo(-htw, hh);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, depth - b * 2),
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
 * Creates a stadium-profile (rounded front & rear ends) track housing geometry
 * spanning [-width/2, +width/2] on X, [-radius, +radius] on Y, and [-(zHalf+radius), +(zHalf+radius)] on Z.
 */
function createRoundedTrackHousingGeometry(width, zHalf, radius, bevel = 0.02) {
  const b = Math.min(bevel, Math.min(width, radius * 2) * 0.25);
  const innerR = Math.max(0.01, radius - b);
  const shape = new THREE.Shape();
  shape.absarc(zHalf, 0, innerR, -Math.PI / 2, Math.PI / 2, false);
  shape.absarc(-zHalf, 0, innerR, Math.PI / 2, (3 * Math.PI) / 2, false);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, width - b * 2),
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 1,
    curveSegments: 8,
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
export function createUnitMaterials(opts = {}) {
  const {
    team = 'TEAM_BLUE',
    teamId = null,
    palette = COLORBLIND_PALETTES.STANDARD,
    camoColor = null,
    armorTexture = null,
    presetId = 'standard',
  } = opts ?? {};
  const resolvedTeam = opts?.team ?? teamId ?? team ?? 'TEAM_BLUE';
  const accentHex = resolveTeamAccentColor(resolvedTeam, palette);
  const baseHex = camoColor || ARMOR_SLATE_HEX;
  const vestHex = accentHex;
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
    muzzleAnchors: [],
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
      leftWheelPivots: [],
      rightWheelPivots: [],
      trackLinksLeft: [],
      trackLinksRight: [],
      rotorPivots: [],
      bipedLegs: [],
      dogLegs: [],
      spiderLegPivots: [],
      mineCylinders: [],
      drillPivot: null,
      minigunBarrelPivot: null,
      minigunBarrelPivotLeft: null,
      minigunBarrelPivots: [],
      leftBarrelPivot: null,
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
      trackPhaseL: 0,
      trackPhaseR: 0,
      lastYaw: null,
      recoil: 0,
      minigunSpinVel: 0,
      sniperAimBlend: 0,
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

function addMuzzleAnchor(parent, rootGroup, x, y, z, name = 'muzzleAnchor') {
  const anchor = new THREE.Object3D();
  anchor.name = name;
  anchor.position.set(x, y, z);
  parent.add(anchor);
  if (rootGroup?.userData?.muzzleAnchors) {
    rootGroup.userData.muzzleAnchors.push(anchor);
  }
  return anchor;
}

/**
 * Adds a hollow recessed inner bore (A7) using an open-ended BackSide cylinder
 * and a dark back cap so cannon/tank muzzles show genuine interior depth.
 */
function addHollowBarrelBore(parent, rootGroup, {
  radius = 0.055,
  depth = 0.42,
  pos = [0, 0, -1.0],
  radialSegments = 10,
  name = 'tw_barrel_bore',
} = {}) {
  const boreMat = new THREE.MeshBasicMaterial({
    color: 0x05070a,
    side: THREE.BackSide,
  });
  const capMat = new THREE.MeshBasicMaterial({
    color: 0x020305,
  });
  const boreGeo = new THREE.CylinderGeometry(radius, radius * 0.92, depth, radialSegments, 1, true);
  boreGeo.rotateX(Math.PI / 2);
  const capGeo = new THREE.CircleGeometry(radius * 0.92, radialSegments);

  if (rootGroup?.userData?.ownedGeometries) {
    rootGroup.userData.ownedGeometries.push(boreGeo, capGeo);
  }
  if (rootGroup?.userData?.ownedMaterials) {
    rootGroup.userData.ownedMaterials.push(boreMat, capMat);
  }

  const group = new THREE.Group();
  group.name = name;
  group.position.set(pos[0], pos[1], pos[2] + depth * 0.5);

  const innerWall = new THREE.Mesh(boreGeo, boreMat);
  innerWall.name = `${name}_inner`;
  innerWall.userData.isHollowBore = true;
  group.add(innerWall);

  const backCap = new THREE.Mesh(capGeo, capMat);
  backCap.position.set(0, 0, depth * 0.5 - 0.005);
  group.add(backCap);

  parent.add(group);
  return group;
}

/**
 * Multi-part tactical weapon builder (receiver, barrel + shroud/muzzle, magazine, optic/sight, stock).
 */
function buildWeaponMesh(type, rootGroup, mats, showContours) {
  const weaponGroup = new THREE.Group();
  weaponGroup.name = `weapon_${type}`;

  if (type === 'SMG') {
    // Upper receiver & lower frame
    addPart(weaponGroup, createChamferedBoxGeometry(0.095, 0.11, 0.34, 0.014), mats.weaponMat, rootGroup, {
      pos: [0, 0.01, -0.14], outline: true, showContours,
    });
    // Handguard shroud + barrel + muzzle tip
    addPart(weaponGroup, createChamferedBoxGeometry(0.07, 0.075, 0.18, 0.01), mats.frameMat, rootGroup, {
      pos: [0, 0.015, -0.34], showContours,
    });
    addPart(weaponGroup, new THREE.CylinderGeometry(0.02, 0.022, 0.18, 6), mats.weaponMat, rootGroup, {
      pos: [0, 0.015, -0.47], rot: [Math.PI / 2, 0, 0], contour: false, outline: true, showContours,
    });
    // Compact top reflex optic + glowing lens
    addPart(weaponGroup, createChamferedBoxGeometry(0.05, 0.045, 0.10, 0.008), mats.frameMat, rootGroup, {
      pos: [0, 0.08, -0.14], contour: false,
    });
    addPart(weaponGroup, new THREE.BoxGeometry(0.03, 0.022, 0.02), mats.visorMat, rootGroup, {
      pos: [0, 0.082, -0.195], contour: false,
    });
    // Angled magazine & pistol grip
    addPart(weaponGroup, createChamferedBoxGeometry(0.045, 0.17, 0.065, 0.008), mats.frameMat, rootGroup, {
      pos: [0, -0.10, -0.22], rot: [-0.18, 0, 0], contour: false,
    });
    addPart(weaponGroup, createChamferedBoxGeometry(0.05, 0.10, 0.06, 0.008), mats.frameMat, rootGroup, {
      pos: [0, -0.07, -0.04], rot: [0.22, 0, 0], contour: false,
    });
    addMuzzleAnchor(weaponGroup, rootGroup, 0, 0.015, -0.575, 'muzzle_SMG');
  } else if (type === 'BURST_RIFLE' || type === 'HEAVY_RIFLE') {
    const scale = type === 'HEAVY_RIFLE' ? 1.15 : 1.0;
    weaponGroup.scale.setScalar(scale);
    // Buttstock + main receiver
    addPart(weaponGroup, createChamferedBoxGeometry(0.075, 0.11, 0.18, 0.012), mats.frameMat, rootGroup, {
      pos: [0, -0.01, 0.06], showContours,
    });
    addPart(weaponGroup, createChamferedBoxGeometry(0.09, 0.12, 0.42, 0.015), mats.weaponMat, rootGroup, {
      pos: [0, 0.01, -0.20], outline: true, showContours,
    });
    // Slotted forend handguard + long barrel + muzzle brake
    addPart(weaponGroup, createChamferedBoxGeometry(0.078, 0.09, 0.28, 0.012), mats.frameMat, rootGroup, {
      pos: [0, 0.015, -0.50], showContours,
    });
    addPart(weaponGroup, new THREE.CylinderGeometry(0.022, 0.026, 0.28, 6), mats.weaponMat, rootGroup, {
      pos: [0, 0.02, -0.74], rot: [Math.PI / 2, 0, 0], contour: false, outline: true, showContours,
    });
    addPart(weaponGroup, createChamferedBoxGeometry(0.055, 0.055, 0.08, 0.008), mats.frameMat, rootGroup, {
      pos: [0, 0.02, -0.88], contour: false,
    });
    // Top rail & tactical optic scope
    addPart(weaponGroup, createChamferedBoxGeometry(0.048, 0.055, 0.20, 0.008), mats.frameMat, rootGroup, {
      pos: [0, 0.095, -0.22], contour: false,
    });
    addPart(weaponGroup, new THREE.CylinderGeometry(0.022, 0.022, 0.03, 6), mats.visorMat, rootGroup, {
      pos: [0, 0.095, -0.325], rot: [Math.PI / 2, 0, 0], contour: false,
    });
    // Curved/angled magazine & pistol grip
    addPart(weaponGroup, createChamferedBoxGeometry(0.05, 0.18, 0.08, 0.008), mats.frameMat, rootGroup, {
      pos: [0, -0.11, -0.28], rot: [-0.22, 0, 0], contour: false,
    });
    addPart(weaponGroup, createChamferedBoxGeometry(0.05, 0.11, 0.06, 0.008), mats.frameMat, rootGroup, {
      pos: [0, -0.07, -0.06], rot: [0.24, 0, 0], contour: false,
    });
    addMuzzleAnchor(weaponGroup, rootGroup, 0, 0.02, -0.92, `muzzle_${type}`);
  } else if (type === 'SNIPER_RIFLE') {
    // Stock + long precision receiver
    addPart(weaponGroup, createChamferedBoxGeometry(0.07, 0.11, 0.22, 0.012), mats.frameMat, rootGroup, {
      pos: [0, -0.01, 0.08], showContours,
    });
    addPart(weaponGroup, createChamferedBoxGeometry(0.085, 0.115, 0.50, 0.015), mats.weaponMat, rootGroup, {
      pos: [0, 0.01, -0.24], outline: true, showContours,
    });
    // Fluted forend + long sniper barrel + heavy muzzle brake
    addPart(weaponGroup, createChamferedBoxGeometry(0.072, 0.078, 0.30, 0.01), mats.frameMat, rootGroup, {
      pos: [0, 0.01, -0.58], showContours,
    });
    addPart(weaponGroup, new THREE.CylinderGeometry(0.02, 0.024, 0.62, 6), mats.weaponMat, rootGroup, {
      pos: [0, 0.02, -0.98], rot: [Math.PI / 2, 0, 0], contour: false, outline: true, showContours,
    });
    addPart(weaponGroup, createChamferedBoxGeometry(0.065, 0.055, 0.10, 0.008), mats.frameMat, rootGroup, {
      pos: [0, 0.02, -1.29], contour: false,
    });
    // Long optical scope + scope rings + glowing objective lens
    addPart(weaponGroup, new THREE.CylinderGeometry(0.03, 0.028, 0.34, 8), mats.weaponMat, rootGroup, {
      pos: [0, 0.11, -0.26], rot: [Math.PI / 2, 0, 0], contour: false, outline: true, showContours,
    });
    addPart(weaponGroup, new THREE.CylinderGeometry(0.024, 0.024, 0.03, 8), mats.visorMat, rootGroup, {
      pos: [0, 0.11, -0.435], rot: [Math.PI / 2, 0, 0], contour: false,
    });
    // Magazine + folded bipod + grip
    addPart(weaponGroup, createChamferedBoxGeometry(0.045, 0.14, 0.09, 0.008), mats.frameMat, rootGroup, {
      pos: [0, -0.09, -0.32], rot: [-0.12, 0, 0], contour: false,
    });
    addPart(weaponGroup, createChamferedBoxGeometry(0.045, 0.10, 0.06, 0.008), mats.frameMat, rootGroup, {
      pos: [0, -0.07, -0.06], rot: [0.22, 0, 0], contour: false,
    });
    addMuzzleAnchor(weaponGroup, rootGroup, 0, 0.02, -1.34, 'muzzle_SNIPER_RIFLE');
  }
  return weaponGroup;
}

/**
 * Rounded/beveled tactical helmet with recessed dark visor housing, glowing visor slit,
 * armored brow ridge, cheek guards, and optional antennae/ear-pods.
 */
function buildTacticalHelmet(headPivot, root, mats, showContours, {
  width = 0.26,
  height = 0.22,
  depth = 0.30,
  visorW = 0.20,
  visorH = 0.055,
  antenna = false,
  monocle = false,
  earPods = true,
} = {}) {
  // Main sloped helmet dome (compact height, rounded/beveled profile)
  addPart(headPivot, createWedgeGeometry(width, height, depth, 0.62, 0.032), mats.armorHighlightMat, root, {
    pos: [0, height * 0.48, 0.01], outline: true, showContours,
  });
  // Armored brow/crown crest plate in team color
  addPart(headPivot, createWedgeGeometry(width * 0.78, height * 0.32, depth * 0.78, 0.55, 0.02), mats.accentMat, root, {
    pos: [0, height * 0.86, 0.02], showContours,
  });
  // Chin / jaw guard
  addPart(headPivot, createChamferedBoxGeometry(width * 0.76, height * 0.32, depth * 0.58, 0.02), mats.armorMat, root, {
    pos: [0, height * 0.18, -depth * 0.14], showContours,
  });
  // Recessed dark visor housing frame
  addPart(headPivot, createChamferedBoxGeometry(visorW + 0.04, visorH + 0.03, 0.05, 0.01), mats.frameMat, root, {
    pos: [0, height * 0.50, -depth * 0.44], contour: false,
  });
  if (monocle) {
    addPart(headPivot, new THREE.CylinderGeometry(visorH * 0.75, visorH * 0.75, 0.05, 8), mats.visorMat, root, {
      pos: [visorW * 0.25, height * 0.50, -depth * 0.46], rot: [Math.PI / 2, 0, 0], contour: false,
    });
    addPart(headPivot, new THREE.BoxGeometry(visorW * 0.45, visorH * 0.45, 0.04), mats.visorMat, root, {
      pos: [-visorW * 0.15, height * 0.50, -depth * 0.46], contour: false,
    });
  } else {
    addPart(headPivot, new THREE.BoxGeometry(visorW, visorH, 0.04), mats.visorMat, root, {
      pos: [0, height * 0.50, -depth * 0.465], contour: false,
    });
  }
  if (earPods) {
    for (const side of [-1, 1]) {
      addPart(headPivot, new THREE.CylinderGeometry(height * 0.22, height * 0.22, 0.05, 8), mats.frameMat, root, {
        pos: [side * (width * 0.50), height * 0.46, 0.01], rot: [0, 0, Math.PI / 2], contour: false,
      });
    }
  }
  if (antenna) {
    addPart(headPivot, new THREE.CylinderGeometry(0.01, 0.016, 0.28, 6), mats.frameMat, root, {
      pos: [width * 0.42, height * 1.15, 0.08], contour: false,
    });
    addPart(headPivot, new THREE.SphereGeometry(0.02, 6, 6), mats.visorMat, root, {
      pos: [width * 0.42, height * 1.30, 0.08], contour: false,
    });
  }
}

/**
 * Visible armored mech hand (wrist cuff, gauntlet backplate, thumb & curled fingers)
 * mounted at the end of a forearm.
 */
function buildArmoredHand(parent, root, mats, showContours, {
  pos = [0, 0, 0],
  rot = [0, 0, 0],
  scale = 1.0,
  side = 1,
} = {}) {
  const hand = createPivotGroup('armoredHand', pos[0], pos[1], pos[2]);
  hand.rotation.set(rot[0], rot[1], rot[2]);
  hand.scale.setScalar(scale);
  parent.add(hand);

  addJointBall(hand, 0.038, [0, 0.02, 0], root);
  // Gauntlet backplate / palm
  addPart(hand, createChamferedBoxGeometry(0.085, 0.075, 0.095, 0.012), mats.armorHighlightMat, root, {
    pos: [0, -0.02, -0.01], showContours,
  });
  // Curled fingers block gripping weapon/fist
  addPart(hand, createChamferedBoxGeometry(0.075, 0.055, 0.06, 0.01), mats.frameMat, root, {
    pos: [0, -0.065, -0.03], rot: [0.45, 0, 0], contour: false,
  });
  // Thumb
  addPart(hand, createChamferedBoxGeometry(0.03, 0.045, 0.05, 0.008), mats.armorMat, root, {
    pos: [-side * 0.045, -0.03, -0.04], rot: [0.3, 0, side * 0.3], contour: false,
  });
  return hand;
}

/**
 * Multi-layered beveled shoulder pauldron (inner cap + angled outer flare + team accent strip).
 */
function buildMultiLayerPauldron(armPivot, root, mats, showContours, {
  side = 1,
  w = 0.16,
  h = 0.15,
  d = 0.22,
  offset = [0.02, 0.04, 0],
} = {}) {
  // Inner shoulder cap
  addPart(armPivot, createChamferedBoxGeometry(w * 0.88, h * 0.78, d * 0.88, 0.02), mats.frameMat, root, {
    pos: [offset[0], offset[1] - 0.02, offset[2]], showContours,
  });
  // Outer angled beveled pauldron plate in team color
  addPart(armPivot, createWedgeGeometry(w, h, d, 0.64, 0.025), mats.accentMat, root, {
    pos: [offset[0] + side * 0.02, offset[1] + 0.02, offset[2]],
    rot: [0, 0, side * -0.18],
    outline: true,
    showContours,
  });
  // Contrasting highlight trim along outer edge
  addPart(armPivot, new THREE.BoxGeometry(0.032, 0.042, d * 0.78), mats.armorHighlightMat, root, {
    pos: [offset[0] + side * (w * 0.54), offset[1] + 0.03, offset[2]],
    rot: [0, 0, side * -0.18],
    contour: false,
  });
}

/**
 * Muscular/armored humanoid leg: hip joint, layered thigh + outer thigh plate, knee guard,
 * armored shin + shin guard, and wide splayed mech boot.
 */
function buildHumanoidLeg(legPivot, root, mats, showContours, {
  side = 1,
  thighW = 0.16,
  thighH = 0.30,
  thighD = 0.18,
  shinW = 0.14,
  shinH = 0.30,
  shinD = 0.16,
  bootW = 0.19,
  bootH = 0.10,
  bootD = 0.28,
} = {}) {
  const hipR = thighW * 0.44;
  addJointBall(legPivot, hipR, [0, 0, 0], root);
  // Thigh (attached to hip/thigh pivot)
  addPart(legPivot, createChamferedBoxGeometry(thighW, thighH, thighD, 0.022), mats.armorMat, root, {
    pos: [0, -thighH * 0.52, 0], outline: true, showContours,
  });
  // Outer layered thigh armor plate
  addPart(legPivot, createChamferedBoxGeometry(thighW * 0.34, thighH * 0.76, thighD * 0.82, 0.015), mats.armorHighlightMat, root, {
    pos: [side * (thighW * 0.50), -thighH * 0.50, 0], showContours,
  });

  // Knee pivot at bottom of thigh; shin + boot are children of kneePivot
  const kneeY = -thighH - 0.02;
  const kneePivot = createPivotGroup(`${legPivot.name}_knee`, 0, kneeY, 0);
  legPivot.add(kneePivot);

  addJointCylinder(kneePivot, hipR * 0.86, thighW * 0.95, [0, 0, 0], root);
  addPart(kneePivot, createWedgeGeometry(shinW * 0.92, thighH * 0.34, shinD * 0.45, 0.65, 0.015), mats.armorHighlightMat, root, {
    pos: [0, 0, -shinD * 0.45], showContours,
  });
  // Shin + front shin guard (relative to kneePivot)
  const shinY = -shinH * 0.52;
  addPart(kneePivot, createChamferedBoxGeometry(shinW, shinH, shinD, 0.02), mats.frameMat, root, {
    pos: [0, shinY, 0.01], outline: true, showContours,
  });
  addPart(kneePivot, createChamferedBoxGeometry(shinW * 0.86, shinH * 0.80, shinD * 0.36, 0.015), mats.armorMat, root, {
    pos: [0, shinY, -shinD * 0.42], showContours,
  });
  // Ankle footPivot at bottom of shin so boot stays flat on floor across walk phases
  const footPivot = createPivotGroup(`${legPivot.name}_foot`, 0, -shinH, 0);
  kneePivot.add(footPivot);
  // Wide mech boot (sole + sloped armored toe) with bottom vertex exactly at y = -bootH
  addPart(footPivot, createChamferedBoxGeometry(bootW, bootH * 0.65, bootD, 0.018), mats.frameMat, root, {
    pos: [0, -bootH + bootH * 0.325, -0.04], outline: true, showContours,
  });
  addPart(footPivot, createWedgeGeometry(bootW * 0.92, bootH * 0.72, bootD * 0.72, 0.55, 0.018), mats.armorMat, root, {
    pos: [0, -bootH + bootH * 0.36, -0.07], showContours,
  });

  const ikInfo = {
    thighPivot: legPivot,
    kneePivot,
    footPivot,
    side,
    thighLen: thighH + 0.02,
    shinLen: shinH,
    soleDrop: bootH,
  };
  legPivot.userData.ikLeg = ikInfo;
  root.userData.pivots.bipedLegs.push(ikInfo);
}

/**
 * 1. SCOUT: Sleek, forward-leaning recon humanoid, narrow head with wide glowing visor + antenna,
 * compact shoulder pads with thin team stripes, dark joint balls, thin agile legs, compact SMG.
 */
function buildScoutUnit(mats, showContours) {
  const root = createBaseUnitGroup('scout', mats);
  const { pivots } = root.userData;

  pivots.bodyPivot.position.set(0, 0.68, 0);
  pivots.bodyPivot.rotation.x = -0.08; // forward recon lean
  root.add(pivots.bodyPivot);

  // Compact pelvis & V-shaped tapered torso
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.32, 0.13, 0.22, 0.02), mats.frameMat, root, {
    pos: [0, 0.05, 0], showContours,
  });
  addPart(pivots.bodyPivot, createTaperedVBoxGeometry(0.44, 0.28, 0.38, 0.25, 0.025), mats.armorMat, root, {
    pos: [0, 0.31, 0], outline: true, showContours,
  });
  // Layered angled chest armor plates + glowing core
  for (const side of [-1, 1]) {
    addPart(pivots.bodyPivot, createWedgeGeometry(0.18, 0.18, 0.09, 0.60, 0.015), mats.vestMat, root, {
      pos: [side * 0.11, 0.38, -0.13], rot: [0, side * 0.15, 0], showContours,
    });
  }
  addPart(pivots.bodyPivot, new THREE.CylinderGeometry(0.045, 0.045, 0.05, 6), mats.coreMat, root, {
    pos: [0, 0.37, -0.14], rot: [Math.PI / 2, 0, 0], contour: false,
  });
  // Recon backpack + dual antennae
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.24, 0.28, 0.13, 0.02), mats.frameMat, root, {
    pos: [0, 0.34, 0.17], outline: true, showContours,
  });
  for (const side of [-1, 1]) {
    addPart(pivots.bodyPivot, new THREE.CylinderGeometry(0.008, 0.012, 0.24, 5), mats.frameMat, root, {
      pos: [side * 0.09, 0.56, 0.18], contour: false,
    });
  }

  // Compact beveled tactical helmet
  pivots.headPivot.position.set(0, 0.52, -0.02);
  pivots.bodyPivot.add(pivots.headPivot);
  buildTacticalHelmet(pivots.headPivot, root, mats, showContours, {
    width: 0.24, height: 0.20, depth: 0.27, visorW: 0.18, visorH: 0.05, antenna: true, earPods: true,
  });

  // Agile armored legs + wide mech boots
  for (const [side, key] of [[-1, 'leftLegPivot'], [1, 'rightLegPivot']]) {
    const legPivot = pivots[key];
    legPivot.position.set(side * 0.13, 0.66, 0);
    root.add(legPivot);
    buildHumanoidLeg(legPivot, root, mats, showContours, {
      side,
      thighW: 0.14, thighH: 0.29, thighD: 0.16,
      shinW: 0.12, shinH: 0.29, shinD: 0.14,
      bootW: 0.17, bootH: 0.09, bootD: 0.25,
    });
  }

  // Arms + multi-layer pauldrons + visible armored hands + multi-part SMG
  for (const [side, key] of [[-1, 'leftArmPivot'], [1, 'rightArmPivot']]) {
    const armPivot = pivots[key];
    armPivot.position.set(side * 0.27, 0.45, 0);
    pivots.bodyPivot.add(armPivot);
    addJointBall(armPivot, 0.06, [0, 0, 0], root);
    buildMultiLayerPauldron(armPivot, root, mats, showContours, {
      side, w: 0.14, h: 0.12, d: 0.19, offset: [side * 0.02, 0.03, 0],
    });
    addPart(armPivot, createChamferedBoxGeometry(0.10, 0.17, 0.105, 0.015), mats.armorMat, root, {
      pos: [side * 0.01, -0.10, -0.01], rot: [0.24, 0, 0], showContours,
    });
    addJointBall(armPivot, 0.048, [side * 0.01, -0.19, -0.04], root);
    addPart(armPivot, createChamferedBoxGeometry(0.095, 0.18, 0.10, 0.015), mats.armorMat, root, {
      pos: [side * 0.01, -0.26, -0.09], rot: [0.58, side * -0.15, 0], showContours,
    });
    buildArmoredHand(armPivot, root, mats, showContours, {
      pos: [side * 0.01, -0.32, -0.16], rot: [0.58, side * -0.15, 0], scale: 0.92, side,
    });
  }

  pivots.barrelPivot.position.set(0.01, -0.32, -0.17);
  pivots.rightArmPivot.add(pivots.barrelPivot);
  pivots.barrelPivot.add(buildWeaponMesh('SMG', root, mats, showContours));

  return root;
}

/**
 * 2. HUNTER: Balanced medium-armored tactical soldier, beveled tactical helmet with recessed visor,
 * broad V-shaped multi-layer chest armor, armored hands gripping multi-part BURST_RIFLE, mech boots.
 */
function buildHunterUnit(mats, showContours) {
  const root = createBaseUnitGroup('hunter', mats);
  const { pivots } = root.userData;

  pivots.bodyPivot.position.set(0, 0.72, 0);
  root.add(pivots.bodyPivot);

  // Pelvis & V-shaped tapered armored torso
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.38, 0.15, 0.26, 0.02), mats.frameMat, root, {
    pos: [0, 0.06, 0], showContours,
  });
  addPart(pivots.bodyPivot, createTaperedVBoxGeometry(0.56, 0.36, 0.44, 0.30, 0.03), mats.armorMat, root, {
    pos: [0, 0.34, 0], outline: true, showContours,
  });
  // Overlapping angled chest armor plates + central emissive core
  for (const side of [-1, 1]) {
    addPart(pivots.bodyPivot, createWedgeGeometry(0.22, 0.22, 0.10, 0.58, 0.02), mats.vestMat, root, {
      pos: [side * 0.14, 0.41, -0.15], rot: [0, side * 0.14, 0], showContours,
    });
  }
  addPart(pivots.bodyPivot, new THREE.CylinderGeometry(0.06, 0.06, 0.05, 6), mats.coreMat, root, {
    pos: [0, 0.41, -0.17], rot: [Math.PI / 2, 0, 0], contour: false,
  });
  // Collar guard + compact tactical backpack
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.32, 0.08, 0.22, 0.015), mats.frameMat, root, {
    pos: [0, 0.57, 0.02], showContours,
  });
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.30, 0.30, 0.14, 0.02), mats.frameMat, root, {
    pos: [0, 0.38, 0.20], outline: true, showContours,
  });

  // Rounded/beveled tactical helmet
  pivots.headPivot.position.set(0, 0.60, -0.01);
  pivots.bodyPivot.add(pivots.headPivot);
  buildTacticalHelmet(pivots.headPivot, root, mats, showContours, {
    width: 0.28, height: 0.22, depth: 0.31, visorW: 0.21, visorH: 0.055, antenna: true, earPods: true,
  });

  // Muscular armored legs + wide mech boots
  for (const [side, key] of [[-1, 'leftLegPivot'], [1, 'rightLegPivot']]) {
    const legPivot = pivots[key];
    legPivot.position.set(side * 0.16, 0.70, 0);
    root.add(legPivot);
    buildHumanoidLeg(legPivot, root, mats, showContours, {
      side,
      thighW: 0.17, thighH: 0.31, thighD: 0.19,
      shinW: 0.15, shinH: 0.30, shinD: 0.17,
      bootW: 0.20, bootH: 0.10, bootD: 0.28,
    });
  }

  // Arms + multi-layer pauldrons + visible armored hands + multi-part BURST_RIFLE
  for (const [side, key] of [[-1, 'leftArmPivot'], [1, 'rightArmPivot']]) {
    const armPivot = pivots[key];
    armPivot.position.set(side * 0.34, 0.50, 0);
    pivots.bodyPivot.add(armPivot);
    addJointBall(armPivot, 0.075, [0, 0, 0], root);
    buildMultiLayerPauldron(armPivot, root, mats, showContours, {
      side, w: 0.18, h: 0.16, d: 0.24, offset: [side * 0.03, 0.04, 0],
    });
    addPart(armPivot, createChamferedBoxGeometry(0.125, 0.19, 0.125, 0.02), mats.armorMat, root, {
      pos: [side * 0.01, -0.10, -0.02], rot: [0.35, side * -0.12, 0], showContours,
    });
    addJointBall(armPivot, 0.06, [side * 0.01, -0.20, -0.06], root);
    addPart(armPivot, createChamferedBoxGeometry(0.115, 0.20, 0.12, 0.02), mats.armorMat, root, {
      pos: [side * 0.01, -0.27, -0.12], rot: [0.68, side * -0.20, 0], showContours,
    });
    buildArmoredHand(armPivot, root, mats, showContours, {
      pos: [side * -0.02, -0.32, -0.20], rot: [0.68, side * -0.20, 0], scale: 1.0, side,
    });
  }

  pivots.barrelPivot.position.set(-0.04, -0.31, -0.21);
  pivots.rightArmPivot.add(pivots.barrelPivot);
  pivots.barrelPivot.add(buildWeaponMesh('BURST_RIFLE', root, mats, showContours));

  return root;
}

/**
 * 3. AEGIS: Heavy armored shield-tank humanoid, broad V-shaped multi-layer torso,
 * beveled helmet with brow ridge, armored hands holding HEAVY_RIFLE & curved 110° energy shield.
 */
function buildAegisUnit(mats, showContours) {
  const root = createBaseUnitGroup('aegis', mats);
  const { pivots } = root.userData;

  pivots.bodyPivot.position.set(0, 0.76, 0);
  root.add(pivots.bodyPivot);

  // Heavy pelvis & broad V-shaped multi-layer armored chest
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.50, 0.18, 0.34, 0.025), mats.frameMat, root, {
    pos: [0, 0.08, 0], showContours,
  });
  addPart(pivots.bodyPivot, createTaperedVBoxGeometry(0.76, 0.48, 0.56, 0.40, 0.03), mats.armorMat, root, {
    pos: [0, 0.43, 0], outline: true, showContours,
  });
  // Overlapping angled chest armor plates + collar + glowing reactor core
  for (const side of [-1, 1]) {
    addPart(pivots.bodyPivot, createWedgeGeometry(0.30, 0.28, 0.13, 0.55, 0.025), mats.vestMat, root, {
      pos: [side * 0.19, 0.50, -0.20], rot: [0, side * 0.15, 0], showContours,
    });
  }
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.44, 0.10, 0.30, 0.02), mats.frameMat, root, {
    pos: [0, 0.72, 0.02], showContours,
  });
  addPart(pivots.bodyPivot, new THREE.CylinderGeometry(0.095, 0.095, 0.06, 8), mats.coreMat, root, {
    pos: [0, 0.48, -0.23], rot: [Math.PI / 2, 0, 0], contour: false,
  });
  // Heavy power pack
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.44, 0.40, 0.20, 0.025), mats.frameMat, root, {
    pos: [0, 0.46, 0.26], outline: true, showContours,
  });

  // Heavy recessed tactical helmet
  pivots.headPivot.position.set(0, 0.74, -0.02);
  pivots.bodyPivot.add(pivots.headPivot);
  buildTacticalHelmet(pivots.headPivot, root, mats, showContours, {
    width: 0.32, height: 0.24, depth: 0.33, visorW: 0.24, visorH: 0.06, antenna: false, earPods: true,
  });

  // Heavy armored legs + wide mech boots
  for (const [side, key] of [[-1, 'leftLegPivot'], [1, 'rightLegPivot']]) {
    const legPivot = pivots[key];
    legPivot.position.set(side * 0.23, 0.76, 0);
    root.add(legPivot);
    buildHumanoidLeg(legPivot, root, mats, showContours, {
      side,
      thighW: 0.23, thighH: 0.34, thighD: 0.26,
      shinW: 0.21, shinH: 0.33, shinD: 0.24,
      bootW: 0.28, bootH: 0.12, bootD: 0.36,
    });
  }

  // Massive multi-layer shoulder pauldrons + arms + armored hands
  for (const [side, key] of [[-1, 'leftArmPivot'], [1, 'rightArmPivot']]) {
    const armPivot = pivots[key];
    armPivot.position.set(side * 0.46, 0.62, 0);
    pivots.bodyPivot.add(armPivot);
    addJointBall(armPivot, 0.10, [0, 0, 0], root);
    buildMultiLayerPauldron(armPivot, root, mats, showContours, {
      side, w: 0.28, h: 0.24, d: 0.38, offset: [side * 0.05, 0.06, 0],
    });
    addPart(armPivot, createChamferedBoxGeometry(0.18, 0.22, 0.19, 0.025), mats.armorMat, root, {
      pos: [side * 0.03, -0.14, -0.02], showContours,
    });
    addJointBall(armPivot, 0.08, [side * 0.03, -0.26, -0.04], root);
    addPart(armPivot, createChamferedBoxGeometry(0.17, 0.22, 0.18, 0.025), mats.armorMat, root, {
      pos: [side * 0.03, -0.37, -0.08], rot: [0.35, 0, 0], showContours,
    });
    buildArmoredHand(armPivot, root, mats, showContours, {
      pos: [side * 0.03, -0.45, -0.15], rot: [0.35, 0, 0], scale: 1.25, side,
    });
  }

  // Right arm HEAVY_RIFLE
  pivots.barrelPivot.position.set(0.03, -0.45, -0.17);
  pivots.rightArmPivot.add(pivots.barrelPivot);
  pivots.barrelPivot.add(buildWeaponMesh('HEAVY_RIFLE', root, mats, showContours));

  // Left arm curved 110° energy tower shield
  const shieldPivot = createPivotGroup('aegisShieldPivot', -0.06, -0.26, -0.28);
  pivots.leftArmPivot.add(shieldPivot);
  pivots.aegisShieldPivot = shieldPivot;

  // Solid shield emitter boss & spine
  addPart(shieldPivot, createChamferedBoxGeometry(0.20, 1.15, 0.10, 0.02), mats.frameMat, root, {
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
  const topRim = addPart(shieldPivot, rimGeo, mats.visorMat, root, { pos: [0.46, 0.61, 0.54], contour: false });
  const botRim = addPart(shieldPivot, rimGeo, mats.visorMat, root, { pos: [0.46, -0.61, 0.54], contour: false });
  pivots.aegisRimMeshes = [topRim, botRim];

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

  // Low-profile steel chassis hull & flat cargo bed + side cargo rails
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.84, 0.24, 1.18, 0.03), mats.armorMat, root, {
    pos: [0, 0.14, 0], outline: true, showContours,
  });
  // Front bumper + glowing headlights
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.76, 0.10, 0.12, 0.02), mats.frameMat, root, {
    pos: [0, 0.10, -0.60], showContours,
  });
  for (const side of [-1, 1]) {
    addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.12, 0.05, 0.03), mats.visorMat, root, {
      pos: [side * 0.24, 0.14, -0.65], contour: false,
    });
    // Mudguards + cargo bed side rails + narrow team flank stripes
    addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.14, 0.14, 1.10, 0.02), mats.frameMat, root, {
      pos: [side * 0.44, 0.22, 0], showContours,
    });
    addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.05, 0.18, 0.72, 0.01), mats.frameMat, root, {
      pos: [side * 0.39, 0.38, 0.18], showContours,
    });
    addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.035, 0.045, 0.86), mats.accentMat, root, {
      pos: [side * 0.515, 0.23, 0], contour: false,
    });
  }

  // Front angled cab + compact sensor eye
  addPart(pivots.bodyPivot, createWedgeGeometry(0.68, 0.24, 0.36, 0.60, 0.03), mats.armorHighlightMat, root, {
    pos: [0, 0.36, -0.38], outline: true, showContours,
  });
  pivots.headPivot.position.set(0, 0.38, -0.54);
  pivots.bodyPivot.add(pivots.headPivot);
  addPart(pivots.headPivot, new THREE.CylinderGeometry(0.08, 0.09, 0.08, 8), mats.frameMat, root, {
    pos: [0, 0, 0], rot: [Math.PI / 2, 0, 0], outline: true, showContours,
  });
  addPart(pivots.headPivot, new THREE.CylinderGeometry(0.05, 0.05, 0.03, 8), mats.visorMat, root, {
    pos: [0, 0, -0.04], rot: [Math.PI / 2, 0, 0], contour: false,
  });
  addMuzzleAnchor(pivots.headPivot, root, 0, 0, -0.06, 'muzzle_mule');

  // Stacked ammo & supply crates on rear cargo bed
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.54, 0.24, 0.44, 0.02), _sharedCrateAmmoMat, root, {
    pos: [-0.08, 0.38, 0.22], outline: true, showContours,
  });
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.32, 0.22, 0.32, 0.02), _sharedCrateWoodMat, root, {
    pos: [0.16, 0.60, 0.24], rot: [0, 0.18, 0], showContours,
  });
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.28, 0.18, 0.26, 0.015), mats.frameMat, root, {
    pos: [-0.14, 0.58, 0.18], showContours,
  });

  // 6 rugged wheels (3 per side) with hubcaps & double comic outline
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
      addPart(wPivot, new THREE.CylinderGeometry(0.09, 0.09, 0.16, 8), mats.armorHighlightMat, root, {
        rot: [0, 0, Math.PI / 2], contour: false,
      });
      addPart(wPivot, new THREE.BoxGeometry(0.17, 0.045, 0.28), mats.accentMat, root, {
        contour: false,
      });
      pivots.wheelPivots.push(wPivot);
      if (side < 0) pivots.leftWheelPivots.push(wPivot);
      else pivots.rightWheelPivots.push(wPivot);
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

  // V-shaped compact armored chassis + layered chest plates
  addPart(pivots.bodyPivot, createTaperedVBoxGeometry(0.66, 0.46, 0.46, 0.44, 0.03), mats.armorMat, root, {
    pos: [0, 0.27, 0], outline: true, showContours,
  });
  for (const side of [-1, 1]) {
    addPart(pivots.bodyPivot, createWedgeGeometry(0.24, 0.22, 0.12, 0.55, 0.02), mats.vestMat, root, {
      pos: [side * 0.16, 0.34, -0.22], rot: [0, side * 0.14, 0], showContours,
    });
  }
  addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.28, 0.045, 0.04), mats.accentMat, root, {
    pos: [0, 0.38, -0.28], contour: false,
  });
  addPart(pivots.bodyPivot, new THREE.CylinderGeometry(0.06, 0.06, 0.04, 6), mats.coreMat, root, {
    pos: [0, 0.24, -0.26], rot: [Math.PI / 2, 0, 0], contour: false,
  });

  // Compact beveled tactical helmet
  pivots.headPivot.position.set(0, 0.52, -0.08);
  pivots.bodyPivot.add(pivots.headPivot);
  buildTacticalHelmet(pivots.headPivot, root, mats, showContours, {
    width: 0.26, height: 0.19, depth: 0.26, visorW: 0.19, visorH: 0.05, antenna: false, earPods: true,
  });

  // Heavy hydraulic dorsal mortar barrel + cradle + recoil sleeve (`barrelPivot` tilts forward along -Z)
  pivots.barrelPivot.position.set(0.18, 0.58, 0.08);
  pivots.barrelPivot.rotation.x = -0.62;
  pivots.bodyPivot.add(pivots.barrelPivot);
  addJointCylinder(pivots.barrelPivot, 0.09, 0.30, [0, 0.02, 0], root);
  addPart(pivots.barrelPivot, createChamferedBoxGeometry(0.26, 0.22, 0.28, 0.02), mats.frameMat, root, {
    pos: [0, 0.04, 0], outline: true, showContours,
  });
  // Recoil sleeve + main mortar tube + flared muzzle ring
  addPart(pivots.barrelPivot, new THREE.CylinderGeometry(0.13, 0.15, 0.34, 10), mats.frameMat, root, {
    pos: [0, 0.22, -0.05], showContours,
  });
  addPart(pivots.barrelPivot, new THREE.CylinderGeometry(0.105, 0.125, 0.88, 10), mats.weaponMat, root, {
    pos: [0, 0.44, -0.06], outline: true, showContours,
  });
  addPart(pivots.barrelPivot, new THREE.CylinderGeometry(0.14, 0.13, 0.09, 10), mats.accentMat, root, {
    pos: [0, 0.86, -0.06], showContours,
  });
  addMuzzleAnchor(pivots.barrelPivot, root, 0, 0.905, -0.06, 'muzzle_mortar');

  // Compact stabilizing arms with armored hands
  for (const [side, key] of [[-1, 'leftArmPivot'], [1, 'rightArmPivot']]) {
    const armPivot = pivots[key];
    armPivot.position.set(side * 0.36, 0.42, 0);
    pivots.bodyPivot.add(armPivot);
    addJointBall(armPivot, 0.068, [0, 0, 0], root);
    buildMultiLayerPauldron(armPivot, root, mats, showContours, {
      side, w: 0.15, h: 0.13, d: 0.20, offset: [side * 0.02, 0.03, 0],
    });
    addPart(armPivot, createChamferedBoxGeometry(0.11, 0.17, 0.12, 0.015), mats.armorMat, root, {
      pos: [side * 0.02, -0.10, -0.02], showContours,
    });
    addJointBall(armPivot, 0.052, [side * 0.02, -0.19, -0.03], root);
    addPart(armPivot, createChamferedBoxGeometry(0.105, 0.17, 0.11, 0.015), mats.armorMat, root, {
      pos: [side * 0.02, -0.27, -0.06], rot: [0.35, 0, 0], showContours,
    });
    buildArmoredHand(armPivot, root, mats, showContours, {
      pos: [side * 0.02, -0.34, -0.10], rot: [0.35, 0, 0], scale: 0.95, side,
    });
  }

  // Wide-stance muscular legs with hip/knee joints and wide stabilizer mech feet
  for (const [side, key] of [[-1, 'leftLegPivot'], [1, 'rightLegPivot']]) {
    const legPivot = pivots[key];
    legPivot.position.set(side * 0.26, 0.56, 0);
    root.add(legPivot);
    buildHumanoidLeg(legPivot, root, mats, showContours, {
      side,
      thighW: 0.19, thighH: 0.24, thighD: 0.22,
      shinW: 0.17, shinH: 0.22, shinD: 0.20,
      bootW: 0.26, bootH: 0.10, bootD: 0.40,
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

  // Sculpted canine torso: chest + tapered waist + layered flank plates + tail
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.46, 0.25, 0.48, 0.03), mats.armorMat, root, {
    pos: [0, 0.09, -0.16], outline: true, showContours,
  });
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.38, 0.21, 0.42, 0.025), mats.frameMat, root, {
    pos: [0, 0.08, 0.22], outline: true, showContours,
  });
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.08, 0.07, 0.24, 0.012), mats.armorHighlightMat, root, {
    pos: [0, 0.16, 0.48], rot: [0.45, 0, 0], showContours,
  });
  for (const side of [-1, 1]) {
    addPart(pivots.bodyPivot, createWedgeGeometry(0.08, 0.18, 0.44, 0.65, 0.015), mats.armorHighlightMat, root, {
      pos: [side * 0.24, 0.10, -0.12], showContours,
    });
    addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.03, 0.04, 0.46), mats.accentMat, root, {
      pos: [side * 0.27, 0.12, -0.06], contour: false,
    });
  }

  // Sculpted canine wedge head + ears + glowing eyes
  pivots.headPivot.position.set(0, 0.16, -0.42);
  pivots.bodyPivot.add(pivots.headPivot);
  addPart(pivots.headPivot, createWedgeGeometry(0.28, 0.20, 0.34, 0.48, 0.025), mats.armorHighlightMat, root, {
    pos: [0, 0.03, -0.08], outline: true, showContours,
  });
  addPart(pivots.headPivot, createWedgeGeometry(0.18, 0.11, 0.18, 0.45, 0.015), mats.armorMat, root, {
    pos: [0, -0.02, -0.24], showContours,
  });
  addMuzzleAnchor(pivots.headPivot, root, 0, -0.02, -0.33, 'muzzle_mine_dog');
  for (const side of [-1, 1]) {
    addPart(pivots.headPivot, createWedgeGeometry(0.06, 0.11, 0.10, 0.35, 0.01), mats.armorHighlightMat, root, {
      pos: [side * 0.11, 0.14, 0.02], rot: [0, 0, side * -0.2], showContours,
    });
    addPart(pivots.headPivot, new THREE.BoxGeometry(0.075, 0.04, 0.04), mats.visorMat, root, {
      pos: [side * 0.075, 0.05, -0.22], contour: false,
    });
  }

  // Dorsal rack with 3 individually visible mine groups (each twin-celled, driven by `remainingMines`)
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.42, 0.06, 0.64, 0.015), mats.frameMat, root, {
    pos: [0, 0.23, 0.04], showContours,
  });
  for (let i = 0; i < 3; i += 1) {
    const mineGrp = createPivotGroup(`mine_slot_${i}`, 0, 0.28, -0.16 + i * 0.20);
    pivots.bodyPivot.add(mineGrp);
    for (const side of [-1, 1]) {
      addPart(mineGrp, new THREE.CylinderGeometry(0.085, 0.095, 0.07, 8), mats.weaponMat, root, {
        pos: [side * 0.10, 0, 0], outline: true, showContours,
      });
    }
    const ledMat = new THREE.MeshBasicMaterial({ color: '#ff3d00' });
    root.userData.ownedMaterials.push(ledMat);
    const led = addPart(mineGrp, new THREE.BoxGeometry(0.18, 0.03, 0.05), ledMat, root, {
      pos: [0, 0.048, 0], contour: false,
    });
    mineGrp.userData.led = led;
    pivots.mineCylinders.push(mineGrp);
  }

  // 4 crouched canine legs with hip/knee joints & armored paws (diagonal cross-gait + 2-segment IK)
  for (const [side, zOff] of [[-1, -0.30], [1, -0.30], [-1, 0.30], [1, 0.30]]) {
    const isFront = zOff < 0;
    // Diagonal cross-gait: (front-left & rear-right) vs (front-right & rear-left)
    const phaseOff = ((side < 0) === isFront) ? 0 : Math.PI;
    const legPivot = createPivotGroup(`dogLeg_${side}_${zOff}`, side * 0.25, 0.40, zOff);
    root.add(legPivot);
    addJointBall(legPivot, 0.062, [0, 0, 0], root);
    addPart(legPivot, createChamferedBoxGeometry(0.11, 0.23, 0.13, 0.015), mats.armorHighlightMat, root, {
      pos: [0, -0.11, 0], outline: true, showContours,
    });
    const kneePivot = createPivotGroup(`dogKnee_${side}_${zOff}`, 0, -0.22, 0);
    legPivot.add(kneePivot);
    addJointBall(kneePivot, 0.05, [0, 0, 0], root);
    addPart(kneePivot, createChamferedBoxGeometry(0.085, 0.21, 0.10, 0.015), mats.frameMat, root, {
      pos: [0, -0.10, 0], outline: true, showContours,
    });
    addPart(kneePivot, createChamferedBoxGeometry(0.11, 0.06, 0.15, 0.012), mats.armorMat, root, {
      pos: [0, -0.20, -0.04], showContours,
    });
    const dogLegEntry = {
      pivot: legPivot,
      kneePivot,
      side,
      isFront,
      phaseOff,
      thighLen: 0.22,
      shinLen: 0.20,
    };
    pivots.dogLegs.push(dogLegEntry);
    pivots.spiderLegPivots.push(dogLegEntry);
  }

  return root;
}

/**
 * 7. LEECH: 6-legged spider sabotage bot with segmented multi-plate carapace,
 * glowing dorsal EMP pods, front pincer mandibles, and 6 articulated spiked legs.
 */
function buildLeechUnit(mats, showContours) {
  const root = createBaseUnitGroup('leech', mats);
  const { pivots, meta } = root.userData;
  meta.veteranMountPos = [0, 0.72, 0];

  pivots.bodyPivot.position.set(0, 0.34, 0);
  root.add(pivots.bodyPivot);

  // Segmented multi-plate armored carapace
  const carapaceGeo = new THREE.CylinderGeometry(0.34, 0.42, 0.22, 8);
  carapaceGeo.scale(0.95, 1, 1.32);
  addPart(pivots.bodyPivot, carapaceGeo, mats.armorMat, root, {
    pos: [0, 0.08, 0], outline: true, showContours,
  });
  addPart(pivots.bodyPivot, createWedgeGeometry(0.46, 0.14, 0.56, 0.55, 0.02), mats.armorHighlightMat, root, {
    pos: [0, 0.20, 0.06], showContours,
  });

  // Glowing team EMP pods on back
  for (const [cx, cz] of [[-0.14, 0.12], [0.14, 0.12], [0, -0.14]]) {
    addPart(pivots.bodyPivot, new THREE.CylinderGeometry(0.075, 0.085, 0.16, 8), mats.coreMat, root, {
      pos: [cx, 0.25, cz], contour: false,
    });
  }

  // Front articulated pincers / mandibles + glowing eye cluster
  for (const side of [-1, 1]) {
    addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.08, 0.08, 0.28, 0.015), mats.frameMat, root, {
      pos: [side * 0.22, 0.02, -0.54], rot: [0, side * -0.35, 0], outline: true, showContours,
    });
    addPart(pivots.bodyPivot, createWedgeGeometry(0.06, 0.06, 0.18, 0.30, 0.01), mats.armorHighlightMat, root, {
      pos: [side * 0.14, 0.02, -0.70], rot: [0, side * 0.45, 0], showContours,
    });
    addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.035, 0.04, 0.42), mats.accentMat, root, {
      pos: [side * 0.38, 0.12, 0.02], contour: false,
    });
    addPart(pivots.bodyPivot, new THREE.SphereGeometry(0.04, 6, 6), mats.visorMat, root, {
      pos: [side * 0.08, 0.11, -0.48], contour: false,
    });
  }
  addMuzzleAnchor(pivots.bodyPivot, root, 0, 0.08, -0.62, 'muzzle_leech');

  // 6 articulated spider legs (hip yaw + thigh + knee + shin, 2-bone IK alternating tripod gait)
  const leechThighLen = 0.34;
  const leechShinLen = 0.44;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i += 1) {
      const zOff = -0.30 + i * 0.30;
      const baseYaw = side * (-Math.PI * 0.5) + (i - 1) * (side * -0.32);
      // Alternating tripod gait: (L0, R1, L2) vs (R0, L1, R2)
      const phaseOff = ((i + (side > 0 ? 1 : 0)) % 2 === 0) ? 0 : Math.PI;
      const hipYawPivot = createPivotGroup(`leechHipYaw_${side}_${i}`, side * 0.34, 0.34, zOff);
      hipYawPivot.rotation.y = baseYaw;
      root.add(hipYawPivot);
      addJointBall(hipYawPivot, 0.052, [0, 0, 0], root);

      const legPivot = createPivotGroup(`leechLeg_${side}_${i}`, 0, 0, 0);
      hipYawPivot.add(legPivot);
      addPart(legPivot, createChamferedBoxGeometry(0.085, 0.075, leechThighLen, 0.012), mats.frameMat, root, {
        pos: [0, 0, -leechThighLen * 0.5], showContours,
      });

      const kneePivot = createPivotGroup(`leechKnee_${side}_${i}`, 0, 0, -leechThighLen);
      legPivot.add(kneePivot);
      addJointBall(kneePivot, 0.045, [0, 0, 0], root);
      addPart(kneePivot, new THREE.ConeGeometry(0.055, leechShinLen, 6), mats.armorMat, root, {
        pos: [0, -leechShinLen * 0.5, 0], rot: [Math.PI, 0, 0], outline: true, showContours,
      });

      pivots.spiderLegPivots.push({
        hipYawPivot,
        pivot: legPivot,
        kneePivot,
        baseYaw,
        thighLen: leechThighLen,
        shinLen: leechShinLen,
        side,
        phaseOff,
        isSpiderLeg: true,
      });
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

  // Solid central undercarriage deck + cross-axles + waist turret ring connecting track pods & torso
  addPart(root, createChamferedBoxGeometry(0.46, 0.20, 0.72, 0.025), mats.frameMat, root, {
    pos: [0, 0.19, 0], outline: true, showContours,
  });
  for (const zAxle of [-0.24, 0.24]) {
    addPart(root, new THREE.CylinderGeometry(0.055, 0.055, 0.62, 8), mats.weaponMat, root, {
      pos: [0, 0.16, zAxle], rot: [0, 0, Math.PI / 2], contour: false,
    });
  }
  addPart(root, new THREE.CylinderGeometry(0.19, 0.21, 0.14, 10), mats.armorHighlightMat, root, {
    pos: [0, 0.32, 0], outline: true, showContours,
  });

  // Tracked base treads (rounded stadium housings) + 6 outlined wheels with lug bars + 12 flush animated track cleats per side
  const wheelGeo = new THREE.CylinderGeometry(0.115, 0.115, 0.24, 8);
  wheelGeo.rotateZ(Math.PI / 2);
  root.userData.ownedGeometries.push(wheelGeo);
  const cleatGeo = createChamferedBoxGeometry(0.23, 0.032, 0.075, 0.006);
  root.userData.ownedGeometries.push(cleatGeo);
  const ENGI_CLEAT_COUNT = 12;
  const engiTrackCfg = {
    xLeft: -0.30,
    xRight: 0.30,
    zHalf: 0.30,
    r: 0.148,
    yCenter: 0.165,
    zCenter: 0,
    trackHalfW: 0.30,
    housingRadius: 0.14,
    cleatHalfThick: 0.016,
  };
  for (const side of [-1, 1]) {
    const trackMesh = addPart(root, createRoundedTrackHousingGeometry(0.22, 0.30, 0.14, 0.018), mats.frameMat, root, {
      pos: [side * 0.30, 0.165, 0], outline: true, showContours,
    });
    trackMesh.name = 'tw_track_housing';
    trackMesh.userData.isRoundedTrackHousing = true;
    addPart(root, createChamferedBoxGeometry(0.24, 0.055, 0.64, 0.015), mats.armorMat, root, {
      pos: [side * 0.30, 0.355, 0], showContours,
    });
    for (const zOff of [-0.28, 0, 0.28]) {
      const wPivot = createPivotGroup(`engiWheel_${side}_${zOff}`, side * 0.30, 0.165, zOff);
      root.add(wPivot);
      const wm = new THREE.Mesh(wheelGeo, mats.weaponMat);
      wPivot.add(wm);
      addTacticalContour(wm, root, showContours);
      addInvertedHullOutline(wm, root, showContours);
      addPart(wPivot, new THREE.BoxGeometry(0.25, 0.032, 0.17), mats.accentMat, root, {
        contour: false,
      });
      pivots.wheelPivots.push(wPivot);
      if (side < 0) pivots.leftWheelPivots.push(wPivot);
      else pivots.rightWheelPivots.push(wPivot);
    }
    const trackArr = side < 0 ? pivots.trackLinksLeft : pivots.trackLinksRight;
    for (let t = 0; t < ENGI_CLEAT_COUNT; t += 1) {
      const cleat = new THREE.Mesh(cleatGeo, mats.weaponMat);
      cleat.position.set(side * 0.30, 0.313, 0);
      root.add(cleat);
      trackArr.push(cleat);
    }
  }
  pivots.trackConfig = engiTrackCfg;
  updateTankTrackCleats(pivots.trackLinksLeft, 0, {
    xPos: engiTrackCfg.xLeft, zHalf: engiTrackCfg.zHalf, r: engiTrackCfg.r, yCenter: engiTrackCfg.yCenter, zCenter: engiTrackCfg.zCenter,
  });
  updateTankTrackCleats(pivots.trackLinksRight, 0, {
    xPos: engiTrackCfg.xRight, zHalf: engiTrackCfg.zHalf, r: engiTrackCfg.r, yCenter: engiTrackCfg.yCenter, zCenter: engiTrackCfg.zCenter,
  });

  // V-shaped upright technician torso mounted directly on waist collar + utility chest pouches
  pivots.bodyPivot.position.set(0, 0.32, 0);
  root.add(pivots.bodyPivot);
  addPart(pivots.bodyPivot, createTaperedVBoxGeometry(0.54, 0.38, 0.48, 0.34, 0.03), mats.armorMat, root, {
    pos: [0, 0.26, 0], outline: true, showContours,
  });
  for (const side of [-1, 1]) {
    addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.14, 0.16, 0.09, 0.015), mats.vestMat, root, {
      pos: [side * 0.14, 0.26, -0.18], showContours,
    });
  }
  addPart(pivots.bodyPivot, new THREE.CylinderGeometry(0.055, 0.055, 0.05, 6), mats.coreMat, root, {
    pos: [0, 0.40, -0.17], rot: [Math.PI / 2, 0, 0], contour: false,
  });
  // Tool backpack + sensor mast
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.40, 0.40, 0.20, 0.025), mats.frameMat, root, {
    pos: [0, 0.34, 0.26], outline: true, showContours,
  });
  addPart(pivots.bodyPivot, new THREE.CylinderGeometry(0.018, 0.022, 0.34, 6), mats.frameMat, root, {
    pos: [-0.14, 0.66, 0.26], contour: false,
  });
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.08, 0.08, 0.08, 0.01), mats.armorHighlightMat, root, {
    pos: [-0.14, 0.84, 0.26], showContours,
  });

  // Rounded-beveled technician visor head
  pivots.headPivot.position.set(0, 0.56, 0);
  pivots.bodyPivot.add(pivots.headPivot);
  buildTacticalHelmet(pivots.headPivot, root, mats, showContours, {
    width: 0.29, height: 0.21, depth: 0.28, visorW: 0.22, visorH: 0.065, antenna: false, earPods: true,
  });

  // Left arm (wrench/tool) + Right arm (welding torch) with armored hands
  pivots.leftArmPivot.position.set(-0.34, 0.46, 0);
  pivots.bodyPivot.add(pivots.leftArmPivot);
  addJointBall(pivots.leftArmPivot, 0.068, [0, 0, 0], root);
  buildMultiLayerPauldron(pivots.leftArmPivot, root, mats, showContours, {
    side: -1, w: 0.15, h: 0.13, d: 0.19, offset: [-0.02, 0.03, 0],
  });
  addPart(pivots.leftArmPivot, createChamferedBoxGeometry(0.12, 0.18, 0.12, 0.02), mats.armorMat, root, {
    pos: [0, -0.10, -0.02], rot: [0.22, 0, 0], showContours,
  });
  addJointBall(pivots.leftArmPivot, 0.055, [0, -0.19, -0.05], root);
  addPart(pivots.leftArmPivot, createChamferedBoxGeometry(0.11, 0.19, 0.12, 0.02), mats.armorMat, root, {
    pos: [0, -0.27, -0.10], rot: [0.48, 0, 0], showContours,
  });
  buildArmoredHand(pivots.leftArmPivot, root, mats, showContours, {
    pos: [0, -0.34, -0.16], rot: [0.48, 0, 0], scale: 0.95, side: -1,
  });

  pivots.rightArmPivot.position.set(0.34, 0.46, 0);
  pivots.bodyPivot.add(pivots.rightArmPivot);
  addJointBall(pivots.rightArmPivot, 0.068, [0, 0, 0], root);
  buildMultiLayerPauldron(pivots.rightArmPivot, root, mats, showContours, {
    side: 1, w: 0.15, h: 0.13, d: 0.19, offset: [0.02, 0.03, 0],
  });
  addPart(pivots.rightArmPivot, createChamferedBoxGeometry(0.12, 0.17, 0.13, 0.02), mats.armorMat, root, {
    pos: [0, -0.09, -0.04], rot: [0.55, 0, 0], showContours,
  });
  addJointBall(pivots.rightArmPivot, 0.055, [0, -0.18, -0.12], root);
  addPart(pivots.rightArmPivot, createChamferedBoxGeometry(0.11, 0.17, 0.13, 0.02), mats.armorMat, root, {
    pos: [0, -0.23, -0.21], rot: [0.82, 0, 0], showContours,
  });
  buildArmoredHand(pivots.rightArmPivot, root, mats, showContours, {
    pos: [0, -0.27, -0.28], rot: [0.82, 0, 0], scale: 0.95, side: 1,
  });

  // Multi-part welding torch nozzle + spark tip
  const welderTip = createPivotGroup('welderTipPivot', 0, -0.28, -0.44);
  pivots.rightArmPivot.add(welderTip);
  addPart(welderTip, createChamferedBoxGeometry(0.075, 0.08, 0.16, 0.012), mats.frameMat, root, {
    pos: [0, 0, 0.14], showContours,
  });
  addPart(welderTip, new THREE.CylinderGeometry(0.026, 0.045, 0.22, 6), mats.weaponMat, root, {
    pos: [0, 0, 0.04], rot: [Math.PI / 2, 0, 0], contour: false, outline: true, showContours,
  });
  const torchGlow = addPart(welderTip, new THREE.SphereGeometry(0.045, 6, 6), mats.coreMat, root, {
    pos: [0, 0, -0.07], contour: false,
  });
  torchGlow.visible = false;
  welderTip.userData.glow = torchGlow;
  pivots.welderTipPivot = welderTip;
  addMuzzleAnchor(welderTip, root, 0, 0, -0.09, 'muzzle_engi');

  return root;
}

/**
 * 9. GHOST: Slender recon sniper bot with V-shaped tactical vest, beveled monocle helmet,
 * armored hands gripping multi-part SNIPER_RIFLE, mech boots, and dynamic cloak transparency.
 */
function buildGhostUnit(mats, showContours) {
  const root = createBaseUnitGroup('ghost', mats);
  const { pivots, meta } = root.userData;
  meta.veteranMountPos = [0, 1.56, 0];

  pivots.bodyPivot.position.set(0, 0.72, 0);
  root.add(pivots.bodyPivot);

  // Pelvis & sleek V-shaped torso + cloak mantle + narrow chest core
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.32, 0.13, 0.21, 0.02), mats.frameMat, root, {
    pos: [0, 0.05, 0], showContours,
  });
  addPart(pivots.bodyPivot, createTaperedVBoxGeometry(0.44, 0.29, 0.42, 0.24, 0.025), mats.armorMat, root, {
    pos: [0, 0.33, 0], outline: true, showContours,
  });
  for (const side of [-1, 1]) {
    addPart(pivots.bodyPivot, createWedgeGeometry(0.17, 0.19, 0.08, 0.60, 0.015), mats.vestMat, root, {
      pos: [side * 0.11, 0.39, -0.12], rot: [0, side * 0.14, 0], showContours,
    });
  }
  addPart(pivots.bodyPivot, createWedgeGeometry(0.44, 0.28, 0.28, 0.50, 0.025), mats.frameMat, root, {
    pos: [0, 0.42, 0.10], outline: true, showContours,
  });
  addPart(pivots.bodyPivot, new THREE.CylinderGeometry(0.042, 0.042, 0.04, 6), mats.coreMat, root, {
    pos: [0, 0.39, -0.14], rot: [Math.PI / 2, 0, 0], contour: false,
  });

  // Compact beveled tactical helmet with monocle visor
  pivots.headPivot.position.set(0, 0.56, -0.02);
  pivots.bodyPivot.add(pivots.headPivot);
  buildTacticalHelmet(pivots.headPivot, root, mats, showContours, {
    width: 0.25, height: 0.20, depth: 0.29, visorW: 0.18, visorH: 0.05, monocle: true, earPods: true,
  });

  // Agile armored legs + mech boots
  for (const [side, key] of [[-1, 'leftLegPivot'], [1, 'rightLegPivot']]) {
    const legPivot = pivots[key];
    legPivot.position.set(side * 0.13, 0.70, 0);
    root.add(legPivot);
    buildHumanoidLeg(legPivot, root, mats, showContours, {
      side,
      thighW: 0.14, thighH: 0.31, thighD: 0.16,
      shinW: 0.12, shinH: 0.31, shinD: 0.14,
      bootW: 0.17, bootH: 0.09, bootD: 0.26,
    });
  }

  // Arms + compact pauldrons + visible armored hands + multi-part SNIPER_RIFLE
  for (const [side, key] of [[-1, 'leftArmPivot'], [1, 'rightArmPivot']]) {
    const armPivot = pivots[key];
    armPivot.position.set(side * 0.27, 0.48, 0);
    pivots.bodyPivot.add(armPivot);
    addJointBall(armPivot, 0.058, [0, 0, 0], root);
    buildMultiLayerPauldron(armPivot, root, mats, showContours, {
      side, w: 0.13, h: 0.11, d: 0.18, offset: [side * 0.02, 0.02, 0],
    });
    addPart(armPivot, createChamferedBoxGeometry(0.10, 0.18, 0.11, 0.015), mats.armorMat, root, {
      pos: [0, -0.10, -0.02], rot: [0.35, 0, 0], showContours,
    });
    addJointBall(armPivot, 0.048, [0, -0.19, -0.06], root);
    addPart(armPivot, createChamferedBoxGeometry(0.095, 0.18, 0.105, 0.015), mats.armorMat, root, {
      pos: [0, -0.26, -0.11], rot: [0.68, side * -0.15, 0], showContours,
    });
    buildArmoredHand(armPivot, root, mats, showContours, {
      pos: [side * -0.02, -0.31, -0.18], rot: [0.68, side * -0.15, 0], scale: 0.92, side,
    });
  }

  pivots.barrelPivot.position.set(-0.04, -0.30, -0.20);
  pivots.rightArmPivot.add(pivots.barrelPivot);
  pivots.barrelPivot.add(buildWeaponMesh('SNIPER_RIFLE', root, mats, showContours));

  return root;
}

/**
 * 10. JUGGERNAUT: Colossal heavy siege mech with broad V-shaped multi-layer chest armor,
 * recessed tactical siege helmet, giant layered pauldrons with top pods, twin rotary miniguns,
 * armored wrist/hand mounts, thick legs & wide heavy mech boots.
 */
function buildJuggernautUnit(mats, showContours) {
  const root = createBaseUnitGroup('juggernaut', mats);
  const { pivots, meta } = root.userData;
  meta.veteranMountPos = [0, 2.38, 0];

  pivots.bodyPivot.position.set(0, 0.96, 0);
  root.add(pivots.bodyPivot);

  // Heavy pelvis & broad V-shaped multi-layer siege chest
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.76, 0.24, 0.52, 0.03), mats.frameMat, root, {
    pos: [0, 0.12, 0], showContours,
  });
  addPart(pivots.bodyPivot, createTaperedVBoxGeometry(1.18, 0.74, 0.86, 0.66, 0.035), mats.armorMat, root, {
    pos: [0, 0.60, 0], outline: true, showContours,
  });
  // Overlapping angled chest armor plates + collar cowling + reactor core
  for (const side of [-1, 1]) {
    addPart(pivots.bodyPivot, createWedgeGeometry(0.46, 0.42, 0.20, 0.54, 0.03), mats.vestMat, root, {
      pos: [side * 0.29, 0.68, -0.34], rot: [0, side * 0.16, 0], outline: true, showContours,
    });
    // Glowing chest vent slats
    addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.16, 0.055, 0.04), mats.coreMat, root, {
      pos: [side * 0.28, 0.56, -0.44], contour: false,
    });
  }
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.62, 0.16, 0.46, 0.025), mats.frameMat, root, {
    pos: [0, 1.04, 0.02], showContours,
  });
  addPart(pivots.bodyPivot, new THREE.CylinderGeometry(0.12, 0.12, 0.06, 8), mats.coreMat, root, {
    pos: [0, 0.66, -0.40], rot: [Math.PI / 2, 0, 0], contour: false,
  });
  // Heavy dorsal reactor pack
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.76, 0.62, 0.30, 0.03), mats.frameMat, root, {
    pos: [0, 0.64, 0.42], outline: true, showContours,
  });

  // Armored recessed tactical siege helmet
  pivots.headPivot.position.set(0, 1.06, -0.06);
  pivots.bodyPivot.add(pivots.headPivot);
  buildTacticalHelmet(pivots.headPivot, root, mats, showContours, {
    width: 0.40, height: 0.26, depth: 0.40, visorW: 0.30, visorH: 0.075, antenna: false, earPods: true,
  });

  // Colossal muscular armored legs + knee plates + wide heavy mech boots
  for (const [side, key] of [[-1, 'leftLegPivot'], [1, 'rightLegPivot']]) {
    const legPivot = pivots[key];
    legPivot.position.set(side * 0.36, 0.96, 0);
    root.add(legPivot);
    buildHumanoidLeg(legPivot, root, mats, showContours, {
      side,
      thighW: 0.34, thighH: 0.42, thighD: 0.36,
      shinW: 0.30, shinH: 0.42, shinD: 0.34,
      bootW: 0.42, bootH: 0.16, bootD: 0.50,
    });
  }

  // Left & Right giant layered pauldrons + shoulder pods + twin rotary miniguns
  for (const [side, key] of [[-1, 'leftArmPivot'], [1, 'rightArmPivot']]) {
    const armPivot = pivots[key];
    armPivot.position.set(side * 0.72, 0.84, 0);
    pivots.bodyPivot.add(armPivot);
    addJointBall(armPivot, 0.145, [0, 0, 0], root);
    buildMultiLayerPauldron(armPivot, root, mats, showContours, {
      side, w: 0.40, h: 0.32, d: 0.54, offset: [side * 0.06, 0.08, 0],
    });
    // Shoulder vent/missile pod on top of pauldron
    addPart(armPivot, createChamferedBoxGeometry(0.18, 0.14, 0.24, 0.02), mats.frameMat, root, {
      pos: [side * 0.04, 0.28, 0.02], showContours,
    });
    addPart(armPivot, new THREE.BoxGeometry(0.10, 0.06, 0.04), mats.visorMat, root, {
      pos: [side * 0.04, 0.28, -0.105], contour: false,
    });
    // Upper arm + elbow + armored wrist/hand mount
    addPart(armPivot, createChamferedBoxGeometry(0.24, 0.26, 0.24, 0.025), mats.armorMat, root, {
      pos: [side * 0.06, -0.14, -0.02], showContours,
    });
    addJointBall(armPivot, 0.11, [side * 0.08, -0.28, -0.06], root);
    buildArmoredHand(armPivot, root, mats, showContours, {
      pos: [side * 0.08, -0.36, -0.14], rot: [0.4, 0, 0], scale: 1.5, side,
    });
  }

  // Left arm: rotating 6-barrel MINIGUN (`minigunBarrelPivotLeft`) + ammo drum + left muzzle anchor
  const leftBarrelPivot = createPivotGroup('leftBarrelPivot', -0.08, -0.38, -0.34);
  pivots.leftArmPivot.add(leftBarrelPivot);
  pivots.leftBarrelPivot = leftBarrelPivot;
  addPart(leftBarrelPivot, createChamferedBoxGeometry(0.26, 0.26, 0.38, 0.025), mats.weaponMat, root, {
    pos: [0, 0, 0], outline: true, showContours,
  });
  addPart(leftBarrelPivot, new THREE.CylinderGeometry(0.11, 0.11, 0.24, 8), mats.frameMat, root, {
    pos: [-0.15, -0.06, 0.02], rot: [0, 0, Math.PI / 2], contour: false,
  });
  const minigunSpinLeft = createPivotGroup('minigunBarrelPivotLeft', 0, 0, -0.46);
  leftBarrelPivot.add(minigunSpinLeft);
  pivots.minigunBarrelPivotLeft = minigunSpinLeft;
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    addPart(minigunSpinLeft, new THREE.CylinderGeometry(0.024, 0.024, 0.70, 6), mats.weaponMat, root, {
      pos: [Math.cos(a) * 0.08, Math.sin(a) * 0.08, 0], rot: [Math.PI / 2, 0, 0], contour: false,
    });
  }
  addPart(minigunSpinLeft, new THREE.CylinderGeometry(0.11, 0.11, 0.06, 8), mats.frameMat, root, {
    pos: [0, 0, -0.22], rot: [Math.PI / 2, 0, 0], contour: false, outline: true, showContours,
  });
  addMuzzleAnchor(minigunSpinLeft, root, 0, 0, -0.36, 'muzzle_juggernaut_L');

  // Right arm: rotating 6-barrel MINIGUN (`minigunBarrelPivot`) + ammo drum + right muzzle anchor (added last for default barrelSide=1)
  pivots.barrelPivot.position.set(0.08, -0.38, -0.34);
  pivots.rightArmPivot.add(pivots.barrelPivot);
  addPart(pivots.barrelPivot, createChamferedBoxGeometry(0.26, 0.26, 0.38, 0.025), mats.weaponMat, root, {
    pos: [0, 0, 0], outline: true, showContours,
  });
  addPart(pivots.barrelPivot, new THREE.CylinderGeometry(0.11, 0.11, 0.24, 8), mats.frameMat, root, {
    pos: [0.15, -0.06, 0.02], rot: [0, 0, Math.PI / 2], contour: false,
  });

  const minigunSpin = createPivotGroup('minigunBarrelPivot', 0, 0, -0.46);
  pivots.barrelPivot.add(minigunSpin);
  pivots.minigunBarrelPivot = minigunSpin;
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    addPart(minigunSpin, new THREE.CylinderGeometry(0.024, 0.024, 0.70, 6), mats.weaponMat, root, {
      pos: [Math.cos(a) * 0.08, Math.sin(a) * 0.08, 0], rot: [Math.PI / 2, 0, 0], contour: false,
    });
  }
  addPart(minigunSpin, new THREE.CylinderGeometry(0.11, 0.11, 0.06, 8), mats.frameMat, root, {
    pos: [0, 0, -0.22], rot: [Math.PI / 2, 0, 0], contour: false, outline: true, showContours,
  });
  addMuzzleAnchor(minigunSpin, root, 0, 0, -0.36, 'muzzle_juggernaut_R');
  pivots.minigunBarrelPivots = [minigunSpinLeft, minigunSpin];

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

  // Flat wedge hull + side tracks (12 animated cleats/side) + narrow team flank stripes + core eye
  addPart(pivots.bodyPivot, createWedgeGeometry(0.76, 0.34, 1.06, 0.56, 0.03), mats.armorMat, root, {
    pos: [0, 0.18, 0.05], outline: true, showContours,
  });
  const moleCleatGeo = createChamferedBoxGeometry(0.195, 0.03, 0.075, 0.005);
  root.userData.ownedGeometries.push(moleCleatGeo);
  const MOLE_CLEAT_COUNT = 12;
  const moleTrackCfg = {
    xLeft: -0.44,
    xRight: 0.44,
    zHalf: 0.36,
    r: 0.127,
    yCenter: 0.12,
    zCenter: 0.05,
    trackHalfW: 0.44,
    housingRadius: 0.12,
    cleatHalfThick: 0.015,
  };
  for (const side of [-1, 1]) {
    const trackMesh = addPart(pivots.bodyPivot, createRoundedTrackHousingGeometry(0.18, 0.36, 0.12, 0.015), mats.frameMat, root, {
      pos: [side * 0.44, 0.12, 0.05], outline: true, showContours,
    });
    trackMesh.name = 'tw_track_housing';
    trackMesh.userData.isRoundedTrackHousing = true;
    addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.035, 0.045, 0.64), mats.accentMat, root, {
      pos: [side * 0.535, 0.12, 0.05], contour: false,
    });
    const trackArr = side < 0 ? pivots.trackLinksLeft : pivots.trackLinksRight;
    for (let t = 0; t < MOLE_CLEAT_COUNT; t += 1) {
      const cleat = new THREE.Mesh(moleCleatGeo, mats.weaponMat);
      cleat.position.set(side * 0.44, 0.247, 0.05);
      pivots.bodyPivot.add(cleat);
      trackArr.push(cleat);
    }
  }
  pivots.trackConfig = moleTrackCfg;
  updateTankTrackCleats(pivots.trackLinksLeft, 0, {
    xPos: moleTrackCfg.xLeft, zHalf: moleTrackCfg.zHalf, r: moleTrackCfg.r, yCenter: moleTrackCfg.yCenter, zCenter: moleTrackCfg.zCenter,
  });
  updateTankTrackCleats(pivots.trackLinksRight, 0, {
    xPos: moleTrackCfg.xRight, zHalf: moleTrackCfg.zHalf, r: moleTrackCfg.r, yCenter: moleTrackCfg.yCenter, zCenter: moleTrackCfg.zCenter,
  });
  addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.28, 0.06, 0.05), mats.visorMat, root, {
    pos: [0, 0.34, -0.32], contour: false,
  });

  // Stationary drill socket & stepped mounting flange deeply seated into the wedge chassis
  addPart(pivots.bodyPivot, new THREE.CylinderGeometry(0.225, 0.235, 0.26, 8), mats.frameMat, root, {
    pos: [0, 0.18, -0.35], rot: [Math.PI / 2, 0, 0], contour: false,
  });
  const drillFlange = addPart(pivots.bodyPivot, new THREE.CylinderGeometry(0.255, 0.255, 0.07, 10), mats.armorHighlightMat, root, {
    pos: [0, 0.18, -0.465], rot: [Math.PI / 2, 0, 0], outline: true, showContours,
  });
  drillFlange.name = 'tw_mole_drill_flange';

  // Large conical rotating front drill head (anthracite) with overlapping drive coupling ring
  const drillPivot = createPivotGroup('drillPivot', 0, 0.18, -0.49);
  pivots.bodyPivot.add(drillPivot);
  pivots.drillPivot = drillPivot;
  addPart(drillPivot, new THREE.CylinderGeometry(0.245, 0.25, 0.07, 10), mats.frameMat, root, {
    pos: [0, 0, -0.02], rot: [Math.PI / 2, 0, 0], contour: false,
  });
  const drillCone = addPart(drillPivot, new THREE.ConeGeometry(0.24, 0.60, 8), mats.weaponMat, root, {
    pos: [0, 0, -0.32], rot: [-Math.PI / 2, 0, 0], outline: true, showContours,
  });
  drillCone.name = 'tw_mole_drill_cone';
  addPart(drillPivot, new THREE.TorusGeometry(0.21, 0.025, 6, 8), mats.frameMat, root, {
    pos: [0, 0, -0.10], contour: false,
  });
  addPart(drillPivot, new THREE.TorusGeometry(0.135, 0.022, 6, 8), mats.frameMat, root, {
    pos: [0, 0, -0.32], contour: false,
  });
  addMuzzleAnchor(drillPivot, root, 0, 0, -0.62, 'muzzle_mole_sapper');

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
function buildSpotterDroneUnit(mats, showContours, { hideSearchlightCone = false } = {}) {
  const root = createBaseUnitGroup('spotter_drone', mats);
  const { pivots, meta } = root.userData;
  meta.isDrone = true;
  meta.hoverHeight = ELEVATION_EXCEPTIONS.spotter_drone;
  meta.veteranMountPos = [0, 0.42, 0];

  pivots.bodyPivot.position.set(0, 0, 0);
  root.add(pivots.bodyPivot);

  // Sculpted central fuselage & beveled top cowling + narrow team trim
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.42, 0.14, 0.56, 0.025), mats.armorMat, root, {
    pos: [0, 0.02, 0], outline: true, showContours,
  });
  addPart(pivots.bodyPivot, createWedgeGeometry(0.32, 0.12, 0.42, 0.58, 0.02), mats.armorHighlightMat, root, {
    pos: [0, 0.12, 0.02], outline: true, showContours,
  });
  addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.28, 0.035, 0.04), mats.accentMat, root, {
    pos: [0, 0.06, -0.285], contour: false,
  });
  // Twin landing skids
  for (const side of [-1, 1]) {
    addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.035, 0.035, 0.46, 0.008), mats.frameMat, root, {
      pos: [side * 0.22, -0.18, 0], contour: false,
    });
  }

  // 4 arms + shrouded ducted-fan rotors + emissive thruster hubs
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const px = sx * 0.46;
    const pz = sz * 0.46;
    addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.075, 0.055, 0.58, 0.01), mats.frameMat, root, {
      pos: [px * 0.5, 0.02, pz * 0.5], rot: [0, Math.atan2(px, pz), 0], contour: false,
    });
    // Shroud ring
    addPart(pivots.bodyPivot, new THREE.TorusGeometry(0.21, 0.032, 6, 12), mats.armorMat, root, {
      pos: [px, 0.03, pz], rot: [Math.PI / 2, 0, 0], contour: false, outline: true, showContours,
    });
    // Downward emissive drone thruster glow
    addPart(pivots.bodyPivot, new THREE.CylinderGeometry(0.055, 0.04, 0.04, 6), mats.coreMat, root, {
      pos: [px, -0.02, pz], contour: false,
    });
    const rotorPivot = createPivotGroup(`rotor_${sx}_${sz}`, px, 0.04, pz);
    pivots.bodyPivot.add(rotorPivot);
    addPart(rotorPivot, new THREE.BoxGeometry(0.35, 0.02, 0.05), mats.visorMat, root, { contour: false });
    addPart(rotorPivot, new THREE.BoxGeometry(0.05, 0.02, 0.35), mats.visorMat, root, { contour: false });
    pivots.rotorPivots.push(rotorPivot);
  }

  // Underslung gimbaled camera/laser pod + faint searchlight cone
  pivots.headPivot.position.set(0, -0.14, -0.08);
  pivots.bodyPivot.add(pivots.headPivot);
  addPart(pivots.headPivot, new THREE.SphereGeometry(0.11, 8, 6), mats.weaponMat, root, {
    outline: true, showContours,
  });
  addPart(pivots.headPivot, new THREE.SphereGeometry(0.055, 6, 6), mats.visorMat, root, {
    pos: [0, -0.02, -0.09], contour: false,
  });
  addMuzzleAnchor(pivots.headPivot, root, 0, -0.02, -0.14, 'muzzle_spotter_drone');
  if (!hideSearchlightCone) {
    const coneMat = new THREE.MeshBasicMaterial({
      color: mats.coreMat.color,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    root.userData.ownedMaterials.push(coneMat);
    const coneMesh = addPart(pivots.headPivot, new THREE.ConeGeometry(0.95, 3.6, 10, 1, true), coneMat, root, {
      pos: [0, -1.85, -0.28], rot: [0.16, 0, 0], contour: false,
    });
    coneMesh.name = 'tw_searchlight_cone';
    coneMesh.userData.isSearchlightCone = true;
  }

  return root;
}

/**
 * 13. INTERCEPTOR_DRONE: Sleek arrow-shaped interceptor gunship (hover y = 4.0m) with
 * layered fuselage, glowing canopy, 2 side thruster nacelles, V-tail, and twin multi-part cannons.
 */
function buildInterceptorDroneUnit(mats, showContours) {
  const root = createBaseUnitGroup('interceptor_drone', mats);
  const { pivots, meta } = root.userData;
  meta.isDrone = true;
  meta.hoverHeight = ELEVATION_EXCEPTIONS.interceptor_drone;
  meta.veteranMountPos = [0, 0.36, 0];

  pivots.bodyPivot.position.set(0, 0, 0);
  root.add(pivots.bodyPivot);

  // Sleek layered arrow fuselage + glowing canopy visor
  addPart(pivots.bodyPivot, createWedgeGeometry(0.38, 0.18, 1.14, 0.32, 0.03), mats.armorMat, root, {
    pos: [0, 0, 0], outline: true, showContours,
  });
  addPart(pivots.bodyPivot, createWedgeGeometry(0.24, 0.11, 0.68, 0.45, 0.02), mats.armorHighlightMat, root, {
    pos: [0, 0.10, 0.08], showContours,
  });
  addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.18, 0.055, 0.22), mats.visorMat, root, {
    pos: [0, 0.09, -0.26], contour: false,
  });

  // Swept delta steel wings + narrow team wing-tip stripes + 2 side thruster nacelles + twin cannons
  for (const side of [-1, 1]) {
    addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.58, 0.05, 0.44, 0.01), mats.armorHighlightMat, root, {
      pos: [side * 0.40, -0.02, 0.12], rot: [0, side * -0.35, 0], outline: true, showContours,
    });
    addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.46, 0.03, 0.045), mats.accentMat, root, {
      pos: [side * 0.38, 0.01, -0.04], rot: [0, side * -0.35, 0], contour: false,
    });
    // Side thruster nacelle + emissive exhaust core + spinning turbine
    addPart(pivots.bodyPivot, new THREE.CylinderGeometry(0.11, 0.13, 0.48, 8), mats.frameMat, root, {
      pos: [side * 0.46, -0.02, 0.18], rot: [Math.PI / 2, 0, 0], outline: true, showContours,
    });
    addPart(pivots.bodyPivot, new THREE.CylinderGeometry(0.08, 0.08, 0.04, 8), mats.coreMat, root, {
      pos: [side * 0.46, -0.02, 0.43], rot: [Math.PI / 2, 0, 0], contour: false,
    });
    const rotorPivot = createPivotGroup(`jetFan_${side}`, side * 0.46, 0.06, 0.14);
    pivots.bodyPivot.add(rotorPivot);
    addPart(rotorPivot, new THREE.BoxGeometry(0.24, 0.02, 0.04), mats.visorMat, root, { contour: false });
    pivots.rotorPivots.push(rotorPivot);

    // V-tail stabilizer
    addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.05, 0.28, 0.26, 0.01), mats.armorMat, root, {
      pos: [side * 0.20, 0.14, 0.44], rot: [0, 0, side * -0.45], outline: true, showContours,
    });
    // Twin multi-part chin autocannons (pod + barrel)
    addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.065, 0.065, 0.22, 0.01), mats.frameMat, root, {
      pos: [side * 0.14, -0.07, -0.38], showContours,
    });
    addPart(pivots.bodyPivot, new THREE.CylinderGeometry(0.02, 0.022, 0.34, 6), mats.weaponMat, root, {
      pos: [side * 0.14, -0.07, -0.62], rot: [Math.PI / 2, 0, 0], contour: false, outline: true, showContours,
    });
    addMuzzleAnchor(pivots.bodyPivot, root, side * 0.14, -0.07, -0.79, `muzzle_interceptor_${side > 0 ? 'R' : 'L'}`);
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
  addMuzzleAnchor(pivots.bodyPivot, root, 0, 0.12, -0.63, 'muzzle_cargo_drone');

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

  // Armored steel hull + sloped front cab + side armor panels + rear comms bay
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(1.14, 0.54, 1.92, 0.03), mats.armorMat, root, {
    pos: [0, 0.30, 0], outline: true, showContours,
  });
  addPart(pivots.bodyPivot, createWedgeGeometry(1.06, 0.36, 0.64, 0.42, 0.03), mats.armorHighlightMat, root, {
    pos: [0, 0.56, -0.64], outline: true, showContours,
  });
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(1.04, 0.16, 1.06, 0.02), mats.armorHighlightMat, root, {
    pos: [0, 0.62, 0.34], showContours,
  });
  // Front bumper + glowing headlights + flank stripes + rear antennae
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(1.16, 0.14, 0.16, 0.02), mats.frameMat, root, {
    pos: [0, 0.14, -0.96], showContours,
  });
  for (const side of [-1, 1]) {
    addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.16, 0.06, 0.04), mats.visorMat, root, {
      pos: [side * 0.38, 0.24, -0.98], contour: false,
    });
    addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.08, 0.32, 1.44, 0.015), mats.armorHighlightMat, root, {
      pos: [side * 0.59, 0.36, 0.08], showContours,
    });
    addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.04, 0.06, 1.38), mats.accentMat, root, {
      pos: [side * 0.635, 0.42, 0.08], contour: false,
    });
    addPart(pivots.bodyPivot, new THREE.CylinderGeometry(0.012, 0.016, 0.48, 5), mats.frameMat, root, {
      pos: [side * 0.42, 0.92, 0.78], contour: false,
    });
  }
  addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.84, 0.16, 0.06), mats.visorMat, root, {
    pos: [0, 0.60, -0.92], rot: [-0.36, 0, 0], contour: false,
  });
  addMuzzleAnchor(pivots.bodyPivot, root, 0, 0.36, -1.02, 'muzzle_awacs_rover');

  // Rooftop 360° rotating circular AWACS radar dish
  pivots.turretPivot.position.set(0, 0.72, 0.10);
  pivots.bodyPivot.add(pivots.turretPivot);
  addPart(pivots.turretPivot, new THREE.CylinderGeometry(0.16, 0.24, 0.30, 8), mats.frameMat, root, {
    pos: [0, 0.15, 0], outline: true, showContours,
  });
  const radarDish = createPivotGroup('radarDishPivot', 0, 0.36, 0);
  pivots.turretPivot.add(radarDish);
  pivots.radarDishPivot = radarDish;
  addPart(radarDish, new THREE.CylinderGeometry(0.66, 0.54, 0.12, 14), mats.armorHighlightMat, root, {
    pos: [0, 0, 0], rot: [-0.14, 0, 0], outline: true, showContours,
  });
  addPart(radarDish, new THREE.CylinderGeometry(0.28, 0.34, 0.14, 10), mats.frameMat, root, {
    pos: [0, 0.06, 0], rot: [-0.14, 0, 0], showContours,
  });
  addPart(radarDish, new THREE.CylinderGeometry(0.68, 0.68, 0.035, 14), mats.accentMat, root, {
    pos: [0, 0.02, 0], rot: [-0.14, 0, 0], contour: false,
  });
  addPart(radarDish, new THREE.BoxGeometry(0.12, 0.10, 0.24), mats.visorMat, root, {
    pos: [0, 0.12, -0.22], contour: false,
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

  // 6x6 wheels with hubcaps & double comic outline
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
      addPart(wPivot, new THREE.CylinderGeometry(0.14, 0.14, 0.24, 8), mats.armorHighlightMat, root, {
        rot: [0, 0, Math.PI / 2], contour: false,
      });
      addPart(wPivot, new THREE.BoxGeometry(0.25, 0.06, 0.44), mats.accentMat, root, {
        contour: false,
      });
      pivots.wheelPivots.push(wPivot);
      if (side < 0) pivots.leftWheelPivots.push(wPivot);
      else pivots.rightWheelPivots.push(wPivot);
    }
  }

  return root;
}

/**
 * 16. HEAVY_MORTAR_WALKER: 4-legged spider artillery walker with layered chassis skirts,
 * multi-layer beveled turret, heavy mortar with recoil cylinder, and 4 articulated anchor legs.
 */
function buildHeavyMortarWalkerUnit(mats, showContours) {
  const root = createBaseUnitGroup('heavy_mortar_walker', mats);
  const { pivots, meta } = root.userData;
  meta.hasIndependentTurret = true;
  meta.veteranMountPos = [0, 1.85, 0];

  pivots.bodyPivot.position.set(0, 0.86, 0);
  root.add(pivots.bodyPivot);

  // Octagonal spider chassis hub + upper armor collar + glowing chassis vents
  addPart(pivots.bodyPivot, new THREE.CylinderGeometry(0.74, 0.84, 0.36, 8), mats.armorMat, root, {
    pos: [0, 0.16, 0], outline: true, showContours,
  });
  addPart(pivots.bodyPivot, new THREE.CylinderGeometry(0.58, 0.68, 0.14, 8), mats.frameMat, root, {
    pos: [0, 0.36, 0], showContours,
  });
  for (const side of [-1, 1]) {
    addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.14, 0.10, 0.05), mats.coreMat, root, {
      pos: [side * 0.32, 0.18, -0.76], contour: false,
    });
  }

  // Multi-layer rotatable artillery turret + narrow team flank stripes
  pivots.turretPivot.position.set(0, 0.44, 0);
  pivots.bodyPivot.add(pivots.turretPivot);
  addPart(pivots.turretPivot, createChamferedBoxGeometry(0.92, 0.44, 1.08, 0.03), mats.armorHighlightMat, root, {
    pos: [0, 0.22, 0.06], outline: true, showContours,
  });
  for (const side of [-1, 1]) {
    addPart(pivots.turretPivot, createWedgeGeometry(0.20, 0.34, 0.88, 0.62, 0.025), mats.armorMat, root, {
      pos: [side * 0.50, 0.20, 0.06], rot: [0, 0, side * -0.18], showContours,
    });
    addPart(pivots.turretPivot, new THREE.BoxGeometry(0.04, 0.065, 0.82), mats.accentMat, root, {
      pos: [side * 0.56, 0.28, 0.06], contour: false,
    });
  }
  addPart(pivots.turretPivot, createChamferedBoxGeometry(0.80, 0.14, 0.26, 0.02), mats.frameMat, root, {
    pos: [0, 0.46, 0.22], showContours,
  });
  addPart(pivots.turretPivot, new THREE.BoxGeometry(0.46, 0.09, 0.06), mats.visorMat, root, {
    pos: [0, 0.30, -0.50], contour: false,
  });

  // Heavy long mortar cannon + recoil cylinder + muzzle collar
  pivots.barrelPivot.position.set(0, 0.38, -0.32);
  pivots.barrelPivot.rotation.x = 0.48;
  pivots.turretPivot.add(pivots.barrelPivot);
  addPart(pivots.barrelPivot, createChamferedBoxGeometry(0.32, 0.26, 0.46, 0.02), mats.frameMat, root, {
    pos: [0, 0, -0.16], showContours,
  });
  addPart(pivots.barrelPivot, new THREE.CylinderGeometry(0.14, 0.18, 1.62, 10), mats.weaponMat, root, {
    pos: [0, 0, -0.76], rot: [Math.PI / 2, 0, 0], outline: true, showContours,
  });
  // Top hydraulic recoil cylinder
  addPart(pivots.barrelPivot, new THREE.CylinderGeometry(0.065, 0.065, 0.92, 8), mats.frameMat, root, {
    pos: [0, 0.18, -0.48], rot: [Math.PI / 2, 0, 0], showContours,
  });
  addPart(pivots.barrelPivot, new THREE.CylinderGeometry(0.20, 0.20, 0.14, 10), mats.frameMat, root, {
    pos: [0, 0, -1.54], rot: [Math.PI / 2, 0, 0], outline: true, showContours,
  });
  addHollowBarrelBore(pivots.barrelPivot, root, {
    radius: 0.115,
    depth: 0.45,
    pos: [0, 0, -1.60],
    radialSegments: 10,
    name: 'tw_bore_heavy_mortar_walker',
  });
  addMuzzleAnchor(pivots.barrelPivot, root, 0, 0, -1.61, 'muzzle_heavy_mortar_walker');

  // 4 heavy articulated spider anchor legs (hip-yaw + thigh + knee + shin + level footPivot, tightened inside r=1.20)
  const walkerThighLen = 0.46;
  const walkerShinLen = 0.80;
  const walkerBaseHipY = 0.80;
  const corners = [
    [-1, -1, Math.PI * 0.25, 0],
    [1, -1, -Math.PI * 0.25, Math.PI],
    [-1, 1, Math.PI * 0.75, Math.PI * 0.5],
    [1, 1, -Math.PI * 0.75, Math.PI * 1.5],
  ];
  for (let i = 0; i < corners.length; i += 1) {
    const [sx, sz, angleY, phaseOff] = corners[i];
    const hipYawPivot = createPivotGroup(`walkerHipYaw_${i}`, sx * 0.48, walkerBaseHipY, sz * 0.48);
    hipYawPivot.rotation.y = angleY;
    root.add(hipYawPivot);
    addJointCylinder(hipYawPivot, 0.11, 0.24, [0, 0, 0], root);

    const legPivot = createPivotGroup(`walkerLeg_${i}`, 0, 0, 0);
    hipYawPivot.add(legPivot);
    addPart(legPivot, createChamferedBoxGeometry(0.22, 0.20, walkerThighLen + 0.05, 0.024), mats.armorHighlightMat, root, {
      pos: [0, 0, -walkerThighLen * 0.5], outline: true, showContours,
    });

    const kneePivot = createPivotGroup(`walkerKnee_${i}`, 0, 0, -walkerThighLen);
    legPivot.add(kneePivot);
    addJointCylinder(kneePivot, 0.09, 0.22, [0, 0, 0], root);
    const shinMeshH = walkerShinLen - 0.09;
    addPart(kneePivot, createChamferedBoxGeometry(0.19, shinMeshH, 0.21, 0.024), mats.armorMat, root, {
      pos: [0, -shinMeshH * 0.5, 0], outline: true, showContours,
    });
    // Heavy anchor spade foot attached to ankle footPivot so bottom sits exactly at y = 0
    const footPivot = createPivotGroup(`walkerFoot_${i}`, 0, -walkerShinLen, 0);
    kneePivot.add(footPivot);
    addPart(footPivot, createChamferedBoxGeometry(0.30, 0.12, 0.34, 0.02), mats.frameMat, root, {
      pos: [0, 0.06, -0.06], outline: true, showContours,
    });
    pivots.spiderLegPivots.push({
      hipYawPivot,
      pivot: legPivot,
      kneePivot,
      footPivot,
      baseYaw: angleY,
      baseHipY: walkerBaseHipY,
      thighLen: walkerThighLen,
      shinLen: walkerShinLen,
      side: sx,
      phaseOff,
      isWalkerAnchor: true,
    });
  }

  return root;
}

/**
 * 17. LIGHT_APC: Sleek 8x8 armored personnel carrier with sharp wedge glacis bow,
 * layered side armor, multi-plate beveled turret with AUTO_CANNON, optic, and 8 outlined wheels.
 */
function buildLightApcUnit(mats, showContours) {
  const root = createBaseUnitGroup('light_apc', mats);
  const { pivots, meta } = root.userData;
  meta.hasIndependentTurret = true;
  meta.veteranMountPos = [0, 1.52, 0];

  pivots.bodyPivot.name = 'chassis';
  pivots.bodyPivot.position.set(0, 0.36, 0);
  root.add(pivots.bodyPivot);

  // Steel hull + sharp sloped wedge glacis + layered side skirts & narrow flank stripes
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(1.22, 0.52, 2.22, 0.03), mats.armorMat, root, {
    pos: [0, 0.28, 0.06], outline: true, showContours,
  });
  addPart(pivots.bodyPivot, createWedgeGeometry(1.18, 0.44, 0.68, 0.32, 0.03), mats.armorHighlightMat, root, {
    pos: [0, 0.27, -1.18], outline: true, showContours,
  });
  for (const side of [-1, 1]) {
    addPart(pivots.bodyPivot, createChamferedBoxGeometry(0.09, 0.28, 1.88, 0.015), mats.armorHighlightMat, root, {
      pos: [side * 0.63, 0.36, 0.06], showContours,
    });
    addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.04, 0.055, 1.64), mats.accentMat, root, {
      pos: [side * 0.68, 0.40, 0.08], contour: false,
    });
    addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.14, 0.06, 0.04), mats.visorMat, root, {
      pos: [side * 0.40, 0.28, -1.42], contour: false,
    });
  }
  addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.68, 0.10, 0.05), mats.visorMat, root, {
    pos: [0, 0.46, -1.08], contour: false,
  });

  // Low-profile multi-layer beveled turret + AUTO_CANNON + optic + smoke launchers
  pivots.turretPivot.name = 'turret';
  pivots.turretPivot.position.set(0, 0.60, -0.10);
  pivots.bodyPivot.add(pivots.turretPivot);
  addPart(pivots.turretPivot, createWedgeGeometry(0.76, 0.32, 0.88, 0.65, 0.03), mats.armorHighlightMat, root, {
    pos: [0, 0.16, 0], outline: true, showContours,
  });
  for (const side of [-1, 1]) {
    addPart(pivots.turretPivot, createWedgeGeometry(0.14, 0.24, 0.68, 0.60, 0.02), mats.armorMat, root, {
      pos: [side * 0.40, 0.15, 0.02], rot: [0, 0, side * -0.20], showContours,
    });
    addPart(pivots.turretPivot, new THREE.BoxGeometry(0.04, 0.055, 0.56), mats.accentMat, root, {
      pos: [side * 0.45, 0.20, 0], contour: false,
    });
    for (let s = 0; s < 3; s += 1) {
      addPart(pivots.turretPivot, new THREE.CylinderGeometry(0.035, 0.035, 0.18, 6), mats.frameMat, root, {
        pos: [side * 0.46, 0.22, -0.14 + s * 0.12], rot: [0.45, 0, side * -0.4], contour: false,
      });
    }
  }
  // Commander sight optic on turret roof
  addPart(pivots.turretPivot, createChamferedBoxGeometry(0.18, 0.12, 0.20, 0.015), mats.frameMat, root, {
    pos: [0.18, 0.36, -0.06], showContours,
  });

  // Multi-part AUTO_CANNON (mantlet + shroud + barrel + muzzle)
  pivots.barrelPivot.position.set(0, 0.18, -0.44);
  pivots.turretPivot.add(pivots.barrelPivot);
  addPart(pivots.barrelPivot, createChamferedBoxGeometry(0.18, 0.16, 0.28, 0.015), mats.frameMat, root, {
    pos: [0, 0, -0.10], showContours,
  });
  addPart(pivots.barrelPivot, new THREE.CylinderGeometry(0.048, 0.06, 1.30, 8), mats.weaponMat, root, {
    pos: [0, 0, -0.66], rot: [Math.PI / 2, 0, 0], outline: true, showContours,
  });
  addPart(pivots.barrelPivot, createChamferedBoxGeometry(0.10, 0.10, 0.14, 0.012), mats.frameMat, root, {
    pos: [0, 0, -1.32], contour: false,
  });
  addHollowBarrelBore(pivots.barrelPivot, root, {
    radius: 0.036,
    depth: 0.38,
    pos: [0, 0, -1.39],
    radialSegments: 8,
    name: 'tw_bore_light_apc',
  });
  addMuzzleAnchor(pivots.barrelPivot, root, 0, 0, -1.39, 'muzzle_light_apc');

  // 8x8 wheels (4 per side) with hubcaps & double comic outline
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
      addPart(wPivot, new THREE.CylinderGeometry(0.14, 0.14, 0.24, 8), mats.armorHighlightMat, root, {
        rot: [0, 0, Math.PI / 2], contour: false,
      });
      addPart(wPivot, new THREE.BoxGeometry(0.25, 0.06, 0.44), mats.accentMat, root, {
        contour: false,
      });
      pivots.wheelPivots.push(wPivot);
      if (side < 0) pivots.leftWheelPivots.push(wPivot);
      else pivots.rightWheelPivots.push(wPivot);
    }
  }

  return root;
}

/**
 * 18. SIEGE_TANK: Heavy main battle tank with wide tracked sponsons, multi-layer sloped glacis,
 * overlapping cheek-armored beveled turret, twin heavy cannons + muzzle brakes + MAG_PULSE_SHIELD.
 */
function buildSiegeTankUnit(mats, showContours) {
  const root = createBaseUnitGroup('siege_tank', mats);
  const { pivots, meta } = root.userData;
  meta.hasIndependentTurret = true;
  meta.veteranMountPos = [0, 1.72, 0];

  // Wide rounded tracked sponsons + armored side skirts + 8 outlined road wheels + 18 flush animated track cleats per side
  const wg = new THREE.CylinderGeometry(0.21, 0.21, 0.48, 8);
  wg.rotateZ(Math.PI / 2);
  root.userData.ownedGeometries.push(wg);
  const cleatGeo = createChamferedBoxGeometry(0.48, 0.045, 0.13, 0.008);
  root.userData.ownedGeometries.push(cleatGeo);
  const TRACK_CLEAT_COUNT = 18;
  const tankTrackCfg = {
    xLeft: -0.88,
    xRight: 0.88,
    zHalf: 0.98,
    r: 0.265,
    yCenter: 0.29,
    zCenter: 0,
    trackHalfW: 0.88,
    housingRadius: 0.25,
    cleatHalfThick: 0.0225,
  };
  for (const side of [-1, 1]) {
    const trackMesh = addPart(root, createRoundedTrackHousingGeometry(0.46, 0.98, 0.25, 0.022), mats.frameMat, root, {
      pos: [side * 0.88, 0.29, 0], outline: true, showContours,
    });
    trackMesh.name = 'tw_track_housing';
    trackMesh.userData.isRoundedTrackHousing = true;
    addPart(root, createChamferedBoxGeometry(0.50, 0.12, 2.12, 0.02), mats.armorMat, root, {
      pos: [side * 0.88, 0.635, 0], showContours,
    });
    // Angled armored side skirt plates
    addPart(root, createWedgeGeometry(0.12, 0.32, 2.26, 0.72, 0.02), mats.armorHighlightMat, root, {
      pos: [side * 1.14, 0.44, 0], showContours,
    });
    addPart(root, new THREE.BoxGeometry(0.04, 0.055, 2.04), mats.accentMat, root, {
      pos: [side * 1.21, 0.52, 0], contour: false,
    });
    for (const zOff of [-0.92, -0.31, 0.31, 0.92]) {
      const wPivot = createPivotGroup(`tankRoadWheel_${side}_${zOff}`, side * 0.88, 0.28, zOff);
      root.add(wPivot);
      const wm = new THREE.Mesh(wg, mats.weaponMat);
      wPivot.add(wm);
      addTacticalContour(wm, root, showContours);
      addInvertedHullOutline(wm, root, showContours);
      addPart(wPivot, new THREE.BoxGeometry(0.50, 0.05, 0.32), mats.accentMat, root, {
        contour: false,
      });
      pivots.wheelPivots.push(wPivot);
      if (side < 0) pivots.leftWheelPivots.push(wPivot);
      else pivots.rightWheelPivots.push(wPivot);
    }
    const trackArr = side < 0 ? pivots.trackLinksLeft : pivots.trackLinksRight;
    for (let t = 0; t < TRACK_CLEAT_COUNT; t += 1) {
      const cleat = new THREE.Mesh(cleatGeo, mats.weaponMat);
      cleat.position.set(side * 0.88, 0.555, 0);
      root.add(cleat);
      trackArr.push(cleat);
    }
  }
  pivots.trackConfig = tankTrackCfg;
  updateTankTrackCleats(pivots.trackLinksLeft, 0, {
    xPos: tankTrackCfg.xLeft, zHalf: tankTrackCfg.zHalf, r: tankTrackCfg.r, yCenter: tankTrackCfg.yCenter, zCenter: tankTrackCfg.zCenter,
  });
  updateTankTrackCleats(pivots.trackLinksRight, 0, {
    xPos: tankTrackCfg.xRight, zHalf: tankTrackCfg.zHalf, r: tankTrackCfg.r, yCenter: tankTrackCfg.yCenter, zCenter: tankTrackCfg.zCenter,
  });

  // Heavy multi-layer sloped tank hull (chassis)
  pivots.bodyPivot.name = 'chassis';
  pivots.bodyPivot.position.set(0, 0.42, 0);
  root.add(pivots.bodyPivot);
  addPart(pivots.bodyPivot, createChamferedBoxGeometry(1.36, 0.52, 2.38, 0.03), mats.armorMat, root, {
    pos: [0, 0.22, 0], outline: true, showContours,
  });
  addPart(pivots.bodyPivot, createWedgeGeometry(1.30, 0.40, 0.62, 0.36, 0.03), mats.armorHighlightMat, root, {
    pos: [0, 0.22, -1.28], outline: true, showContours,
  });
  // Overlapping upper glacis plate + front headlights
  addPart(pivots.bodyPivot, createWedgeGeometry(1.06, 0.18, 0.44, 0.45, 0.02), mats.armorMat, root, {
    pos: [0, 0.36, -1.10], showContours,
  });
  for (const side of [-1, 1]) {
    addPart(pivots.bodyPivot, new THREE.BoxGeometry(0.18, 0.065, 0.05), mats.coreMat, root, {
      pos: [side * 0.48, 0.28, -1.52], contour: false,
    });
  }

  // Multi-layer sloped independent steel turret (pivot centered at turret center)
  pivots.turretPivot.name = 'turret';
  pivots.turretPivot.position.set(0, 0.58, 0);
  pivots.bodyPivot.add(pivots.turretPivot);
  addPart(pivots.turretPivot, createWedgeGeometry(1.18, 0.50, 1.48, 0.66, 0.03), mats.armorHighlightMat, root, {
    pos: [0, 0.25, 0], outline: true, showContours,
  });
  for (const side of [-1, 1]) {
    // Overlapping angled turret cheek armor plates
    addPart(pivots.turretPivot, createWedgeGeometry(0.24, 0.38, 1.12, 0.58, 0.025), mats.armorMat, root, {
      pos: [side * 0.62, 0.22, 0.02], rot: [0, 0, side * -0.22], outline: true, showContours,
    });
    addPart(pivots.turretPivot, new THREE.BoxGeometry(0.045, 0.065, 0.92), mats.accentMat, root, {
      pos: [side * 0.72, 0.26, 0.08], contour: false,
    });
    addPart(pivots.turretPivot, new THREE.CylinderGeometry(0.012, 0.016, 0.46, 5), mats.frameMat, root, {
      pos: [side * 0.42, 0.72, 0.66], contour: false,
    });
  }
  // Turret bustle & commander cupola
  addPart(pivots.turretPivot, createChamferedBoxGeometry(1.04, 0.30, 0.42, 0.025), mats.frameMat, root, {
    pos: [0, 0.28, 0.78], showContours,
  });
  addPart(pivots.turretPivot, new THREE.CylinderGeometry(0.24, 0.28, 0.14, 8), mats.frameMat, root, {
    pos: [0.22, 0.54, 0.14], showContours,
  });
  addPart(pivots.turretPivot, new THREE.BoxGeometry(0.42, 0.08, 0.06), mats.visorMat, root, {
    pos: [-0.18, 0.52, -0.18], contour: false,
  });

  // Twin heavy TANK_CANNON barrels with thermal sleeves & muzzle brakes + coaxial MG
  pivots.barrelPivot.position.set(0, 0.28, -0.66);
  pivots.turretPivot.add(pivots.barrelPivot);
  addPart(pivots.barrelPivot, createChamferedBoxGeometry(0.46, 0.24, 0.34, 0.02), mats.frameMat, root, {
    pos: [0, 0, -0.12], showContours,
  });
  for (const side of [-1, 1]) {
    addPart(pivots.barrelPivot, new THREE.CylinderGeometry(0.078, 0.098, 2.10, 10), mats.weaponMat, root, {
      pos: [side * 0.14, 0, -1.04], rot: [Math.PI / 2, 0, 0], outline: true, showContours,
    });
    addPart(pivots.barrelPivot, createChamferedBoxGeometry(0.20, 0.18, 0.28, 0.02), mats.weaponMat, root, {
      pos: [side * 0.14, 0, -2.08], outline: true, showContours,
    });
    addHollowBarrelBore(pivots.barrelPivot, root, {
      radius: 0.060,
      depth: 0.48,
      pos: [side * 0.14, 0, -2.22],
      radialSegments: 10,
      name: `tw_bore_siege_tank_${side > 0 ? 'R' : 'L'}`,
    });
    addMuzzleAnchor(pivots.barrelPivot, root, side * 0.14, 0, -2.22, `muzzle_siege_tank_${side > 0 ? 'R' : 'L'}`);
  }
  // Coaxial MG
  addPart(pivots.barrelPivot, new THREE.CylinderGeometry(0.025, 0.025, 0.85, 6), mats.weaponMat, root, {
    pos: [0.34, 0.04, -0.44], rot: [Math.PI / 2, 0, 0], contour: false, outline: true, showContours,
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
      group = buildSpotterDroneUnit(mats, showContours, {
        hideSearchlightCone: Boolean(opts.hideSearchlightCone),
      });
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

function solve2BoneIK(L1, L2, targetZ, targetY, kneeSign = 1) {
  const minD = Math.abs(L1 - L2) + 0.02;
  const maxD = L1 + L2 - 0.008;
  const d = Math.max(minD, Math.min(maxD, Math.hypot(targetZ, targetY)));
  const targetAngle = Math.atan2(-targetZ, -targetY);
  const cosA = Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)));
  const alpha = Math.acos(cosA);
  const cosB = Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2)));
  const beta = Math.acos(cosB);
  return {
    thighRotX: targetAngle + kneeSign * alpha,
    kneeRotX: -kneeSign * (Math.PI - beta),
  };
}

function updateTankTrackCleats(cleats, phaseDist, xPosOrCfg) {
  if (!cleats || cleats.length === 0) return;
  const isCfg = xPosOrCfg && typeof xPosOrCfg === 'object';
  const xPos = isCfg ? xPosOrCfg.xPos : xPosOrCfg;
  const zHalf = isCfg ? xPosOrCfg.zHalf : 0.98;
  const r = isCfg ? xPosOrCfg.r : 0.265;
  const yCenter = isCfg ? xPosOrCfg.yCenter : 0.29;
  const zCenter = isCfg ? (xPosOrCfg.zCenter ?? 0) : 0;
  const straightLen = zHalf * 2;
  const arcLen = Math.PI * r;
  const loopLen = straightLen * 2 + arcLen * 2;
  const n = cleats.length;
  for (let i = 0; i < n; i += 1) {
    const s = (((-phaseDist + (i / n) * loopLen) % loopLen) + loopLen) % loopLen;
    let z = 0;
    let y = yCenter;
    let rotX = 0;
    if (s < straightLen) {
      z = -zHalf + s;
      y = yCenter + r;
      rotX = 0;
    } else if (s < straightLen + arcLen) {
      const a = (s - straightLen) / r;
      z = zHalf + Math.sin(a) * r;
      y = yCenter + Math.cos(a) * r;
      rotX = a;
    } else if (s < straightLen * 2 + arcLen) {
      const u = s - (straightLen + arcLen);
      z = zHalf - u;
      y = yCenter - r;
      rotX = Math.PI;
    } else {
      const a = (s - (straightLen * 2 + arcLen)) / r;
      z = -zHalf - Math.sin(a) * r;
      y = yCenter - Math.cos(a) * r;
      rotX = Math.PI + a;
    }
    const c = cleats[i];
    c.position.set(xPos, y, z + zCenter);
    c.rotation.set(rotX, 0, 0);
  }
}

/**
 * Central joint animation system for all 18 unit types.
 */
export function updateUnitAnimation(meshGroup, unitState, dt = 0.016) {
  if (!meshGroup?.userData?.pivots || !unitState) return;
  const { pivots, anim, mats, meta, chassisId } = meshGroup.userData;
  anim.time += dt;

  // 1. Movement / Gait / Wheel & Track Rotation / 2-Bone IK (#10: real delta only)
  const speed = Number.isFinite(unitState.actualSpeed)
    ? Math.max(0, unitState.actualSpeed)
    : (typeof unitState.moveSpeed === 'number'
      ? unitState.moveSpeed
      : (Number.isFinite(unitState.vx) || Number.isFinite(unitState.vz))
        ? Math.hypot(unitState.vx ?? 0, unitState.vz ?? 0)
        : (unitState.isMoving ? (CHASSIS_STATS[unitState.chassisId]?.speed ?? 1.0) : 0));

  let turnVel = 0;
  if (typeof unitState.turnRateVel === 'number') {
    turnVel = unitState.turnRateVel;
  } else if (anim.lastYaw !== null && typeof unitState.yaw === 'number' && dt > 1e-4) {
    let dy = unitState.yaw - anim.lastYaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    turnVel = dy / dt;
  }
  if (typeof unitState.yaw === 'number') anim.lastYaw = unitState.yaw;
  const isTurning = Math.abs(turnVel) > 0.08;

  const movingFactor = speed > 0.08 ? Math.min(1.4, Math.max(0.25, speed)) : 0;
  const turnFactor = isTurning ? Math.min(1.0, Math.abs(turnVel) * 0.45) : 0;
  const activeGaitFactor = (chassisId === 'mortar' || chassisId === 'heavy_mortar_walker')
    ? Math.max(movingFactor, turnFactor * 0.75)
    : movingFactor;

  if (typeof unitState.walkPhase === 'number' && speed > 0.08) {
    anim.walkPhase = unitState.walkPhase;
  } else if (speed > 0.08) {
    const legSample = pivots.bipedLegs?.[0];
    const totalLen = legSample ? (legSample.thighLen + legSample.shinLen) : 0.6;
    const strideLen = Math.min(0.85 * totalLen, 0.30 * totalLen + speed * 0.28);
    const freq = (speed * Math.PI) / Math.max(0.22, strideLen);
    anim.walkPhase += dt * Math.max(3.5, freq);
  } else if ((chassisId === 'mortar' || chassisId === 'heavy_mortar_walker') && isTurning) {
    anim.walkPhase += dt * Math.min(8.5, Math.abs(turnVel) * 3.8);
  }

  const swing = Math.sin(anim.walkPhase) * 0.42 * activeGaitFactor;
  const bob = Math.abs(Math.cos(anim.walkPhase)) * 0.045 * activeGaitFactor;

  // Biped 2-Bone Analytical IK (thigh + knee/shin + level ankle footPivot)
  if (pivots.bipedLegs && pivots.bipedLegs.length >= 2) {
    for (let i = 0; i < pivots.bipedLegs.length; i += 1) {
      const leg = pivots.bipedLegs[i];
      const totalL = leg.thighLen + leg.shinLen;
      const hipY = leg.thighPivot.position.y;
      const soleDrop = leg.soleDrop ?? 0;
      const minReach = Math.abs(leg.thighLen - leg.shinLen) + 0.05;
      const standingH = Math.min(totalL * 0.96, Math.max(minReach, hipY - soleDrop));
      const strideLen = Math.min(0.68 * totalL, 0.24 * totalL + speed * 0.22);
      const phi = anim.walkPhase + (i % 2 === 0 ? 0 : Math.PI);
      const footZ = -Math.sin(phi) * (strideLen * 0.5) * activeGaitFactor;
      const lift = Math.max(0, Math.cos(phi)) * (0.20 * totalL) * activeGaitFactor;
      const footY = -standingH + lift;
      const { thighRotX, kneeRotX } = solve2BoneIK(leg.thighLen, leg.shinLen, footZ, footY, 1);
      leg.thighPivot.rotation.x = thighRotX;
      leg.kneePivot.rotation.x = kneeRotX;
      if (leg.footPivot) {
        leg.footPivot.rotation.x = -(thighRotX + kneeRotX);
      }
    }
  } else if (pivots.leftLegPivot && pivots.rightLegPivot) {
    pivots.leftLegPivot.rotation.x = swing;
    pivots.rightLegPivot.rotation.x = -swing;
  }

  if (pivots.leftArmPivot && pivots.rightArmPivot) {
    pivots.leftArmPivot.rotation.x = -swing * 0.55;
    pivots.rightArmPivot.rotation.x = swing * 0.4;
  }

  // Quadruped (mine_dog), 6-leg spider (leech), and 4-leg mortar walker gait & deploy stance
  const isDeployed = Boolean(unitState.deployed || unitState.stance === 'HALTEN') && !isTurning && movingFactor === 0;
  if (pivots.spiderLegPivots.length > 0) {
    for (const leg of pivots.spiderLegPivots) {
      const phi = anim.walkPhase + leg.phaseOff;
      if (leg.isWalkerAnchor) {
        const L1 = leg.thighLen ?? 0.46;
        const L2 = leg.shinLen ?? 0.80;
        const baseHipY = leg.baseHipY ?? 0.80;
        const isStatic = isDeployed || (movingFactor === 0 && !isTurning);
        const hipY = isDeployed ? (baseHipY - 0.24) : baseHipY;
        if (leg.hipYawPivot) leg.hipYawPivot.position.y = hipY;
        const footZ = isDeployed ? -0.38 : (-0.32 - (isStatic ? 0 : Math.sin(phi) * 0.10 * activeGaitFactor));
        const lift = isStatic ? 0 : Math.max(0, Math.cos(phi)) * 0.22 * activeGaitFactor;
        const footY = -hipY + lift;
        const { thighRotX, kneeRotX } = solve2BoneIK(L1, L2, footZ, footY, 1);
        // Compensate thigh built along -Z instead of -Y
        leg.pivot.rotation.x = thighRotX - Math.PI / 2;
        if (leg.kneePivot) leg.kneePivot.rotation.x = kneeRotX + Math.PI / 2;
        if (leg.footPivot) leg.footPivot.rotation.x = -(thighRotX + kneeRotX);
        if (leg.hipYawPivot && typeof leg.baseYaw === 'number') {
          leg.hipYawPivot.rotation.y = leg.baseYaw + (isStatic ? 0 : Math.sin(phi) * 0.10 * activeGaitFactor);
        }
      } else if (leg.isSpiderLeg) {
        // 6-legged alternating tripod gait with hip-yaw + 2-bone IK (thigh built along -Z)
        const totalL = (leg.thighLen ?? 0.34) + (leg.shinLen ?? 0.44);
        const footZ = -0.36 - Math.sin(phi) * 0.08 * movingFactor;
        const lift = Math.max(0, Math.cos(phi)) * (0.24 * totalL) * movingFactor;
        const footY = -0.315 + lift;
        const { thighRotX, kneeRotX } = solve2BoneIK(leg.thighLen ?? 0.34, leg.shinLen ?? 0.44, footZ, footY, 1);
        leg.pivot.rotation.x = thighRotX - Math.PI / 2;
        if (leg.kneePivot) leg.kneePivot.rotation.x = kneeRotX + Math.PI / 2;
        if (leg.hipYawPivot && typeof leg.baseYaw === 'number') {
          leg.hipYawPivot.rotation.y = leg.baseYaw + Math.sin(phi) * 0.24 * movingFactor;
        }
      } else if (leg.thighLen && leg.kneePivot) {
        // Mine Dog: 4-legged diagonal cross-gait with 2-Bone IK (front knees forward, rear knees backward)
        const totalL = leg.thighLen + leg.shinLen;
        const standingH = totalL * 0.90;
        const strideLen = Math.min(0.85 * totalL, 0.32 * totalL + speed * 0.22);
        const footZ = -Math.sin(phi) * (strideLen * 0.5) * movingFactor;
        const lift = Math.max(0, Math.cos(phi)) * (0.24 * totalL) * movingFactor;
        const footY = -standingH + lift;
        const kneeSign = leg.isFront ? 1 : -1;
        const { thighRotX, kneeRotX } = solve2BoneIK(leg.thighLen, leg.shinLen, footZ, footY, kneeSign);
        leg.pivot.rotation.x = thighRotX;
        leg.kneePivot.rotation.x = kneeRotX;
      } else {
        leg.pivot.rotation.x = Math.sin(phi) * 0.38 * movingFactor;
      }
    }
  }

  // Body elevation: drone hover bobbing, mole_sapper burrow (-1.2m), heavy_mortar_walker deploy
  if (pivots.bodyPivot) {
    const baseY = pivots.bodyPivot.userData.baseY ?? pivots.bodyPivot.position.y;
    pivots.bodyPivot.userData.baseY = baseY;
    if (meta.isDrone) {
      const hoverY = typeof unitState.hoverHeight === 'number'
        ? unitState.hoverHeight
        : (unitState.lowFlight && chassisId === 'CARGO_DRONE'
          ? ELEVATION_EXCEPTIONS.cargo_drone_low
          : meta.hoverHeight);
      const yOffset = (unitState.y ?? 0) > 0.5 ? 0 : hoverY;
      const bobAmp = hoverY === 0 ? 0.06 : 0.12;
      pivots.bodyPivot.position.y = yOffset + Math.sin(anim.time * 3.2) * bobAmp;
    } else if (chassisId === 'mole_sapper' && unitState.burrowed) {
      pivots.bodyPivot.position.y = -1.2;
    } else if (chassisId === 'heavy_mortar_walker' && isDeployed) {
      pivots.bodyPivot.position.y = baseY - 0.24;
    } else {
      pivots.bodyPivot.position.y = baseY + bob;
    }
  }

  // Differential Track & Wheel Rotation (#28: signed dot(deltaPos, forward) projection; sideways = 0)
  const tc = pivots.trackConfig ?? null;
  let vFwd = 0;
  if (Number.isFinite(unitState.forwardSpeed)) {
    vFwd = Math.abs(unitState.forwardSpeed) > 0.08 ? unitState.forwardSpeed : 0;
  } else if ((Number.isFinite(unitState.vx) || Number.isFinite(unitState.vz)) && typeof unitState.yaw === 'number') {
    const fwdX = -Math.sin(unitState.yaw);
    const fwdZ = -Math.cos(unitState.yaw);
    const proj = (unitState.vx ?? 0) * fwdX + (unitState.vz ?? 0) * fwdZ;
    vFwd = Math.abs(proj) > 0.08 ? proj : 0;
  } else {
    vFwd = movingFactor > 0 ? Math.max(0.2, speed) : 0;
  }
  const trackHalfW = tc?.trackHalfW ?? 0.88;
  const vLeft = vFwd + turnVel * trackHalfW;
  const vRight = vFwd - turnVel * trackHalfW;
  if (pivots.trackLinksLeft?.length > 0 || pivots.trackLinksRight?.length > 0) {
    if (Math.abs(vLeft) > 0.01) anim.trackPhaseL += vLeft * dt * 1.4;
    if (Math.abs(vRight) > 0.01) anim.trackPhaseR += vRight * dt * 1.4;
    const cfgLeft = tc
      ? { xPos: tc.xLeft, zHalf: tc.zHalf, r: tc.r, yCenter: tc.yCenter, zCenter: tc.zCenter ?? 0 }
      : -0.88;
    const cfgRight = tc
      ? { xPos: tc.xRight, zHalf: tc.zHalf, r: tc.r, yCenter: tc.yCenter, zCenter: tc.zCenter ?? 0 }
      : 0.88;
    updateTankTrackCleats(pivots.trackLinksLeft, anim.trackPhaseL, cfgLeft);
    updateTankTrackCleats(pivots.trackLinksRight, anim.trackPhaseR, cfgRight);
  }
  if (pivots.leftWheelPivots?.length > 0 && pivots.rightWheelPivots?.length > 0) {
    if (Math.abs(vLeft) > 0.01) {
      const dL = dt * vLeft * 4.5;
      for (const wp of pivots.leftWheelPivots) wp.rotation.x -= dL;
    }
    if (Math.abs(vRight) > 0.01) {
      const dR = dt * vRight * 4.5;
      for (const wp of pivots.rightWheelPivots) wp.rotation.x -= dR;
    }
  } else if (pivots.wheelPivots.length > 0 && (Math.abs(vFwd) > 0.01 || isTurning)) {
    const wheelDelta = dt * (vFwd + (isTurning ? Math.sign(turnVel) * Math.abs(turnVel) * 0.5 : 0)) * 5.2;
    if (Math.abs(wheelDelta) > 1e-5) {
      for (const wp of pivots.wheelPivots) {
        wp.rotation.x -= wheelDelta;
      }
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
    const baseX = pivots.barrelPivot.userData.baseX ?? pivots.barrelPivot.position.x;
    const baseY = pivots.barrelPivot.userData.baseY ?? pivots.barrelPivot.position.y;
    const baseZ = pivots.barrelPivot.userData.baseZ ?? pivots.barrelPivot.position.z;
    const baseRotX = pivots.barrelPivot.userData.baseRotX ?? pivots.barrelPivot.rotation.x;
    pivots.barrelPivot.userData.baseX = baseX;
    pivots.barrelPivot.userData.baseY = baseY;
    pivots.barrelPivot.userData.baseZ = baseZ;
    pivots.barrelPivot.userData.baseRotX = baseRotX;
    if (chassisId === 'mortar') {
      pivots.barrelPivot.rotation.x = baseRotX + anim.recoil * 0.9;
    } else if (chassisId !== 'ghost') {
      pivots.barrelPivot.position.z = baseZ + anim.recoil * 0.65;
    }
  }
  if (pivots.leftBarrelPivot) {
    const lBaseZ = pivots.leftBarrelPivot.userData.baseZ ?? pivots.leftBarrelPivot.position.z;
    pivots.leftBarrelPivot.userData.baseZ = lBaseZ;
    pivots.leftBarrelPivot.position.z = lBaseZ + anim.recoil * 0.65;
  }
  if (chassisId !== 'ghost' && pivots.rightArmPivot && anim.recoil > 0.001) {
    pivots.rightArmPivot.rotation.x += anim.recoil * 0.85;
  }
  if (chassisId === 'juggernaut' && pivots.leftArmPivot && anim.recoil > 0.001) {
    pivots.leftArmPivot.rotation.x += anim.recoil * 0.85;
  }

  // Ghost sniper shoulder-aim animation (smooth raise before shot, level barrel, smooth lower after shot)
  let ghostHeadRoll = 0;
  if (chassisId === 'ghost') {
    const wantsAim = Boolean(
      unitState.sniperAiming
      || unitState.isAiming
      || unitState.isAds
      || unitState.sniperScoped
      || (unitState.sniperHoldTimer ?? 0) > 0
      || anim.recoil > 0.02,
    );
    if (dt === 0 && typeof unitState.sniperAimBlend === 'number') {
      anim.sniperAimBlend = Math.max(0, Math.min(1, unitState.sniperAimBlend));
    } else if (wantsAim) {
      anim.sniperAimBlend = Math.min(1, (anim.sniperAimBlend ?? 0) + dt * 4.0);
    } else {
      anim.sniperAimBlend = Math.max(0, (anim.sniperAimBlend ?? 0) - dt * 2.5);
    }
    const b = anim.sniperAimBlend ?? 0;
    const aim = b * b * (3 - 2 * b);
    const bBaseX = pivots.barrelPivot?.userData?.baseX ?? 0;
    const bBaseY = pivots.barrelPivot?.userData?.baseY ?? 0;
    const bBaseZ = pivots.barrelPivot?.userData?.baseZ ?? 0;
    if (pivots.rightArmPivot) {
      pivots.rightArmPivot.rotation.x = swing * 0.4 * (1 - aim) + aim * 1.08 + (anim.recoil > 0.001 ? anim.recoil * 0.85 : 0);
      pivots.rightArmPivot.rotation.y = aim * 0.14;
    }
    if (pivots.barrelPivot) {
      pivots.barrelPivot.rotation.x = -aim * 1.08 + anim.recoil * 0.25;
      pivots.barrelPivot.position.set(
        bBaseX - aim * 0.06,
        bBaseY + aim * 0.08,
        bBaseZ + aim * 0.14 + anim.recoil * 0.65,
      );
    }
    if (pivots.leftArmPivot) {
      pivots.leftArmPivot.rotation.x = -swing * 0.55 * (1 - aim) + aim * 1.10;
      pivots.leftArmPivot.rotation.y = -aim * 0.44;
      pivots.leftArmPivot.rotation.z = aim * 0.12;
    }
    if (pivots.headPivot) {
      pivots.headPivot.rotation.x = -aim * 0.08;
    }
    ghostHeadRoll = -aim * 0.06;
  }

  // Juggernaut twin minigun barrel spin (smooth spin-down)
  const wantsSpin = Boolean(unitState.isFiring || unitState.isSpinningUp || (unitState.firingVisualTimer ?? 0) > 0 || anim.recoil > 0.01);
  if (wantsSpin) {
    anim.minigunSpinVel = 28.0;
  } else {
    anim.minigunSpinVel = Math.max(0, (anim.minigunSpinVel ?? 0) - dt * 65.0);
  }
  if (anim.minigunSpinVel > 0.01) {
    if (pivots.minigunBarrelPivot) pivots.minigunBarrelPivot.rotation.z += dt * anim.minigunSpinVel;
    if (pivots.minigunBarrelPivotLeft) pivots.minigunBarrelPivotLeft.rotation.z -= dt * anim.minigunSpinVel;
  }

  // Mole sapper front drill spin
  if (pivots.drillPivot && (unitState.burrowed || movingFactor > 0)) {
    pivots.drillPivot.rotation.z += dt * (unitState.burrowed ? 22.0 : 8.0);
  }

  // Mine dog dorsal mine cylinders (visible count == remainingMines) + blinking LEDs
  if (pivots.mineCylinders.length > 0) {
    const rem = typeof unitState.remainingMines === 'number' ? unitState.remainingMines : 3;
    const blinkOn = Math.floor(anim.time * (EPILEPSY_SAFETY_CONFIG.maxLedBlinkHz * 2)) % 2 === 0;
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
    if (pivots.headPivot) pivots.headPivot.rotation.z = ghostHeadRoll - tilt * 1.4;
  } else {
    if (pivots.bodyPivot) pivots.bodyPivot.rotation.z = 0;
    if (pivots.headPivot) pivots.headPivot.rotation.z = ghostHeadRoll;
  }

  // 4. Aegis Shield Active State & Durability Readout
  if (pivots.aegisShieldPivot) {
    const shieldMaxHp = unitState.aegisShieldMaxHp > 0 ? unitState.aegisShieldMaxHp : AEGIS_SHIELD_CONFIG.maxHp;
    const shieldHp = Number.isFinite(unitState.aegisShieldHp) ? Math.max(0, unitState.aegisShieldHp) : shieldMaxHp;
    const shieldRatio = Math.max(0, Math.min(1, shieldHp / shieldMaxHp));
    const shieldBroken = Boolean(unitState.aegisShieldBroken || (Number.isFinite(unitState.aegisShieldHp) && unitState.aegisShieldHp <= 0));
    const shieldUp = unitState.aegisShieldActive !== false && !shieldBroken;
    pivots.aegisShieldPivot.rotation.y = shieldUp ? 0 : 0.72;
    if (pivots.aegisGlowMesh) {
      pivots.aegisGlowMesh.visible = shieldUp;
      if (shieldUp && pivots.aegisGlowMesh.material) {
        pivots.aegisGlowMesh.material.opacity = 0.16 + 0.24 * shieldRatio;
        if (shieldRatio < 0.35) {
          pivots.aegisGlowMesh.material.color.set('#ffab00');
        } else if (mats?.coreMat?.color) {
          pivots.aegisGlowMesh.material.color.copy(mats.coreMat.color);
        }
      }
    }
    if (Array.isArray(pivots.aegisRimMeshes)) {
      for (const rim of pivots.aegisRimMeshes) {
        if (rim) rim.visible = shieldUp;
      }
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

const MUZZLE_LOCAL_OFFSETS = Object.freeze({
  scout: [0.28, 0.765, -0.754],
  hunter: [0.30, 0.930, -1.130],
  aegis: [0.49, 0.953, -1.228],
  mule: [0, 0.62, -0.60],
  mortar: [0.18, 1.842, -0.495],
  mine_dog: [0, 0.56, -0.75],
  leech: [0, 0.42, -0.62],
  engi: [0.34, 0.50, -0.53],
  ghost: [0.23, 0.920, -1.540],
  juggernaut: [0.80, 1.420, -1.160],
  mole_sapper: [0, 0.40, -1.11],
  spotter_drone: [0, -0.16, -0.22],
  interceptor_drone: [0.14, -0.07, -0.79],
  cargo_drone: [0, 0.12, -0.63],
  CARGO_DRONE: [0, 0.12, -0.63],
  awacs_rover: [0, 0.72, -1.02],
  heavy_mortar_walker: [0, 2.423, -1.748],
  light_apc: [0, 1.14, -1.93],
  siege_tank: [0.14, 1.28, -2.94],
});

const TURRET_CHASSIS_SET = new Set(['siege_tank', 'light_apc', 'heavy_mortar_walker']);

/**
 * Computes the world-space muzzle/weapon exit position for a bot based on its chassis geometry,
 * position, yaw/turretYaw, and stance (burrowed/deployed/hover).
 */
export function computeBotMuzzleOrigin(bot, { barrelSide = 1 } = {}) {
  if (!bot) return { x: 0, y: 1.4, z: 0 };
  const chassisId = bot.chassisId ?? 'scout';
  const base = MUZZLE_LOCAL_OFFSETS[chassisId] ?? [0, 1.0, -0.6];
  let lx = base[0];
  let ly = base[1];
  const lz = base[2];

  if (chassisId === 'siege_tank' || chassisId === 'interceptor_drone' || chassisId === 'juggernaut') {
    lx = Math.abs(lx) * (barrelSide < 0 ? -1 : 1);
  }
  if (chassisId === 'mole_sapper' && bot.burrowed) {
    ly = -1.2 + 0.18;
  } else if (chassisId === 'heavy_mortar_walker' && (bot.deployed || bot.stance === 'HALTEN')) {
    ly -= 0.30;
  }

  const isDrone = chassisId === 'spotter_drone' || chassisId === 'interceptor_drone' || chassisId === 'cargo_drone' || chassisId === 'CARGO_DRONE';
  const baseY = isDrone
    ? ((bot.y ?? 0) > 0.5 ? bot.y : (ELEVATION_EXCEPTIONS[chassisId.toLowerCase()] ?? 4.0))
    : (bot.y ?? 0);

  const yaw = (TURRET_CHASSIS_SET.has(chassisId) && typeof bot.turretYaw === 'number')
    ? bot.turretYaw
    : (bot.yaw ?? 0);
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);

  return {
    x: (bot.x ?? 0) + lx * cos + lz * sin,
    y: baseY + ly,
    z: (bot.z ?? 0) - lx * sin + lz * cos,
  };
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
  computeBotMuzzleOrigin,
  INVERTED_HULL_SCALE,
  UNIT_TEAM_EMISSIVES,
  STARTER_CHASSIS_IDS,
  ALL_UNIT_IDS,
};

export default unitBuilders;
