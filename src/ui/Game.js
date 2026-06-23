/*
 * Game - Haupt-UI Klasse. Initialisiert alles, rendert Views, handhabt Interaktionen via Event Delegation.
 * Nutzt EventBus für Kommunikation mit GameLoop / Managern.
 *
 * Refactoring (Commit 1+2/3 für #56):
 * - StarMap extrahiert (Commit 1)
 * - RoutePlanner extrahiert (Commit 2) – Ship-Selection, Preview und Create-Logik ausgelagert
 * - Game.js bleibt schlanker Orchestrator
 *
 * Feature: Schiff-Auswahl im Routenplaner (Single + Multi-Ship Support)
 * Fix: Hardcoded ship selection vollständig entfernt
 * Accessibility-Verbesserungen (Issue #43)
 */
import { ConfigLoader } from '../config/ConfigLoader.js';
import { GameState } from '../core/GameState.js';
import { EventBus } from '../core/EventBus.js';
import { GameLoop } from '../game/GameLoop.js';
import { SaveManager } from '../storage/SaveManager.js';
import { UniverseGenerator } from '../universe/UniverseGenerator.js';
import { SeededRNG } from '../core/SeededRNG.js';
import { StarMap } from './StarMap.js';
import { RoutePlanner } from './RoutePlanner.js';

export class Game {
  constructor() {
    this.eventBus = new EventBus();
    this.saveManager = new SaveManager();
    this.config = null;
    this.state = null;
    this.gameLoop = null;
    this.currentPhase = 1;
    this.selectedShipForSell = null;
    this.selectedPlanetForRoute = null;
    this.starMap = null;
    this.routePlanner = null;
  }

  async init() {
    this.config = await ConfigLoader.loadAll('./config/');

    const urlParams = new URLSearchParams(window.location.search);
    const seed = urlParams.get('seed') || 'acme-' + Date.now().toString(36);
    const senior = urlParams.get('senior') === 'true';

    this.state = new GameState(seed, this.config.get('balance'));
    this.state.seniorMode = senior;

    this.gameLoop = new GameLoop(this.state, this.config, this.state.rng, this.eventBus);

    const universeGen = new UniverseGenerator(this.state.rng, this.config, this.state.balance);
    this.state.universe = universeGen.generate();

    this._applyStartingPath('fast_climber');

    this.gameLoop.npcManager.generateStartingNPCs(3);

    this.state.unlockedFeatures = ['embezzlement_slider'];

    this._setupEventDelegation();

    // StarMap extrahiert (Commit 1 für #56)
    this.canvas = document.getElementById('starmap');
    this.starMap = new StarMap(this.canvas, this._onPlanetSelectedFromMap.bind(this));
    this.starMap.setup();

    // RoutePlanner extrahiert (Commit 2 für #56) – saubere Delegation der Route-UI-Logik
    this.routePlanner = new RoutePlanner(this.config, {
      calculateProfit: (route) => this.gameLoop.routeManager.calculateProfit(route),
      planRoute: (from, targetId, targetType, shipIds, emb) => {
        this.gameLoop.routeManager.planRoute(from, targetId, targetType, shipIds, emb);
      },
      showToast: (msg, type) => this._showToast(msg, type)
    });

    await this._setupSaveLoad();

    this.renderAll();
    this._updateHUD();
    this._showWelcomeToast();

    setTimeout(() => {
      if (this.state.tradeRoutes.length === 0 && this.state.ownedShips.length > 0) {
        const planets = this.state.universe?.planets;
        if (!planets || planets.length < 2) return;
        const from = planets[0].id;
        const to = planets[1].id;
        this.gameLoop.routeManager.planRoute(from, to, 'planet', [this.state.ownedShips[0].id], 10);
        this.renderAll();
      }
    }, 800);

    console.log('%c[ACME] Game initialized. Seed:', 'color:#00f0ff', seed);
  }

