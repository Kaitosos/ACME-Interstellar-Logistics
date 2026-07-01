/**
 * EventRegistry – Schneller ID-basierter Zugriff auf Event-Definitionen.
 * Nutzt interne Map für echten O(1)-Lookup + gecachtes Array für getAll().
 * Teil der Event-Skalierbarkeits-Roadmap (Phase 1, Issue #75).
 *
 * Erweitert um Condition-Indizes für effiziente Vorfilterung (Issue #77 X3).
 * Die Indizes ermöglichen es checkTriggers(), Events mit bestimmten Conditions
 * frühzeitig auszuschließen, ohne _conditionsMet() aufzurufen.
 */
export class EventRegistry {
  constructor() {
    this._byId = new Map();
    this._cachedAll = null; // Lazy-Cache für getAll() – wird bei Mutatoren invalidiert

    // Condition-Indizes für Vorfilterung in checkTriggers() (Issue #77 X3)
    // Erweiterbar: Weitere Condition-Typen können hier analog hinzugefügt werden.
    this._factionConditionIndex = new Map();   // factionId (string) -> Set<eventId>
    this._storyTagConditionIndex = new Map();  // tag (string) -> Set<eventId>
  }

  /**
   * Befüllt den Index mit allen Events (wird im EventEngine-Constructor aufgerufen).
   * Invalidert den getAll()-Cache und baut die Condition-Indizes neu auf.
   * @param {Array<Object>} eventsArray
   */
  loadEvents(eventsArray = []) {
    this._byId.clear();
    for (const event of eventsArray) {
      if (event?.id) {
        this._byId.set(event.id, event);
      }
    }
    this._buildConditionIndexes();
    this._cachedAll = null; // Cache invalidieren
  }

  /**
   * Fügt ein einzelnes Event hinzu (für zukünftige dynamische Event-Erstellung).
   * Invalidert den getAll()-Cache.
   * Hinweis: Condition-Indizes werden bei addEvent() derzeit NICHT aktualisiert
   * (da dynamische Events aktuell nicht verwendet werden). Bei Bedarf später erweitern.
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

  /**
   * Baut die Condition-Indizes für effiziente Vorfilterung auf.
   * Wird nur bei loadEvents() aufgerufen (Initialisierungspfad).
   * Private – keine direkte Mutation von außen.
   */
  _buildConditionIndexes() {
    this._factionConditionIndex.clear();
    this._storyTagConditionIndex.clear();

    for (const [id, event] of this._byId) {
      const conds = event.trigger_conditions || {};

      // Index für blackmarket_deals_with_faction_min (häufigste faction-spezifische Condition)
      const factionCond = conds.blackmarket_deals_with_faction_min;
      if (factionCond && factionCond.faction_id != null) {
        const fid = String(factionCond.faction_id);
        if (!this._factionConditionIndex.has(fid)) {
          this._factionConditionIndex.set(fid, new Set());
        }
        this._factionConditionIndex.get(fid).add(id);
      }

      // Index für story_tag_exists
      if (conds.story_tag_exists != null) {
        const tag = String(conds.story_tag_exists);
        if (!this._storyTagConditionIndex.has(tag)) {
          this._storyTagConditionIndex.set(tag, new Set());
        }
        this._storyTagConditionIndex.get(tag).add(id);
      }
    }
  }

  /**
   * Gibt alle Event-IDs zurück, die eine blackmarket_deals_with_faction_min-Condition
   * für die angegebene Faction haben. Für Vorfilterung in checkTriggers().
   * @param {string|number} factionId
   * @returns {Set<string|number>}
   */
  getEventIdsForFactionCondition(factionId) {
    return this._factionConditionIndex.get(String(factionId)) || new Set();
  }

  /**
   * Gibt alle Event-IDs zurück, die eine story_tag_exists-Condition für den angegebenen Tag haben.
   * @param {string} tag
   * @returns {Set<string|number>}
   */
  getEventIdsForStoryTagCondition(tag) {
    return this._storyTagConditionIndex.get(String(tag)) || new Set();
  }
}