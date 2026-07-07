/**
 * Comprehensive tests for EventGenerator template engine (Issue #108).
 * Includes unit tests for generateFromTemplate + integration-style tests
 * that simulate the full load + generate flow used by EventEngine.
 */
import { EventGenerator } from '../src/events/EventGenerator.js';

// Simple deterministic RNG for reproducible tests
function createMockRng(sequence = [0.3, 0.7, 0.1, 0.9]) {
  let i = 0;
  return {
    next: () => {
      const val = sequence[i % sequence.length];
      i++;
      return val;
    }
  };
}

function createMockState(overrides = {}) {
  return {
    blackmarketMetrics: { access: true },
    hasStoryTag: (tag) => tag === 'yakuza_warning_ignored',
    player: { corruptionScore: 45 },
    company: { capital: 100000 },
    ...overrides
  };
}

describe('EventGenerator – Template Engine (Issue #108)', () => {
  let generator;
  let rng;
  let state;

  beforeEach(() => {
    rng = createMockRng();
    state = createMockState();
    generator = new EventGenerator(rng);
  });

  describe('generateFromTemplate – core functionality', () => {
    it('should generate a valid event with variable replacement (legacy min/max)', () => {
      const def = {
        id: 'test_legacy',
        params: { dealValue: { min: 5000, max: 15000 } },
        title: 'Deal {{dealValue}} Cr',
        flavorText: 'Value is {{dealValue}}',
        options: [{ id: 'accept', label: 'Take', effects: {} }]
      };

      const event = generator.generateFromTemplate(def, state, rng);

      expect(event).not.toBeNull();
      expect(event.id).toMatch(/^test_legacy_/);
      expect(event.title).toContain('Cr');
      expect(event.flavorText).toContain('Value is');
      expect(event.options).toHaveLength(1);
      expect(event.isGenerated).toBe(true);
    });

    it('should support explicit {type: "random"} params', () => {
      const def = {
        id: 'test_random',
        params: { amount: { type: 'random', min: 100, max: 200 } },
        title: 'Amount: {{amount}}'
      };
      const event = generator.generateFromTemplate(def, state, rng);
      expect(event.title).toMatch(/Amount: \d+/);
    });

    it('should support {type: "random_from"} and pick a value', () => {
      const def = {
        id: 'test_random_from',
        params: {
          faction: { type: 'random_from', values: ['yakuza', 'corp', 'merchants'] }
        },
        title: 'Offer from {{faction}}'
      };
      const event = generator.generateFromTemplate(def, state, rng);
      expect(event.title).toMatch(/Offer from (yakuza|corp|merchants)/);
    });

    it('should safely handle empty random_from array (values: []) without leaking object', () => {
      const def = {
        id: 'test_empty_random_from',
        params: {
          faction: { type: 'random_from', values: [] }
        },
        title: 'Faction: {{faction}}'
      };
      const event = generator.generateFromTemplate(def, state, rng);

      expect(event).not.toBeNull();
      // Should not contain the object stringified
      expect(event.title).not.toContain('random_from');
      expect(event.title).toBe('Faction: '); // falls back to empty
    });

    it('should support {type: "state"} param and read from state', () => {
      const def = {
        id: 'test_state',
        params: {
          currentCorruption: { type: 'state', path: 'player.corruptionScore' }
        },
        title: 'Corruption level: {{currentCorruption}}'
      };
      const event = generator.generateFromTemplate(def, state, rng);
      expect(event.title).toBe('Corruption level: 45');
    });

    it('should return null when condition blackmarketAccess is not met', () => {
      const restrictedState = createMockState({ blackmarketMetrics: { access: false } });
      const def = {
        id: 'test_condition_bm',
        conditions: { blackmarketAccess: true },
        title: 'Secret Deal'
      };
      const event = generator.generateFromTemplate(def, restrictedState, rng);
      expect(event).toBeNull();
    });

    it('should treat conditions: { blackmarketAccess: false } as no restriction (pass-through)', () => {
      const def = {
        id: 'test_condition_false',
        conditions: { blackmarketAccess: false },
        title: 'Always allowed'
      };
      const event = generator.generateFromTemplate(def, state, rng);
      expect(event).not.toBeNull();
      expect(event.title).toBe('Always allowed');
    });

    it('should return null when storyTag condition is not met', () => {
      const def = {
        id: 'test_condition_story',
        conditions: { storyTag: 'nonexistent_tag' },
        title: 'Secret Story'
      };
      const event = generator.generateFromTemplate(def, state, rng);
      expect(event).toBeNull();
    });

    it('should interpolate variables into option labels and descriptions', () => {
      const def = {
        id: 'test_option_interp',
        params: { bonus: 5000 },
        title: 'Test',
        options: [{
          id: 'accept',
          label: 'Take +{{bonus}}',
          description: 'You gain {{bonus}} credits'
        }]
      };
      const event = generator.generateFromTemplate(def, state, rng);
      expect(event.options[0].label).toBe('Take +5000');
      expect(event.options[0].description).toBe('You gain 5000 credits');
    });

    it('should handle missing variables gracefully (empty string)', () => {
      const def = {
        id: 'test_missing_var',
        title: 'Hello {{unknownVar}}'
      };
      const event = generator.generateFromTemplate(def, state, rng);
      expect(event.title).toBe('Hello ');
    });
  });

  describe('Integration-style: loadTemplatesFromConfig + generateEvents', () => {
    it('should load multiple templates and generate valid events', () => {
      const templates = [
        {
          id: 'integration_blackmarket',
          params: { dealValue: { type: 'random', min: 1000, max: 2000 } },
          conditions: { blackmarketAccess: true },
          title: 'BM Deal {{dealValue}}',
          options: [{ id: 'a', label: 'Accept' }]
        },
        {
          id: 'integration_faction',
          params: {
            faction: { type: 'random_from', values: ['yakuza', 'red_dragon'] }
          },
          title: 'Faction {{faction}}',
          options: [{ id: 'a', label: 'Accept' }]
        }
      ];

      generator.loadTemplatesFromConfig(templates);
      const events = generator.generateEvents(state, 5);

      expect(events.length).toBeGreaterThanOrEqual(2);
      expect(events.every(e => e.id && e.title && Array.isArray(e.options))).toBe(true);
      // Check that interpolation happened
      const bmEvent = events.find(e => e.title.includes('BM Deal'));
      expect(bmEvent).toBeDefined();
      expect(bmEvent.title).toMatch(/BM Deal \d+/);
    });

    it('should respect conditions across loaded templates', () => {
      const templates = [
        {
          id: 'cond_test',
          conditions: { blackmarketAccess: true },
          title: 'Should appear'
        },
        {
          id: 'cond_test_blocked',
          conditions: { blackmarketAccess: false },
          title: 'Should not appear'
        }
      ];

      generator.loadTemplatesFromConfig(templates);
      const events = generator.generateEvents(state, 10);

      expect(events.some(e => e.title === 'Should appear')).toBe(true);
      expect(events.some(e => e.title === 'Should not appear')).toBe(false);
    });
  });

  describe('generateEvents respects maxCount and existing templates', () => {
    it('should never exceed maxCount', () => {
      const templates = Array.from({ length: 10 }, (_, i) => ({
        id: `many_${i}`,
        title: `Event ${i}`
      }));
      generator.loadTemplatesFromConfig(templates);
      const events = generator.generateEvents(state, 3);
      expect(events.length).toBeLessThanOrEqual(3);
    });
  });
});

