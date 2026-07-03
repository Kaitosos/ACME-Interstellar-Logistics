/**
 * EventGenerator – Leichtgewichtiges Template-System für procedurale Events (Issue #85 Step 3).
 * Erzeugt dynamische Varianten basierend auf aktuellem Game-State.
 * Parallel zu statischen Events, keine Breaking Changes.
 */
export class EventGenerator {
  constructor(rng) {
    this.rng = rng;
    this.templates = new Map(); // templateId -> {id, generate: (state, rng) => event}
  }

  /**
   * Registriert ein Template. Generator-Funktion muss gültiges Event-Objekt oder null zurückgeben.
   */
  registerTemplate(template) {
    if (template?.id && typeof template.generate === 'function') {
      this.templates.set(template.id, template);
    }
  }

  /**
   * Generiert Events aus allen Templates (begrenzt für Performance).
   * Templates können State-spezifisch filtern.
   * @returns {Array<Object>} Generierte Events (kompatibel zu statischen)
   */
  generateEvents(state, maxCount = 3) {
    const generated = [];
    for (const template of this.templates.values()) {
      if (generated.length >= maxCount) break;
      try {
        const ev = template.generate(state, this.rng);
        if (ev && this._isValidEvent(ev)) {
          generated.push(ev);
        }
      } catch (e) {
        console.warn(`[EventGenerator] Template ${template.id} failed:`, e);
      }
    }
    return generated;
  }

  /** @private */
  _isValidEvent(ev) {
    return ev && ev.id && ev.title && Array.isArray(ev.options);
  }
}
