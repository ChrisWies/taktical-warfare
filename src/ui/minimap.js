/**
 * TACTICAL WARFARE (v1.4-final) — Tactical Minimap & Sketch Pen (P3)
 * Source: docs/specs/05_SPEC_UI_EDITORS_REPLAY.md §1 & §2
 * Features:
 * - Colorblind-aware tile & team rendering
 * - Accessibility shapes (Circle=Alliance, Triangle=Enemy1, Diamond=Enemy2)
 * - TACTICAL_SKETCH_PEN (RMB 6s fade, max 20 pts, alliance-isolated)
 * - Pre-Battle Ghost-Path (6.0s), ClusterLinks, ReconSweep, CargoDrone Wind-Drift
 */

import { COLORBLIND_PALETTES, MINIMAP_SHAPES } from '../config/balanceConfig.js';
import { TILE } from '../world/arenaRegistry.js';
import { getHexVerticesWorld } from '../world/mazeGenerator.js';

const SKETCH_TTL_SEC = 6.0;
const MAX_SKETCH_POINTS = 20;

const TILE_COLOR_MAP = {
  [TILE.FLOOR]: '#182838',
  [TILE.WALL]: '#68b4e0',
  [TILE.HIGH_WALL]: '#7cc6ef',
  [TILE.CORE_WALL]: '#3b739c',
  [TILE.LOW_WALL]: '#8fd2f7',
  [TILE.CRATE]: '#8b6f47',
  [TILE.WATER]: '#1f6feb',
  [TILE.MUD]: '#182838',
  [TILE.ICE]: '#182838',
  [TILE.BUSH]: '#238636',
  [TILE.START_ZONE]: '#1d5685',
  [TILE.EXTRACTION]: '#9e6a03',
  [TILE.PEDESTAL]: '#d2a8ff',
  [TILE.RESUPPLY]: '#ffb300',
  [TILE.MED_PAD]: '#00e676',
  [TILE.BREACH_WALL]: '#da3633',
  [TILE.JAMMER]: '#a371f7',
};

/**
 * Converts 3D world yaw (fwdX = -sin(yaw), fwdZ = -cos(yaw)) into Canvas 2D angle
 * (+x right, +y down = +z). yaw = 0 faces North (-Z) -> -Math.PI / 2 (UP).
 */
export function computeRadarHeadingAngle(yaw = 0) {
  const rawYaw = Number.isFinite(yaw) ? yaw : 0;
  const radarAngle = Math.atan2(-Math.cos(rawYaw), -Math.sin(rawYaw));
  return radarAngle;
}

