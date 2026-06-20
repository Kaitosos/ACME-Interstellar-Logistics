/**
 * Game - Haupt-UI Klasse. Initialisiert alles, rendert Views, handhabt Interaktionen via Event Delegation.
 * Nutzt EventBus für Kommunikation mit GameLoop / Managern.
 */
import { ConfigLoader } from '../config/ConfigLoader.js';
import { GameState } from '../core/GameState.js';
import { EventBus } from '../core/EventBus.js';
import { GameLoop } from '../game/GameLoop.js';
import { SaveManager } from '../storage/SaveManager.js';
import { UniverseGenerator } from '../universe/UniverseGenerator.js';
import { SeededRNG } from '../core/SeededRNG.js';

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
    this.canvas = null;
    this.ctx = null;
    this.planetsOnMap = [];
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
    this._setupStarMap();
    this._setupSaveLoad();

    this.renderAll();
    this._updateHUD();
    this._showWelcomeToast();

    setTimeout(() => {
      if (this.state.tradeRoutes.length === 0 && this.state.ownedShips.length > 0) {
        const from = this.state.universe.planets[0].id;
        const to = this.state.universe.planets[1].id;
        this.gameLoop.routeManager.planRoute(from, to, 'planet', [this.state.ownedShips[0].id], 10);
        this.renderAll();
      }
    }, 800);

    console.log('%c[ACME] Game initialized. Seed:', 'color:#00f0ff', seed);
  }

  _applyStartingPath(pathId) {
    const paths = this.config.get('starting_paths').paths || [];
    const path = paths.find(p => p.id === pathId) || paths[0];
    if (!path) return;

    const capital = this.state.seniorMode && path.senior_mode_override ? path.senior_mode_override.starting_capital : path.starting_capital;
    this.state.company.capital = capital;

    const shipIds = this.state.seniorMode && path.senior_mode_override ? path.senior_mode_override.starting_ships : path.starting_ships;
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
        // P1 Fix #14: Prevent invalid phase changes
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
      } else if (action === 'confirm-phase2') {
        this._switchPhase(3);
      } else if (action === 'end-phase3') {
        this._endRound();
      } else if (action === 'save-game') {
        this._saveGame();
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
    if (embSel) embSel.addEventListener('change', () => this._updateRoutePreview());

    const targetSel = document.getElementById('route-target');
    if (targetSel) targetSel.addEventListener('change', () => this._updateRoutePreview());
  }

  _isValidPhaseTransition(targetPhase) {
    // Allow only logical forward transitions or reset after round end
    if (targetPhase === this.currentPhase + 1) return true;
    if (this.currentPhase === 3 && targetPhase === 1) return true; // after round end
    return false;
  }

  _setupStarMap() {
    this.canvas = document.getElementById('starmap');
    this.ctx = this.canvas.getContext('2d', { alpha: true });

    this.canvas.addEventListener('click', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      this._handleStarMapClick(x, y);
    });

    setTimeout(() => this._drawStarMap(), 100);
  }

  // ... rest of the file remains the same ...

  _switchPhase(phase) {
    this.currentPhase = phase;
    document.querySelectorAll('#phase1-view, #phase2-view, #phase3-view').forEach(el => el.classList.add('hidden'));
    
    if (phase === 1) {
      document.getElementById('phase1-view').classList.remove('hidden');
      this.gameLoop.startPhase1();
    } else if (phase === 2) {
      document.getElementById('phase2-view').classList.remove('hidden');
      const p2 = this.gameLoop.endPhase1();
      this._renderPhase2(p2);
    } else if (phase === 3) {
      document.getElementById('phase3-view').classList.remove('hidden');
      const p3 = this.gameLoop.endPhase2();
      this._renderPhase3(p3);
    }

    document.querySelectorAll('.phase-btn').forEach(b => b.classList.toggle('active', parseInt(b.dataset.phase) === phase));
  }

  // ... (rest of methods unchanged for brevity in this simulation)
}