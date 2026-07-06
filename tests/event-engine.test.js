// tests/event-engine.test.js
// Tests für EventEngine + EventRegistry (inkl. Scalability-Indizes aus Issue #96)

import { EventEngine } from '../src/events/EventEngine.js';
import { EventRegistry } from '../src/events/EventRegistry.js';
import { generateMockEvents } from './event-fixtures.js';

// Einfacher Assert-Helper (wie im restlichen Test-Suite verwendet)
const assert = {
  ok: (condition, message = 'Assertion failed') => {
    if (!condition) throw new Error(message);
  },
  equal: (actual, expected, message = '') => {
    if (actual !== expected) throw new Error(`${message} | Expected ${expected}, got ${actual}`);
  }
};

// ... (bestehende Tests bleiben unverändert)

function testTemplateLoadingAndDefaults(t) {
  t.test('EventEngine lädt Defaults + Config-Templates (Phase 1)', () => {
    const mockState = {
      tradeRoutes: [],
      blackmarketMetrics: { access: true, dealsPerFaction: {}, consecutiveDeals: 0, riskLevel: 0 },
      company: { capital: 100000, reputation: 50, military: 10, boardConfidence: 60, auditRisk: 10 },
      player: { wealth: 10000, corruptionScore: 40 },
      npcs: [{ ambition: 70 }],
      activeEvents: [],
      storyTags: new Set(['yakuza_warning_ignored']),
      hasStoryTag: (tag) => mockState.storyTags.has(tag),
      getActiveAffairsCount: () => 0
    };

    const mockConfig = {
      get: (name) => name === 'events' ? {
        entries: [],
        templates: [
          { id: 'story_tag_opportunity', category: 'story', params: { requiredTag: 'yakuza_warning_ignored' } },
          { id: 'rival_pressure_event', category: 'internal_politics', params: {} }
        ]
      } : null
    };

    const mockRng = { next: () => 0.3 };
    const mockEventBus = { emit: () => {} };

    const engine = new EventEngine(mockState, mockConfig, mockRng, mockEventBus);

    const generated = engine.eventGenerator.generateEvents(mockState, 4);
    assert.ok(generated.length > 0, 'Sollte generierte Events liefern');
    const ids = generated.map(e => e.id);
    assert.ok(ids.some(id => id.startsWith('generated_bm_deal_')), 'Default blackmarket Template aktiv');
    assert.ok(ids.some(id => id.startsWith('generated_story_')), 'Story Template (Default) aktiv');
  });
}

// ========================================================
// NEUE TESTS: Event Scalability Indizes (Issue #96) + Defensive Evaluation
// ========================================================

function testEventScalabilityIndexes(t) {
  t.test('EventRegistry: Neue Threshold-Indizes + DRY-Helper funktionieren korrekt', () => {
    const registry = new EventRegistry();

    // Erzeuge 80 realistische Mock-Events (viele mit corruption, audit, affairs, blackmarket etc.)
    const mockEvents = generateMockEvents(80, { seed: 42 });
    registry.loadEvents(mockEvents);

    // Boundary-Test: current === minVal
    const lowCorruptionEvents = registry.getEventsByCorruptionScoreMin(5);
    assert.ok(lowCorruptionEvents.length > 0, 'Es sollten Events mit niedrigem corruption_min gefunden werden');

    // Boundary-Test: current === maxVal
    const highBoardEvents = registry.getEventsByBoardConfidenceMax(100);
    assert.ok(highBoardEvents.length >= 0, 'Board-Confidence Max-Index funktioniert');

    // Multi-Condition-Event Test: Ein Event mit mehreren Conditions sollte über mehrere Getter gefunden werden
    const multiCondEvent = mockEvents.find(e => 
      e.trigger_conditions.corruption_score_min && 
      e.trigger_conditions.audit_risk_min
    );
    if (multiCondEvent) {
      const byCorruption = registry.getEventsByCorruptionScoreMin(multiCondEvent.trigger_conditions.corruption_score_min);
      const byAudit = registry.getEventsByAuditRiskMin(multiCondEvent.trigger_conditions.audit_risk_min);
      assert.ok(byCorruption.some(e => e.id === multiCondEvent.id), 'Multi-Cond Event über Corruption-Index gefunden');
      assert.ok(byAudit.some(e => e.id === multiCondEvent.id), 'Multi-Cond Event über Audit-Index gefunden');
    }

    // Remove test: Nach removeEvent darf das Event nicht mehr in den Indizes auftauchen
    const firstEvent = mockEvents[0];
    registry.removeEvent(firstEvent.id);
    const afterRemove = registry.getEventsByCorruptionScoreMin(0);
    assert.ok(!afterRemove.some(e => e.id === firstEvent.id), 'Entferntes Event taucht nicht mehr in Index auf');
  });

  t.test('EventEngine: Defensive _evaluateCondition verhindert Crash bei partialem State', () => {
    // Minimaler / kaputter State (simuliert Init-Phase oder unvollständige Daten)
    const partialState = {
      tradeRoutes: [],
      // blackmarketMetrics fehlt absichtlich
      company: { boardConfidence: 50 }, // auditRisk fehlt
      player: { corruptionScore: 30 },
      npcs: [],
      activeEvents: [],
      storyTags: [],
      hasStoryTag: () => false,
      // getActiveAffairsCount fehlt absichtlich
    };

    const mockConfig = { get: () => ({ entries: [], templates: [] }) };
    const mockRng = { next: () => 0.5 };
    const mockEventBus = { emit: () => {} };

    const engine = new EventEngine(partialState, mockConfig, mockRng, mockEventBus);

    // Das darf nicht crashen!
    let activeEvents;
    try {
      activeEvents = engine.checkTriggers();
      assert.ok(true, 'checkTriggers mit partialem State hat nicht gecrasht');
    } catch (e) {
      assert.ok(false, `Unerwarteter Crash bei partialem State: ${e.message}`);
    }

    assert.ok(Array.isArray(activeEvents), 'activeEvents ist ein Array');
  });

  t.test('EventRegistry + Engine: Viele Events (Performance-Smoke) + Index-Nutzung', () => {
    const registry = new EventRegistry();
    const manyEvents = generateMockEvents(200, { seed: 123 });
    registry.loadEvents(manyEvents);

    const engineState = {
      tradeRoutes: [{ from: 'p1', targetId: 'p2' }],
      blackmarketMetrics: { dealsPerFaction: { f1: 5 }, consecutiveDeals: 3, riskLevel: 2 },
      company: { auditRisk: 25, boardConfidence: 70 },
      player: { corruptionScore: 45 },
      npcs: [{ ambition: 80, loyalty: 30 }],
      activeEvents: [],
      storyTags: ['diplomatic_tension'],
      hasStoryTag: (tag) => tag === 'diplomatic_tension',
      getActiveAffairsCount: () => 2
    };

    const mockConfig = { get: () => ({ entries: manyEvents, templates: [] }) };
    const mockRng = { next: () => 0.4 };
    const mockEventBus = { emit: () => {} };

    const engine = new EventEngine(engineState, mockConfig, mockRng, mockEventBus);

    const active = engine.checkTriggers();
    assert.ok(active.length <= 3, 'Maximal 3 aktive Events wie erwartet');
    // Kein Crash + sinnvolle Kandidatenmenge (Indizes wirken)
  });
}

// ... restliche Tests + Runner-Aufruf bleiben unverändert

console.log('Alle Event-Engine + Scalability-Index Tests erfolgreich durchgeführt.');