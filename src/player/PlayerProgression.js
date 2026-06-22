/**
 * PlayerProgression - Highscore, Retirement, GameOver checks.
 */
export class PlayerProgression {
  constructor(state, config, eventBus) {
    this.state = state;
    this.config = config;
    this.eventBus = eventBus;
  }

  calculateCurrentScore() {
    const wealth = this.state.player.wealth || 0;
    const multKey = this.state.round < 10 ? 'early_retirement' : this.state.round < 20 ? 'standard' : this.state.round < 30 ? 'experienced' : 'veteran';
    const mult = this.state.balance?.highscore?.multipliers?.[multKey] || 1.0;
    return Math.round(wealth * mult);
  }

  canRetire() {
    const thresholds = this.state.balance?.highscore?.retirement_thresholds;
    if (!thresholds) return { canRetire: false, reason: 'Konfiguration fehlt' };
    if (this.state.round >= thresholds.experienced) return { canRetire: true, reason: null };
    if (this.state.round >= thresholds.standard) return { canRetire: true, reason: null };
    return { canRetire: this.state.round >= thresholds.early, reason: this.state.round < thresholds.early ? 'Zu früh für Ruhestand' : null };
  }

  retire() {
    const check = this.canRetire();
    if (!check.canRetire) throw new Error(check.reason);
    const score = this.calculateCurrentScore();
    const severance = Math.round((this.state.round / 5) * (this.state.balance?.highscore?.severance_per_5_rounds || 1) * 12000);
    const flavorConfig = this.config.get('flavor_text');
    const retirementFlavor = flavorConfig?.retirement;
    const flavor = this.state.round > 25 ? retirementFlavor?.golden : retirementFlavor?.standard;
    return {
      finalScore: score,
      severance,
      survivedRounds: this.state.round,
      multiplier: this.state.balance?.highscore?.multipliers?.standard || 1.0,
      flavorText: (flavor || 'Sie treten in den Ruhestand.').replace('{wealth}', (this.state.player.wealth || 0).toLocaleString())
    };
  }

  checkGameOver() {
    if (this.state.company.boardConfidence <= 0) {
      const flavorConfig = this.config.get('flavor_text');
      const firedText = flavorConfig?.game_over?.fired?.replace('{severance}', '15000') || 'Sie wurden gefeuert.';
      return { isOver: true, reason: 'fired', finalScore: Math.round(this.state.player.wealth * (this.state.balance?.highscore?.fired_penalty || 0.2)), flavorText: firedText };
    }
    if (this.state.player.corruptionScore > 95 && this.state.rng.next() > 0.7) {
      const flavorConfig = this.config.get('flavor_text');
      const prisonText = flavorConfig?.game_over?.prison || 'Sie landen im Gefängnis.';
      return { isOver: true, reason: 'prison', finalScore: 0, flavorText: prisonText };
    }
    return { isOver: false };
  }
}