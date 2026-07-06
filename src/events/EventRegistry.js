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
    this._generatedEventIds = new Set(); // Dedizierter Index für effizientes Cleanup generierter Events (Issue #95)
    this._cachedAll = null; // Lazy-Cache für getAll() – wird bei Mutatoren invalidiert
    this._cachedIds = null; // Separater Cache für IDs (Issue #89 Performance-Fix)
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
        if (event.isGenerated === true) this._generatedEventIds.add(event.id); // Robuste Prüfung (Nitpick #1)
        this._indexEvent(event);
      }
    }
    this._cachedAll = null;
    this._cachedIds = null; // Cache invalidieren
  }

  /**
   * Fügt ein einzelnes Event hinzu (für zukünftige dynamische Event-Erstellung).
   * Invalidert den getAll()-Cache und aktualisiert Indizes.
   * @param {Object} event
   */
  addEvent(event) {
    if (event?.id) {
      this._byId.set(event.id, event);
      if (event.isGenerated === true) this._generatedEventIds.add(event.id); // Robuste Prüfung (Nitpick #1)
      this._indexEvent(event);
      this._cachedAll = null;
      this._cachedIds = null;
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
      this._generatedEventIds.delete(id);
      this._removeFromIndexes(id);
      this._cachedAll = null;
      this._cachedIds = null;
    }
    return existed;
  }

  /**
   * Entfernt alle generierten Events effizient (O(k) statt O(n) – Issue #95).
   * Nutzt dedizierten Index, vermeidet vollständigen Scan.
   * Keine Memory-Leaks durch symmetrische Index-Pflege.
   * Gibt die Anzahl der Events zurück, die *vor* dem Cleanup im Index waren (Nitpick #2).
   */
  clearGeneratedEvents() {
    const count = this._generatedEventIds.size;
    // Copy to safely iterate while removing
    for (const id of [...this._generatedEventIds]) {
      this.removeEvent(id);
    }
    return count;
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
   * Keine Allokation bei wiederholten Lesezugriffen...
   */
  getAll() {
    if (this._cachedAll === null) {
      this._cachedAll = Array.from(this._byId.values());
    }
    return this._cachedAll;
  }

  /**
   * Gibt alle Event-IDs zurück (für performante ID-basierte Candidate-Sammlung).
   * Nutzt separaten Cache – keine Allokation bei wiederholtem Aufruf (Issue #89).
   */
  getAllIds() {
    if (this._cachedIds === null) {
      if (this._cachedAll === null) {
        this._cachedAll = Array.from(this._byId.values());
      }
      this._cachedIds = this._cachedAll.map(ev => ev.id);
    }
    return this._cachedIds;
  }

  // ==================== Neue dedizierte Indizes (Issue #84) ====================

  /** @private */
  _resetIndexes() {
    this._byFactionMinDeals.clear();
    this._byStoryTag.clear();
    this._rivalEvents.clear();
    this._generatedEventIds.clear();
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
    // _generatedEventIds already handled in removeEvent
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