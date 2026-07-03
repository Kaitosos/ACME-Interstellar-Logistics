/**
 * EventGenerator – Leichtgewichtiges Template-System für procedurale Events (Issue #85 Step 3).
 * Erzeugt dynamische Varianten basierend auf aktuellem Game-State.
 * Parallel zu statischen Events, keine Breaking Changes.
 */
export class EventGenerator {
  constructor(rng) {
    this.rng = rng;
    this.templates = new Map();
  }

  registerTemplate(template) {
    if (template?.id && typeof template.generate === 'function') {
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
