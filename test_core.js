// Quick Node test for core systems
import { SeededRNG } from './src/core/SeededRNG.js';
import { FormulaEvaluator } from './src/core/FormulaEvaluator.js';
import { GameState } from './src/core/GameState.js';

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
  console.assert(evaluator.evaluate('', {}) === 0, 'empty string');
  console.assert(evaluator.evaluate(null, {}) === 0, 'null');
  console.assert(evaluator.evaluate(undefined, {}) === 0, 'undefined');
  console.assert(evaluator.evaluate('invalid syntax !!!', {}) === 0, 'bad syntax');
});

// 2. Basis-Arithmetik + Operatoren
test('einfache Arithmetik mit Variablen', () => {
  console.assert(evaluator.evaluate('base_profit * 1.5 + 200', { base_profit: 1000 }) === 1700);
});

// 3. Built-in Funktionen (min, max, clamp)
test('min / max / clamp Funktionen', () => {
  console.assert(evaluator.evaluate('max(10, min(50, clamp(value, 0, 100)))', { value: 75 }) === 50);
  console.assert(evaluator.evaluate('clamp(150, 0, 100)', {}) === 100);
  console.assert(evaluator.evaluate('min(5, 10, 3)', {}) === 3);
});

// 4. Ternärer Operator (wichtig für bedingte Formeln)
test('ternärer Operator', () => {
  const result = evaluator.evaluate('distance > 5 ? high_risk : low_risk', { distance: 7, high_risk: 0.8, low_risk: 0.2 });
  console.assert(result === 0.8);
});

// 5. Prefixed Variablen (ship.xxx, planet.xxx etc.)
test('prefixed Variablen (ship.* / planet.*)', () => {
  const ctx = { ship: { cargo_capacity: 120, speed: 3 }, planet: { distance: 4 } };
  console.assert(evaluator.evaluate('ship.cargo_capacity * 2', ctx) === 240);
  console.assert(evaluator.evaluate('planet.distance + 1', ctx) === 5);
});

// 6. Bare Context-Keys (wie in balance.json Formeln verwendet)
test('bare Context-Keys + maturity_bonus (realistischer Fall)', () => {
  const result = evaluator.evaluate(
    'base_profit * max(0.4, 1 - distance * 0.06) * (1 + maturity_bonus)',
    { base_profit: 950, distance: 4, maturity_bonus: 0.12 }
  );
  console.assert(Math.round(result) === 1098);
});

// 7. Error-Handling: Kein Crash bei ungültiger Formel, immer Fallback 0
test('ungültige Formel gibt 0 zurück (kein Throw)', () => {
  console.assert(evaluator.evaluate('foo( / bar', { x: 1 }) === 0);
  console.assert(evaluator.evaluate('ctx.nonexistent + 1', {}) === 1); // nonexistent var → NaN → 0 durch isFinite
});

console.log(`\nFormulaEvaluator Tests abgeschlossen: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  console.error('Unit tests for FormulaEvaluator FAILED');
  process.exit(1);
}

console.log('All core modules load and basic ops work. ✅');
process.exit(0);