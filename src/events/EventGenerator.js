/**
 * EventGenerator – Leichtgewichtiges Template-System für prozedurale Events.
 * Erzeugt dynamische Varianten basierend auf aktuellem Game-State.
 * Unterstützt deklarative JSON-Templates mit Variable Replacement, Conditions und erweiterten Param-Typen (Issue #108).
 * Volle Rückwärtskompatibilität zu bestehenden JS-basierten Templates.
 * Saubere Trennung: JSON-Loader + generische generate-Logik.
 */
export class EventGenerator {
  constructor(rng) {
    this.rng = rng;
    this.templates = new Map();
  }

  registerTemplate(template) {
    if (template?.id && typeof template.generate === 'function') {
      if (this.templates.has(template.id)) {
        console.warn(`[EventGenerator] Template ID collision for "${template.id}". Keeping existing registration to prevent regression. Use unique IDs for JSON templates if override is intended.`);
        return;
      }
      this.templates.set(template.id, template);
    }
  }

  /**
   * Generiert + normalisiert Events für volle Kompatibilität zu statischen.
   * Wird von EventEngine.checkTriggers() aufgerufen.
   */
  generateEvents(state, maxCount = 2) {
    const generated = [];
    for (const template of this.templates.values()) {
      if (generated.length >= maxCount) break;
      try {
        let ev = template.generate(state, this.rng);
        if (ev && this._isValidEvent(ev)) {
          ev = this._normalizeEvent(ev);
          generated.push(ev);
        }
      } catch (e) {
        console.warn(`[EventGenerator] Template ${template.id} failed:`, e);
      }
    }
    return generated;
  }

  /**
   * Lädt JSON-Template-Definitionen aus der Config und registriert sie als Templates.
   * Jedes Def wird in ein internes Template-Objekt mit generate-Funktion umgewandelt.
   * Minimale Validierung + klare Warnungen für robustes Designer-Erlebnis (Issue #109).
   */
  loadTemplatesFromConfig(templateDefs = []) {
    for (const def of templateDefs) {
      if (!def?.id) {
        console.warn('[EventGenerator] Template ohne id übersprungen (ungültige Definition).');
        continue;
      }
      if (!def.title && !def.flavorText) {
        console.warn(`[EventGenerator] Template "${def.id}" hat weder title noch flavorText – wird trotzdem geladen (Fallbacks aktiv).`);
      }
      const template = {
        id: def.id,
        generate: (state, rng) => this.generateFromTemplate(def, state, rng)
      };
      this.registerTemplate(template);
    }
  }

  /**
   * Öffentliche Methode zum Generieren eines einzelnen Events aus einer JSON-Template-Definition.
   * Ideal für Tests und direkte Nutzung (Issue #108).
   * @param {object} def - Template-Definition aus JSON
   * @param {object} state - Aktueller Game-State
   * @param {object} rng - Zufallsgenerator
   * @returns {object|null} Generiertes Event oder null wenn Condition nicht erfüllt
   */
  generateFromTemplate(def, state, rng) {
    return this._generateFromJsonDef(def, state, rng);
  }

  /** @private */
  _generateFromJsonDef(def, state, rng) {
    if (!def?.id) return null;

    // Generalisierte deklarative Condition-Evaluation (Issue #108)
    if (def.conditions && !this._evaluateCondition(def.conditions, state)) {
      return null;
    }

    const vars = this._computeTemplateVars(def.params || {}, rng, state);
    const title = this._interpolate(def.title || `Generated Event ${def.id}`, vars);
    const flavorText = this._interpolate(def.flavorText || '', vars);

    // Options aus JSON übernehmen + leichte Interpolation für Labels/Descriptions
    const options = Array.isArray(def.options) && def.options.length > 0
      ? def.options.map(o => ({
          ...o,
          label: this._interpolate(o.label || '', vars),
          description: this._interpolate(o.description || '', vars)
        }))
      : [
          { id: 'accept', label: 'Annehmen', effects: {} },
          { id: 'decline', label: 'Ablehnen', effects: {} }
        ];

    const idSuffix = Math.floor(rng.next() * 1000000);
    return {
      id: `${def.id}_${idSuffix}`,
      title,
      flavorText,
      options,
      category: def.category || 'procedural',
      isGenerated: true
    };
  }