export function createMinimap() {
  let canvas = null;
  let ctx2d = null;
  let arena = null;
  let colorblindMode = 'STANDARD';
  let localTeam = 'TEAM_BLUE';
  let sketchStrokes = [];
  let activeStroke = null;
  let pings = [];
  let reconSweeps = [];
  let ghostPaths = [];
  let clusterLinks = [];
  let cargoDrop = null;
  let windVec = { x: 0, z: 0 };
  let roundRadar = false;
  let onMapClick = null;
  let initialized = false;
  const RADAR_VIEW_DIAMETER_M = 70;
  let viewCenterX = null;
  let viewCenterZ = null;

  function resolvePalette() {
    return COLORBLIND_PALETTES[colorblindMode] ?? COLORBLIND_PALETTES.STANDARD;
  }

  function isCurrentArenaHex() {
    return Boolean(arena && (arena.shape === 'hex' || arena.mode === 'hex' || arena.hexVoidMask));
  }

  function traceCanvasHexFrame(cx, cy, r) {
    if (!ctx2d) return;
    ctx2d.beginPath();
    for (let k = 0; k < 6; k += 1) {
      const a = (Math.PI / 3) * k; // flat-top hex matching arena orientation
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (k === 0) ctx2d.moveTo(px, py);
      else ctx2d.lineTo(px, py);
    }
    ctx2d.closePath();
  }

  function getViewport() {
    const cw = canvas?.width || 1;
    const ch = canvas?.height || 1;
    const w = arena?.width || 40;
    const h = arena?.height || 40;
    const isHex = isCurrentArenaHex();
    const pad = (roundRadar || isHex) ? Math.min(cw, ch) * 0.06 : 4;
    const availW = Math.max(1, cw - pad * 2);
    const availH = Math.max(1, ch - pad * 2);
    const useCentered = Math.max(w, h) > RADAR_VIEW_DIAMETER_M && Number.isFinite(viewCenterX) && Number.isFinite(viewCenterZ);
    if (useCentered) {
      const scale = Math.min(availW, availH) / RADAR_VIEW_DIAMETER_M;
      const drawW = w * scale;
      const drawH = h * scale;
      const offsetX = cw * 0.5 - viewCenterX * scale;
      const offsetY = ch * 0.5 - viewCenterZ * scale;
      return { cw, ch, w, h, scale, drawW, drawH, offsetX, offsetY, centered: true };
    }
    const scale = Math.min(availW / w, availH / h);
    const drawW = w * scale;
    const drawH = h * scale;
    const offsetX = (cw - drawW) * 0.5;
    const offsetY = (ch - drawH) * 0.5;
    return { cw, ch, w, h, scale, drawW, drawH, offsetX, offsetY, centered: false };
  }

  function toCanvasCoords(wx, wz) {
    if (!canvas || !arena) return { px: 0, py: 0 };
    const vp = getViewport();
    return {
      px: vp.offsetX + wx * vp.scale,
      py: vp.offsetY + wz * vp.scale,
    };
  }

  function toWorldCoords(px, py) {
    if (!canvas || !arena) return { x: 0, z: 0 };
    const rect = canvas.getBoundingClientRect();
    const vp = getViewport();
    const canvasX = rect.width > 0 ? ((px - rect.left) / rect.width) * vp.cw : 0;
    const canvasY = rect.height > 0 ? ((py - rect.top) / rect.height) * vp.ch : 0;
    return {
      x: Math.max(0, Math.min(vp.w, (canvasX - vp.offsetX) / vp.scale)),
      z: Math.max(0, Math.min(vp.h, (canvasY - vp.offsetY) / vp.scale)),
    };
  }

  function drawUnitShape(px, py, shape, color) {
    if (!ctx2d) return;
    ctx2d.fillStyle = color;
    ctx2d.strokeStyle = '#0d1117';
    ctx2d.lineWidth = 1.2;
    ctx2d.beginPath();
    if (shape === MINIMAP_SHAPES.ALLY) {
      ctx2d.arc(px, py, 4.5, 0, Math.PI * 2);
    } else if (shape === MINIMAP_SHAPES.ENEMY_1) {
      ctx2d.moveTo(px, py - 5);
      ctx2d.lineTo(px + 4.5, py + 4);
      ctx2d.lineTo(px - 4.5, py + 4);
      ctx2d.closePath();
    } else {
      ctx2d.moveTo(px, py - 5);
      ctx2d.lineTo(px + 5, py);
      ctx2d.lineTo(px, py + 5);
      ctx2d.lineTo(px - 5, py);
      ctx2d.closePath();
    }
    ctx2d.fill();
    ctx2d.stroke();
  }

  function bindCanvasEvents(targetCanvas) {
    if (!targetCanvas || typeof window === 'undefined') return;
    targetCanvas.addEventListener('contextmenu', (e) => e.preventDefault());
    targetCanvas.addEventListener('mousedown', (e) => {
      const worldPos = toWorldCoords(e.clientX, e.clientY);
      if (e.button === 2) {
        activeStroke = {
          team: localTeam,
          ttl: SKETCH_TTL_SEC,
          points: [worldPos],
        };
      } else if (e.button === 0) {
        onMapClick?.(worldPos, e);
      }
    });
    targetCanvas.addEventListener('mousemove', (e) => {
      if (!activeStroke) return;
      if (activeStroke.points.length >= MAX_SKETCH_POINTS) return;
      activeStroke.points.push(toWorldCoords(e.clientX, e.clientY));
    });
    window.addEventListener('mouseup', () => {
      if (activeStroke && activeStroke.points.length > 0) {
        sketchStrokes.push(activeStroke);
      }
      activeStroke = null;
    });
  }

  return {
    init(ctx = {}) {
      canvas = ctx.canvas ?? null;
      ctx2d = canvas?.getContext?.('2d') ?? null;
      arena = ctx.arena ?? null;
      colorblindMode = ctx.colorblind ?? 'STANDARD';
      localTeam = ctx.localTeam ?? 'TEAM_BLUE';
      roundRadar = Boolean(ctx.roundRadar);
      onMapClick = ctx.onMapClick ?? null;
      if (canvas && !canvas.__twBound) {
        canvas.__twBound = true;
        bindCanvasEvents(canvas);
      }
      initialized = true;
    },

    setRoundRadar(enabled) {
      roundRadar = Boolean(enabled);
    },

    setArena(nextArena) {
      arena = nextArena;
    },

    setColorblind(mode) {
      if (COLORBLIND_PALETTES[mode]) colorblindMode = mode;
    },

    setLocalTeam(team) {
      localTeam = team || 'TEAM_BLUE';
    },

    addSketchPoint(wx, wz, team = localTeam) {
      const stroke = { team, ttl: SKETCH_TTL_SEC, points: [{ x: wx, z: wz }] };
      sketchStrokes.push(stroke);
      return stroke;
    },

    addPing(x, z, type = 'SMART_PING', team = localTeam) {
      pings.push({ x, z, type, team, ttl: 5.0 });
    },

    setGhostPaths(paths = []) {
      ghostPaths = Array.isArray(paths) ? paths : [];
    },

    setClusterLinks(links = []) {
      clusterLinks = Array.isArray(links) ? links : [];
    },

    setReconSweeps(sweeps = []) {
      reconSweeps = Array.isArray(sweeps) ? sweeps : [];
    },

    setCargoDrop(drop, wind = { x: 0, z: 0 }) {
      cargoDrop = drop;
      windVec = wind ?? { x: 0, z: 0 };
    },

    render({ bots = [], activeBotId = '', drone = null } = {}) {
      if (!ctx2d || !canvas || !arena) return;
      const centerBot = activeBotId ? bots.find((b) => b && b.id === activeBotId && b.hp > 0) : null;
      if (drone && Number.isFinite(drone.x) && Number.isFinite(drone.z)) {
        viewCenterX = drone.x;
        viewCenterZ = drone.z;
      } else if (centerBot && Number.isFinite(centerBot.x) && Number.isFinite(centerBot.z)) {
        viewCenterX = centerBot.x;
        viewCenterZ = centerBot.z;
      } else {
        viewCenterX = null;
        viewCenterZ = null;
      }
      const isHexArena = isCurrentArenaHex();
      const vp = getViewport();
      const { cw, ch } = vp;
      const cx = cw * 0.5;
      const cy = ch * 0.5;
      const radius = Math.min(cw, ch) * 0.48;

      ctx2d.clearRect(0, 0, cw, ch);
      ctx2d.save();
      if (isHexArena) {
        traceCanvasHexFrame(cx, cy, radius);
        ctx2d.clip();
      } else if (roundRadar) {
        ctx2d.beginPath();
        ctx2d.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx2d.clip();
      }
      ctx2d.fillStyle = '#09121c';
      ctx2d.fillRect(0, 0, cw, ch);

      const grid = arena.grid ?? [];
      const rows = arena.height || grid.length || 1;
      const cols = arena.width || grid[0]?.length || 1;
      const hexVerts = isHexArena
        ? getHexVerticesWorld(cols, rows).map((v) => toCanvasCoords(v.x, v.z))
        : null;

      const traceHexPath = () => {
        if (!hexVerts) return;
        ctx2d.beginPath();
        hexVerts.forEach((pt, idx) => {
          if (idx === 0) ctx2d.moveTo(pt.px, pt.py);
          else ctx2d.lineTo(pt.px, pt.py);
        });
        ctx2d.closePath();
      };

      ctx2d.save();
      if (isHexArena && hexVerts) {
        traceHexPath();
        ctx2d.fillStyle = '#101d2b';
        ctx2d.fill();
        ctx2d.clip();
      }

      const cellW = vp.scale;
      const cellH = vp.scale;
      const ez = arena.enemyHomeZone && arena.enemyHomeZone.active !== false ? arena.enemyHomeZone : null;
      for (let z = 0; z < rows; z += 1) {
        const row = grid[z];
        if (!row) continue;
        for (let x = 0; x < cols; x += 1) {
          if (isHexArena && arena.hexVoidMask?.[z]?.[x] === 1) continue;
          const tile = row[x];
          const inEnemyHome = Boolean(
            ez && tile !== TILE.EXTRACTION && tile !== TILE.WALL && tile !== TILE.HIGH_WALL && tile !== TILE.CORE_WALL
            && x >= ez.x0 && x <= ez.x1 && z >= ez.z0 && z <= ez.z1,
          );
          ctx2d.fillStyle = inEnemyHome ? '#6b1d26' : (TILE_COLOR_MAP[tile] ?? '#182838');
          ctx2d.fillRect(vp.offsetX + x * cellW, vp.offsetY + z * cellH, Math.ceil(cellW), Math.ceil(cellH));
        }
      }

      // Subtle 6-sided honeycomb grid overlay for hex arenas
      if (isHexArena && typeof ctx2d.stroke === 'function') {
        const hexR = Math.max(9, Math.min(vp.drawW, vp.drawH) / 14);
        const stepX = hexR * 1.5;
        const stepY = hexR * Math.sqrt(3);
        ctx2d.strokeStyle = 'rgba(140, 212, 250, 0.14)';
        ctx2d.lineWidth = 0.8;
        const minX = vp.offsetX - stepX;
        const maxX = vp.offsetX + vp.drawW + stepX;
        const minY = vp.offsetY - stepY;
        const maxY = vp.offsetY + vp.drawH + stepY;
        let colIdx = 0;
        for (let hx = minX; hx <= maxX; hx += stepX) {
          const yShift = (colIdx % 2 === 0 ? 0 : stepY * 0.5);
          for (let hy = minY + yShift; hy <= maxY; hy += stepY) {
            ctx2d.beginPath();
            for (let k = 0; k < 6; k += 1) {
              const a = (Math.PI / 3) * k;
              const px = hx + Math.cos(a) * hexR;
              const py = hy + Math.sin(a) * hexR;
              if (k === 0) ctx2d.moveTo(px, py);
              else ctx2d.lineTo(px, py);
            }
            ctx2d.closePath();
            ctx2d.stroke();
          }
          colIdx += 1;
        }
      }

      // Radar concentric range rings + tactical crosshair
      ctx2d.strokeStyle = 'rgba(126, 200, 242, 0.2)';
      ctx2d.lineWidth = 1;
      for (const frac of [0.33, 0.66, 0.96]) {
        ctx2d.beginPath();
        ctx2d.arc(cx, cy, radius * frac, 0, Math.PI * 2);
        ctx2d.stroke();
      }
      ctx2d.beginPath();
      ctx2d.moveTo(cx - radius, cy);
      ctx2d.lineTo(cx + radius, cy);
      ctx2d.moveTo(cx, cy - radius);
      ctx2d.lineTo(cx, cy + radius);
      ctx2d.stroke();

      // Active bot OR Commander Drone FOV cone (aligned strictly with 3D fwd = (-sin(yaw), -cos(yaw)))
      const hasDrone = Boolean(drone && drone.active !== false && Number.isFinite(drone.x) && Number.isFinite(drone.z));
      const activeBot = hasDrone ? null : bots.find((b) => b && b.id === activeBotId && b.hp > 0);
      const fovOrigin = hasDrone ? drone : activeBot;
      if (fovOrigin) {
        const { px, py } = toCanvasCoords(fovOrigin.x, fovOrigin.z);
        const radarAngle = computeRadarHeadingAngle(fovOrigin.yaw);
        const coneRadius = Math.max(24, Math.min(vp.drawW, vp.drawH) * 0.32);
        ctx2d.fillStyle = hasDrone ? 'rgba(0, 229, 255, 0.26)' : 'rgba(0, 216, 255, 0.22)';
        ctx2d.beginPath();
        ctx2d.moveTo(px, py);
        ctx2d.arc(px, py, coneRadius, radarAngle - 0.52, radarAngle + 0.52);
        ctx2d.closePath();
        ctx2d.fill();
        ctx2d.strokeStyle = hasDrone ? 'rgba(140, 240, 255, 0.85)' : 'rgba(140, 228, 255, 0.65)';
        ctx2d.lineWidth = 1.25;
        ctx2d.beginPath();
        ctx2d.moveTo(px, py);
        ctx2d.lineTo(px + Math.cos(radarAngle) * coneRadius, py + Math.sin(radarAngle) * coneRadius);
        ctx2d.stroke();
      }

      // Cluster links (TETHER / TRIGGER / FALLBACK)
      for (const link of clusterLinks) {
        const from = toCanvasCoords(link.fromX ?? 0, link.fromZ ?? 0);
        const to = toCanvasCoords(link.toX ?? 0, link.toZ ?? 0);
        ctx2d.strokeStyle = link.type === 'TRIGGER' ? '#ffc400' : link.type === 'FALLBACK' ? '#ff1744' : '#00d8ff';
        ctx2d.lineWidth = 1.5;
        ctx2d.beginPath();
        ctx2d.moveTo(from.px, from.py);
        ctx2d.lineTo(to.px, to.py);
        ctx2d.stroke();
      }

      // Pre-Battle Ghost-Paths (6.0s preview)
      for (const path of ghostPaths) {
        if (!Array.isArray(path) || path.length < 2) continue;
        ctx2d.strokeStyle = 'rgba(0, 216, 255, 0.65)';
        ctx2d.setLineDash([4, 3]);
        ctx2d.lineWidth = 1.5;
        ctx2d.beginPath();
        path.forEach((pt, idx) => {
          const { px, py } = toCanvasCoords(pt.x, pt.z);
          if (idx === 0) ctx2d.moveTo(px, py);
          else ctx2d.lineTo(px, py);
        });
        ctx2d.stroke();
        ctx2d.setLineDash([]);
      }

      // Recon sweeps
      for (const sweep of reconSweeps) {
        const a = toCanvasCoords(sweep.x1 ?? 0, sweep.z1 ?? 0);
        const b = toCanvasCoords(sweep.x2 ?? 0, sweep.z2 ?? 0);
        ctx2d.strokeStyle = '#00e676';
        ctx2d.lineWidth = 2;
        ctx2d.beginPath();
        ctx2d.moveTo(a.px, a.py);
        ctx2d.lineTo(b.px, b.py);
        ctx2d.stroke();
      }

      // Cargo Drone target + wind drift arrow
      if (cargoDrop) {
        const { px, py } = toCanvasCoords(cargoDrop.x, cargoDrop.z);
        ctx2d.strokeStyle = '#ffd600';
        ctx2d.lineWidth = 1.5;
        ctx2d.strokeRect(px - 5, py - 5, 10, 10);
        const driftX = px + (windVec.x ?? 0) * 8;
        const driftY = py + (windVec.z ?? 0) * 8;
        ctx2d.beginPath();
        ctx2d.moveTo(px, py);
        ctx2d.lineTo(driftX, driftY);
        ctx2d.stroke();
      }

      // Units with Colorblind Palette + Accessibility Shapes
      const pal = resolvePalette();
      for (const bot of bots) {
        if (!bot || bot.hp <= 0) continue;
        const { px, py } = toCanvasCoords(bot.x, bot.z);
        let shape = MINIMAP_SHAPES.ENEMY_1;
        let color = pal.TEAM_RED ?? '#FF3D00';
        if (bot.team === localTeam) {
          shape = MINIMAP_SHAPES.ALLY;
          color = pal.TEAM_BLUE ?? '#2979FF';
        } else if (bot.team === 'TEAM_GOLD' || bot.team === 'TEAM_GREEN' || bot.team === 'NEUTRAL_HOSTILE') {
          shape = MINIMAP_SHAPES.ENEMY_2;
          color = pal.TEAM_GOLD ?? '#FFD600';
        }
        drawUnitShape(px, py, shape, color);
        if (bot.id === activeBotId) {
          ctx2d.strokeStyle = '#ffd600';
          ctx2d.lineWidth = 1.5;
          ctx2d.beginPath();
          ctx2d.arc(px, py, 7, 0, Math.PI * 2);
          ctx2d.stroke();
        }
      }

      // Commander Drone symbol on radar
      if (hasDrone) {
        const { px, py } = toCanvasCoords(drone.x, drone.z);
        const arm = 5.5;
        ctx2d.save();
        ctx2d.strokeStyle = '#0d1117';
        ctx2d.lineWidth = 3;
        ctx2d.beginPath();
        ctx2d.moveTo(px - arm, py - arm);
        ctx2d.lineTo(px + arm, py + arm);
        ctx2d.moveTo(px + arm, py - arm);
        ctx2d.lineTo(px - arm, py + arm);
        ctx2d.stroke();

        ctx2d.strokeStyle = '#00e5ff';
        ctx2d.lineWidth = 1.6;
        ctx2d.beginPath();
        ctx2d.moveTo(px - arm, py - arm);
        ctx2d.lineTo(px + arm, py + arm);
        ctx2d.moveTo(px + arm, py - arm);
        ctx2d.lineTo(px - arm, py + arm);
        ctx2d.stroke();

        for (const [ox, oy] of [[-arm, -arm], [arm, -arm], [arm, arm], [-arm, arm]]) {
          ctx2d.fillStyle = '#09121c';
          ctx2d.strokeStyle = '#00e5ff';
          ctx2d.lineWidth = 1.2;
          ctx2d.beginPath();
          ctx2d.arc(px + ox, py + oy, 2.2, 0, Math.PI * 2);
          ctx2d.fill();
          ctx2d.stroke();
        }
        ctx2d.fillStyle = '#ffd600';
        ctx2d.strokeStyle = '#0d1117';
        ctx2d.lineWidth = 1.2;
        ctx2d.beginPath();
        ctx2d.arc(px, py, 2.8, 0, Math.PI * 2);
        ctx2d.fill();
        ctx2d.stroke();
        ctx2d.restore();
      }

      // Alliance-isolated TACTICAL_SKETCH_PEN strokes (6s fade)
      const allStrokes = activeStroke ? [...sketchStrokes, activeStroke] : sketchStrokes;
      for (const stroke of allStrokes) {
        if (stroke.team !== localTeam || stroke.points.length === 0) continue;
        ctx2d.strokeStyle = `rgba(255, 214, 0, ${Math.min(1, stroke.ttl / SKETCH_TTL_SEC).toFixed(2)})`;
        ctx2d.lineWidth = 2;
        ctx2d.beginPath();
        stroke.points.forEach((pt, idx) => {
          const { px, py } = toCanvasCoords(pt.x, pt.z);
          if (idx === 0) ctx2d.moveTo(px, py);
          else ctx2d.lineTo(px, py);
        });
        ctx2d.stroke();
      }

      // Pings
      for (const ping of pings) {
        if (ping.team !== localTeam) continue;
        const { px, py } = toCanvasCoords(ping.x, ping.z);
        ctx2d.strokeStyle = ping.type === 'GHOST_PING' ? '#d500f9' : '#00d8ff';
        ctx2d.lineWidth = 2;
        ctx2d.beginPath();
        ctx2d.arc(px, py, 6, 0, Math.PI * 2);
        ctx2d.stroke();
      }

      ctx2d.restore();

      // Crisp 6-sided hex perimeter outline
      if (isHexArena && hexVerts) {
        traceHexPath();
        ctx2d.strokeStyle = 'rgba(126, 200, 242, 0.85)';
        ctx2d.lineWidth = 2;
        ctx2d.stroke();
      }

      // Wind Compass Rose (top-right inner corner)
      const compX = cw - 20;
      const compY = 20;
      ctx2d.strokeStyle = 'rgba(0, 216, 255, 0.55)';
      ctx2d.lineWidth = 1.2;
      ctx2d.beginPath();
      ctx2d.arc(compX, compY, 10, 0, Math.PI * 2);
      ctx2d.stroke();
      const wx = Number(windVec.x ?? 0.5);
      const wz = Number(windVec.z ?? -0.5);
      const wLen = Math.hypot(wx, wz) || 1;
      ctx2d.strokeStyle = '#ffd600';
      ctx2d.beginPath();
      ctx2d.moveTo(compX, compY);
      ctx2d.lineTo(compX + (wx / wLen) * 8, compY + (wz / wLen) * 8);
      ctx2d.stroke();

      ctx2d.restore();
      if (isHexArena) {
        ctx2d.strokeStyle = 'rgba(0, 216, 255, 0.75)';
        ctx2d.lineWidth = 2;
        traceCanvasHexFrame(cx, cy, radius);
        ctx2d.stroke();
      } else if (roundRadar) {
        ctx2d.strokeStyle = 'rgba(0, 216, 255, 0.65)';
        ctx2d.lineWidth = 2;
        ctx2d.beginPath();
        ctx2d.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx2d.stroke();
      }
    },

    update(dt = 0, ctx = {}) {
      for (let i = sketchStrokes.length - 1; i >= 0; i -= 1) {
        sketchStrokes[i].ttl -= dt;
        if (sketchStrokes[i].ttl <= 0) sketchStrokes.splice(i, 1);
      }
      for (let i = pings.length - 1; i >= 0; i -= 1) {
        pings[i].ttl -= dt;
        if (pings[i].ttl <= 0) pings.splice(i, 1);
      }
      if (ctx.bots) {
        this.render({ bots: ctx.bots, activeBotId: ctx.activeBotId ?? '', drone: ctx.drone ?? null });
      }
    },

    exportState() {
      return {
        initialized,
        colorblindMode,
        localTeam,
        roundRadar,
        sketchCount: sketchStrokes.length,
        pingCount: pings.length,
      };
    },

    importState(snapshot) {
      if (!snapshot || typeof snapshot !== 'object') return;
      if (snapshot.colorblindMode) this.setColorblind(snapshot.colorblindMode);
      if (snapshot.localTeam) this.setLocalTeam(snapshot.localTeam);
      if (typeof snapshot.roundRadar === 'boolean') this.setRoundRadar(snapshot.roundRadar);
    },

    dispose() {
      sketchStrokes = [];
      pings = [];
      activeStroke = null;
      initialized = false;
    },
  };
}

export const minimap = createMinimap();
export const init = (ctx) => minimap.init(ctx);
export const update = (dt, ctx) => minimap.update(dt, ctx);
export const exportState = () => minimap.exportState();
export const importState = (s) => minimap.importState(s);
export const dispose = () => minimap.dispose();
