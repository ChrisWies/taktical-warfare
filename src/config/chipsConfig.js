/**
 * TACTICAL WARFARE (v1.7-P1) — 62 Chips, Overclock Synergies & Default Chip Configs
 * Sources: docs/specs/01B_SPEC_CHIPS_AI_DATA.md
 * Re-exported via src/config/balanceConfig.js barrel for 100% backward compatibility.
 */

// =============================================================================
// 4. MASTER CHIP CATALOG — ALL 62 UNIQUE CHIPS (01_SPEC §5)
// 15 SENSOR + 26 AKTION + 15 BEDINGUNG + 6 FUNK = 62
// =============================================================================

export const CHIP_CATEGORY_COLORS = Object.freeze({
  SENSOR: '#00D8FF',
  AKTION: '#00E676',
  BEDINGUNG: '#FFC400',
  FUNK: '#D500F9',
  FEHLER: '#FF1744',
});

function makeChip(id, category, points, unlock, scrapCost, params, shortDesc, proTip, extra = {}) {
  return Object.freeze({
    id,
    category,
    color: CHIP_CATEGORY_COLORS[category],
    points,
    unlock,
    scrapCost,
    params,
    allowedChassis: extra.allowedChassis ? Object.freeze(extra.allowedChassis) : null,
    forbiddenChassis: extra.forbiddenChassis ? Object.freeze(extra.forbiddenChassis) : Object.freeze([]),
    shortDesc,
    proTip,
  });
}

