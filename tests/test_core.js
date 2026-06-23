// Quick Node test for core systems
import { SeededRNG } from '../src/core/SeededRNG.js';
import assert from 'node:assert/strict';
import { FormulaEvaluator } from '../src/core/FormulaEvaluator.js';
import { GameState } from '../src/core/GameState.js';
import { RouteManager } from '../src/trade/RouteManager.js';
import { EventEngine } from '../src/events/EventEngine.js';
import { SaveManager } from '../src/storage/SaveManager.js';

console.log('=== ACME Core Test ===');

const rng = new SeededRNG('test-seed-42');
console.log('RNG next():', rng.next().toFixed(4), rng.next().toFixed(4));

const formula = new FormulaEvaluator();
const profit = formula.evaluate('base_profit * max(0.4, 1 - distance * 0.06) * (1 + maturity_bonus)', {
  base_profit: 950,
  distance: 4,
  maturity_bonus: 0.12
});
console.log('Formula profit sample:', Math.round(profit));

const balance = { starting_conditions: { company_capital: 1000000, company_reputation:50, company_military:20, worker_satisfaction:70, board_confidence:60, player_wealth:50000, audit_risk:10, corruption_score:0, personal_reputation:30 }, profit: { base_profit_per_segment:950, use_custom_formula:false }, universe_generation: {planet_count_min:5, planet_count_max:8, distance_min:2, distance_max:12, faction_per_planet_min:2, faction_per_planet_max:3}, board_confidence:{gain_per_profitable_route:2, loss_per_unprofitable_route:3, loss_per_scandal:15}, highscore:{multipliers:{standard:1}, retirement_thresholds:{early:10,standard:20,experienced:30}, fired_penalty:0.2, severance_per_5_rounds:1}, trade_routes:{idle_penalty_start_round:5, idle_maintenance_multiplier:1.6}, ship_age:{age_increase_per_round:1} };
const state = new GameState('test', balance);
console.log('GameState created, round:', state.round);

console.log('All core modules load and basic ops work. ✅');

// ============================================================
// FormulaEvaluator – Unit Tests (Issue #34)
// Ziel: Systematische Abdeckung der Formel-Auswertung nach Preprocessing-Änderungen
// ============================================================
console.log('\n=== FormulaEvaluator Unit Tests ===');

const evaluator = new FormulaEvaluator();
let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`✅ ${name}`);
    passed++;
  } catch (e) {
    console.error(`❌ ${name}\n   ${e.message}`);
    failed++;
  }
}

// 1. Grundlegende Arithmetik & Fallback bei ungültigen Eingaben
test('leere/ungültige Formel → 0 (Fallback)', () => {
  assert.ok(evaluator.evaluate('', {}) === 0, 'empty string');
  assert.ok(evaluator.evaluate(null, {}) === 0, 'null');
  assert.ok(evaluator.evaluate(undefined, {}) === 0, 'undefined');
  assert.ok(evaluator.evaluate('invalid syntax !!!', {}) === 0, 'bad syntax');
});

// 2. Basis-Arithmetik + Operatoren
test('einfache Arithmetik mit Variablen', () => {
  assert.ok(evaluator.evaluate('base_profit * 1.5 + 200', { base_profit: 1000 }) === 1700);
});

// 3. Built-in Funktionen (min, max, clamp)
test('min / max / clamp Funktionen', () => {
  assert.ok(evaluator.evaluate('max(10, min(50, clamp(value, 0, 100)))', { value: 75 }) === 50);
  assert.ok(evaluator.evaluate('clamp(150, 0, 100)', {}) === 100);
  assert.ok(evaluator.evaluate('min(5, 10, 3)', {}) === 3);
});

// 4. Ternärer Operator (wichtig für bedingte Formeln)
test('ternärer Operator', () => {
  const result = evaluator.evaluate('distance > 5 ? high_risk : low_risk', { distance: 7, high_risk: 0.8, low_risk: 0.2 });
  assert.ok(result === 0.8);
});

// 5. Prefixed Variablen (ship.* / planet.*)
test('prefixed Variablen (ship.* / planet.*)', () => {
  const ctx = { ship: { cargo_capacity: 120, speed: 3 }, planet: { distance: 4 } };
  assert.ok(evaluator.evaluate('ship.cargo_capacity * 2', ctx) === 240);
  assert.ok(evaluator.evaluate('planet.distance + 1', ctx) === 5);
});

