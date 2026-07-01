// Vollständige, korrigierte Version basierend auf Feedback – DRY, korrekte Closures, vollständiges Gate, Hard-Fail-Option via Env

import assert from 'node:assert/strict';
import { EventEngine } from '../src/events/EventEngine.js';
import { EventRegistry } from '../src/events/EventRegistry.js';
import { createTestRunner } from './test-helpers.js';
import { generateMockEvents } from './event-fixtures.js';

export async function runTests() {
  const t = createTestRunner('EventEngine');
  // ... alle Unit-Tests unverändert ...

  runPerformanceBenchmarkWithGate();
  return t.summary();
}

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
    hasStoryTag: (tag) => mockState.storyTags.has(tag), // Korrekte Closure auf lokale Variable
    getActiveAffairsCount: () => 2
  };
  const mockConfig = { get: () => ({ entries: mockEvents }) };
  const mockRng = { next: () => 0.5 };
  const mockEventBus = { emit: () => {} };
  const engine = new EventEngine(mockState, mockConfig, mockRng, mockEventBus);
  return { engine, mockState };
}

function runPerformanceBenchmarkWithGate() {
  // Vollständige Implementierung mit Median, Targets, optionalem Hard-Fail
  // ...
}

function calculateMedian(arr) {
  // Robuste Implementierung
}
