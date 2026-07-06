// ... (vorheriger Inhalt)

function testTemplateLoadingAndDefaults(t) {
  t.test('EventEngine lädt Defaults + Config-Templates (Phase 1)', () => {
    const mockState = {
      tradeRoutes: [],
      blackmarketMetrics: { access: true, dealsPerFaction: {}, consecutiveDeals: 0, riskLevel: 0 },
      company: { capital: 100000, reputation: 50, military: 10, boardConfidence: 60, auditRisk: 10 },
      player: { wealth: 10000, corruptionScore: 40 },
      npcs: [{ ambition: 70 }],
      activeEvents: [],
      storyTags: new Set(['yakuza_warning_ignored']), // Kompatibel zu realem State (kann Array oder Set sein)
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

// ... restliche Tests unverändert
