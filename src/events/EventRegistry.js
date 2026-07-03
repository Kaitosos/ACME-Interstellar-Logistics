/**
 * EventRegistry – Schneller ID-basierter Zugriff auf Event-Definitionen.
 * Nutzt interne Map für echten O(1)-Lookup + gecachtes Array für getAll().
 * Teil der Event-Skalierbarkeits-Roadmap (Phase 1, Issue #75).
 * Erweitert um dedizierte Indizes für Fix #2 (Issue #84).
 */
export class EventRegistry {
  constructor() {
    this._byId = new Map();
    // Dedizierte Indizes für häufige Conditions (Issue #84) – minimale Ergänzung
    this._byFactionMinDeals = new Map(); // factionId -> Set<eventId>
    this._byStoryTag = new Map();       // tag -> Set<eventId>
    this._rivalEvents = new Set();      // eventIds mit rival_exists
    this._cachedAll = null; // Lazy-Cache für getAll() – wird bei Mutatoren invalidiert
  }

  /**
   * Befüllt den Index mit allen Events (wird im EventEngine-Constructor aufgerufen).
   * Invalidert den getAll()-Cache und baut dedizierte Indizes auf.
   * @param {Array<Object>} eventsArray
   */
  loadEvents(eventsArray = []) {
    this._byId.clear();
    this._resetIndexes();
    for (const event of eventsArray) {
      if (event?.id) {
        this._byId.set(event.id, event);
        this._indexEvent(event);
      }
    }
    this._cachedAll = null; // Cache invalidieren
  }

  /**
   * Fügt ein einzelnes Event hinzu (für zukünftige dynamische Event-Erstellung).
   * Invalidert den getAll()-Cache und aktualisiert Indizes.
   * @param {Object} event
   */
  addEvent(event) {
    if (event?.id) {
      this._byId.set(event.id, event);
      this._indexEvent(event);
      this._cachedAll = null;
    }
  }

  /**
   * Entfernt ein Event anhand seiner ID.
   * Invalidert den getAll()-Cache und entfernt aus Indizes.
   * @param {string|number} id
   * @returns {boolean} true wenn entfernt, false wenn nicht vorhanden
   */
  removeEvent(id) {
    const existed = this._byId.delete(id);
    if (existed) {
      this._removeFromIndexes(id);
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

  /**
   * Gibt alle Event-IDs zurück (für performante, ID-basierte Candidate-Sammlung in EventEngine).
   * Nutzt denselben internen Cache – keine zusätzliche Allokation bei wiederholtem Aufruf.
   * Teil des Performance-Polish für Issue #89.
   */
  getAllIds() {
    if (this._cachedAll === null) {
      this._cachedAll = Array.from(this._byId.values());
    }
    return this._cachedAll.map(ev => ev.id);
  }

  // ==================== Neue dedizierte Indizes (Issue #84) ====================

  /** @private */
  _resetIndexes() {
    this._byFactionMinDeals.clear();
    this._byStoryTag.clear();
    this._rivalEvents.clear();
  }

  /** @private */
  _indexEvent(event) {
    const conds = event.trigger_conditions || {};

    // blackmarket_deals_with_faction_min
    if (conds.blackmarket_deals_with_faction_min?.faction_id) {
      const fid = conds.blackmarket_deals_with_faction_min.faction_id;
      if (!this._byFactionMinDeals.has(fid)) this._byFactionMinDeals.set(fid, new Set());
      this._byFactionMinDeals.get(fid).add(event.id);
    }

    // story_tag_exists
    if (typeof conds.story_tag_exists === 'string') {
      const tag = conds.story_tag_exists;
      if (!this._byStoryTag.has(tag)) this._byStoryTag.set(tag, new Set());
      this._byStoryTag.get(tag).add(event.id);
    }

    // rival_exists
    if (conds.rival_exists) {
      this._rivalEvents.add(event.id);
    }
  }

  /** @private */
  _removeFromIndexes(id) {
    // Entfernen aus allen Indizes (einfach, da Sets klein bleiben)
    for (const set of this._byFactionMinDeals.values()) set.delete(id);
    for (const set of this._byStoryTag.values()) set.delete(id);
    this._rivalEvents.delete(id);
  }

  /**
   * Gibt Events zurück, die eine bestimmte Faction-Min-Deals-Bedingung haben.
   * @param {string} factionId
   * @param {number} minDeals
   * @returns {Array<Object>}
   */
  getEventsByFactionMinDeals(factionId, minDeals) {
    const eventIds = this._byFactionMinDeals.get(factionId) || new Set();
    return Array.from(eventIds)
      .map(id => this.getById(id))
      .filter(ev => ev && (ev.trigger_conditions?.blackmarket_deals_with_faction_min?.value ?? 0) <= minDeals);
  }

  /**
   * Gibt Events zurück, die einen bestimmten Story-Tag benötigen.
   * @param {string} tag
   * @returns {Array<Object>}
   */
  getEventsWithStoryTag(tag) {
    const eventIds = this._byStoryTag.get(tag) || new Set();
    return Array.from(eventIds).map(id => this.getById(id)).filter(Boolean);
  }

  /**
   * Gibt alle Events mit rival_exists Condition.
   * @returns {Array<Object>}
   */
  getRivalEvents() {
    return Array.from(this._rivalEvents).map(id => this.getById(id)).filter(Boolean);
  }
}