/**
 * TACTICAL WARFARE (v1.4-final) — Phase P4 Career, Contracts, Trophies, Veterans & Performance
 * Source: docs/specs/06_SPEC_MODES_MULTIPLAYER_META.md §7-8 & 01_SPEC_BALANCE_DATA.md §10
 *
 * Implements:
 * - COMMANDER_RANKS_TABLE (10 ranks, XP & rewards)
 * - TACTICAL_CONTRACTS (3 Daily + 2 Weekly + 1x free Daily Reroll, T1/T2/T3 rating tiers)
 * - VETERAN_RANKS_CONFIG (0-3 stars, CORE_RECOVERY 50% preservation, HALL_OF_FAME)
 * - BLACKBOX_REVERSE_ENGINEERING (boss data module -> espionage scan template)
 * - TROPHY_CABINET_MILESTONES (12 trophies auto-evaluated)
 * - BATTLE_LOG_CHRONICLE (max 100) & UNIT_ROSTER_PERFORMANCE (7 sort criteria, status filters)
 * - BLACK_MARKET_MODS (3 random offers after victory / every 5 survival waves)
 *
 * Strict Module Interface Contract: init(ctx), update(dt, ctx), exportState(), importState(s), dispose()
 */

import {
  BLACK_MARKET_MOD_IDS,
  CHASSIS_IDS,
  CHIP_IDS,
  COMMANDER_RANKS_TABLE,
  COMMANDER_XP_CONFIG,
  CONTRACT_GENERATOR_TEMPLATES,
  SCRAP_INCOME,
  TROPHY_CABINET_MILESTONES,
  VETERAN_RANKS_CONFIG,
} from '../config/balanceConfig.js';
import { simRng } from '../core/rng.js';
import { evaluateMissionRank } from './modeManager.js';

const WEEKLY_SKIN_REWARDS = ['DESERT_CAMO', 'ARCTIC_WHITE', 'NIGHT_CARBON', 'GOLD_ACE'];

const DAILY_CONTRACT_POOL = [
  { id: 'dc_kills', metric: 'kills', target: 5, label: 'Erziele 5 Abschüsse' },
  { id: 'dc_wins', metric: 'wins', target: 1, label: 'Gewinne 1 Gefecht' },
  { id: 'dc_damage', metric: 'damageDealt', target: 1200, label: 'Verursache 1.200 Schaden' },
  { id: 'dc_support', metric: 'supportActions', target: 3, label: 'Leiste 3 Support-Aktionen' },
  { id: 'dc_cores', metric: 'coresRecovered', target: 1, label: 'Berge 1 Veteranen-Kern' },
];

const WEEKLY_CONTRACT_POOL = [
  { id: 'wc_wins', metric: 'wins', target: 5, label: 'Gewinne 5 Gefechte in dieser Woche' },
  { id: 'wc_kills', metric: 'kills', target: 25, label: 'Erziele 25 Abschüsse in dieser Woche' },
  { id: 'wc_survival', metric: 'survivalWaves', target: 15, label: 'Überlebe 15 Survival-Wellen' },
];

function getTodayIso() {
  return new Date().toISOString().slice(0, 10);
}

function getWeekKey() {
  const d = new Date();
  const onejan = new Date(d.getFullYear(), 0, 1);
  const week = Math.ceil((((d - onejan) / 86400000) + onejan.getDay() + 1) / 7);
  return `${d.getFullYear()}-W${String(week).padStart(2, '0')}`;
}

function getTierForRating(rating = 1000) {
  if (rating >= CONTRACT_GENERATOR_TEMPLATES.tiers.T3.minRating) return 'T3';
  if (rating >= CONTRACT_GENERATOR_TEMPLATES.tiers.T2.minRating) return 'T2';
  return 'T1';
}

function computeVeteranRank(kills = 0) {
  let matched = VETERAN_RANKS_CONFIG.ranks[0];
  for (const r of VETERAN_RANKS_CONFIG.ranks) {
    if (kills >= r.minKills) matched = r;
  }
  return matched;
}

