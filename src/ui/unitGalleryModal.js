/**
 * TACTICAL WARFARE (v1.9-p1b) — Interactive 3D Live-Galerie Modal
 * - Renders all 18 units (17 CHASSIS_STATS + CARGO_DRONE) thumbnails via a single shared Offscreen WebGLRenderer
 * - Two-column layout: 2×9 unit selector strip on the left, large unobstructed 3D stage on the right, info + controls below canvas
 * - Team color switcher (Blau / Rot / Gold / Neutral) passing `{ team }` to buildUnitModel
 * - Box3 auto-framing (no searchlight cone, drones centered at hoverHeight = 0), camera auto-reset on unit switch
 * - Live locomotion/turret/rotor animation + real `userData.muzzleAnchors[]` flash along barrel axis (twin-barrel alternation)
 * - Non-looping weapon shot preview audio (unarmed CARGO_DRONE silent) with clean voice stop on switch / close
 * - Extended tactical info card (HP, Tempo, Panzerung, Sichtweite, alle Standardwaffen, shortDesc + proTip)
 * - Cleanly disposes all 3D resources on close()
 */
import * as THREE from 'three';
import { AUDIO_REGISTRY, CARGO_DRONE_CONFIG, CHASSIS_STATS } from '../config/balanceConfig.js';
import { getWeapon } from '../config/weaponsRegistry.js';
import { buildUnitModel, updateUnitAnimation, disposeUnitGroup } from '../world/models/unitBuilders.js';

export const GALLERY_UNITS = [
  ...Object.keys(CHASSIS_STATS),
  'CARGO_DRONE',
];

const DEFAULT_ORBIT_YAW = Math.PI - 0.52;
const DEFAULT_ORBIT_PITCH = 0.28;
const FORWARD_NEG_Z = new THREE.Vector3(0, 0, -1);

const TEAM_CHOICES = [
  { id: 'TEAM_BLUE', label: 'Blau', color: '#2979ff' },
  { id: 'TEAM_RED', label: 'Rot', color: '#ff3d00' },
  { id: 'TEAM_GOLD', label: 'Gold', color: '#ffd600' },
  { id: 'NEUTRAL_HOSTILE', label: 'Neutral', color: '#ff9100' },
];

const EXCLUDED_BOUNDS_NAMES = new Set([
  'tw_searchlight_cone',
  'tw_outline_hull',
  'radarSweepRing',
  'magPulseShieldMesh',
  'parachuteMesh',
]);

