/*
 * RoutePlanner – Dedicated UI component for the route planning section.
 *
 * Responsibilities:
 * - Rendering and managing the multi-ship selection checkboxes
 * - Keyboard support (Space/Enter) and ARIA attributes
 * - Live preview calculation and display
 * - Providing selected ship IDs to the orchestrator
 *
 * Design decisions:
 * - Uses callbacks for profit calculation and route creation to stay decoupled
 * - Queries stable DOM elements internally (minimal API surface)
 * - Preserves 100% of existing behavior, accessibility and UX feedback
 */
export class RoutePlanner {
  constructor(config, callbacks = {}) {
    this.config = config;
    this.callbacks = callbacks; // { calculateProfit, planRoute, showToast }

    this.shipSelectContainer = document.getElementById('route-ship-select');
    this.previewEl = document.getElementById('route-preview');
    this.fromSelect = document.getElementById('route-from');
    this.targetSelect = document.getElementById('route-target');
    this.embSelect = document.getElementById('embezzlement');
  }

  /**
   * Renders the list of available ships as selectable checkboxes.
   * Includes full keyboard and ARIA support.
   */
  renderShipSelection(availableShips) {
    if (!this.shipSelectContainer) return;

    this.shipSelectContainer.innerHTML = '';

    if (!availableShips || availableShips.length === 0) {
      this.shipSelectContainer.innerHTML = `
        <div class="ship-select-empty">
          <span>🚀</span>
          <span>Keine freien Schiffe verfügbar.<br><small>Schließe laufende Routen ab oder kaufe neue Schiffe.</small></span>
        </div>`;
      this._updateSelectedCount(0);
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

      // Click on the whole item toggles checkbox (better UX)
      item.addEventListener('click', (e) => {
        if (e.target.tagName !== 'INPUT') {
          const cb = item.querySelector('input[type="checkbox"]');
          cb.checked = !cb.checked;
          item.classList.toggle('checked', cb.checked);
          item.setAttribute('aria-checked', cb.checked ? 'true' : 'false');
          this.updatePreview();
          this._updateSelectedCount();
        }
      });

      const checkbox = item.querySelector('input[type="checkbox"]');
      checkbox.addEventListener('change', () => {
        item.classList.toggle('checked', checkbox.checked);
        item.setAttribute('aria-checked', checkbox.checked ? 'true' : 'false');
        this.updatePreview();
        this._updateSelectedCount();
      });

      // Keyboard support (Space / Enter)
      item.addEventListener('keydown', (e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          const cb = item.querySelector('input[type="checkbox"]');
          cb.checked = !cb.checked;
          item.classList.toggle('checked', cb.checked);
          item.setAttribute('aria-checked', cb.checked ? 'true' : 'false');
          this.updatePreview();
          this._updateSelectedCount();
        }
      });

      this.shipSelectContainer.appendChild(item);
    });

    this._updateSelectedCount();
  }

  /**
   * Updates the live profit preview based on current selections.
   */
  updatePreview() {
    if (!this.previewEl || !this.fromSelect || !this.targetSelect || !this.embSelect) return;

    const from = this.fromSelect.value;
    const targetVal = this.targetSelect.value;
    const emb = parseInt(this.embSelect.value) || 0;

    if (!from || !targetVal) {
      this.previewEl.innerHTML = 'Wählen Sie Von und Ziel...';
      return;
    }

    const [targetId, targetType] = targetVal.split('|');
    const selectedShipIds = this.getSelectedShipIds();

    if (selectedShipIds.length === 0) {
      this.previewEl.innerHTML = `
        <span style="color:#ff9f1c">Bitte mindestens ein Schiff auswählen.</span><br>
        <span style="font-size:12px; color:#888;">Die Vorschau zeigt den erwarteten Profit basierend auf deinen ausgewählten Schiffen.</span>
      `;
      return;
    }

    const tempRoute = {
      from,
      targetId,
      targetType,
      assignedShipIds: selectedShipIds,
      activeRounds: 2,
      embezzlementPercent: emb
    };

    try {
      const calculate = this.callbacks.calculateProfit;
      if (typeof calculate !== 'function') {
        this.previewEl.innerHTML = 'Vorschau nicht verfügbar.';
        return;
      }

      const proj = calculate(tempRoute);
      const shipCount = selectedShipIds.length;

      const hasEmbezzlement = window.game?.state?.unlockedFeatures?.includes('embezzlement_slider');
      if (hasEmbezzlement) {
        this.previewEl.innerHTML = `
          <strong>${shipCount} Schiff(e) ausgewählt</strong><br>
          Erwarteter Firmen-Profit: <span style="color:#00d68f">${proj.companyProfit.toLocaleString()} Cr</span><br>
          Persönlicher Gewinn (${emb}%): <span style="color:#ff9f1c">${proj.personalProfit.toLocaleString()} Cr</span><br>
          Audit-Risiko ↑: <span style="color:#ff3b5c">+${proj.auditRiskIncrease}</span> &nbsp; Erfolgschance: ${(proj.successChance * 100).toFixed(0)}%
        `;
      } else {
        this.previewEl.innerHTML = `
          <strong>${shipCount} Schiff(e) ausgewählt</strong><br>
          Erwarteter Firmen-Profit: <span style="color:#00d68f">${proj.companyProfit.toLocaleString()} Cr</span><br>
          Erfolgschance: ${(proj.successChance * 100).toFixed(0)}%
        `;
      }
    } catch (e) {
      this.previewEl.innerHTML = 'Vorschau nicht verfügbar.';
    }
  }

  /**
   * Returns array of currently selected ship IDs.
   */
  getSelectedShipIds() {
    if (!this.shipSelectContainer) return [];
    const checked = this.shipSelectContainer.querySelectorAll('input[type="checkbox"]:checked');
    return Array.from(checked).map(cb => cb.dataset.shipId);
  }

  _updateSelectedCount(count = null) {
    const countEl = document.getElementById('selected-ships-count');
    if (!countEl) return;

    if (count !== null) {
      countEl.textContent = count;
      return;
    }
    const checked = this.shipSelectContainer.querySelectorAll('input[type="checkbox"]:checked').length;
    countEl.textContent = checked;
  }

  /**
   * Attempts to create a route with currently selected ships.
   * Validation + delegation to callback.
   */
  attemptCreateRoute() {
    const from = this.fromSelect?.value;
    const targetVal = this.targetSelect?.value;
    const emb = parseInt(this.embSelect?.value) || 0;

    if (!from || !targetVal) {
      if (this.callbacks.showToast) this.callbacks.showToast('Bitte Von und Ziel auswählen.', 'warning');
      return { success: false, reason: 'missing_from_target' };
    }

    const [targetId, targetType] = targetVal.split('|');
    const shipIds = this.getSelectedShipIds();

    if (shipIds.length === 0) {
      if (this.callbacks.showToast) this.callbacks.showToast('Bitte mindestens ein Schiff für die Route auswählen!', 'warning');
      return { success: false, reason: 'no_ships_selected' };
    }

    return {
      success: true,
      data: { from, targetId, targetType, shipIds, emb }
    };
  }
}
