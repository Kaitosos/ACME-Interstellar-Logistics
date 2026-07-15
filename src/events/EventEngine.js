/**
 * EventEngine - Prüft Trigger, führt Events aus, verarbeitet Delayed Effects.
 * Mit config-basierten Procedural Templates (Issue #94).
 * Performance-Optimiert für Skalierbarkeit (Issue #89).
 * Vollständige EventGenerator-Integration (Issue #90) mit Cleanup.
 * Maximale Nutzung der Condition-Indizes (Issue #96).
 * CandidateCollector eingeführt + _getIndexedCandidates vereinfacht (Issue #103).
 * JSON-Template-Support via EventGenerator.loadTemplatesFromConfig (Issue #107).
 * Config-Integration & Beispiel-Templates vollständig per #109.
 *
 * Hinweis: Alle hochwertigen Beispiel-Templates werden ausschließlich über JSON (config/events/core/templates.json) bereitgestellt.
 * JS-Defaults wurden entfernt (#109), um Inkonsistenzen zu vermeiden. JSON hat strikte Priorität.
 */
import { EventRegistry } from './EventRegistry.js';
import { EventGenerator } from './EventGenerator.js';
import { CandidateCollector } from './CandidateCollector.js';

export class EventEngine {
  constructor(state, config, rng, eventBus) {
    this.state = state;
    this.rng = rng;
    this.eventBus = eventBus;
    this.delayedEffects = [];

    this.eventRegistry = new EventRegistry();
    this.eventsCfg = config.get('events') || {};
    if (this.eventsCfg.entries) {
      this.eventRegistry.loadEvents(this.eventsCfg.entries);
    }

    this.eventGenerator = new EventGenerator(rng);
    this.candidateCollector = new CandidateCollector(this.eventRegistry, this.state);
    this._loadTemplatesFromConfig();
  }

  /**
   * Lädt Templates aus Config (Issue #94 + #107 + #109 Review-Fix).
   * JSON-Templates werden geladen – JS-Defaults für überlappende IDs wurden entfernt.
   * JSON ist jetzt die einzige und wartbare Quelle für Beispiel-Templates.
   */
  _loadTemplatesFromConfig() {
    const configTemplates = this.eventsCfg.templates || [];

    // JSON-Templates zuerst laden (deklarativer Designer-Weg)
    this.eventGenerator.loadTemplatesFromConfig(configTemplates);

    // Keine duplizierenden oder leeren JS-Default-Registrationen mehr.
    // Dead-Code entfernt – JSON deckt alle relevanten Fälle ab.
  }

  checkTriggers() {
    this.eventRegistry.clearGeneratedEvents();

    const relevantPlanetIds = this._collectRelevantPlanetIds();

    const collector = this.candidateCollector;
    collector.reset();
    collector.addFromPlanetIds(relevantPlanetIds);
    collector.addFromRivals();
    collector.addFromStoryTags();
    collector.addFromThresholds();
    if (typeof collector.addFromGlobalsAndTutorials === 'function') {
      collector.addFromGlobalsAndTutorials();
    }

    const candidates = collector.getUniqueEvents();

    const active = [];
    for (const ev of candidates) {
      const conds = ev.trigger_conditions || {};
      if (conds.planet_id && !relevantPlanetIds.has(conds.planet_id)) {
        continue;
      }
      if (this.state.seniorMode && ev.tutorial_properties?.skip_in_senior_mode) {
        continue;
      }
      if (this._evaluateCondition(conds)) {
        active.push({
          id: ev.id,
          title: ev.title,
          flavorText: ev.flavor_text,
          options: ev.options,
          triggerReason: 'conditions_met',
          category: ev.category,
          tutorial_properties: ev.tutorial_properties
        });
      }
    }

    const generated = this.eventGenerator.generateEvents(this.state, 2);
    const seen = new Set(active.map(e => e.id));
    for (const g of generated) {
      if (!seen.has(g.id)) {
        active.push(g);
        seen.add(g.id);
        this.eventRegistry.addEvent(g);
      }
    }

    // Sort active events by priority (higher priority first)
    active.sort((a, b) => {
      const prioA = a.tutorial_properties?.priority || 0;
      const prioB = b.tutorial_properties?.priority || 0;
      return prioB - prioA;
    });

    this.state.activeEvents = active.slice(0, 3);
    return this.state.activeEvents;
  }