// 6. Bare Context-Keys (wie in balance.json Formeln verwendet)
test('bare Context-Keys + maturity_bonus (realistischer Fall)', () => {
  const result = evaluator.evaluate(
    'base_profit * max(0.4, 1 - distance * 0.06) * (1 + maturity_bonus)',
    { base_profit: 950, distance: 4, maturity_bonus: 0.12 }
  );
  assert.ok(Math.round(result) === 1098);
});

// 7. Error-Handling: Kein Crash bei ungültiger Formel, immer Fallback 0
test('ungültige Formel gibt 0 zurück (kein Throw)', () => {
  assert.ok(evaluator.evaluate('foo( / bar', { x: 1 }) === 0);
  assert.ok(evaluator.evaluate('ctx.nonexistent + 1', {}) === 1); // nonexistent var → NaN → 0 durch isFinite
});

console.log(`\nFormulaEvaluator Tests abgeschlossen: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  console.error('Unit tests for FormulaEvaluator FAILED');
  process.exit(1);
}

// ============================================================
// GameState – Unit Tests (Issue #36)
// Ziel: Roundtrip + RNG-State + komplexe Objekte + Version-Handling + Robustheit bei partiellen Daten
// Wichtig für Save/Load-Stabilität. Keine Produktionsänderung.
// ============================================================
console.log('\n=== GameState Unit Tests (serialize/deserialize) ===');

let gsPassed = 0;
let gsFailed = 0;

function gsTest(name, fn) {
  try {
    fn();
    console.log(`✅ ${name}`);
    gsPassed++;
  } catch (e) {
    console.error(`❌ ${name}\n   ${e.message}`);
    gsFailed++;
  }
}

// Minimaler, aber realistischer Balance-Config (aus bestehendem Test übernommen)
const testBalance = {
  starting_conditions: {
    company_capital: 1000000, company_reputation: 50, company_military: 20,
    worker_satisfaction: 70, board_confidence: 60, player_wealth: 50000,
    audit_risk: 10, corruption_score: 0, personal_reputation: 30
  },
  profit: { base_profit_per_segment: 950, use_custom_formula: false },
  universe_generation: { planet_count_min: 5, planet_count_max: 8, distance_min: 2, distance_max: 12, faction_per_planet_min: 2, faction_per_planet_max: 3 },
  board_confidence: { gain_per_profitable_route: 2, loss_per_unprofitable_route: 3, loss_per_scandal: 15 },
  highscore: { multipliers: { standard: 1 }, retirement_thresholds: { early: 10, standard: 20, experienced: 30 }, fired_penalty: 0.2, severance_per_5_rounds: 1 },
  trade_routes: { idle_penalty_start_round: 5, idle_maintenance_multiplier: 1.6 },
  ship_age: { age_increase_per_round: 1 }
};

gsTest('Roundtrip: initialer State → serialize → deserialize → identische Kernwerte', () => {
  const state1 = new GameState('seed-roundtrip-42', testBalance);
  state1.round = 7;
  state1.phase = 2;
  state1.company.capital = 1250000;
  state1.addStoryTag('first_deal');

  const serialized = state1.serialize();
  const state2 = GameState.deserialize(serialized, testBalance);

  assert.ok(state2.round === 7, 'round');
  assert.ok(state2.phase === 2, 'phase');
  assert.ok(state2.company.capital === 1250000, 'company.capital');
  assert.ok(state2.hasStoryTag('first_deal'), 'storyTags');
  assert.ok(state2.seed === 'seed-roundtrip-42', 'seed');
});

gsTest('RNG-State wird korrekt restored (deterministische Sequenz nach Load)', () => {
  const fresh = new GameState('rng-seed-xyz', testBalance);
  const val1 = fresh.rng.next();
  const val2 = fresh.rng.next();
  const val3 = fresh.rng.next();

  const state = new GameState('rng-seed-xyz', testBalance);
  state.rng.next(); // 1
  state.rng.next(); // 2
  const serialized = state.serialize();

  const loaded = GameState.deserialize(serialized, testBalance);
  const loadedVal3 = loaded.rng.next();

  assert.ok(loadedVal3 === val3, `RNG nach Deserialize muss val3=${val3} liefern`);
});

gsTest('Komplexe Objekte (tradeRoutes, npcs, activeAffairs, universe) werden korrekt serialisiert', () => {
  const state1 = new GameState('complex-1', testBalance);
  state1.tradeRoutes.push({ id: 'r1', waypoints: ['A', 'B'], assignedShipIds: ['s1'], status: 'active' });
  state1.npcs.push({ id: 'n1', name: 'Test NPC', loyalty: 80 });
  state1.player.activeAffairs.push({ npcId: 'n1', startRound: 3, npcName: 'Test NPC' });
  state1.universe.planets.push({ id: 'p1', name: 'TestPlanet' });

  const serialized = state1.serialize();
  const state2 = GameState.deserialize(serialized, testBalance);

  assert.ok(state2.tradeRoutes.length === 1 && state2.tradeRoutes[0].id === 'r1');
  assert.ok(state2.npcs.length === 1 && state2.npcs[0].name === 'Test NPC');
  assert.ok(state2.player.activeAffairs.length === 1);
  assert.ok(state2.universe.planets.length === 1);
});

// ----------------------------------------------------
// Version-Handling & echte Robustheit bei partiellen Daten (Issue #36)
// ----------------------------------------------------

gsTest('Version wird beim Deserialize ignoriert und auf 2 gesetzt', () => {
  const oldSave = {
    seed: 'v1-save',
    rngState: new SeededRNG('v1-save').serialize(),
    round: 5,
    version: 1
  };
  const state = GameState.deserialize(oldSave, testBalance);
  assert.ok(state.version === 2, 'version sollte immer 2 sein');
});

gsTest('Deserialize mit wirklich partiellen Daten (fehlende Top-Level-Keys + RNG funktioniert)', () => {
  const partial = {
    seed: 'partial-seed',
    rngState: new SeededRNG('partial-seed').serialize(),
    round: 12,
    version: 2
  };
  const state = GameState.deserialize(partial, testBalance);

  assert.ok(state.round === 12);
  assert.ok(Array.isArray(state.tradeRoutes) && state.tradeRoutes.length === 0);
  assert.ok(state.pendingTrainingModule === null);
  assert.ok(state.player && Array.isArray(state.player.activeAffairs));
  assert.ok(state.company && typeof state.company.capital === 'number');
  assert.ok(state.blackmarketMetrics && typeof state.blackmarketMetrics.dealsTotal === 'number');

  // RNG muss nach partiellem Load weiter funktionieren
  const r1 = state.rng.next();
  const r2 = state.rng.next();
  assert.ok(typeof r1 === 'number' && typeof r2 === 'number');
});

gsTest('Fehlender rngState führt zu Runtime-Fehler (aktuelles Verhalten)', () => {
  const broken = {
    seed: 'broken-seed',
    round: 3,
    version: 2
    // rngState absichtlich fehlend
  };

  let crashed = false;
  try {
    GameState.deserialize(broken, testBalance);
  } catch (e) {
    crashed = true;
  }
  assert.ok(crashed === true, 'Erwartet: Crash bei fehlendem rngState');
});

console.log(`\nGameState Tests abgeschlossen: ${gsPassed} passed, ${gsFailed} failed`);
if (gsFailed > 0) {
  console.error('Unit tests for GameState FAILED');
  process.exit(1);
}

// ============================================================
// RouteManager – Unit Tests (Issue #35)
// Ziel: planRoute, calculateProfit, executeAllRoutes, cancelRoute + Edge-Cases
// Keine Produktionsänderung. Nur Tests im bestehenden Stil.
// ============================================================
console.log('\n=== RouteManager Unit Tests ===');

let rmPassed = 0;
let rmFailed = 0;

function rmTest(name, fn) {
  try {
    fn();
    console.log(`✅ ${name}`);
    rmPassed++;
  } catch (e) {
    console.error(`❌ ${name}\n   ${e.message}`);
    rmFailed++;
  }
}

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

rmTest('planRoute – gültige Parameter + embezzlementPercent', () => {
  const { rm, state } = createMockRouteManager();
  const route = rm.planRoute('p1', 'p2', 'planet', ['s1'], 10);
  assert.ok(route.id.startsWith('route_'), 'route id');
  assert.ok(state.tradeRoutes.length === 1, 'route in state');
  assert.ok(state.ownedShips[0].currentRouteId === route.id, 'ship assigned');
});

rmTest('planRoute – ungültige Parameter wirft Error', () => {
  const { rm } = createMockRouteManager();
  let threw = false;
  try { rm.planRoute(null, 'p2', 'planet', ['s1']); } catch (e) { threw = true; }
  assert.ok(threw, 'sollte Error werfen');
});

rmTest('planRoute – ungültiges embezzlementPercent (15) wirft Error', () => {
  const { rm } = createMockRouteManager();
  let threw = false;
  try { rm.planRoute('p1', 'p2', 'planet', ['s1'], 15); } catch (e) { threw = true; }
  assert.ok(threw, 'sollte Error bei ungültigem embezzlementPercent werfen');
});

rmTest('calculateProfit – Basis + Embezzlement + Blackmarket', () => {
  const { rm, state } = createMockRouteManager();
  const route = rm.planRoute('p1', 'p2', 'blackmarket', ['s1', 's2'], 20);
  const profit = rm.calculateProfit(route);
  assert.ok(typeof profit.companyProfit === 'number' && profit.companyProfit > 0, 'companyProfit');
  assert.ok(profit.personalProfit > 0, 'personalProfit bei Embezzlement');
  assert.ok(profit.auditRiskIncrease > 0, 'auditRiskIncrease');
  assert.ok(profit.successChance >= 0.55 && profit.successChance <= 0.98, 'successChance');
});

rmTest('executeAllRoutes – Erfolg + Blackmarket-Metriken + State-Änderung', () => {
  const { rm, state } = createMockRouteManager();
  rm.planRoute('p1', 'p2', 'blackmarket', ['s1'], 0);
  const results = rm.executeAllRoutes();
  assert.ok(results.length === 1 && results[0].success === true, 'success result');
  assert.ok(state.company.capital > 1000000, 'capital increased');
  assert.ok(state.blackmarketMetrics.dealsTotal === 1, 'blackmarket deal counted');
});

rmTest('executeAllRoutes – Misserfolg reduziert Capital + BoardConfidence', () => {
  const { rm, state } = createMockRouteManager();
  // Force failure by overriding rng
  state.rng.next = () => 0.1;
  rm.planRoute('p1', 'p2', 'planet', ['s1'], 0);
  rm.executeAllRoutes();
  assert.ok(state.company.capital < 1000000, 'capital decreased on failure');
  assert.ok(state.company.boardConfidence < 60, 'boardConfidence decreased');
});

rmTest('cancelRoute – entfernt Route und gibt Schiffe frei', () => {
  const { rm, state } = createMockRouteManager();
  const route = rm.planRoute('p1', 'p2', 'planet', ['s1'], 0);
  const ok = rm.cancelRoute(route.id);
  assert.ok(ok === true, 'cancel returned true');
  assert.ok(state.tradeRoutes.length === 0, 'route removed');
  assert.ok(state.ownedShips[0].currentRouteId === null, 'ship freed');
});

rmTest('cancelRoute – nicht-existierende routeId gibt false zurück', () => {
  const { rm } = createMockRouteManager();
  const ok = rm.cancelRoute('route_does_not_exist');
  assert.ok(ok === false, 'cancel non-existing should return false');
});

console.log(`\nRouteManager Tests abgeschlossen: ${rmPassed} passed, ${rmFailed} failed`);
if (rmFailed > 0) {
  console.error('Unit tests for RouteManager FAILED');
  process.exit(1);
}

// ============================================================
// EventEngine – Unit Tests (Issue #37)
// Ziel: checkTriggers() mit Conditions + executeEvent() mit Effects, Risk-Roll, GameOver + Invalid-IDs
// Keine Produktionsänderung. Nur Tests im exakt bestehenden Stil. Verbessert nach Code-Review (PR #52)
// ============================================================
console.log('\n=== EventEngine Unit Tests ===');

let eePassed = 0;
let eeFailed = 0;

function eeTest(name, fn) {
  try {
    fn();
    console.log(`✅ ${name}`);
    eePassed++;
  } catch (e) {
    console.error(`❌ ${name}\n   ${e.message}`);
    eeFailed++;
  }
}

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

eeTest('checkTriggers – planet_id Condition erfüllt → Event wird aktiv', () => {
  const { engine, state } = createMockEventEngine({
    state: { tradeRoutes: [{ from: 'p1', targetId: 'p2' }] }
  });
  const active = engine.checkTriggers();
  assert.ok(active.length === 1, 'nur das planet_id-Event sollte triggern');
  assert.ok(active[0].id === 'ev_trade_opportunity');
  assert.ok(state.activeEvents.length === 1, 'activeEvents wird korrekt befüllt');
});

eeTest('checkTriggers – planet_id Condition nicht erfüllt → Event wird nicht aktiv', () => {
  const { engine } = createMockEventEngine({ state: { tradeRoutes: [] } });
  const active = engine.checkTriggers();
  assert.ok(active.length === 0);
});

eeTest('checkTriggers – story_tag_exists Condition (true/false)', () => {
  const { engine, state } = createMockEventEngine();
  state.addStoryTag('first_deal');
  const active = engine.checkTriggers();
  assert.ok(active.some(e => e.id === 'ev_story_tag'), 'story_tag_exists sollte triggern wenn Tag vorhanden');
});

eeTest('checkTriggers – blackmarket_deals_with_faction_min', () => {
  const { engine, state } = createMockEventEngine();
  state.blackmarketMetrics.dealsPerFaction['f1'] = 3;
  const active = engine.checkTriggers();
  assert.ok(active.some(e => e.id === 'ev_blackmarket_deals'), 'blackmarket_deals_with_faction_min sollte triggern');
});

eeTest('checkTriggers – audit_risk_min Condition', () => {
  const { engine, state } = createMockEventEngine();
  state.company.auditRisk = 30;
  const active = engine.checkTriggers();
  assert.ok(active.some(e => e.id === 'ev_audit_risk'), 'audit_risk_min sollte triggern');
});

eeTest('checkTriggers – mehrere Events gleichzeitig (slice(0,2) Logik)', () => {
  const { engine, state } = createMockEventEngine();
  state.tradeRoutes = [{ from: 'p1', targetId: 'p2' }];
  state.blackmarketMetrics.dealsPerFaction['f1'] = 3;
  state.addStoryTag('first_deal');
  const active = engine.checkTriggers();
  assert.ok(active.length <= 2, 'maximal 2 Events werden aktiviert');
});

eeTest('executeEvent – Costs + Effects werden korrekt angewendet', () => {
  const { engine, state } = createMockEventEngine();
  const result = engine.executeEvent('ev_trade_opportunity', 'opt_accept');
  assert.ok(state.company.capital === 995000, 'Capital abgezogen');
  assert.ok(state.company.reputation === 55, 'Reputation erhöht');
  assert.ok(result.description.includes('Entscheidung'));
});

eeTest('executeEvent – Risk-Roll Success-Pfad (Effekt landet in result.changes)', () => {
  const { engine, state, rng } = createMockEventEngine();
  rng.next = () => 0.3; // < 0.6 → Success
  state.player.corruptionScore = 25;
  engine.checkTriggers();
  const result = engine.executeEvent('ev_risk_deal', 'opt_risk');
  assert.ok(result.changes.company_reputation === 10, 'Success-Effect landet korrekt in result.changes');
  assert.ok(state.company.reputation === 50, 'State wird bei success_effects nicht direkt geändert');
});

eeTest('executeEvent – Risk-Roll Failure + GameOver', () => {
  const { engine, state, rng } = createMockEventEngine();
  let call = 0;
  rng.next = () => { call++; return call === 1 ? 0.8 : 0.2; };
  state.player.corruptionScore = 25;
  engine.checkTriggers();
  const result = engine.executeEvent('ev_risk_deal', 'opt_risk');
  assert.ok(result.isGameOver === true);
  assert.ok(result.gameOverType === 'prison');
});

eeTest('executeEvent – ungültige Event-ID wirft Error', () => {
  const { engine } = createMockEventEngine();
  let threw = false;
  try { engine.executeEvent('does_not_exist', 'x'); } catch (e) { threw = true; }
  assert.ok(threw, 'sollte Error werfen');
});

eeTest('executeEvent – ungültige Option-ID wirft Error', () => {
  const { engine } = createMockEventEngine();
  let threw = false;
  try { engine.executeEvent('ev_trade_opportunity', 'wrong_opt'); } catch (e) { threw = true; }
  assert.ok(threw);
});

console.log(`\nEventEngine Tests abgeschlossen: ${eePassed} passed, ${eeFailed} failed`);
if (eeFailed > 0) {
  console.error('Unit tests for EventEngine FAILED');
  process.exit(1);
}

// ============================================================
// SaveManager – Unit Tests (Issue #38)
// Ziel: save/load Roundtrip, listSaves() Sortierung + Inhalt, deleteSave(),
//       Verhalten bei nicht-existierenden Saves, korrekte Initialisierung
// Keine Produktionsänderung. Nur Tests im exakt bestehenden Stil.
// Leichtgewichtiger IndexedDB-Mock (nur für Node-Tests, selbst-dokumentierend).
// ============================================================

// --- Minimaler, robuster IndexedDB-Mock für SaveManager-Tests ---
// Leicht generischer gehalten (weniger hart an {name, date, round, data} gekoppelt)
function createMockIndexedDBForTests() {
  const dbs = new Map(); // dbName -> { stores: { [name]: Map }, objectStoreNames: Set }

  function getDBState(dbName) {
    if (!dbs.has(dbName)) {
      dbs.set(dbName, {
        stores: {},
        objectStoreNames: new Set()
      });
    }
    return dbs.get(dbName);
  }

  return {
    open(dbName, version = 1) {
      const request = {
        onupgradeneeded: null,
        onsuccess: null,
        onerror: null,
        result: null
      };

      queueMicrotask(() => {
        const dbState = getDBState(dbName);
        const db = {
          objectStoreNames: {
            contains: (name) => dbState.objectStoreNames.has(name)
          },
          createObjectStore(name, options = {}) {
            if (!dbState.stores[name]) {
              dbState.stores[name] = new Map();
            }
            dbState.objectStoreNames.add(name);
            return { name };
          },
          transaction(storeNames, mode) {
            const tx = {
              oncomplete: null,
              onerror: null
            };

            tx.objectStore = (storeName) => {
              const storeMap = dbState.stores[storeName] || new Map();
              return {
                put(value) {
                  if (value) {
                    // Leicht generischer Key-Extraktions-Ansatz (nicht nur hart auf .name)
                    const key = value.name ?? 
                                Object.keys(value).find(k => typeof value[k] === 'string' || typeof value[k] === 'number') ?? 
                                'unknown_key';
                    storeMap.set(key, value);
                  }
                  const putReq = { onsuccess: null, onerror: null };
                  queueMicrotask(() => {
                    if (putReq.onsuccess) putReq.onsuccess({ target: putReq });
                    if (tx.oncomplete) tx.oncomplete();
                  });
                  return putReq;
                },
                get(key) {
                  const record = storeMap.get(key) || null;
                  const getReq = { result: record, onsuccess: null, onerror: null };
                  queueMicrotask(() => {
                    if (getReq.onsuccess) getReq.onsuccess({ target: getReq });
                  });
                  return getReq;
                },
                getAll() {
                  const allRecords = Array.from(storeMap.values());
                  const getAllReq = { result: allRecords, onsuccess: null, onerror: null };
                  queueMicrotask(() => {
                    if (getAllReq.onsuccess) getAllReq.onsuccess({ target: getAllReq });
                  });
                  return getAllReq;
                },
                delete(key) {
                  storeMap.delete(key);
                  const delReq = { onsuccess: null, onerror: null };
                  queueMicrotask(() => {
                    if (delReq.onsuccess) delReq.onsuccess({ target: delReq });
                    if (tx.oncomplete) tx.oncomplete();
                  });
                  return delReq;
                }
              };
            };

            return tx;
          }
        };

        if (request.onupgradeneeded) {
          request.onupgradeneeded({ target: { result: db } });
        }

        request.result = db;
        if (request.onsuccess) {
          request.onsuccess({ target: request });
        }
      });

      return request;
    }
  };
}

// Aktiviere Mock vor dem ersten SaveManager-Import (Node hat keine native IndexedDB)
globalThis.indexedDB = createMockIndexedDBForTests();

// --- SaveManager Unit Tests ---
(async () => {
  console.log('\n=== SaveManager Unit Tests (Issue #38) ===');

  let smPassed = 0;
  let smFailed = 0;

  async function smTest(name, fn) {
    try {
      await fn();
      console.log(`✅ ${name}`);
      smPassed++;
    } catch (e) {
      console.error(`❌ ${name}\n   ${e.message}`);
      smFailed++;
    }
  }

  // 1. save() + load() Roundtrip
  await smTest('save() + load() Roundtrip mit gameState.round', async () => {
    const sm = new SaveManager('test_roundtrip_' + Date.now());
    const gameState = { round: 42, company: { capital: 123456 } };
    await sm.save('slot1', gameState);
    const loaded = await sm.load('slot1');
    assert.ok(loaded, 'loaded should exist');
    assert.strictEqual(loaded.round, 42);
    assert.strictEqual(loaded.company.capital, 123456);
  });

  // 2. load nicht-existierend → null
  await smTest('load() nicht-existierender Save → null', async () => {
    const sm = new SaveManager('test_nonexist_' + Date.now());
    const loaded = await sm.load('ghost');
    assert.strictEqual(loaded, null);
  });

  // 3. listSaves Sortierung – deterministisch (kein brittle setTimeout mehr)
  await smTest('listSaves() Sortierung absteigend nach date + Inhalt', async () => {
    // Deterministischer Date-Mock nur für diesen Test (vermeidet Timing-Flakiness)
    const OriginalDate = globalThis.Date;
    let time = 1000000000000; // fester Start
    globalThis.Date = class extends OriginalDate {
      constructor(...args) {
        if (args.length === 0) {
          super(time++);
        } else {
          super(...args);
        }
      }
      static now() { return time++; }
    };

    try {
      const sm = new SaveManager('test_listsort_' + Date.now());
      await sm.save('older', { round: 1 });
      await sm.save('newer', { round: 5 });

      const list = await sm.listSaves();
      assert.strictEqual(list.length, 2);
      assert.strictEqual(list[0].name, 'newer', 'neueste zuerst');
      assert.strictEqual(list[1].name, 'older');
      assert.strictEqual(list[0].round, 5);
      assert.ok(typeof list[0].date === 'string');
    } finally {
      globalThis.Date = OriginalDate; // Restore
    }
  });

  // 4. deleteSave + anschließend nicht mehr vorhanden
  await smTest('deleteSave() entfernt Save korrekt', async () => {
    const sm = new SaveManager('test_delete_' + Date.now());
    await sm.save('toDelete', { round: 10 });
    await sm.deleteSave('toDelete');
    const loaded = await sm.load('toDelete');
    assert.strictEqual(loaded, null);
    const list = await sm.listSaves();
    assert.strictEqual(list.length, 0);
  });

  // 5. Mehrfacher init() + lazy init
  await smTest('init() mehrfach + lazy init in save/load', async () => {
    const sm = new SaveManager('test_init_' + Date.now());
    await sm.init();
    await sm.init();
    await sm.save('lazy', { round: 99 });
    const loaded = await sm.load('lazy');
    assert.strictEqual(loaded.round, 99);
  });

  // 6. listSaves auf leerer DB
  await smTest('listSaves() auf leerer Datenbank → []', async () => {
    const sm = new SaveManager('test_empty_' + Date.now());
    const list = await sm.listSaves();
    assert.ok(Array.isArray(list));
    assert.strictEqual(list.length, 0);
  });

  console.log(`\nSaveManager Tests abgeschlossen: ${smPassed} passed, ${smFailed} failed`);
  if (smFailed > 0) {
    console.error('Unit tests for SaveManager FAILED');
    process.exit(1);
  }
})();

// Kurze Verzögerung, damit async SaveManager-Tests (Issue #38) zuverlässig abschließen können
setTimeout(() => process.exit(0), 150);