// EventEngine Unit Tests
// Split from test_core.js during #57 cleanup

import assert from 'node:assert/strict';
import { EventEngine } from '../src/events/EventEngine.js';
import { createTestRunner } from './test-helpers.js';

const t = createTestRunner('EventEngine');

// ============================================================
// EventEngine – Unit Tests (Issue #37)
// Ziel: checkTriggers() mit Conditions + executeEvent() mit Effects, Risk-Roll, GameOver + Invalid-IDs
// Keine Produktionsänderung. Nur Tests im exakt bestehenden Stil. Verbessert nach Code-Review (PR #52)
// ============================================================
console.log('\n=== EventEngine Unit Tests ===');

// Minimaler, aber realistischer Mock-Factory (analog zu RouteManager-Tests)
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
            {
              id: 'ev_trade_opportunity',
              title: 'Handelschance',
              trigger_conditions: { planet_id: 'p1' },
              options: [
                { id: 'opt_accept', costs: { company_capital: 5000 }, effects: { company_reputation: 5 } },
                { id: 'opt_decline', effects: {} }
              ]
            },
            {
              id: 'ev_risk_deal',
              title: 'Riskantes Geschäft',
              trigger_conditions: { corruption_score_min: 20 },
              options: [
                {
                  id: 'opt_risk',
                  risk_roll: {
                    success_chance: 0.6,
                    success_effects: { company_reputation: 10 },
                    failure_effects: { flavor: 'Fehlschlag', game_over_chance: 0.3, game_over_type: 'prison' }
                }
              ]
            },
            {
              id: 'ev_story_tag',
              title: 'Story-Tag Event',
              trigger_conditions: { story_tag_exists: 'first_deal' },
              options: [ { id: 'opt_ok', effects: {} }
            ]
            },
            {
              id: 'ev_blackmarket_deals',
              title: 'Blackmarket Deals',
              trigger_conditions: { blackmarket_deals_with_faction_min: { faction_id: 'f1', value: 2 } },
              options: [ { id: 'opt_ok', effects: {} }
            ]
            },
            {
              id: 'ev_audit_risk',
              title: 'Audit Risk Event',
              trigger_conditions: { audit_risk_min: 25 },
              options: [ { id: 'opt_ok', effects: {} }
            ]
            }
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
  const { engine, state } = createMockEventEngine({
    state: { tradeRoutes: [{ from: 'p1', targetId: 'p2' }] }
  });
  const active = engine.checkTriggers();
  assert.ok(active.length === 1, 'nur das planet_id-Event sollte triggern');
  assert.ok(active[0].id === 'ev_trade_opportunity');
  assert.ok(state.activeEvents.length === 1, 'activeEvents wird korrekt befüllt');
});

t.test('checkTriggers – planet_id Condition nicht erfüllt → Event wird nicht aktiv', () => {
  const { engine } = createMockEventEngine({ state: { tradeRoutes: [] } });
  const active = engine.checkTriggers();
  assert.ok(active.length === 0);
});

t.test('checkTriggers – story_tag_exists Condition (true/false)', () => {
  const { engine, state } = createMockEventEngine();
  state.addStoryTag('first_deal');
  const active = engine.checkTriggers();
  assert.ok(active.some(e => e.id === 'ev_story_tag'), 'story_tag_exists sollte triggern wenn Tag vorhanden');
});

t.test('checkTriggers – blackmarket_deals_with_faction_min', () => {
  const { engine, state } = createMockEventEngine();
  state.blackmarketMetrics.dealsPerFaction['f1'] = 3;
  const active = engine.checkTriggers();
  assert.ok(active.some(e => e.id === 'ev_blackmarket_deals'), 'blackmarket_deals_with_faction_min sollte triggern');
});

t.test('checkTriggers – audit_risk_min Condition', () => {
  const { engine, state } = createMockEventEngine();
  state.company.auditRisk = 30;
  const active = engine.checkTriggers();
  assert.ok(active.some(e => e.id === 'ev_audit_risk'), 'audit_risk_min sollte triggern');
});

t.test('checkTriggers – mehrere Events gleichzeitig (slice(0,2) Logik)', () => {
  const { engine, state } = createMockEventEngine();
  state.tradeRoutes = [{ from: 'p1', targetId: 'p2' }];
  state.blackmarketMetrics.dealsPerFaction['f1'] = 3;
  state.addStoryTag('first_deal');
  const active = engine.checkTriggers();
  assert.ok(active.length <= 2, 'maximal 2 Events werden aktiviert');
});

t.test('executeEvent – Costs + Effects werden korrekt angewendet', () => {
  const { engine, state } = createMockEventEngine();
  const result = engine.executeEvent('ev_trade_opportunity', 'opt_accept');
  assert.ok(state.company.capital === 995000, 'Capital abgezogen');
  assert.ok(state.company.reputation === 55, 'Reputation erhöht');
  assert.ok(result.description.includes('Entscheidung'));
});

t.test('executeEvent – Risk-Roll Success-Pfad (Effekt landet in result.changes)', () => {
  const { engine, state, rng } = createMockEventEngine();
  rng.next = () => 0.3; // < 0.6 → Success
  state.player.corruptionScore = 25;
  engine.checkTriggers();
  const result = engine.executeEvent('ev_risk_deal', 'opt_risk');
  assert.ok(result.changes.company_reputation === 10, 'Success-Effect landet korrekt in result.changes');
  assert.ok(state.company.reputation === 50, 'State wird bei success_effects nicht direkt geändert');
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
  try { engine.executeEvent('does_not_exist', 'x'); } catch (e) { threw = true; }
  assert.ok(threw, 'sollte Error werfen');
});

t.test('executeEvent – ungültige Option-ID wirft Error', () => {
  const { engine } = createMockEventEngine();
  let threw = false;
  try { engine.executeEvent('ev_trade_opportunity', 'wrong_opt'); } catch (e) { threw = true; }
  assert.ok(threw);
});

t.summary();
