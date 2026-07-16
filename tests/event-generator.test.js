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
          conditions: { storyTag: 'nonexistent_tag' },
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
 * Tests für Issue #109: Config-Integration, hochwertige Beispiel-Templates
 * und robuste Validierung.
 * Stark erweitert mit Fokus auf Testabdeckung (Collision, Empty, Invalid Params, deterministische Assertions).
 * Direkte Abdeckung der vollen templates.json nicht nötig (deklarativ + Feature-Demos reichen aus).
 */
describe('EventGenerator – #109 Config-Integration & Beispiel-Templates', () => {
  let generator;
  let rng;
  let state;

  beforeEach(() => {
    rng = createMockRng([0.0, 0.0, 0.0]); // Deterministic: first random_from picks index 0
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

  it('should correctly support the feature set of the new #109 example templates (planet-style random_from + multi-option effects)', () => {
    // Focused minimal defs that exercise exactly the features used by planet_anomaly_scan and board_audit_pressure
    // (avoids full duplication of templates.json while still covering the new functionality)
    const featureDemoTemplates = [
      {
        id: 'planet_style_demo',
        category: 'exploration',
        params: {
          anomalyType: { type: 'random_from', values: ['ancient_ruins', 'exotic_minerals'] },
          reward: { type: 'random', min: 4500, max: 12500 }
        },
        title: 'Anomaly: {{anomalyType}} ({{reward}} Cr)',
        options: [
          { id: 'investigate', label: 'Investigate', effects: { company_reputation: 5 } },
          { id: 'ignore', label: 'Ignore', effects: { board_confidence: 3 } }
        ]
      },
      {
        id: 'audit_style_demo',
        category: 'internal_politics',
        params: { pressure: { type: 'random', min: 8, max: 22 } },
        title: 'Board Pressure Level {{pressure}}',
        options: [
          { id: 'cooperate', label: 'Cooperate', effects: { corruption_score: -4 } },
          { id: 'deflect', label: 'Deflect', effects: { audit_risk: 12 } }
        ]
      }
    ];

    generator.loadTemplatesFromConfig(featureDemoTemplates);
    const events = generator.generateEvents(state, 5);

    const anomaly = events.find(e => e.id.startsWith('planet_style_demo_'));
    expect(anomaly).toBeDefined();
    expect(anomaly.category).toBe('exploration');
    expect(anomaly.title).toBe('Anomaly: ancient_ruins (4500 Cr)'); // deterministic with RNG [0.0, ...]
    expect(anomaly.options.length).toBe(2);

    const audit = events.find(e => e.id.startsWith('audit_style_demo_'));
    expect(audit).toBeDefined();
    expect(audit.title).toBe('Board Pressure Level 8'); // deterministic
    expect(audit.options.length).toBe(2);
  });

  it('Integration: New templates participate in generateEvents alongside others (no breakage)', () => {
    const mixed = [
      { id: 'existing_style', title: 'Existing', options: [{ id: 'a', label: 'A' }] },
      { id: 'planet_style_demo', title: 'Anomaly', options: [{ id: 's', label: 'S' }] }
    ];

    generator.loadTemplatesFromConfig(mixed);
    const events = generator.generateEvents(state, 5);

    expect(events.length).toBeGreaterThanOrEqual(2);
    expect(events.some(e => e.id.startsWith('planet_style_demo_'))).toBe(true);
    expect(events.some(e => e.id.startsWith('existing_style_'))).toBe(true);
  });

  // === Neue Tests für Review-Feedback (bessere Abdeckung) ===

  it('should prefer JSON template over later JS registration for same ID (collision behavior)', () => {
    const jsonDef = { id: 'collision_test', title: 'From JSON', options: [{ id: 'j', label: 'JSON' }] };
    const jsDef = { id: 'collision_test', title: 'From JS', options: [{ id: 'js', label: 'JS' }] };

    generator.loadTemplatesFromConfig([jsonDef]);
    // Simulate what _registerDefaultTemplates used to do (register after JSON)
    // Nitpick-Hinweis: Der generate-Stub erzeugt bewusst ein Event mit anderem id ('js_fallback'),
    // um das alte JS-Default-Verhalten zu simulieren. Das ist absichtlich vereinfacht/künstlich,
    // aber das Testziel (Kollision wird erkannt und JSON-Version gewinnt) bleibt korrekt.
    generator.registerTemplate({
      id: jsDef.id,
      generate: () => ({ id: 'js_fallback', title: jsDef.title, options: [] })
    });

    const events = generator.generateEvents(state, 3);
    expect(events.length).toBe(1);
    expect(events[0].title).toBe('From JSON'); // JSON wins, no override
  });

  it('should handle empty templates array gracefully (falls back to previously registered or none)', () => {
    generator.loadTemplatesFromConfig([]);
    const events = generator.generateEvents(state, 5);
    // No templates loaded in this fresh generator → 0 events
    expect(events.length).toBe(0);
  });

  it('should handle invalid param structures gracefully without crashing', () => {
    const badParams = [
      { id: 'bad_random', params: { val: { type: 'random' } }, title: 'Bad Random {{val}}', options: [] }, // missing min/max
      { id: 'bad_state', params: { val: { type: 'state', path: 'non.existent.deep.path' } }, title: 'Bad State {{val}}', options: [] }
    ];

    generator.loadTemplatesFromConfig(badParams);
    const events = generator.generateEvents(state, 5);

    expect(events.length).toBeGreaterThanOrEqual(1); // Should not crash, graceful fallback
    expect(events.some(e => e.title.includes('Bad'))).toBe(true);
  });
});
