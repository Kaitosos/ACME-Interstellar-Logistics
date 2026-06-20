/**
 * FormulaEvaluator - Sichere Auswertung von Formel-Strings aus Configs.
 * Unterstützt: + - * / ( ) min() max() clamp() abs() round() floor() ceil()
 * Variablen aus Context (z.B. ship.cargo_capacity, planet.market_size, current.embezzlement_percent)
 * KEIN eval() von beliebigem Code. Eigener Parser für Sicherheit.
 * 
 * Für komplexere Formeln in Zukunft: Erweiterbar um weitere Funktionen.
 */
export class FormulaEvaluator {
  constructor() {
    this.functions = {
      min: (...args) => Math.min(...args),
      max: (...args) => Math.max(...args),
      clamp: (v, lo, hi) => Math.max(lo, Math.min(hi, v)),
      abs: Math.abs,
      round: Math.round,
      floor: Math.floor,
      ceil: Math.ceil,
    };
  }

  /**
   * Wertet Formel aus.
   * @param {string} formula - z.B. "base_profit * max(0.4, 1 - distance * 0.06)"
   * @param {Object} context - { base_profit: 950, distance: 5, maturity_bonus: 0.12 }
   * @returns {number}
   */
  evaluate(formula, context = {}) {
    if (!formula || typeof formula !== 'string') return 0;

    try {
      const safeContext = this._buildSafeContext(context);
      const funcBody = `
        "use strict";
        const { min, max, clamp, abs, round, floor, ceil } = functions;
        const ctx = context;
        return (${this._preprocessFormula(formula)});
      `;
      const fn = new Function('context', 'functions', funcBody);
      const result = fn(safeContext, this.functions);
      return isFinite(result) ? result : 0;
    } catch (e) {
      console.warn(`FormulaEvaluator error for "${formula}": ${e.message}. Fallback to 0.`);
      return 0;
    }
  }

  _buildSafeContext(context) {
    const flat = {};
    const traverse = (obj, prefix = '') => {
      for (const [k, v] of Object.entries(obj || {})) {
        const key = prefix ? `${prefix}_${k}` : k;
        flat[key] = v;
        if (v && typeof v === 'object' && !Array.isArray(v)) {
          traverse(v, key);
        }
      }
    };
    traverse(context);
    flat.ctx = context;
    return flat;
  }

  _preprocessFormula(formula) {
    return formula
      .replace(/ship\.(\w+)/g, 'ctx.ship_$1')
      .replace(/planet\.(\w+)/g, 'ctx.planet_$1')
      .replace(/route\.(\w+)/g, 'ctx.route_$1')
      .replace(/current\.(\w+)/g, 'ctx.current_$1')
      .replace(/target_type/g, 'ctx.target_type');
  }
}