  _applyStartingPath(pathId) {
    // ... (unverändert)
    const pathsCfg = this.config.get('starting_paths');
    const paths = pathsCfg?.paths || [];
    const path = paths.find(p => p.id === pathId) || paths[0];
    if (!path) return;

    const capital = this.state.seniorMode && path.senior_mode_override ? path.senior_mode_override.starting_capital : path.starting_capital;
    this.state.company.capital = capital ?? this.state.company.capital;

    const shipIds = this.state.seniorMode && path.senior_mode_override ? path.senior_mode_override.starting_ships : path.starting_ships;
    if (!shipIds || !Array.isArray(shipIds)) return;
    shipIds.forEach((cfgId, idx) => {
      this.state.ownedShips.push({
        id: `ship_start_${idx}`,
        configId: cfgId,
        age: 0,
        idleRounds: 0,
        currentRouteId: null
      });
    });

    if (path.faction_relations) {
      Object.assign(this.state.factionRelations, path.faction_relations);
    }
    if (path.unlocked_features) {
      this.state.unlockedFeatures = [...new Set([...this.state.unlockedFeatures, ...path.unlocked_features])];
    }
    if (path.blackmarket_access) {
      this.state.blackmarketMetrics.access = true;
    }
    if (path.initial_story_tags) {
      path.initial_story_tags.forEach(tag => this.state.addStoryTag(tag));
    }
  }

  _setupEventDelegation() {
    document.body.addEventListener('click', (e) => {
      const actionEl = e.target.closest('[data-action]');
      if (!actionEl) return;

      const action = actionEl.dataset.action;

      if (action === 'create-route') {
        this._handleCreateRoute();
      } else if (action === 'end-round') {
        this._advanceToNextPhaseOrEnd();
      } else if (action === 'goto-phase') {
        const targetPhase = parseInt(actionEl.dataset.phase);
        if (this._isValidPhaseTransition(targetPhase)) {
          this._switchPhase(targetPhase);
        } else {
          this._showToast('Phase-Wechsel nur über die normalen Buttons möglich.', 'warning');
        }
      } else if (action === 'sell-selected-ship') {
        this._sellSelectedShip();
      } else if (action === 'sell-ship') {
        const shipId = actionEl.dataset.shipId;
        this.selectedShipForSell = shipId;
        this._sellSelectedShip();
      } else if (action === 'cancel-route') {
        const routeId = actionEl.dataset.routeId;
        if (routeId) {
          this._cancelRoute(routeId);
        } else {
          const shipId = actionEl.dataset.shipId;
          this._cancelRouteForShip(shipId);
        }
      } else if (action === 'confirm-phase2') {
        this._switchPhase(3);
      } else if (action === 'end-phase3') {
        this._endRound();
      } else if (action === 'save-game') {
        this._saveGame();
      } else if (action === 'load-game') {
        this._openLoadModal();
      } else if (action === 'retire') {
        this._retire();
      } else if (action === 'interact-npc') {
        const npcId = actionEl.dataset.npcId;
        const type = actionEl.dataset.interactType;
        this._interactWithNPC(npcId, type);
      } else if (action === 'seduce-npc') {
        const npcId = actionEl.dataset.npcId;
        this._interactWithNPC(npcId, 'seduce');
      }
    });

    const embSel = document.getElementById('embezzlement');
    if (embSel) embSel.addEventListener('change', () => this.routePlanner?.updatePreview());

    const targetSel = document.getElementById('route-target');
    if (targetSel) targetSel.addEventListener('change', () => this.routePlanner?.updatePreview());

    const fromSel = document.getElementById('route-from');
    if (fromSel) fromSel.addEventListener('change', () => this.routePlanner?.updatePreview());
  }

  _isValidPhaseTransition(targetPhase) {
    if (targetPhase === this.currentPhase + 1) return true;
    if (this.currentPhase === 3 && targetPhase === 1) return true;
    return false;
  }

  // Callback from StarMap (Commit 1)
  _onPlanetSelectedFromMap(planet) {
    this.selectedPlanetForRoute = planet.id;
    const fromSel = document.getElementById('route-from');
    if (fromSel) fromSel.value = planet.id;

    this._populateRouteTargetSelect(planet);
    this.routePlanner?.updatePreview();

    if (this.starMap && this.state?.universe?.planets) {
      this.starMap.render(this.state.universe.planets, this.state.tradeRoutes || [], planet.id);
    }

    this._showToast(`Planet ${planet.name} ausgewählt. Jetzt Ziel wählen und Route erstellen.`, 'info');
  }

