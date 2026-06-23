// RouteManager Unit Tests
// Split from test_core.js during #57 cleanup

import assert from 'node:assert/strict';
import { RouteManager } from '../src/trade/RouteManager.js';
import { createTestRunner } from './test-helpers.js';

const t = createTestRunner('RouteManager');

// ============================================================
// RouteManager – Unit Tests (Issue #35)
// Ziel: planRoute, calculateProfit, executeAllRoutes, cancelRoute + Edge-Cases
// Keine Produktionsänderung. Nur Tests im bestehenden Stil.
// ============================================================
console.log('\n=== RouteManager Unit Tests ===');

// Minimaler realistischer Mock-State + Config + EventBus
function createMockRouteManager() {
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
    // Vollständiger balance für calculateProfit + executeAllRoutes (Blocker-Fix)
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
    }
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

t.test('planRoute – gültige Parameter + embezzlementPercent', () => {
  const { rm, state } = createMockRouteManager();
  const route = rm.planRoute('p1', 'p2', 'planet', ['s1'], 10);
  assert.ok(route.id.startsWith('route_'), 'route id');
  assert.ok(state.tradeRoutes.length === 1, 'route in state');
  assert.ok(state.ownedShips[0].currentRouteId === route.id, 'ship assigned');
});

t.test('planRoute – ungültige Parameter wirft Error', () => {
  const { rm } = createMockRouteManager();
  let threw = false;
  try { rm.planRoute(null, 'p2', 'planet', ['s1']); } catch (e) { threw = true; }
  assert.ok(threw, 'sollte Error werfen');
});

t.test('planRoute – ungültiges embezzlementPercent (15) wirft Error', () => {
  const { rm } = createMockRouteManager();
  let threw = false;
  try { rm.planRoute('p1', 'p2', 'planet', ['s1'], 15); } catch (e) { threw = true; }
  assert.ok(threw, 'sollte Error bei ungültigem embezzlementPercent werfen');
});

t.test('calculateProfit – Basis + Embezzlement + Blackmarket', () => {
  const { rm, state } = createMockRouteManager();
  const route = rm.planRoute('p1', 'p2', 'blackmarket', ['s1', 's2'], 20);
  const profit = rm.calculateProfit(route);
  assert.ok(typeof profit.companyProfit === 'number' && profit.companyProfit > 0, 'companyProfit');
  assert.ok(profit.personalProfit > 0, 'personalProfit bei Embezzlement');
  assert.ok(profit.auditRiskIncrease > 0, 'auditRiskIncrease');
  assert.ok(profit.successChance >= 0.55 && profit.successChance <= 0.98, 'successChance');
});

t.test('executeAllRoutes – Erfolg + Blackmarket-Metriken + State-Änderung', () => {
  const { rm, state } = createMockRouteManager();
  rm.planRoute('p1', 'p2', 'blackmarket', ['s1'], 0);
  const results = rm.executeAllRoutes();
  assert.ok(results.length === 1 && results[0].success === true, 'success result');
  assert.ok(state.company.capital > 1000000, 'capital increased');
  assert.ok(state.blackmarketMetrics.dealsTotal === 1, 'blackmarket deal counted');
});

t.test('executeAllRoutes – Misserfolg reduziert Capital + BoardConfidence', () => {
  const { rm, state } = createMockRouteManager();
  // Force failure by overriding rng
  state.rng.next = () => 0.1;
  rm.planRoute('p1', 'p2', 'planet', ['s1'], 0);
  rm.executeAllRoutes();
  assert.ok(state.company.capital < 1000000, 'capital decreased on failure');
  assert.ok(state.company.boardConfidence < 60, 'boardConfidence decreased');
});

t.test('cancelRoute – entfernt Route und gibt Schiffe frei', () => {
  const { rm, state } = createMockRouteManager();
  const route = rm.planRoute('p1', 'p2', 'planet', ['s1'], 0);
  const ok = rm.cancelRoute(route.id);
  assert.ok(ok === true, 'cancel returned true');
  assert.ok(state.tradeRoutes.length === 0, 'route removed');
  assert.ok(state.ownedShips[0].currentRouteId === null, 'ship freed');
});

t.test('cancelRoute – nicht-existierende routeId gibt false zurück', () => {
  const { rm } = createMockRouteManager();
  const ok = rm.cancelRoute('route_does_not_exist');
  assert.ok(ok === false, 'cancel non-existing should return false');
});

t.summary();
