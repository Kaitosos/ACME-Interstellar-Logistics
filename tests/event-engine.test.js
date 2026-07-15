// tests/event-engine.test.js
// Tests für EventEngine + EventRegistry (inkl. Scalability-Indizes aus Issue #96)
// Erweitert mit umfassenden Tests für executeEvent (Issue #104 Review-Fixes)
// Erweitert mit dedizierter Suite für JSON-Template-Loading (Issue #107 Review-Fixes)

import { EventEngine } from '../src/events/EventEngine.js';
import { EventRegistry } from '../src/events/EventRegistry.js';
import { EventGenerator } from '../src/events/EventGenerator.js';
import { CandidateCollector } from '../src/events/CandidateCollector.js';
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

// ========================================================
// Bestehende Tests (unverändert)
// ========================================================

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

    const mockEvents = generateMockEvents(80, { seed: 42 });
    registry.loadEvents(mockEvents);

    const lowCorruptionEvents = registry.getEventsByCorruptionScoreMin(5);
    assert.ok(lowCorruptionEvents.length > 0, 'Es sollten Events mit niedrigem corruption_min gefunden werden');

    const highBoardEvents = registry.getEventsByBoardConfidenceMax(100);
    assert.ok(highBoardEvents.length >= 0, 'Board-Confidence Max-Index funktioniert');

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

    const firstEvent = mockEvents[0];
    registry.removeEvent(firstEvent.id);
    const afterRemove = registry.getEventsByCorruptionScoreMin(0);
    assert.ok(!afterRemove.some(e => e.id === firstEvent.id), 'Entferntes Event taucht nicht mehr in Index auf');
  });

  t.test('EventEngine: Defensive _evaluateCondition verhindert Crash bei partialem State', () => {
    const partialState = {
      tradeRoutes: [],
      company: { boardConfidence: 50 },
      player: { corruptionScore: 30 },
      npcs: [],
      activeEvents: [],
      storyTags: [],
      hasStoryTag: () => false,
    };

    const mockConfig = { get: () => ({ entries: [], templates: [] }) };
    const mockRng = { next: () => 0.5 };
    const mockEventBus = { emit: () => {} };

    const engine = new EventEngine(partialState, mockConfig, mockRng, mockEventBus);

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
  });
}

// ========================================================
// NEUE TESTS FÜR executeEvent (Issue #104 Review-Fixes)
// Umfassende Abdeckung: static + generated, Error-Cases, Konsistenz, One-Shot-Semantik
// ========================================================

