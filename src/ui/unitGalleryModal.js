/**
 * TACTICAL WARFARE (v1.5-paket-d) — Interactive 3D Live-Galerie Modal
 * - Renders all 18 units (17 CHASSIS_STATS + CARGO_DRONE) thumbnails via a single shared Offscreen WebGLRenderer
 * - Interactive 3D pedestal with drag-rotate & wheel-zoom, team color switcher (Blue/Red/Gold/Neutral)
 * - [FEUERN / AKTION TESTEN] with muzzle flash, recoil, audioEngine.play(), and unit-specific 3D effects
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

const TEAM_CHOICES = [
  { id: 'TEAM_BLUE', label: 'Blau', color: '#2979ff' },
  { id: 'TEAM_RED', label: 'Rot', color: '#ff3d00' },
  { id: 'TEAM_GOLD', label: 'Gold', color: '#ffd600' },
  { id: 'NEUTRAL', label: 'Neutral', color: '#8b949e' },
];

const GALLERY_SOUND_OVERRIDES = Object.freeze({
  juggernaut: 'minigun',
  ghost: 'sniper_rifle',
  mortar: 'mortar',
  heavy_mortar_walker: 'mortar',
  aegis: 'aegis_deflect',
  awacs_rover: 'radar_sweep',
  mole_sapper: 'mole_dig_rumble',
  spotter_drone: 'drone_hum',
  interceptor_drone: 'interceptor_zap',
  siege_tank: 'rocket_launcher',
  light_apc: 'burst_rifle',
  mine_dog: 'mine_beep',
  leech: 'emp',
});

export function getUnitMeta(unitId) {
  if (unitId === 'CARGO_DRONE') {
    return {
      id: 'CARGO_DRONE',
      name: 'Cargo-Drohne',
      unitClass: 'Air',
      role: 'Versorgung & Luftpost',
      weapon: 'Abwurf-Container',
      soundKey: 'cargo_drone_hum',
      hp: CARGO_DRONE_CONFIG.hp,
      speed: 7.5,
    };
  }
  const st = CHASSIS_STATS[unitId] ?? CHASSIS_STATS.scout;
  const w0 = st.defaultWeapons?.[0] ?? 'BURST_RIFLE';
  const weaponAudio = getWeapon(w0)?.audioKey;
  const overrideKey = GALLERY_SOUND_OVERRIDES[unitId];
  let soundKey = overrideKey && AUDIO_REGISTRY[overrideKey]
    ? overrideKey
    : (weaponAudio && AUDIO_REGISTRY[weaponAudio] ? weaponAudio : 'burst_rifle');
  return {
    id: unitId,
    name: st.name ?? unitId,
    unitClass: st.unitClass ?? 'Mech',
    role: st.role ?? 'Kampfeinheit',
    weapon: w0,
    soundKey,
    hp: st.hp ?? 100,
    speed: st.speed ?? 4.0,
  };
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

export function createUnitGalleryModal({ audioEngine = null, onClose = null } = {}) {
  let modalEl = null;
  let openState = false;
  let selectedUnitId = GALLERY_UNITS[0] ?? 'scout';
  let selectedTeam = 'TEAM_BLUE';
  let rafId = null;

  let mainRenderer = null;
  let scene = null;
  let camera = null;
  let pedestalGroup = null;
  let currentUnitGroup = null;
  let fxGroup = null;
  let muzzleMesh = null;
  let radarRingMesh = null;
  let sensorConeMesh = null;
  let aegisShieldMesh = null;

  let orbitYaw = 0.55;
  let orbitPitch = 0.32;
  let orbitDist = 4.6;
  let isDragging = false;
  let lastMouseX = 0;
  let lastMouseY = 0;

  let actionTimer = 0;
  let recoilOffset = 0;
  let radarRingPhase = 0;
  let animTime = 0;
  const thumbCache = new Map();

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
      const tCam = new THREE.PerspectiveCamera(40, 160 / 112, 0.1, 40);
      tCam.position.set(2.4, 1.85, 2.8);
      tCam.lookAt(0, 0.75, 0);

      tScene.add(new THREE.AmbientLight(0xdbeafe, 1.1));
      const dLight = new THREE.DirectionalLight(0xffffff, 1.4);
      dLight.position.set(3, 5, 4);
      tScene.add(dLight);

      for (const uid of missing) {
        let model = null;
        try {
          model = buildUnitModel(uid, { teamId: 'TEAM_BLUE' });
          if (uid === 'CARGO_DRONE') model.position.y = -4.8;
          else if (uid === 'spotter_drone' || uid === 'interceptor_drone') model.position.y = -3.2;
          model.rotation.y = 0.55;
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
      muzzleMesh = null;
      radarRingMesh = null;
      sensorConeMesh = null;
      aegisShieldMesh = null;
    }
  }

  function buildStageUnit() {
    if (!scene) return;
    clearCurrentUnit();

    const teamOpt = selectedTeam === 'NEUTRAL' ? 'NEUTRAL' : selectedTeam;
    currentUnitGroup = buildUnitModel(selectedUnitId, { teamId: teamOpt });
    if (selectedUnitId === 'CARGO_DRONE') {
      currentUnitGroup.position.y = -4.2;
    } else if (selectedUnitId === 'spotter_drone' || selectedUnitId === 'interceptor_drone') {
      currentUnitGroup.position.y = -3.4;
    }
    scene.add(currentUnitGroup);

    fxGroup = new THREE.Group();
    scene.add(fxGroup);

    // Muzzle flash
    const mGeo = new THREE.OctahedronGeometry(0.22, 0);
    mGeo.scale(0.8, 0.8, 1.9);
    const mMat = new THREE.MeshBasicMaterial({ color: 0xffb300, transparent: true, opacity: 0.95 });
    muzzleMesh = new THREE.Mesh(mGeo, mMat);
    muzzleMesh.position.set(0.25, 1.1, 0.95);
    muzzleMesh.visible = false;
    fxGroup.add(muzzleMesh);

    // Unit-specific effects (drones centered cleanly without light cone)
    sensorConeMesh = null;

    if (selectedUnitId === 'awacs_rover') {
      const rGeo = new THREE.RingGeometry(0.55, 0.72, 36);
      rGeo.rotateX(-Math.PI / 2);
      const rMat = new THREE.MeshBasicMaterial({
        color: 0x00d8ff,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      radarRingMesh = new THREE.Mesh(rGeo, rMat);
      radarRingMesh.position.y = 0.08;
      fxGroup.add(radarRingMesh);
    }

    if (selectedUnitId === 'aegis') {
      const sGeo = new THREE.BoxGeometry(1.45, 1.65, 0.08);
      const sMat = new THREE.MeshBasicMaterial({
        color: 0x00d8ff,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      aegisShieldMesh = new THREE.Mesh(sGeo, sMat);
      aegisShieldMesh.position.set(0, 1.05, 0.95);
      fxGroup.add(aegisShieldMesh);
    }

    updateMetaReadout();
  }

  function updateMetaReadout() {
    if (!modalEl) return;
    const meta = getUnitMeta(selectedUnitId);
    const titleEl = modalEl.querySelector('#tw-gallery-unit-title');
    const infoEl = modalEl.querySelector('#tw-gallery-unit-info');
    if (titleEl) titleEl.textContent = `${meta.name} (${meta.id})`;
    if (infoEl) {
      infoEl.textContent = `Klasse: ${meta.unitClass} · Rolle: ${meta.role} · Waffe: ${meta.weapon} · HP: ${meta.hp} · Tempo: ${meta.speed} m/s`;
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
    const meta = getUnitMeta(selectedUnitId);
    actionTimer = 0.45;
    recoilOffset = 0.24;
    if (audioEngine?.play) {
      audioEngine.play(meta.soundKey, { volume: 0.75 });
    }
  }

  function setupMainScene(canvas) {
    try {
      mainRenderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
      mainRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      mainRenderer.setSize(canvas.clientWidth || 720, canvas.clientHeight || 380, false);

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(42, (canvas.clientWidth || 720) / (canvas.clientHeight || 380), 0.1, 60);

      scene.add(new THREE.AmbientLight(0xdbeafe, 1.05));
      const hemi = new THREE.HemisphereLight(0x9ec9f2, 0x1b2330, 0.9);
      scene.add(hemi);
      const key = new THREE.DirectionalLight(0xffffff, 1.55);
      key.position.set(4, 7, 5);
      scene.add(key);

      pedestalGroup = new THREE.Group();
      pedestalGroup.visible = false;
      const baseGeo = new THREE.CylinderGeometry(1.7, 1.9, 0.22, 32);
      const baseMat = new THREE.MeshStandardMaterial({ color: 0x1c2430, metalness: 0.6, roughness: 0.4 });
      const baseMesh = new THREE.Mesh(baseGeo, baseMat);
      baseMesh.position.y = -0.11;
      pedestalGroup.add(baseMesh);

      const rimGeo = new THREE.RingGeometry(1.62, 1.72, 36);
      rimGeo.rotateX(-Math.PI / 2);
      const rimMat = new THREE.MeshBasicMaterial({ color: 0x00d8ff, side: THREE.DoubleSide });
      const rimMesh = new THREE.Mesh(rimGeo, rimMat);
      rimMesh.position.y = 0.01;
      pedestalGroup.add(rimMesh);
      scene.add(pedestalGroup);

      buildStageUnit();

      let lastTs = performance.now();
      const loop = (now) => {
        if (!openState) return;
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;
        animTime += dt;

        if (currentUnitGroup) {
          const isDrill = selectedUnitId === 'mole_sapper';
          const isMinigun = selectedUnitId === 'juggernaut';
          updateUnitAnimation(currentUnitGroup, {
            isMoving: false,
            walkPhase: animTime * 3.0,
            timeSec: animTime,
            fireRecoil: recoilOffset,
            aegisShieldActive: selectedUnitId === 'aegis',
            burrowed: false,
            lowFlight: selectedUnitId === 'CARGO_DRONE',
            windVec: { x: 0, z: 0 },
            drillSpin: isDrill ? animTime * (actionTimer > 0 ? 18 : 6) : 0,
            minigunSpin: isMinigun ? animTime * (actionTimer > 0 ? 22 : 4) : 0,
          }, dt);

          // Rotate recoil smoothly back
          if (recoilOffset > 0) {
            recoilOffset = Math.max(0, recoilOffset - dt * 1.4);
          }
          currentUnitGroup.position.z = -recoilOffset * 0.45;
        }

        if (actionTimer > 0) {
          actionTimer = Math.max(0, actionTimer - dt);
          if (muzzleMesh) {
            muzzleMesh.visible = selectedUnitId === 'juggernaut'
              ? Math.floor(actionTimer * 28) % 2 === 0
              : actionTimer > 0.25;
            muzzleMesh.rotation.z = animTime * 15;
          }
        } else if (muzzleMesh) {
          muzzleMesh.visible = false;
        }

        if (radarRingMesh) {
          radarRingPhase = (radarRingPhase + dt * 0.85) % 1;
          const sc = 0.6 + radarRingPhase * 2.4;
          radarRingMesh.scale.set(sc, sc, 1);
          radarRingMesh.material.opacity = Math.max(0, (1 - radarRingPhase) * 0.8);
        }

        if (sensorConeMesh) {
          sensorConeMesh.rotation.y = animTime * 1.4;
        }

        if (aegisShieldMesh) {
          aegisShieldMesh.material.opacity = actionTimer > 0 ? 0.62 : 0.30;
        }

        const cp = Math.cos(orbitPitch);
        camera.position.set(
          Math.sin(orbitYaw) * cp * orbitDist,
          0.95 + Math.sin(orbitPitch) * orbitDist,
          Math.cos(orbitYaw) * cp * orbitDist,
        );
        camera.lookAt(0, 0.9, 0);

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
      <div class="tw-panel tw-modal" style="width:min(1040px,96vw);max-height:92vh;display:flex;flex-direction:column;gap:10px;padding:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <div>
            <strong style="color:#00d8ff;font-size:15px;">3D-LIVE-GALERIE // ALLE 18 EINHEITEN</strong>
            <div class="tw-muted" style="font-size:11px;">Ziehen = Drehen · Mausrad = Zoom · Teamfarbe umschalten · Aktion testen</div>
          </div>
          <button type="button" class="tw-btn" id="tw-gallery-close">✕ Schließen [ESC]</button>
        </div>

        <div id="tw-gallery-strip" style="display:grid;grid-template-columns:repeat(9,minmax(0,1fr));gap:5px;padding-bottom:4px;">
          ${GALLERY_UNITS.map((uid) => {
            const m = getUnitMeta(uid);
            const img = thumbCache.get(uid) || '';
            return `
              <button type="button" class="tw-card is-clickable" data-gallery-unit="${uid}" style="min-width:0;width:100%;padding:4px;display:flex;flex-direction:column;align-items:center;gap:2px;text-align:center;">
                ${img ? `<img src="${img}" alt="${m.name}" style="width:100%;height:50px;object-fit:contain;background:rgba(10,14,22,0.8);border-radius:3px;" />` : `<div style="width:100%;height:50px;display:flex;align-items:center;justify-content:center;background:#0d1117;font-size:10px;">3D</div>`}
                <strong style="font-size:9px;color:#e6edf3;line-height:1.15;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;width:100%;">${m.name}</strong>
                <span class="tw-badge" style="font-size:8px;padding:1px 4px;">${m.unitClass}</span>
              </button>
            `;
          }).join('')}
        </div>

        <div style="position:relative;flex:1;min-height:320px;background:radial-gradient(circle at center, rgba(0,216,255,0.12), #090f17 75%);border:1px solid rgba(0,216,255,0.35);border-radius:6px;overflow:hidden;">
          <canvas id="tw-gallery-canvas" width="760" height="360" style="width:100%;height:100%;min-height:320px;display:block;cursor:grab;"></canvas>
          <div style="position:absolute;left:12px;bottom:12px;background:rgba(11,16,24,0.92);border:1px solid rgba(0,216,255,0.4);padding:8px 10px;border-radius:4px;max-width:460px;">
            <div id="tw-gallery-unit-title" style="color:#00d8ff;font-weight:700;font-size:13px;"></div>
            <div id="tw-gallery-unit-info" style="color:#e6edf3;font-size:11px;margin-top:2px;"></div>
          </div>
          <div style="position:absolute;right:12px;bottom:12px;display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
            ${TEAM_CHOICES.map((t) => `
              <button type="button" class="tw-btn" data-gallery-team="${t.id}" style="font-size:11px;border-left:3px solid ${t.color};">${t.label}</button>
            `).join('')}
            <button type="button" class="tw-btn tw-btn-gold" id="tw-gallery-fire" style="font-size:11px;font-weight:700;">[FEUERN / AKTION TESTEN]</button>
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
      orbitDist = Math.max(2.4, Math.min(9.0, orbitDist + Math.sign(e.deltaY) * 0.45));
    }, { passive: false });

    modalEl.addEventListener('click', (e) => {
      if (e.target === modalEl || e.target.closest?.('#tw-gallery-close')) {
        close();
        return;
      }
      const uBtn = e.target.closest?.('[data-gallery-unit]');
      if (uBtn) {
        selectedUnitId = uBtn.getAttribute('data-gallery-unit');
        buildStageUnit();
        return;
      }
      const tBtn = e.target.closest?.('[data-gallery-team]');
      if (tBtn) {
        selectedTeam = tBtn.getAttribute('data-gallery-team');
        buildStageUnit();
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
    orbitYaw -= dx * 0.012;
    orbitPitch = Math.max(-0.25, Math.min(1.15, orbitPitch + dy * 0.01));
  }

  function onMouseUp() {
    isDragging = false;
    const c = modalEl?.querySelector('#tw-gallery-canvas');
    if (c) c.style.cursor = 'grab';
  }

  function close() {
    if (!openState) return;
    openState = false;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    }
    clearCurrentUnit();
    if (pedestalGroup && scene) {
      scene.remove(pedestalGroup);
      disposeObject3D(pedestalGroup);
      pedestalGroup = null;
    }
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
