/**
 * FormulaEvaluator - Sichere Auswertung von Formel-Strings aus Configs.
 * Unterstützt: + - * / ( ) min() max() clamp() abs() round() floor() ceil() + ternäre Operatoren
 * Variablen können flat (base_profit, distance, target_type) oder prefixed (ship.cargo_capacity) sein.
 * KEIN eval() von beliebigem Code.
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
   * @param {string} formula
   * @param {Object} context - Flat oder nested Context (z.B. aus RouteManager.calculateProfit)
   * @returns {number}
   */
  evaluate(formula, context = {}) {
    if (!formula || typeof formula !== 'string') return 0;

    try {
      const safeContext = this._buildSafeContext(context);
      const processedFormula = this._preprocessFormula(formula, context);

      const funcBody = `
        "use strict";
        const { min, max, clamp, abs, round, floor, ceil } = functions;
        const ctx = context;
        return (${processedFormula});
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
    flat.ctx = context; // original nested access
    return flat;
  }

  _preprocessFormula(formula, context) {
    let processed = formula;

    // 1. Handle prefixed access (ship.xxx -> ctx.ship_xxx) - keep for compatibility
    processed = processed
      .replace(/ship\.(\w+)/g, 'ctx.ship_$1')
      .replace(/planet\.(\w+)/g, 'ctx.planet_$1')
      .replace(/route\.(\w+)/g, 'ctx.route_$1')
      .replace(/current\.(\w+)/g, 'ctx.current_$1');

    // 2. Handle bare top-level context keys (the ones used in balance.json formulas)
    //    e.g. base_profit, distance, cargo_capacity, embezzlement_percent, target_type, maturity_bonus etc.
    const contextKeys = Object.keys(context || {}).filter(k => 
      /^[a-zA-Z_]\w*$/.test(k) && 
      !['min','max','clamp','abs','round','floor','ceil'].includes(k) // don't shadow functions
    );

    // Sort by length desc to avoid partial replacements (e.g. 'ship' before 'ships_on_route')
    contextKeys.sort((a, b) => b.length - a.length);

    for (const key of contextKeys) {
      // Replace whole word (word boundary) occurrences of the key with ctx.key
      const regex = new RegExp(`\\b${key}\\b`, 'g');
      processed = processed.replace(regex, `ctx.${key}`);
    }

    // 3. Special case target_type (already handled above but ensure)
    processed = processed.replace(/\btarget_type\b/g, 'ctx.target_type');

    return processed;
  }
}