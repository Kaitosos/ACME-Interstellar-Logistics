/**
 * RouteManager - Plant, managed und führt Handelsrouten aus.
 * Nutzt FormulaEvaluator für alle Profit/Risk/Sell Berechnungen.
 * Unterstützt Ziel: Planet, Fraktion oder Blackmarket.
 */
import { FormulaEvaluator } from '../core/FormulaEvaluator.js';

export class RouteManager {
  constructor(state, config, eventBus) {
    this.state = state;
    this.config = config;
    this.eventBus = eventBus;
    this.formula = new FormulaEvaluator();
    this.nextRouteId = 1;
  }

  planRoute(fromPlanetId, targetId, targetType, shipIds, embezzlementPercent = 0) {
    if (!fromPlanetId || !targetId || !shipIds?.length) {
      throw new Error('Invalid route parameters');
    }
    if (![0,5,10,20,50].includes(embezzlementPercent)) {
      throw new Error('Invalid embezzlement percent');
    }

    const routeId = `route_${this.nextRouteId++}`;
    const route = {
      id: routeId,
      from: fromPlanetId,
      targetId,
      targetType,
      assignedShipIds: [...shipIds],
      status: 'active',
      activeRounds: 0,
      travelProgress: 0,
      lastProfit: 0,
      embezzlementPercent: embezzlementPercent
    };

    this.state.tradeRoutes.push(route);

    shipIds.forEach(sid => {
      const ship = this.state.ownedShips.find(s => s.id === sid);
      if (ship) ship.currentRouteId = routeId;
    });

    this.eventBus.emit('route:planned', { route });
    return route;
  }

  cancelRoute(routeId) {
    const idx = this.state.tradeRoutes.findIndex(r => r.id === routeId);
    if (idx === -1) return false;
    const route = this.state.tradeRoutes[idx];
    route.assignedShipIds.forEach(sid => {
      const ship = this.state.ownedShips.find(s => s.id === sid);
      if (ship) ship.currentRouteId = null;
    });
    this.state.tradeRoutes.splice(idx, 1);
    this.eventBus.emit('route:cancelled', { routeId });
    return true;
  }

  calculateProfit(route) {
    const profitCfg = this.state?.balance?.profit;
    if (!profitCfg) return { companyProfit: 0, personalProfit: 0, auditRiskIncrease: 0, successChance: 0.5 };
    const base = profitCfg.base_profit_per_segment || 950;

    const ships = route.assignedShipIds.map(id => this.state.ownedShips.find(s => s.id === id)).filter(Boolean);
    if (ships.length === 0) return { companyProfit: 0, personalProfit: 0, auditRiskIncrease: 0, successChance: 0.5 };

    const avgCargo = ships.reduce((sum, s) => {
      const shipDef = this.config.getEntry('ships', s.configId);
      return sum + (shipDef?.cargo_capacity || 80);
    }, 0) / ships.length;

    const totalMilitary = ships.reduce((sum, s) => {
      const shipDef = this.config.getEntry('ships', s.configId);
      return sum + (shipDef?.military_power || 5);
    }, 0);

    const planet = this.state.universe?.planets?.find(p => p.id === route.from) || this.state.universe?.planets?.[0];
    const distance = this.state.universe?.distances?.[`${route.from}:${route.targetId}`] || 
                     this.state.universe?.distances?.[`${route.targetId}:${route.from}`] || 5;

    const context = {
      base_profit: base,
      distance,
      cargo_capacity: avgCargo,
      ships_on_route: ships.length,
      maturity_bonus: Math.min(profitCfg.route_maturity_bonus?.max_bonus || 0.18, 
                               (route.activeRounds / (profitCfg.route_maturity_bonus?.rounds_active_for_level || 3)) * (profitCfg.route_maturity_bonus?.bonus_per_level || 0.035)),
      embezzlement_percent: route.embezzlementPercent || 0,
      planet_market_size: planet?.attributes?.marketSize || 60,
      ship_speed: 3,
      route_active_rounds: route.activeRounds,
      corruption_score: this.state.player.corruptionScore,
      military_power_on_route: totalMilitary,
      target_type: route.targetType
    };

    let companyProfit = 0;
    if (profitCfg.use_custom_formula && profitCfg.formula) {
      companyProfit = this.formula.evaluate(profitCfg.formula, context);
    } else {
      companyProfit = base * Math.max(0.4, 1 - distance * 0.06) * (1 + context.maturity_bonus) * (1 + (ships.length-1)*0.12);
    }

    const emb = profitCfg.embezzlement || {};
    const personalGain = companyProfit * (emb.personal_wealth_gain_per_percent || 0.026) * (route.embezzlementPercent || 0);
    companyProfit = companyProfit * (1 - (emb.company_profit_reduction_per_percent || 0.012) * (route.embezzlementPercent || 0));

    const auditInc = (emb.audit_risk_increase_per_percent || 0.85) * (route.embezzlementPercent || 0) + 
                     (route.targetType === 'blackmarket' ? (this.state.balance.blackmarket?.audit_risk_increase_per_deal || 4.5) : 0);

    const successChance = Math.max(0.55, Math.min(0.98, 0.75 + (totalMilitary / 80) - (distance / 25) + (route.activeRounds * 0.015)));

    return {
      companyProfit: Math.round(companyProfit),
      personalProfit: Math.round(personalGain),
      auditRiskIncrease: Math.round(auditInc),
      successChance: Math.round(successChance * 100) / 100
    };
  }