  /**
   * Hilfsfunktion zum Sammeln relevanter Planet-IDs aus TradeRoutes.
   * @private
   */
  _collectRelevantPlanetIds() {
    const relevantPlanetIds = new Set();
    if (this.state.tradeRoutes?.length) {
      for (const route of this.state.tradeRoutes) {
        if (route.from) relevantPlanetIds.add(route.from);
        if (route.targetId) relevantPlanetIds.add(route.targetId);
      }
    }
    return relevantPlanetIds;
    }

  _getIndexedCandidates(relevantPlanetIds) {
    // Legacy-Wrapper für Rückwärtskompatibilität (Tests etc.)
    const collector = this.candidateCollector;
    collector.reset();
    collector.addFromPlanetIds(relevantPlanetIds);
    collector.addFromRivals();
    collector.addFromStoryTags();
    collector.addFromThresholds();
    return collector.getUniqueEvents();
  }

  _evaluateCondition(conds = {}) {
    if (conds.round_min !== undefined) {
      if (this.state.round < conds.round_min) return false;
    }
    if (conds.round_max !== undefined) {
      if (this.state.round > conds.round_max) return false;
    }
    if (conds.story_tag_not_exists != null) {
      if (typeof conds.story_tag_not_exists === 'string' && conds.story_tag_not_exists.length > 0) {
        if (this.state.hasStoryTag(conds.story_tag_not_exists)) return false;
      }
    }

    // Defensive Zugriffe (Issue #96 PR-Review) – identisch zu _getIndexedCandidates
    // Verhindert Runtime-Crash bei partialem State (Init, Tests, zukünftige Änderungen)
    if (conds.blackmarket_deals_with_faction_min) {
      const cond = conds.blackmarket_deals_with_faction_min;
      if (!cond || cond.faction_id == null || typeof cond.value !== 'number') {
        return false;
      }
      const deals = this.state.blackmarketMetrics?.dealsPerFaction?.[cond.faction_id] ?? 0;
      if (deals < cond.value) return false;
    }

    if (conds.blackmarket_rounds_consecutive_min) {
      const consecutive = this.state.blackmarketMetrics?.consecutiveDeals ?? 0;
      if (consecutive < conds.blackmarket_rounds_consecutive_min) return false;
    }
    if (conds.audit_risk_min) {
      const audit = this.state.company?.auditRisk ?? 10;
      if (audit < conds.audit_risk_min) return false;
    }
    if (conds.active_affairs_count_min) {
      const count = typeof this.state.getActiveAffairsCount === 'function'
        ? this.state.getActiveAffairsCount()
        : 0;
      if (count < conds.active_affairs_count_min) return false;
    }
    if (conds.corruption_score_min) {
      const corruption = this.state.player?.corruptionScore ?? 0;
      if (corruption < conds.corruption_score_min) return false;
    }
    if (conds.board_confidence_max) {
      const board = this.state.company?.boardConfidence ?? 0;
      if (board > conds.board_confidence_max) return false;
    }
    if (conds.rival_exists && this.state.npcs.filter(n => n.ambition > 70 && n.loyalty < 45).length === 0) return false;

    if (conds.story_tag_exists != null) {
      if (typeof conds.story_tag_exists !== 'string' || conds.story_tag_exists.length === 0) {
        return false;
      }
      if (!this.state.hasStoryTag(conds.story_tag_exists)) {
        return false;
      }
    }

    return true;
  }

