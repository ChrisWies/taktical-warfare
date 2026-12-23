import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, 'public');
const SOUNDS_DIR = path.resolve(PUBLIC_DIR, 'sounds');
const ICONS_DIR = path.resolve(PUBLIC_DIR, 'icons');
const MODELS_DIR = path.resolve(PUBLIC_DIR, 'models');
const SOUNDS_MANIFEST_PATH = path.resolve(SOUNDS_DIR, 'manifest.json');

const AUDIO_EXTENSIONS = new Set(['.mp3', '.ogg', '.wav', '.m4a', '.webm']);
const LOOP_AUDIO_KEYS = new Set([
  'menu_music',
  'ambient_music',
  'combat_music',
  'drone_hum',
  'tank_engine',
  'jammer_hum',
  'cargo_drone_hum',
  'sandstorm_howl',
  'thermal_hiss',
  'mole_dig_rumble',
  'mvp_spotlight_hum',
]);

function readExistingJson(filePath) {
  try {
    if (!fs.existsSync(filePath)) return {};
    const raw = fs.readFileSync(filePath, 'utf8').trim();
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function scanSoundsManifest() {
  const existing = readExistingJson(SOUNDS_MANIFEST_PATH);
  const manifest = {};

  if (!fs.existsSync(SOUNDS_DIR)) {
    return manifest;
  }

  const entries = fs.readdirSync(SOUNDS_DIR, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    if (entry.name === 'manifest.json') continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (!AUDIO_EXTENSIONS.has(ext)) continue;

    const key = path.basename(entry.name, path.extname(entry.name)).toLowerCase();
    const prev = existing[key] && typeof existing[key] === 'object' ? existing[key] : {};

    manifest[key] = {
      file: `/sounds/${encodeURIComponent(entry.name)}`,
      start: typeof prev.start === 'number' ? prev.start : 0,
      duration: typeof prev.duration === 'number' ? prev.duration : null,
      volume: typeof prev.volume === 'number' ? prev.volume : 1.0,
      loop: typeof prev.loop === 'boolean' ? prev.loop : LOOP_AUDIO_KEYS.has(key),
    };
  }

  return manifest;
}

function scanIconsManifest() {
  const icons = {};
  if (!fs.existsSync(ICONS_DIR)) return icons;

  const entries = fs.readdirSync(ICONS_DIR, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    if (entry.name === 'chips-sprite.svg') continue;
    if (path.extname(entry.name).toLowerCase() !== '.svg') continue;
    const id = path.basename(entry.name, path.extname(entry.name));
    icons[id] = `/icons/${entry.name}`;
  }

  return icons;
}

function scanModelsManifest() {
  const models = {};
  if (!fs.existsSync(MODELS_DIR)) return models;

  const entries = fs.readdirSync(MODELS_DIR, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    if (path.extname(entry.name).toLowerCase() !== '.glb') continue;
    const id = path.basename(entry.name, path.extname(entry.name));
    models[id] = `/models/${entry.name}`;
  }

  return models;
}

function tacticalWarfareAssetsPlugin() {
  return {
    name: 'tactical-warfare-assets-plugin',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const cleanUrl = (req.url || '').split('?')[0];
        if (cleanUrl === '/sounds/manifest.json') {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.end(JSON.stringify(scanSoundsManifest(), null, 2));
          return;
        }
        if (cleanUrl === '/icons/manifest.json') {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.end(JSON.stringify(scanIconsManifest(), null, 2));
          return;
        }
        if (cleanUrl === '/models/manifest.json') {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.end(JSON.stringify(scanModelsManifest(), null, 2));
          return;
        }
        next();
      });
    },
    buildStart() {
      fs.mkdirSync(SOUNDS_DIR, { recursive: true });
      const manifest = scanSoundsManifest();
      const serialized = `${JSON.stringify(manifest, null, 2)}\n`;
      const prevRaw = fs.existsSync(SOUNDS_MANIFEST_PATH)
        ? fs.readFileSync(SOUNDS_MANIFEST_PATH, 'utf8')
        : '';
      if (prevRaw !== serialized) {
        fs.writeFileSync(SOUNDS_MANIFEST_PATH, serialized, 'utf8');
      }
    },
  };
}

export default defineConfig({
  plugins: [tacticalWarfareAssetsPlugin()],
  build: {
    target: 'es2022',
    outDir: 'dist',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    strictPort: false,
  },
});