function escapeHtml(val) {
  return String(val ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function buildArmorLabel(st) {
  if (st.frontArmorReduction) {
    const basePct = Math.round(st.frontArmorReduction * 100);
    if (st.upgradedFrontArmorReduction) {
      return `Front -${basePct}% (Upgr. -${Math.round(st.upgradedFrontArmorReduction * 100)}%)`;
    }
    return `Front -${basePct}%`;
  }
  if (st.shieldArcDeg) {
    return `Schild ${st.shieldArcDeg}° (${st.shieldDurationSec ?? 3}s / ${st.shieldCooldownSec ?? 10}s CD)`;
  }
  if (st.unitClass === 'Panzer' || st.unitClass === 'Fahrzeug') return 'Schwer (Chassis)';
  if (st.unitClass === 'Schwer') return 'Verstärkte Panzerung';
  return 'Standard-Stahl';
}

function buildWeaponMeta(weaponId) {
  const def = getWeapon(weaponId);
  if (!def) {
    return {
      id: weaponId,
      name: weaponId,
      damage: 0,
      pellets: 1,
      optimalRange: 0,
      maxRange: 0,
      piercing: false,
      shieldPenetration: false,
      specialEffects: [],
    };
  }
  return {
    id: def.id,
    name: def.name ?? def.id,
    damage: def.damage ?? 0,
    pellets: def.pellets ?? 1,
    optimalRange: def.optimalRange ?? 0,
    maxRange: def.maxRange ?? 0,
    piercing: Boolean(def.piercing),
    shieldPenetration: Boolean(def.shieldPenetration),
    specialEffects: Array.isArray(def.specialEffects) ? [...def.specialEffects] : [],
  };
}

export function getUnitMeta(unitId) {
  if (unitId === 'CARGO_DRONE') {
    return {
      id: 'CARGO_DRONE',
      name: 'Cargo-Drohne',
      unitClass: 'Air',
      role: 'Versorgung & Luftpost',
      weapon: null,
      hasWeapon: false,
      soundKey: null,
      hp: CARGO_DRONE_CONFIG.hp,
      speed: 7.5,
      sightRange: 18,
      radarRange: 0,
      armorLabel: 'Leicht (Lufteinheit)',
      weapons: [{
        id: 'SUPPLY_DROP',
        name: 'Abwurf-Container',
        damage: 0,
        pellets: 1,
        optimalRange: CARGO_DRONE_CONFIG.lowAltitude,
        maxRange: CARGO_DRONE_CONFIG.normalAltitude,
        piercing: false,
        shieldPenetration: false,
        specialEffects: [`Fallschirm ${CARGO_DRONE_CONFIG.parachuteSinkSec}s`, 'Versorgung / Luftpost'],
      }],
      shortDesc: 'Unbewaffnete Transportdrohne für Nachschub-Abwürfe im Gefechtsfeld.',
      proTip: 'Im Tiefflug (2.5m) wird Winddrift reduziert — vor Luftabwehr schützen.',
    };
  }
  const st = CHASSIS_STATS[unitId] ?? CHASSIS_STATS.scout;
  const weaponIds = Array.isArray(st.defaultWeapons) && st.defaultWeapons.length > 0
    ? st.defaultWeapons
    : [];
  const w0 = weaponIds[0] ?? null;
  const weaponDef = w0 ? getWeapon(w0) : null;
  const weaponAudio = weaponDef?.audioKey;
  const entry = weaponAudio ? AUDIO_REGISTRY[weaponAudio] : null;
  const soundKey = entry && !entry.loop ? weaponAudio : (w0 ? 'burst_rifle' : null);
  return {
    id: unitId,
    name: st.name ?? unitId,
    unitClass: st.unitClass ?? 'Mech',
    role: st.role ?? st.shortDesc ?? 'Kampfeinheit',
    weapon: w0,
    hasWeapon: Boolean(w0),
    soundKey,
    hp: st.hp ?? 100,
    speed: st.speed ?? 4.0,
    sightRange: st.sightRange ?? 20,
    radarRange: st.radarRange ?? 0,
    armorLabel: buildArmorLabel(st),
    weapons: weaponIds.map(buildWeaponMeta),
    shortDesc: st.shortDesc ?? 'Taktische Kampfeinheit.',
    proTip: st.proTip ?? 'Stimme Chip-Stapel und Positionierung auf das Gelände ab.',
  };
}

function shouldSkipBoundsNode(obj) {
  if (!obj || obj.visible === false) return true;
  if (obj.userData?.isSearchlightCone) return true;
  if (EXCLUDED_BOUNDS_NAMES.has(obj.name)) return true;
  return false;
}

export function computeUnitBoundingFraming(model, fovDeg = 42, aspect = 1.6) {
  const box = new THREE.Box3();
  if (model) {
    model.updateMatrixWorld(true);
    const corner = new THREE.Vector3();
    const visit = (node) => {
      if (shouldSkipBoundsNode(node)) return;
      if (node.isMesh && !node.isLineSegments && node.geometry) {
        if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
        const lb = node.geometry.boundingBox;
        if (lb && !lb.isEmpty()) {
          const xs = [lb.min.x, lb.max.x];
          const ys = [lb.min.y, lb.max.y];
          const zs = [lb.min.z, lb.max.z];
          for (const x of xs) {
            for (const y of ys) {
              for (const z of zs) {
                corner.set(x, y, z).applyMatrix4(node.matrixWorld);
                box.expandByPoint(corner);
              }
            }
          }
        }
      }
      if (Array.isArray(node.children)) {
        for (let i = 0; i < node.children.length; i += 1) {
          visit(node.children[i]);
        }
      }
    };
    visit(model);
  }

  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  if (box.isEmpty()) {
    center.set(0, 0.7, 0);
    size.set(1.2, 1.4, 1.2);
    box.setFromCenterAndSize(center, size);
  } else {
    box.getCenter(center);
    box.getSize(size);
  }
  const radius = Math.max(0.45, size.length() * 0.5);
  const vFovRad = (fovDeg * Math.PI) / 180;
  const hFovRad = 2 * Math.atan(Math.tan(vFovRad * 0.5) * Math.max(0.4, aspect));
  const halfMinFov = Math.min(vFovRad, hFovRad) * 0.5;
  const dist = Math.max(1.8, (radius / Math.max(0.15, Math.sin(halfMinFov))) * 1.18);
  return { box, center, size, radius, dist };
}

export function getUnitMuzzleTransform(unitGroup, barrelIndex = 0) {
  const anchors = Array.isArray(unitGroup?.userData?.muzzleAnchors)
    ? unitGroup.userData.muzzleAnchors
    : [];
  if (anchors.length === 0) {
    return {
      position: new THREE.Vector3(0, 0.9, -0.8),
      direction: new THREE.Vector3(0, 0, -1),
      anchor: null,
    };
  }
  const idx = ((Number(barrelIndex) || 0) % anchors.length + anchors.length) % anchors.length;
  const anchor = anchors[idx];
  unitGroup.updateMatrixWorld(true);
  const position = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  anchor.getWorldPosition(position);
  anchor.getWorldQuaternion(quat);
  const localDir = unitGroup?.userData?.chassisId === 'mortar'
    ? new THREE.Vector3(0, 1, 0)
    : new THREE.Vector3(0, 0, -1);
  const direction = localDir.applyQuaternion(quat).normalize();
  return { position, direction, anchor };
}

function disposeObject3D(obj) {
  if (!obj) return;
  obj.traverse?.((child) => {
    if (child.geometry) child.geometry.dispose?.();
    if (child.material) {
      if (Array.isArray(child.material)) child.material.forEach((m) => m?.dispose?.());
      else child.material.dispose?.();
    }
  });
}

function formatWeaponSummaryHtml(w) {
  const dmgText = w.damage > 0
    ? `${w.damage}${w.pellets > 1 ? `×${w.pellets}` : ''} DMG`
    : 'Support';
  const rangeText = w.maxRange > 0 ? `${w.optimalRange}/${w.maxRange}m` : '—';
  const tags = [];
  if (w.piercing) tags.push('DURCHSCHLAG');
  if (w.shieldPenetration) tags.push('SCHILD-BRUCH');
  if (Array.isArray(w.specialEffects)) {
    for (const eff of w.specialEffects) tags.push(String(eff));
  }
  return `
    <div style="display:flex;flex-wrap:wrap;gap:5px;align-items:baseline;font-size:10px;">
      <strong style="color:#00d8ff;">${escapeHtml(w.name)}</strong>
      <span class="tw-num" style="color:#ffd600;">${escapeHtml(dmgText)}</span>
      <span class="tw-num" style="color:#9ec9f2;">RW ${escapeHtml(rangeText)}</span>
      ${tags.length > 0 ? `<span style="color:#b8c7da;">[${escapeHtml(tags.join(' · '))}]</span>` : ''}
    </div>
  `;
}

export function createUnitGalleryModal({ audioEngine = null, onClose = null } = {}) {
  let modalEl = null;
  let openState = false;
  let selectedUnitId = GALLERY_UNITS[0] ?? 'scout';
  let selectedTeam = 'TEAM_BLUE';
  let rafId = null;
  let resizeObserver = null;

  let mainRenderer = null;
  let scene = null;
  let camera = null;
  let currentUnitGroup = null;
  let fxGroup = null;
  let muzzleFlashGroup = null;
  let activePreviewVoice = null;

  let orbitYaw = DEFAULT_ORBIT_YAW;
  let orbitPitch = DEFAULT_ORBIT_PITCH;
  let orbitDist = 4.6;
  const orbitTarget = new THREE.Vector3(0, 0, 0);
  let isDragging = false;
  let lastMouseX = 0;
  let lastMouseY = 0;

  let actionTimer = 0;
  let ghostAimTimer = 0;
  let ghostShotFired = false;
  let recoilOffset = 0;
  let muzzleBarrelIdx = 0;
  let animTime = 0;
  const thumbCache = new Map();

  function stopPreviewSound() {
    if (!activePreviewVoice) return;
    if (activePreviewVoice.voiceId && audioEngine?.stopVoice) {
      audioEngine.stopVoice(activePreviewVoice.voiceId);
    } else if (activePreviewVoice.key && audioEngine?.stopKey) {
      audioEngine.stopKey(activePreviewVoice.key);
    }
    activePreviewVoice = null;
  }

  function syncCanvasSize(canvas) {
    if (!canvas || !mainRenderer || !camera) return;
    const width = Math.max(120, Math.floor(canvas.clientWidth || canvas.width || 760));
    const height = Math.max(120, Math.floor(canvas.clientHeight || canvas.height || 380));
    if (canvas.width !== width || canvas.height !== height) {
      mainRenderer.setSize(width, height, false);
    }
    const nextAspect = width / Math.max(1, height);
    if (Math.abs(camera.aspect - nextAspect) > 0.005) {
      camera.aspect = nextAspect;
      camera.updateProjectionMatrix();
    }
  }

  function generateThumbnails() {
    const missing = GALLERY_UNITS.filter((id) => !thumbCache.has(id));
    if (missing.length === 0 || typeof document === 'undefined') return;

    let offRenderer = null;
    try {
      const offCanvas = document.createElement('canvas');
      offCanvas.width = 160;
      offCanvas.height = 112;
      offRenderer = new THREE.WebGLRenderer({ canvas: offCanvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
      offRenderer.setSize(160, 112, false);

      const tScene = new THREE.Scene();
      const aspect = 160 / 112;
      const tCam = new THREE.PerspectiveCamera(40, aspect, 0.1, 60);

      tScene.add(new THREE.AmbientLight(0xdbeafe, 1.1));
      const dLight = new THREE.DirectionalLight(0xffffff, 1.45);
      dLight.position.set(-3, 5, -4);
      tScene.add(dLight);
      const fillLight = new THREE.DirectionalLight(0x8ec5ff, 0.55);
      fillLight.position.set(4, 2, 3);
      tScene.add(fillLight);

      for (const uid of missing) {
        let model = null;
        try {
          model = buildUnitModel(uid, { team: 'TEAM_BLUE', hideSearchlightCone: true });
          updateUnitAnimation(model, {
            isMoving: false,
            hoverHeight: 0,
            lowFlight: false,
            timeSec: 0,
            aegisShieldActive: uid === 'aegis',
          }, 0);
          const framing = computeUnitBoundingFraming(model, 40, aspect);
          model.position.sub(framing.center);
          const yaw = DEFAULT_ORBIT_YAW;
          const pitch = 0.24;
          const cp = Math.cos(pitch);
          tCam.position.set(
            Math.sin(yaw) * cp * framing.dist,
            Math.sin(pitch) * framing.dist,
            Math.cos(yaw) * cp * framing.dist,
          );
          tCam.lookAt(0, 0, 0);
          tScene.add(model);
          offRenderer.render(tScene, tCam);
          thumbCache.set(uid, offCanvas.toDataURL('image/png'));
        } catch {
          thumbCache.set(uid, '');
        } finally {
          if (model) {
            tScene.remove(model);
            disposeUnitGroup(model);
          }
        }
      }
    } catch {
      // Fallback gracefully in headless / non-WebGL test environments
    } finally {
      offRenderer?.dispose?.();
    }
  }

  function clearCurrentUnit() {
    if (currentUnitGroup && scene) {
      scene.remove(currentUnitGroup);
      disposeUnitGroup(currentUnitGroup);
      currentUnitGroup = null;
    }
    if (fxGroup && scene) {
      scene.remove(fxGroup);
      disposeObject3D(fxGroup);
      fxGroup = null;
      muzzleFlashGroup = null;
    }
  }

  function syncMuzzleFlashTransform() {
    if (!muzzleFlashGroup || !currentUnitGroup) return;
    const muzzle = getUnitMuzzleTransform(currentUnitGroup, muzzleBarrelIdx);
    muzzleFlashGroup.position.copy(muzzle.position);
    muzzleFlashGroup.quaternion.setFromUnitVectors(FORWARD_NEG_Z, muzzle.direction);
  }

  function buildStageUnit({ resetCamera = true } = {}) {
    stopPreviewSound();
    if (!scene) return;
    clearCurrentUnit();

    currentUnitGroup = buildUnitModel(selectedUnitId, {
      team: selectedTeam,
      hideSearchlightCone: true,
    });
    updateUnitAnimation(currentUnitGroup, {
      isMoving: false,
      hoverHeight: 0,
      lowFlight: false,
      timeSec: animTime,
      aegisShieldActive: selectedUnitId === 'aegis',
    }, 0);

    const aspect = camera?.aspect || 1.6;
    const framing = computeUnitBoundingFraming(currentUnitGroup, camera?.fov || 42, aspect);
    currentUnitGroup.position.sub(framing.center);
    scene.add(currentUnitGroup);

    if (resetCamera) {
      orbitYaw = DEFAULT_ORBIT_YAW;
      orbitPitch = DEFAULT_ORBIT_PITCH;
      orbitDist = framing.dist;
      orbitTarget.set(0, 0, 0);
      actionTimer = 0;
      ghostAimTimer = 0;
      ghostShotFired = false;
      recoilOffset = 0;
      muzzleBarrelIdx = 0;
    }

    fxGroup = new THREE.Group();
    scene.add(fxGroup);

    // Muzzle flash group pointing along local -Z (aligned dynamically to userData.muzzleAnchors[])
    muzzleFlashGroup = new THREE.Group();
    const coreGeo = new THREE.OctahedronGeometry(0.14, 0);
    coreGeo.scale(0.8, 0.8, 1.7);
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0.95 });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.position.z = -0.24;
    muzzleFlashGroup.add(coreMesh);

    const plumeGeo = new THREE.ConeGeometry(0.14, 0.48, 8);
    plumeGeo.rotateX(-Math.PI / 2);
    const plumeMat = new THREE.MeshBasicMaterial({ color: 0xff6f00, transparent: true, opacity: 0.78 });
    const plumeMesh = new THREE.Mesh(plumeGeo, plumeMat);
    plumeMesh.position.z = -0.34;
    muzzleFlashGroup.add(plumeMesh);

    muzzleFlashGroup.visible = false;
    fxGroup.add(muzzleFlashGroup);
    syncMuzzleFlashTransform();

    updateMetaReadout();
  }

  function updateMetaReadout() {
    if (!modalEl) return;
    const meta = getUnitMeta(selectedUnitId);
    const titleEl = modalEl.querySelector('#tw-gallery-unit-title');
    const infoEl = modalEl.querySelector('#tw-gallery-unit-info');
    const fireBtn = modalEl.querySelector('#tw-gallery-fire');
    if (titleEl) titleEl.textContent = `${meta.name} (${meta.id}) · ${meta.unitClass}`;
    if (infoEl) {
      const radarPart = meta.radarRange > 0 ? ` · RADAR: ${meta.radarRange}m` : '';
      infoEl.innerHTML = `
        <div class="tw-num" style="display:flex;flex-wrap:wrap;gap:8px;font-size:10px;color:#e6edf3;">
          <span>HP: <strong style="color:#00e676;">${meta.hp}</strong></span>
          <span>TEMPO: <strong style="color:#00d8ff;">${meta.speed} m/s</strong></span>
          <span>SICHT: <strong>${meta.sightRange}m</strong>${radarPart}</span>
          <span>PANZERUNG: <strong style="color:#ffd600;">${escapeHtml(meta.armorLabel)}</strong></span>
        </div>
        <div style="margin-top:4px;display:flex;flex-direction:column;gap:2px;">
          ${meta.weapons.map(formatWeaponSummaryHtml).join('')}
        </div>
        <div style="margin-top:4px;font-size:10px;color:#c9d1d9;">${escapeHtml(meta.shortDesc)}</div>
        <div style="margin-top:2px;font-size:10px;color:#ffd600;">TIPP: ${escapeHtml(meta.proTip)}</div>
      `;
    }
    if (fireBtn) {
      fireBtn.disabled = !meta.hasWeapon || !meta.soundKey;
      fireBtn.textContent = meta.hasWeapon && meta.soundKey
        ? '[FEUERN / AKTION TESTEN]'
        : 'KEINE WAFFE (VERSORGUNG)';
      fireBtn.style.opacity = fireBtn.disabled ? '0.55' : '';
    }
    modalEl.querySelectorAll('[data-gallery-unit]').forEach((btn) => {
      const active = btn.getAttribute('data-gallery-unit') === selectedUnitId;
      btn.style.borderColor = active ? '#00d8ff' : '';
      btn.style.background = active ? 'rgba(0, 216, 255, 0.16)' : '';
    });
    modalEl.querySelectorAll('[data-gallery-team]').forEach((btn) => {
      const active = btn.getAttribute('data-gallery-team') === selectedTeam;
      btn.style.borderColor = active ? '#ffd600' : '';
      btn.style.background = active ? 'rgba(255, 214, 0, 0.16)' : '';
    });
  }

  function triggerAction() {
    stopPreviewSound();
    const meta = getUnitMeta(selectedUnitId);
    if (!meta.hasWeapon || !meta.soundKey) return;
    if (selectedUnitId === 'ghost') {
      ghostAimTimer = 0.95;
      ghostShotFired = false;
      actionTimer = 0;
      recoilOffset = 0;
      muzzleBarrelIdx = 0;
      return;
    }
    const anchors = currentUnitGroup?.userData?.muzzleAnchors ?? [];
    if (selectedUnitId === 'juggernaut') {
      muzzleBarrelIdx = 0;
      actionTimer = 0.56;
    } else {
      if (anchors.length > 1) {
        muzzleBarrelIdx = (muzzleBarrelIdx + 1) % anchors.length;
      } else {
        muzzleBarrelIdx = 0;
      }
      actionTimer = 0.42;
    }
    recoilOffset = 0.22;
    syncMuzzleFlashTransform();
    if (audioEngine?.play) {
      const res = audioEngine.play(meta.soundKey, { volume: 0.75, loop: false });
      activePreviewVoice = {
        voiceId: res?.voiceId ?? null,
        key: res?.key ?? meta.soundKey,
      };
    }
  }

  function setupMainScene(canvas) {
    try {
      const width = Math.max(120, Math.floor(canvas.clientWidth || 760));
      const height = Math.max(120, Math.floor(canvas.clientHeight || 380));
      mainRenderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
      mainRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      mainRenderer.setSize(width, height, false);

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(42, width / Math.max(1, height), 0.1, 80);

      scene.add(new THREE.AmbientLight(0xdbeafe, 1.05));
      const hemi = new THREE.HemisphereLight(0x9ec9f2, 0x1b2330, 0.9);
      scene.add(hemi);
      const key = new THREE.DirectionalLight(0xffffff, 1.55);
      key.position.set(-4, 7, -5);
      scene.add(key);
      const rim = new THREE.DirectionalLight(0x8ec5ff, 0.75);
      rim.position.set(4, 3, 5);
      scene.add(rim);

      buildStageUnit({ resetCamera: true });
      syncCanvasSize(canvas);

      if (typeof ResizeObserver === 'function') {
        resizeObserver = new ResizeObserver(() => syncCanvasSize(canvas));
        resizeObserver.observe(canvas);
      }

      let lastTs = performance.now();
      const loop = (now) => {
        if (!openState) return;
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;
        animTime += dt;

        const meta = getUnitMeta(selectedUnitId);
        if (selectedUnitId === 'ghost' && ghostAimTimer > 0) {
          ghostAimTimer = Math.max(0, ghostAimTimer - dt);
          if (ghostAimTimer <= 0.63 && !ghostShotFired) {
            ghostShotFired = true;
            actionTimer = 0.24;
            recoilOffset = 0.22;
            syncMuzzleFlashTransform();
            if (meta.soundKey && audioEngine?.play) {
              const res = audioEngine.play(meta.soundKey, { volume: 0.75, loop: false });
              activePreviewVoice = {
                voiceId: res?.voiceId ?? null,
                key: res?.key ?? meta.soundKey,
              };
            }
          }
        }

        if (currentUnitGroup) {
          const isDrill = selectedUnitId === 'mole_sapper';
          const isMinigun = selectedUnitId === 'juggernaut';
          const moveSpeed = Math.max(1.5, meta.speed ?? 1.5);
          updateUnitAnimation(currentUnitGroup, {
            isMoving: true,
            actualSpeed: moveSpeed,
            moveSpeed,
            walkPhase: animTime * 8.0,
            timeSec: animTime,
            yaw: 0,
            turretYaw: Math.sin(animTime * 0.55) * 0.65,
            recoilOffset,
            isFiring: actionTimer > 0,
            sniperAiming: selectedUnitId === 'ghost' && ghostAimTimer > 0.35,
            aegisShieldActive: selectedUnitId === 'aegis',
            burrowed: false,
            hoverHeight: 0,
            lowFlight: false,
            windVec: { x: 0, z: 0 },
            drillSpin: isDrill ? animTime * (actionTimer > 0 ? 18 : 6) : 0,
            minigunSpin: isMinigun ? animTime * (actionTimer > 0 ? 22 : 4) : 0,
          }, dt);

          if (recoilOffset > 0) {
            recoilOffset = Math.max(0, recoilOffset - dt * 1.45);
          }
          if (actionTimer > 0) {
            if (selectedUnitId === 'juggernaut') {
              const anchors = currentUnitGroup.userData?.muzzleAnchors ?? [];
              if (anchors.length > 1) {
                muzzleBarrelIdx = Math.floor((0.56 - actionTimer) / 0.12) % anchors.length;
              }
            }
            syncMuzzleFlashTransform();
          }
        }

        if (actionTimer > 0) {
          actionTimer = Math.max(0, actionTimer - dt);
          if (muzzleFlashGroup) {
            muzzleFlashGroup.visible = selectedUnitId === 'juggernaut'
              ? actionTimer > 0.05
              : actionTimer > 0.16;
            muzzleFlashGroup.scale.setScalar(0.85 + Math.sin(animTime * 48) * 0.2);
          }
        } else if (muzzleFlashGroup) {
          muzzleFlashGroup.visible = false;
        }

        const cp = Math.cos(orbitPitch);
        camera.position.set(
          orbitTarget.x + Math.sin(orbitYaw) * cp * orbitDist,
          orbitTarget.y + Math.sin(orbitPitch) * orbitDist,
          orbitTarget.z + Math.cos(orbitYaw) * cp * orbitDist,
        );
        camera.lookAt(orbitTarget);

        mainRenderer.render(scene, camera);
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
    } catch {
      // Headless fallback
    }
  }

  function open() {
    if (openState || typeof document === 'undefined') return;
    openState = true;
    generateThumbnails();

    modalEl = document.createElement('div');
    modalEl.className = 'tw-modal-backdrop';
    modalEl.id = 'tw-unit-gallery-modal';
    modalEl.innerHTML = `
      <div class="tw-panel tw-modal" style="width:min(1220px,97vw);height:min(820px,93vh);max-height:93vh;display:flex;flex-direction:column;gap:10px;padding:14px;background:#05080d;overflow:hidden;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-shrink:0;">
          <div>
            <strong style="color:#00d8ff;font-size:18px;">3D-LIVE-GALERIE // ALLE 18 EINHEITEN</strong>
            <div class="tw-muted" style="font-size:11px;">Ziehen = Drehen · Mausrad = Zoom · Teamfarbe umschalten · Aktion testen</div>
          </div>
          <button type="button" class="tw-btn" id="tw-gallery-close">✕ Schließen [ESC]</button>
        </div>

        <div id="tw-gallery-body" style="display:grid;grid-template-columns:270px minmax(0,1fr);gap:12px;flex:1 1 auto;min-height:0;overflow:hidden;">
          <div id="tw-gallery-strip" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;overflow-y:auto;align-content:start;padding-right:4px;min-height:0;">
            ${GALLERY_UNITS.map((uid) => {
              const m = getUnitMeta(uid);
              const img = thumbCache.get(uid) || '';
              return `
                <button type="button" class="tw-card is-clickable" data-gallery-unit="${uid}" style="min-width:0;width:100%;padding:4px;display:flex;flex-direction:column;align-items:center;gap:2px;text-align:center;">
                  ${img ? `<img src="${img}" alt="${escapeHtml(m.name)}" style="width:100%;height:50px;object-fit:contain;background:#05080d;border-radius:3px;" />` : `<div style="width:100%;height:50px;display:flex;align-items:center;justify-content:center;background:#05080d;font-size:10px;">3D</div>`}
                  <strong style="font-size:9px;color:#e6edf3;line-height:1.15;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;width:100%;">${escapeHtml(m.name)}</strong>
                  <span class="tw-badge" style="font-size:8px;padding:1px 4px;">${escapeHtml(m.unitClass)}</span>
                </button>
              `;
            }).join('')}
          </div>

          <div style="display:flex;flex-direction:column;gap:10px;min-width:0;min-height:0;overflow:hidden;">
            <div style="position:relative;flex:1 1 auto;min-height:340px;background:radial-gradient(circle at center, rgba(0,216,255,0.12), #05080d 75%);border:1px solid rgba(0,216,255,0.35);border-radius:6px;overflow:hidden;">
              <canvas id="tw-gallery-canvas" width="760" height="380" style="width:100%;height:100%;min-height:340px;display:block;cursor:grab;"></canvas>
            </div>

            <div id="tw-gallery-footer" style="display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end;justify-content:space-between;flex-shrink:0;background:rgba(10,16,24,0.92);border:1px solid rgba(0,216,255,0.28);border-radius:6px;padding:10px 12px;">
              <div class="tw-gallery-meta-card" style="flex:1 1 420px;min-width:0;position:static;max-width:none;">
                <div id="tw-gallery-unit-title" style="color:#00d8ff;font-weight:700;font-size:13px;"></div>
                <div id="tw-gallery-unit-info" style="margin-top:4px;"></div>
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:flex-end;">
                ${TEAM_CHOICES.map((t) => `
                  <button type="button" class="tw-btn" data-gallery-team="${t.id}" style="font-size:11px;border-left:3px solid ${t.color};">${t.label}</button>
                `).join('')}
                <button type="button" class="tw-btn tw-btn-gold" id="tw-gallery-fire" style="font-size:11px;font-weight:700;">[FEUERN / AKTION TESTEN]</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modalEl);

    const canvas = modalEl.querySelector('#tw-gallery-canvas');
    setupMainScene(canvas);

    canvas?.addEventListener('mousedown', (e) => {
      isDragging = true;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      canvas.style.cursor = 'grabbing';
    });
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    canvas?.addEventListener('wheel', (e) => {
      e.preventDefault();
      orbitDist = Math.max(1.4, Math.min(14.0, orbitDist * (e.deltaY > 0 ? 1.12 : 0.89)));
    }, { passive: false });

    modalEl.addEventListener('click', (e) => {
      if (e.target === modalEl || e.target.closest?.('#tw-gallery-close')) {
        close();
        return;
      }
      const uBtn = e.target.closest?.('[data-gallery-unit]');
      if (uBtn) {
        selectedUnitId = uBtn.getAttribute('data-gallery-unit');
        buildStageUnit({ resetCamera: true });
        return;
      }
      const tBtn = e.target.closest?.('[data-gallery-team]');
      if (tBtn) {
        selectedTeam = tBtn.getAttribute('data-gallery-team');
        buildStageUnit({ resetCamera: false });
        return;
      }
      if (e.target.closest?.('#tw-gallery-fire')) {
        triggerAction();
      }
    });
  }

  function onMouseMove(e) {
    if (!isDragging) return;
    const dx = e.clientX - lastMouseX;
    const dy = e.clientY - lastMouseY;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    orbitYaw -= dx * 0.015;
    orbitPitch = Math.max(-0.35, Math.min(1.18, orbitPitch + dy * 0.012));
  }

  function onMouseUp() {
    isDragging = false;
    const c = modalEl?.querySelector('#tw-gallery-canvas');
    if (c) c.style.cursor = 'grab';
  }

  function close() {
    if (!openState) return;
    openState = false;
    ghostAimTimer = 0;
    ghostShotFired = false;
    stopPreviewSound();
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (resizeObserver) {
      resizeObserver.disconnect?.();
      resizeObserver = null;
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    }
    clearCurrentUnit();
    mainRenderer?.dispose?.();
    mainRenderer = null;
    scene = null;
    camera = null;
    modalEl?.remove();
    modalEl = null;
    onClose?.();
  }

  return {
    open,
    close,
    isOpen: () => openState,
    dispose: close,
  };
}
