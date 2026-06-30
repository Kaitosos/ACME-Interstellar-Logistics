/**
 * EventRegistry – Schneller ID-basierter Zugriff auf Event-Definitionen.
 * Nutzt interne Map für echten O(1)-Lookup.
 * Teil der Event-Skalierbarkeits-Roadmap (Phase 1).
 */
export class EventRegistry {
  constructor() {
    this._byId = new Map();
  }

  /**
   * Befüllt den Index mit allen Events (wird im EventEngine-Constructor aufgerufen).
   * @param {Array<Object>} eventsArray
   */
  loadEvents(eventsArray = []) {
    this._byId.clear();
    for (const event of eventsArray) {
      if (event?.id) {
        this._byId.set(event.id, event);
      }
    }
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
   * Gibt alle geladenen Events als Array zurück (optional).
   * @returns {Array<Object>}
   */
  getAll() {
    return Array.from(this._byId.values());
  }
}