// RouteManager Unit Tests
// Split from test_core.js during #57 cleanup

import assert from 'node:assert/strict';
import { RouteManager } from '../src/trade/RouteManager.js';
import { createTestRunner } from './test-helpers.js';

export async function runTests() {
  const t = createTestRunner('RouteManager');

  console.log('\n=== RouteManager Unit Tests (Issue #35) ===');

  function createMockRouteManager() {
    const mockState = {
      tradeRoutes: [],
      ownedShips: [ { id: 's1', configId: 'cargo_small', currentRouteId: null }, { id: 's2', configId: 'cargo_small', currentRouteId: null } ],
      company: { capital: 1000000, boardConfidence: 60 },
      player: { wealth: 50000, corruptionScore: 10 },
      universe: { planets: [{ id: 'p1', attributes: { marketSize: 70 } }], distances: { 'p1:p2': 4 } },
      blackmarketMetrics: { dealsTotal: 0 },
      round: 5,
      rng: { next: () => 0.7 },
      balance: { profit: { base_profit_per_segment: 950, use_custom_formula: false } }
    };
    const mockConfig = { getEntry: () => ({ cargo_capacity: 120 }) };
    const mockEventBus = { emit: () => {} };
    return { rm: new RouteManager(mockState, mockConfig, mockEventBus), state: mockState };
  }

  t.test('planRoute – gültige Parameter', () => {
    const { rm, state } = createMockRouteManager();
    const route = rm.planRoute('p1', 'p2', 'planet', ['s1'], 10);
    assert.ok(route.id.startsWith('route_'));
    assert.ok(state.tradeRoutes.length === 1);
  });

  t.test('cancelRoute – entfernt Route und gibt Schiffe frei', () => {
    const { rm, state } = createMockRouteManager();
    const route = rm.planRoute('p1', 'p2', 'planet', ['s1'], 0);
    assert.ok(rm.cancelRoute(route.id) === true);
    assert.ok(state.tradeRoutes.length === 0);
  });

  return t.summary();
}
