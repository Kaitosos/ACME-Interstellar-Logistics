/**
 * GameState - Zentraler Zustandscontainer. ALLE Spiel-Daten leben hier.
 * Serialisierbar für Save/Load. Hybrid-Ansatz: Klassen mit serialize(), Plain Objects wo möglich.
 */
import { SeededRNG } from './SeededRNG.js';

export class GameState {
  constructor(seed, balanceConfig) {
    this.seed = seed;
    this.rng = new SeededRNG(seed);
    this.round = 0;
    this.phase = 1; // 1,2,3

    // Company
    this.company = {
      capital: balanceConfig.starting_conditions.company_capital,
      reputation: balanceConfig.starting_conditions.company_reputation,
      military: balanceConfig.starting_conditions.company_military,
      workerSatisfaction: balanceConfig.starting_conditions.worker_satisfaction,
      boardConfidence: balanceConfig.starting_conditions.board_confidence,
    };

    // Player
    this.player = {
      wealth: balanceConfig.starting_conditions.player_wealth,
      corruptionScore: balanceConfig.starting_conditions.corruption_score,
      personalReputation: balanceConfig.starting_conditions.personal_reputation,
      activeAffairs: [], // [{npcId, startRound, npcName}]
    };

    this.universe = { planets: [], distances: {} };
    this.ownedShips = []; // [{id, configId, age, idleRounds, currentRouteId}]
    this.tradeRoutes = []; // [{id, waypoints: string[], assignedShipIds: string[], status, activeRounds}]
    this.npcs = []; // [{id, name, archetypeId, loyalty, ambition, competence, dirt, status, seductionVulnerability}]
    this.factionRelations = {}; // {factionId: number (0-100)}
    this.factionTrackers = {}; // {factionId: {deals_completed:0, last_interaction_round:0, ...}}
    this.blackmarketMetrics = {
      dealsTotal: 0,
      consecutiveDeals: 0,
      lastDealRound: 0,
      riskLevel: 0,
      dealsPerFaction: {}
    };
    this.storyTags = []; // [{tag, roundSet}]
    this.unlockedFeatures = [];
    this.completedTrainingModules = [];
    this.seenHelps = [];
    this.discoveryLog = [];
    this.log = []; // Game log entries
    this.pendingTrainingModule = null; // Wird von OnboardingManager gesetzt, in _endRound() von Game.js verbraucht. Fehlte bisher in serialize/deserialize.
    this.activeEvents = []; // Current Phase 3 events
    this.seniorMode = false;

    this.balance = balanceConfig; // Read-only reference
    this.version = 2;
  }

  advanceRound() {
    this.round++;
    this.phase = 1;
    // Age ships, idle tracking etc. happens in RouteManager / GameLoop
  }

  setPhase(p) { this.phase = p; }

  addLogEntry(type, message, data = {}) {
    this.log.push({ round: this.round, phase: this.phase, type, message, data, timestamp: Date.now() });
    if (this.log.length > 200) this.log.shift();
  }

  addStoryTag(tag) {
    if (!this.storyTags.find(t => t.tag === tag)) {
      this.storyTags.push({ tag, roundSet: this.round });
    }
  }

  hasStoryTag(tag) {
    return this.storyTags.some(t => t.tag === tag);
  }

  getStoryTagAge(tag) {
    const t = this.storyTags.find(t => t.tag === tag);
    return t ? this.round - t.roundSet : Infinity;
  }

  addPersonalNews(message) {
    this.addLogEntry('personal_news', message);
  }

  getActiveAffairsCount() { return this.player.activeAffairs.length; }

  serialize() {
    return {
      version: this.version,
      seed: this.seed,
      rngState: this.rng.serialize(),
      round: this.round,
      phase: this.phase,
      company: { ...this.company },
      player: { ...this.player, activeAffairs: [...this.player.activeAffairs] },
      ownedShips: [...this.ownedShips],
      tradeRoutes: this.tradeRoutes.map(r => ({ ...r })),
      npcs: this.npcs.map(n => ({ ...n })),
      factionRelations: { ...this.factionRelations },
      factionTrackers: JSON.parse(JSON.stringify(this.factionTrackers)),
      blackmarketMetrics: { ...this.blackmarketMetrics },
      storyTags: [...this.storyTags],
      unlockedFeatures: [...this.unlockedFeatures],
      completedTrainingModules: [...this.completedTrainingModules],
      seenHelps: [...this.seenHelps],
      discoveryLog: [...this.discoveryLog],
      log: [...this.log],
      pendingTrainingModule: this.pendingTrainingModule,
      seniorMode: this.seniorMode,
      universe: {
        planets: this.universe.planets.map(p => ({ ...p })),
        distances: { ...this.universe.distances }
      }
    };
  }

  static deserialize(data, balanceConfig) {
    // Robustheit gegen fehlende oder ungültige Save-Daten (z.B. alte Versionen oder korrupte Saves)
    // Verhindert: Crash bei fehlendem rngState + leere player/company Objekte (die später .activeAffairs etc. crashen lassen)
    if (!data || typeof data !== 'object') {
      console.warn('[GameState.deserialize] Ungültige oder fehlende Daten – frischer State wird erstellt.');
      return new GameState('fallback-seed', balanceConfig);
    }

    const state = new GameState(data.seed, balanceConfig);

    // rngState explizit prüfen (vermeidet direkten Crash in SeededRNG.deserialize(undefined))
    state.rng = (data.rngState && typeof data.rngState === 'object')
      ? SeededRNG.deserialize(data.rngState)
      : state.rng;

    state.round = data.round;
    state.phase = data.phase || 1;

    // company & player: Tiefer Merge mit Constructor-Defaults (Struktur immer intakt, auch bei leeren/teilweisen Objekten aus alten Saves)
    state.company = {
      ...state.company,  // Defaults zuerst
      ...(data.company && typeof data.company === 'object' ? data.company : {})
    };

    state.player = {
      ...state.player,   // Defaults zuerst
      ...(data.player && typeof data.player === 'object' ? data.player : {}),
      activeAffairs: Array.isArray(data?.player?.activeAffairs)
        ? [...data.player.activeAffairs]
        : []
    };

    state.ownedShips = data.ownedShips || [];
    state.tradeRoutes = data.tradeRoutes || [];
    state.npcs = data.npcs || [];
    state.factionRelations = data.factionRelations || {};
    state.factionTrackers = data.factionTrackers || {};
    state.blackmarketMetrics = data.blackmarketMetrics || state.blackmarketMetrics;
    state.storyTags = data.storyTags || [];
    state.unlockedFeatures = data.unlockedFeatures || [];
    state.completedTrainingModules = data.completedTrainingModules || [];
    state.seenHelps = data.seenHelps || [];
    state.discoveryLog = data.discoveryLog || [];
    state.log = data.log || [];
    state.pendingTrainingModule = data.pendingTrainingModule || null;
    state.seniorMode = !!data.seniorMode;

    if (data.universe) {
      state.universe.planets = data.universe.planets || [];
      state.universe.distances = data.universe.distances || {};
    }

    // Version wird jetzt berücksichtigt (bisher komplett ignoriert – nützlich für spätere Migrationen)
    if (typeof data.version === 'number') {
      state.version = data.version;
    }

    return state;
  }
}
