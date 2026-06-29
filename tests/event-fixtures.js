// tests/event-fixtures.js
// Extrahiert aus event-engine.test.js (Issue #67 Benchmark) für Issue #68
// Wiederverwendbarer, deterministischer Generator für realistische Mock-Events

/**
 * Erzeugt `count` realistische Mock-Events für Benchmarks und Tests.
 * Die Events variieren in Conditions, Risk-Rolls und Optionen.
 *
 * @param {number} count - Anzahl der zu erzeugenden Events
 * @returns {Array<Object>} Array mit vollständigen Event-Objekten
 */
export function generateMockEvents(count) {
  const events = [];
  const planetIds = ['p1', 'p2', 'p3', 'p4', 'p5'];
  const factions = ['f1', 'f2', 'f3'];

  for (let i = 0; i < count; i++) {
    const planetId = planetIds[i % planetIds.length];
    const factionId = factions[i % factions.length];
    const isRisky = i % 3 === 0;
    const hasStory = i % 5 === 0;

    events.push({
      id: `ev_mock_${i}`,
      title: `Wichtige interstellare Entscheidung #${i} – Handelskonflikt auf ${planetId.toUpperCase()}`,
      flavor_text: `Auf dem Planeten ${planetId} brodelt es. Lokale Händler berichten von ungewöhnlichen Aktivitäten. Deine Flotte könnte hier einen großen Coup landen, riskiert aber diplomatische Verwicklungen mit der ${factionId}-Fraktion.`,
      category: isRisky ? 'risk' : 'trade',
      trigger_conditions: {
        planet_id: planetId,
        ...(i % 4 === 0 && { corruption_score_min: 15 + (i % 30) }),
        ...(hasStory && { story_tag_exists: 'diplomatic_tension' }),
        ...(i % 7 === 0 && { blackmarket_deals_with_faction_min: { faction_id: factionId, value: 2 + (i % 5) } }),
        ...(i % 11 === 0 && { audit_risk_min: 20 }),
        ...(i % 13 === 0 && { active_affairs_count_min: 1 })
      },
      options: [
        {
          id: 'opt_accept',
          flavor_result: `Du nimmst das Angebot an und baust Beziehungen zur ${factionId} auf.`,
          costs: { company_capital: 8000 + (i % 5000) },
          effects: {
            company_reputation: 8 + (i % 10),
            board_confidence: 3
          }
        },
        {
          id: 'opt_risk',
          flavor_result: 'Ein riskantes Manöver – Erfolg oder totaler Verlust?',
          risk_roll: {
            success_chance: 0.55 + (i % 10) / 100,
            success_effects: {
              company_reputation: 15,
              player_wealth: 25000,
              flavor: 'Der Deal war ein voller Erfolg!'
            },
            failure_effects: {
              flavor: 'Die Fraktion reagiert verärgert – diplomatischer Schaden.',
              game_over_chance: 0.25,
              game_over_type: 'scandal'
            }
          }
        },
        {
          id: 'opt_decline',
          flavor_result: 'Du lehnt vorsichtig ab und vermeidest Eskalation.',
          effects: { board_confidence: 5 }
        }
      ]
    });
  }
  return events;
}
