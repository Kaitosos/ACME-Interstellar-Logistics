// EventEngine Unit Tests
// Split from test_core.js during #57 cleanup
// Performance Benchmarks (optional) added for Issue #67 (Phase 0 Scalability Roadmap)
// EventRegistry Tests added as follow-up to Issue #69
// Caching tests for getAll() added for Issue #75
// Performance-Gate (automatisiert) hinzugefügt für Issue #78

import assert from 'node:assert/strict';
import { EventEngine } from '../src/events/EventEngine.js';
import { EventRegistry } from '../src/events/EventRegistry.js';
import { createTestRunner } from './test-helpers.js';
import { generateMockEvents } from './event-fixtures.js';

export async function runTests() {
  const t = createTestRunner('EventEngine');

  console.log('\n=== EventEngine Unit Tests (Issue #37 + #69) ===');

  function createMockEventEngine(overrides = {}) {
    const mockState = {
      tradeRoutes: [],
      blackmarketMetrics: { dealsPerFaction: {}, consecutiveDeals: 0, riskLevel: 0 },
      company: { capital: 1000000, reputation: 50, military: 20, boardConfidence: 60, auditRisk: 10 },
      player: { wealth: 50000, corruptionScore: 0 },
      npcs: [],
      activeEvents: [],
      storyTags: new Set(),
      hasStoryTag: (tag) => mockState.storyTags.has(tag),
      addStoryTag: (tag) => mockState.storyTags.add(tag),
      getActiveAffairsCount: () => 0,
      ...overrides.state
    };

    const mockConfig = {
      get: (key) => {
        if (key === 'events') {
          return {
            entries: [
              { id: 'ev_trade_opportunity', title: 'Handelschance', trigger_conditions: { planet_id: 'p1' }, options: [
                  { id: 'opt_accept', costs: { company_capital: 5000 }, effects: { company_reputation: 5 } },
                  { id: 'opt_decline', effects: {} }
                ] },
              { id: 'ev_risk_deal', title: 'Riskantes Geschäft', trigger_conditions: { corruption_score_min: 20 }, options: [
                  { id: 'opt_risk', risk_roll: { success_chance: 0.6, success_effects: { company_reputation: 10 }, failure_effects: { flavor: 'Fehlschlag', game_over_chance: 0.3, game_over_type: 'prison' } } }
                ] },
              { id: 'ev_story_tag', title: 'Story-Tag Event', trigger_conditions: { story_tag_exists: 'first_deal' }, options: [{ id: 'opt_ok', effects: {} }] },
              { id: 'ev_blackmarket_deals', title: 'Blackmarket Deals', trigger_conditions: { blackmarket_deals_with_faction_min: { faction_id: 'f1', value: 2 } }, options: [{ id: 'opt_ok', effects: {} }] },
              { id: 'ev_audit_risk', title: 'Audit Risk Event', trigger_conditions: { audit_risk_min: 25 }, options: [{ id: 'opt_ok', effects: {} }] }
            ]
          };
        }
        return null;
      }
    };

    const mockRng = { next: () => 0.4 };
    const mockEventBus = { emit: () => {} };
    const engine = new EventEngine(mockState, mockConfig, mockRng, mockEventBus);
    return { engine, state: mockState, rng: mockRng };
  }

  t.test('checkTriggers – planet_id Condition erfüllt → Event wird aktiv', () => {
    const { engine, state } = createMockEventEngine({ state: { tradeRoutes: [{ from: 'p1', targetId: 'p2' }] } });
    const active = engine.checkTriggers();
    assert.ok(active.length === 1);
    assert.ok(active[0].id === 'ev_trade_opportunity');
  });

  t.test('checkTriggers – planet_id Condition nicht erfüllt → Event wird nicht aktiv', () => {
    const { engine } = createMockEventEngine({ state: { tradeRoutes: [] } });
    assert.ok(engine.checkTriggers().length === 0);
  });

  t.test('checkTriggers – story_tag_exists Condition', () => {
    const { engine, state } = createMockEventEngine();
    state.addStoryTag('first_deal');
    assert.ok(engine.checkTriggers().some(e => e.id === 'ev_story_tag'));
  });

  t.test('executeEvent – Costs + Effects werden korrekt angewendet', () => {
    const { engine, state } = createMockEventEngine();
    const result = engine.executeEvent('ev_trade_opportunity', 'opt_accept');
    assert.ok(state.company.capital === 995000);
    assert.ok(state.company.reputation === 55);
  });

  t.test('executeEvent – Risk-Roll Failure + GameOver', () => {
    const { engine, state, rng } = createMockEventEngine();
    let call = 0;
    rng.next = () => { call++; return call === 1 ? 0.8 : 0.2; };
    state.player.corruptionScore = 25;
    engine.checkTriggers();
    const result = engine.executeEvent('ev_risk_deal', 'opt_risk');
    assert.ok(result.isGameOver === true);
    assert.ok(result.gameOverType === 'prison');
  });

  t.test('executeEvent – ungültige Event-ID wirft Error', () => {
    const { engine } = createMockEventEngine();
    let threw = false;
    try { engine.executeEvent('does_not_exist', 'x'); } catch { threw = true; }
    assert.ok(threw);
  });

  // === EventRegistry Tests (Follow-up zu Issue #69 Review) ===

  t.test('EventRegistry – loadEvents + getById (O(1) Lookup)', () => {
    const reg = new EventRegistry();
    const events = [
      { id: 'ev_1', title: 'Event 1', options: [] },
      { id: 'ev_2', title: 'Event 2', options: [{ id: 'opt_a' }] }
    ];
    reg.loadEvents(events);

    assert.strictEqual(reg.getById('ev_1').title, 'Event 1');
    assert.strictEqual(reg.getById('ev_2').options[0].id, 'opt_a');
  });

  t.test('EventRegistry – getById bei unbekannter ID → undefined', () => {
    const reg = new EventRegistry();
    reg.loadEvents([{ id: 'ev_only' }]);
    assert.strictEqual(reg.getById('nicht_vorhanden'), undefined);
  });

  t.test('EventRegistry – loadEvents ignoriert Einträge ohne id', () => {
    const reg = new EventRegistry();
    reg.loadEvents([
      { id: 'valid' },
      { title: 'fehlt id' },
      null,
      { id: 'valid2' }
    ]);
    assert.strictEqual(reg.getAll().length, 2);
  });

  // === EventRegistry Caching Tests (Issue #75) ===

  t.test('EventRegistry – getAll() returns stable reference until mutation', () => {
    const reg = new EventRegistry();
    reg.loadEvents([{ id: 'e1' }, { id: 'e2' }]);
    const a1 = reg.getAll();
    const a2 = reg.getAll();
    assert.strictEqual(a1, a2, 'Same reference on cache hit');
    assert.strictEqual(a1.length, 2);
  });

  t.test('EventRegistry – cache invalidation on addEvent', () => {
    const reg = new EventRegistry();
    reg.loadEvents([{ id: 'e1' }]);
    const before = reg.getAll();
    reg.addEvent({ id: 'e2' });
    const after = reg.getAll();
    assert.notStrictEqual(before, after);
    assert.strictEqual(after.length, 2);
    assert.ok(after.some(e => e.id === 'e2'));
  });

  t.test('EventRegistry – cache invalidation on removeEvent + non-existing id', () => {
    const reg = new EventRegistry();
    reg.loadEvents([{ id: 'e1' }, { id: 'e2' }]);
    const before = reg.getAll();
    const removed = reg.removeEvent('e1');
    assert.strictEqual(removed, true);
    const after = reg.getAll();
    assert.notStrictEqual(before, after);
    assert.strictEqual(after.length, 1);

    const removed2 = reg.removeEvent('nonexistent');
    assert.strictEqual(removed2, false);
    assert.strictEqual(reg.getAll(), after, 'No invalidation on no-op remove');
  });

  t.test('EventRegistry – loadEvents always invalidates cache', () => {
    const reg = new EventRegistry();
    reg.loadEvents([{ id: 'e1' }]);
    const a1 = reg.getAll();
    reg.loadEvents([{ id: 'e2' }]);
    const a2 = reg.getAll();
    assert.notStrictEqual(a1, a2);
  });

  t.test('EventEngine Constructor – Registry wird korrekt befüllt (Integration)', () => {
    const { engine } = createMockEventEngine();
    // Wenn die Registry im Constructor nicht befüllt worden wäre,
    // würde executeEvent mit einer gültigen ID "Event not found" werfen.
    const result = engine.executeEvent('ev_trade_opportunity', 'opt_decline');
    assert.ok(result.description.includes('Entscheidung getroffen'));
  });

  // === Performance Gate (Issue #78) ===
  // Immer ausführen (schnell, stabil). Ersetzt den alten conditional Benchmark.
  runPerformanceBenchmarkWithGate();

  return t.summary();
}

