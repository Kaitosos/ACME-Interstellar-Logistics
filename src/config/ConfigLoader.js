/**
 * ConfigLoader - Lädt alle JSON-Configs, validiert minimal und stellt read-only Registry bereit.
 * Events werden jetzt über den neuen EventLoader mit mandatory Manifest geladen.
 */
import { EventLoader } from './EventLoader.js';

export class ConfigLoader {
  static async loadAll(basePath = './config/') {
    const files = [
      'balance.json', 'planet_types.json', 'government_types.json', 'factions.json',
      'npc_archetypes.json', 'ships.json', 'flavor_text.json',
      'ui_text.json', 'onboarding.json', 'training_modules.json', 'starting_paths.json'
    ];

    const configs = {};
    for (const file of files) {
      try {
        const res = await fetch(`${basePath}${file}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        const key = file.replace('.json', '');
        configs[key] = json;
      } catch (e) {
        console.error(`Failed to load ${file}:`, e);
        configs[file.replace('.json', '')] = { entries: [], _schema: 'missing' };
      }
    }

    // Events jetzt dynamisch über Manifest + Subfolders laden (Manifest ist Pflicht)
    configs['events'] = await EventLoader.loadEvents(basePath);

    return new ConfigRegistry(configs);
  }

  static async loadAllFromObject(configObjects) {
    return new ConfigRegistry(configObjects);
  }
}

export class ConfigRegistry {
  constructor(configs) {
    this._configs = configs;
    return new Proxy(this, {
      get(target, prop) {
        if (prop === 'get' || prop === 'getEntry' || prop === 'getAllIds' || prop === '_configs') {
          return target[prop].bind(target);
        }
        return undefined;
      }
    });
  }

  get(name) {
    return this._configs[name] || null;
  }

  getEntry(category, id) {
    const cat = this._configs[category];
    if (!cat || !cat.entries) return null;
    return cat.entries.find(e => e.id === id) || null;
  }

  getAllIds(category) {
    const cat = this._configs[category];
    if (!cat || !cat.entries) return [];
    return cat.entries.map(e => e.id);
  }
}