/**
 * Neue Tests für Issue #109: Config-Integration, hochwertige Beispiel-Templates
 * und robuste Validierung in loadTemplatesFromConfig.
 * Deckt Unit + Integration ab (auch wenn über ursprünglichen Scope hinaus).
 */
describe('EventGenerator – #109 Config-Integration & Beispiel-Templates', () => {
  let generator;
  let rng;
  let state;

  beforeEach(() => {
    rng = createMockRng([0.4, 0.6, 0.2]);
    state = createMockState();
    generator = new EventGenerator(rng);
  });

  it('should warn on invalid defs (no id) but continue with valid ones (defensive validation #109)', () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

    const mixedDefs = [
      { id: 'valid_one', title: 'Valid Template', options: [{ id: 'ok', label: 'OK' }] },
      { /* missing id – should warn and skip */ },
      { id: 'another_valid', flavorText: 'Only flavor', options: [] }
    ];

    generator.loadTemplatesFromConfig(mixedDefs);
    const events = generator.generateEvents(state, 10);

    expect(events.length).toBeGreaterThanOrEqual(2);
    expect(events.some(e => e.title === 'Valid Template')).toBe(true);
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('Template ohne id übersprungen'));

    warnSpy.mockRestore();
  });

  it('should correctly load and generate the new high-quality #109 templates (planet_anomaly_scan + board_audit_pressure)', () => {
    const newHighQualityTemplates = [
      {
        id: 'planet_anomaly_scan',
        category: 'exploration',
        params: {
          anomalyType: { type: 'random_from', values: ['ancient_ruins', 'exotic_minerals', 'hostile_fauna', 'derelict_ship'] },
          reward: { type: 'random', min: 4500, max: 12500 }
        },
        conditions: {},
        title: 'Planetare Anomalie entdeckt: {{anomalyType}}',
        flavorText: 'Deine Sensoren schlagen bei {{anomalyType}} an.',
        options: [
          { id: 'investigate', label: 'Gründlich untersuchen', description: 'Erwarteter Ertrag: {{reward}} Cr.', effects: { company_capital: -2500, company_reputation: 5 } },
          { id: 'quick_scan', label: 'Schnellen Scan', description: 'Moderater Ertrag.', effects: { company_capital: 3200 } },
          { id: 'ignore', label: 'Ignorieren', effects: { board_confidence: 3 } }
        ]
      },
      {
        id: 'board_audit_pressure',
        category: 'internal_politics',
        params: { pressure: { type: 'random', min: 8, max: 22 } },
        conditions: {},
        title: 'Vorstand fordert Rechenschaft',
        flavorText: 'Der Vorstand will Ergebnisse sehen.',
        options: [
          { id: 'cooperate', label: 'Voll kooperieren', effects: { corruption_score: -4, board_confidence: 6 } },
          { id: 'deflect', label: 'Abwiegeln', effects: { audit_risk: 12, board_confidence: -3 } }
        ]
      }
    ];

    generator.loadTemplatesFromConfig(newHighQualityTemplates);
    const events = generator.generateEvents(state, 6);

    // planet_anomaly_scan
    const anomalyEvent = events.find(e => e.id.startsWith('planet_anomaly_scan_'));
    expect(anomalyEvent).toBeDefined();
    expect(anomalyEvent.category).toBe('exploration');
    expect(anomalyEvent.isGenerated).toBe(true);
    expect(anomalyEvent.options.length).toBe(3);
    expect(anomalyEvent.title).toMatch(/Planetare Anomalie entdeckt: (ancient_ruins|exotic_minerals|hostile_fauna|derelict_ship)/);

    // board_audit_pressure
    const auditEvent = events.find(e => e.id.startsWith('board_audit_pressure_'));
    expect(auditEvent).toBeDefined();
    expect(auditEvent.category).toBe('internal_politics');
    expect(auditEvent.options.length).toBeGreaterThanOrEqual(2);
    expect(auditEvent.title).toBe('Vorstand fordert Rechenschaft');
  });

  it('Integration: New #109 templates participate correctly in full generateEvents flow alongside existing ones', () => {
    const realisticConfigTemplates = [
      { id: 'blackmarket_dynamic_deal', conditions: { blackmarketAccess: true }, title: 'BM Deal', options: [{ id: 'a', label: 'Accept' }] },
      { id: 'planet_anomaly_scan', title: 'Anomaly', options: [{ id: 'scan', label: 'Scan' }] },
      { id: 'board_audit_pressure', title: 'Audit Pressure', options: [{ id: 'coop', label: 'Cooperate' }] }
    ];

    generator.loadTemplatesFromConfig(realisticConfigTemplates);
    const events = generator.generateEvents(state, 5);

    expect(events.length).toBeGreaterThanOrEqual(2);
    expect(events.some(e => e.id.startsWith('planet_anomaly_scan_'))).toBe(true);
    expect(events.some(e => e.id.startsWith('board_audit_pressure_'))).toBe(true);
    // Existing one should still work
    expect(events.some(e => e.id.startsWith('blackmarket_dynamic_deal_'))).toBe(true);
  });
});