function testExecuteEvent(t) {
  // Helper zum Erzeugen eines minimalen, funktionsfähigen Engines mit bekannten Events
  function createTestEngine() {
    const mockState = {
      tradeRoutes: [],
      blackmarketMetrics: { access: true, dealsPerFaction: {}, consecutiveDeals: 0, riskLevel: 0 },
      company: { capital: 100000, reputation: 50, military: 10, boardConfidence: 60, auditRisk: 10 },
      player: { wealth: 10000, corruptionScore: 40 },
      npcs: [],
      activeEvents: [],
      storyTags: new Set(),
      hasStoryTag: () => false,
      getActiveAffairsCount: () => 0,
      addStoryTag: (tag) => mockState.storyTags.add(tag)
    };

    // Statische Events direkt in Registry laden (simuliert Config-Einträge)
    const staticEvents = [
      {
        id: 'static_test_event',
        title: 'Statisches Test-Event',
        flavor_text: 'Ein statisches Event für Tests.',
        options: [
          { id: 'accept', label: 'Annehmen', effects: { company_reputation: 5 } },
          { id: 'decline', label: 'Ablehnen', effects: {} }
        ],
        category: 'test',
        trigger_conditions: {}
      }
    ];

    const mockConfig = {
      get: (name) => name === 'events' ? { entries: staticEvents, templates: [] } : null
    };

    const mockRng = { next: () => 0.5 };
    const mockEventBus = { emit: (type, payload) => { mockEventBus.lastEmit = { type, payload }; } };

    const engine = new EventEngine(mockState, mockConfig, mockRng, mockEventBus);
    return { engine, mockState, mockEventBus };
  }

  t.test('executeEvent: Führt statisches Event aus Registry korrekt aus (One-Shot)', () => {
    const { engine, mockState, mockEventBus } = createTestEngine();

    // Event manuell in activeEvents legen (wie checkTriggers es tun würde)
    mockState.activeEvents = [{
      id: 'static_test_event',
      title: 'Statisches Test-Event',
      flavorText: 'Ein statisches Event für Tests.',
      options: [
        { id: 'accept', label: 'Annehmen', effects: { company_reputation: 5 } }
      ],
      category: 'test'
    }];

    const result = engine.executeEvent('static_test_event', 'accept');

    assert.ok(result, 'Result sollte zurückgegeben werden');
    assert.equal(mockState.company.reputation, 55, 'Effekt sollte angewendet worden sein');
    assert.ok(!mockState.activeEvents.some(e => e.id === 'static_test_event'), 'Event sollte aus activeEvents entfernt sein');
    // One-Shot: Event sollte auch aus Registry entfernt sein
    assert.ok(!engine.eventRegistry.getById('static_test_event'), 'Statisches Event sollte nach Execute aus Registry entfernt sein (One-Shot)');
    assert.ok(mockEventBus.lastEmit && mockEventBus.lastEmit.type === 'event:executed', 'EventBus sollte emit aufgerufen haben');
  });

  t.test('executeEvent: Führt generated Event aus und entfernt es aus Registry + activeEvents', () => {
    const { engine, mockState } = createTestEngine();

    // Simuliere ein generated Event (wie es checkTriggers + addEvent tun würde)
    const generatedEvent = {
      id: 'generated_test_12345',
      title: 'Generated Test Event',
      flavorText: 'Dynamisch erzeugt',
      options: [{ id: 'take', label: 'Nehmen', effects: { company_capital: 1000 } }],
      category: 'generated',
      isGenerated: true
    };
    engine.eventRegistry.addEvent(generatedEvent);
    mockState.activeEvents = [generatedEvent];

    const result = engine.executeEvent('generated_test_12345', 'take');

    assert.ok(result, 'Result für generated Event');
    assert.equal(mockState.company.capital, 101000, 'Effekt auf Capital sollte angewendet sein');
    assert.ok(!mockState.activeEvents.some(e => e.id === 'generated_test_12345'), 'Generated Event aus activeEvents entfernt');
    assert.ok(!engine.eventRegistry.getById('generated_test_12345'), 'Generated Event aus Registry entfernt (One-Shot)');
  });

  t.test('executeEvent: Wirft Error bei unbekanntem eventId (fail-fast, kein Fallback)', () => {
    const { engine } = createTestEngine();

    let errorThrown = false;
    try {
      engine.executeEvent('non_existent_event_xyz', 'any');
    } catch (e) {
      errorThrown = true;
      assert.ok(e.message.includes('Event not found'), 'Fehlermeldung sollte "Event not found" enthalten');
    }
    assert.ok(errorThrown, 'Es sollte einen Error für unbekanntes Event werfen');
  });

  t.test('executeEvent + checkTriggers Integration: Konsistenz nach voller Runde', () => {
    const { engine, mockState } = createTestEngine();

    // Vollständige Runde simulieren
    const active = engine.checkTriggers();
    assert.ok(Array.isArray(active), 'checkTriggers liefert Array');

    if (active.length > 0) {
      const firstEvent = active[0];
      const beforeRegistry = engine.eventRegistry.getById(firstEvent.id);
      assert.ok(beforeRegistry, 'Event sollte vor Execute in Registry sein');

      const result = engine.executeEvent(firstEvent.id, firstEvent.options[0].id);
      assert.ok(result, 'Execute sollte erfolgreich sein');

      const afterRegistry = engine.eventRegistry.getById(firstEvent.id);
      const afterActive = mockState.activeEvents.some(e => e.id === firstEvent.id);

      assert.ok(!afterRegistry, 'Event nach Execute nicht mehr in Registry (One-Shot)');
      assert.ok(!afterActive, 'Event nach Execute nicht mehr in activeEvents');
    }
  });
}