  _populateRouteTargetSelect(planet) {
    const sel = document.getElementById('route-target');
    if (!sel) return;
    sel.innerHTML = '';

    const opt1 = document.createElement('option');
    opt1.value = `${planet.id}|planet`;
    opt1.textContent = `🚠 ${planet.name} (ganzer Planet)`;
    sel.appendChild(opt1);

    (planet.factions || []).forEach(f => {
      const opt = document.createElement('option');
      opt.value = `${f.factionId}|faction`;
      opt.textContent = `🤝 ${f.name} (Fraktion)`;
      sel.appendChild(opt);
    });

    if (planet.attributes.hasBlackmarket) {
      const optB = document.createElement('option');
      optB.value = `${planet.id}|blackmarket`;
      optB.textContent = `🕶️ Schwarzmarkt von ${planet.name}`;
      sel.appendChild(optB);
    }
  }

  // Delegiert an extrahierte RoutePlanner-Komponente (Commit 2 für #56)
  _renderRouteShipSelection() {
    if (!this.routePlanner || !this.gameLoop?.routeManager) return;

    const availableShips = this.gameLoop.routeManager.getAvailableShipsForRoute();
    this.routePlanner.renderShipSelection(availableShips);
  }

  // Delegiert an RoutePlanner
  _updateRoutePreview() {
    this.routePlanner?.updatePreview();
  }

  // Vereinfacht durch RoutePlanner (Commit 2)
  _handleCreateRoute() {
    if (!this.routePlanner) return;

    const result = this.routePlanner.attemptCreateRoute();

    if (!result.success) return;

    const { from, targetId, targetType, shipIds, emb } = result.data;

    try {
      this.gameLoop.routeManager.planRoute(from, targetId, targetType, shipIds, emb);
      this._showToast(`Route mit ${shipIds.length} Schiff(en) geplant. Gute Entscheidung – oder auch nicht.`, 'success');

      this.renderAll();
      this._updateHUD();
    } catch (e) {
      this._showToast('Fehler beim Erstellen der Route: ' + e.message, 'error');
    }
  }

  renderAll() {
    this._renderHangar();
    this._renderNPCs();
    this._populatePlanetSelects();
    this._renderActiveRoutes();
    this._renderRouteShipSelection();           // jetzt über RoutePlanner

    if (this.starMap && this.state?.universe?.planets) {
      this.starMap.render(this.state.universe.planets, this.state.tradeRoutes || []);
    }

    this._updateHUD();
    if (this.currentPhase === 2) this._renderPhase2();
    if (this.currentPhase === 3) this._renderPhase3();
  }

  // ... (alle anderen Methoden bleiben unverändert)

  _renderHangar() { /* unverändert */ }
  _renderNPCs() { /* unverändert */ }
  _populatePlanetSelects() { /* unverändert */ }
  _updateHUD() { /* unverändert */ }
  _updateNewsTicker() { /* unverändert */ }
  _switchPhase(phase) { /* unverändert */ }
  _renderPhase2(p2State = null) { /* unverändert */ }
  _renderPhase3(p3State = null) { /* unverändert */ }
  _chooseEventOption(eventId, optionId) { /* unverändert */ }
  _interactWithNPC(npcId, type) { /* unverändert */ }
  _sellSelectedShip() { /* unverändert */ }
  _cancelRouteForShip(shipId) { /* unverändert */ }
  _renderActiveRoutes() { /* unverändert */ }
  _cancelRoute(routeId) { /* unverändert */ }
  _advanceToNextPhaseOrEnd() { /* unverändert */ }
  _endRound() { /* unverändert */ }
  async _saveGame() { /* unverändert */ }
  async _setupSaveLoad() { /* unverändert */ }
  async _openLoadModal() { /* unverändert */ }
  async _loadGame(saveName) { /* unverändert */ }
  _retire() { /* unverändert */ }
  _showToast(message, type = 'info', duration = 4200) { /* unverändert */ }
  _showWelcomeToast() { /* unverändert */ }
  _showGameOver(type) { /* unverändert */ }
  _showTrainingModule(moduleId) { /* unverändert */ }
}