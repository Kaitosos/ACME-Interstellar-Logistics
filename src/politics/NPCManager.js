/**
 * NPCManager - Generiert und managed interne NPCs (Manager/Rivalen).
 * Unterstützt interact: bribe, sabotage, promote, seduce (Affäre).
 * Seduce nutzt FormulaEvaluator für personal_scandal Risk.
 */
import { FormulaEvaluator } from '../core/FormulaEvaluator.js';

export class NPCManager {
  constructor(state, config, rng, eventBus) {
    this.state = state;
    this.config = config;
    this.rng = rng;
    this.eventBus = eventBus;
    this.formula = new FormulaEvaluator();
  }

  generateStartingNPCs(count = 4) {
    const archetypes = this.config.get('npc_archetypes')?.entries || [];
    if (archetypes.length === 0) {
      console.warn('[NPCManager] No archetypes found in config. Skipping NPC generation.');
      this.state.npcs = [];
      return [];
    }
    const npcs = [];
    for (let i = 0; i < count; i++) {
      const arch = this.rng.pick(archetypes) || archetypes[0];
      const name = `${this.rng.pick(arch.name_pool)} ${this.rng.pick(arch.surname_pool)}`;
      const npc = {
        id: `npc_${Date.now()}_${i}`,
        name,
        archetypeId: arch.id,
        loyalty: arch.base_loyalty + this.rng.nextInt(-8, 12),
        ambition: arch.base_ambition + this.rng.nextInt(-5, 8),
        competence: arch.base_competence + this.rng.nextInt(-6, 6),
        dirt: this.rng.nextInt(5, 35),
        status: 'active',
        seductionVulnerability: arch.seduction_vulnerability || 40
      };
      npcs.push(npc);
    }
    this.state.npcs = npcs;
    return npcs;
  }

  interactWithNPC(npcId, interactionType, params = {}) {
    const npc = this.state.npcs.find(n => n.id === npcId);
    if (!npc || npc.status !== 'active') throw new Error('NPC not found or inactive');

    let result = { success: true, message: '', changes: {} };

    if (interactionType === 'bribe') {
      const cost = params.amount || 25000;
      if (this.state.player.wealth < cost) return { success: false, message: 'Nicht genug persönliches Vermögen.' };
      this.state.player.wealth -= cost;
      npc.loyalty = Math.min(100, npc.loyalty + 18);
      this.state.player.corruptionScore = Math.min(100, this.state.player.corruptionScore + 6);
      result.message = `${npc.name} nimmt das Geld dankend an. Die Loyalität steigt – vorerst.`;
      result.changes = { loyalty: +18, corruption: +6 };
    } 
    else if (interactionType === 'sabotage') {
      npc.competence = Math.max(10, npc.competence - 15);
      npc.dirt = Math.min(100, npc.dirt + 20);
      this.state.company.reputation = Math.max(0, this.state.company.reputation - 8);
      result.message = `${npc.name} wurde sabotiert. Die Kompetenz leidet. Der Vorstand bemerkt Unruhe.`;
    } 
    else if (interactionType === 'seduce') {
      const scandalCfg = this.state.balance?.personal_scandals || {};
      const context = {
        seduction_vulnerability: npc.seductionVulnerability,
        corruption_score: this.state.player.corruptionScore,
        active_affairs_count: this.state.getActiveAffairsCount(),
        loyalty_to_npc: npc.loyalty,
        rounds_since_affair_start: this.state.round - (this.state.player.activeAffairs.find(a => a.npcId === npcId)?.startRound || this.state.round),
        player_personal_reputation: this.state.player.personalReputation
      };
      let risk = scandalCfg.base_risk_formula 
        ? this.formula.evaluate(scandalCfg.base_risk_formula, context)
        : 45;
      risk = Math.max(scandalCfg.min_risk || 8, Math.min(scandalCfg.max_risk || 92, risk));

      const exposed = this.rng.next() * 100 < risk * (scandalCfg.exposure_chance_per_round || 0.07) * 3;

      if (exposed) {
        this.state.player.activeAffairs = this.state.player.activeAffairs.filter(a => a.npcId !== npcId);
        this.state.company.boardConfidence = Math.max(0, this.state.company.boardConfidence - (scandalCfg.board_confidence_loss_on_exposure || 22));
        this.state.player.personalReputation = Math.max(0, this.state.player.personalReputation - (scandalCfg.personal_reputation_loss_on_exposure || 18));
        result.success = false;
        result.message = `Die Affäre mit ${npc.name} wurde aufgedeckt! Ein persönlicher Skandal eskaliert. Der Vorstand ist entsetzt.`;
        result.gameOverRisk = true;
        result.changes = { boardConfidence: -(scandalCfg.board_confidence_loss_on_exposure || 22) };
      } else {
        if (!this.state.player.activeAffairs.find(a => a.npcId === npcId)) {
          this.state.player.activeAffairs.push({ npcId, startRound: this.state.round, npcName: npc.name });
        }
        npc.loyalty = Math.min(100, npc.loyalty + 22);
        this.state.player.corruptionScore = Math.min(100, this.state.player.corruptionScore + 8);
        this.state.player.personalReputation = Math.min(100, this.state.player.personalReputation + 5);
        result.message = `Sie haben eine 'persönliche Synergie' mit ${npc.name} gestartet. Die Beziehung ist jetzt enger – und riskanter.`;
        result.changes = { loyalty: +22, corruption: +8 };
        this.eventBus.emit('affair:started', { npcId, npcName: npc.name });
      }
    } 
    else if (interactionType === 'promote') {
      npc.loyalty = Math.min(100, npc.loyalty + 10);
      result.message = `${npc.name} wurde befördert. Die Loyalität steigt.`;
    }

    this.eventBus.emit('npc:interacted', { npcId, type: interactionType, result });
    return result;
  }

  processNPCActions() {
    const actions = [];
    const rivals = this.state.npcs.filter(n => n.ambition > 70 && n.loyalty < 45 && n.status === 'active');
    for (const rival of rivals) {
      if (this.state.company.boardConfidence < 40 && this.rng.next() > 0.6) {
        this.state.company.boardConfidence = Math.max(0, this.state.company.boardConfidence - 5);
        actions.push({ npcId: rival.id, action: 'sabotage_attempt', effect: 'board_confidence -5' });
      }
    }
    return actions;
  }

  getRivals() { return this.state.npcs.filter(n => n.ambition > 70 && n.loyalty < 45); }
  getAllies() { return this.state.npcs.filter(n => n.loyalty > 65); }
}