/**
 * GameLoop - Orchestriert die 3 Phasen pro Runde.
 */
import { RouteManager } from '../trade/RouteManager.js';
import { NPCManager } from '../politics/NPCManager.js';
import { EventEngine } from '../events/EventEngine.js';
import { PlayerProgression } from '../player/PlayerProgression.js';
import { OnboardingManager } from '../onboarding/OnboardingManager.js';

export class GameLoop {
  constructor(state, config, rng, eventBus) {
    this.state = state;
    this.config = config;
    this.rng = rng;
    this.eventBus = eventBus;

    this.routeManager = new RouteManager(state, config, eventBus);
    this.npcManager = new NPCManager(state, config, rng, eventBus);
    this.eventEngine = new EventEngine(state, config, rng, eventBus);
    this.playerProgression = new PlayerProgression(state, config, eventBus);
    this.onboardingManager = new OnboardingManager(state, config, eventBus);

    this._activeEventsThisRound = null; // Wiederverwendung des in endPhase1 berechneten Ergebnisses (Issue #76 X2)
  }

  startPhase1() {
    this.state.setPhase(1);
    const newlyUnlocked = this.onboardingManager.checkAndUnlockMilestones(this.state.round);
    if (newlyUnlocked.length > 0) {
      this.eventBus.emit('onboarding:featuresUnlocked', { features: newlyUnlocked });
    }
    return {
      availableActions: ['plan_route', 'interact_npc', 'sell_ship'],
      currentRoutes: this.state.tradeRoutes,
      availableShips: this.routeManager.getAvailableShipsForRoute(),
      npcOverview: this.state.npcs,
      universeSnapshot: this.state.universe,
      unlockedFeatures: this.state.unlockedFeatures
    };
  }

  endPhase1(decisions = []) {
    this.state.setPhase(2);
    const projections = this.state.tradeRoutes.map(r => ({
      routeId: r.id,
      projection: this.routeManager.calculateProfit(r)
    }));
    const activeEvents = this.eventEngine.checkTriggers();
    this._activeEventsThisRound = activeEvents;
    return {
      routeProjections: projections,
      riskAnalysis: { overallAuditRisk: this.state.player.corruptionScore * 0.8 + this.state.blackmarketMetrics.riskLevel },
      activeEvents,
      unlockedFeatures: this.state.unlockedFeatures
    };
  }

  endPhase2() {
    this.state.setPhase(3);
    // Einmaliges Ergebnis aus endPhase1 wiederverwenden → 100% konsistent, auch bei Phase-2-Mutationen
    const events = this._activeEventsThisRound ?? this.eventEngine.checkTriggers();
    return {
      externalProblems: events,
      internalProblems: this.npcManager.processNPCActions(),
      eventOptions: events,
      unlockedFeatures: this.state.unlockedFeatures
    };
  }

  endPhase3(executedEventResults = []) {
    const routeResults = this.routeManager.executeAllRoutes();
    this.state.advanceRound();

    this._activeEventsThisRound = null; // Für nächste Runde zurücksetzen

    this.state.ownedShips?.forEach(ship => {
      const shipDef = this.config.getEntry('ships', ship.configId);
      const tradeRouteCfg = this.state.balance?.trade_routes || {};
      const maint = (shipDef?.maintenance_per_round || 2000) * (ship.idleRounds > (tradeRouteCfg.idle_penalty_start_round || 5) ? (tradeRouteCfg.idle_maintenance_multiplier || 1.6) : 1);
      this.state.company.capital = Math.max(0, this.state.company.capital - Math.floor(maint));
    });

    const goCheck = this.playerProgression.checkGameOver();

    const roundResult = {
      roundNumber: this.state.round,
      financialResults: routeResults,
      triggeredEvents: executedEventResults,  // Fixed: now populated from actual executions in Phase 3
      npcActions: [],
      gameOver: goCheck
    };

    this.eventBus.emit('round:ended', roundResult);
    return roundResult;
  }

  playerRetires() {
    return this.playerProgression.retire();
  }
}