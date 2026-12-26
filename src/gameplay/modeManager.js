/**
 * TACTICAL WARFARE (v1.4-final) — Phase P4 Game Mode Orchestrator
 * Source: docs/specs/06_SPEC_MODES_MULTIPLAYER_META.md & 01_SPEC_BALANCE_DATA.md
 *
 * Implements:
 * - BOOTCAMP_CAMPAIGN_10 (10 missions across 4 blocks, +50 Scrap each, 1-line prompts)
 * - TRAINING_GENERATOR (6 focuses, 40/60/80, seed, [0.92..1.08] PS match, daily bonus)
 * - MISSIONS_CATALOG (7 Solo/2P-Coop missions + S/A/B/C ranking)
 * - HORDE_BASTION (45s prep, 40 build pts, 900 HP relay, 5 waves, 30s between, +300 Scrap + BASTION_CAMO)
 * - ENDLESS_SURVIVAL (Extract-or-Push every 5 waves, 4 mutators, SURVIVAL_GHOST_PACEMAKER, Drop Pod)
 * - MODE.MASS_WARFARE (90x90-120x120, up to 50v50 = 100 units)
 * - LIGA (Power-Brackets, rounds, +80/+200 Scrap)
 * - CHALLENGES (10 curated scenarios) & CAMPAIGN (.campaign.json 3-5 stages)
 *
 * Strict Module Interface Contract: init(ctx), update(dt, ctx), exportState(), importState(s), dispose()
 */

import {
  CHASSIS_STATS,
  COMMAND_POST_CONFIG,
  ENDLESS_SURVIVAL_CONFIG,
  MISSION_RANK_THRESHOLDS,
  SCRAP_INCOME,
  TRAINING_FOCUS_TEMPLATES,
  TRAINING_POWER_MATCH_BAND,
  calculatePowerScore,
} from '../config/balanceConfig.js';

export const BOOTCAMP_CAMPAIGN_10 = Object.freeze([
  Object.freeze({
    stage: 1,
    block: 1,
    id: 'bootcamp_01',
    title: 'M1: Ego-Steuerung & Uplink',
    arenaId: 'bunker_courtyard',
    prompt: 'Nutze [1-6] oder [TAB] für Possession-Uplink und flankiere den Aegis!',
    playerUnits: ['scout', 'hunter'],
    enemyUnits: ['aegis'],
    objectiveType: 'ELIMINATE_ALL',
    scrapReward: SCRAP_INCOME.bootcampPerStage,
  }),
  Object.freeze({
    stage: 2,
    block: 1,
    id: 'bootcamp_02',
    title: 'M2: Leitposten & Go-Codes (TAB)',
    arenaId: 'bunker_courtyard',
    prompt: 'Öffne [TAB], setze Wegpunkt [Q/E] und zünde GO_A für den Durchbruch!',
    playerUnits: ['scout', 'hunter', 'juggernaut'],
    enemyUnits: ['hunter', 'aegis'],
    objectiveType: 'GO_CODE_AND_CLEAR',
    scrapReward: SCRAP_INCOME.bootcampPerStage,
  }),
  Object.freeze({
    stage: 3,
    block: 1,
    id: 'bootcamp_03',
    title: 'M3: Erste 3 Chips im Editor',
    arenaId: 'semi_default',
    prompt: 'Nutze C_NO_LOS -> A_FLANK (Prio 4), um Deckungsfeuer zu umgehen.',
    playerUnits: ['scout', 'hunter', 'ghost'],
    enemyUnits: ['aegis', 'hunter', 'aegis'],
    objectiveType: 'ELIMINATE_ALL',
    scrapReward: SCRAP_INCOME.bootcampPerStage,
  }),
  Object.freeze({
    stage: 4,
    block: 2,
    id: 'bootcamp_04',
    title: 'M4: Logistik & Panzer',
    arenaId: 'semi_default',
    prompt: 'Mule versorgt Munition (A_RESUPPLY_ALLY); Engi repariert deinen Siege-Tank.',
    playerUnits: ['mule', 'engi', 'siege_tank'],
    enemyUnits: ['light_apc', 'hunter', 'mortar'],
    objectiveType: 'ELIMINATE_ALL',
    scrapReward: SCRAP_INCOME.bootcampPerStage,
  }),
  Object.freeze({
    stage: 5,
    block: 2,
    id: 'bootcamp_05',
    title: 'M5: Sektor-Bau & Verteidigung',
    arenaId: 'semi_default',
    prompt: 'Halte dein Relais mit Deckung, Minen und 2D-BFS-geprüften Korridoren!',
    playerUnits: ['aegis', 'hunter', 'engi'],
    enemyUnits: ['scout', 'juggernaut', 'mine_dog', 'hunter'],
    objectiveType: 'DEFEND_RELAY',
    durationSec: 60,
    scrapReward: SCRAP_INCOME.bootcampPerStage,
  }),
  Object.freeze({
    stage: 6,
    block: 2,
    id: 'bootcamp_06',
    title: 'M6: Live-Chip-Override & Geschütz-Hack',
    arenaId: 'bunker_courtyard',
    prompt: 'Zünde Live-Chip-Override (30E) im [TAB]-Visier und hacke das Geschütz!',
    playerUnits: ['ghost', 'leech', 'hunter'],
    enemyUnits: ['aegis', 'spotter_drone', 'hunter'],
    objectiveType: 'HACK_OR_CLEAR',
    scrapReward: SCRAP_INCOME.bootcampPerStage,
  }),
  Object.freeze({
    stage: 7,
    block: 3,
    id: 'bootcamp_07',
    title: 'M7: Nachtschicht, Flares & Umwelt-Reflex',
    arenaId: 'semi_default',
    prompt: 'Nachtschicht! Nutze FLARE_GRENADE oder AUTO_TACTICAL statt Scheinwerfer-Falle.',
    playerUnits: ['ghost', 'ghost', 'spotter_drone'],
    enemyUnits: ['hunter', 'scout', 'ghost'],
    weather: 'CLEAR',
    hour: 23.0,
    objectiveType: 'ELIMINATE_ALL',
    scrapReward: SCRAP_INCOME.bootcampPerStage,
  }),
  Object.freeze({
    stage: 8,
    block: 3,
    id: 'bootcamp_08',
    title: 'M8: Sandsturm, Boden-Events & Wind-Luftpost',
    arenaId: 'semi_default',
    prompt: 'Sandsturm & Wind-Drift! Fordere CARGO_DRONE im Tiefflug gegen Drift an.',
    playerUnits: ['aegis', 'heavy_mortar_walker', 'mule'],
    enemyUnits: ['light_apc', 'mortar', 'spotter_drone'],
    weather: 'SANDSTORM',
    hour: 15.0,
    objectiveType: 'ELIMINATE_ALL',
    scrapReward: SCRAP_INCOME.bootcampPerStage,
  }),
  Object.freeze({
    stage: 9,
    block: 4,
    id: 'bootcamp_09',
    title: 'M9: Tunnelbohrer-Jagd',
    arenaId: 'bunker_courtyard',
    prompt: 'MOLE_SAPPER gräbt sich unter Deckung! Kontere mit SEISMIC_THUMPER/DEPTH_CHARGE.',
    playerUnits: ['hunter', 'engi', 'aegis'],
    enemyUnits: ['mole_sapper', 'mole_sapper', 'ghost'],
    objectiveType: 'INTERCEPT_SAPPERS',
    scrapReward: SCRAP_INCOME.bootcampPerStage,
  }),
  Object.freeze({
    stage: 10,
    block: 4,
    id: 'bootcamp_10',
    title: 'M10: Abschlussprüfung & Kernbergung',
    arenaId: 'semi_default',
    prompt: 'Finale Prüfung! Siege im Zeitraffer-Gefecht und berge Veteranen-Kerne.',
    playerUnits: ['siege_tank', 'aegis', 'hunter', 'engi', 'ghost'],
    enemyUnits: ['juggernaut', 'siege_tank', 'mole_sapper', 'spotter_drone', 'heavy_mortar_walker'],
    objectiveType: 'ELIMINATE_ALL',
    isFinalStage: true,
    scrapReward: SCRAP_INCOME.bootcampPerStage,
  }),
]);