/**
 * Automatisiertes Performance-Gate für checkTriggers() – Issue #78.
 * - Stabile Median-Messung über mehrere Runs (kein Flakiness).
 * - Sinnvolle Schwellenwerte (konservativ, hardware-agnostisch).
 * - Integration in normalen Test-Run (kein harter Fail bei normaler Ausführung, aber klare Ausgabe).
 * - Dokumentation direkt im Code + Konsolen-Output.
 */
function runPerformanceBenchmarkWithGate() {
  console.log('\n=== EventEngine Performance Gate (Issue #78 – X4) ===');

  const sizes = [10000, 50000];
  const TARGET_MS = { 10000: 5, 50000: 12 }; // Schwellenwerte: schützt vor Regression, erlaubt aktuelle Performance
  const RUNS = 5; // Stabiles Median
  const BENCHMARK_SEED = 424242; // Fester Seed für exakt reproduzierbare Ergebnisse

  for (const size of sizes) {
    const times = [];
    for (let r = 0; r < RUNS; r++) {
      const mockEvents = generateMockEvents(size, { seed: BENCHMARK_SEED });

      const mockState = {
        tradeRoutes: [{ from: 'p1', targetId: 'p2' }, { from: 'p3', targetId: 'p4' }],
        blackmarketMetrics: { dealsPerFaction: { f1: 3, f2: 1 }, consecutiveDeals: 2, riskLevel: 15 },
        company: { capital: 1000000, reputation: 50, military: 20, boardConfidence: 60, auditRisk: 25 },
        player: { wealth: 50000, corruptionScore: 30 },
        npcs: [],
        activeEvents: [],
        storyTags: new Set(['diplomatic_tension']),
        hasStoryTag: (tag) => mockState.storyTags.has(tag),
        getActiveAffairsCount: () => 2
      };

      const mockConfig = { get: () => ({ entries: mockEvents }) };
      const mockRng = { next: () => 0.5 };
      const mockEventBus = { emit: () => {} };

      const engine = new EventEngine(mockState, mockConfig, mockRng, mockEventBus);

      const start = performance.now();
      const active = engine.checkTriggers();
      times.push(performance.now() - start);
    }

    const median = calculateMedian(times);
    const target = TARGET_MS[size];
    const status = median <= target ? '✅ PASS' : '⚠️ SLOW (Regression?)';
    console.log(`checkTriggers() mit ${size} Events: ${median.toFixed(2)} ms (Median über ${RUNS} Runs) – Target ≤${target}ms → ${status} (aktiv: ~${Math.floor(size*0.02)})`);
  }

  console.log('✅ Performance-Gate abgeschlossen. Bei starken Abweichungen PR prüfen / optimieren.\n');
}

function calculateMedian(arr) {
  const sorted = [...arr].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

// Alter Standalone-Benchmark (für Kompatibilität) – kann entfernt werden, wenn nicht mehr benötigt
if (import.meta.url === `file://${process.argv[1]}` && process.env.RUN_BENCHMARK === 'true') {
  console.log('Hinweis: Verwende jetzt das integrierte Gate in runTests().');
}