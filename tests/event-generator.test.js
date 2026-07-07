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
