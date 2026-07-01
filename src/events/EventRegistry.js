/**
 * EventRegistry – Schneller ID-basierter Zugriff auf Event-Definitionen.
 * Nutzt interne Map für echten O(1)-Lookup + gecachtes Array für getAll().
 * Teil der Event-Skalierbarkeits-Roadmap (Phase 1, Issue #75).
 */
export class EventRegistry {
  constructor() {
    this._byId = new Map();
    this._cachedAll = null; // Lazy-Cache für getAll() – wird bei Mutatoren invalidiert
  }

  /**
   * Befüllt den Index mit allen Events (wird im EventEngine-Constructor aufgerufen).
   * Invalidert den getAll()-Cache.
   * @param {Array<Object>} eventsArray
   */
  loadEvents(eventsArray = []) {
    this._byId.clear();
    for (const event of eventsArray) {
      if (event?.id) {
        this._byId.set(event.id, event);
      }
    }
    this._cachedAll = null; // Cache invalidieren
  }

  /**
   * Fügt ein einzelnes Event hinzu (für zukünftige dynamische Event-Erstellung).
   * Invalidert den getAll()-Cache.
   * @param {Object} event
   */
  addEvent(event) {
    if (event?.id) {
      this._byId.set(event.id, event);
      this._cachedAll = null;
    }
  }

  /**
   * Entfernt ein Event anhand seiner ID.
   * Invalidert den getAll()-Cache.
   * @param {string|number} id
   * @returns {boolean} true wenn entfernt, false wenn nicht vorhanden
   */
  removeEvent(id) {
    const existed = this._byId.delete(id);
    if (existed) {
      this._cachedAll = null;
    }
    return existed;
  }

  /**
   * Gibt das vollständige Event-Objekt für eine gegebene ID zurück (O(1)).
   * @param {string|number} id
   * @returns {Object|undefined}
   */
  getById(id) {
    return this._byId.get(id);
  }

  /**
   * Gibt alle geladenen Events als Array zurück (interner Lazy-Cache).
   * Keine Allokation bei wiederholten Lesezugriffen, solange sich die Registry
   * nicht geändert hat (wird bei loadEvents / addEvent / removeEvent invalidiert).
   *
   * ⚠️ WICHTIG: Der zurückgegebene Array ist ein **interner Cache**.
   * Caller dürfen ihn NICHT mutieren (kein push, splice, sort, etc.).
   * Bei Bedarf selbst kopieren: [...registry.getAll()]
   * @returns {Array<Object>}
   */
  getAll() {
    if (this._cachedAll === null) {
      this._cachedAll = Array.from(this._byId.values());
    }
    return this._cachedAll;
  }
}