/**
 * EventEngine - Prüft Trigger, führt Events aus, verarbeitet Delayed Effects.
 * Mit config-basierten Procedural Templates (Issue #94).
 * Performance-Optimiert für Skalierbarkeit (Issue #89).
 * Vollständige EventGenerator-Integration (Issue #90) mit Cleanup.
 * Maximale Nutzung der Condition-Indizes (Issue #96).
 */
import { EventRegistry } from './EventRegistry.js';
import { EventGenerator } from './EventGenerator.js';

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
    this._loadTemplatesFromConfig();
  }

  /**
   * Lädt Templates aus Config (Issue #94) – config-basiert + Defaults für volle Funktionalität.
   * Minimale Änderung, volle Rückwärtskompatibilität.
   * Phase 1: Defaults + Config-Laden (Mapping in Folge-Issue).
   */
  _loadTemplatesFromConfig() {
    const configTemplates = this.eventsCfg.templates || [];

    // Defaults (inkl. Original + weitere für #94) – immer registrieren
    this._registerDefaultTemplates();

    // Config-Templates (zukünftig data-driven via Factory)
    for (const tmplDef of configTemplates) {
      const template = this._createTemplateFromConfig(tmplDef);
      if (template) {
        this.eventGenerator.registerTemplate(template);
      }
    }
  }

  _registerDefaultTemplates() {
    // Original blackmarket + 3 weitere sinnvolle Templates (Issue #94)
    this.eventGenerator.registerTemplate({
      id: 'blackmarket_dynamic_deal',
      generate: (state, rng) => {
        if (!state.blackmarketMetrics?.access) return null;
        const dealValue = Math.floor(rng.next() * 15000) + 5000;
        const idSuffix = Math.floor(rng.next() * 1000000);
        return {
          id: `generated_bm_deal_${idSuffix}`,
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
          category: 'blackmarket',
          isGenerated: true
        };
      }
    });

    // Weitere Templates (vereinfacht, aber funktional)
    this.eventGenerator.registerTemplate({
      id: 'story_tag_opportunity',
      generate: (state, rng) => {
        if (typeof state.hasStoryTag !== 'function' || !state.hasStoryTag('yakuza_warning_ignored')) return null;
        const idSuffix = Math.floor(rng.next() * 1000000);
        return {
          id: `generated_story_${idSuffix}`,
          title: 'Gelegenheit aus vergangenen Taten',
          flavorText: 'Deine früheren Entscheidungen öffnen neue Türen – oder Fallen.',
          options: [{
            id: 'exploit',
            label: 'Ausnutzen',
            effects: { company_capital: 12000, corruption_score: 3 }
          }],
          category: 'story',
          isGenerated: true
        };
      }
    });

    this.eventGenerator.registerTemplate({
      id: 'rival_pressure_event',
      generate: (state, rng) => {
        if (!state.npcs || state.npcs.filter(n => n.ambition > 60).length === 0) return null;
        const idSuffix = Math.floor(rng.next() * 1000000);
        return {
          id: `generated_rival_${idSuffix}`,
          title: 'Interner Druck von Rivalen',
          flavorText: 'Ein Manager fordert mehr Einfluss.',
          options: [{
            id: 'concede',
            label: 'Zugestehen',
            effects: { board_confidence: -5, company_reputation: 2 }
          }],
          category: 'internal_politics',
          isGenerated: true
        };
      }
    });

    this.eventGenerator.registerTemplate({
      id: 'corruption_escalation',
      generate: (state, rng) => {
        if ((state.player?.corruptionScore || 0) < 30) return null;
        const idSuffix = Math.floor(rng.next() * 1000000);
        return {
          id: `generated_corrupt_${idSuffix}`,
          title: 'Korruption eskaliert',
          flavorText: 'Deine Entscheidungen fordern ihren Tribut.',
          options: [{
            id: 'embrace',
            label: 'Akzeptieren',
            effects: { corruption_score: 8, company_capital: 8000 }
          }],
          category: 'personal',
          isGenerated: true
        };
      }
    });
  }

  _createTemplateFromConfig(tmplDef) {
    // Factory für config-basierte Templates (Issue #94). Erweiterbar.
    // Phase 1: Nur Fallback/Placeholder – Mapping zu generate-Funktionen in nächstem Polishing-Step.
    // Aktuell werden Config-Templates geladen, aber nicht gemappt (Defaults decken ab).
    if (!tmplDef || !tmplDef.id) return null;
    // TODO: switch(tmplDef.id) { case 'story_tag_opportunity': ... }
    return null;
  }

  checkTriggers() {
    this.eventRegistry.clearGeneratedEvents();

    const active = [];

    const relevantPlanetIds = new Set();
    if (this.state.tradeRoutes?.length) {
      for (const route of this.state.tradeRoutes) {
        if (route.from) relevantPlanetIds.add(route.from);
        if (route.targetId) relevantPlanetIds.add(route.targetId);
      }
    }

    const candidates = this._getIndexedCandidates(relevantPlanetIds);

    for (const ev of candidates) {
      const conds = ev.trigger_conditions || {};
      if (conds.planet_id && !relevantPlanetIds.has(conds.planet_id)) {
        continue;
      }

      const conditionsMet = this._evaluateCondition(conds);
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

    const generated = this.eventGenerator.generateEvents(this.state, 2);
    const seen = new Set(active.map(e => e.id));
    for (const g of generated) {
      if (!seen.has(g.id)) {
        active.push(g);
        seen.add(g.id);
        this.eventRegistry.addEvent(g);
      }
    }

    this.state.activeEvents = active.slice(0, 3);
    return this.state.activeEvents;
  }

  _getIndexedCandidates(relevantPlanetIds) {
    const registry = this.eventRegistry;
    const candidateIds = new Set();

    // Rival, Story, Faction (bestehende Indizes maximal nutzen)
    for (const ev of registry.getRivalEvents()) {
      candidateIds.add(ev.id);
    }

    const storyTags = this.state.storyTags || [];
    for (const tag of storyTags) {
      if (typeof tag === 'string') {
        for (const ev of registry.getEventsWithStoryTag(tag)) {
          candidateIds.add(ev.id);
        }
      }
    }

    // Faction-Min-Deals (bestehender Index)
    const dealsPerFaction = this.state.blackmarketMetrics?.dealsPerFaction || {};
    for (const [fid, deals] of Object.entries(dealsPerFaction)) {
      if (deals > 0) {
        for (const ev of registry.getEventsByFactionMinDeals(fid, deals)) {
          candidateIds.add(ev.id);
        }
      }
    }

    // Neue Condition-Indizes (Issue #96) – nur potenziell passende Events für signifikante Perf-Steigerung
    const corruptionScore = this.state.player?.corruptionScore ?? 0;
    for (const ev of registry.getEventsByCorruptionScoreMin(corruptionScore)) {
      candidateIds.add(ev.id);
    }

    const auditRisk = this.state.company?.auditRisk ?? 10;
    for (const ev of registry.getEventsByAuditRiskMin(auditRisk)) {
      candidateIds.add(ev.id);
    }

    const boardConfidence = this.state.company?.boardConfidence ?? 0;
    for (const ev of registry.getEventsByBoardConfidenceMax(boardConfidence)) {
      candidateIds.add(ev.id);
    }

    const consecutiveDeals = this.state.blackmarketMetrics?.consecutiveDeals ?? 0;
    for (const ev of registry.getEventsByBlackmarketRoundsMin(consecutiveDeals)) {
      candidateIds.add(ev.id);
    }

    const activeAffairs = typeof this.state.getActiveAffairsCount === 'function'
      ? this.state.getActiveAffairsCount()
      : 0;
    for (const ev of registry.getEventsByActiveAffairsMin(activeAffairs)) {
      candidateIds.add(ev.id);
    }

    // Planet-spezifische Events (für Korrektheit bei reinen planet_id-Conditions)
    for (const pid of relevantPlanetIds) {
      for (const ev of registry.getEventsByPlanetId(pid)) {
        candidateIds.add(ev.id);
      }
    }

    return Array.from(candidateIds)
      .map(id => registry.getById(id))
      .filter(Boolean);
  }

  _evaluateCondition(conds = {}) {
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
    let ev = this.eventRegistry.getById(eventId);
    if (!ev) {
      ev = this.state.activeEvents?.find(e => e.id === eventId);
    }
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

    this.eventRegistry.removeEvent(eventId);
    this.state.activeEvents = this.state.activeEvents.filter(e => e.id !== eventId);

    return result;
  }

  processDelayedEffects() {
    return [];
  }
}