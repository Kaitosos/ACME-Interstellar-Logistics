/**
 * OnboardingManager - Progressive Disclosure + Training Modules.
 */
export class OnboardingManager {
  constructor(state, config, eventBus) {
    this.state = state;
    this.config = config;
    this.eventBus = eventBus;
  }

  checkAndUnlockMilestones(currentRound) {
    const onboarding = this.config.get('onboarding');
    if (!onboarding || !onboarding.milestones) return [];

    const newly = [];
    for (const m of onboarding.milestones) {
      if (m.unlock_after_round <= currentRound && !this.state.unlockedFeatures.includes(m.feature)) {
        this.state.unlockedFeatures.push(m.feature);
        newly.push(m.feature);
        if (m.training_module_id) {
          this.state.pendingTrainingModule = m.training_module_id;
        }
        this.eventBus.emit('onboarding:featureUnlocked', { feature: m.feature, helpTextId: m.help_text_id });
      }
    }
    return newly;
  }

  getUnlockedFeatures() {
    return this.state.unlockedFeatures;
  }

  markHelpAsSeen(featureId) {
    if (!this.state.seenHelps.includes(featureId)) this.state.seenHelps.push(featureId);
  }

  getContextualHelp(featureId) {
    const onboarding = this.config.get('onboarding');
    return onboarding?.first_time_help?.[featureId] || null;
  }

  addDiscoveryLogEntry(entry) {
    this.state.discoveryLog.push({ round: this.state.round, text: entry });
    if (this.state.discoveryLog.length > 12) this.state.discoveryLog.shift();
  }
}