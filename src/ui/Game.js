/*
 * Game - Haupt-UI Klasse. Initialisiert alles, rendert Views, handhabt Interaktionen via Event Delegation.
 * Nutzt EventBus für Kommunikation mit GameLoop / Managern.
 * 
 * Feature: Schiff-Auswahl im Routenplaner (Single + Multi-Ship Support)
 * Fix: Hardcoded ship selection vollständig entfernt
 * Accessibility-Verbesserungen (Issue #43): ARIA-Attribute, Roles und Keyboard-Support für Hangar & NPCs ergänzt (Blocker "nested interactive" behoben)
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
    this._resizeObserver = null;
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
    if (embSel) embSel.addEventListener('change', () => this._updateRoutePreview());

    const targetSel = document.getElementById('route-target');
    if (targetSel) targetSel.addEventListener('change', () => this._updateRoutePreview());

    const fromSel = document.getElementById('route-from');
    if (fromSel) fromSel.addEventListener('change', () => this._updateRoutePreview());
  }

  _isValidPhaseTransition(targetPhase) {
    if (targetPhase === this.currentPhase + 1) return true;
    if (this.currentPhase === 3 && targetPhase === 1) return true;
    return false;
  }

  _setupStarMap() {
    this.canvas = document.getElementById('starmap');
    this.ctx = this.canvas.getContext('2d', { alpha: true });

    this.canvas.addEventListener('click', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.canvas.width / rect.width;
      const scaleY = this.canvas.height / rect.height;
      const x = (e.clientX - rect.left) * scaleX;
      const y = (e.clientY - rect.top) * scaleY;
      this._handleStarMapClick(x, y);
    });

    this._resizeCanvas();

    this._resizeObserver = new ResizeObserver(() => {
      this._resizeCanvas();
    });
    this._resizeObserver.observe(this.canvas.parentElement);
  }

  _resizeCanvas() {
    const container = this.canvas.parentElement;
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (w > 0 && h > 0 && (this.canvas.width !== w || this.canvas.height !== h)) {
      this.canvas.width = w;
      this.canvas.height = h;
      this._drawStarMap();
    }
  }

  _drawStarMap(highlightPlanetId = null) {
    if (!this.ctx || !this.state?.universe?.planets) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.fillStyle = '#0a0c12';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#334455';
    for (let i = 0; i < 80; i++) {
      ctx.fillRect((i * 37) % w, (i * 61) % h, 1, 1);
    }

    this.planetsOnMap = [];
    const planets = this.state.universe.planets;

    planets.forEach((planet, idx) => {
      const x = planet.location.x * (w / 1100);
      const y = planet.location.y * (h / 520);
      const size = Math.max(6, Math.min(18, (planet.attributes.marketSize || 60) / 7));

      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      const gov = planet.governmentType;
      ctx.fillStyle = gov === 'corporatocracy' ? '#4a9eff' : gov === 'anarchy' ? '#ff6b4a' : gov === 'democracy' ? '#4ade80' : '#c084fc';
      ctx.fill();

      if (highlightPlanetId === planet.id) {
        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      ctx.fillStyle = '#e6e8ed';
      ctx.font = '11px system-ui';
      ctx.fillText(planet.name, x + size + 4, y + 4);

      this.planetsOnMap.push({ planet, x, y, size });
    });

    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 1.5;
    this.state.tradeRoutes.forEach(route => {
      const fromP = this.planetsOnMap.find(p => p.planet.id === route.from);
      const toP = this.planetsOnMap.find(p => p.planet.id === route.targetId);
      if (fromP && toP) {
        ctx.beginPath();
        ctx.moveTo(fromP.x, fromP.y);
        ctx.lineTo(toP.x, toP.y);
        ctx.stroke();
        const midX = (fromP.x + toP.x) / 2;
        const midY = (fromP.y + toP.y) / 2;
        ctx.fillStyle = '#00f0ff';
        ctx.fillRect(midX - 2, midY - 2, 4, 4);
      }
    });
  }

  _handleStarMapClick(x, y) {
    let closest = null;
    let minDist = Infinity;
    this.planetsOnMap.forEach(p => {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < p.size + 12 && d < minDist) {
        minDist = d;
        closest = p.planet;
      }
    });
    if (closest) {
      this.selectedPlanetForRoute = closest.id;
      const fromSel = document.getElementById('route-from');
      if (fromSel) fromSel.value = closest.id;

      this._populateRouteTargetSelect(closest);
      this._updateRoutePreview();
      this._drawStarMap(closest.id);

      this._showToast(`Planet ${closest.name} ausgewählt. Jetzt Ziel wählen und Route erstellen.`, 'info');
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

    if (planet.attributes.hasBlackmarket) {
      const optB = document.createElement('option');
      optB.value = `${planet.id}|blackmarket`;
      optB.textContent = `🕶️ Schwarzmarkt von ${planet.name}`;
      sel.appendChild(optB);
    }
  }

  // Render dynamic ship selection checkboxes for route planner
  _renderRouteShipSelection() {
    const container = document.getElementById('route-ship-select');
    if (!container) return;

    container.innerHTML = '';

    const availableShips = this.gameLoop.routeManager.getAvailableShipsForRoute();

    if (availableShips.length === 0) {
      container.innerHTML = `
        <div class="ship-select-empty">
          <span>🚀</span>
          <span>Keine freien Schiffe verfügbar.<br><small>Schließe laufende Routen ab oder kaufe neue Schiffe.</small></span>
        </div>`;
      this._updateSelectedShipsCount(0);
      return;
    }

    availableShips.forEach(ship => {
      const def = this.config.getEntry('ships', ship.configId) || {};
      const item = document.createElement('div');
      item.className = 'ship-select-item';
      item.setAttribute('tabindex', '0');
      item.setAttribute('role', 'checkbox');
      item.setAttribute('aria-checked', 'false');

      item.innerHTML = `
        <input type="checkbox" id="ship-sel-${ship.id}" data-ship-id="${ship.id}">
        <div class="ship-info">
          <strong>${def.name || ship.configId}</strong>
          <div class="ship-stats">
            Cargo: ${def.cargo_capacity || '?'} | Mil: ${def.military_power || '?'} | Alter: ${ship.age || 0}
          </div>
        </div>
      `;

      item.addEventListener('click', (e) => {
        if (e.target.tagName !== 'INPUT') {
          const cb = item.querySelector('input[type="checkbox"]');
          cb.checked = !cb.checked;
          item.classList.toggle('checked', cb.checked);
          item.setAttribute('aria-checked', cb.checked);
          this._updateRoutePreview();
          this._updateSelectedShipsCount();
        }
      });

      const checkbox = item.querySelector('input[type="checkbox"]');
      checkbox.addEventListener('change', () => {
        item.classList.toggle('checked', checkbox.checked);
        item.setAttribute('aria-checked', checkbox.checked);
        this._updateRoutePreview();
        this._updateSelectedShipsCount();
      });

      // Keyboard-Support (Space/Enter) für beste UX und Accessibility
      item.addEventListener('keydown', (e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          const cb = item.querySelector('input[type="checkbox"]');
          cb.checked = !cb.checked;
          item.classList.toggle('checked', cb.checked);
          item.setAttribute('aria-checked', cb.checked);
          this._updateRoutePreview();
          this._updateSelectedShipsCount();
        }
      });

      container.appendChild(item);
    });

    this._updateSelectedShipsCount();
  }

  _updateSelectedShipsCount(count = null) {
    const countEl = document.getElementById('selected-ships-count');
    if (!countEl) return;

    if (count !== null) {
      countEl.textContent = count;
      return;
    }

    const container = document.getElementById('route-ship-select');
    if (!container) return;

    const checked = container.querySelectorAll('input[type="checkbox"]:checked').length;
    countEl.textContent = checked;
  }

  // Get currently selected ship IDs from the route planner checkboxes
  _getSelectedShipIdsForRoute() {
    const container = document.getElementById('route-ship-select');
    if (!container) return [];

    const checked = container.querySelectorAll('input[type="checkbox"]:checked');
    return Array.from(checked).map(cb => cb.dataset.shipId);
  }

  _updateRoutePreview() {
    const preview = document.getElementById('route-preview');
    if (!preview) return;

    const fromSel = document.getElementById('route-from');
    const targetSel = document.getElementById('route-target');
    const embSel = document.getElementById('embezzlement');

    if (!fromSel?.value || !targetSel?.value) {
      preview.innerHTML = 'Wählen Sie Von und Ziel...';
      return;
    }

    const [targetId, targetType] = targetSel.value.split('|');
    const emb = parseInt(embSel.value) || 0;

    // FIXED: No more hardcoded fallback. Only use actually selected ships.
    const selectedShipIds = this._getSelectedShipIdsForRoute();

    if (selectedShipIds.length === 0) {
      preview.innerHTML = `
        <span style="color:#ff9f1c">Bitte mindestens ein Schiff auswählen.</span><br>
        <span style="font-size:12px; color:#888;">Die Vorschau zeigt den erwarteten Profit basierend auf deinen ausgewählten Schiffen.</span>
      `;
      return;
    }

    const tempRoute = {
      from: fromSel.value,
      targetId,
      targetType,
      assignedShipIds: selectedShipIds,
      activeRounds: 2,
      embezzlementPercent: emb
    };

    try {
      const proj = this.gameLoop.routeManager.calculateProfit(tempRoute);
      const shipCount = selectedShipIds.length;
      preview.innerHTML = `
        <strong>${shipCount} Schiff(e) ausgewählt</strong><br>
        Erwarteter Firmen-Profit: <span style="color:#00d68f">${proj.companyProfit.toLocaleString()} Cr</span><br>
        Persönlicher Gewinn (${emb}%): <span style="color:#ff9f1c">${proj.personalProfit.toLocaleString()} Cr</span><br>
        Audit-Risiko ↑: <span style="color:#ff3b5c">+${proj.auditRiskIncrease}</span> &nbsp; Erfolgschance: ${(proj.successChance * 100).toFixed(0)}%
      `;
    } catch (e) {
      preview.innerHTML = 'Vorschau nicht verfügbar.';
    }
  }

  _handleCreateRoute() {
    const from = document.getElementById('route-from').value;
    const targetVal = document.getElementById('route-target').value;
    const emb = parseInt(document.getElementById('embezzlement').value) || 0;

    if (!from || !targetVal) {
      this._showToast('Bitte Von und Ziel auswählen.', 'warning');
      return;
    }

    const [targetId, targetType] = targetVal.split('|');

    // FIXED: Strictly require user-selected ships. No more hardcoded fallback.
    const shipIds = this._getSelectedShipIdsForRoute();

    if (shipIds.length === 0) {
      this._showToast('Bitte mindestens ein Schiff für die Route auswählen!', 'warning');
      return;
    }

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
    this._renderActiveRoutes();           // Issue #33 - Aktive Routen Übersicht
    this._renderRouteShipSelection();
    this._drawStarMap();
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

      // Hinweis: Kein role="button" mehr auf dem Container (vermeidet nested interactive elements mit den Kind-Buttons).
      // Die <button data-action="sell-ship"> / "cancel-route"> bleiben die primären, barrierefreien interaktiven Elemente.
      // Visuelle Selektion per Klick bleibt als Komfort-Funktion erhalten.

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

      // Accessibility (Issue #43): role + aria-label für Screenreader-Unterstützung (bleibt erhalten)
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

  _populatePlanetSelects() {
    const fromSel = document.getElementById('route-from');
    const planets = this.state.universe?.planets;
    if (!fromSel || !planets) return;

    fromSel.innerHTML = '';
    planets.forEach(p => {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.name;
      fromSel.appendChild(opt);
    });

    if (planets.length > 0) {
      this._populateRouteTargetSelect(planets[0]);
    }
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
      document.getElementById('event-modal').classList.remove('active');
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

  // ============================================================
  // Issue #33: Zentrale Übersicht aktiver Handelsrouten
  // Kompakte, sofort verständliche Liste mit relevanten Infos
  // Wiederverwendet bestehende Klassen & Event-Delegation
  // + Accessibility-Verbesserung (role + aria-label) analog zu Issue #43
  // ============================================================
  _renderActiveRoutes() {
    const container = document.getElementById('active-routes-list');
    if (!container) return;

    // Accessibility: aria-live für dynamische Updates von activeRounds / lastProfit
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

      // Accessibility (konsistent mit Issue #43 für Hangar/NPC-Cards)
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

      // Accessibility für den Cancel-Button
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
          modal.classList.remove('active');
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
          modal.classList.remove('active');
          await this._loadGame(save.name);
        };
        
        listContainer.appendChild(item);
      });
    } catch (e) {
      console.error(e);
      listContainer.innerHTML = `<p style="color:#ff3b5c; padding:12px;">Fehler beim Abrufen der Spielstände: ${e.message}</p>`;
    }

    modal.classList.add('active');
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
        modal.classList.remove('active');
        return;
      }
      contentEl.innerHTML = page.text + (page.image ? `<br><br><em style="color:#888;">[Bild: ${page.image} – in assets/training/]</em>` : '');
      nextBtn.textContent = pageIndex < mod.pages.length - 1 ? 'Weiter' : 'Modul abschließen';
    };

    nextBtn.onclick = () => {
      pageIndex++;
      if (pageIndex >= mod.pages.length) {
        modal.classList.remove('active');
        return;
      }
      contentEl.innerHTML = page.text + (page.image ? `<br><br><em style="color:#888;">[Bild: ${page.image} – in assets/training/]</em>` : '');
      nextBtn.textContent = pageIndex < mod.pages.length - 1 ? 'Weiter' : 'Modul abschließen';
    };

    showPage();
    modal.classList.add('active');
  }
}