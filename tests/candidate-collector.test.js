/**
 * Unit-Tests für CandidateCollector (Issue #103).
 * Hohe Testabdeckung für alle Akzeptanzkriterien:
 * - Verschiedene State-Kombinationen
 * - Edge-Cases (leerer State, fehlende Funktionen, Deduplizierung)
 * - API-Konformität (addFrom*, getUnique*)
 */
import { CandidateCollector } from '../src/events/CandidateCollector.js';

// Mock für EventRegistry mit minimalen Indizes
global.EventRegistryMock = class {
  constructor() {
    this._events = new Map();
    this._rivalEvents = [];
    this._storyTags = new Map();
    this._planetEvents = new Map();
    this._thresholdEvents = {
      corruption: [], audit: [], board: [], blackmarket: [], affairs: []
    };
  }

  getById(id) { return this._events.get(id); }

  getRivalEvents() { return this._rivalEvents.map(id => this._events.get(id)).filter(Boolean); }

  getEventsWithStoryTag(tag) {
    const ids = this._storyTags.get(tag) || [];
    return ids.map(id => this._events.get(id)).filter(Boolean);
  }

  getEventsByPlanetId(pid) {
    const ids = this._planetEvents.get(pid) || [];
    return ids.map(id => this._events.get(id)).filter(Boolean);
  }

  getEventsByCorruptionScoreMin(min) { return this._thresholdEvents.corruption.filter(e => (e.trigger_conditions?.corruption_score_min || 0) <= min); }
  getEventsByAuditRiskMin(min) { return this._thresholdEvents.audit.filter(e => (e.trigger_conditions?.audit_risk_min || 0) <= min); }
  getEventsByBoardConfidenceMax(max) { return this._thresholdEvents.board.filter(e => (e.trigger_conditions?.board_confidence_max || 999) >= max); }
  getEventsByBlackmarketRoundsMin(min) { return this._thresholdEvents.blackmarket.filter(e => (e.trigger_conditions?.blackmarket_rounds_consecutive_min || 0) <= min); }
  getEventsByActiveAffairsMin(min) { return this._thresholdEvents.affairs.filter(e => (e.trigger_conditions?.active_affairs_count_min || 0) <= min); }

  // Test-Helper zum Befüllen
  _addEvent(event) {
    this._events.set(event.id, event);
    const conds = event.trigger_conditions || {};
    if (conds.rival_exists) this._rivalEvents.push(event.id);
    if (conds.story_tag_exists) {
      const tag = conds.story_tag_exists;
      if (!this._storyTags.has(tag)) this._storyTags.set(tag, []);
      this._storyTags.get(tag).push(event.id);
    }
    if (conds.planet_id) {
      const pid = conds.planet_id;
      if (!this._planetEvents.has(pid)) this._planetEvents.set(pid, []);
      this._planetEvents.get(pid).push(event.id);
    }
    if (conds.corruption_score_min != null) this._thresholdEvents.corruption.push(event);
    if (conds.audit_risk_min != null) this._thresholdEvents.audit.push(event);
    if (conds.board_confidence_max != null) this._thresholdEvents.board.push(event);
    if (conds.blackmarket_rounds_consecutive_min != null) this._thresholdEvents.blackmarket.push(event);
    if (conds.active_affairs_count_min != null) this._thresholdEvents.affairs.push(event);
  }
};

global.createMockState = (overrides = {}) => ({
  storyTags: [],
  blackmarketMetrics: { dealsPerFaction: {}, consecutiveDeals: 0 },
  company: { auditRisk: 10, boardConfidence: 0 },
  player: { corruptionScore: 0 },
  getActiveAffairsCount: () => 0,
  tradeRoutes: [],
  ...overrides
});

describe('CandidateCollector (Issue #103)', () => {
  let registry;
  let state;
  let collector;

  beforeEach(() => {
    registry = new global.EventRegistryMock();
    state = global.createMockState();
    collector = new CandidateCollector(registry, state);
  });

  it('sollte bei leerem State keine Candidates zurückgeben', () => {
    const events = collector.getUniqueEvents();
    expect(events).toEqual([]);
    expect(collector.getUniqueEventIds()).toEqual([]);
  });

  it('sollte Rival-Events korrekt sammeln', () => {
    registry._addEvent({ id: 'r1', trigger_conditions: { rival_exists: true } });
    registry._addEvent({ id: 'r2', trigger_conditions: { rival_exists: true } });

    collector.addFromRivals();
    expect(collector.getUniqueEventIds()).toEqual(['r1', 'r2']);
  });

  it('sollte Story-Tag Events sammeln', () => {
    registry._addEvent({ id: 's1', trigger_conditions: { story_tag_exists: 'yakuza' } });
    state.storyTags = ['yakuza'];

    collector.addFromStoryTags();
    expect(collector.getUniqueEventIds()).toEqual(['s1']);
  });

  it('sollte Planet-spezifische Events sammeln', () => {
    registry._addEvent({ id: 'p1', trigger_conditions: { planet_id: 'mars' } });
    registry._addEvent({ id: 'p2', trigger_conditions: { planet_id: 'earth' } });

    collector.addFromPlanetIds(new Set(['mars', 'earth']));
    expect(collector.getUniqueEventIds().sort()).toEqual(['p1', 'p2']);
  });

  it('sollte Threshold-Events (mehrere Indizes) korrekt sammeln', () => {
    registry._addEvent({ id: 'c1', trigger_conditions: { corruption_score_min: 20 } });
    registry._addEvent({ id: 'a1', trigger_conditions: { audit_risk_min: 15 } });
    state.player.corruptionScore = 25;
    state.company.auditRisk = 20;

    collector.addFromThresholds();
    const ids = collector.getUniqueEventIds();
    expect(ids).toContain('c1');
    expect(ids).toContain('a1');
  });

  it('sollte Deduplizierung bei überlappenden Indizes korrekt handhaben', () => {
    registry._addEvent({ id: 'dup', trigger_conditions: { rival_exists: true, corruption_score_min: 10 } });
    state.player.corruptionScore = 15;

    collector.addFromRivals();
    collector.addFromThresholds();

    expect(collector.getUniqueEventIds()).toEqual(['dup']);
  });

  it('sollte getActiveAffairsCount Fallback auf 0 nutzen wenn Funktion fehlt', () => {
    const stateNoFn = global.createMockState({ getActiveAffairsCount: undefined });
    const collector2 = new CandidateCollector(registry, stateNoFn);
    registry._addEvent({ id: 'aff', trigger_conditions: { active_affairs_count_min: 1 } });

    collector2.addFromThresholds();
    expect(collector2.getUniqueEventIds()).toEqual([]); // da count=0 < 1
  });

  it('sollte reset() korrekt funktionieren', () => {
    registry._addEvent({ id: 'r1', trigger_conditions: { rival_exists: true } });
    collector.addFromRivals();
    expect(collector.getUniqueEventIds().length).toBe(1);

    collector.reset();
    expect(collector.getUniqueEventIds()).toEqual([]);
  });

  it('sollte isDirty() als Placeholder immer true liefern (zukünftige Erweiterung)', () => {
    expect(collector.isDirty()).toBe(true);
  });
});
