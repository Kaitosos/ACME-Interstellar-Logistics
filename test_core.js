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
process.exit(0);