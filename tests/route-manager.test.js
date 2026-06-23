// RouteManager Unit Tests
// Split from test_core.js during #57 cleanup
// Restored full coverage after regression feedback

import assert from 'node:assert/strict';
import { RouteManager } from '../src/trade/RouteManager.js';
import { createTestRunner } from './test-helpers.js';

export async function runTests() {
  const t = createTestRunner('RouteManager');

  console.log('\n=== RouteManager Unit Tests (Issue #35) ===');

  function createMockRouteManager(overrides = {}) {
    const mockState = {
      tradeRoutes: [],
      ownedShips: [
        { id: 's1', configId: 'cargo_small', currentRouteId: null },
        { id: 's2', configId: 'cargo_small', currentRouteId: null }
      ],
      company: { capital: 1000000, boardConfidence: 60 },
      player: { wealth: 50000, corruptionScore: 10 },
      universe: {
        planets: [{ id: 'p1', attributes: { marketSize: 70 } }],
        distances: { 'p1:p2': 4, 'p2:p1': 4 }
      },
      factionRelations: { 'f1': 45 },
      blackmarketMetrics: { dealsTotal: 0, consecutiveDeals: 0, lastDealRound: 0, dealsPerFaction: {} },
      round: 5,
      rng: { next: () => 0.7 },
      balance: {
        profit: {
          base_profit_per_segment: 950,
          use_custom_formula: false,
          route_maturity_bonus: { max_bonus: 0.18, rounds_active_for_level: 3, bonus_per_level: 0.035 },
          embezzlement: {
            personal_wealth_gain_per_percent: 0.026,
            company_profit_reduction_per_percent: 0.012,
            audit_risk_increase_per_percent: 0.85
          }
        },
        blackmarket: { audit_risk_increase_per_deal: 4.5 },
        board_confidence: { gain_per_profitable_route: 2 }
      },
      ...overrides
    };

    const mockConfig = {
      getEntry: (type, id) => {
        if (type === 'ships' && id === 'cargo_small') return { cargo_capacity: 120, military_power: 8 };
        return null;
      }
    };

    const mockEventBus = { emit: () => {} };
    const rm = new RouteManager(mockState, mockConfig, mockEventBus);
    return { rm, state: mockState };
  }

  // === planRoute ===
  t.test('planRoute – gültige Parameter + embezzlementPercent', () => {
    const { rm, state } = createMockRouteManager();
    const route = rm.planRoute('p1', 'p2', 'planet', ['s1'], 10);
    assert.ok(route.id.startsWith('route_'));
    assert.ok(state.tradeRoutes.length === 1);
    assert.ok(state.ownedShips[0].currentRouteId === route.id);
  });

  t.test('planRoute – ungültige Parameter wirft Error', () => {
    const { rm } = createMockRouteManager();
    let threw = false;
    try { rm.planRoute(null, 'p2', 'planet', ['s1']); } catch { threw = true; }
    assert.ok(threw);
  });

  t.test('planRoute – ungültiges embezzlementPercent (15) wirft Error', () => {
    const { rm } = createMockRouteManager();
    let threw = false;
    try { rm.planRoute('p1', 'p2', 'planet', ['s1'], 15); } catch { threw = true; }
    assert.ok(threw);
  });

  // === calculateProfit ===
  t.test('calculateProfit – Basis + Embezzlement + Blackmarket', () => {
    const { rm } = createMockRouteManager();
    const route = rm.planRoute('p1', 'p2', 'blackmarket', ['s1', 's2'], 20);
    const profit = rm.calculateProfit(route);
    assert.ok(typeof profit.companyProfit === 'number' && profit.companyProfit > 0);
    assert.ok(profit.personalProfit > 0);
    assert.ok(profit.auditRiskIncrease > 0);
  });

  // === executeAllRoutes ===
  t.test('executeAllRoutes – Erfolg + Blackmarket-Metriken', () => {
    const { rm, state } = createMockRouteManager();
    rm.planRoute('p1', 'p2', 'blackmarket', ['s1'], 0);
    const results = rm.executeAllRoutes();
    assert.ok(results.length === 1 && results[0].success === true);
    assert.ok(state.company.capital > 1000000);
    assert.ok(state.blackmarketMetrics.dealsTotal === 1);
  });

  t.test('executeAllRoutes – Misserfolg reduziert Capital + BoardConfidence', () => {
    const { rm, state } = createMockRouteManager();
    state.rng.next = () => 0.1; // force failure
    rm.planRoute('p1', 'p2', 'planet', ['s1'], 0);
    rm.executeAllRoutes();
    assert.ok(state.company.capital < 1000000);
    assert.ok(state.company.boardConfidence < 60);
  });

  // === cancelRoute ===
  t.test('cancelRoute – entfernt Route und gibt Schiffe frei', () => {
    const { rm, state } = createMockRouteManager();
    const route = rm.planRoute('p1', 'p2', 'planet', ['s1'], 0);
    assert.ok(rm.cancelRoute(route.id) === true);
    assert.ok(state.tradeRoutes.length === 0);
    assert.ok(state.ownedShips[0].currentRouteId === null);
  });

  t.test('cancelRoute – nicht-existierende routeId gibt false zurück', () => {
    const { rm } = createMockRouteManager();
    assert.ok(rm.cancelRoute('route_does_not_exist') === false);
  });

  return t.summary();
}