  executeAllRoutes() {
    const results = [];
    const profitCfg = this.state?.balance?.profit;
    if (!profitCfg) {
      this.eventBus.emit('routes:executed', { results });
      return results;
    }

    for (const route of this.state.tradeRoutes.filter(r => r.status === 'active')) {
      route.activeRounds = (route.activeRounds || 0) + 1;

      const proj = this.calculateProfit(route);
      const success = this.state.rng.next() < proj.successChance;

      if (success) {
        this.state.company.capital += proj.companyProfit;
        this.state.player.wealth += proj.personalProfit;
        this.state.player.corruptionScore = Math.min(100, this.state.player.corruptionScore + Math.floor(proj.auditRiskIncrease / 3));
        this.state.company.boardConfidence = Math.min(100, this.state.company.boardConfidence + 
          (proj.companyProfit > 0 ? (this.state.balance?.board_confidence?.gain_per_profitable_route || 2) : 0));

        if (route.targetType === 'blackmarket') {
          if (!this.state.blackmarketMetrics) this.state.blackmarketMetrics = { dealsTotal: 0, consecutiveDeals: 0, lastDealRound: 0, riskLevel: 0, dealsPerFaction: {} };
          this.state.blackmarketMetrics.dealsTotal++;
          this.state.blackmarketMetrics.consecutiveDeals = (this.state.blackmarketMetrics.consecutiveDeals || 0) + 1;
          this.state.blackmarketMetrics.lastDealRound = this.state.round;
          
          // FIXED: Count blackmarket deals with factions correctly
          // Previously the inner condition was always false (copy-paste error)
          if (route.targetId && this.state.factionRelations[route.targetId] !== undefined) {
            const fid = route.targetId;
            this.state.blackmarketMetrics.dealsPerFaction[fid] = (this.state.blackmarketMetrics.dealsPerFaction[fid] || 0) + 1;
          }
        }

        route.lastProfit = proj.companyProfit;
        results.push({ routeId: route.id, success: true, profit: proj.companyProfit, personal: proj.personalProfit });

        if (route.targetType === 'faction') {
          const facId = route.targetId;
          this.state.factionRelations[facId] = Math.min(100, (this.state.factionRelations[facId] || 40) + 3);
        }
      } else {
        this.state.company.capital = Math.max(0, this.state.company.capital - Math.floor(proj.companyProfit * 0.3));
        this.state.company.boardConfidence = Math.max(0, this.state.company.boardConfidence - 3);
        results.push({ routeId: route.id, success: false, profit: 0 });
      }
    }

    this.state.ownedShips?.forEach(ship => {
      if (!ship.currentRouteId) {
        ship.idleRounds = (ship.idleRounds || 0) + 1;
      } else {
        ship.idleRounds = 0;
      }
      ship.age = (ship.age || 0) + 1;
    });

    this.eventBus.emit('routes:executed', { results });
    return results;
  }

  getAvailableShipsForRoute() {
    return this.state.ownedShips.filter(s => !s.currentRouteId);
  }
}