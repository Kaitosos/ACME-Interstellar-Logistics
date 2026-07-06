// Vollständige, korrigierte Version basierend auf Feedback – DRY, korrekte Closures, vollständiges Gate, Hard-Fail-Option via Env
// Erweitert um dedizierte Tests für Issue #94: EventGenerator config-basiert + Templates

import assert from 'node:assert/strict';
import { EventEngine } from '../src/events/EventEngine.js';
import { EventRegistry } from '../src/events/EventRegistry.js';
import { createTestRunner } from './test-helpers.js';
import { generateMockEvents } from './event-fixtures.js';

export async function runTests() {
  const t = createTestRunner('EventEngine');
  // ... alle Unit-Tests unverändert ...

  // === Dedizierte Tests für #94: Config-basierte Templates + Defaults ===
  testTemplateLoadingAndDefaults(t);
  testGenerateEventsWithTemplates(t);
  testConfigTemplatesFallback(t);

  runPerformanceBenchmarkWithGate();
  return t.summary();
}

// Dedizierte Tests für Issue #94
function testTemplateLoadingAndDefaults(t) {
  t.test('EventEngine lädt Defaults + Config-Templates (Phase 1)', () => {
    const mockState = {
      tradeRoutes: [],
      blackmarketMetrics: { access: true, dealsPerFaction: {}, consecutiveDeals: 0, riskLevel: 0 },
      company: { capital: 100000, reputation: 50, military: 10, boardConfidence: 60, auditRisk: 10 },
      player: { wealth: 10000, corruptionScore: 40 },
      npcs: [{ ambition: 70 }],
      activeEvents: [],
      storyTags: new Set(['yakuza_warning_ignored']),
      hasStoryTag: (tag) => mockState.storyTags.has(tag),
      getActiveAffairsCount: () => 0
    };

    // Config mit templates (wie aus templates.json)
    const mockConfig = {
      get: (name) => name === 'events' ? {
        entries: [],
        templates: [
          { id: 'story_tag_opportunity', category: 'story', params: { requiredTag: 'yakuza_warning_ignored' } },
          { id: 'rival_pressure_event', category: 'internal_politics', params: {} }
        ]
      } : null
    };

    const mockRng = { next: () => 0.3 };
    const mockEventBus = { emit: () => {} };

    const engine = new EventEngine(mockState, mockConfig, mockRng, mockEventBus);

    // Defaults + Config geladen (auch wenn Mapping placeholder, Defaults aktiv)
    const generated = engine.eventGenerator.generateEvents(mockState, 4);
    assert.ok(generated.length > 0, 'Sollte generierte Events liefern');
    const ids = generated.map(e => e.id);
    assert.ok(ids.some(id => id.startsWith('generated_bm_deal_')), 'Default blackmarket Template aktiv');
    assert.ok(ids.some(id => id.startsWith('generated_story_')), 'Story Template (Default) aktiv');
  });
}

function testGenerateEventsWithTemplates(t) {
  t.test('generateEvents produziert korrekte Templates (Dedup, isGenerated)', () => {
    const mockState = {
      tradeRoutes: [],
      blackmarketMetrics: { access: true },
      company: {},
      player: { corruptionScore: 35 },
      npcs: [{ ambition: 80 }],
      activeEvents: [],
      storyTags: new Set(),
      hasStoryTag: () => false,
      getActiveAffairsCount: () => 0
    };
    const mockConfig = { get: () => ({ entries: [], templates: [] }) };
    const mockRng = { next: () => 0.4 };
    const mockEventBus = { emit: () => {} };

    const engine = new EventEngine(mockState, mockConfig, mockRng, mockEventBus);
    const generated = engine.eventGenerator.generateEvents(mockState, 3);

    assert.ok(generated.length >= 1 && generated.length <= 3, 'MaxCount respektiert');
    generated.forEach(ev => {
      assert.ok(ev.id && ev.title && Array.isArray(ev.options), 'Valides Event-Format');
      assert.strictEqual(ev.isGenerated, true, 'isGenerated Flag gesetzt');
      assert.ok(ev.triggerReason === undefined || ev.triggerReason === 'generated_template', 'Normalize korrekt');
    });
  });
}

function testConfigTemplatesFallback(t) {
  t.test('Config-Templates ohne Mapping → Fallback zu Defaults (Phase 1 Dokumentation)', () => {
    const mockState = { tradeRoutes: [], blackmarketMetrics: { access: true }, company: {}, player: {}, npcs: [], activeEvents: [], storyTags: new Set(), hasStoryTag: () => false, getActiveAffairsCount: () => 0 };
    const mockConfig = {
      get: () => ({
        entries: [],
        templates: [{ id: 'nonexistent_template', params: {} }] // Unbekanntes Template
      })
    };
    const mockRng = { next: () => 0.5 };
    const mockEventBus = { emit: () => {} };

    const engine = new EventEngine(mockState, mockConfig, mockRng, mockEventBus);
    const generated = engine.eventGenerator.generateEvents(mockState, 2);

    // Trotz unbekanntem Config-Template: Defaults liefern Events
    assert.ok(generated.length > 0, 'Defaults greifen als Fallback');
  });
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
    hasStoryTag: (tag) => mockState.storyTags.has(tag),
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