export const MISSIONS_CATALOG = Object.freeze([
  Object.freeze({
    id: 'mission_rescue',
    title: 'VIP- & Datenkern-Rettung',
    type: 'RESCUE_ESCORT',
    arenaSize: 60,
    parTimeSec: 180,
    scrapReward: 140,
    secondaryObjective: 'Kein Squad-Verlust während Eskorte',
    desc: 'BREACH_WALL sprengen -> VIP_UNIT (2s) befreien -> Eskorte zur EXTRACTION.',
    enemyUnits: ['aegis', 'hunter', 'scout', 'spotter_drone', 'mortar'],
  }),
  Object.freeze({
    id: 'mission_demolition',
    title: 'Reaktor-Sabotage',
    type: 'DEMOLITION_RAID',
    arenaSize: 70,
    parTimeSec: 210,
    scrapReward: 160,
    secondaryObjective: 'Alle 3 Schild-Knoten unter 90s zerstören',
    desc: 'SHIELD_GENERATOR_NODE (250 HP) zerstören -> Reaktor sprengen -> 60s Flucht.',
    enemyUnits: ['aegis', 'heavy_mortar_walker', 'light_apc', 'hunter', 'engi'],
  }),
  Object.freeze({
    id: 'mission_convoy',
    title: 'Konvoi-Abfangjagd',
    type: 'CONVOY_AMBUSH',
    arenaSize: 80,
    parTimeSec: 160,
    scrapReward: 170,
    secondaryObjective: 'Beide Fracht-Mules vor Sektor-Mitte stoppen',
    desc: '30s Hinterhalt-Aufbau -> Konvoi (1 Light-APC, 2 Fracht-Mule, 4 Eskorte) stoppen.',
    enemyUnits: ['light_apc', 'mule', 'mule', 'scout', 'hunter', 'aegis', 'mortar'],
  }),
  Object.freeze({
    id: 'mission_triangulation',
    title: 'Signal-Triangulation',
    type: 'KING_OF_THE_GRID',
    arenaSize: 70,
    hex: true,
    parTimeSec: 200,
    scrapReward: 180,
    secondaryObjective: 'Alpha/Beta/Gamma gleichzeitig >=50% halten',
    desc: '3x FORWARD_RELAY (Alpha/Beta/Gamma, 3s Hack) bis 100% Upload gegen Wellen halten.',
    enemyUnits: ['scout', 'hunter', 'ghost', 'spotter_drone', 'interceptor_drone', 'aegis'],
  }),
  Object.freeze({
    id: 'mission_stealth',
    title: 'Operation Blackout',
    type: 'STEALTH_INFILTRATION',
    arenaSize: 60,
    hour: 23.0,
    parTimeSec: 190,
    scrapReward: 190,
    secondaryObjective: 'Ohne ALARM=true abschließen',
    desc: 'TIMING_LASER & ALARM meiden. Bei Alarm: GATE zu + Juggernaut-Verstärkung.',
    enemyUnits: ['ghost', 'ghost', 'spotter_drone', 'aegis'],
  }),
  Object.freeze({
    id: 'mission_bunker_breach',
    title: 'Tunnel-Durchbruch',
    type: 'BUNKER_BREACH',
    arenaSize: 80,
    parTimeSec: 220,
    scrapReward: 210,
    secondaryObjective: 'Reaktor-C4 ohne Sapper-Verlust legen',
    desc: 'Front-Tor = INVULNERABLE_GATE -> mit mole_sapper untergraben -> C4 -> Extraktion.',
    enemyUnits: ['juggernaut', 'aegis', 'heavy_mortar_walker', 'hunter', 'engi'],
  }),
  Object.freeze({
    id: 'mission_defuse_protocol',
    title: 'Bomben-Entschärfung',
    type: 'DEFUSE_PROTOCOL',
    arenaSize: 70,
    parTimeSec: 200,
    scrapReward: 220,
    secondaryObjective: 'Kein Energie-Knoten unter 5.0s Resttimer',
    desc: 'mole_sapper & Phantom-Wellen greifen 3 Knoten (15.0s C4) an -> abfangen & entschärfen.',
    enemyUnits: ['mole_sapper', 'mole_sapper', 'ghost', 'ghost', 'scout', 'mine_dog'],
  }),
]);

