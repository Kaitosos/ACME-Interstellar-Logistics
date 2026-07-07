/**
 * EventGenerator – Leichtgewichtiges Template-System für procedurale Events.
 * Erzeugt dynamische Varianten basierend auf aktuellem Game-State.
 * Unterstützt nun deklarative JSON-Templates (Issue #107) für Designer-Friendly Content.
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
   * Unterstützt:
   * - params mit {min, max} für RNG oder feste Werte
   * - {{var}}-Interpolation in title und flavorText
   * - einfache conditions (z.B. blackmarketAccess, storyTag) – erweiterbar in Folge-Schritt
   * - options direkt aus JSON
   */
  loadTemplatesFromConfig(templateDefs = []) {
    for (const def of templateDefs) {
      if (!def?.id) continue;
      const template = {
        id: def.id,
        generate: (state, rng) => this._generateFromJsonDef(def, state, rng)
      };
      this.registerTemplate(template);
    }
  }

  /** @private */
  _generateFromJsonDef(def, state, rng) {
    // Einfache Condition-Prüfung (Step 1 – minimal erweitert für bessere Abdeckung)
    // Volle generalisierte Condition-Engine ist Folge-Thema
    if (def.conditions?.blackmarketAccess && !state.blackmarketMetrics?.access) {
      return null;
    }
    if (def.conditions?.storyTag && typeof state.hasStoryTag === 'function' && !state.hasStoryTag(def.conditions.storyTag)) {
      return null;
    }

    const vars = this._computeTemplateVars(def.params || {}, rng);
    const title = this._interpolate(def.title || `Generated Event ${def.id}`, vars);
    const flavorText = this._interpolate(def.flavorText || '', vars);

    // Options aus JSON übernehmen (Fallback auf minimales Set)
    const options = Array.isArray(def.options) && def.options.length > 0
      ? def.options.map(o => ({ ...o }))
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

  /** @private – Randomisiert oder übernimmt Param-Werte (unterstützt {min, max} Objekte und feste Werte) */
  _computeTemplateVars(params, rng) {
    const vars = {};
    for (const [key, val] of Object.entries(params)) {
      if (val && typeof val === 'object' && 'min' in val && 'max' in val) {
        vars[key] = Math.floor(rng.next() * (val.max - val.min + 1)) + val.min;
      } else {
        vars[key] = val;
      }
    }
    return vars;
  }

  /** @private – Robust e {{var}}-Interpolation (vermeidet Fehler bei fehlenden Vars) */
  _interpolate(str, vars) {
    if (typeof str !== 'string') return str;
    return str.replace(/\{\{(\w+)\}\}/g, (_, key) => (vars[key] != null ? vars[key] : ''));
  }

  _isValidEvent(ev) {
    return ev && ev.id && ev.title && Array.isArray(ev.options);
  }

  /** Normalisiert für UI/Engine-Kompatibilität (flavorText, triggerReason etc.) */
  _normalizeEvent(ev) {
    return {
      ...ev,
      flavorText: ev.flavorText || ev.flavor_text,
      triggerReason: 'generated_template',
      category: ev.category || 'procedural'
    };
  }
}
