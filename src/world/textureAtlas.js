/**
 * TACTICAL WARFARE (v1.4-final) — Procedural Texture Atlas & Palette Manager
 * Source: docs/specs/02_SPEC_ARENA_WORLD_RENDERER.md §1 & §3
 * Generates 4x4 tile atlases (128px-512px cells), season palettes, optional high/ultra
 * normal/roughness maps, camo tints, battle scars, squad emblem baking, dynamic scorch
 * decals, and live colorblind palette lookups. Works in Browser & headless Node.js.
 */

import * as THREE from 'three';
import {
  CAMO_SKINS_CATALOG,
  COLORBLIND_PALETTES,
  GRAPHICS_PRESETS,
  SEASONS_CONFIG,
  SQUAD_EMBLEM_CATALOG,
  USER_SETTINGS_DEFAULTS,
} from '../config/balanceConfig.js';

export const ATLAS_GRID = 4;

export const ATLAS_SLOTS = Object.freeze({
  FLOOR: 0,
  WALL: 1,
  CEILING: 2,
  LOW_WALL: 3,
  SILL: 4,
  WINDOW: 5,
  CRATE: 6,
  START_ZONE: 7,
  EXTRACTION: 8,
  COLUMN_SPAWN: 9,
  PEDESTAL: 10,
  RESUPPLY: 11,
  HEX_SHIELD: 12,
  DECAL_BULLET: 13,
  DECAL_SCORCH: 14,
  ICE_MUD: 15,
});

export const ARENA_THEMES = Object.freeze({
  ARMY_BLUE: Object.freeze({
    floor: '#4B5F78',
    floorLine: '#5E7591',
    wall: '#5C7390',
    wallTrim: '#3A4B61',
    wallRail: '#89A1BE',
    wallStripe: '#EAB308',
    ceiling: '#3E5066',
    lowWall: '#6B83A1',
    lowWallTop: '#89A1BE',
    sill: '#748BA8',
    crate: '#8B6B40',
    crateTrim: '#543D20',
    column: '#586E8A',
    pedestal: '#4A5D75',
    breachBase: '#6E6666',
    breachStripe: '#9E3B33',
    fog: '#6D85A3',
    skyTop: '#9EC9F2',
    skyBottom: '#6D85A3',
    hemiGround: '#5C6E84',
  }),
  TACTICAL_SLATE: Object.freeze({
    floor: '#647082',
    floorLine: '#545E6E',
    wall: '#788292',
    wallTrim: '#4E5868',
    wallRail: '#A4AEBD',
    wallStripe: '#EAB308',
    ceiling: '#566070',
    lowWall: '#788292',
    lowWallTop: '#A4AEBD',
    sill: '#7E8898',
    crate: '#8B6B40',
    crateTrim: '#543D20',
    column: '#6F798A',
    pedestal: '#5E6878',
    breachBase: '#6E6666',
    breachStripe: '#9E3B33',
    fog: '#94A3B8',
    skyTop: '#DCE6F5',
    skyBottom: '#94A3B8',
    hemiGround: '#475569',
  }),
  DESERT_SAND: Object.freeze({
    floor: '#9E8262',
    floorLine: '#856B4E',
    wall: '#7D6448',
    wallTrim: '#594530',
    wallRail: '#C4A882',
    wallStripe: '#FF9100',
    ceiling: '#69533B',
    lowWall: '#8E7355',
    lowWallTop: '#B89B78',
    sill: '#886E51',
    crate: '#8B6239',
    crateTrim: '#54391F',
    column: '#765E44',
    pedestal: '#5C4934',
    breachBase: '#7D6448',
    breachStripe: '#B84A2C',
    fog: '#B59B7A',
    skyTop: '#DCE6F5',
    skyBottom: '#B59B7A',
    hemiGround: '#6B563E',
  }),
  ARCTIC_ICE: Object.freeze({
    floor: '#8CA3B5',
    floorLine: '#728B9E',
    wall: '#627B91',
    wallTrim: '#3E5468',
    wallRail: '#B8CEDE',
    wallStripe: '#00E5FF',
    ceiling: '#4D657A',
    lowWall: '#7690A6',
    lowWallTop: '#B9CAD9',
    sill: '#829BAE',
    crate: '#6E5640',
    crateTrim: '#453528',
    column: '#587288',
    pedestal: '#445B6E',
    breachBase: '#647687',
    breachStripe: '#00B8D4',
    fog: '#A6BED1',
    skyTop: '#C9E2F5',
    skyBottom: '#A6BED1',
    hemiGround: '#546B7D',
  }),
});

export const ARENA_THEME_IDS = Object.freeze(Object.keys(ARENA_THEMES));

export const SEASON_PALETTES = Object.freeze({
  INDUSTRIAL: ARENA_THEMES.ARMY_BLUE,
  SUMMER: Object.freeze({
    floor: '#7a705b',
    floorLine: '#635a48',
    wall: '#8c7e65',
    wallTrim: '#5c5240',
    wallStripe: '#ff9100',
    ceiling: '#4c453a',
    lowWall: '#998b70',
    lowWallTop: '#b8aa8d',
    sill: '#786d59',
    crate: '#8b6239',
    crateTrim: '#54391f',
    column: '#6f6b5a',
    pedestal: '#3a3830',
    bush: '#436932',
    fog: '#2f2c24',
    skyTop: '#6c8ab0',
    skyBottom: '#8c7a60',
  }),
  AUTUMN: Object.freeze({
    floor: '#5c5147',
    floorLine: '#473e36',
    wall: '#6e5a4f',
    wallTrim: '#3d302a',
    wallStripe: '#e07a2c',
    ceiling: '#332c28',
    lowWall: '#7d685c',
    lowWallTop: '#9c8373',
    sill: '#635349',
    crate: '#7f4d28',
    crateTrim: '#4c2c16',
    column: '#5e5650',
    pedestal: '#302b28',
    bush: '#a84420',
    fog: '#282320',
    skyTop: '#566170',
    skyBottom: '#6a5244',
  }),
  WINTER: Object.freeze({
    floor: '#dce7f2',
    floorLine: '#b8cadb',
    wall: '#58697a',
    wallTrim: '#33414f',
    wallStripe: '#00e5ff',
    ceiling: '#3e4d5c',
    lowWall: '#6f8496',
    lowWallTop: '#b9cad9',
    sill: '#7d92a3',
    crate: '#6e5640',
    crateTrim: '#453528',
    column: '#4e6c7c',
    pedestal: '#263440',
    bush: '#6c828c',
    fog: '#283647',
    skyTop: '#7a9ab8',
    skyBottom: '#9fb4c7',
  }),
});

