/**
 * CandidateCollector – Zentrale, performante Sammlung von Event-Kandidaten.
 * ID-only Pipeline + Collector-Pattern (addFrom* + getUnique*).
 * Ersetzt die komplexe Logik aus _getIndexedCandidates() (Issue #103).
 *
 * API orientiert sich an den Akzeptanzkriterien von #103:
 *   addFromPlanetIds, addFromRivals, addFromStoryTags, addFromThresholds,
 *   getUniqueEventIds(), getUniqueEvents()
 *
 * Interne Implementierung nutzt private _add*-Helfer für extreme Lesbarkeit.
 * Future-proof mit isDirty() / _lastStateHash Placeholder.
 */
export class CandidateCollector {
  constructor(eventRegistry, state) {
    this.registry = eventRegistry;
    this.state = state;
    this._candidateIds = new Set();
    this._lastStateHash = null;
  }

  /**
   * Setzt den Collector zurück (für Wiederverwendung in checkTriggers).
   */
  reset() {
    this._candidateIds.clear();
  }

  /**
   * Fügt Events aus planet-spezifischen Indizes hinzu.
   * @param {Set<string>|string[]} planetIds
   */
  addFromPlanetIds(planetIds) {
    const ids = planetIds instanceof Set ? planetIds : new Set(planetIds || []);
    for (const pid of ids) {
      for (const ev of this.registry.getEventsByPlanetId(pid)) {
        this._candidateIds.add(ev.id);
      }
    }
  }

  /**
   * Fügt alle Rival-Events hinzu.
   */
  addFromRivals() {
    for (const ev of this.registry.getRivalEvents()) {
      this._candidateIds.add(ev.id);
    }
  }

  /**
   * Fügt Events für alle aktuellen Story-Tags hinzu.
   */
  addFromStoryTags() {
    const storyTags = this.state.storyTags || [];
    for (const tag of storyTags) {
      if (typeof tag === 'string') {
        for (const ev of this.registry.getEventsWithStoryTag(tag)) {
          this._candidateIds.add(ev.id);
        }
      }
    }
  }

  /**
   * Fügt Events aus allen Threshold-Indizes hinzu (corruption, audit, board, blackmarket, affairs).
   */
  addFromThresholds() {
    const corruptionScore = this.state.player?.corruptionScore ?? 0;
    for (const ev of this.registry.getEventsByCorruptionScoreMin(corruptionScore)) {
      this._candidateIds.add(ev.id);
    }

    const auditRisk = this.state.company?.auditRisk ?? 10;
    for (const ev of this.registry.getEventsByAuditRiskMin(auditRisk)) {
      this._candidateIds.add(ev.id);
    }

    const boardConfidence = this.state.company?.boardConfidence ?? 0;
    for (const ev of this.registry.getEventsByBoardConfidenceMax(boardConfidence)) {
      this._candidateIds.add(ev.id);
    }

    const consecutiveDeals = this.state.blackmarketMetrics?.consecutiveDeals ?? 0;
    for (const ev of this.registry.getEventsByBlackmarketRoundsMin(consecutiveDeals)) {
      this._candidateIds.add(ev.id);
    }

    const activeAffairs = typeof this.state.getActiveAffairsCount === 'function'
      ? this.state.getActiveAffairsCount()
      : 0;
    for (const ev of this.registry.getEventsByActiveAffairsMin(activeAffairs)) {
      this._candidateIds.add(ev.id);
    }
  }

  /**
   * Fügt globale und Tutorial-Events hinzu, die keine restriktiven Indizes benötigen.
   */
  addFromGlobalsAndTutorials() {
    if (typeof this.registry.getAll === 'function') {
      for (const ev of this.registry.getAll()) {
        const conds = ev.trigger_conditions || {};
        if (ev.category === 'tutorial' || (!conds.planet_id && !conds.rival_exists && !conds.story_tag_exists)) {
          this._candidateIds.add(ev.id);
        }
      }
    }
  }

  /**
   * Gibt alle gesammelten eindeutigen Event-IDs zurück.
   * @returns {string[]}
   */
  getUniqueEventIds() {
    return Array.from(this._candidateIds);
  }

  /**
   * Gibt alle gesammelten eindeutigen Events zurück (mit Objekten).
   * @returns {Array<Object>}
   */
  getUniqueEvents() {
    return Array.from(this._candidateIds)
      .map(id => this.registry.getById(id))
      .filter(Boolean);
  }

  /**
   * Einfache Dirty-Check (kann später mit Hash/Timestamp erweitert werden).
   * Für Issue #103 zunächst immer true, mit klarem Placeholder.
   */
  isDirty() {
    // TODO: Implementiere echten State-Hash-Vergleich für echte Invalidierung
    return true;
  }
}
