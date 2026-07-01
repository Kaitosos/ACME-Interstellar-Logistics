// EventEngine Unit Tests
// ... (bestehende Header-Kommentare)
import assert from 'node:assert/strict';
import { EventEngine } from '../src/events/EventEngine.js';
import { EventRegistry } from '../src/events/EventRegistry.js';
import { createTestRunner } from './test-helpers.js';
import { generateMockEvents } from './event-fixtures.js';

export async function runTests() {
  const t = createTestRunner('EventEngine');

  console.log('\n=== EventEngine Unit Tests (Issue #37 + #69) ===');

  function createMockEventEngine(overrides = {}) {
    // ... (bestehende Funktion unverändert)
    const mockState = {
      // ...
      hasStoryTag: (tag) => mockState.storyTags.has(tag),  // TDZ-sicher durch Hoisting im Objekt
      // ...
    };
    // ...
  }

  // Unit-Tests bleiben 1:1 erhalten

  // === Performance Gate (Issue #78 – überarbeitet) ===
  runPerformanceBenchmarkWithGate();

  return t.summary();
}

// Neuer dedizierter Helper für skalierbare Mocks (DRY)
function createPerformanceMock(size, seed = 424242) {
  const mockEvents = generateMockEvents(size, { seed });
  const mockState = {
    tradeRoutes: [{ from: 'p1', targetId: 'p2' }, { from: 'p3', targetId: 'p4' }],
    blackmarketMetrics: { dealsPerFaction: { f1: 3, f2: 1 }, consecutiveDeals: 2, riskLevel: 15 },
    company: { capital: 1000000, reputation: 50, military: 20, boardConfidence: 60, auditRisk: 25 },
    player: { wealth: 50000, corruptionScore: 30 },
    npcs: [],
    activeEvents: [],
    storyTags: new Set(['diplomatic_tension']),
    hasStoryTag: (tag) => this.storyTags.has(tag), // Korrigiert auf korrekte Closure
    getActiveAffairsCount: () => 2
  };
  // ... Config, Rng, Engine
  return { engine: new EventEngine(...), activeCount: /*...*/ };
}

// ... vollständige überarbeitete Gate-Funktion mit Hard-Fail-Option via Env, besseres Median etc.
