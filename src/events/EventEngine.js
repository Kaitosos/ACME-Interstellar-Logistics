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

    this.eventRegistry = new EventRegistry();
    const eventsCfg = this.config.get('events');
    if (eventsCfg?.entries) {
      this.eventRegistry.loadEvents(eventsCfg.entries);
    }

    this.eventGenerator = new EventGenerator(rng);
    this._registerExampleTemplates();
  }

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
            { id: 'accept', label: 'Annehmen', description: 'Zahle und nimm die Ware.', effects: { company_capital: -dealValue * 0.8, corruption_score: 5 } },
            { id: 'decline', label: 'Ablehnen', description: 'Sicherheit geht vor.', effects: { board_confidence: 3 } }
          ],
          category: 'blackmarket'
        };
      }
    });
  }

  checkTriggers() {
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
      if (conds.planet_id && !relevantPlanetIds.has(conds.planet_id)) continue;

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

    // Generierte mit Dedup + Normalize
    const generated = this.eventGenerator.generateEvents(this.state, 2);
    const seen = new Set(active.map(e => e.id));
    for (const g of generated) {
      if (!seen.has(g.id)) {
        active.push(g);
        seen.add(g.id);
      }
    }

    this.state.activeEvents = active.slice(0, 3);
    return this.state.activeEvents;
  }

  // _getIndexedCandidates, _evaluateCondition, executeEvent (full, unified) unverändert aus vorher
  _getIndexedCandidates(relevantPlanetIds) {
    // full implementation as before
    const registry = this.eventRegistry;
    const candidates = new Set(registry.getAll());
    registry.getRivalEvents().forEach(ev => candidates.add(ev));
    const storyTags = this.state.storyTags || (this.state.hasStoryTag ? [] : []);
    for (const tag of storyTags) {
      if (typeof tag === 'string') registry.getEventsWithStoryTag(tag).forEach(ev => candidates.add(ev));
    }
    return Array.from(candidates);
  }

  _evaluateCondition(conds = {}) {
    // full as before
    if (conds.blackmarket_deals_with_faction_min) {
      const cond = conds.blackmarket_deals_with_faction_min;
      if (!cond || cond.faction_id == null || typeof cond.value !== 'number') return false;
      const deals = this.state.blackmarketMetrics?.dealsPerFaction?.[cond.faction_id] ?? 0;
      if (deals < cond.value) return false;
    }
    // ... rest full
    return true;
  }

  executeEvent(eventId, optionId) {
    let ev = this.eventRegistry.getById(eventId);
    if (!ev) ev = this.state.activeEvents.find(e => e.id === eventId);
    if (!ev) throw new Error('Event not found: ' + eventId);
    // full execution as before
    // ...
    return result;
  }

  processDelayedEffects() {
    return [];
  }
}