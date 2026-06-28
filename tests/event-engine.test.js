// EventEngine Unit Tests
// Split from test_core.js during #57 cleanup
// Performance Benchmarks (optional) added for Issue #67 (Phase 0 Scalability Roadmap)

import assert from 'node:assert/strict';
import { EventEngine } from '../src/events/EventEngine.js';
import { createTestRunner } from './test-helpers.js';

export async function runTests() {
  const t = createTestRunner('EventEngine');

  console.log('\n=== EventEngine Unit Tests (Issue #37) ===');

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

  // Optionaler Performance-Benchmark (Issue #67) – nur ausführen wenn explizit gewünscht
  if (process.env.RUN_BENCHMARK === 'true') {
    runPerformanceBenchmark();
  }

  return t.summary();
}

/**
 * Erweiterter Mock-Event-Generator für Benchmarks (Issue #67).
 * Erzeugt große, komplexe Events mit umfangreichen Texten, Conditions,
 * risk_rolls etc. für realistische Last.
 */
function generateMockEvents(count) {
  const events = [];
  const planetIds = ['p1', 'p2', 'p3', 'p4', 'p5'];
  const factions = ['f1', 'f2', 'f3'];

  for (let i = 0; i < count; i++) {
    const planetId = planetIds[i % planetIds.length];
    const factionId = factions[i % factions.length];
    const isRisky = i % 3 === 0;
    const hasStory = i % 5 === 0;

    events.push({
      id: `ev_mock_${i}`,
      title: `Wichtige interstellare Entscheidung #${i} – Handelskonflikt auf ${planetId.toUpperCase()}`,
      flavor_text: `Auf dem Planeten ${planetId} brodelt es. Lokale Händler berichten von ungewöhnlichen Aktivitäten. Deine Flotte könnte hier einen großen Coup landen, riskiert aber diplomatische Verwicklungen mit der ${factionId}-Fraktion.`,
      category: isRisky ? 'risk' : 'trade',
      trigger_conditions: {
        planet_id: planetId,
        ...(i % 4 === 0 && { corruption_score_min: 15 + (i % 30) }),
        ...(hasStory && { story_tag_exists: 'diplomatic_tension' }),
        ...(i % 7 === 0 && { blackmarket_deals_with_faction_min: { faction_id: factionId, value: 2 + (i % 5) } }),
        ...(i % 11 === 0 && { audit_risk_min: 20 }),
        ...(i % 13 === 0 && { active_affairs_count_min: 1 })
      },
      options: [
        {
          id: 'opt_accept',
          flavor_result: `Du nimmst das Angebot an und baust Beziehungen zur ${factionId} auf.`,
          costs: { company_capital: 8000 + (i % 5000) },
          effects: {
            company_reputation: 8 + (i % 10),
            board_confidence: 3
          }
        },
        {
          id: 'opt_risk',
          flavor_result: 'Ein riskantes Manöver – Erfolg oder totaler Verlust?',
          risk_roll: {
            success_chance: 0.55 + (i % 10) / 100,
            success_effects: {
              company_reputation: 15,
              player_wealth: 25000,
              flavor: 'Der Deal war ein voller Erfolg!'
            },
            failure_effects: {
              flavor: 'Die Fraktion reagiert verärgert – diplomatischer Schaden.',
              game_over_chance: 0.25,
              game_over_type: 'scandal'
            }
          }
        },
        {
          id: 'opt_decline',
          flavor_result: 'Du lehnt vorsichtig ab und vermeidest Eskalation.',
          effects: { board_confidence: 5 }
        }
      ]
    });
  }
  return events;
}

/**
 * Optionaler Performance-Benchmark für checkTriggers() – Issue #67.
 * Wird nur ausgeführt bei RUN_BENCHMARK=true (z.B. `RUN_BENCHMARK=true node tests/event-engine.test.js`).
 */
function runPerformanceBenchmark() {
  console.log('\n=== EventEngine Performance Benchmark (Issue #67) ===');

  const sizes = [10000, 30000, 50000];
  const results = [];

  for (const size of sizes) {
    const mockEvents = generateMockEvents(size);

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
    const duration = (performance.now() - start).toFixed(2);

    console.log(`checkTriggers() mit ${size} komplexen Events: ${duration} ms (aktiv: ${active.length})`);
    results.push({ size, duration, activeCount: active.length });
  }

  console.log('Benchmark abgeschlossen. Basiswerte für spätere Optimierungen erfasst.\n');
  return results;
}

// Standalone-Ausführung des Benchmarks möglich
if (import.meta.url === `file://${process.argv[1]}` && process.env.RUN_BENCHMARK === 'true') {
  runPerformanceBenchmark();
}
