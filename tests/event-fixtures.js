// tests/event-fixtures.js
// Extrahiert und erweitert für Issue #68 (Event Scalability Roadmap)
// Wiederverwendbarer Generator für diverse, realistische Mock-Events

/**
 * Erstellt einen deterministischen, seedbaren Pseudo-Zufallsgenerator.
 * Basierend auf Mulberry32 – sehr schnell und gut für Test-Fixtures geeignet.
 */
function createSeededRNG(seed = 123456789) {
  let state = seed >>> 0;

  return function next() {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Erzeugt `count` realistische und diverse Mock-Events.
 *
 * @param {number} count - Anzahl der zu erzeugenden Events
 * @param {{ seed?: number }} [options] - Optionaler Seed für reproduzierbare Ergebnisse
 * @returns {Array<Object>} Array mit vollständigen Event-Objekten
 */
export function generateMockEvents(count, options = {}) {
  const rng = createSeededRNG(options.seed);
  const events = [];

  const planetIds = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'];
  const factions = ['f1', 'f2', 'f3', 'f4'];
  const conditionTypes = ['corruption', 'story', 'blackmarket', 'audit', 'affairs', 'reputation'];
  const optionTemplates = ['accept', 'risk', 'decline', 'negotiate', 'investigate'];

  for (let i = 0; i < count; i++) {
    const planetId = planetIds[Math.floor(rng() * planetIds.length)];
    const factionId = factions[Math.floor(rng() * factions.length)];
    const isRisky = rng() < 0.35;
    const category = isRisky ? 'risk' : (rng() < 0.6 ? 'trade' : 'political');

    // Variable Anzahl an Trigger Conditions (1 bis 5)
    const numConditions = 1 + Math.floor(rng() * 5);
    const trigger_conditions = { planet_id: planetId };

    const shuffledConditions = [...conditionTypes].sort(() => rng() - 0.5);
    for (let c = 0; c < numConditions; c++) {
      const type = shuffledConditions[c];
      if (type === 'corruption') {
        trigger_conditions.corruption_score_min = 10 + Math.floor(rng() * 35);
      } else if (type === 'story') {
        trigger_conditions.story_tag_exists = ['diplomatic_tension', 'first_deal', 'corporate_scandal'][Math.floor(rng() * 3)];
      } else if (type === 'blackmarket') {
        trigger_conditions.blackmarket_deals_with_faction_min = {
          faction_id: factionId,
          value: 1 + Math.floor(rng() * 6)
        };
      } else if (type === 'audit') {
        trigger_conditions.audit_risk_min = 15 + Math.floor(rng() * 25);
      } else if (type === 'affairs') {
        trigger_conditions.active_affairs_count_min = 1 + Math.floor(rng() * 4);
      } else if (type === 'reputation') {
        trigger_conditions.company_reputation_min = 30 + Math.floor(rng() * 50);
      }
    }

    // Variable Anzahl an Options (2 bis 4)
    const numOptions = 2 + Math.floor(rng() * 3);
    const optionsList = [];
    const usedTemplates = new Set();

    for (let o = 0; o < numOptions; o++) {
      let template;
      do {
        template = optionTemplates[Math.floor(rng() * optionTemplates.length)];
      } while (usedTemplates.has(template) && usedTemplates.size < optionTemplates.length);
      usedTemplates.add(template);

      if (template === 'accept') {
        optionsList.push({
          id: 'opt_accept',
          flavor_result: `Du akzeptierst das Angebot und stärkst deine Position bei der ${factionId}-Fraktion.`,
          costs: { company_capital: 4000 + Math.floor(rng() * 12000) },
          effects: {
            company_reputation: 5 + Math.floor(rng() * 12),
            board_confidence: 2 + Math.floor(rng() * 5)
          }
        });
      } else if (template === 'risk') {
        optionsList.push({
          id: 'opt_risk',
          flavor_result: 'Ein riskantes Manöver mit hohem Gewinnpotenzial.',
          risk_roll: {
            success_chance: 0.4 + rng() * 0.45,
            success_effects: {
              company_reputation: 12 + Math.floor(rng() * 15),
              player_wealth: 15000 + Math.floor(rng() * 35000),
              flavor: 'Der Deal verlief besser als erwartet.'
            },
            failure_effects: {
              flavor: 'Die Situation eskaliert dramatisch.',
              game_over_chance: 0.15 + rng() * 0.25,
              game_over_type: rng() < 0.5 ? 'scandal' : 'prison'
            }
          }
        });
      } else if (template === 'decline') {
        optionsList.push({
          id: 'opt_decline',
          flavor_result: 'Du lehnt das Angebot vorsichtig ab.',
          effects: { board_confidence: 3 + Math.floor(rng() * 6) }
        });
      } else if (template === 'negotiate') {
        optionsList.push({
          id: 'opt_negotiate',
          flavor_result: `Du verhandelst geschickt mit der ${factionId}-Fraktion.`,
          costs: { company_capital: 2000 + Math.floor(rng() * 6000) },
          effects: {
            company_reputation: 8 + Math.floor(rng() * 10),
            board_confidence: 4
          }
        });
      } else if (template === 'investigate') {
        optionsList.push({
          id: 'opt_investigate',
          flavor_result: 'Du lässt die Situation zuerst gründlich prüfen.',
          effects: {
            company_reputation: 3,
            board_confidence: 6 + Math.floor(rng() * 5)
          }
        });
      }
    }

    // Diverserer Titel und Flavor-Text
    const titles = [
      `Kritische Entscheidung auf ${planetId.toUpperCase()}`,
      `Ungewöhnliche Aktivität bei der ${factionId}-Fraktion`,
      `Geheimnisvolles Angebot aus dem ${planetId}-Sektor`,
      `Spannungen eskalieren auf ${planetId.toUpperCase()}`
    ];
    const flavorTemplates = [
      `Auf ${planetId} brodelt es. Lokale Akteure berichten von ungewöhnlichen Bewegungen.`,
      `Die ${factionId}-Fraktion hat ein sensibles Angebot unterbreitet, das weitreichende Folgen haben könnte.`,
      `Ein unerwarteter Vorfall auf ${planetId} erfordert deine sofortige Aufmerksamkeit.`,
      `Diplomatische Spannungen zwischen mehreren Fraktionen erreichen einen kritischen Punkt.`
    ];

    events.push({
      id: `ev_mock_${i}`,
      title: titles[Math.floor(rng() * titles.length)],
      flavor_text: flavorTemplates[Math.floor(rng() * flavorTemplates.length)],
      category,
      trigger_conditions,
      options: optionsList
    });
  }

  return events;
}
