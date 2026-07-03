/**
 * EventEngine - Prüft Trigger, führt Events aus, verarbeitet Delayed Effects.
 */
import { EventRegistry } from './EventRegistry.js';
import { EventGenerator } from './EventGenerator.js';

export class EventEngine {
  constructor(state, config, rng, eventBus) {
    this.state = state;
    this.config = config;
    this.rng = rng;
    this.eventBus = eventBus;
    this.delayedEffects = [];

    // EventRegistry für O(1)-Lookup in executeEvent (Skalierbarkeit Issue #69)
    this.eventRegistry = new EventRegistry();
    const eventsCfg = this.config.get('events');
    if (eventsCfg?.entries) {
      this.eventRegistry.loadEvents(eventsCfg.entries);
    }

    // Neue: Lightweight Procedural Templates (Issue #85 Step 3)
    this.eventGenerator = new EventGenerator(rng);
    this._registerExampleTemplates();
  }

  /**
   * Registriert Beispiel-Templates (minimal für Step 3).
   * Später über Config auslagern.
   * @private
   */
  _registerExampleTemplates() {
    this.eventGenerator.registerTemplate({
      id: 'blackmarket_dynamic_deal',
      generate: (state, rng) => {
        if (!state.blackmarketMetrics?.access) return null;
        const dealValue = Math.floor(rng.next() * 15000) + 5000;
        return {
          id: `bm_deal_${Math.floor(rng.next() * 1000000)}`,
          title: 'Dynamischer Schwarzmarkt-Deal',
          flavorText: `Ein Kontakt bietet seltene Ware im Wert von ${dealValue} Cr an. Risiko hoch, aber lohnend.`,
          options: [
            {
              id: 'accept',
              label: 'Annehmen',
              description: 'Zahle und nimm die Ware.',
              effects: { company_capital: -dealValue * 0.8, corruption_score: 5 }
            },
            {
              id: 'decline',
              label: 'Ablehnen',
              description: 'Sicherheit geht vor.',
              effects: { board_confidence: 3 }
            }
          ],
          category: 'blackmarket'
        };
      }
    });
  }

  checkTriggers() {
    const active = [];

    // Einfache index-basierte Vorfilterung (Issue #70 Phase 1)
    const relevantPlanetIds = new Set();
    if (this.state.tradeRoutes?.length) {
      for (const route of this.state.tradeRoutes) {
        if (route.from) relevantPlanetIds.add(route.from);
        if (route.targetId) relevantPlanetIds.add(route.targetId);
      }
    }

    // Index-basierte Kandidaten-Sammlung (Issue #84 – Fix #2)
    const candidates = this._getIndexedCandidates(relevantPlanetIds);

    for (const ev of candidates) {
      const conds = ev.trigger_conditions || {};

      // Vorfilter: planet_id-Event für nicht verbundenen Planeten → sofort skip
      if (conds.planet_id && !relevantPlanetIds.has(conds.planet_id)) {
        continue;
      }

      // === Günstige Early-Condition-Filter (Issue #77 X3) ===
      const conditionsMet = this._evaluateCondition(conds);
      if (!conditionsMet) {
        continue;
      }

      if (conditionsMet) {
        active.push({
          id: ev.id,
          title: ev.title,
          flavorText: ev.flavor_text,
          options: ev.options,
          triggerReason: 'conditions_met',
          category: ev.category
        });
      }
    }

    // Neue: Generierte Templates parallel (Issue #85) – limitiert für UX/Perf
    const generated = this.eventGenerator.generateEvents(this.state, 2);
    active.push(...generated);

    this.state.activeEvents = active.slice(0, 3);
    return this.state.activeEvents;
  }

  /**
   * Sammelt Kandidaten über dedizierte Indizes (Issue #84).
   * @private
   */
  _getIndexedCandidates(relevantPlanetIds) {
    const registry = this.eventRegistry;
    const candidates = new Set(registry.getAll());

    registry.getRivalEvents().forEach(ev => candidates.add(ev));

    const storyTags = this.state.storyTags || [];
    for (const tag of storyTags) {
      if (typeof tag === 'string') {
        registry.getEventsWithStoryTag(tag).forEach(ev => candidates.add(ev));
      }
    }

    return Array.from(candidates);
  }

  /**
   * Zentrale Condition-Evaluation (unverändert).
   * @private
   */
  _evaluateCondition(conds = {}) {
    if (conds.blackmarket_deals_with_faction_min) {
      const cond = conds.blackmarket_deals_with_faction_min;
      if (!cond || cond.faction_id == null || typeof cond.value !== 'number') {
        return false;
      }
      const deals = this.state.blackmarketMetrics?.dealsPerFaction?.[cond.faction_id] ?? 0;
      if (deals < cond.value) return false;
    }

    if (conds.blackmarket_rounds_consecutive_min && this.state.blackmarketMetrics.consecutiveDeals < conds.blackmarket_rounds_consecutive_min) {
      return false;
    }
    if (conds.audit_risk_min && (this.state.company.auditRisk || 10) < conds.audit_risk_min) return false;
    if (conds.active_affairs_count_min && this.state.getActiveAffairsCount() < conds.active_affairs_count_min) return false;
    if (conds.corruption_score_min && this.state.player.corruptionScore < conds.corruption_score_min) return false;
    if (conds.board_confidence_max && this.state.company.boardConfidence > conds.board_confidence_max) return false;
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
    // Unified Lookup: Registry zuerst (statisch), dann generiert (Issue #85)
    let ev = this.eventRegistry.getById(eventId);
    if (!ev) {
      ev = this.state.activeEvents.find(e => e.id === eventId);
    }
    if (!ev) throw new Error('Event not found: ' + eventId);

    const opt = ev.options.find(o => o.id === optionId);
    if (!opt) throw new Error('Option not found');

    let result = { description: opt.flavor_result || 'Entscheidung getroffen.', changes: {}, isGameOver: false, gameOverType: null };

    // Kosten & Effects unverändert (funktioniert für beide Typen)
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
    this.state.activeEvents = this.state.activeEvents.filter(e => e.id !== eventId);
    return result;
  }

  processDelayedEffects() {
    return [];
  }
}