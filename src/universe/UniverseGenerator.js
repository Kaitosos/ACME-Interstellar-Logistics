/**
 * UniverseGenerator - Erzeugt aus Seed ein deterministisches Universum mit Planeten + Fraktionen.
 */
import { SeededRNG } from '../core/SeededRNG.js';

export class UniverseGenerator {
  constructor(rng, config, balance) {
    this.rng = rng;
    this.config = config;
    this.balance = balance;
  }

  generate() {
    const planetTypes = this.config.get('planet_types')?.entries || [];
    const factionDefs = this.config.get('factions')?.entries || [];
    const govTypes = this.config.get('government_types')?.entries || [];

    const planetCountMin = this.balance?.universe_generation?.planet_count_min || 3;
    const planetCountMax = this.balance?.universe_generation?.planet_count_max || 7;

    if (planetTypes.length === 0) {
      console.warn('[UniverseGenerator] No planet types in config. Generating minimal universe.');
      return { planets: [], distances: {} };
    }

    const count = this.rng.nextInt(planetCountMin, planetCountMax);
    const usedTypes = new Set();

    const planets = [];  // FIX #97: Array initialisieren – verhindert ReferenceError bei push

    for (let i = 0; i < count; i++) {
      let pType = this.rng.pick(planetTypes.filter(p => !usedTypes.has(p.id) || usedTypes.size > 3));
      if (!pType) pType = this.rng.pick(planetTypes);
      usedTypes.add(pType.id);

      const planet = {
        id: `${pType.id}_${i}`,
        configId: pType.id,
        name: pType.name,
        description: pType.description,
        governmentType: pType.government_type,
        location: {
          x: this.rng.nextInt(50, 950),
          y: this.rng.nextInt(80, 520)
        },
        attributes: {
          influence: pType.base_influence + this.rng.nextInt(-8, 8),
          marketSize: pType.base_market_size + this.rng.nextInt(-6, 6),
          corruptionLevel: pType.corruption_level + this.rng.nextInt(-5, 5),
          stability: pType.stability + this.rng.nextInt(-4, 4),
          taxRate: pType.tax_rate,
          hasBlackmarket: !!pType.has_blackmarket
        },
        factions: [],
        flavorText: pType.flavor_text || {}
      };

      const numFactions = this.rng.nextInt(
        this.balance?.universe_generation?.faction_per_planet_min || 1,
        this.balance?.universe_generation?.faction_per_planet_max || 2
      );
      const shuffledFactions = this.rng.shuffle(factionDefs);
      for (let f = 0; f < Math.min(numFactions, shuffledFactions.length); f++) {
        const fac = shuffledFactions[f];
        if (fac.typical_governments.includes(planet.governmentType) || this.rng.next() > 0.4) {
          planet.factions.push({
            factionId: fac.id,
            name: fac.name,
            power: fac.power_base + this.rng.nextInt(-10, 10),
            relationToPlayer: 30 + this.rng.nextInt(-15, 20)
          });
        }
      }
      if (planet.factions.length === 0 && factionDefs.length > 0) {
        planet.factions.push({
          factionId: factionDefs[0].id,
          name: factionDefs[0].name,
          power: 50,
          relationToPlayer: 25
        });
      }
      planets.push(planet);
    }

    const distances = {};
    for (let i = 0; i < planets.length; i++) {
      for (let j = i + 1; j < planets.length; j++) {
        const a = planets[i];
        const b = planets[j];
        const dx = a.location.x - b.location.x;
        const dy = a.location.y - b.location.y;
        const dist = Math.max(2, Math.round(Math.sqrt(dx*dx + dy*dy) / 80));
        distances[`${a.id}:${b.id}`] = dist;
        distances[`${b.id}:${a.id}`] = dist;
      }
    }

    return { planets, distances };
  }
}