export const CAMO_TINTS = Object.freeze({
  DEFAULT: '#7f8c9a',
  DESERT_CAMO: '#c2a673',
  ARCTIC_WHITE: '#cfd8dc',
  NIGHT_CARBON: '#2f3640',
  GOLD_ACE: '#d4af37',
  OBSIDIAN_COMMAND: '#1c232d',
  BASTION_CAMO: '#546e5a',
});

export const BATTLE_SCARS = Object.freeze({
  0: Object.freeze({ rank: 0, stars: 0, sootAlpha: 0, stripe: false, visorGlow: 1.0 }),
  1: Object.freeze({ rank: 1, stars: 1, sootAlpha: 0.16, stripe: false, visorGlow: 1.15 }),
  2: Object.freeze({ rank: 2, stars: 2, sootAlpha: 0.28, stripe: false, visorGlow: 1.35 }),
  3: Object.freeze({ rank: 3, stars: 3, sootAlpha: 0.36, stripe: true, visorGlow: 1.6 }),
});

function hasCanvas2D() {
  return typeof document !== 'undefined' && typeof document.createElement === 'function';
}

function hexToRgb(hex) {
  const clean = String(hex || '#808080').replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function hash2d(x, y, seed = 7) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

export function getTileUV(slot, texSize = 128, flipY = true) {
  const col = slot % ATLAS_GRID;
  const row = Math.floor(slot / ATLAS_GRID);
  const atlasSize = texSize * ATLAS_GRID;
  const inset = 0.5 / atlasSize;
  const step = 1 / ATLAS_GRID;
  const u0 = col * step + inset;
  const u1 = (col + 1) * step - inset;
  const v0 = flipY ? 1 - (row + 1) * step + inset : row * step + inset;
  const v1 = flipY ? 1 - row * step - inset : (row + 1) * step - inset;
  return { u0, v0, u1, v1 };
}

function drawNoiseOverlay(ctx, x0, y0, cell, alpha = 0.08, seed = 1) {
  const step = Math.max(2, Math.floor(cell / 32));
  for (let y = 0; y < cell; y += step) {
    for (let x = 0; x < cell; x += step) {
      const r = hash2d(x, y, seed);
      const shade = r > 0.5 ? 255 : 0;
      ctx.fillStyle = `rgba(${shade},${shade},${shade},${(r * alpha).toFixed(3)})`;
      ctx.fillRect(x0 + x, y0 + y, step, step);
    }
  }
}

function drawSeamlessHoneycomb(ctx, x0, y0, cell, strokeStyle, fillStyle = null, lineWidth = 1.5) {
  const W = cell / 2;
  const H = cell / 3;
  const a = W / 3;
  const b = H / 2;

  const drawHex = (cx, cy, withFill) => {
    ctx.beginPath();
    ctx.moveTo(cx - a, cy);
    ctx.lineTo(cx - a * 0.5, cy - b);
    ctx.lineTo(cx + a * 0.5, cy - b);
    ctx.lineTo(cx + a, cy);
    ctx.lineTo(cx + a * 0.5, cy + b);
    ctx.lineTo(cx - a * 0.5, cy + b);
    ctx.closePath();
    if (withFill && fillStyle) {
      ctx.fillStyle = fillStyle;
      ctx.fill();
    }
    ctx.stroke();
  };

  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  for (let row = -1; row <= 4; row += 1) {
    for (let col = -1; col <= 3; col += 1) {
      drawHex(x0 + col * W, y0 + row * H, (row + col) % 2 === 0);
      drawHex(x0 + (col + 0.5) * W, y0 + (row + 0.5) * H, (row + col + 1) % 2 === 0);
    }
  }
}

function drawCell(ctx, slot, cell, pal) {
  const col = slot % ATLAS_GRID;
  const row = Math.floor(slot / ATLAS_GRID);
  const x0 = col * cell;
  const y0 = row * cell;
  const p = (f) => Math.round(cell * f);

  ctx.save();
  ctx.beginPath();
  ctx.rect(x0, y0, cell, cell);
  ctx.clip();

  switch (slot) {
    case ATLAS_SLOTS.FLOOR: {
      ctx.fillStyle = pal.floor;
      ctx.fillRect(x0, y0, cell, cell);
      drawNoiseOverlay(ctx, x0, y0, cell, 0.055, 1);
      // Low-contrast subtle matte concrete seam / honeycomb grid
      drawSeamlessHoneycomb(
        ctx,
        x0,
        y0,
        cell,
        pal.floorLine,
        'rgba(255,255,255,0.03)',
        Math.max(1, p(0.018)),
      );
      break;
    }
    case ATLAS_SLOTS.WALL: {
      ctx.fillStyle = pal.wall;
      ctx.fillRect(x0, y0, cell, cell);
      drawNoiseOverlay(ctx, x0, y0, cell, 0.06, 2);
      // Subtle top steel rail (stahlschiene oben) with bright bevel, undercut shadow & rivets
      const railColor = pal.wallRail ?? pal.lowWallTop;
      ctx.fillStyle = railColor;
      ctx.fillRect(x0, y0, cell, p(0.10));
      ctx.fillStyle = 'rgba(235, 242, 250, 0.45)';
      ctx.fillRect(x0, y0, cell, Math.max(1, p(0.02)));
      ctx.fillStyle = 'rgba(11, 15, 23, 0.45)';
      ctx.fillRect(x0, y0 + p(0.10), cell, Math.max(1, p(0.02)));
      // structural base plinth
      ctx.fillStyle = pal.wallTrim;
      ctx.fillRect(x0, y0 + p(0.84), cell, p(0.16));
      // recessed neutral dark slate armor panels
      ctx.strokeStyle = 'rgba(15, 20, 28, 0.28)';
      ctx.lineWidth = Math.max(1, p(0.02));
      ctx.strokeRect(x0 + p(0.08), y0 + p(0.16), p(0.84), p(0.62));
      ctx.beginPath();
      ctx.moveTo(x0 + p(0.5), y0 + p(0.16));
      ctx.lineTo(x0 + p(0.5), y0 + p(0.78));
      ctx.stroke();
      // small rail rivets
      ctx.fillStyle = 'rgba(15, 20, 28, 0.42)';
      const rSize = Math.max(2, p(0.025));
      for (const rx of [0.14, 0.5, 0.86]) {
        ctx.fillRect(x0 + p(rx) - rSize * 0.5, y0 + p(0.05) - rSize * 0.5, rSize, rSize);
      }
      // subtle tactical accent stripe above plinth
      ctx.fillStyle = pal.wallStripe;
      ctx.fillRect(x0 + p(0.08), y0 + p(0.79), p(0.84), Math.max(2, p(0.025)));
      break;
    }
    case ATLAS_SLOTS.CEILING: {
      ctx.fillStyle = pal.ceiling;
      ctx.fillRect(x0, y0, cell, cell);
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = Math.max(1, p(0.02));
      for (let i = 0; i < 4; i += 1) {
        const y = y0 + p(i * 0.25);
        ctx.strokeRect(x0 + 1, y, cell - 2, p(0.25));
      }
      break;
    }
    case ATLAS_SLOTS.LOW_WALL: {
      ctx.fillStyle = pal.lowWall;
      ctx.fillRect(x0, y0, cell, cell);
      drawNoiseOverlay(ctx, x0, y0, cell, 0.06, 4);
      // Subtle top steel rail (stahlschiene oben) with highlight, undercut & rivets
      ctx.fillStyle = pal.lowWallTop;
      ctx.fillRect(x0, y0, cell, p(0.16));
      ctx.fillStyle = 'rgba(235, 242, 250, 0.45)';
      ctx.fillRect(x0, y0, cell, Math.max(1, p(0.025)));
      ctx.fillStyle = 'rgba(11, 15, 23, 0.45)';
      ctx.fillRect(x0, y0 + p(0.16), cell, Math.max(1, p(0.025)));
      ctx.fillStyle = 'rgba(15, 20, 28, 0.42)';
      const rSize = Math.max(2, p(0.028));
      for (const rx of [0.16, 0.5, 0.84]) {
        ctx.fillRect(x0 + p(rx) - rSize * 0.5, y0 + p(0.08) - rSize * 0.5, rSize, rSize);
      }
      // Subtle panel seam
      ctx.strokeStyle = 'rgba(15, 20, 28, 0.26)';
      ctx.lineWidth = Math.max(1, p(0.018));
      ctx.strokeRect(x0 + p(0.08), y0 + p(0.24), p(0.84), p(0.46));
      // Clean dark steel lower kickplate with restrained tactical trim
      ctx.fillStyle = pal.wallTrim;
      ctx.fillRect(x0, y0 + p(0.78), cell, p(0.22));
      ctx.fillStyle = pal.wallStripe;
      ctx.fillRect(x0 + p(0.08), y0 + p(0.76), p(0.84), Math.max(2, p(0.025)));
      break;
    }
    case ATLAS_SLOTS.SILL: {
      ctx.fillStyle = pal.sill;
      ctx.fillRect(x0, y0, cell, cell);
      drawNoiseOverlay(ctx, x0, y0, cell, 0.07, 5);
      ctx.fillStyle = pal.lowWallTop;
      ctx.fillRect(x0, y0, cell, p(0.14));
      // small jagged broken glass teeth along sill rim
      ctx.fillStyle = 'rgba(130, 225, 255, 0.65)';
      ctx.beginPath();
      ctx.moveTo(x0 + p(0.1), y0 + p(0.14));
      ctx.lineTo(x0 + p(0.22), y0 + p(0.03));
      ctx.lineTo(x0 + p(0.32), y0 + p(0.14));
      ctx.lineTo(x0 + p(0.68), y0 + p(0.14));
      ctx.lineTo(x0 + p(0.78), y0 + p(0.04));
      ctx.lineTo(x0 + p(0.9), y0 + p(0.14));
      ctx.closePath();
      ctx.fill();
      break;
    }
    case ATLAS_SLOTS.WINDOW: {
      ctx.fillStyle = 'rgba(90, 195, 240, 0.34)';
      ctx.fillRect(x0, y0, cell, cell);
      ctx.strokeStyle = '#384654';
      ctx.lineWidth = Math.max(3, p(0.09));
      ctx.strokeRect(x0 + p(0.04), y0 + p(0.04), cell - p(0.08), cell - p(0.08));
      // diagonal specular glint
      ctx.strokeStyle = 'rgba(220, 248, 255, 0.55)';
      ctx.lineWidth = Math.max(2, p(0.05));
      ctx.beginPath();
      ctx.moveTo(x0 + p(0.18), y0 + p(0.76));
      ctx.lineTo(x0 + p(0.72), y0 + p(0.2));
      ctx.stroke();
      break;
    }
    case ATLAS_SLOTS.CRATE: {
      ctx.fillStyle = pal.crate;
      ctx.fillRect(x0, y0, cell, cell);
      drawNoiseOverlay(ctx, x0, y0, cell, 0.09, 7);
      ctx.strokeStyle = pal.crateTrim;
      ctx.lineWidth = Math.max(3, p(0.09));
      ctx.strokeRect(x0 + p(0.05), y0 + p(0.05), cell - p(0.1), cell - p(0.1));
      ctx.beginPath();
      ctx.moveTo(x0 + p(0.1), y0 + p(0.1));
      ctx.lineTo(x0 + p(0.9), y0 + p(0.9));
      ctx.moveTo(x0 + p(0.9), y0 + p(0.1));
      ctx.lineTo(x0 + p(0.1), y0 + p(0.9));
      ctx.stroke();
      ctx.fillStyle = '#ffd600';
      ctx.fillRect(x0 + p(0.38), y0 + p(0.42), p(0.24), p(0.16));
      break;
    }
    case ATLAS_SLOTS.START_ZONE: {
      ctx.fillStyle = '#14263b';
      ctx.fillRect(x0, y0, cell, cell);
      ctx.strokeStyle = '#2979ff';
      ctx.lineWidth = Math.max(2, p(0.06));
      ctx.strokeRect(x0 + p(0.05), y0 + p(0.05), cell - p(0.1), cell - p(0.1));
      ctx.fillStyle = 'rgba(41, 121, 255, 0.25)';
      ctx.fillRect(x0 + p(0.2), y0 + p(0.2), p(0.6), p(0.6));
      // chevron pointing north (-Z)
      ctx.strokeStyle = '#6ec6ff';
      ctx.lineWidth = Math.max(2, p(0.05));
      ctx.beginPath();
      ctx.moveTo(x0 + p(0.28), y0 + p(0.6));
      ctx.lineTo(x0 + p(0.5), y0 + p(0.32));
      ctx.lineTo(x0 + p(0.72), y0 + p(0.6));
      ctx.stroke();
      break;
    }
    case ATLAS_SLOTS.EXTRACTION: {
      ctx.fillStyle = '#112a21';
      ctx.fillRect(x0, y0, cell, cell);
      ctx.strokeStyle = '#00e676';
      ctx.lineWidth = Math.max(2, p(0.06));
      ctx.strokeRect(x0 + p(0.05), y0 + p(0.05), cell - p(0.1), cell - p(0.1));
      ctx.beginPath();
      ctx.arc(x0 + cell / 2, y0 + cell / 2, p(0.28), 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(0, 230, 118, 0.3)';
      ctx.fill();
      break;
    }
    case ATLAS_SLOTS.COLUMN_SPAWN: {
      ctx.fillStyle = pal.column;
      ctx.fillRect(x0, y0, cell, cell);
      drawNoiseOverlay(ctx, x0, y0, cell, 0.08, 10);
      ctx.fillStyle = '#00d8ff';
      ctx.fillRect(x0 + p(0.1), y0 + p(0.22), p(0.8), p(0.08));
      ctx.fillRect(x0 + p(0.1), y0 + p(0.7), p(0.8), p(0.08));
      ctx.strokeStyle = '#18242c';
      ctx.lineWidth = Math.max(2, p(0.04));
      ctx.strokeRect(x0 + 2, y0 + 2, cell - 4, cell - 4);
      break;
    }
    case ATLAS_SLOTS.PEDESTAL: {
      ctx.fillStyle = pal.pedestal;
      ctx.fillRect(x0, y0, cell, cell);
      ctx.fillStyle = '#ffd600';
      ctx.fillRect(x0 + p(0.18), y0 + p(0.18), p(0.64), p(0.36));
      ctx.fillStyle = '#0d1117';
      ctx.fillRect(x0 + p(0.24), y0 + p(0.24), p(0.52), p(0.24));
      ctx.fillStyle = '#00e5ff';
      ctx.fillRect(x0 + p(0.28), y0 + p(0.31), p(0.3), p(0.08));
      break;
    }
    case ATLAS_SLOTS.RESUPPLY: {
      // P5a: Gold-Amber cartridge/projectile ammo pad (replaces green + cross [SUPERSEDED by P5a])
      ctx.fillStyle = '#241b0c';
      ctx.fillRect(x0, y0, cell, cell);
      ctx.strokeStyle = '#ffb300';
      ctx.lineWidth = Math.max(2, p(0.06));
      ctx.strokeRect(x0 + p(0.06), y0 + p(0.06), cell - p(0.12), cell - p(0.12));
      ctx.fillStyle = 'rgba(255, 179, 0, 0.14)';
      ctx.fillRect(x0 + p(0.12), y0 + p(0.12), cell - p(0.24), cell - p(0.24));
      // Three stylized gold/amber cartridges
      for (const cx of [0.30, 0.50, 0.70]) {
        ctx.fillStyle = '#ffb300';
        ctx.fillRect(x0 + p(cx - 0.055), y0 + p(0.38), p(0.11), p(0.36));
        ctx.fillStyle = '#ffe082';
        ctx.beginPath();
        ctx.moveTo(x0 + p(cx - 0.055), y0 + p(0.38));
        ctx.lineTo(x0 + p(cx), y0 + p(0.20));
        ctx.lineTo(x0 + p(cx + 0.055), y0 + p(0.38));
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#6d4c00';
        ctx.fillRect(x0 + p(cx - 0.06), y0 + p(0.71), p(0.12), p(0.06));
      }
      break;
    }
    case ATLAS_SLOTS.HEX_SHIELD: {
      ctx.fillStyle = 'rgba(0, 229, 255, 0.14)';
      ctx.fillRect(x0, y0, cell, cell);
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.65)';
      ctx.lineWidth = Math.max(1, p(0.03));
      const r = p(0.2);
      for (const [cx, cy] of [[0.25, 0.25], [0.75, 0.25], [0.5, 0.65]]) {
        ctx.beginPath();
        for (let i = 0; i < 6; i += 1) {
          const a = (Math.PI / 3) * i;
          const px = x0 + p(cx) + Math.cos(a) * r;
          const py = y0 + p(cy) + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
      break;
    }
    case ATLAS_SLOTS.DECAL_BULLET: {
      ctx.fillStyle = 'rgba(0,0,0,0)';
      ctx.fillRect(x0, y0, cell, cell);
      const grad = ctx.createRadialGradient(
        x0 + cell / 2, y0 + cell / 2, p(0.05),
        x0 + cell / 2, y0 + cell / 2, p(0.4),
      );
      grad.addColorStop(0, 'rgba(10,10,10,0.95)');
      grad.addColorStop(0.4, 'rgba(35,35,35,0.65)');
      grad.addColorStop(1, 'rgba(35,35,35,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x0, y0, cell, cell);
      break;
    }
    case ATLAS_SLOTS.DECAL_SCORCH: {
      const grad = ctx.createRadialGradient(
        x0 + cell / 2, y0 + cell / 2, p(0.08),
        x0 + cell / 2, y0 + cell / 2, p(0.46),
      );
      grad.addColorStop(0, 'rgba(8,8,8,0.92)');
      grad.addColorStop(0.6, 'rgba(40,28,20,0.55)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x0, y0, cell, cell);
      break;
    }
    default: {
      ctx.fillStyle = '#536270';
      ctx.fillRect(x0, y0, cell, cell);
      drawNoiseOverlay(ctx, x0, y0, cell, 0.1, 16);
      break;
    }
  }

  ctx.restore();
}

function createHeadlessDataTexture(texSize) {
  const full = texSize * ATLAS_GRID;
  const data = new Uint8Array(full * full * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 140;
    data[i + 1] = 150;
    data[i + 2] = 166;
    data[i + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, full, full, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.needsUpdate = true;
  return tex;
}

function createHeadlessArmorTexture(size = 128) {
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 238;
    data[i + 1] = 242;
    data[i + 2] = 246;
    data[i + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function buildArmorDetailTexture(size = 128, anisotropy = 1) {
  if (!hasCanvas2D()) {
    return createHeadlessArmorTexture(size);
  }
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const p = (f) => Math.round(size * f);
    // Neutral bright metallic light-grey base so MeshLambertMaterial tints steel #647082 cleanly
    ctx.fillStyle = '#eef2f6';
    ctx.fillRect(0, 0, size, size);
    drawNoiseOverlay(ctx, 0, 0, size, 0.04, 91);

    // Subtle neutral hex-plate sheen
    drawSeamlessHoneycomb(ctx, 0, 0, size, 'rgba(110, 120, 134, 0.12)', null, 1);

    // Tileable armor plate seams (Panzerplatten-Fugen)
    ctx.strokeStyle = 'rgba(20, 26, 36, 0.32)';
    ctx.lineWidth = Math.max(1, p(0.02));
    ctx.strokeRect(1, 1, size - 2, size - 2);
    ctx.beginPath();
    ctx.moveTo(0, p(0.5));
    ctx.lineTo(size, p(0.5));
    ctx.moveTo(p(0.5), 0);
    ctx.lineTo(p(0.5), p(0.5));
    ctx.stroke();

    // Subtle bevel highlight next to seams
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(2, p(0.5) + 2);
    ctx.lineTo(size - 2, p(0.5) + 2);
    ctx.stroke();

    // Rivets (Nieten) at plate corners
    const r = Math.max(1, p(0.018));
    const rivetPositions = [
      [0.08, 0.08], [0.42, 0.08], [0.58, 0.08], [0.92, 0.08],
      [0.08, 0.42], [0.42, 0.42], [0.58, 0.42], [0.92, 0.42],
      [0.08, 0.58], [0.92, 0.58], [0.08, 0.92], [0.92, 0.92],
    ];
    for (const [rx, ry] of rivetPositions) {
      ctx.fillStyle = 'rgba(18, 22, 28, 0.55)';
      ctx.beginPath();
      ctx.arc(p(rx), p(ry), r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.fillRect(p(rx) - r * 0.5, p(ry) - r * 0.5, Math.max(1, r * 0.6), Math.max(1, r * 0.6));
    }

    // Ventilation louvers/slits (Lüftungsschlitze) in upper-right quadrant
    ctx.fillStyle = 'rgba(15, 20, 26, 0.62)';
    for (let i = 0; i < 4; i += 1) {
      ctx.fillRect(p(0.62), p(0.16 + i * 0.06), p(0.24), Math.max(1, p(0.025)));
    }

    // Subtle tactical warning stripe band (Warnstreifen) along lower edge
    const bandY = p(0.84);
    const bandH = Math.max(2, p(0.08));
    ctx.fillStyle = 'rgba(28, 32, 38, 0.32)';
    ctx.fillRect(0, bandY, size, bandH);
    ctx.fillStyle = 'rgba(235, 195, 45, 0.28)';
    const step = Math.max(4, p(0.14));
    for (let sx = -size; sx < size * 2; sx += step) {
      ctx.beginPath();
      ctx.moveTo(sx, bandY);
      ctx.lineTo(sx + step * 0.45, bandY);
      ctx.lineTo(sx + step * 0.2, bandY + bandH);
      ctx.lineTo(sx - step * 0.25, bandY + bandH);
      ctx.closePath();
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export function bakeSquadEmblemCanvas(emblem = SQUAD_EMBLEM_CATALOG.defaultEmblem, size = 64) {
  if (!hasCanvas2D()) return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const primary = emblem.primaryColor ?? SQUAD_EMBLEM_CATALOG.defaultEmblem.primaryColor;
  const accent = emblem.accentColor ?? SQUAD_EMBLEM_CATALOG.defaultEmblem.accentColor;
  const shapeId = (emblem.shapeId ?? 0) % SQUAD_EMBLEM_CATALOG.shieldShapeCount;
  const iconIdx = (emblem.iconId ?? 0) % SQUAD_EMBLEM_CATALOG.icons.length;
  const iconName = SQUAD_EMBLEM_CATALOG.icons[iconIdx];

  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = primary;
  ctx.strokeStyle = accent;
  ctx.lineWidth = Math.max(2, size * 0.06);

  const c = size / 2;
  ctx.beginPath();
  if (shapeId % 3 === 0) {
    ctx.moveTo(c, size * 0.08);
    ctx.lineTo(size * 0.88, size * 0.28);
    ctx.lineTo(size * 0.78, size * 0.74);
    ctx.lineTo(c, size * 0.92);
    ctx.lineTo(size * 0.22, size * 0.74);
    ctx.lineTo(size * 0.12, size * 0.28);
  } else if (shapeId % 3 === 1) {
    ctx.arc(c, c, size * 0.4, 0, Math.PI * 2);
  } else {
    ctx.moveTo(c, size * 0.08);
    ctx.lineTo(size * 0.92, c);
    ctx.lineTo(c, size * 0.92);
    ctx.lineTo(size * 0.08, c);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Simplified tactical emblem glyph
  ctx.fillStyle = accent;
  ctx.strokeStyle = accent;
  ctx.lineWidth = Math.max(2, size * 0.05);
  if (iconName === 'blitz') {
    ctx.beginPath();
    ctx.moveTo(size * 0.56, size * 0.22);
    ctx.lineTo(size * 0.36, size * 0.52);
    ctx.lineTo(size * 0.5, size * 0.52);
    ctx.lineTo(size * 0.44, size * 0.78);
    ctx.lineTo(size * 0.64, size * 0.46);
    ctx.lineTo(size * 0.5, size * 0.46);
    ctx.closePath();
    ctx.fill();
  } else if (iconName === 'stern') {
    ctx.beginPath();
    ctx.arc(c, c, size * 0.16, 0, Math.PI * 2);
    ctx.fill();
  } else if (iconName === 'fadenkreuz') {
    ctx.beginPath();
    ctx.arc(c, c, size * 0.18, 0, Math.PI * 2);
    ctx.moveTo(c, size * 0.2);
    ctx.lineTo(c, size * 0.8);
    ctx.moveTo(size * 0.2, c);
    ctx.lineTo(size * 0.8, c);
    ctx.stroke();
  } else {
    ctx.fillRect(size * 0.34, size * 0.34, size * 0.32, size * 0.32);
  }

  return canvas;
}

function createHeadlessBulletHoleTexture(size = 128) {
  const data = new Uint8Array(size * size * 4);
  const c = (size - 1) * 0.5;
  const maxR = size * 0.48;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = x - c;
      const dy = y - c;
      const d = Math.hypot(dx, dy) / maxR;
      const idx = (y * size + x) * 4;
      if (d >= 1.0) {
        data[idx] = 0;
        data[idx + 1] = 0;
        data[idx + 2] = 0;
        data[idx + 3] = 0;
      } else if (d < 0.28) {
        data[idx] = 8;
        data[idx + 1] = 10;
        data[idx + 2] = 14;
        data[idx + 3] = 250;
      } else if (d < 0.46) {
        const hi = dx + dy > 0 ? 225 : 22;
        data[idx] = hi;
        data[idx + 1] = hi;
        data[idx + 2] = hi;
        data[idx + 3] = 215;
      } else {
        const t = Math.max(0, 1 - (d - 0.46) / 0.54);
        data[idx] = 18;
        data[idx + 1] = 20;
        data[idx + 2] = 24;
        data[idx + 3] = Math.round(t * t * 140);
      }
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildBulletHoleTexture(size = 128, anisotropy = 1) {
  if (!hasCanvas2D()) {
    return createHeadlessBulletHoleTexture(size);
  }
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const c = size * 0.5;

    // 1. Soft outer soot/scorch halo fading strictly to alpha 0 before canvas edge
    const soot = ctx.createRadialGradient(c, c, size * 0.08, c, c, size * 0.47);
    soot.addColorStop(0, 'rgba(6, 8, 12, 0.92)');
    soot.addColorStop(0.32, 'rgba(18, 22, 28, 0.72)');
    soot.addColorStop(0.62, 'rgba(28, 34, 42, 0.34)');
    soot.addColorStop(0.92, 'rgba(30, 36, 44, 0.06)');
    soot.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = soot;
    ctx.beginPath();
    ctx.arc(c, c, size * 0.48, 0, Math.PI * 2);
    ctx.fill();

    // 2. 8 irregular radial impact cracks fanning outward from the crater edge
    const crackCount = 8;
    for (let i = 0; i < crackCount; i += 1) {
      const baseAngle = (i / crackCount) * Math.PI * 2 + (hash2d(i, 3, 19) - 0.5) * 0.42;
      const crackLen = size * (0.24 + hash2d(i, 7, 23) * 0.19);
      const steps = 4;
      const pts = [];
      for (let s = 0; s <= steps; s += 1) {
        const frac = s / steps;
        const r = size * 0.14 + (crackLen - size * 0.14) * frac;
        const jitter = s === 0 ? 0 : (hash2d(i * 10 + s, s, 31) - 0.5) * 0.22;
        pts.push([
          c + Math.cos(baseAngle + jitter) * r,
          c + Math.sin(baseAngle + jitter) * r,
        ]);
      }
      ctx.strokeStyle = 'rgba(220, 238, 255, 0.32)';
      ctx.lineWidth = Math.max(1, size * 0.012);
      ctx.beginPath();
      ctx.moveTo(pts[0][0] + 0.8, pts[0][1] + 0.8);
      for (let s = 1; s < pts.length; s += 1) ctx.lineTo(pts[s][0] + 0.8, pts[s][1] + 0.8);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(8, 12, 18, 0.82)';
      ctx.lineWidth = Math.max(1, size * 0.016);
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let s = 1; s < pts.length; s += 1) ctx.lineTo(pts[s][0], pts[s][1]);
      ctx.stroke();
    }

    // 3. 3D-faked recessed bevel crater rim (lower-right light chipped edge + upper-left overhang shadow)
    ctx.beginPath();
    for (let i = 0; i <= 20; i += 1) {
      const a = (i / 20) * Math.PI * 2;
      const r = size * (0.20 + (hash2d(i, 11, 41) - 0.5) * 0.06);
      const px = c + Math.cos(a) * r;
      const py = c + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(86, 102, 118, 0.72)';
    ctx.fill();

    // Lower-right bright chipped metal/paint crescent
    ctx.strokeStyle = 'rgba(220, 240, 255, 0.88)';
    ctx.lineWidth = Math.max(1.5, size * 0.028);
    ctx.beginPath();
    ctx.arc(c, c, size * 0.195, -0.35, Math.PI * 0.85);
    ctx.stroke();

    // Upper-left inner dark overhang shadow
    ctx.strokeStyle = 'rgba(5, 8, 12, 0.96)';
    ctx.lineWidth = Math.max(2, size * 0.036);
    ctx.beginPath();
    ctx.arc(c, c, size * 0.175, Math.PI * 0.75, Math.PI * 1.95);
    ctx.stroke();

    // 4. Deep irregular jagged circular dark core
    ctx.beginPath();
    for (let i = 0; i <= 18; i += 1) {
      const a = (i / 18) * Math.PI * 2;
      const r = size * (0.125 + (hash2d(i, 5, 53) - 0.5) * 0.042);
      const px = c + Math.cos(a) * r;
      const py = c + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(4, 6, 8, 0.99)';
    ctx.fill();

    // Inner depth gradient inside hole
    const holeGrad = ctx.createRadialGradient(c - size * 0.02, c - size * 0.02, size * 0.01, c, c, size * 0.13);
    holeGrad.addColorStop(0, 'rgba(0, 0, 0, 1)');
    holeGrad.addColorStop(0.75, 'rgba(10, 14, 20, 0.98)');
    holeGrad.addColorStop(1, 'rgba(32, 42, 54, 0.4)');
    ctx.fillStyle = holeGrad;
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function createHeadlessBlobShadowTexture(size = 64) {
  const data = new Uint8Array(size * size * 4);
  const c = (size - 1) * 0.5;
  const maxR = size * 0.48;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const d = Math.hypot(x - c, y - c) / maxR;
      const idx = (y * size + x) * 4;
      data[idx] = 11;
      data[idx + 1] = 15;
      data[idx + 2] = 23;
      if (d >= 1.0) {
        data[idx + 3] = 0;
      } else {
        const t = 1.0 - d;
        data[idx + 3] = Math.round(t * t * 148);
      }
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildBlobShadowTexture(size = 64) {
  if (!hasCanvas2D()) {
    return createHeadlessBlobShadowTexture(size);
  }
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const c = size * 0.5;
    const grad = ctx.createRadialGradient(c, c, 0, c, c, size * 0.48);
    grad.addColorStop(0.0, 'rgba(11, 15, 23, 0.58)');
    grad.addColorStop(0.45, 'rgba(11, 15, 23, 0.34)');
    grad.addColorStop(0.78, 'rgba(11, 15, 23, 0.10)');
    grad.addColorStop(1.0, 'rgba(11, 15, 23, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function createHeadlessMedPadTexture(size = 64) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const idx = (y * size + x) * 4;
      const border = x < 4 || y < 4 || x >= size - 4 || y >= size - 4;
      const nx = x / size;
      const ny = y / size;
      const inCross = (nx >= 0.42 && nx <= 0.58 && ny >= 0.2 && ny <= 0.8)
        || (ny >= 0.42 && ny <= 0.58 && nx >= 0.2 && nx <= 0.8);
      if (border || inCross) {
        data[idx] = 0;
        data[idx + 1] = border ? 200 : 230;
        data[idx + 2] = border ? 83 : 118;
      } else {
        data[idx] = 16;
        data[idx + 1] = 34;
        data[idx + 2] = 28;
      }
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildMedPadTexture(size = 128) {
  if (!hasCanvas2D()) {
    return createHeadlessMedPadTexture(Math.min(64, size));
  }
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const p = (f) => Math.round(size * f);
    ctx.fillStyle = '#10221c';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = Math.max(3, p(0.06));
    ctx.strokeRect(p(0.05), p(0.05), p(0.90), p(0.90));
    ctx.fillStyle = 'rgba(0, 230, 118, 0.14)';
    ctx.fillRect(p(0.11), p(0.11), p(0.78), p(0.78));
    // Vibrant green medical + cross
    ctx.fillStyle = '#00e676';
    ctx.fillRect(p(0.41), p(0.20), p(0.18), p(0.60));
    ctx.fillRect(p(0.20), p(0.41), p(0.60), p(0.18));
    ctx.strokeStyle = '#00c853';
    ctx.lineWidth = Math.max(1, p(0.02));
    ctx.strokeRect(p(0.41), p(0.20), p(0.18), p(0.60));
    ctx.strokeRect(p(0.20), p(0.41), p(0.60), p(0.18));
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export function createTextureAtlas() {
  let presetId = USER_SETTINGS_DEFAULTS.graphics.preset;
  let seasonId = 'INDUSTRIAL';
  let arenaThemeId = 'ARMY_BLUE';
  let colorblindId = USER_SETTINGS_DEFAULTS.graphics.colorblind;
  let texSize = GRAPHICS_PRESETS[presetId].textureSize;
  let albedoTexture = null;
  let armorDetailTexture = null;
  let bulletHoleTexture = null;
  let blobShadowTexture = null;
  let medPadTexture = null;
  let normalTexture = null;
  let roughnessTexture = null;
  let scorchCanvas = null;
  let scorchTexture = null;
  let scorchRecords = [];
  const paletteListeners = new Set();

  function disposeTextures() {
    albedoTexture?.dispose?.();
    armorDetailTexture?.dispose?.();
    bulletHoleTexture?.dispose?.();
    blobShadowTexture?.dispose?.();
    medPadTexture?.dispose?.();
    normalTexture?.dispose?.();
    roughnessTexture?.dispose?.();
    scorchTexture?.dispose?.();
    albedoTexture = null;
    armorDetailTexture = null;
    bulletHoleTexture = null;
    blobShadowTexture = null;
    medPadTexture = null;
    normalTexture = null;
    roughnessTexture = null;
    scorchTexture = null;
    scorchCanvas = null;
  }

  function buildMaps() {
    disposeTextures();
    const preset = GRAPHICS_PRESETS[presetId] ?? GRAPHICS_PRESETS.standard;
    texSize = preset.textureSize;
    const pal = seasonId === 'INDUSTRIAL'
      ? (ARENA_THEMES[arenaThemeId] ?? ARENA_THEMES.ARMY_BLUE)
      : (SEASON_PALETTES[seasonId] ?? ARENA_THEMES.ARMY_BLUE);
    const armorSize = Math.min(256, texSize);

    armorDetailTexture = buildArmorDetailTexture(armorSize, preset.anisotropy ?? 1);
    bulletHoleTexture = buildBulletHoleTexture(Math.min(128, texSize), preset.anisotropy ?? 1);
    blobShadowTexture = buildBlobShadowTexture(64);
    medPadTexture = buildMedPadTexture(Math.min(128, texSize));

    if (!hasCanvas2D()) {
      albedoTexture = createHeadlessDataTexture(texSize);
      return;
    }

    const full = texSize * ATLAS_GRID;
    const canvas = document.createElement('canvas');
    canvas.width = full;
    canvas.height = full;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, full, full);
      for (let slot = 0; slot < ATLAS_GRID * ATLAS_GRID; slot += 1) {
        drawCell(ctx, slot, texSize, pal);
      }
    }

    albedoTexture = new THREE.CanvasTexture(canvas);
    albedoTexture.colorSpace = THREE.SRGBColorSpace;
    albedoTexture.anisotropy = preset.anisotropy ?? 1;
    albedoTexture.magFilter = THREE.LinearFilter;
    albedoTexture.minFilter = THREE.LinearMipmapLinearFilter;
    albedoTexture.flipY = true;
    albedoTexture.needsUpdate = true;

    // Optional procedural normal & roughness maps only for high/ultra
    if (preset.material === 'MeshStandardMaterial') {
      const rCanvas = document.createElement('canvas');
      rCanvas.width = 128;
      rCanvas.height = 128;
      const rCtx = rCanvas.getContext('2d');
      if (rCtx) {
        rCtx.fillStyle = '#a8a8a8';
        rCtx.fillRect(0, 0, 128, 128);
        drawNoiseOverlay(rCtx, 0, 0, 128, 0.25, 44);
      }
      roughnessTexture = new THREE.CanvasTexture(rCanvas);
      roughnessTexture.wrapS = THREE.RepeatWrapping;
      roughnessTexture.wrapT = THREE.RepeatWrapping;
      roughnessTexture.needsUpdate = true;

      const nCanvas = document.createElement('canvas');
      nCanvas.width = 128;
      nCanvas.height = 128;
      const nCtx = nCanvas.getContext('2d');
      if (nCtx) {
        nCtx.fillStyle = 'rgb(128,128,255)';
        nCtx.fillRect(0, 0, 128, 128);
        nCtx.strokeStyle = 'rgb(160,160,240)';
        nCtx.lineWidth = 2;
        nCtx.strokeRect(4, 4, 120, 120);
      }
      normalTexture = new THREE.CanvasTexture(nCanvas);
      normalTexture.wrapS = THREE.RepeatWrapping;
      normalTexture.wrapT = THREE.RepeatWrapping;
      normalTexture.needsUpdate = true;
    }

    // Dynamic scorch overlay canvas (512x512 max)
    scorchCanvas = document.createElement('canvas');
    scorchCanvas.width = 256;
    scorchCanvas.height = 256;
    scorchTexture = new THREE.CanvasTexture(scorchCanvas);
    scorchTexture.colorSpace = THREE.SRGBColorSpace;
    scorchTexture.needsUpdate = true;
  }

  function applyColorblindPalette(nextPaletteId) {
    if (!(nextPaletteId in COLORBLIND_PALETTES)) return COLORBLIND_PALETTES[colorblindId];
    colorblindId = nextPaletteId;
    const palette = COLORBLIND_PALETTES[colorblindId];
    for (const fn of Array.from(paletteListeners)) fn(palette, colorblindId);
    return palette;
  }

  function onPaletteChange(listener) {
    if (typeof listener !== 'function') return () => {};
    paletteListeners.add(listener);
    return () => paletteListeners.delete(listener);
  }

  function getActivePalette() {
    return COLORBLIND_PALETTES[colorblindId] ?? COLORBLIND_PALETTES.STANDARD;
  }

  function getSeasonPalette() {
    if (seasonId === 'INDUSTRIAL') {
      return ARENA_THEMES[arenaThemeId] ?? ARENA_THEMES.ARMY_BLUE;
    }
    return SEASON_PALETTES[seasonId] ?? ARENA_THEMES.ARMY_BLUE;
  }

  function setArenaTheme(nextThemeId) {
    if (!(nextThemeId in ARENA_THEMES)) return getSeasonPalette();
    arenaThemeId = nextThemeId;
    seasonId = 'INDUSTRIAL';
    buildMaps();
    return getSeasonPalette();
  }

  function setSeason(nextSeasonId) {
    if (!(nextSeasonId in SEASONS_CONFIG)) return getSeasonPalette();
    seasonId = nextSeasonId;
    buildMaps();
    return getSeasonPalette();
  }

  function getCamoColor(camoId) {
    if (camoId && camoId in CAMO_TINTS) return CAMO_TINTS[camoId];
    if (camoId && camoId in CAMO_SKINS_CATALOG) return CAMO_TINTS[camoId] ?? CAMO_TINTS.DEFAULT;
    return CAMO_TINTS.DEFAULT;
  }

  function getBattleScarInfo(rank = 0) {
    const clamped = Math.max(0, Math.min(3, Math.floor(rank)));
    return BATTLE_SCARS[clamped];
  }

  function stampScorchDecal(normX, normZ, radiusNorm = 0.04, { isIce = false, color = null } = {}) {
    const rec = {
      x: Math.max(0, Math.min(1, normX)),
      z: Math.max(0, Math.min(1, normZ)),
      r: Math.max(0.01, Math.min(0.2, radiusNorm)),
      isIce: Boolean(isIce || seasonId === 'WINTER'),
      color,
    };
    scorchRecords.push(rec);
    if (scorchRecords.length > 128) scorchRecords.shift();

    if (scorchCanvas && scorchTexture) {
      const ctx = scorchCanvas.getContext('2d');
      if (ctx) {
        const px = rec.x * scorchCanvas.width;
        const pz = rec.z * scorchCanvas.height;
        const pr = rec.r * scorchCanvas.width;
        const grad = ctx.createRadialGradient(px, pz, pr * 0.1, px, pz, pr);
        if (rec.isIce) {
          grad.addColorStop(0, color || 'rgba(18, 38, 56, 0.78)');
          grad.addColorStop(0.65, 'rgba(26, 54, 78, 0.45)');
          grad.addColorStop(1, 'rgba(18, 38, 56, 0)');
        } else {
          grad.addColorStop(0, color || 'rgba(10, 8, 6, 0.85)');
          grad.addColorStop(1, 'rgba(10, 8, 6, 0)');
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, pz, pr, 0, Math.PI * 2);
        ctx.fill();
        scorchTexture.needsUpdate = true;
      }
    }
    return rec;
  }

  function stampScorch(x, z, radius = 2.5, arenaW = 40, arenaH = 40, opts = {}) {
    const w = Math.max(1, arenaW || 40);
    const h = Math.max(1, arenaH || 40);
    return stampScorchDecal(x / w, z / h, radius / Math.max(w, h), opts);
  }

  function rebuild({ preset = presetId, season = seasonId, arenaTheme = arenaThemeId } = {}) {
    if (preset in GRAPHICS_PRESETS) presetId = preset;
    if (season in SEASONS_CONFIG) seasonId = season;
    if (arenaTheme in ARENA_THEMES) arenaThemeId = arenaTheme;
    buildMaps();
    return {
      presetId,
      seasonId,
      arenaThemeId,
      texSize,
      albedoTexture,
      normalTexture,
      roughnessTexture,
      scorchTexture,
    };
  }

  function init(ctx = {}) {
    if (ctx.preset && ctx.preset in GRAPHICS_PRESETS) presetId = ctx.preset;
    if (ctx.season && ctx.season in SEASONS_CONFIG) seasonId = ctx.season;
    if (ctx.arenaTheme && ctx.arenaTheme in ARENA_THEMES) arenaThemeId = ctx.arenaTheme;
    if (ctx.colorblind && ctx.colorblind in COLORBLIND_PALETTES) colorblindId = ctx.colorblind;
    buildMaps();
    return api;
  }

  function update() {
    // Textures are baked on load/rebuild for 0 runtime overhead.
  }

  function exportState() {
    return {
      presetId,
      seasonId,
      arenaThemeId,
      colorblindId,
      texSize,
      scorchCount: scorchRecords.length,
      scorchRecords: scorchRecords.slice(),
    };
  }

  function importState(saved) {
    if (!saved || typeof saved !== 'object') return;
    if (saved.presetId && saved.presetId in GRAPHICS_PRESETS) presetId = saved.presetId;
    if (saved.seasonId && saved.seasonId in SEASONS_CONFIG) seasonId = saved.seasonId;
    if (saved.arenaThemeId && saved.arenaThemeId in ARENA_THEMES) arenaThemeId = saved.arenaThemeId;
    if (saved.colorblindId && saved.colorblindId in COLORBLIND_PALETTES) {
      colorblindId = saved.colorblindId;
    }
    scorchRecords = Array.isArray(saved.scorchRecords) ? saved.scorchRecords.slice() : [];
    buildMaps();
  }

  function dispose() {
    disposeTextures();
    paletteListeners.clear();
    scorchRecords = [];
  }

  const api = {
    init,
    update,
    exportState,
    importState,
    dispose,
    rebuild,
    setArenaTheme,
    setSeason,
    getTileUV: (slot) => getTileUV(slot, texSize, albedoTexture ? albedoTexture.flipY : true),
    getAlbedoTexture: () => albedoTexture,
    getArmorDetailTexture: () => armorDetailTexture,
    getBulletHoleTexture: () => bulletHoleTexture,
    getBlobShadowTexture: () => blobShadowTexture,
    getMedPadTexture: () => medPadTexture,
    getNormalTexture: () => normalTexture,
    getRoughnessTexture: () => roughnessTexture,
    getScorchTexture: () => scorchTexture,
    getSeasonPalette,
    getActivePalette,
    getPresetId: () => presetId,
    getSeasonId: () => seasonId,
    getArenaThemeId: () => arenaThemeId,
    getColorblindId: () => colorblindId,
    getTextureSize: () => texSize,
    getCamoColor,
    getBattleScarInfo,
    bakeSquadEmblemCanvas,
    stampScorchDecal,
    stampScorch,
    applyColorblindPalette,
    onPaletteChange,
    hexToRgb,
    ATLAS_SLOTS,
    ARENA_THEMES,
    ARENA_THEME_IDS,
  };
  return api;
}

export const textureAtlas = createTextureAtlas();

export const init = (ctx) => textureAtlas.init(ctx);
export const update = (dt, ctx) => textureAtlas.update(dt, ctx);
export const exportState = () => textureAtlas.exportState();
export const importState = (s) => textureAtlas.importState(s);
export const dispose = () => textureAtlas.dispose();

export default textureAtlas;
