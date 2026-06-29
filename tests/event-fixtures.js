// tests/event-fixtures.js
// Erweiterter, seedbarer Generator für diverse Mock-Events
// Teil der Event Scalability Roadmap (Issue #68 + Folgearbeiten)

/**
 * Erstellt einen deterministischen, seedbaren Pseudo-Zufallsgenerator (Mulberry32).
 * Sehr schnell und gut reproduzierbar – ideal für Test-Fixtures.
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
 * Generiert eine variable Anzahl realistischer Trigger Conditions.
 */
function generateTriggerConditions(rng, planetId, factionId) {
  const conditionTypes = ['corruption', 'story', 'blackmarket', 'audit', 'affairs', 'reputation'];
  const numConditions = 1 + Math.floor(rng() * 5);
  const conditions = { planet_id: planetId };

  const shuffled = [...conditionTypes].sort(() => rng() - 0.5);

  for (let i = 0; i < numConditions; i++) {
    const type = shuffled[i];
    if (type === 'corruption') {
      conditions.corruption_score_min = 10 + Math.floor(rng() * 35);
    } else if (type === 'story') {
      conditions.story_tag_exists = ['diplomatic_tension', 'first_deal', 'corporate_scandal'][Math.floor(rng() * 3)];
    } else if (type === 'blackmarket') {
      conditions.blackmarket_deals_with_faction_min = {
        faction_id: factionId,
        value: 1 + Math.floor(rng() * 6)
      };
    } else if (type === 'audit') {
      conditions.audit_risk_min = 15 + Math.floor(rng() * 25);
    } else if (type === 'affairs') {
      conditions.active_affairs_count_min = 1 + Math.floor(rng() * 4);
    } else if (type === 'reputation') {
      conditions.company_reputation_min = 30 + Math.floor(rng() * 50);
    }
  }
  return conditions;
}

/**
 * Generiert 2–4 unterschiedliche Options mit variierenden Effekten.
 */
function generateOptions(rng, factionId) {
  const templates = ['accept', 'risk', 'decline', 'negotiate', 'investigate'];
  const numOptions = 2 + Math.floor(rng() * 3);
  const options = [];
  const used = new Set();

  for (let i = 0; i < numOptions; i++) {
    let template;
    do {
      template = templates[Math.floor(rng() * templates.length)];
    } while (used.has(template) && used.size < templates.length);
    used.add(template);

    if (template === 'accept') {
      options.push({
        id: 'opt_accept',
        flavor_result: `Du akzeptierst das Angebot und stärkst deine Position bei der ${factionId}-Fraktion.`,
        costs: { company_capital: 4000 + Math.floor(rng() * 12000) },
        effects: { company_reputation: 5 + Math.floor(rng() * 12), board_confidence: 2 + Math.floor(rng() * 5) }
      });
    } else if (template === 'risk') {
      options.push({
        id: 'opt_risk',
        flavor_result: 'Ein riskantes Manöver mit hohem Gewinnpotenzial.',
        risk_roll: {
          success_chance: 0.4 + rng() * 0.45,
          success_effects: { company_reputation: 12 + Math.floor(rng() * 15), player_wealth: 15000 + Math.floor(rng() * 35000), flavor: 'Der Deal verlief besser als erwartet.' },
          failure_effects: { flavor: 'Die Situation eskaliert dramatisch.', game_over_chance: 0.15 + rng() * 0.25, game_over_type: rng() < 0.5 ? 'scandal' : 'priso n' }
        }
      });
    } else if (template === 'decline') {
      options.push({
        id: 'opt_decline',
        flavor_result: 'Du lehnt das Angebot vorsichtig ab.',
        effects: { board_confidence: 3 + Math.floor(rng() * 6) }
      });
    } else if (template === 'negotiate') {
      options.push({
        id: 'opt_negotiate',
        flavor_result: `Du verhandelst geschickt mit der ${factionId}-Fraktion.`,
        costs: { company_capital: 2000 + Math.floor(rng() * 6000) },
        effects: { company_reputation: 8 + Math.floor(rng() * 10), board_confidence: 4 }
      });
    } else if (template === 'investigate') {
      options.push({
        id: 'opt_investigate',
        flavor_result: 'Du lässt die Situation zuerst gründlich prüfen.',
        effects: { company_reputation: 3, board_confidence: 6 + Math.floor(rng() * 5) }
      });
    }
  }
  return options;
}

/**
 * Wählt einen passenden Titel basierend auf Planet und Fraktion.
 */
function pickRandomTitle(rng, planetId, factionId) {
  const titles = [
    `Kritische Entscheidung auf ${planetId.toUpperCase()}`,
    `Ungewöhnliche Aktivität bei der ${factionId}-Fraktion`,
    `Geheimnisvolles Angebot aus dem ${planetId}-Sektor`,
    `Spannungen eskalieren auf ${planetId.toUpperCase()}`
  ];
  return titles[Math.floor(rng() * titles.length)];
}

/**
 * Wählt einen passenden Flavor-Text.
 */
function pickRandomFlavorText(rng, planetId, factionId) {
  const flavors = [
    `Auf ${planetId} brodelt es. Lokale Akteure berichten von ungewöhnlichen Bewegungen.`,
    `Die ${factionId}-Fraktion hat ein sensibles Angebot unterbreitet, das weitreichende Folgen haben könnte.`,
    `Ein unerwarteter Vorfall auf ${planetId} erfordert deine sofortige Aufmerksamkeit.`,
    `Diplomatische Spannungen zwischen mehreren Fraktionen erreichen einen kritischen Punkt.`
  ];
  return flavors[Math.floor(rng() * flavors.length)];
}

/**
 * Erzeugt `count` realistische und diverse Mock-Events.
 * Unterstützt optionales Seeding für Reproduzierbarkeit.
 */
export function generateMockEvents(count, options = {}) {
  const rng = createSeededRNG(options.seed);
  const events = [];

  const planetIds = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'];
  const factions = ['f1', 'f2', 'f3', 'f4'];

  for (let i = 0; i < count; i++) {
    const planetId = planetIds[Math.floor(rng() * planetIds.length)];
    const factionId = factions[Math.floor(rng() * factions.length)];
    const isRisky = rng() < 0.35;
    const category = isRisky ? 'risk' : (rng() < 0.6 ? 'trade' : 'political');

    const trigger_conditions = generateTriggerConditions(rng, planetId, factionId);
    const optionsList = generateOptions(rng, factionId);

    events.push({
      id: `ev_mock_${i}`,
      title: pickRandomTitle(rng, planetId, factionId),
      flavor_text: pickRandomFlavorText(rng, planetId, factionId),
      category,
      trigger_conditions,
      options: optionsList
    });
  }

  return events;
}