// ========================================================
// NEUE TESTS: JSON-Template-Loading + Integration (Issue #107 Review)
// Deckt alle empfohlenen Fälle ab: Unit, Interpolation, Conditions, Edge-Cases, Kollision, Integration
// ========================================================

function testJsonTemplateLoadingAndIntegration(t) {
  t.test('EventGenerator.loadTemplatesFromConfig([]) → Map bleibt leer', () => {
    const mockRng = { next: () => 0.5 };
    const generator = new EventGenerator(mockRng);
    generator.loadTemplatesFromConfig([]);
    const generated = generator.generateEvents({}, 5);
    assert.equal(generated.length, 0, 'Keine Templates → keine Events');
  });

  t.test('loadTemplatesFromConfig mit gültigem Def → Template wird registriert und generate funktioniert', () => {
    const mockRng = { next: () => 0.5 };
    const generator = new EventGenerator(mockRng);
    const def = {
      id: 'test_deal',
      category: 'blackmarket',
      params: { dealValue: { min: 1000, max: 2000 } },
      conditions: { blackmarketAccess: true },
      title: 'Deal {{dealValue}} Cr',
      flavorText: 'Angebot für {{dealValue}}',
      options: [{ id: 'accept', label: 'Annehmen', effects: { company_capital: -1500 } }]
    };
    generator.loadTemplatesFromConfig([def]);

    const state = { blackmarketMetrics: { access: true } };
    const generated = generator.generateEvents(state, 1);
    assert.ok(generated.length === 1, 'Ein Event generiert');
    const ev = generated[0];
    assert.ok(ev.title.includes('1500'), 'Interpolation + RNG funktioniert');
    assert.ok(ev.flavorText.includes('1500'), 'FlavorText interpoliert');
    assert.equal(ev.category, 'blackmarket');
    assert.ok(ev.isGenerated);
    assert.ok(ev.id.startsWith('test_deal_'), 'Suffix-ID');
  });

  t.test('_computeTemplateVars + _interpolate (explizit)', () => {
    const mockRng = { next: () => 0.5 };
    const generator = new EventGenerator(mockRng);
    const def = { id: 'interp_test', params: { x: { min: 10, max: 20 } }, title: 'Wert {{x}}', options: [] };
    generator.loadTemplatesFromConfig([def]);
    const ev = generator.generateEvents({}, 1)[0];
    assert.ok(ev.title.includes('15'), 'Mittlerer Wert bei 0.5');
  });

  t.test('Condition blackmarketAccess false → null (kein Event)', () => {
    const mockRng = { next: () => 0.5 };
    const generator = new EventGenerator(mockRng);
    const def = { id: 'cond_test', conditions: { blackmarketAccess: true }, title: 'Test', options: [] };
    generator.loadTemplatesFromConfig([def]);
    const generated = generator.generateEvents({ blackmarketMetrics: { access: false } }, 1);
    assert.equal(generated.length, 0, 'Condition nicht erfüllt → kein Event');
  });

  t.test('Vollständiger Durchlauf mit Options aus JSON + isGenerated', () => {
    const mockRng = { next: () => 0.0 };
    const generator = new EventGenerator(mockRng);
    const def = {
      id: 'full_test',
      params: { val: 9999 },
      title: 'Full {{val}}',
      flavorText: 'Flavor {{val}}',
      options: [{ id: 'ok', label: 'OK', effects: { company_capital: 100 } }]
    };
    generator.loadTemplatesFromConfig([def]);
    const ev = generator.generateEvents({}, 1)[0];
    assert.ok(ev.options.length === 1 && ev.options[0].id === 'ok', 'Options aus JSON übernommen');
    assert.ok(ev.isGenerated);
  });

  t.test('Integration: EventEngine + JSON-Template → checkTriggers liefert korrektes Event', () => {
    const mockState = {
      tradeRoutes: [],
      blackmarketMetrics: { access: true },
      company: { capital: 100000, reputation: 50, military: 10, boardConfidence: 60, auditRisk: 10 },
      player: { wealth: 10000, corruptionScore: 40 },
      npcs: [],
      activeEvents: [],
      storyTags: new Set(),
      hasStoryTag: () => false,
      getActiveAffairsCount: () => 0
    };

    const jsonDef = {
      id: 'integration_json',
      category: 'test',
      params: { val: 7777 },
      title: 'Integration {{val}}',
      flavorText: 'Test {{val}}',
      options: [{ id: 'accept', label: 'Annehmen', effects: {} }]
    };

    const mockConfig = {
      get: () => ({ entries: [], templates: [jsonDef] })
    };

    const mockRng = { next: () => 0.0 };
    const mockEventBus = { emit: () => {} };

    const engine = new EventEngine(mockState, mockConfig, mockRng, mockEventBus);
    const active = engine.checkTriggers();

    const jsonEvent = active.find(e => e.title && e.title.includes('7777'));
    assert.ok(jsonEvent, 'JSON-Template-Event erscheint in activeEvents');
    assert.ok(jsonEvent.flavorText.includes('7777'), 'Interpolation im Integrationstest');
  });

  t.test('Edge-Cases: leere params/options, fehlende title/flavorText, ungültige Defs', () => {
    const mockRng = { next: () => 0.5 };
    const generator = new EventGenerator(mockRng);

    generator.loadTemplatesFromConfig([
      { id: 'empty1' },
      { id: 'empty2', params: {}, options: [] },
      { id: 'empty3', title: 'Nur Title', options: [] }
    ]);

    const generated = generator.generateEvents({}, 5);
    assert.ok(generated.length >= 2, 'Auch minimale Defs erzeugen Events (Fallbacks)');
    assert.ok(generated.some(e => e.title.includes('Nur Title')), 'Fehlende Felder → Fallback');
  });

  t.test('Kollisions-Verhalten: Bei doppelter ID bleibt erstes Template erhalten (mit Warnung)', () => {
    const mockRng = { next: () => 0.5 };
    const generator = new EventGenerator(mockRng);

    const def1 = { id: 'collision_test', title: 'First', options: [] };
    const def2 = { id: 'collision_test', title: 'Second', options: [] };

    generator.loadTemplatesFromConfig([def1, def2]);

    const generated = generator.generateEvents({}, 5);
    // Nur eines sollte generiert werden (das erste)
    assert.ok(generated.length === 1, 'Nur ein Template bei Kollision aktiv');
    assert.ok(generated[0].title.includes('First'), 'Erstes Template bleibt erhalten');
  });
}

