// GameState Unit Tests (serialize/deserialize)
// Split from test_core.js during #57 cleanup

import { SeededRNG } from '../src/core/SeededRNG.js';
import assert from 'node:assert/strict';
import { GameState } from '../src/core/GameState.js';
import { createTestRunner } from './test-helpers.js';

const t = createTestRunner('GameState');

// ============================================================
// GameState – Unit Tests (Issue #36)
// Ziel: Roundtrip + RNG-State + komplexe Objekte + Version-Handling + Robustheit bei partiellen Daten
// Wichtig für Save/Load-Stabilität. Keine Produktionsänderung.
// ============================================================
console.log('\n=== GameState Unit Tests (serialize/deserialize) ===');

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

t.test('Roundtrip: initialer State → serialize → deserialize → identische Kernwerte', () => {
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

t.test('RNG-State wird korrekt restored (deterministische Sequenz nach Load)', () => {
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

t.test('Komplexe Objekte (tradeRoutes, npcs, activeAffairs, universe) werden korrekt serialisiert', () => {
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

t.test('Version wird beim Deserialize ignoriert und auf 2 gesetzt', () => {
  const oldSave = {
    seed: 'v1-save',
    rngState: new SeededRNG('v1-save').serialize(),
    round: 5,
    version: 1
  };
  const state = GameState.deserialize(oldSave, testBalance);
  assert.ok(state.version === 2, 'version sollte immer 2 sein');
});

t.test('Deserialize mit wirklich partiellen Daten (fehlende Top-Level-Keys + RNG funktioniert)', () => {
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

t.test('Fehlender rngState führt zu Runtime-Fehler (aktuelles Verhalten)', () => {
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

t.summary();