export function createCareerManager({ rng = simRng } = {}) {
  let activeRng = rng;
  let ctxRef = {};
  let lastBlackboxReport = null;

  function getMeta() {
    return ctxRef.state?.getSlice?.('meta') ?? {};
  }

  function updateMeta(mutator, reason = 'career_update') {
    if (ctxRef.state?.updateSlice) {
      ctxRef.state.updateSlice('meta', mutator, reason);
    }
  }

  function buildContractFromTemplate(tpl, tierKey, isWeekly, idx) {
    const tierCfg = CONTRACT_GENERATOR_TEMPLATES.tiers[tierKey] ?? CONTRACT_GENERATOR_TEMPLATES.tiers.T1;
    const scrap = isWeekly
      ? Math.round((CONTRACT_GENERATOR_TEMPLATES.weeklyScrapRange[0] + CONTRACT_GENERATOR_TEMPLATES.weeklyScrapRange[1]) * 0.5)
      : Math.round((tierCfg.scrapRange[0] + tierCfg.scrapRange[1]) * 0.5);
    const xp = isWeekly ? 220 : (tierKey === 'T3' ? 160 : tierKey === 'T2' ? 120 : 80);
    return {
      uid: `${isWeekly ? 'w' : 'd'}_${tpl.id}_${idx}`,
      id: tpl.id,
      label: tpl.label,
      metric: tpl.metric,
      target: tpl.target,
      progress: 0,
      completed: false,
      claimed: false,
      isWeekly,
      tier: tierKey,
      scrapReward: scrap,
      xpReward: xp,
      skinReward: isWeekly ? WEEKLY_SKIN_REWARDS[idx % WEEKLY_SKIN_REWARDS.length] : null,
    };
  }

  function ensureContracts({ force = false } = {}) {
    const meta = getMeta();
    const ac = meta.activeContracts ?? {};
    const rating = meta.squadState?.arenaRating ?? 1000;
    const tierKey = getTierForRating(rating);
    const today = getTodayIso();
    const week = getWeekKey();
    let changed = false;

    let daily = Array.isArray(ac.daily) ? ac.daily : [];
    let weekly = Array.isArray(ac.weekly) ? ac.weekly : [];
    let lastDailyDate = ac.lastDailyDate ?? '';
    let lastWeeklyDate = ac.lastWeeklyDate ?? '';

    if (force || lastDailyDate !== today || daily.length === 0) {
      daily = DAILY_CONTRACT_POOL.slice(0, CONTRACT_GENERATOR_TEMPLATES.dailyCount)
        .map((tpl, idx) => buildContractFromTemplate(tpl, tierKey, false, idx));
      lastDailyDate = today;
      changed = true;
    }

    if (force || lastWeeklyDate !== week || weekly.length === 0) {
      weekly = WEEKLY_CONTRACT_POOL.slice(0, CONTRACT_GENERATOR_TEMPLATES.weeklyCount)
        .map((tpl, idx) => buildContractFromTemplate(tpl, tierKey, true, idx));
      lastWeeklyDate = week;
      changed = true;
    }

    if (changed) {
      updateMeta((prev) => ({
        ...prev,
        activeContracts: {
          ...(prev.activeContracts ?? {}),
          daily,
          weekly,
          lastDailyDate,
          lastWeeklyDate,
        },
      }), 'contracts_refresh');
    }
    return { daily, weekly };
  }

  function rerollDailyContract(uid) {
    const meta = getMeta();
    const ac = meta.activeContracts ?? {};
    const today = getTodayIso();
    if (ac.lastRerollDate === today) {
      return { ok: false, reason: 'REROLL_ALREADY_USED_TODAY' };
    }
    const daily = [...(ac.daily ?? [])];
    const idx = daily.findIndex((c) => c.uid === uid);
    if (idx < 0) return { ok: false, reason: 'CONTRACT_NOT_FOUND' };

    const usedIds = new Set(daily.map((c) => c.id));
    const replacement = DAILY_CONTRACT_POOL.find((t) => !usedIds.has(t.id)) ?? DAILY_CONTRACT_POOL[0];
    const tierKey = getTierForRating(meta.squadState?.arenaRating ?? 1000);
    daily[idx] = buildContractFromTemplate(replacement, tierKey, false, idx + 10);

    updateMeta((prev) => ({
      ...prev,
      activeContracts: {
        ...(prev.activeContracts ?? {}),
        daily,
        lastRerollDate: today,
      },
    }), 'contract_reroll');
    return { ok: true, contract: daily[idx] };
  }

  function claimContract(uid) {
    const meta = getMeta();
    const ac = meta.activeContracts ?? {};
    let claimedContract = null;
    const updateList = (list) => (list ?? []).map((c) => {
      if (c.uid === uid && c.completed && !c.claimed) {
        claimedContract = { ...c, claimed: true };
        return claimedContract;
      }
      return c;
    });
    const daily = updateList(ac.daily);
    const weekly = updateList(ac.weekly);
    if (!claimedContract) return { ok: false, reason: 'NOT_CLAIMABLE' };

    updateMeta((prev) => {
      const nextXp = (prev.commanderProfile?.xp ?? 0) + claimedContract.xpReward;
      const nextRank = resolveRankForXp(nextXp);
      const unlockedSkins = new Set(prev.squadState?.unlockedSkins ?? []);
      const acSkins = new Set(prev.activeContracts?.unlockedSkins ?? []);
      if (claimedContract.skinReward) {
        unlockedSkins.add(claimedContract.skinReward);
        acSkins.add(claimedContract.skinReward);
      }
      return {
        ...prev,
        commanderProfile: {
          ...(prev.commanderProfile ?? {}),
          xp: nextXp,
          rankId: nextRank.rankId,
          rank: nextRank.code,
        },
        squadState: {
          ...(prev.squadState ?? {}),
          scrap: (prev.squadState?.scrap ?? 0) + claimedContract.scrapReward,
          unlockedSkins: Array.from(unlockedSkins),
        },
        activeContracts: {
          ...(prev.activeContracts ?? {}),
          daily,
          weekly,
          unlockedSkins: Array.from(acSkins),
        },
      };
    }, 'contract_claim');

    ctxRef.eventBus?.emit?.('CONTRACT_CLAIMED', claimedContract);
    return { ok: true, contract: claimedContract };
  }

  function resolveRankForXp(xp = 0) {
    let rank = COMMANDER_RANKS_TABLE[0];
    for (const r of COMMANDER_RANKS_TABLE) {
      if (xp >= r.minXp) rank = r;
    }
    return rank;
  }

  function scanBlackboxModule(enemyDoctrine = 'EISENFAUST') {
    const templates = {
      EISENFAUST: {
        doctrine: 'EISENFAUST',
        formation: 'Schildwall',
        chips: ['C_UNDER_HALF_HP -> A_USE_MEDKIT', 'C_IN_RANGE -> A_HOLD_FIRE_LINE', 'C_ALLY_LOW -> A_GUARD_ALLY'],
      },
      PHANTOM_ZELLE: {
        doctrine: 'PHANTOM_ZELLE',
        formation: 'Flanken-Zange',
        chips: ['C_NO_LOS -> A_FLANK', 'C_ENEMY_RELOADING -> A_RUSH_TARGET', 'C_UNDER_FIRE -> A_DROP_SMOKE'],
      },
      BLITZ_SCHWARM: {
        doctrine: 'BLITZ_SCHWARM',
        formation: 'Keil',
        chips: ['C_RELAY_OPEN -> A_CAPTURE_RELAY', 'C_ENEMY_CLOSE -> A_CIRCLE_STRAFE', 'C_LOW_AMMO -> A_RESUPPLY_ALLY'],
      },
    };
    const report = {
      scannedAt: new Date().toISOString(),
      ...(templates[enemyDoctrine] ?? templates.EISENFAUST),
    };
    lastBlackboxReport = report;
    updateMeta((prev) => ({
      ...prev,
      missionState: {
        ...(prev.missionState ?? {}),
        capturedBlueprints: [report, ...(prev.missionState?.capturedBlueprints ?? [])].slice(0, 10),
      },
    }), 'blackbox_scan');
    return report;
  }

  function evaluateTrophies(meta, matchReport = {}) {
    const unlocked = new Set(meta.unlockedTrophies ?? []);
    const prof = meta.commanderProfile ?? {};
    const roster = meta.squadState?.roster ?? [];

    if (roster.some((u) => (u.veteranRank ?? 0) >= 3) || (matchReport.acesCount ?? 0) > 0) unlocked.add('T_FIRST_ACE');
    if ((prof.bestSurvivalWave ?? 0) >= 25 || (matchReport.survivalWave ?? 0) >= 25) unlocked.add('T_SURVIVAL_25');
    if ((prof.molesIntercepted ?? 0) >= 5) unlocked.add('T_MOLE_HUNTER');
    if (matchReport.mode === 'hex_2v2v2' && matchReport.outcome === 'VICTORY') unlocked.add('T_HEX_CHAMPION');
    if (matchReport.mode === 'horde_bastion' && matchReport.outcome === 'VICTORY') unlocked.add('T_BASTION_GUARD');
    if ((prof.coresRecoveredTotal ?? 0) >= 5) unlocked.add('T_CORE_SAVIOR');
    if (matchReport.outcome === 'VICTORY' && matchReport.nightNoHeadlights) unlocked.add('T_NIGHT_GHOST');
    if ((matchReport.ammoRackChainKills ?? 0) >= 2) unlocked.add('T_CHAIN_REACTION');
    if ((meta.customArenas?.length ?? 0) > 0 && (meta.customCampaigns?.length ?? 0) > 0) unlocked.add('T_ARCHITECT');
    if (matchReport.overclockActive || roster.some((u) => u.overclockActive)) unlocked.add('T_MASTER_CODER');
    const bc = meta.onboardingState?.bootcampCompleted ?? [];
    if (bc.length >= 10 && bc.every(Boolean)) unlocked.add('T_CAMPAIGN_HERO');
    if ((prof.rankId ?? 1) >= 10) unlocked.add('T_SUPREME');

    return Array.from(unlocked);
  }

  function finalizeMatch(report = {}) {
    ensureContracts();
    const meta = getMeta();
    const mode = report.mode ?? 'solo_std';
    const outcome = report.outcome ?? 'VICTORY';
    const isWin = outcome === 'VICTORY';
    const kills = Number(report.kills ?? 0);
    const heavyKills = Number(report.heavyKills ?? 0);
    const assists = Number(report.assists ?? 0);
    const coresRecovered = Number(report.coresRecovered ?? 0);
    const supportActions = Math.min(SCRAP_INCOME.supportActionCapPerMatch, Number(report.supportActions ?? 0));
    const damageDealt = Number(report.damageDealt ?? 0);
    const healingDone = Number(report.healingDone ?? 0);
    const durationSec = Math.max(1, Number(report.durationSec ?? 60));

    // 1. Scrap & XP calculation
    let scrapEarned = 0;
    let xpEarned = isWin ? COMMANDER_XP_CONFIG.win : COMMANDER_XP_CONFIG.participation;

    if (mode === 'bootcamp') {
      scrapEarned = isWin ? SCRAP_INCOME.bootcampPerStage : 15;
    } else if (mode === 'horde_bastion') {
      scrapEarned = isWin ? 300 : Math.min(200, (report.wave ?? 1) * 40);
    } else if (mode === 'endless_survival') {
      const wave = Number(report.wave ?? 1);
      const mult = Number(report.scrapMultiplier ?? 1);
      scrapEarned = Math.round(wave * 25 * mult);
      xpEarned += wave * COMMANDER_XP_CONFIG.survivalWave;
    } else if (mode === 'mass_warfare') {
      scrapEarned = isWin ? SCRAP_INCOME.massWarfareWin : SCRAP_INCOME.massWarfareLoss;
    } else if (mode === 'solo_large') {
      scrapEarned = isWin ? SCRAP_INCOME.soloLargeWin : SCRAP_INCOME.soloLargeLoss;
    } else if (mode === 'league') {
      scrapEarned = isWin ? SCRAP_INCOME.leaguePerRound : 30;
      if (report.isChampion) scrapEarned += SCRAP_INCOME.leagueChampion;
    } else if (mode === 'challenge') {
      scrapEarned = isWin ? Number(report.challengeScrap ?? 150) : 20;
    } else if (mode === 'mission') {
      scrapEarned = isWin ? Number(report.missionScrap ?? 160) : 30;
      if (isWin) xpEarned += COMMANDER_XP_CONFIG.objective;
    } else {
      scrapEarned = isWin ? SCRAP_INCOME.soloStdWin : SCRAP_INCOME.soloStdLoss;
    }

    scrapEarned += kills * SCRAP_INCOME.killBot + heavyKills * SCRAP_INCOME.killHeavy + assists * SCRAP_INCOME.killAssist;
    scrapEarned += supportActions * SCRAP_INCOME.supportAction;
    xpEarned += coresRecovered * COMMANDER_XP_CONFIG.coreRecovered;

    let missionRank = null;
    if (mode === 'mission' && isWin) {
      missionRank = evaluateMissionRank({
        elapsedSec: durationSec,
        parTimeSec: report.parTimeSec ?? 180,
        losses: report.losses ?? 0,
        secondaryDone: Boolean(report.secondaryDone),
      });
    }

    // 2. Black Market refresh on Victory or every 5 survival waves
    const shouldRefreshBlackMarket = isWin || (mode === 'endless_survival' && (report.wave ?? 0) % 5 === 0);
    const blackMarketOffers = shouldRefreshBlackMarket
      ? activeRng.shuffle(BLACK_MARKET_MOD_IDS).slice(0, 3)
      : (meta.blackMarketStock?.offers ?? []);

    // 3. Apply state updates
    let unlockedAllTech = false;
    updateMeta((prev) => {
      const prevProf = prev.commanderProfile ?? {};
      const nextXp = (prevProf.xp ?? 0) + xpEarned;
      const nextRank = resolveRankForXp(nextXp);
      const nextMoles = (prevProf.molesIntercepted ?? 0) + Number(report.molesIntercepted ?? 0);
      const nextCores = (prevProf.coresRecoveredTotal ?? 0) + coresRecovered;
      const nextBestWave = Math.max(prevProf.bestSurvivalWave ?? 0, Number(report.survivalWave ?? report.wave ?? 0));

      // Veteran updates + CORE_RECOVERY
      const unitReports = Array.isArray(report.unitStats) ? report.unitStats : [];
      const unitMap = new Map(unitReports.map((u) => [u.id, u]));
      const nextRoster = (prev.squadState?.roster ?? []).map((u) => {
        const ur = unitMap.get(u.id);
        if (!ur) return u;
        let nextKills = (u.totalKills ?? 0) + (ur.kills ?? 0);
        if (ur.died && !ur.coreRecovered) {
          nextKills = Math.floor(nextKills * 0.25);
        } else if (ur.died && ur.coreRecovered) {
          nextKills = Math.floor(nextKills * VETERAN_RANKS_CONFIG.coreRecovery.preservedProgressRatio);
        }
        const vet = computeVeteranRank(nextKills);
        return {
          ...u,
          totalKills: nextKills,
          veteranRank: vet.rank,
          veteranStars: vet.stars,
        };
      });

      // Unit Roster Performance records
      const perfList = [...(prev.unitRosterStats ?? [])];
      for (const ur of unitReports) {
        const existingIdx = perfList.findIndex((p) => p.unitId === ur.id);
        const cur = existingIdx >= 0 ? perfList[existingIdx] : {
          unitId: ur.id,
          name: ur.name ?? ur.chassisId ?? ur.id,
          chassisId: ur.chassisId ?? 'hunter',
          status: 'ACTIVE',
          kills: 0,
          deaths: 0,
          damageDealt: 0,
          supportDone: 0,
          veteranRank: 0,
          egoSharePct: 0,
          matchesSurvived: 0,
        };
        const updated = {
          ...cur,
          kills: cur.kills + (ur.kills ?? 0),
          deaths: cur.deaths + (ur.died ? 1 : 0),
          damageDealt: cur.damageDealt + (ur.damageDealt ?? 0),
          supportDone: cur.supportDone + (ur.supportDone ?? 0),
          veteranRank: computeVeteranRank(cur.kills + (ur.kills ?? 0)).rank,
          egoSharePct: Math.round((cur.egoSharePct + (ur.egoSharePct ?? 25)) * 0.5),
          matchesSurvived: cur.matchesSurvived + (ur.died ? 0 : 1),
        };
        updated.status = updated.veteranRank >= 3 ? 'ACE_3' : cur.status;
        if (existingIdx >= 0) perfList[existingIdx] = updated;
        else perfList.push(updated);
      }

      // Hall of Fame
      const hof = [...(prev.squadState?.hallOfFame ?? [])];
      if (isWin && unitReports.length > 0) {
        const top = [...unitReports].sort((a, b) => (b.kills ?? 0) - (a.kills ?? 0))[0];
        if (top && (top.kills ?? 0) >= 2) {
          const title = (top.heavyKills ?? 0) > 0 ? 'Panzerknacker' : (top.died ? 'Überlebenskünstler' : 'Scharfschütze');
          hof.unshift({ unitId: top.id, name: top.name ?? top.chassisId, title, kills: top.kills, date: getTodayIso() });
        }
      }

      // Bootcamp progression
      const bcDone = [...(prev.onboardingState?.bootcampCompleted ?? Array(10).fill(false))];
      if (mode === 'bootcamp' && isWin && report.stage >= 1 && report.stage <= 10) {
        bcDone[report.stage - 1] = true;
      }
      const allBootcampDone = bcDone.every(Boolean);
      const unlockedChassis = new Set(prev.squadState?.unlockedChassis ?? []);
      const unlockedChips = new Set(prev.squadState?.unlockedChips ?? []);
      if (allBootcampDone) {
        CHASSIS_IDS.forEach((id) => unlockedChassis.add(id));
        CHIP_IDS.forEach((id) => unlockedChips.add(id));
        unlockedAllTech = true;
      }

      // Unlocked skins
      const unlockedSkins = new Set(prev.squadState?.unlockedSkins ?? []);
      if (mode === 'horde_bastion' && isWin) unlockedSkins.add('BASTION_CAMO');
      if (nextRank.rankId >= 7) unlockedSkins.add('OBSIDIAN_COMMAND');

      // Battle Log Chronicle (max 100)
      const logEntry = {
        id: `match_${Date.now()}`,
        title: report.title ?? `${report.arenaId ?? 'Arena'} · ${mode.toUpperCase()}`,
        mode,
        outcome,
        durationSec: Math.round(durationSec),
        damageDealt: Math.round(damageDealt),
        healingDone: Math.round(healingDone),
        accuracyPct: Math.round(report.accuracyPct ?? 0),
        mvpBot: report.mvpBot ?? 'HUNTER',
        replayId: report.replayId ?? null,
        scrapEarned,
        xpEarned,
        createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      };
      const nextChronicle = [logEntry, ...(prev.battleLogChronicle ?? [])].slice(0, 100);

      // Contracts progress
      const updateContractList = (list) => (list ?? []).map((c) => {
        if (c.completed) return c;
        let inc = 0;
        if (c.metric === 'kills') inc = kills;
        if (c.metric === 'wins') inc = isWin ? 1 : 0;
        if (c.metric === 'damageDealt') inc = damageDealt;
        if (c.metric === 'supportActions') inc = supportActions;
        if (c.metric === 'coresRecovered') inc = coresRecovered;
        if (c.metric === 'survivalWaves' && mode === 'endless_survival') inc = Number(report.wave ?? 1);
        const nextProg = Math.min(c.target, (c.progress ?? 0) + inc);
        return { ...c, progress: nextProg, completed: nextProg >= c.target };
      });

      const nextArenaRating = (prev.squadState?.arenaRating ?? 1000) + (isWin ? 18 : -10);
      const nextState = {
        ...prev,
        commanderProfile: {
          ...prevProf,
          xp: nextXp,
          rankId: nextRank.rankId,
          rank: nextRank.code,
          totalWins: (prevProf.totalWins ?? 0) + (isWin ? 1 : 0),
          totalMatches: (prevProf.totalMatches ?? 0) + 1,
          bestSurvivalWave: nextBestWave,
          molesIntercepted: nextMoles,
          coresRecoveredTotal: nextCores,
        },
        squadState: {
          ...(prev.squadState ?? {}),
          scrap: (prev.squadState?.scrap ?? 0) + scrapEarned,
          arenaRating: Math.max(800, nextArenaRating),
          roster: nextRoster,
          hallOfFame: hof.slice(0, 20),
          unlockedChassis: Array.from(unlockedChassis),
          unlockedChips: Array.from(unlockedChips),
          unlockedSkins: Array.from(unlockedSkins),
        },
        onboardingState: {
          ...(prev.onboardingState ?? {}),
          bootcampCompleted: bcDone,
        },
        missionState: {
          ...(prev.missionState ?? {}),
          completedMissions: {
            ...(prev.missionState?.completedMissions ?? {}),
            ...(mode === 'mission' && isWin && report.missionId ? { [report.missionId]: true } : {}),
          },
          missionRanks: {
            ...(prev.missionState?.missionRanks ?? {}),
            ...(missionRank && report.missionId ? { [report.missionId]: missionRank } : {}),
          },
          hordeBestWave: Math.max(prev.missionState?.hordeBestWave ?? 0, mode === 'horde_bastion' ? (report.wave ?? 1) : 0),
        },
        blackMarketStock: {
          ...(prev.blackMarketStock ?? {}),
          offers: blackMarketOffers,
          refreshAfterMatch: shouldRefreshBlackMarket,
        },
        activeContracts: {
          ...(prev.activeContracts ?? {}),
          daily: updateContractList(prev.activeContracts?.daily),
          weekly: updateContractList(prev.activeContracts?.weekly),
        },
        battleLogChronicle: nextChronicle,
        unitRosterStats: perfList,
      };
      nextState.unlockedTrophies = evaluateTrophies(nextState, report);
      return nextState;
    }, 'match_finalized');

    // Blackbox drop on boss/elite kill
    let blackbox = null;
    if (isWin && report.bossDefeated) {
      blackbox = scanBlackboxModule(report.enemyDoctrine ?? 'EISENFAUST');
    }

    const summary = {
      outcome,
      mode,
      scrapEarned,
      xpEarned,
      missionRank,
      unlockedAllTech,
      blackbox,
      blackMarketOffers,
    };
    ctxRef.eventBus?.emit?.('CAREER_MATCH_FINALIZED', summary);
    return summary;
  }

  function getUnitPerformanceList({ filter = 'ALL', sortBy = 'KILLS' } = {}) {
    const meta = getMeta();
    let list = [...(meta.unitRosterStats ?? [])];
    if (filter !== 'ALL') {
      list = list.filter((u) => u.status === filter);
    }
    const sorters = {
      KILLS: (a, b) => (b.kills ?? 0) - (a.kills ?? 0),
      KD_RATIO: (a, b) => ((b.kills ?? 0) / Math.max(1, b.deaths ?? 0)) - ((a.kills ?? 0) / Math.max(1, a.deaths ?? 0)),
      DAMAGE: (a, b) => (b.damageDealt ?? 0) - (a.damageDealt ?? 0),
      SUPPORT: (a, b) => (b.supportDone ?? 0) - (a.supportDone ?? 0),
      VETERAN_RANK: (a, b) => (b.veteranRank ?? 0) - (a.veteranRank ?? 0),
      EGO_SHARE: (a, b) => (b.egoSharePct ?? 0) - (a.egoSharePct ?? 0),
      SURVIVED: (a, b) => (b.matchesSurvived ?? 0) - (a.matchesSurvived ?? 0),
    };
    list.sort(sorters[sortBy] ?? sorters.KILLS);
    return list;
  }

  function init(ctx = {}) {
    ctxRef = ctx;
    if (ctx.rng) activeRng = ctx.rng;
    ensureContracts();
  }

  function update() {
    // Event-driven progression updates
  }

  function exportState() {
    const meta = getMeta();
    return {
      rankId: meta.commanderProfile?.rankId ?? 1,
      xp: meta.commanderProfile?.xp ?? 0,
      trophiesCount: (meta.unlockedTrophies ?? []).length,
      dailyContracts: meta.activeContracts?.daily?.length ?? 0,
      weeklyContracts: meta.activeContracts?.weekly?.length ?? 0,
      lastBlackboxReport,
    };
  }

  function importState(snapshot) {
    if (snapshot && 'lastBlackboxReport' in snapshot) {
      lastBlackboxReport = snapshot.lastBlackboxReport ?? null;
    }
  }

  function dispose() {
    lastBlackboxReport = null;
  }

  return {
    init,
    update,
    exportState,
    importState,
    dispose,
    ensureContracts,
    rerollDailyContract,
    claimContract,
    finalizeMatch,
    scanBlackboxModule,
    evaluateTrophies,
    getUnitPerformanceList,
    resolveRankForXp,
    getTrophyDefinitions: () => TROPHY_CABINET_MILESTONES,
  };
}

export const careerManager = createCareerManager();
