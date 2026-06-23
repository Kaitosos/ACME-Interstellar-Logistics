/*
 * StarMap – Dedicated UI component for the interactive star map canvas.
 * 
 * Responsibilities:
 * - Canvas setup & ResizeObserver handling
 * - Rendering of planets (color-coded by government) + trade routes
 * - Hit detection on planet clicks
 * - Highlighting of selected planet
 *
 * Design decisions:
 * - Uses callback (onPlanetSelected) instead of direct DOM manipulation or tight coupling to Game
 *   → keeps the component purely visual/interactive and makes it reusable/testable
 * - All existing visual behavior, colors, sizing and route lines are preserved exactly
 * - Accessibility note: Canvas itself has aria-label in index.html; interactions are announced via Game toasts
 */
export class StarMap {
  constructor(canvasElement, onPlanetSelected) {
    this.canvas = canvasElement;
    this.ctx = canvasElement.getContext('2d', { alpha: true });
    this.onPlanetSelected = onPlanetSelected; // callback(planetObject)
    this.planetsOnMap = [];
    this._resizeObserver = null;

    this._setupListeners();
  }

  _setupListeners() {
    // Click handling with proper coordinate scaling for responsive canvas
    this.canvas.addEventListener('click', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.canvas.width / rect.width;
      const scaleY = this.canvas.height / rect.height;
      const x = (e.clientX - rect.left) * scaleX;
      const y = (e.clientY - rect.top) * scaleY;
      this._handleClick(x, y);
    });

    this._resizeObserver = new ResizeObserver(() => {
      this._resizeCanvas();
    });
    this._resizeObserver.observe(this.canvas.parentElement);
  }

  /**
   * Initial setup – should be called after construction
   */
  setup() {
    this._resizeCanvas();
  }

  /**
   * Cleanup – disconnects ResizeObserver (good practice for long-lived apps)
   */
  destroy() {
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }
  }

  /**
   * Main render method. Called whenever the map needs to be redrawn.
   * @param {Array} planets - universe.planets
   * @param {Array} tradeRoutes - active trade routes
   * @param {string|null} highlightPlanetId
   */
  render(planets, tradeRoutes = [], highlightPlanetId = null) {
    if (!this.ctx || !planets?.length) return;

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    // Background
    ctx.fillStyle = '#0a0c12';
    ctx.fillRect(0, 0, w, h);

    // Subtle starfield
    ctx.fillStyle = '#334455';
    for (let i = 0; i < 80; i++) {
      ctx.fillRect((i * 37) % w, (i * 61) % h, 1, 1);
    }

    this.planetsOnMap = [];

    planets.forEach((planet) => {
      const x = planet.location.x * (w / 1100);
      const y = planet.location.y * (h / 520);
      const size = Math.max(6, Math.min(18, (planet.attributes?.marketSize || 60) / 7));

      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);

      const gov = planet.governmentType;
      ctx.fillStyle =
        gov === 'corporatocracy' ? '#4a9eff' :
        gov === 'anarchy' ? '#ff6b4a' :
        gov === 'democracy' ? '#4ade80' :
        '#c084fc';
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

    // Draw active trade routes
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 1.5;
    tradeRoutes.forEach((route) => {
      const fromP = this.planetsOnMap.find((p) => p.planet.id === route.from);
      const toP = this.planetsOnMap.find((p) => p.planet.id === route.targetId);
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

  _resizeCanvas() {
    const container = this.canvas.parentElement;
    const w = container.clientWidth;
    const h = container.clientHeight;

    if (w > 0 && h > 0 && (this.canvas.width !== w || this.canvas.height !== h)) {
      this.canvas.width = w;
      this.canvas.height = h;
      // Note: Re-render is triggered by Game.js after resize
    }
  }

  _handleClick(x, y) {
    let closest = null;
    let minDist = Infinity;

    this.planetsOnMap.forEach((p) => {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < p.size + 12 && d < minDist) {
        minDist = d;
        closest = p.planet;
      }
    });

    if (closest && typeof this.onPlanetSelected === 'function') {
      this.onPlanetSelected(closest);
    }
  }
}