export const CHIP_CATALOG = Object.freeze({
  // --- 5.1 SENSOR (15) ---
  S_RADAR: makeChip('S_RADAR', 'SENSOR', 1, '[P1]', 0, '10/20/30m; Filter Feind/Freund/Ziel/Gefahr', 'Scannt Umgebung unabhängig von Sichtlinie.', 'Unverzichtbar bei Nebel, Nacht und Sandsturm.'),
  S_LOS: makeChip('S_LOS', 'SENSOR', 1, '[P1]', 0, 'Freie Sichtlinie (Voxel-DDA)', 'Prüft direkte Sichtlinie zum Ziel.', 'Kombiniere mit C_NO_LOS für automatisches Flankieren.'),
  S_HP: makeChip('S_HP', 'SENSOR', 0, '[P1]', 0, 'Eigene HP %', 'Meldet eigenen Gesundheitszustand.', 'Kostenlos — ideal für jeden Bot-Stapel.'),
  S_AMMO: makeChip('S_AMMO', 'SENSOR', 0, '[P1]', 0, 'Magazin + Reserve %', 'Meldet eigene Restmunition.', 'Kostenlos — Grundlage für Munitions-Disziplin.'),
  S_THREAT: makeChip('S_THREAT', 'SENSOR', 1, 'Scrap 100', 100, '5/10/15m', 'Erkennt akute Bedrohungsstärke in Nähe.', 'Hilft Mules & Snipers rechtzeitig auszuweichen.'),
  S_COVER: makeChip('S_COVER', 'SENSOR', 1, '[P1]', 0, '5/10m', 'Findet nächste LOW_WALL/Wrack-Deckung.', 'Pflicht für Hunter und Aegis.'),
  S_OBJECTIVE: makeChip('S_OBJECTIVE', 'SENSOR', 1, '[P1]', 0, 'Extraktion/Pedestal/Schott/Relais/Resupply', 'Liefert Richtung & Distanz zum Missionsziel.', 'Verhindert Stehenbleiben nach gewonnener Schießerei.'),
  S_ALLY: makeChip('S_ALLY', 'SENSOR', 1, 'Scrap 100', 100, 'Radius; Filter braucht Ammo/Reparatur', 'Findet Verbündete mit Nachschubbedarf.', 'Pflicht-Sensor für Mule-Bot & Techniker.'),
  S_SOUND: makeChip('S_SOUND', 'SENSOR', 2, 'Scrap 120', 120, '15m ohne LOS; erkennt A_BURROW', 'Hört Schritte, Schüsse & Tunnelbohrer ohne Sicht.', 'Kontert BUSH-Verstecke und MOLE_SAPPER.'),
  S_DANGER_ZONE: makeChip('S_DANGER_ZONE', 'SENSOR', 1, 'Scrap 100', 100, 'Hazards/Minen/Granaten/Geysire', 'Warnt vor Boden-Gefahren im Umfeld.', 'Erhöht Überlebensrate bei AIRSTRIKE/THERMAL_VENT.'),
  S_ROLE: makeChip('S_ROLE', 'SENSOR', 1, 'Scrap 100', 100, 'front/mid/back/flank', 'Liest abgeleitete Cluster-Rolle aus.', 'Erlaubt universelle Chip-Builds für alle Formationen.'),
  S_CHOKEPOINT: makeChip('S_CHOKEPOINT', 'SENSOR', 2, 'Scrap 120', 120, 'Engstelle <3m', 'Erkennt schmale Durchgänge für Hinterhalte.', 'Ideal mit A_MINE oder A_OVERLOAD kombinierbar.'),
  S_OPTIMAL_RANGE: makeChip('S_OPTIMAL_RANGE', 'SENSOR', 1, '[P1]', 0, 'Waffen-optimalRange', 'Prüft ideale Kampfdistanz (spart Ammo).', 'Teil des Ghost-Overclock-Synergie-Sets.'),
  S_CROWD_COUNT: makeChip('S_CROWD_COUNT', 'SENSOR', 1, 'Scrap 120', 120, '>=N(2/3/5) in 5/10/15m', 'Zählt Feindansammlungen im Radius.', 'Perfekter Auslöser für A_OVERLOAD & A_GRENADE.'),
  S_SUPPRESSED: makeChip('S_SUPPRESSED', 'SENSOR', 1, 'Scrap 120', 120, '10m Cluster unter SPERRFEUER', 'Erkennt aktives gegnerisches Sperrfeuer.', 'Löst A_SMOKE_COVER oder A_DOME_SHIELD aus.'),

  // --- 5.2 AKTION (26) ---
  A_MOVE: makeChip('A_MOVE', 'AKTION', 1, '[P1]', 0, 'Ziel, Tempo', 'Bewegt Bot über 2D-BFS zum Ziel.', 'Mit S_OBJECTIVE für selbstständigen Vorstoß.'),
  A_FIRE: makeChip('A_FIRE', 'AKTION', 1, '[P1]', 0, 'Einzelschuss/Salve/Sperrfeuer', 'Feuert auf gewähltes Ziel.', 'Sperrfeuer unterdrückt Gegner hinter LOW_WALL.'),
  A_WAIT: makeChip('A_WAIT', 'AKTION', 0, '[P1]', 0, '3/5/10s', 'Hält Bot kontrolliert an Ort & Stelle.', 'Nützlich in Hinterhalts- oder Deploy-Builds.'),
  A_COVER: makeChip('A_COVER', 'AKTION', 1, '[P1]', 0, 'Nächste Deckung', 'Rennt zur nächsten verfügbaren Deckung.', 'Bei C_UNDER_FIRE überlebensrettend.'),
  A_PEEK: makeChip('A_PEEK', 'AKTION', 1, 'Scrap 100', 100, '1/2s', 'Lehnt kurz aus Deckung und schießt.', 'Reduziert eingesteckten Schaden für Hunter.'),
  A_INTERACT: makeChip('A_INTERACT', 'AKTION', 1, 'Scrap 100', 100, '2s..4s Kanal', 'Aktiviert Pedestal, Schalter, Schott, Relais, Hack.', 'Ermöglicht autonome GATE-Taktik und Relais-Eroberung.'),
  A_RETREAT: makeChip('A_RETREAT', 'AKTION', 1, 'Scrap 100', 100, '5/10m', 'Zieht sich sicher von Feinden zurück.', 'In Prio 5 mit C_HP_BELOW 40% legen.'),
  A_FLANK: makeChip('A_FLANK', 'AKTION', 2, 'Scrap 120', 120, 'links/rechts, 10m', 'Umgeht gedecktes Ziel seitlich.', 'Kontert frontale Aegis-Schilde zuverlässig.'),
  A_MINE: makeChip('A_MINE', 'AKTION', 2, 'Scrap 120', 120, 'prox/c4; NICHT mine_dog', 'Legt Standard-Mine an Position.', 'Mit S_CHOKEPOINT an Engpässen platzieren.', { forbiddenChassis: ['mine_dog'] }),
  A_GRENADE: makeChip('A_GRENADE', 'AKTION', 2, 'Scrap 120', 120, 'Bogenwurf', 'Wirft Granate auf Zielposition.', 'Stark gegen S_CROWD_COUNT oder LOW_WALL.'),
  A_SHIELD: makeChip('A_SHIELD', 'AKTION', 2, 'Scrap 120', 120, 'Aegis-only (3s, 10s CD)', 'Aktiviert 110°-Frontschild.', 'Mit Kondensator-Umbau sinkt CD auf 7s.', { allowedChassis: ['aegis'] }),
  A_HEAL: makeChip('A_HEAL', 'AKTION', 2, 'Scrap 120', 120, '+30% HP, 2s Kanal; Engi', 'Repariert Verbündeten oder Fahrzeug.', 'Unter DOME_SHIELD (C_SHIELD_ACTIVE) sicher ausführen.', { allowedChassis: ['engi'] }),
  A_RESUPPLY_ALLY: makeChip('A_RESUPPLY_ALLY', 'AKTION', 1, '[P1]', 0, '+100% Reserve, 2s (1s Turbo); Mule', 'Munitioniert verbündete Einheit voll auf.', 'Mit pendulumMode=true sicher zwischen Front & Basis pendeln.', { allowedChassis: ['mule'] }),
  A_TAUNT: makeChip('A_TAUNT', 'AKTION', 1, 'Scrap 100', 100, '5s Aggro-Zug', 'Zieht Gegner-Fokus auf sich.', 'Nur auf gepanzerten Bots (Aegis, Juggernaut) nutzen.'),
  A_PLACE_MINE: makeChip('A_PLACE_MINE', 'AKTION', 1, 'Scrap 100', 100, 'mine_dog-only (3 Bauch-Minen)', 'Setzt eine mitgeführte Bauch-Mine ab.', 'Hund kehrt nach 3 Minen automatisch zum Resupply zurück.', { allowedChassis: ['mine_dog'] }),
  A_OVERLOAD: makeChip('A_OVERLOAD', 'AKTION', 3, 'Kit 450', 450, 'Juggernaut-only; 1.5s Warnung, 120 DMG, 6m', 'Zündet Reaktor-Sprengung (Bot -> Repair-Bay).', 'Reißt BREACH_WALL, LOW_WALL und GATE sofort ein.', { allowedChassis: ['juggernaut'] }),
  A_SMOKE_COVER: makeChip('A_SMOKE_COVER', 'AKTION', 1, 'Scrap 120', 120, 'SMOKE_GRENADE/APC-Rauch', 'Wirft Rauch zwischen sich und Hauptfeind.', 'Hilft Mule-Bot & Engi beim Überqueren langer Achsen.'),
  A_TOW_OR_ESCORT: makeChip('A_TOW_OR_ESCORT', 'AKTION', 1, 'Scrap 180', 180, '3m Abstand; <80% HP -> A_HEAL', 'Eskortiert Panzer/Juggernaut & heilt automatisch.', 'Kern-Chip für den Techniker (Engi) im Panzer-Verband.'),
  A_DOME_SHIELD: makeChip('A_DOME_SHIELD', 'AKTION', 2, 'Scrap 180', 180, 'Wirft DOME_SHIELD (r=4m)', 'Stellt beidseitige Schutz-Kuppel auf.', 'Ideal bei S_SUPPRESSED oder C_ALLY_DOWN.'),
  A_BURROW: makeChip('A_BURROW', 'AKTION', 2, 'Scrap 180', 180, 'mole_sapper-only; 18s CD, 18m/26m', 'Gräbt unter Mauern, Kuppeln & Minen hindurch.', 'Achte auf SEISMIC_THUMPER & tiefe Gräben.', { allowedChassis: ['mole_sapper'] }),
  A_PLANT_C4: makeChip('A_PLANT_C4', 'AKTION', 2, 'Scrap 180', 180, 'mole_sapper-only; 5s, 180/110 DMG', 'Heftet Zeitzünder-C4 an Panzer/Turm/Mauer.', 'Taucht danach sofort wieder ab, falls CD frei ist.', { allowedChassis: ['mole_sapper'] }),
  A_BURROW_MINE: makeChip('A_BURROW_MINE', 'AKTION', 1, 'Scrap 120', 120, 'mole_sapper-only; GLUE/PROX', 'Legt beim Auftauchen Hinterhalt-Mine ab.', 'Bremst verfolgende Verteidiger im Rücken aus.', { allowedChassis: ['mole_sapper'] }),
  A_SAPPER_DETONATE: makeChip('A_SAPPER_DETONATE', 'AKTION', 1, 'Scrap 120', 120, 'mole_sapper-only; 5m, 160 DMG', 'Notfall-Selbstsprengung bei Abfang.', 'Kopple mit C_HP_BELOW 25% für maximalen Schaden.', { allowedChassis: ['mole_sapper'] }),
  A_GROUND_SLAM: makeChip('A_GROUND_SLAM', 'AKTION', 1, 'Scrap 150', 150, 'juggernaut/siege_tank; 12s CD, 6m, 45 DMG, 4m KB', 'Bodenschlag gegen nahe Tunnelbohrer.', 'Mit C_UNDERGROUND_NEAR perfekt automatisierbar.', { allowedChassis: ['juggernaut', 'siege_tank'] }),
  A_RECOVER_CORE: makeChip('A_RECOVER_CORE', 'AKTION', 1, 'Scrap 120', 120, 'engi/mule; 25m Scan, 3s Bergung', 'Birgt Speicherkern gefallener Veteranen (Rang>=1).', 'Zündet vorher automatisch Rauch, falls verfügbar.', { allowedChassis: ['engi', 'mule'] }),
  A_TOW_ALLY: makeChip('A_TOW_ALLY', 'AKTION', 1, 'Scrap 120', 120, 'light_apc/siege_tank/mule; <15% HP in 25m', 'Klinkt Abschleppseil ein & zieht in Deckung.', 'Rettet teure Panzer vor dem Totalverlust.', { allowedChassis: ['light_apc', 'siege_tank', 'mule'] }),

  // --- 5.3 BEDINGUNG (15) ---
  C_HP_BELOW: makeChip('C_HP_BELOW', 'BEDINGUNG', 1, '[P1]', 0, '20/40/60% (auch 25/30%)', 'Wahr unter eingestellter HP-Schwelle.', 'Prio-5-Anker für Rückzug, Naniten oder Overload.'),
  C_HP_ABOVE: makeChip('C_HP_ABOVE', 'BEDINGUNG', 1, 'Scrap 100', 100, '40/60/80%', 'Wahr über eingestellter HP-Schwelle.', 'Sperrt riskante Sturm-Aktionen bei Verletzung.'),
  C_NO_LOS: makeChip('C_NO_LOS', 'BEDINGUNG', 1, 'Scrap 100', 100, '—', 'Wahr ohne Sichtlinie zum Ziel.', 'Standard-Trigger für A_FLANK oder A_MORTAR.'),
  C_HAS_LOS: makeChip('C_HAS_LOS', 'BEDINGUNG', 1, '[P1]', 0, '—', 'Wahr bei freier Sichtlinie.', 'Spart Munition, verhindert Wand-Dauerfeuer.'),
  C_ENEMY_NEAR: makeChip('C_ENEMY_NEAR', 'BEDINGUNG', 1, '[P1]', 0, '5/10/15m', 'Wahr wenn Gegner im Nahbereich.', 'Gut für A_GROUND_SLAM oder A_RETREAT.'),
  C_NO_ENEMY: makeChip('C_NO_ENEMY', 'BEDINGUNG', 1, 'Scrap 100', 100, '10/20m', 'Wahr wenn Umgebung feindfrei ist.', 'Optimal für sicheres A_HEAL oder A_RESUPPLY_ALLY.'),
  C_AMMO_LOW: makeChip('C_AMMO_LOW', 'BEDINGUNG', 1, '[P1]', 0, '25/50%', 'Wahr bei knapper Munition.', 'Löst F_REQUEST(Ammo) oder F_REQUEST_SUPPLY aus.'),
  C_AMMO_EMPTY: makeChip('C_AMMO_EMPTY', 'BEDINGUNG', 0, '[P1]', 0, '0 Schuss', 'Wahr bei komplett leerer Munition.', 'Kostenlos — sollte in jedem Bot auf Prio 5 liegen.'),
  C_TARGET_MARKED: makeChip('C_TARGET_MARKED', 'BEDINGUNG', 1, 'Scrap 100', 100, 'Durch Scout/Spotter/AWACS', 'Wahr wenn Ziel teamweit markiert ist.', 'Aktiviert Overclock-Synergie auf Ghost & Mortar.'),
  C_ALLY_DOWN: makeChip('C_ALLY_DOWN', 'BEDINGUNG', 1, 'Scrap 100', 100, 'Team-Verlust erkannt', 'Wahr sobald Verbündeter ausfällt.', 'Perfekt für A_DOME_SHIELD oder A_RECOVER_CORE.'),
  C_IN_COVER: makeChip('C_IN_COVER', 'BEDINGUNG', 1, 'Scrap 100', 100, 'Hinter LOW_WALL/Wrack', 'Wahr wenn Bot gedeckt steht.', 'Ermöglicht A_PEEK statt blindem Vorlaufen.'),
  C_UNDER_FIRE: makeChip('C_UNDER_FIRE', 'BEDINGUNG', 1, 'Scrap 100', 100, 'Treffer in letzten 2.0s', 'Wahr unter akutem Beschuss.', 'Triggert A_COVER, A_SHIELD oder Alarm-Sprung.'),
  C_SHIELD_ACTIVE: makeChip('C_SHIELD_ACTIVE', 'BEDINGUNG', 1, 'Scrap 120', 120, 'Eigenes Schild/DOME_SHIELD <4m', 'Wahr innerhalb aktivem Schutzschild.', 'Ermöglicht sicheres Heilen unter Kuppelfeuer.'),
  C_LOW_VISIBILITY: makeChip('C_LOW_VISIBILITY', 'BEDINGUNG', 1, 'Scrap 120', 120, 'effectiveSightRange < 25m', 'Wahr bei Nacht, Nebel, Sand-/Schneesturm.', 'Löst automatisch FLARE_GRENADE aus.'),
  C_UNDERGROUND_NEAR: makeChip('C_UNDERGROUND_NEAR', 'BEDINGUNG', 1, 'Scrap 120', 120, 'Grabender MOLE_SAPPER nahe', 'Wahr bei seismischer Tunnel-Aktivität.', 'Pflicht-Tag für A_GROUND_SLAM bei Panzern.'),

  // --- 5.4 FUNK (6) ---
  F_REPORT: makeChip('F_REPORT', 'FUNK', 1, 'Scrap 100', 100, 'Feindkontakt/Position/HP kritisch', 'Meldet Status ans eigene Squad.', 'Verbessert Team-Wahrnehmung im Leitposten.'),
  F_REQUEST: makeChip('F_REQUEST', 'FUNK', 2, 'Scrap 120', 120, 'Deckung/Feuer/Ammo/Reparatur (1x/10s)', 'Fordert gezielte Team-Hilfe an.', 'Triggert Pendel-Logistik bei Mule/Engi.'),
  F_MARK: makeChip('F_MARK', 'FUNK', 1, 'Scrap 100', 100, '10s (Scout 5s Basis; Spotter auto)', 'Markiert Ziel teamweit auf Minimap.', 'Pflicht für Sniper-, Mortar- & Minen-Hund-Synergien.'),
  F_SYNC: makeChip('F_SYNC', 'FUNK', 2, 'Scrap 120', 120, 'Warte auf Freund in 10m', 'Synchronisiert Vorstöße zweier Bots.', 'Verhindert einsame Selbstmord-Läufe von Scouts.'),
  F_DISTRESS_BEACON: makeChip('F_DISTRESS_BEACON', 'FUNK', 1, 'Scrap 180', 180, 'Notruf an Mule/Engi + HUD-Alarm', 'Sendet priorisierten Notruf + Alarm-Sprung.', 'Ideal auf teuren Panzern und 3-Sterne-Aces.'),
  F_REQUEST_SUPPLY: makeChip('F_REQUEST_SUPPLY', 'FUNK', 1, 'Scrap 120', 120, 'Bei <20% Ammo/HP Rauch-Signal', 'Fordert Auto-CARGO_DRONE-Luftpost an.', 'Nur sinnvoll bei gekaufter Luftpost-Charge.'),
});