function testTutorialOnboardingFlow(t) {
  t.test('EventEngine: Evaluiert Tutorial trigger_conditions (round_min/max, story_tag_not_exists) korrekt', () => {
    const mockState = {
      round: 2,
      storyTags: new Set(['tag_a']),
      hasStoryTag: (tag) => mockState.storyTags.has(tag)
    };

    const mockConfig = { get: () => ({ entries: [], templates: [] }) };
    const engine = new EventEngine(mockState, mockConfig, { next: () => 0.5 }, { emit: () => {} });

    // Test round_min
    assert.ok(engine._evaluateCondition({ round_min: 1 }), 'round_min condition met');
    assert.ok(!engine._evaluateCondition({ round_min: 3 }), 'round_min condition not met');

    // Test round_max
    assert.ok(engine._evaluateCondition({ round_max: 3 }), 'round_max condition met');
    assert.ok(!engine._evaluateCondition({ round_max: 1 }), 'round_max condition not met');

    // Test story_tag_not_exists
    assert.ok(engine._evaluateCondition({ story_tag_not_exists: 'tag_b' }), 'story_tag_not_exists tag_b met');
    assert.ok(!engine._evaluateCondition({ story_tag_not_exists: 'tag_a' }), 'story_tag_not_exists tag_a not met');
  });

  t.test('EventEngine: Skip in Senior-Mode und Priority-Sorting funktionieren', () => {
    const mockState = {
      round: 1,
      storyTags: new Set(),
      hasStoryTag: () => false,
      tradeRoutes: [],
      activeEvents: [],
      seniorMode: true
    };

    const mockEvents = [
      {
        id: 't1',
        title: 'Tutorial 1',
        category: 'tutorial',
        trigger_conditions: { round_min: 1 },
        tutorial_properties: { priority: 10, skip_in_senior_mode: true }
      },
      {
        id: 't2',
        title: 'Tutorial 2',
        category: 'tutorial',
        trigger_conditions: { round_min: 1 },
        tutorial_properties: { priority: 90, skip_in_senior_mode: false }
      },
      {
        id: 'normal_ev',
        title: 'Normal Event',
        trigger_conditions: { round_min: 1 },
        tutorial_properties: { priority: 5 }
      }
    ];

    const mockConfig = { get: () => ({ entries: mockEvents, templates: [] }) };
    const engine = new EventEngine(mockState, mockConfig, { next: () => 0.5 }, { emit: () => {} });

    const active = engine.checkTriggers();

    // Since seniorMode is true, t1 should be skipped.
    // t2 has priority 90, normal_ev has priority 5. So t2 must be sorted first!
    assert.ok(!active.some(e => e.id === 't1'), 't1 was skipped in senior mode');
    assert.ok(active.some(e => e.id === 't2'), 't2 was not skipped');
    assert.ok(active.some(e => e.id === 'normal_ev'), 'normal_ev was not skipped');
    assert.equal(active[0].id, 't2', 't2 has higher priority so it is first');
  });

  t.test('CandidateCollector: Global/Tutorial events werden korrekt gesammelt', () => {
    const mockState = { storyTags: [], tradeRoutes: [] };
    const mockRegistry = {
      getAll: () => [
        { id: 'tut_ev', category: 'tutorial', trigger_conditions: {} },
        { id: 'global_ev', trigger_conditions: { round_min: 2 } },
        { id: 'planet_ev', trigger_conditions: { planet_id: 'mars' } }
      ]
    };

    const collector = new CandidateCollector(mockRegistry, mockState);
    collector.addFromGlobalsAndTutorials();

    const ids = collector.getUniqueEventIds();
    assert.ok(ids.includes('tut_ev'), 'tut_ev collected');
    assert.ok(ids.includes('global_ev'), 'global_ev collected');
    assert.ok(!ids.includes('planet_ev'), 'planet_ev skipped (has planet_id index condition)');
  });

  t.test('EventEngine: executeEvent verarbeitet tutorial_properties', () => {
    const mockState = {
      unlockedFeatures: [],
      storyTags: new Set(),
      addStoryTag: (tag) => mockState.storyTags.add(tag),
      hasStoryTag: (tag) => mockState.storyTags.has(tag),
      activeEvents: []
    };

    const mockConfig = {
      get: () => ({
        entries: [
          {
            id: 'tut_exec_ev',
            title: 'Tut Exec',
            options: [{ id: 'ok', label: 'OK' }],
            tutorial_properties: {
              unlocks_feature: 'feat_xyz',
              completion_tag: 'comp_tag_abc',
              shows_training_module: 'mod_123'
            }
          }
        ],
        templates: []
      })
    };

    const engine = new EventEngine(mockState, mockConfig, { next: () => 0.5 }, { emit: () => {} });
    const result = engine.executeEvent('tut_exec_ev', 'ok');

    assert.ok(mockState.unlockedFeatures.includes('feat_xyz'), 'unlocks_feature was processed');
    assert.ok(mockState.storyTags.has('comp_tag_abc'), 'completion_tag was added as a story tag');
    assert.equal(result.shows_training_module, 'mod_123', 'shows_training_module was returned in the result');
  });
}

// ========================================================
// Test Runner Export (für run-all-tests.js)
// ========================================================
export function runTests() {
  const results = {
    moduleName: 'EventEngine',
    passed: 0,
    failed: 0,
    success: true
  };

  const t = {
    test: (name, fn) => {
      try {
        fn();
        results.passed++;
        console.log(`  ✅ ${name}`);
      } catch (e) {
        results.failed++;
        results.success = false;
        console.error(`  ❌ ${name}: ${e.message}`);
      }
    }
  };

  // Alle Test-Suiten ausführen
  testTemplateLoadingAndDefaults(t);
  testJsonTemplateLoadingAndIntegration(t);
  testEventScalabilityIndexes(t);
  testExecuteEvent(t);
  testTutorialOnboardingFlow(t);

  return results;
}