  /**
   * Evaluiert deklarative Conditions aus dem Template-JSON.
   * Aktuell unterstützt: blackmarketAccess, storyTag.
   * Erweiterbar für weitere Condition-Typen ohne Breaking-Change.
   * @private
   */
  _evaluateCondition(conditions = {}, state) {
    if (conditions.blackmarketAccess && !state.blackmarketMetrics?.access) {
      return false;
    }
    if (conditions.storyTag && typeof state.hasStoryTag === 'function' && !state.hasStoryTag(conditions.storyTag)) {
      return false;
    }
    // Unbekannte Conditions defaulten sicher auf true (nicht blockierend)
    return true;
  }

  /**
   * Löst Param-Definitionen auf. Unterstützt:
   * - Legacy: { min, max }
   * - { type: 'random', min, max }
   * - { type: 'random_from', values: [...] } (auch leeres Array → null)
   * - { type: 'state', path: 'player.corruptionScore' }
   * @private
   */
  _computeTemplateVars(params, rng, state = {}) {
    const vars = {};
    for (const [key, val] of Object.entries(params)) {
      if (val == null) {
        vars[key] = null;
        continue;
      }
      if (typeof val === 'object') {
        if (this._isRandomParam(val)) {
          const min = val.min ?? 0;
          const max = val.max ?? min;
          vars[key] = Math.floor(rng.next() * (max - min + 1)) + min;
        } else if (val.type === 'random_from' && Array.isArray(val.values) && val.values.length > 0) {
          const idx = Math.floor(rng.next() * val.values.length);
          vars[key] = val.values[idx];
        } else if (val.type === 'random_from') {
          // Leeres Array oder ungültig → sicherer Fallback (Minor-Fix Issue-Review)
          vars[key] = null;
        } else if (val.type === 'state' && typeof val.path === 'string') {
          vars[key] = this._getStateValue(state, val.path);
        } else if ('min' in val && 'max' in val) {
          // Legacy support
          vars[key] = Math.floor(rng.next() * (val.max - val.min + 1)) + val.min;
        } else {
          vars[key] = val;
        }
      } else {
        vars[key] = val;
      }
    }
    return vars;
  }

  /**
   * Prüft, ob es sich um einen Random-Param handelt (random oder legacy {min,max}).
   * Verbessert Lesbarkeit der Bedingung in _computeTemplateVars (Nitpick-Fix).
   * @private
   */
  _isRandomParam(val) {
    return val && typeof val === 'object' &&
           (val.type === 'random' || ('min' in val && 'max' in val && !val.type));
  }

  /**
   * Sichere, rekursive Extraktion von Werten aus dem State-Objekt (z.B. "player.corruptionScore").
   * @private
   */
  _getStateValue(state, path) {
    if (!path || typeof path !== 'string') return undefined;
    return path.split('.').reduce((obj, prop) => (obj != null ? obj[prop] : undefined), state);
  }

  /** @private – Robust e {{var}}-Interpolation (vermeidet Fehler bei fehlenden Vars) */
  _interpolate(str, vars) {
    if (typeof str !== 'string') return str;
    return str.replace(/\{\{(\w+)\}\}/g, (_, key) => (vars[key] != null ? vars[key] : ''));
  }

  _isValidEvent(ev) {
    return ev && ev.id && ev.title && Array.isArray(ev.options);
  }

  /** Normalisiert für UI/Engine-Kompatibilität */
  _normalizeEvent(ev) {
    return {
      ...ev,
      flavorText: ev.flavorText || ev.flavor_text,
      triggerReason: 'generated_template',
      category: ev.category || 'procedural'
    };
  }
}
