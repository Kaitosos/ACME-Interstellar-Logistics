// tests/event-fixtures.test.js
// Tests für den erweiterten Mock-Event-Generator (Issue #68)

import assert from 'node:assert/strict';
import { createTestRunner } from './test-helpers.js';
import { generateMockEvents } from './event-fixtures.js';

export async function runTests() {
  const t = createTestRunner('EventFixtures');

  console.log('\n=== Event Fixtures Generator Tests ===');

  t.test('generateMockEvents(0) liefert leeres Array', () => {
    const events = generateMockEvents(0);
    assert.ok(Array.isArray(events));
    assert.strictEqual(events.length, 0);
  });

  t.test('generateMockEvents(1) liefert genau ein valides Event', () => {
    const events = generateMockEvents(1, { seed: 42 });
    assert.strictEqual(events.length, 1);

    const event = events[0];
    assert.ok(event.id);
    assert.ok(event.title);
    assert.ok(event.flavor_text);
    assert.ok(event.category);
    assert.ok(event.trigger_conditions);
    assert.ok(event.trigger_conditions.planet_id);
    assert.ok(Array.isArray(event.options));
    assert.ok(event.options.length >= 2);
  });

  t.test('Gleicher Seed erzeugt identische Event-Sequenz (Determinismus)', () => {
    const eventsA = generateMockEvents(10, { seed: 12345 });
    const eventsB = generateMockEvents(10, { seed: 12345 });

    assert.strictEqual(eventsA.length, eventsB.length);
    assert.deepStrictEqual(eventsA, eventsB);
  });

  t.test('Unterschiedliche Seeds erzeugen unterschiedliche Events', () => {
    const eventsA = generateMockEvents(5, { seed: 111 });
    const eventsB = generateMockEvents(5, { seed: 222 });

    // Mindestens eines der Events sollte unterschiedlich sein
    const areDifferent = JSON.stringify(eventsA) !== JSON.stringify(eventsB);
    assert.ok(areDifferent, 'Events mit unterschiedlichen Seeds sollten sich unterscheiden');
  });

  t.test('Jedes Event hat eine gültige Struktur', () => {
    const events = generateMockEvents(20, { seed: 999 });

    for (const event of events) {
      assert.ok(typeof event.id === 'string' && event.id.length > 0);
      assert.ok(typeof event.title === 'string' && event.title.length > 0);
      assert.ok(typeof event.flavor_text === 'string' && event.flavor_text.length > 0);
      assert.ok(['risk', 'trade', 'political'].includes(event.category));
      assert.ok(event.trigger_conditions && typeof event.trigger_conditions.planet_id === 'string');
      assert.ok(Array.isArray(event.options) && event.options.length >= 2);

      // Jede Option sollte eine id haben
      for (const opt of event.options) {
        assert.ok(opt.id && typeof opt.id === 'string');
      }
    }
  });

  t.test('Mindestens ein Event mit risk_roll wird erzeugt', () => {
    const events = generateMockEvents(30, { seed: 777 });
    const hasRiskRoll = events.some(e =>
      e.options.some(opt => opt.risk_roll && typeof opt.risk_roll.success_chance === 'number')
    );
    assert.ok(hasRiskRoll, 'Es sollte mindestens ein Event mit risk_roll existieren');
  });

  t.test('Verschiedene Condition-Typen werden erzeugt', () => {
    const events = generateMockEvents(50, { seed: 888 });

    const hasCorruption = events.some(e => 'corruption_score_min' in e.trigger_conditions);
    const hasStory = events.some(e => 'story_tag_exists' in e.trigger_conditions);
    const hasBlackmarket = events.some(e => 'blackmarket_deals_with_faction_min' in e.trigger_conditions);

    assert.ok(hasCorruption, 'Es sollte Events mit corruption_score_min geben');
    assert.ok(hasStory, 'Es sollte Events mit story_tag_exists geben');
    assert.ok(hasBlackmarket, 'Es sollte Events mit blackmarket_deals_with_faction_min geben');
  });

  t.test('Performance: generateMockEvents(50000) läuft in akzeptabler Zeit', () => {
    const start = performance.now();
    const events = generateMockEvents(50000, { seed: 42 });
    const duration = performance.now() - start;

    assert.strictEqual(events.length, 50000);
    // Sollte deutlich unter 1 Sekunde liegen auf moderner Hardware
    assert.ok(duration < 1500, `Generierung von 50.000 Events dauerte ${duration.toFixed(1)}ms (zu langsam)`);
  });

  return t.summary();
}