export const CHIP_IDS = Object.freeze(Object.keys(CHIP_CATALOG));

export const CHIP_COSTS = Object.freeze(
  Object.fromEntries(CHIP_IDS.map((id) => [id, CHIP_CATALOG[id].points])),
);

export const OVERCLOCK_SYNERGIES = Object.freeze({
  licenseScrap: 300,
  specializationBonus: 0.1,
  synergies: Object.freeze({
    ghost: Object.freeze({ chips: Object.freeze(['S_OPTIMAL_RANGE', 'C_TARGET_MARKED', 'A_FIRE']), effect: '+10% Krit' }),
    engi: Object.freeze({ chips: Object.freeze(['S_ALLY', 'C_SHIELD_ACTIVE', 'A_HEAL']), effect: '+10% Repair-Speed' }),
    hunter: Object.freeze({ chips: Object.freeze(['S_COVER', 'C_IN_COVER', 'A_PEEK']), effect: '+10% Reload' }),
    mole_sapper: Object.freeze({ chips: Object.freeze(['A_BURROW', 'A_PLANT_C4']), effect: 'Tunnel-Range 18m -> 26m' }),
  }),
});

function makeDefaultChipEntry(priority, chip, { sensors = [], conditions = [], condParams = {}, params = {} } = {}) {
  return Object.freeze({
    priority,
    chip,
    sensors: Object.freeze([...sensors]),
    conditions: Object.freeze([...conditions]),
    condParams: Object.freeze(
      Object.fromEntries(Object.entries(condParams).map(([k, v]) => [k, Object.freeze({ ...v })])),
    ),
    params: Object.freeze({ ...params }),
  });
}