export const HORDE_BASTION_WAVES = Object.freeze([
  Object.freeze({ wave: 1, label: 'W1: BLITZ_SCHWARM', units: ['scout', 'scout', 'mine_dog', 'mine_dog'] }),
  Object.freeze({ wave: 2, label: 'W2: PHANTOM_ZELLE', units: ['ghost', 'ghost', 'spotter_drone', 'hunter'] }),
  Object.freeze({ wave: 3, label: 'W3: LUFT- & STÖRANGRIFF', units: ['leech', 'interceptor_drone', 'spotter_drone', 'mortar'] }),
  Object.freeze({ wave: 4, label: 'W4: EISENFAUST', units: ['juggernaut', 'heavy_mortar_walker', 'juggernaut', 'aegis'] }),
  Object.freeze({ wave: 5, label: 'W5: FINALE & ELITE-ANKER', units: ['siege_tank', 'juggernaut', 'heavy_mortar_walker', 'ghost', 'engi'], hasBossAnchor: true }),
]);

export const CHALLENGES_CATALOG = Object.freeze([
  Object.freeze({ id: 'chal_01', title: 'Stahlregen im Nebel', arenaSize: 50, weather: 'DENSE_FOG', scrapReward: 120, themeReward: 'THEME_FOG_OPS', enemies: ['heavy_mortar_walker', 'spotter_drone', 'aegis', 'hunter'] }),
  Object.freeze({ id: 'chal_02', title: 'Maulwurf-Invasion', arenaSize: 50, weather: 'CLEAR', scrapReward: 140, themeReward: null, enemies: ['mole_sapper', 'mole_sapper', 'mole_sapper', 'ghost'] }),
  Object.freeze({ id: 'chal_03', title: 'Eiszeit-Durchbruch', arenaSize: 60, weather: 'BLIZZARD', season: 'WINTER', scrapReward: 160, themeReward: 'THEME_ARCTIC', enemies: ['siege_tank', 'light_apc', 'aegis', 'mortar'] }),
  Object.freeze({ id: 'chal_04', title: 'EMP-Blackout', arenaSize: 60, weather: 'ION_STORM', hour: 22.5, scrapReward: 180, themeReward: null, enemies: ['leech', 'ghost', 'interceptor_drone', 'juggernaut'] }),
  Object.freeze({ id: 'chal_05', title: 'Sandsturm-Konvoi', arenaSize: 70, weather: 'SANDSTORM', scrapReward: 190, themeReward: 'THEME_DESERT', enemies: ['light_apc', 'mule', 'siege_tank', 'scout', 'hunter'] }),
  Object.freeze({ id: 'chal_06', title: 'Scharfschützen-Gasse', arenaSize: 60, weather: 'RAIN_LIGHT', scrapReward: 150, themeReward: null, enemies: ['ghost', 'ghost', 'spotter_drone', 'aegis'] }),
  Object.freeze({ id: 'chal_07', title: 'Drohnen-Schwarm', arenaSize: 50, weather: 'CLEAR', scrapReward: 170, themeReward: null, enemies: ['spotter_drone', 'interceptor_drone', 'interceptor_drone', 'mine_dog', 'mine_dog'] }),
  Object.freeze({ id: 'chal_08', title: 'Panzer-Duell 4v4', arenaSize: 80, weather: 'RAIN_HEAVY', scrapReward: 210, themeReward: null, enemies: ['siege_tank', 'siege_tank', 'light_apc', 'engi'] }),
  Object.freeze({ id: 'chal_09', title: 'Nacht-Infiltration', arenaSize: 60, weather: 'CLEAR', hour: 1.0, scrapReward: 220, themeReward: 'THEME_NIGHT_OPS', enemies: ['ghost', 'ghost', 'ghost', 'leech'] }),
  Object.freeze({ id: 'chal_10', title: 'Apex-Zitadelle', arenaSize: 80, weather: 'ION_STORM', scrapReward: 250, themeReward: 'THEME_APEX', enemies: ['juggernaut', 'siege_tank', 'heavy_mortar_walker', 'mole_sapper', 'engi'] }),
]);

