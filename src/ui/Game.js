/*
 * Game - Haupt-UI Klasse. Initialisiert alles, rendert Views, handhabt Interaktionen via Event Delegation.
 * Nutzt EventBus für Kommunikation mit GameLoop / Managern.
 *
 * Refactoring für Issue #56:
 * - StarMap extrahiert (saubere, fokussierte Komponente)
 * - RoutePlanner extrahiert (Multi-Ship-Select, Preview, Validation)
 * - Event-Handling mit actionHandlers-Map (kein monolithischer Switch mehr)
 * - Game.js als schlanker Orchestrator
 *
 * Review Fixes: Duplikate entfernt, Initialisierungsreihenfolge korrigiert, Dead Code bereinigt.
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

    this._lastFocusedElement = null; // Accessibility (Issue #53): Fokus-Element merken für Restore nach Modal-Schließung
    this._modalFocusTrapSetup = false; // Guard gegen mehrfache Listener-Registrierung

    this.actionHandlers = {
      'create-route': () => this._handleCreateRoute(),
      'end-round': () => this._advanceToNextPhaseOrEnd(),
      'goto-phase': (el) => this._handleGotoPhase(el),
      'sell-selected-ship': () => this._sellSelectedShip(),
      'sell-ship': (el) => this._handleSellShip(el),
      'cancel-route': (el) => this._handleCancelRoute(el),
      'confirm-phase2': () => this._switchPhase(3),
      'end-phase3': () => this._endRound(),
      'save-game': () => this._saveGame(),
      'load-game': () => this._openLoadModal(),
      'retire': () => this._retire(),
      'interact-npc': (el) => this._handleInteractNpc(el),
      'seduce-npc': (el) => this._handleSeduceNpc(el),
    };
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

    // #97 Sanity-Check + robuster Fallback: Niemals leere Map (Defense-in-Depth)
    if (!this.state.universe?.planets?.length) {
      console.error('[Game] Universe generation failed – empty planets. Creating minimal fallback.');
      this._showToast('Universum-Generierung fehlgeschlagen. Minimales Universum wird verwendet.', 'warning');
      this.state.universe = this._createMinimalUniverse();
    }

    if (!Array.isArray(this.state.unlockedFeatures)) {
      this.state.unlockedFeatures = [];
    }

    this._applyStartingPath('fast_climber');

    this.gameLoop.npcManager.generateStartingNPCs(3);

    // Onboarding-Feedback: Auf Feature-Unlock aus Tutorial-Events reagieren
    this.eventBus.on('onboarding:featureUnlocked', (data) => {
      if (data && data.feature) {
        this._showToast(`Neues Feature freigeschaltet: ${data.feature}`, 'success', 3500);
        this.renderAll(); // Aktualisiert sofort das NPC-Panel, den Embezzlement-Slider und das Audit-HUD
      }
    });

    // FIX (Review): RoutePlanner + StarMap VOR Event-Delegation erzeugen
    const canvas = document.getElementById('starmap');
    this.starMap = new StarMap(canvas, this._onPlanetSelectedFromMap.bind(this));
    this.starMap.setup();

    this.routePlanner = new RoutePlanner(this.config, {
      calculateProfit: (route) => this.gameLoop.routeManager.calculateProfit(route),
      planRoute: (from, targetId, targetType, shipIds, emb) => {
        this.gameLoop.routeManager.planRoute(from, targetId, targetType, shipIds, emb);
      },
      showToast: (msg, type) => this._showToast(msg, type)
    });

    this._setupEventDelegation();

    this._setupModalFocusTrap(); // Accessibility (Issue #53): Zentrale Focus-Trap + Escape + Restore für alle Modals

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

  /**
   * #97: Erstellt Minimal-Universum mit 2 Planeten für Fallback (verhindert leere UI).
   */
  _createMinimalUniverse() {
    return {
      planets: [
        {
          id: 'fallback_0', name: 'Terra Prime', location: {x: 200, y: 200},
          attributes: {}, factions: []
        },
        {
          id: 'fallback_1', name: 'Neo Mars', location: {x: 600, y: 300},
          attributes: {}, factions: []
        }
      ],
      distances: {'fallback_0:fallback_1': 5, 'fallback_1:fallback_0': 5}
    };
  }

  _applyStartingPath(pathId) {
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
      const handler = this.actionHandlers[action];

      if (handler) {
        handler(actionEl);
      }
    });

    const embSel = document.getElementById('embezzlement');
    if (embSel) embSel.addEventListener('change', () => this.routePlanner?.updatePreview());

    const targetSel = document.getElementById('route-target');
    if (targetSel) targetSel.addEventListener('change', () => this.routePlanner?.updatePreview());

    const fromSel = document.getElementById('route-from');
    if (fromSel) {
      fromSel.addEventListener('change', () => {
        const selectedId = fromSel.value;
        const planet = this.state.universe?.planets?.find(p => p.id === selectedId);
        if (planet) {
          this._populateRouteTargetSelect(planet);
        }
        this.routePlanner?.updatePreview();
      });
    }
  }

  _isValidPhaseTransition(targetPhase) {
    if (targetPhase === this.currentPhase + 1) return true;
    if (this.currentPhase === 3 && targetPhase === 1) return true;
    return false;
  }

  _handleGotoPhase(el) {
    const targetPhase = parseInt(el.dataset.phase);
    if (this._isValidPhaseTransition(targetPhase)) {
      this._switchPhase(targetPhase);
    } else {
      this._showToast('Phase-Wechsel nur über die normalen Buttons möglich.', 'warning');
    }
  }

  _handleSellShip(el) {
    const shipId = el.dataset.shipId;
    this.selectedShipForSell = shipId;
    this._sellSelectedShip();
  }

  _handleCancelRoute(el) {
    const routeId = el.dataset.routeId;
    if (routeId) {
      this._cancelRoute(routeId);
    } else {
      const shipId = el.dataset.shipId;
      this._cancelRouteForShip(shipId);
    }
  }

  _handleInteractNpc(el) {
    const npcId = el.dataset.npcId;
    const type = el.dataset.interactType;
    this._interactWithNPC(npcId, type);
  }

  _handleSeduceNpc(el) {
    const npcId = el.dataset.npcId;
    this._interactWithNPC(npcId, 'seduce');
  }

  // Callback von StarMap (saubere Delegation)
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

  _populatePlanetSelects() {
    const fromSel = document.getElementById('route-from');
    if (!fromSel) return;

    // Only populate if it hasn't been populated yet to avoid resetting selection on every renderAll()
    if (fromSel.children.length > 0) return;

    const planets = this.state.universe?.planets || [];
    planets.forEach(p => {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.name;
      fromSel.appendChild(opt);
    });

    if (planets.length > 0) {
      const firstPlanet = planets[0];
      this.selectedPlanetForRoute = firstPlanet.id;
      this._populateRouteTargetSelect(firstPlanet);
    }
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

    if (planet.attributes.hasBlackmarket && this.state?.unlockedFeatures?.includes('black_market_option')) {
      const optB = document.createElement('option');
      optB.value = `${planet.id}|blackmarket`;
      optB.textContent = `🕶️ Schwarzmarkt von ${planet.name}`;
      sel.appendChild(optB);
    }
  }

  _renderRouteShipSelection() {
    if (!this.routePlanner || !this.gameLoop?.routeManager) return;
    const availableShips = this.gameLoop.routeManager.getAvailableShipsForRoute();
    this.routePlanner.renderShipSelection(availableShips);
  }

  _updateRoutePreview() {
    this.routePlanner?.updatePreview();
  }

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
    this._renderRouteShipSelection();

    if (this.starMap && this.state?.universe?.planets) {
      this.starMap.render(this.state.universe.planets, this.state.tradeRoutes || []);
    }

    // Apply progressive disclosure visibility toggles
    const npcContainer = document.getElementById('npc-card-container');
    if (npcContainer) {
      if (this.state?.unlockedFeatures?.includes('npc_panel')) {
        npcContainer.classList.remove('hidden');
      } else {
        npcContainer.classList.add('hidden');
      }
    }

    const embContainer = document.getElementById('route-embezzlement-container');
    if (embContainer) {
      if (this.state?.unlockedFeatures?.includes('embezzlement_slider')) {
        embContainer.classList.remove('hidden');
      } else {
        embContainer.classList.add('hidden');
        const embSelect = document.getElementById('embezzlement');
        if (embSelect) embSelect.value = "0";
      }
    }

    this._updateHUD();
    if (this.currentPhase === 2) this._renderPhase2();
    if (this.currentPhase === 3) this._renderPhase3();
  }

  _renderHangar() {
    const container = document.getElementById('hangar-list');
    if (!container) return;
    container.innerHTML = '';

    this.state.ownedShips.forEach(ship => {
      const def = this.config.getEntry('ships', ship.configId) || {};
      const isOnRoute = !!ship.currentRouteId;
      const el = document.createElement('div');
      el.className = 'ship-card';

      let actionButton = '';
      if (isOnRoute) {
        actionButton = `<button data-action="cancel-route" data-ship-id="${ship.id}" style="float:right; font-size:11px; padding:2px 8px; background:#ff9f1c; color:#111;">Route abbrechen</button>`;
      } else {
        actionButton = `<button data-action="sell-ship" data-ship-id="${ship.id}" style="float:right; font-size:11px; padding:2px 8px;">Verkaufen</button>`;
      }

      el.innerHTML = `
        <strong>${def.name || ship.configId}</strong> <span style="float:right; font-size:11px; opacity:0.7;">Alter: ${ship.age || 0}</span><br>
        <span style="font-size:12px;">Cargo: ${def.cargo_capacity || '?'} | Mil: ${def.military_power || '?'}</span><br>
        <span style="font-size:12px; color:${isOnRoute ? '#ff9f1c' : '#00d68f'};">${isOnRoute ? 'Auf Route' : 'Idle'}</span>
        ${actionButton}
      `;

      el.onclick = () => {
        this.selectedShipForSell = ship.id;
        document.querySelectorAll('.ship-card').forEach(c => c.style.border = '1px solid #2a303d');
        el.style.border = '1px solid #00f0ff';
      };

      container.appendChild(el);
    });
  }

  _renderNPCs() {
    const container = document.getElementById('npc-list');
    if (!container) return;
    container.innerHTML = '';

    const hasSeduce = this.state.unlockedFeatures.includes('seduce_action');

    this.state.npcs.forEach(npc => {
      const el = document.createElement('div');
      el.className = 'npc-card';
      const isRival = npc.ambition > 70 && npc.loyalty < 45;

      el.setAttribute('role', 'group');
      el.setAttribute('aria-label', `NPC ${npc.name}. Loyalität: ${npc.loyalty}%. Ambition: ${npc.ambition}%. ${isRival ? 'Rivale – erhöhtes Risiko bei Interaktionen.' : 'Vertrauenswürdiger Kontakt.'}`);

      el.innerHTML = `
        <strong>${npc.name}</strong> ${isRival ? '<span style="color:#ff3b5c; font-size:11px;">(Rivale)</span>' : ''}<br>
        <span style="font-size:12px;">Loyalität: ${npc.loyalty} | Ambition: ${npc.ambition}</span><br>
        <div style="margin-top:6px; display:flex; gap:6px; flex-wrap:wrap;">
          <button data-action="interact-npc" data-npc-id="${npc.id}" data-interact-type="bribe" style="font-size:11px; padding:3px 8px;">Bestechen</button>
          <button data-action="interact-npc" data-npc-id="${npc.id}" data-interact-type="sabotage" style="font-size:11px; padding:3px 8px;">Sabotieren</button>
          ${hasSeduce ? `<button data-action="seduce-npc" data-npc-id="${npc.id}" style="font-size:11px; padding:3px 8px; background:#ff9f1c; color:#111;">Verführen</button>` : ''}
        </div>
      `;
      container.appendChild(el);
    });
  }

  _updateHUD() {
    if (!this.state?.company || !this.state?.player) return;

    const roundEl = document.getElementById('round-value');
    if (roundEl) roundEl.textContent = this.state.round;

    const board = this.state.company.boardConfidence;
    const boardVal = document.getElementById('board-value');
    if (boardVal) boardVal.textContent = board;
    const boardGauge = document.getElementById('board-gauge');
    if (boardGauge) {
      boardGauge.style.width = `${board}%`;
      boardGauge.className = `gauge-fill ${board < 30 ? 'danger-zone' : board < 55 ? 'warning-zone' : 'good-zone'}`;
    }

    const audit = Math.min(100, Math.floor(this.state.player.corruptionScore * 0.9 + (this.state.blackmarketMetrics?.riskLevel || 0)));
    const auditVal = document.getElementById('audit-value');
    if (auditVal) auditVal.textContent = audit;
    const auditGauge = document.getElementById('audit-gauge');
    if (auditGauge) {
      auditGauge.style.width = `${audit}%`;
      auditGauge.className = `gauge-fill ${audit > 70 ? 'danger-zone' : audit > 45 ? 'warning-zone' : 'good-zone'}`;
    }

    const auditEl = document.getElementById('hud-audit');
    if (auditEl) {
      if (this.state?.unlockedFeatures?.includes('embezzlement_slider')) {
        auditEl.classList.remove('hidden');
      } else {
        auditEl.classList.add('hidden');
      }
    }

    const wealthEl = document.getElementById('wealth-value');
    if (wealthEl) wealthEl.textContent = Math.floor(this.state.player.wealth || 0).toLocaleString();

    const capEl = document.getElementById('capital-value');
    if (capEl) capEl.textContent = Math.floor(this.state.company.capital || 0).toLocaleString();

    this._updateNewsTicker();
  }

  _updateNewsTicker() {
    const ticker = document.getElementById('ticker-text');
    if (!ticker) return;

    const flavor = this.config.get('flavor_text');
    if (!flavor || !flavor.news_ticker || flavor.news_ticker.length === 0) return;
    let msg = flavor.news_ticker[this.state.round % flavor.news_ticker.length] || flavor.news_ticker[0];

    if (this.state.player.corruptionScore > 38 || this.state.getActiveAffairsCount() > 0) {
      const personalPool = flavor.personal_news || [];
      if (personalPool.length === 0) return;
      if (personalPool.length > 0 && this.state.rng.next() > 0.5) {
        let pmsg = personalPool[this.state.round % personalPool.length];
        if (this.state.player.activeAffairs.length > 0) {
          pmsg = pmsg.replace('{npc_name}', this.state.player.activeAffairs[0].npcName);
        }
        msg = `<span class="personal">${pmsg} <span style="font-size:10px; opacity:0.7;">[SECRET]</span></span>`;
      }
    }
    ticker.innerHTML = msg;
  }

  _switchPhase(phase) {
    this.currentPhase = phase;
    document.querySelectorAll('#phase1-view, #phase2-view, #phase3-view').forEach(el => el.classList.add('hidden'));

    if (phase === 1) {
      document.getElementById('phase1-view').classList.remove('hidden');
      this.gameLoop.startPhase1();
      this._renderRouteShipSelection();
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

  _renderPhase2(p2State = null) {
    const container = document.getElementById('phase2-content');
    if (!container) return;
    const projections = p2State?.routeProjections || this.state.tradeRoutes.map(r => ({
      routeId: r.id,
      projection: this.gameLoop.routeManager.calculateProfit(r)
    }));

    container.innerHTML = projections.map(p => {
      const proj = p.projection;
      return `<div style="margin:8px 0; padding:8px; background:#252a35; border-radius:4px;">
        Route ${p.routeId} → Firmen-Profit: <span style="color:#00d68f">${proj.companyProfit} Cr</span> | Persönlich: <span style="color:#ff9f1c">${proj.personalProfit} Cr</span> | Risk ↑ ${proj.auditRiskIncrease} | Chance ${(proj.successChance*100).toFixed(0)}%
      </div>`;
    }).join('') || '<p>Keine aktiven Routen.</p>';
  }

  _renderPhase3(p3State = null) {
    const container = document.getElementById('phase3-events');
    if (!container) return;
    container.innerHTML = '';

    const events = p3State?.externalProblems || this.state.activeEvents || [];
    if (events.length === 0) {
      container.innerHTML = '<p style="color:#888;">Keine akuten Probleme. Der Vorstand ist (noch) zufrieden.</p>';
      return;
    }

    events.forEach(ev => {
      const card = document.createElement('div');
      card.className = 'card';
      card.style.marginBottom = '12px';
      card.innerHTML = `<h4>${ev.title}</h4><p style="font-style:italic;">${ev.flavorText}</p>`;

      const optsDiv = document.createElement('div');
      (ev.options || []).forEach(opt => {
        const btn = document.createElement('button');
        btn.className = 'secondary';
        btn.style.display = 'block';
        btn.style.width = '100%';
        btn.style.margin = '4px 0';
        btn.textContent = `${opt.label} — ${opt.description?.substring(0,80) || ''}...`;
        btn.onclick = () => this._chooseEventOption(ev.id, opt.id);
        optsDiv.appendChild(btn);
      });
      card.appendChild(optsDiv);
      container.appendChild(card);
    });
  }

  _chooseEventOption(eventId, optionId) {
    try {
      const result = this.gameLoop.eventEngine.executeEvent(eventId, optionId);
      this._showToast(result.description, result.isGameOver ? 'error' : 'info', 6000);

      if (result.isGameOver) {
        setTimeout(() => this._showGameOver(result.gameOverType), 1200);
      }
      this.renderAll();
      this._updateHUD();
      const eventModal = document.getElementById('event-modal');
      if (eventModal) this._closeModal(eventModal);

      if (result.shows_training_module) {
        this._showTrainingModule(result.shows_training_module);
      }
    } catch (e) {
      this._showToast('Fehler bei Event-Entscheidung: ' + e.message, 'error');
    }
  }

  _interactWithNPC(npcId, type) {
    try {
      const res = this.gameLoop.npcManager.interactWithNPC(npcId, type);
      this._showToast(res.message, res.success ? 'success' : 'warning', 5500);

      if (res.gameOverRisk) {
        setTimeout(() => this._showGameOver('personal_scandal'), 1500);
      }
      this.renderAll();
      this._updateHUD();
    } catch (e) {
      this._showToast(e.message, 'error');
    }
  }

  _sellSelectedShip() {
    if (!this.selectedShipForSell) {
      this._showToast('Kein Schiff ausgewählt.', 'warning');
      return;
    }
    const ship = this.state.ownedShips.find(s => s.id === this.selectedShipForSell);
    if (!ship || ship.currentRouteId) {
      this._showToast('Schiff ist auf Route oder nicht gefunden.', 'warning');
      return;
    }
    const def = this.config.getEntry('ships', ship.configId) || {};
    const sellPrice = Math.max(5000, Math.floor((def.base_price || 150000) * 0.6 - (ship.age || 0) * 1200));
    this.state.company.capital += sellPrice;
    this.state.ownedShips = this.state.ownedShips.filter(s => s.id !== this.selectedShipForSell);
    this.selectedShipForSell = null;
    this._showToast(`Schiff verkauft für ${sellPrice.toLocaleString()} Cr.`, 'success');
    this.renderAll();
    this._updateHUD();
  }

  _cancelRouteForShip(shipId) {
    const ship = this.state.ownedShips.find(s => s.id === shipId);
    if (!ship || !ship.currentRouteId) {
      this._showToast('Kein Schiff auf Route gefunden.', 'warning');
      return;
    }

    const routeId = ship.currentRouteId;
    const success = this.gameLoop.routeManager.cancelRoute(routeId);

    if (success) {
      this._showToast('Route erfolgreich abgebrochen. Schiff ist wieder im Hangar.', 'success');
      this.renderAll();
      this._updateHUD();
    } else {
      this._showToast('Fehler beim Abbrechen der Route.', 'error');
    }
  }

  _renderActiveRoutes() {
    const container = document.getElementById('active-routes-list');
    if (!container) return;

    container.setAttribute('aria-live', 'polite');
    container.setAttribute('aria-atomic', 'true');
    container.innerHTML = '';

    const routes = (this.state.tradeRoutes || []).filter(r => r.status === 'active');

    if (routes.length === 0) {
      container.innerHTML = `
        <div style="color:#888; font-size:13px; padding:10px 6px; line-height:1.4;">
          Noch keine aktiven Routen.<br>
          <span style="font-size:12px;">Plane neue Routen über die Sternenkarte oder den Planer unten.</span>
        </div>`;
      return;
    }

    routes.forEach(route => {
      const fromPlanet = this.state.universe?.planets?.find(p => p.id === route.from);
      const targetPlanet = this.state.universe?.planets?.find(p => p.id === route.targetId);

      let targetIcon = '🪐';
      let targetName = targetPlanet?.name || route.targetId;
      if (route.targetType === 'faction') {
        targetIcon = '🤝';
        targetName = `Fraktion ${route.targetId}`;
      } else if (route.targetType === 'blackmarket') {
        targetIcon = '🕶️';
        targetName = `Schwarzmarkt`;
      }

      const ships = route.assignedShipIds
        .map(id => {
          const s = this.state.ownedShips.find(sh => sh.id === id);
          const def = s ? this.config.getEntry('ships', s.configId) : null;
          return def?.name || s?.configId || '';
        })
        .filter(Boolean);

      const el = document.createElement('div');
      el.className = 'ship-card';
      el.style.marginBottom = '8px';

      el.setAttribute('role', 'group');
      const fromName = fromPlanet?.name || route.from;
      el.setAttribute('aria-label', `Aktive Route von ${fromName} nach ${targetName}. ${ships.length} Schiffe. Aktive Runden: ${route.activeRounds || 0}. Letzter Profit: ${(route.lastProfit || 0).toLocaleString()} Cr.`);

      el.innerHTML = `
        <div style="display:flex; justify-content:space-between; gap:10px; align-items:flex-start;">
          <div style="flex:1; min-width:0; font-size:13px;">
            <strong>${fromName} ${targetIcon} ${targetName}</strong><br>
            <span style="color:#a8b0c0; font-size:12px;">
              ${ships.length} Schiff(e): ${ships.slice(0, 2).join(', ')}${ships.length > 2 ? ' …' : ''}
            </span><br>
            <span style="font-size:12px;">
              Runden: <strong>${route.activeRounds || 0}</strong> &nbsp;|&nbsp; 
              Letzter Profit: <span style="color:#00d68f;">${(route.lastProfit || 0).toLocaleString()} Cr</span>
            </span>
          </div>
          <button data-action="cancel-route" data-route-id="${route.id}" 
                  class="ship-action-btn cancel-route" style="margin-top:2px; white-space:nowrap;">
            Abbrechen
          </button>
        </div>
      `;

      const cancelBtn = el.querySelector('button[data-action="cancel-route"]');
      if (cancelBtn) {
        cancelBtn.setAttribute('aria-label', `Route ${route.id} abbrechen`);
      }

      container.appendChild(el);
    });
  }

  _cancelRoute(routeId) {
    const success = this.gameLoop.routeManager.cancelRoute(routeId);
    if (success) {
      this._showToast('Route erfolgreich abgebrochen. Schiffe sind wieder im Hangar.', 'success');
      this.renderAll();
      this._updateHUD();
    } else {
      this._showToast('Fehler beim Abbrechen der Route.', 'error');
    }
  }

  _advanceToNextPhaseOrEnd() {
    if (this.currentPhase === 1) {
      this._switchPhase(2);
    } else if (this.currentPhase === 2) {
      this._switchPhase(3);
    } else {
      this._endRound();
    }
  }

  _endRound() {
    const result = this.gameLoop.endPhase3();
    this._showToast(`Runde ${this.state.round} abgeschlossen. Profit: ${result.financialResults.reduce((s,r)=>s+(r.profit||0),0)} Cr`, 'info');

    if (this.state.pendingTrainingModule) {
      this._showTrainingModule(this.state.pendingTrainingModule);
      this.state.pendingTrainingModule = null;
    }

    if (result.gameOver?.isOver) {
      setTimeout(() => this._showGameOver(result.gameOver.reason), 800);
      return;
    }

    this.renderAll();
    this._updateHUD();
    this._switchPhase(1);
  }

  async _saveGame() {
    const name = prompt('Speichername:', `Save_R${this.state.round}`);
    if (!name) return;
    const data = this.state.serialize();
    await this.saveManager.save(name, data);
    this._showToast('Spielstand gespeichert.', 'success');
  }

  async _setupSaveLoad() {
    await this.saveManager.init();
    console.log('%c[ACME] Save/Load ready (IndexedDB initialized)', 'color:#00d68f');
  }

  async _openLoadModal() {
    const modal = document.getElementById('load-modal');
    const listContainer = document.getElementById('load-list');
    if (!modal || !listContainer) {
      this._showToast('Load-Modal nicht gefunden.', 'error');
      return;
    }

    listContainer.innerHTML = '<p style="color:#888; padding:12px;">Lade verfügbare Spielstände...</p>';

    try {
      const saves = await this.saveManager.listSaves();
      listContainer.innerHTML = '';

      if (saves.length === 0) {
        listContainer.innerHTML = '<p style="color:#888; padding:12px;">Keine Spielstände gefunden. Speichere zuerst ein Spiel!</p>';
        modal.classList.add('active');
        return;
      }

      saves.forEach(save => {
        const item = document.createElement('div');
        item.className = 'save-item';
        const dateStr = new Date(save.date).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' });

        item.innerHTML = `
          <div style="flex:1; min-width:0;">
            <strong>${save.name}</strong><br>
            <span style="font-size:12px; color:#888;">Runde ${save.round} &bull; ${dateStr}</span>
          </div>
          <div style="display:flex; gap:6px; align-items:center;">
            <button class="secondary delete-save-btn" style="font-size:12px; padding:6px 10px; color:#ff3b5c; border-color:#ff3b5c;">Löschen</button>
            <button class="secondary load-save-btn" style="font-size:12px; padding:6px 14px;">Laden</button>
          </div>
        `;

        const loadBtn = item.querySelector('.load-save-btn');
        loadBtn.onclick = async (e) => {
          e.stopImmediatePropagation();
          this._closeModal(modal);
          await this._loadGame(save.name);
        };

        const deleteBtn = item.querySelector('.delete-save-btn');
        deleteBtn.onclick = async (e) => {
          e.stopImmediatePropagation();
          if (!confirm(`Spielstand "${save.name}" wirklich löschen?`)) return;
          try {
            await this.saveManager.deleteSave(save.name);
            item.style.transition = 'opacity 0.2s ease';
            item.style.opacity = '0';
            setTimeout(() => {
              item.remove();
              if (listContainer.children.length === 0) {
                listContainer.innerHTML = '<p style="color:#888; padding:12px;">Keine Spielstände mehr vorhanden.</p>';
              }
            }, 200);
            this._showToast(`Spielstand "${save.name}" gelöscht.`, 'info');
          } catch (err) {
            this._showToast('Fehler beim Löschen: ' + err.message, 'error');
          }
        };

        item.onclick = async () => {
          this._closeModal(modal);
          await this._loadGame(save.name);
        };

        listContainer.appendChild(item);
      });
    } catch (e) {
      console.error(e);
      listContainer.innerHTML = `<p style="color:#ff3b5c; padding:12px;">Fehler beim Abrufen der Spielstände: ${e.message}</p>`;
    }

    // Accessibility (Issue #53): Fokus vor dem Öffnen merken für späteren Restore
    this._lastFocusedElement = document.activeElement;

    modal.classList.add('active');

    // Accessibility (Issue #53): Automatischer Fokus auf das erste fokussierbare Element
    const firstFocusableLoad = modal.querySelector('button, input, select, textarea, [tabindex]:not([tabindex="-1"])');
    if (firstFocusableLoad) firstFocusableLoad.focus();
  }

  async _loadGame(saveName) {
    try {
      const data = await this.saveManager.load(saveName);
      if (!data) {
        this._showToast('Spielstand nicht gefunden oder beschädigt.', 'error');
        return;
      }

      const CURRENT_VERSION = 2;
      if (data.version && data.version > CURRENT_VERSION) {
        this._showToast('Spielstand stammt aus einer neueren Spielversion und kann nicht geladen werden.', 'warning');
        return;
      }

      const newState = GameState.deserialize(data, this.config.get('balance'));

      this.state = newState;
      this.gameLoop = new GameLoop(this.state, this.config, this.state.rng, this.eventBus);

      const savedPhase = this.state.phase || 1;
      this.currentPhase = savedPhase;
      this.selectedShipForSell = null;
      this.selectedPlanetForRoute = null;

      this.renderAll();

      document.querySelectorAll('#phase1-view, #phase2-view, #phase3-view').forEach(el => el.classList.add('hidden'));
      document.getElementById(`phase${savedPhase}-view`).classList.remove('hidden');
      document.querySelectorAll('.phase-btn').forEach(b => b.classList.toggle('active', parseInt(b.dataset.phase) === savedPhase));

      this._showToast(`Spielstand "${saveName}" geladen (Runde ${this.state.round}, Phase ${savedPhase}).`, 'success', 5500);

      console.log('%c[ACME] Game loaded:', 'color:#00f0ff', saveName, 'Round:', this.state.round, 'Phase:', savedPhase);
    } catch (e) {
      console.error('[ACME Load Error]', e);
      this._showToast('Kritischer Fehler beim Laden: ' + e.message, 'error');
    }
  }

  _retire() {
    try {
      const res = this.gameLoop.playerRetires();
      alert(`Ruhestand angetreten!\nHighscore: ${res.finalScore}\nAbfindung: ${res.severance} Cr\n\n${res.flavorText}`);
      location.reload();
    } catch (e) {
      this._showToast(e.message, 'warning');
    }
  }

  _showToast(message, type = 'info', duration = 4200) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type === 'error' || type === 'warning' ? 'secret-news' : ''}`;
    toast.innerHTML = `<div style="font-size:13px;">${message}</div>`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.transition = 'all 0.3s ease';
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 300);
    }, duration);
  }

  _showWelcomeToast() {
    setTimeout(() => {
      this._showToast('Willkommen bei ACME Interstellar Logistics. Der Vorstand beobachtet Sie bereits.', 'info', 5200);
    }, 1400);
  }

  _showGameOver(type) {
    const flavorConfig = this.config.get('flavor_text');
    const flavor = flavorConfig?.game_over;
    if (!flavor) return;
    let msg = flavor[type] || flavor.fired;
    if (type === 'personal_scandal') msg = flavor.personal_scandal || msg;

    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.92);z-index:999;display:flex;align-items:center;justify-content:center;';
    overlay.innerHTML = `
      <div style="max-width:520px; text-align:center; padding:40px 30px; background:#1f242e; border:1px solid #ff3b5c; border-radius:8px;">
        <h1 style="color:#ff3b5c; margin:0 0 16px;">GAME OVER</h1>
        <p style="font-size:15px; line-height:1.6;">${msg}</p>
        <button onclick="location.reload()" style="margin-top:20px; background:#ff3b5c; color:white;">Neu starten</button>
      </div>
    `;
    document.body.appendChild(overlay);
  }

  _showTrainingModule(moduleId) {
    const modulesCfg = this.config.get('training_modules');
    const modules = modulesCfg?.modules || {};
    const mod = modules[moduleId];
    if (!mod) return;

    const modal = document.getElementById('training-modal');
    const titleEl = document.getElementById('training-title');
    const contentEl = document.getElementById('training-content');
    const nextBtn = document.getElementById('training-next');

    titleEl.textContent = mod.title;
    let pageIndex = 0;

    const showPage = () => {
      const page = mod.pages?.[pageIndex];
      if (!page) {
        this._closeModal(modal);
        return;
      }
      contentEl.innerHTML = page.text + (page.image ? `<br><br><em style="color:#888;">[Bild: ${page.image} – in assets/training/]</em>` : '');
      nextBtn.textContent = pageIndex < mod.pages.length - 1 ? 'Weiter' : 'Modul abschließen';
    };

    nextBtn.onclick = () => {
      pageIndex++;
      showPage();
    };

    showPage();

    // Accessibility (Issue #53): Fokus vor dem Öffnen merken
    this._lastFocusedElement = document.activeElement;

    modal.classList.add('active');

    // Accessibility (Issue #53): Automatischer Fokus auf erstes fokussierbares Element
    const firstFocusableTraining = modal.querySelector('button, input, select, textarea, [tabindex]:not([tabindex="-1"])');
    if (firstFocusableTraining) firstFocusableTraining.focus();
  }

  /**
   * Accessibility (Issue #53): Zentrale Methode zum Schließen von Modals mit Fokus-Restore.
   * Wird von allen Close-Pfaden (Escape, Buttons, Klicks) verwendet.
   */
  _closeModal(modal) {
    if (!modal) return;
    modal.classList.remove('active');

    if (this._lastFocusedElement && document.body.contains(this._lastFocusedElement)) {
      this._lastFocusedElement.focus();
    }
    this._lastFocusedElement = null;
  }

  /**
   * Accessibility (Issue #53): Zentrale Focus-Trap + Escape-Handling + Focus-Restore
   * für alle Modals (Event-Modal, Training-Modal, Load-Modal).
   *
   * Design-Entscheidungen:
   * - Globaler keydown-Listener mit Guard (einmalig) → keine Duplikate bei mehrfachem init()
   * - Tab-Trap scoped auf das aktive Modal
   * - Escape + alle anderen Close-Pfade nutzen _closeModal() für konsistenten Restore
   * - Fallback-Capture im Escape-Handler für Event-Modal (falls Open-Logik außerhalb von Game.js liegt)
   * - Auto-Fokus beim Öffnen + konsistente focusable-Selectoren
   */
  _setupModalFocusTrap() {
    if (this._modalFocusTrapSetup) return;
    this._modalFocusTrapSetup = true;

    document.addEventListener('keydown', (e) => {
      const activeModal = document.querySelector(
        '#event-modal.active, #training-modal.active, #load-modal.active, [role="dialog"].active'
      );
      if (!activeModal) return;

      if (e.key === 'Escape') {
        e.preventDefault();

        // Fallback: Falls _lastFocusedElement noch nicht gesetzt wurde (z. B. Event-Modal),
        // den aktuellen Fokus als Restore-Ziel verwenden
        if (!this._lastFocusedElement) {
          this._lastFocusedElement = document.activeElement;
        }

        this._closeModal(activeModal);
        return;
      }

      if (e.key === 'Tab') {
        const focusableSelector =
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
        const focusables = Array.from(activeModal.querySelectorAll(focusableSelector))
          .filter(el => el.offsetParent !== null);

        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === first) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    });
  }
}