export const DEFAULT_CHIP_CONFIGS = Object.freeze({
  scout: Object.freeze([
    makeDefaultChipEntry(5, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 30 } } }),
    makeDefaultChipEntry(4, 'F_MARK', { sensors: ['S_RADAR'], conditions: ['C_ENEMY_NEAR'], condParams: { C_ENEMY_NEAR: { rangeM: 15 } } }),
    makeDefaultChipEntry(3, 'A_FLANK', { conditions: ['C_NO_LOS', 'C_ENEMY_NEAR'], condParams: { C_ENEMY_NEAR: { rangeM: 15 } } }),
    makeDefaultChipEntry(2, 'A_FIRE', { sensors: ['S_SOUND'], conditions: ['C_HAS_LOS'] }),
    makeDefaultChipEntry(1, 'A_MOVE', { sensors: ['S_OBJECTIVE'] }),
  ]),
  hunter: Object.freeze([
    makeDefaultChipEntry(5, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 30 } } }),
    makeDefaultChipEntry(4, 'A_PEEK', { sensors: ['S_COVER'], conditions: ['C_UNDER_FIRE'] }),
    makeDefaultChipEntry(3, 'A_FIRE', { sensors: ['S_OPTIMAL_RANGE'], conditions: ['C_HAS_LOS'] }),
    makeDefaultChipEntry(2, 'A_MOVE', { sensors: ['S_COVER'], conditions: ['C_NO_LOS'] }),
    makeDefaultChipEntry(1, 'A_MOVE', { sensors: ['S_OBJECTIVE'] }),
  ]),
  aegis: Object.freeze([
    makeDefaultChipEntry(5, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 25 } } }),
    makeDefaultChipEntry(4, 'A_SHIELD', { conditions: ['C_UNDER_FIRE'] }),
    makeDefaultChipEntry(3, 'A_TAUNT', { conditions: ['C_ENEMY_NEAR'], condParams: { C_ENEMY_NEAR: { rangeM: 12 } } }),
    makeDefaultChipEntry(2, 'A_FIRE', { sensors: ['S_THREAT'], conditions: ['C_HAS_LOS'] }),
    makeDefaultChipEntry(1, 'A_MOVE', { sensors: ['S_OBJECTIVE'] }),
  ]),
  mule: Object.freeze([
    makeDefaultChipEntry(5, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 35 } } }),
    makeDefaultChipEntry(4, 'A_RESUPPLY_ALLY', { sensors: ['S_ALLY'], conditions: ['C_NO_ENEMY'] }),
    makeDefaultChipEntry(3, 'A_RECOVER_CORE', { sensors: ['S_OBJECTIVE'], conditions: ['C_ALLY_DOWN'] }),
    makeDefaultChipEntry(2, 'F_REQUEST', { sensors: ['S_ALLY'], conditions: ['C_AMMO_LOW'] }),
    makeDefaultChipEntry(1, 'A_MOVE', { sensors: ['S_OBJECTIVE'] }),
  ]),
  mortar: Object.freeze([
    makeDefaultChipEntry(5, 'A_RETREAT', { conditions: ['C_ENEMY_NEAR'], condParams: { C_ENEMY_NEAR: { rangeM: 10 } } }),
    makeDefaultChipEntry(4, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 30 } } }),
    makeDefaultChipEntry(3, 'A_FIRE', { conditions: ['C_TARGET_MARKED'] }),
    makeDefaultChipEntry(2, 'A_FIRE', { sensors: ['S_OBJECTIVE'], conditions: ['C_NO_LOS'] }),
    makeDefaultChipEntry(1, 'A_MOVE', { sensors: ['S_OPTIMAL_RANGE'] }),
  ]),
  mine_dog: Object.freeze([
    makeDefaultChipEntry(5, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 30 } } }),
    makeDefaultChipEntry(4, 'A_RETREAT', { conditions: ['C_ENEMY_NEAR'], condParams: { C_ENEMY_NEAR: { rangeM: 8 } } }),
    makeDefaultChipEntry(3, 'A_PLACE_MINE', { sensors: ['S_CHOKEPOINT'], conditions: ['C_NO_ENEMY'] }),
    makeDefaultChipEntry(2, 'A_MOVE', { sensors: ['S_SOUND'], conditions: ['C_ENEMY_NEAR'], condParams: { C_ENEMY_NEAR: { rangeM: 20 } } }),
    makeDefaultChipEntry(1, 'A_MOVE', { sensors: ['S_OBJECTIVE'] }),
  ]),
  engi: Object.freeze([
    makeDefaultChipEntry(5, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 30 } } }),
    makeDefaultChipEntry(4, 'A_HEAL', { sensors: ['S_ALLY'], conditions: ['C_NO_ENEMY'] }),
    makeDefaultChipEntry(3, 'A_RECOVER_CORE', { sensors: ['S_OBJECTIVE'], conditions: ['C_ALLY_DOWN'] }),
    makeDefaultChipEntry(2, 'A_TOW_OR_ESCORT', { sensors: ['S_ALLY'], conditions: ['C_HP_ABOVE'], condParams: { C_HP_ABOVE: { thresholdPct: 40 } } }),
    makeDefaultChipEntry(1, 'A_MOVE', { sensors: ['S_OBJECTIVE'] }),
  ]),
  leech: Object.freeze([
    makeDefaultChipEntry(5, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 30 } } }),
    makeDefaultChipEntry(4, 'A_COVER', { sensors: ['S_SUPPRESSED'], conditions: ['C_UNDER_FIRE', 'C_NO_LOS'] }),
    makeDefaultChipEntry(3, 'A_FIRE', { conditions: ['C_ENEMY_NEAR'], condParams: { C_ENEMY_NEAR: { rangeM: 12 } } }),
    makeDefaultChipEntry(2, 'A_FIRE', { sensors: ['S_THREAT'], conditions: ['C_HAS_LOS'] }),
    makeDefaultChipEntry(1, 'A_MOVE', { sensors: ['S_OBJECTIVE'] }),
  ]),
  spotter_drone: Object.freeze([
    makeDefaultChipEntry(5, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 35 } } }),
    makeDefaultChipEntry(4, 'A_RETREAT', { conditions: ['C_ENEMY_NEAR'], condParams: { C_ENEMY_NEAR: { rangeM: 12 } } }),
    makeDefaultChipEntry(3, 'F_MARK', { sensors: ['S_RADAR'], conditions: ['C_HAS_LOS'] }),
    makeDefaultChipEntry(2, 'A_MOVE', { sensors: ['S_DANGER_ZONE'], conditions: ['C_NO_LOS'] }),
    makeDefaultChipEntry(1, 'A_MOVE', { sensors: ['S_OBJECTIVE'] }),
  ]),
  interceptor_drone: Object.freeze([
    makeDefaultChipEntry(5, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 30 } } }),
    makeDefaultChipEntry(4, 'A_FIRE', { conditions: ['C_ENEMY_NEAR'], condParams: { C_ENEMY_NEAR: { rangeM: 15 } } }),
    makeDefaultChipEntry(3, 'A_FIRE', { sensors: ['S_CROWD_COUNT'], conditions: ['C_HAS_LOS'] }),
    makeDefaultChipEntry(2, 'A_FIRE', { sensors: ['S_THREAT'], conditions: ['C_HAS_LOS'] }),
    makeDefaultChipEntry(1, 'A_MOVE', { sensors: ['S_OBJECTIVE'] }),
  ]),
  ghost: Object.freeze([
    makeDefaultChipEntry(5, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 30 } } }),
    makeDefaultChipEntry(4, 'A_RETREAT', { conditions: ['C_ENEMY_NEAR'], condParams: { C_ENEMY_NEAR: { rangeM: 10 } } }),
    makeDefaultChipEntry(3, 'A_FIRE', { sensors: ['S_OPTIMAL_RANGE'], conditions: ['C_TARGET_MARKED'] }),
    makeDefaultChipEntry(2, 'A_FIRE', { sensors: ['S_OPTIMAL_RANGE'], conditions: ['C_HAS_LOS'] }),
    makeDefaultChipEntry(1, 'A_MOVE', { sensors: ['S_COVER'] }),
  ]),
  awacs_rover: Object.freeze([
    makeDefaultChipEntry(5, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 25 } } }),
    makeDefaultChipEntry(4, 'F_MARK', { sensors: ['S_RADAR'] }),
    makeDefaultChipEntry(3, 'A_FIRE', { sensors: ['S_THREAT'], conditions: ['C_HAS_LOS'] }),
    makeDefaultChipEntry(2, 'A_MOVE', { sensors: ['S_ALLY'] }),
    makeDefaultChipEntry(1, 'A_MOVE', { sensors: ['S_OBJECTIVE'] }),
  ]),
  juggernaut: Object.freeze([
    makeDefaultChipEntry(5, 'A_OVERLOAD', {
      conditions: ['C_HP_BELOW', 'C_ENEMY_NEAR'],
      condParams: {
        C_HP_BELOW: { thresholdPct: 15 },
        C_ENEMY_NEAR: { rangeM: 6 },
      },
    }),
    makeDefaultChipEntry(4, 'A_RETREAT', {
      conditions: ['C_HP_BELOW'],
      condParams: { C_HP_BELOW: { thresholdPct: 30 } },
    }),
    makeDefaultChipEntry(3, 'A_GROUND_SLAM', {
      conditions: ['C_UNDERGROUND_NEAR'],
    }),
    makeDefaultChipEntry(2, 'A_FIRE', {
      sensors: ['S_THREAT'],
      conditions: ['C_HAS_LOS'],
    }),
    makeDefaultChipEntry(1, 'A_MOVE', {
      sensors: ['S_OBJECTIVE'],
    }),
  ]),
  heavy_mortar_walker: Object.freeze([
    makeDefaultChipEntry(5, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 30 } } }),
    makeDefaultChipEntry(4, 'A_RETREAT', { conditions: ['C_ENEMY_NEAR'], condParams: { C_ENEMY_NEAR: { rangeM: 10 } } }),
    makeDefaultChipEntry(3, 'A_FIRE', { conditions: ['C_TARGET_MARKED'] }),
    makeDefaultChipEntry(2, 'A_FIRE', { sensors: ['S_OBJECTIVE'], conditions: ['C_NO_LOS'] }),
    makeDefaultChipEntry(1, 'A_MOVE', { sensors: ['S_OPTIMAL_RANGE'] }),
  ]),
  light_apc: Object.freeze([
    makeDefaultChipEntry(5, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 30 } } }),
    makeDefaultChipEntry(4, 'A_SMOKE_COVER', { conditions: ['C_UNDER_FIRE'] }),
    makeDefaultChipEntry(3, 'A_TOW_ALLY', { sensors: ['S_ALLY'], conditions: ['C_ALLY_DOWN'] }),
    makeDefaultChipEntry(2, 'A_FIRE', { conditions: ['C_ENEMY_NEAR'], condParams: { C_ENEMY_NEAR: { rangeM: 18 } } }),
    makeDefaultChipEntry(1, 'A_MOVE', { sensors: ['S_OBJECTIVE'] }),
  ]),
  siege_tank: Object.freeze([
    makeDefaultChipEntry(5, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 25 } } }),
    makeDefaultChipEntry(4, 'A_GROUND_SLAM', { conditions: ['C_UNDERGROUND_NEAR'] }),
    makeDefaultChipEntry(3, 'A_TOW_ALLY', { sensors: ['S_ALLY'], conditions: ['C_ALLY_DOWN'] }),
    makeDefaultChipEntry(2, 'A_FIRE', { sensors: ['S_OBJECTIVE'], conditions: ['C_HAS_LOS'] }),
    makeDefaultChipEntry(1, 'A_MOVE', { sensors: ['S_OBJECTIVE'] }),
  ]),
  mole_sapper: Object.freeze([
    makeDefaultChipEntry(5, 'A_SAPPER_DETONATE', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 25 } } }),
    makeDefaultChipEntry(4, 'A_RETREAT', { conditions: ['C_HP_BELOW'], condParams: { C_HP_BELOW: { thresholdPct: 40 } } }),
    makeDefaultChipEntry(3, 'A_BURROW_MINE', { conditions: ['C_UNDERGROUND_NEAR'] }),
    makeDefaultChipEntry(2, 'A_BURROW', { sensors: ['S_OBJECTIVE'], conditions: ['C_NO_LOS'] }),
    makeDefaultChipEntry(1, 'A_PLANT_C4', { sensors: ['S_OBJECTIVE'] }),
  ]),
});