const DEFAULT_CAMPAIGNS = Object.freeze([
  Object.freeze({
    id: 'camp_iron_front',
    title: 'Operation Eisenfront (3 Stufen)',
    medalId: 'MEDAL_IRON_FRONT',
    scrapReward: 250,
    stages: Object.freeze([
      Object.freeze({ title: 'Stufe 1: Brückenkopf', arenaId: 'semi_default', doctrine: 'BLITZ_SCHWARM', weather: 'CLEAR', hour: 9.0, enemies: ['scout', 'hunter', 'aegis'] }),
      Object.freeze({ title: 'Stufe 2: Wüstensturm', arenaId: 'semi_default', doctrine: 'PHANTOM_ZELLE', weather: 'SANDSTORM', hour: 16.0, enemies: ['ghost', 'light_apc', 'mortar', 'spotter_drone'] }),
      Object.freeze({ title: 'Stufe 3: Zitadelle', arenaId: 'bunker_courtyard', doctrine: 'EISENFAUST', weather: 'ION_STORM', hour: 22.0, enemies: ['juggernaut', 'siege_tank', 'heavy_mortar_walker', 'engi'] }),
    ]),
  }),
]);

function seededRng(seed) {
  let s = (Number(seed) || 1337) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function evaluateMissionRank({ elapsedSec, parTimeSec = 180, losses = 0, secondaryDone = false }) {
  const ratio = elapsedSec / Math.max(1, parTimeSec);
  if (
    ratio <= MISSION_RANK_THRESHOLDS.S.maxTimeRatio &&
    losses <= MISSION_RANK_THRESHOLDS.S.maxLosses &&
    (!MISSION_RANK_THRESHOLDS.S.requiresSecondary || secondaryDone)
  ) {
    return 'S';
  }
  if (ratio <= MISSION_RANK_THRESHOLDS.A.maxTimeRatio && losses <= MISSION_RANK_THRESHOLDS.A.maxLosses) {
    return 'A';
  }
  if (ratio <= MISSION_RANK_THRESHOLDS.B.maxTimeRatio) {
    return 'B';
  }
  return 'C';
}

export function createModeManager() {
  let ctxRef = {};
  let activeSession = null;

  function computePlayerPower(roster) {
    const units = Array.isArray(roster) && roster.length > 0
      ? roster.slice(0, 6)
      : [{ chassisId: 'scout', weaponLv: 1 }, { chassisId: 'hunter', weaponLv: 1 }, { chassisId: 'aegis', weaponLv: 1 }];
    return units.reduce((sum, u) => sum + calculatePowerScore({
      chassisId: u.chassisId ?? 'scout',
      weaponUpgradeLv: u.weaponLv ?? 1,
    }), 0);
  }

  function buildTrainingScenario({ focus = 'BALANCED_SKIRMISH', size = 60, seed = 1337, playerPower = 540 } = {}) {
    const rng = seededRng(seed);
    const pools = {
      ANTI_TANK: ['siege_tank', 'light_apc', 'juggernaut', 'engi', 'mortar'],
      SNIPER_FOG_RECON: ['ghost', 'spotter_drone', 'hunter', 'scout'],
      MINEFIELD_BREACH: ['mine_dog', 'juggernaut', 'mole_sapper', 'aegis', 'engi'],
      FORTRESS_SIEGE: ['juggernaut', 'heavy_mortar_walker', 'aegis', 'engi', 'hunter'],
      LOGISTICS_ENDURANCE: ['mule', 'engi', 'hunter', 'aegis', 'light_apc'],
      BALANCED_SKIRMISH: ['scout', 'hunter', 'aegis', 'mortar', 'spotter_drone'],
    };
    const pool = pools[focus] ?? pools.BALANCED_SKIRMISH;
    const targetMin = Math.round(playerPower * TRAINING_POWER_MATCH_BAND[0]);
    const targetMax = Math.round(playerPower * TRAINING_POWER_MATCH_BAND[1]);

    const enemies = [];
    let enemyPower = 0;
    let guard = 0;
    while (enemyPower < targetMin && enemies.length < 8 && guard < 30) {
      guard += 1;
      const pick = pool[Math.floor(rng() * pool.length)];
      const ps = calculatePowerScore({ chassisId: pick, weaponUpgradeLv: 1 });
      if (enemyPower + ps <= targetMax || enemies.length === 0) {
        enemies.push(pick);
        enemyPower += ps;
      }
    }
    const weatherByFocus = {
      SNIPER_FOG_RECON: 'DENSE_FOG',
      FORTRESS_SIEGE: 'RAIN_HEAVY',
      ANTI_TANK: 'CLEAR',
    };
    return {
      mode: 'training',
      focus,
      arenaId: size >= 75 ? 'semi_default' : 'semi_default',
      arenaSize: [40, 60, 80].includes(Number(size)) ? Number(size) : 60,
      seed: Number(seed) || 1337,
      weather: weatherByFocus[focus] ?? 'CLEAR',
      targetPowerBand: [targetMin, targetMax],
      enemyPower,
      enemies,
    };
  }

  function startMode(modeId, options = {}) {
    const session = startModeInner(modeId, options);
    if (session && options.startAsSpectator !== undefined) {
      session.startAsSpectator = Boolean(options.startAsSpectator);
    }
    return session;
  }

  function startModeInner(modeId, options = {}) {
    const meta = ctxRef.state?.getSlice?.('meta') ?? {};
    const roster = meta.squadState?.roster ?? [];
    const playerPower = computePlayerPower(roster);
    const isCoop = Boolean(options.coop);
    const coopBudgetMult = isCoop ? 1.35 : 1.0;

    if (modeId === 'bootcamp') {
      const stageNum = Math.max(1, Math.min(10, Number(options.stage ?? 1)));
      const def = BOOTCAMP_CAMPAIGN_10[stageNum - 1];
      activeSession = {
        mode: 'bootcamp',
        stage: stageNum,
        def,
        arenaId: def.arenaId,
        weather: def.weather ?? 'CLEAR',
        hour: def.hour ?? 12.0,
        prompt: def.prompt,
        elapsedSec: 0,
        completed: false,
        enemyChassisList: [...def.enemyUnits],
        playerChassisList: [...def.playerUnits],
        objectives: [{ id: 'main', label: def.title, done: false }],
      };
      return activeSession;
    }

    if (modeId === 'training_gen' || modeId === 'training') {
      const scenario = buildTrainingScenario({
        focus: options.focus ?? TRAINING_FOCUS_TEMPLATES[5],
        size: options.size ?? 60,
        seed: options.seed ?? 1337,
        playerPower,
      });
      activeSession = {
        ...scenario,
        prompt: `Training [${scenario.focus}] · Ziel-PS [${scenario.targetPowerBand[0]}–${scenario.targetPowerBand[1]}]`,
        elapsedSec: 0,
        completed: false,
        enemyChassisList: scenario.enemies,
      };
      return activeSession;
    }

    if (modeId === 'mission') {
      const mission = MISSIONS_CATALOG.find((m) => m.id === options.missionId) ?? MISSIONS_CATALOG[0];
      const enemies = [...mission.enemyUnits];
      if (isCoop) {
        const extraCount = Math.max(1, Math.round(enemies.length * (coopBudgetMult - 1)));
        for (let i = 0; i < extraCount; i += 1) {
          enemies.push(mission.enemyUnits[i % mission.enemyUnits.length]);
        }
      }
      activeSession = {
        mode: 'mission',
        missionId: mission.id,
        mission,
        coop: isCoop,
        arenaId: mission.arenaSize >= 70 ? 'semi_default' : 'bunker_courtyard',
        weather: mission.weather ?? 'CLEAR',
        hour: mission.hour ?? 12.0,
        alarmTriggered: false,
        elapsedSec: 0,
        completed: false,
        enemyChassisList: enemies,
        prompt: `${mission.title}: ${mission.desc}`,
      };
      return activeSession;
    }

    if (modeId === 'horde_bastion') {
      activeSession = {
        mode: 'horde_bastion',
        coop: isCoop,
        arenaId: 'semi_default',
        phase: 'PREP', // PREP (45s) -> WAVE -> INTERMISSION (30s)
        phaseTimerSec: 45,
        wave: 1,
        maxWaves: 5,
        buildPoints: 40,
        relayHp: COMMAND_POST_CONFIG.relayHpUpgraded,
        relayMaxHp: COMMAND_POST_CONFIG.relayHpUpgraded,
        elapsedSec: 0,
        completed: false,
        enemyChassisList: [...HORDE_BASTION_WAVES[0].units],
        prompt: 'HORDE_BASTION: 45s Vorbereitung (40 Baupunkte, 900 HP Relais).',
      };
      return activeSession;
    }

    if (modeId === 'endless_siege' || modeId === 'endless_survival') {
      activeSession = {
        mode: 'endless_survival',
        coop: isCoop,
        arenaId: 'semi_default',
        wave: 1,
        scrapMultiplier: 1.0,
        activeMutator: null,
        awaitingExtractDecision: false,
        waveIntermissionSec: 0,
        extracted: false,
        ghostPacemaker: {
          rivalName: options.rivalName ?? 'Eisenfuchs#4819',
          rivalBestWave: options.rivalBestWave ?? 12,
        },
        elapsedSec: 0,
        completed: false,
        enemyChassisList: ['scout', 'hunter', 'aegis'],
        prompt: 'ENDLESS_SURVIVAL: Welle 1 — Halte durch bis Welle 5 für Extract-or-Push!',
      };
      return activeSession;
    }

    if (modeId === 'mass_warfare') {
      const countPerSide = Math.max(15, Math.min(50, Number(options.unitsPerSide ?? 50)));
      const pool = ['scout', 'hunter', 'aegis', 'mortar', 'light_apc', 'siege_tank', 'spotter_drone', 'heavy_mortar_walker'];
      const playerChassisList = Array.from({ length: countPerSide }, (_, i) => pool[i % pool.length]);
      const enemyChassisList = Array.from({ length: countPerSide }, (_, i) => pool[(i + 2) % pool.length]);
      activeSession = {
        mode: 'mass_warfare',
        arenaId: 'semi_default',
        arenaSize: 120,
        unitsPerSide: countPerSide,
        playerChassisList,
        enemyChassisList,
        elapsedSec: 0,
        completed: false,
        prompt: `MASSEN-WARFARE (${countPerSide}v${countPerSide}): Drohnen-Leitposten & aiWorker aktiv.`,
      };
      return activeSession;
    }

    if (modeId === 'league') {
      activeSession = {
        mode: 'league',
        bracket: options.bracket ?? 'SILBER',
        round: Number(options.round ?? 1),
        arenaId: 'semi_default',
        elapsedSec: 0,
        completed: false,
        enemyChassisList: ['hunter', 'aegis', 'light_apc', 'spotter_drone'],
        prompt: `LIGA [${options.bracket ?? 'SILBER'}] Runde ${options.round ?? 1}`,
      };
      return activeSession;
    }

    if (modeId === 'challenge') {
      const ch = CHALLENGES_CATALOG.find((c) => c.id === options.challengeId) ?? CHALLENGES_CATALOG[0];
      activeSession = {
        mode: 'challenge',
        challengeId: ch.id,
        challenge: ch,
        arenaId: 'semi_default',
        weather: ch.weather ?? 'CLEAR',
        season: ch.season ?? 'INDUSTRIAL',
        hour: ch.hour ?? 12.0,
        elapsedSec: 0,
        completed: false,
        enemyChassisList: [...ch.enemies],
        prompt: `Herausforderung: ${ch.title} (+${ch.scrapReward} Scrap)`,
      };
      return activeSession;
    }

    if (modeId === 'campaign') {
      const customList = meta.customCampaigns ?? [];
      const camp = [...DEFAULT_CAMPAIGNS, ...customList].find((c) => c.id === options.campaignId) ?? DEFAULT_CAMPAIGNS[0];
      const stageIdx = Math.max(0, Math.min((camp.stages?.length ?? 1) - 1, Number(options.stageIdx ?? 0)));
      const stageDef = camp.stages[stageIdx];
      activeSession = {
        mode: 'campaign',
        campaignId: camp.id,
        campaign: camp,
        stageIdx,
        arenaId: stageDef.arenaId ?? 'semi_default',
        weather: stageDef.weather ?? 'CLEAR',
        hour: stageDef.hour ?? 12.0,
        elapsedSec: 0,
        completed: false,
        enemyChassisList: [...(stageDef.enemies ?? ['scout', 'hunter', 'aegis'])],
        prompt: `${camp.title} — ${stageDef.title}`,
      };
      return activeSession;
    }

    if (modeId === 'test_mode') {
      const size = Math.max(50, Math.min(200, Number(options.arenaSize ?? 200)));
      const unitsPerSide = Math.max(1, Math.min(100, Number(options.unitsPerSide ?? 15)));
      const pool = ['scout', 'hunter', 'aegis', 'mortar', 'light_apc', 'siege_tank', 'spotter_drone', 'heavy_mortar_walker', 'ghost', 'engi', 'juggernaut'];
      const playerChassisList = Array.from({ length: unitsPerSide }, (_, i) => pool[i % pool.length]);
      const enemyChassisList = Array.from({ length: unitsPerSide }, (_, i) => pool[(i + 2) % pool.length]);
      const arenaId = options.layout === 'semi' ? 'semi_default' : 'hex_fortress';
      activeSession = {
        mode: 'test_mode',
        sandbox: true,
        startAsSpectator: Boolean(options.startAsSpectator),
        arenaId,
        arenaSize: size,
        unitsPerSide,
        seed: Number(options.seed ?? 4242),
        weather: options.weather ?? 'CLEAR',
        hour: options.hour ?? 12.0,
        playerChassisList,
        enemyChassisList,
        elapsedSec: 0,
        completed: false,
        prompt: `TESTMODUS (${size}x${size}, ${unitsPerSide}v${unitsPerSide}): [Strg+E] für Test-Menü.`,
      };
      return activeSession;
    }

    // Default: solo_std | solo_large | squad_vs_squad
    activeSession = {
      mode: modeId || 'solo_std',
      arenaId: options.arenaId ?? (modeId === 'solo_large' ? 'semi_default' : 'bunker_courtyard'),
      arenaSize: Number.isFinite(Number(options.arenaSize)) ? Number(options.arenaSize) : undefined,
      weather: options.weather ?? 'CLEAR',
      hour: options.hour ?? 12.0,
      elapsedSec: 0,
      completed: false,
      enemyChassisList: modeId === 'solo_large'
        ? ['scout', 'hunter', 'aegis', 'light_apc', 'heavy_mortar_walker', 'juggernaut']
        : ['scout', 'hunter', 'aegis', 'mortar', 'engi', 'leech', 'hunter'],
      prompt: `Gefecht [${modeId || 'solo_std'}] gestartet.`,
    };
    return activeSession;
  }

  function advanceWave({ bypassExtractGate = false } = {}) {
    if (!activeSession) return null;
    if (activeSession.mode === 'horde_bastion') {
      if (activeSession.wave >= activeSession.maxWaves) {
        activeSession.completed = true;
        activeSession.outcome = 'VICTORY';
        return activeSession;
      }
      activeSession.wave += 1;
      activeSession.phase = 'INTERMISSION';
      activeSession.phaseTimerSec = 30;
      activeSession.buildPoints += 15;
      const waveDef = HORDE_BASTION_WAVES[activeSession.wave - 1];
      activeSession.enemyChassisList = [...waveDef.units];
      activeSession.prompt = `${waveDef.label} in 30s! (+15 Baupunkte & SUPPLY_DROP)`;
      return activeSession;
    }

    if (activeSession.mode === 'endless_survival') {
      const nextWave = activeSession.wave + 1;
      if (
        !bypassExtractGate &&
        activeSession.wave % ENDLESS_SURVIVAL_CONFIG.extractOrPushWaveInterval === 0 &&
        !activeSession.awaitingExtractDecision
      ) {
        activeSession.awaitingExtractDecision = true;
        activeSession.prompt = `Welle ${activeSession.wave} geschafft! EXTRACT (sicherer Scrap) oder PUSH (+Mutator & Schwarzmarkt)?`;
        const nextScrapMultiplier = Number((1 + activeSession.wave * 0.25).toFixed(2));
        const nextMutatorIdx = Math.floor(
          (nextWave / ENDLESS_SURVIVAL_CONFIG.mutatorWaveInterval) % ENDLESS_SURVIVAL_CONFIG.mutators.length,
        );
        const nextMutator = ENDLESS_SURVIVAL_CONFIG.mutators[nextMutatorIdx];
        ctxRef.eventBus?.emit?.('MODE_EXTRACT_PROMPT', {
          mode: 'endless_survival',
          session: activeSession,
          wave: activeSession.wave,
          scrapMultiplier: activeSession.scrapMultiplier,
          nextWave,
          nextScrapMultiplier,
          nextMutator,
          prompt: activeSession.prompt,
        });
        return activeSession;
      }
      activeSession.awaitingExtractDecision = false;
      activeSession.wave = nextWave;
      activeSession.scrapMultiplier = Number((1 + (nextWave - 1) * 0.25).toFixed(2));
      if (nextWave % ENDLESS_SURVIVAL_CONFIG.mutatorWaveInterval === 1 && nextWave > 1) {
        const idx = Math.floor((nextWave / 5) % ENDLESS_SURVIVAL_CONFIG.mutators.length);
        activeSession.activeMutator = ENDLESS_SURVIVAL_CONFIG.mutators[idx];
      }
      const pool = ['scout', 'hunter', 'aegis', 'ghost', 'light_apc', 'siege_tank', 'juggernaut', 'mole_sapper'];
      const count = Math.min(12, 2 + nextWave);
      activeSession.enemyChassisList = Array.from({ length: count }, (_, i) => pool[(nextWave + i) % pool.length]);
      const diff = nextWave - activeSession.ghostPacemaker.rivalBestWave;
      const paceText = diff >= 0
        ? `${diff} Welle(n) vor ${activeSession.ghostPacemaker.rivalName}!`
        : `${Math.abs(diff)} Welle(n) hinter ${activeSession.ghostPacemaker.rivalName}`;
      activeSession.prompt = `Welle ${nextWave} · Mutator: ${activeSession.activeMutator ?? 'Keine'} · ${paceText}`;
      return activeSession;
    }
    return activeSession;
  }

  function resolveExtractOrPush(decision) {
    if (!activeSession || activeSession.mode !== 'endless_survival' || activeSession.completed) return null;
    if (decision === 'EXTRACT') {
      activeSession.extracted = true;
      activeSession.completed = true;
      activeSession.outcome = 'VICTORY';
      activeSession.awaitingExtractDecision = false;
      activeSession.waveIntermissionSec = 0;
      ctxRef.eventBus?.emit?.('MODE_MATCH_ENDED', { session: activeSession, outcome: 'VICTORY' });
      return activeSession;
    }
    // PUSH
    activeSession.awaitingExtractDecision = false;
    activeSession.waveIntermissionSec = 0;
    const nextSession = advanceWave({ bypassExtractGate: true });
    if (nextSession && !nextSession.completed) {
      ctxRef.eventBus?.emit?.('MODE_WAVE_SPAWN', {
        mode: 'endless_survival',
        wave: nextSession.wave,
        enemies: [...(nextSession.enemyChassisList ?? [])],
      });
    }
    return nextSession;
  }

  function init(ctx = {}) {
    ctxRef = ctx;
  }

  function update(dt, ctx = {}) {
    if (!activeSession || activeSession.completed) return;
    const step = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    activeSession.elapsedSec += step;

    if (activeSession.mode === 'horde_bastion' && (activeSession.phase === 'PREP' || activeSession.phase === 'INTERMISSION')) {
      activeSession.phaseTimerSec = Math.max(0, activeSession.phaseTimerSec - step);
      if (activeSession.phaseTimerSec <= 0) {
        activeSession.phase = 'WAVE';
        const waveDef = HORDE_BASTION_WAVES[activeSession.wave - 1];
        activeSession.prompt = `${waveDef.label} greift an!`;
        ctxRef.eventBus?.emit?.('MODE_WAVE_STARTED', { mode: 'horde_bastion', wave: activeSession.wave });
        ctxRef.eventBus?.emit?.('MODE_WAVE_SPAWN', { mode: 'horde_bastion', wave: activeSession.wave, enemies: [...(waveDef.units ?? [])] });
      } else if (activeSession.phase === 'INTERMISSION') {
        return;
      }
    }

    if (activeSession.mode === 'endless_survival' && activeSession.waveIntermissionSec > 0) {
      activeSession.waveIntermissionSec = Math.max(0, activeSession.waveIntermissionSec - step);
      if (activeSession.waveIntermissionSec <= 0) {
        activeSession.waveIntermissionSec = 0;
        advanceWave();
        if (!activeSession.awaitingExtractDecision) {
          ctxRef.eventBus?.emit?.('MODE_WAVE_SPAWN', {
            mode: 'endless_survival',
            wave: activeSession.wave,
            enemies: [...(activeSession.enemyChassisList ?? [])],
          });
        }
      }
      return;
    }

    // Check enemy elimination for standard/wave completion if bots are provided
    if (activeSession.sandbox || activeSession.mode === 'test_mode') return;
    const bots = ctx.bots;
    if (Array.isArray(bots) && bots.length > 0 && activeSession.elapsedSec > 1.5) {
      const aliveBlue = bots.filter((b) => b.team === 'TEAM_BLUE' && b.hp > 0).length;
      const aliveRed = bots.filter((b) => b.team === 'TEAM_RED' && b.hp > 0).length;
      if (aliveBlue === 0) {
        activeSession.completed = true;
        activeSession.outcome = 'DEFEAT';
        ctxRef.eventBus?.emit?.('MODE_MATCH_ENDED', { session: activeSession, outcome: 'DEFEAT' });
      } else if (aliveRed === 0) {
        if (activeSession.mode === 'endless_survival' || activeSession.mode === 'endless_siege') {
          if (!activeSession.awaitingExtractDecision && !(activeSession.waveIntermissionSec > 0)) {
            const isExtractGate = activeSession.wave % ENDLESS_SURVIVAL_CONFIG.extractOrPushWaveInterval === 0;
            activeSession.waveIntermissionSec = 4.0;
            activeSession.prompt = isExtractGate
              ? `Welle ${activeSession.wave} abgewehrt! Extract-or-Push in 4s…`
              : `Welle ${activeSession.wave} abgewehrt! Nächste Welle in 4s…`;
            ctxRef.eventBus?.emit?.('MODE_WAVE_CLEARED', {
              mode: 'endless_survival',
              wave: activeSession.wave,
              nextWave: activeSession.wave + 1,
              countdownSec: 4.0,
              isExtractGate,
              prompt: activeSession.prompt,
            });
          }
          return;
        }
        if (activeSession.mode === 'horde_bastion') {
          if (activeSession.phase === 'INTERMISSION') return;
          if (activeSession.wave < activeSession.maxWaves) {
            const clearedWave = activeSession.wave;
            advanceWave();
            ctxRef.eventBus?.emit?.('MODE_WAVE_CLEARED', {
              mode: 'horde_bastion',
              wave: clearedWave,
              nextWave: activeSession.wave,
              countdownSec: activeSession.phaseTimerSec,
              prompt: activeSession.prompt,
            });
            return;
          }
          activeSession.completed = true;
          activeSession.outcome = 'VICTORY';
          ctxRef.eventBus?.emit?.('MODE_MATCH_ENDED', { session: activeSession, outcome: 'VICTORY' });
          return;
        }
        if (!activeSession.awaitingExtractDecision) {
          activeSession.completed = true;
          activeSession.outcome = 'VICTORY';
          ctxRef.eventBus?.emit?.('MODE_MATCH_ENDED', { session: activeSession, outcome: 'VICTORY' });
        }
      }
    }
  }

  function exportState() {
    return {
      activeSession: activeSession ? structuredClone(activeSession) : null,
      bootcampCount: BOOTCAMP_CAMPAIGN_10.length,
      missionsCount: MISSIONS_CATALOG.length,
      challengesCount: CHALLENGES_CATALOG.length,
    };
  }

  function importState(snapshot) {
    if (snapshot && 'activeSession' in snapshot) {
      activeSession = snapshot.activeSession ? structuredClone(snapshot.activeSession) : null;
    }
  }

  function abortMatch() {
    if (!activeSession) return null;
    activeSession.completed = true;
    activeSession.outcome = 'ABORTED';
    return activeSession;
  }

  function dispose() {
    activeSession = null;
  }

  return {
    init,
    update,
    exportState,
    importState,
    dispose,
    startMode,
    abortMatch,
    advanceWave,
    resolveExtractOrPush,
    buildTrainingScenario,
    getActiveSession: () => activeSession,
    getBootcampCatalog: () => BOOTCAMP_CAMPAIGN_10,
    getMissionsCatalog: () => MISSIONS_CATALOG,
    getChallengesCatalog: () => CHALLENGES_CATALOG,
    getCampaignsCatalog: () => DEFAULT_CAMPAIGNS,
  };
}

export const modeManager = createModeManager();
