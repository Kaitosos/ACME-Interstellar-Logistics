// tests/universe-generator.test.js - Regression-Test für Issue #97 (leere Starmap verhindern)
import { UniverseGenerator } from '../src/universe/UniverseGenerator.js';
import { SeededRNG } from '../src/core/SeededRNG.js';
import { createTestRunner } from './test-helpers.js';

const { test, summary } = createTestRunner('UniverseGenerator');

// Vollständiger Mock-Planet (alle relevanten Felder explizit)
const mockPlanetType = {
  id: 'test1',
  name: 'TestPlanet',
  description: 'Test world',
  government_type: 'corp',
  base_influence: 50,
  base_market_size: 60,
  corruption_level: 20,
  stability: 70,
  tax_rate: 0.12,
  has_blackmarket: false,
  flavor_text: {}
};

// Mock minimal config (passend zu ConfigRegistry API)
const mockConfig = {
  get(name) {
    if (name === 'planet_types') return { entries: [mockPlanetType] };
    if (name === 'factions') return { entries: [] };
    if (name === 'government_types') return { entries: [] };
    if (name === 'balance') return { universe_generation: { planet_count_min: 3, planet_count_max: 5 } };
    return { entries: [] };
  }
};

export async function runUniverseTests() {
  test('generate() returns non-empty planets (fixes #97)', () => {
    const rng = new SeededRNG('test-seed-97');
    const gen = new UniverseGenerator(rng, mockConfig, mockConfig.get('balance'));
    const universe = gen.generate();
    
    if (!universe.planets || universe.planets.length === 0) {
      throw new Error('Empty planets array – regression of #97');
    }
    if (universe.planets.length < 3) {
      throw new Error('Fewer planets than min config');
    }
  });

  test('handles missing planet_types gracefully (empty fallback)', () => {
    const rng = new SeededRNG('empty-test');
    const emptyConfig = { get: () => ({entries: []}) };
    const gen = new UniverseGenerator(rng, emptyConfig, {});
    const universe = gen.generate();
    if (!Array.isArray(universe.planets) || universe.planets.length !== 0) {
      throw new Error('Expected empty planets for missing types');
    }
  });

  const result = summary();
  if (result.failed > 0) throw new Error(`${result.failed} Universe tests failed`);
  return result;
}

// Auto-run when loaded directly (Node/browser compat)
if (typeof process !== 'undefined' && process.argv) {
  runUniverseTests().catch(console.error);
}