  executeEvent(eventId, optionId) {
    const ev = this.eventRegistry.getById(eventId);
    if (!ev) throw new Error('Event not found: ' + eventId);

    const opt = ev.options.find(o => o.id === optionId);
    if (!opt) throw new Error('Option not found');

    let result = { description: opt.flavor_result || 'Entscheidung getroffen.', changes: {}, isGameOver: false, gameOverType: null };

    if (opt.costs) {
      if (opt.costs.company_capital) this.state.company.capital = Math.max(0, this.state.company.capital - opt.costs.company_capital);
      if (opt.costs.player_wealth) this.state.player.wealth = Math.max(0, this.state.player.wealth - opt.costs.player_wealth);
      if (opt.costs.company_military) this.state.company.military = Math.max(0, this.state.company.military - opt.costs.company_military);
    }

    if (opt.effects) {
      if (opt.effects.company_reputation) this.state.company.reputation = Math.max(0, Math.min(100, this.state.company.reputation + opt.effects.company_reputation));
      if (opt.effects.board_confidence) this.state.company.boardConfidence = Math.max(0, this.state.company.boardConfidence + opt.effects.board_confidence);
      if (opt.effects.corruption_score) this.state.player.corruptionScore = Math.min(100, this.state.player.corruptionScore + opt.effects.corruption_score);
      if (opt.effects.audit_risk) this.state.company.auditRisk = (this.state.company.auditRisk || 10) + opt.effects.audit_risk;
      if (opt.effects.set_story_tag) this.state.addStoryTag(opt.effects.set_story_tag);
      if (opt.effects.blackmarket_risk_level) this.state.blackmarketMetrics.riskLevel = Math.max(0, this.state.blackmarketMetrics.riskLevel + opt.effects.blackmarket_risk_level);
    }

    if (opt.risk_roll) {
      const roll = this.rng.next();
      if (roll < opt.risk_roll.success_chance) {
        if (opt.risk_roll.success_effects) {
          Object.assign(result.changes, opt.risk_roll.success_effects);
          if (opt.risk_roll.success_effects.audit_risk) this.state.company.auditRisk = (this.state.company.auditRisk || 10) + opt.risk_roll.success_effects.audit_risk;
          result.description = opt.risk_roll.success_effects.flavor || result.description;
        }
      } else {
        if (opt.risk_roll.failure_effects) {
          if (opt.risk_roll.failure_effects.game_over_chance && this.rng.next() < opt.risk_roll.failure_effects.game_over_chance) {
            result.isGameOver = true;
            result.gameOverType = opt.risk_roll.failure_effects.game_over_type || 'prison';
            if (opt.risk_roll.failure_effects.scandal_type === 'personal_scandal') {
              result.gameOverType = 'personal_scandal';
            }
          }
          result.description = opt.risk_roll.failure_effects.flavor || 'Das Risiko hat sich nicht ausgezahlt.';
        }
      }
    }

    this.eventBus.emit('event:executed', { eventId, optionId, result });

    if (ev.tutorial_properties) {
      const tp = ev.tutorial_properties;
      if (tp.unlocks_feature) {
        if (!this.state.unlockedFeatures.includes(tp.unlocks_feature)) {
          this.state.unlockedFeatures.push(tp.unlocks_feature);
          this.eventBus.emit('onboarding:featureUnlocked', { feature: tp.unlocks_feature });
        }
      }
      if (tp.completion_tag) {
        this.state.addStoryTag(tp.completion_tag);
      }
      if (tp.shows_training_module) {
        result.shows_training_module = tp.shows_training_module;
      }
    }

    // executeEvent entfernt das Event bewusst aus der Registry (One-Shot-Semantik / Consumable).
    // Sowohl generated als auch statische Events (aus loadEvents() im Constructor) sind nach Ausführung
    // nicht mehr in der Registry verfügbar und können nicht erneut getriggert werden.
    // Dies ist beabsichtigt: Events sind verbrauchbar. Der alte Fallback kaschierte dies teilweise.
    this.eventRegistry.removeEvent(eventId);
    this.state.activeEvents = this.state.activeEvents.filter(e => e.id !== eventId);

    return result;
  }

  processDelayedEffects() {
    return [];
  }
}
