/**
 * CandidateCollector – Zentrale, performante Sammlung von Event-Kandidaten.
 * ID-only Pipeline, zentrale Index-Nutzung, minimale Allokationen.
 * Ersetzt die komplexe Logik aus _getIndexedCandidates() (Issue #103).
 * Klare, deskriptive Methoden für sofortige Verständlichkeit.
 */
export class CandidateCollector {
  constructor(eventRegistry, state) {
    this.registry = eventRegistry;
    this.state = state;
    // Placeholder für zukünftige Cache-Invalidierung (z.B. Timestamp oder dirty-Flag)
    this._lastStateHash = null;
  }

  /**
   * Sammelt einzigartige Event-IDs basierend auf aktuellem State und relevanten Planeten.
   * Delegiert an dedizierte Registry-Indizes für maximale Performance.
   * @param {Set<string>} relevantPlanetIds
   * @returns {Array<Object>} Events (dedupliziert, gefiltert)
   */
  getIndexedCandidates(relevantPlanetIds) {
    const candidateIds = new Set();

    this._addFromRivals(candidateIds);
    this._addFromStoryTags(candidateIds);
    this._addFromFactionDeals(candidateIds);
    this._addFromThresholds(candidateIds);
    this._addFromPlanets(candidateIds, relevantPlanetIds);

    return Array.from(candidateIds)
      .map(id => this.registry.getById(id))
      .filter(Boolean);
  }

  /** @private */
  _addFromRivals(candidateIds) {
    for (const ev of this.registry.getRivalEvents()) {
      candidateIds.add(ev.id);
    }
  }

  /** @private */
  _addFromStoryTags(candidateIds) {
    const storyTags = this.state.storyTags || [];
    for (const tag of storyTags) {
      if (typeof tag === 'string') {
        for (const ev of this.registry.getEventsWithStoryTag(tag)) {
          candidateIds.add(ev.id);
        }
      }
    }
  }

  /** @private */
  _addFromFactionDeals(candidateIds) {
    const dealsPerFaction = this.state.blackmarketMetrics?.dealsPerFaction || {};
    for (const [fid, deals] of Object.entries(dealsPerFaction)) {
      if (deals > 0) {
        for (const ev of this.registry.getEventsByFactionMinDeals(fid, deals)) {
          candidateIds.add(ev.id);
        }
      }
    }
  }

  /** @private */
  _addFromThresholds(candidateIds) {
    const corruptionScore = this.state.player?.corruptionScore ?? 0;
    for (const ev of this.registry.getEventsByCorruptionScoreMin(corruptionScore)) {
      candidateIds.add(ev.id);
    }

    const auditRisk = this.state.company?.auditRisk ?? 10;
    for (const ev of this.registry.getEventsByAuditRiskMin(auditRisk)) {
      candidateIds.add(ev.id);
    }

    const boardConfidence = this.state.company?.boardConfidence ?? 0;
    for (const ev of this.registry.getEventsByBoardConfidenceMax(boardConfidence)) {
      candidateIds.add(ev.id);
    }

    const consecutiveDeals = this.state.blackmarketMetrics?.consecutiveDeals ?? 0;
    for (const ev of this.registry.getEventsByBlackmarketRoundsMin(consecutiveDeals)) {
      candidateIds.add(ev.id);
    }

    const activeAffairs = typeof this.state.getActiveAffairsCount === 'function'
      ? this.state.getActiveAffairsCount()
      : 0;
    for (const ev of this.registry.getEventsByActiveAffairsMin(activeAffairs)) {
      candidateIds.add(ev.id);
    }
  }

  /** @private */
  _addFromPlanets(candidateIds, relevantPlanetIds) {
    for (const pid of relevantPlanetIds) {
      for (const ev of this.registry.getEventsByPlanetId(pid)) {
        candidateIds.add(ev.id);
      }
    }
  }

  /**
   * Einfache Dirty-Check (kann später mit Hash/Timestamp erweitert werden).
   * @returns {boolean}
   */
  isDirty() {
    return true; // Zunächst immer frisch (minimaler Scope für #103)
  }
}
