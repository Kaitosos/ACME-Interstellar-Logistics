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
   * Registriert Beispiel-Templates (minimal für Step 3, z.B. Blackmarket).
   * Erweiterbar über Config später.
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

    // Weiteres Beispiel: Rival-Event
    this.eventGenerator.registerTemplate({
      id: 'rival_opportunity',
      generate: (state, rng) => {
        const rivals = state.npcs?.filter(n => n.ambition > 70 && n.loyalty < 45) || [];
        if (rivals.length === 0) return null;
        return {
          id: `rival_evt_${Math.floor(rng.next() * 1000000)}`,
          title: 'Rivalen-Chance',
          flavorText: `Dein Rivale ${rivals[0].name} bietet eine riskante Allianz an.`,
          options: [ /* ähnlich */ ],
          category: 'rival'
        };
      }
    });
  }

  checkTriggers() {
    const active = [];

    // ... bestehende statische Logik unverändert ...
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

    // Neue: Generierte Templates parallel hinzufügen (Issue #85)
    const generated = this.eventGenerator.generateEvents(this.state, 2);
    active.push(...generated);

    this.state.activeEvents = active.slice(0, 3); // Limit für UX/Perf
    return this.state.activeEvents;
  }

  // Rest unverändert (executeEvent, _getIndexedCandidates, _evaluateCondition, etc.)
  executeEvent(eventId, optionId) {
    // Bestehend – funktioniert für generierte Events, da sie gleiche Struktur haben
    const ev = this.eventRegistry.getById(eventId) || this._findGeneratedEvent(eventId); // Fallback falls nötig
    if (!ev) throw new Error('Event not found');
    // ... rest unverändert
  }

  /** Hilfsmethode für generierte Events (da nicht in Registry) */
  _findGeneratedEvent(eventId) {
    return this.state.activeEvents.find(e => e.id === eventId);
  }

  processDelayedEffects() {
    return [];
  }
}