export function getDefaultChipStack(botType) {
  const config = DEFAULT_CHIP_CONFIGS[botType];
  if (!Array.isArray(config)) {
    console.warn(`[DEFAULT_CHIP_CONFIGS] Unknown botType "${botType}", falling back to empty chip stack.`);
    return [];
  }
  const stack = [];
  for (const entry of config) {
    for (const sensorId of entry.sensors ?? []) {
      stack.push({
        chipId: sensorId,
        prio: entry.priority,
        params: {},
        conditions: [],
        condParams: {},
        isAceReserve: false,
        disabled: false,
      });
    }
    stack.push({
      chipId: entry.chip,
      prio: entry.priority,
      params: { ...(entry.params ?? {}) },
      conditions: [...(entry.conditions ?? [])],
      condParams: Object.fromEntries(
        Object.entries(entry.condParams ?? {}).map(([k, v]) => [k, { ...v }]),
      ),
      isAceReserve: false,
      disabled: false,
    });
  }
  return stack;
}

export const ENV_REFLEX_MODES = Object.freeze({
  AUTO_TACTICAL: Object.freeze({ id: 'AUTO_TACTICAL', chipCost: 0, label: 'Auto-Taktisch' }),
  AGGRESSIVE_LIGHTS: Object.freeze({ id: 'AGGRESSIVE_LIGHTS', chipCost: 0, label: 'Scheinwerfer immer an' }),
  STEALTH_DARK: Object.freeze({ id: 'STEALTH_DARK', chipCost: 0, label: 'Nachts immer aus' }),
});
