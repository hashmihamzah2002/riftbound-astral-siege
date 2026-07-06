/* ============================================================
   camera.js — follows the player smoothly and provides screen
   shake. All world rendering happens between begin()/end().
   ============================================================ */

class Camera {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.viewW = 1280;   // CSS pixels; game updates these on resize
    this.viewH = 720;
    this.trauma = 0;     // 0..1, decays; shake offset scales with trauma^2
    this.shakeEnabled = true;
    this._ox = 0;
    this._oy = 0;
  }

  snapTo(x, y) { this.x = x; this.y = y; }

  follow(tx, ty, dt) {
    const k = 1 - Math.exp(-6 * dt); // framerate-independent smoothing
    this.x += (tx - this.x) * k;
    this.y += (ty - this.y) * k;
  }

  /** amount 0..1 — big hits ~0.5, boss slam ~0.8 */
  shake(amount) {
    if (!this.shakeEnabled) return;
    this.trauma = Math.min(1, this.trauma + amount);
  }

  update(dt) {
    this.trauma = Math.max(0, this.trauma - dt * 1.6);
    const mag = this.trauma * this.trauma * 14;
    this._ox = rand(-1, 1) * mag;
    this._oy = rand(-1, 1) * mag;
  }

  begin(ctx) {
    ctx.save();
    ctx.translate(
      Math.round(this.viewW / 2 - this.x + this._ox),
      Math.round(this.viewH / 2 - this.y + this._oy)
    );
  }
  end(ctx) { ctx.restore(); }

  worldToScreenX(wx) { return wx - this.x + this.viewW / 2; }
  worldToScreenY(wy) { return wy - this.y + this.viewH / 2; }

  /** Radius (in world units) that guarantees a point is off-screen. */
  offscreenRadius() {
    return Math.sqrt(this.viewW * this.viewW + this.viewH * this.viewH) / 2 + 70;
  }

  /** Is a world point within the view (with padding)? */
  onScreen(wx, wy, pad) {
    pad = pad || 40;
    const sx = this.worldToScreenX(wx), sy = this.worldToScreenY(wy);
    return sx > -pad && sx < this.viewW + pad && sy > -pad && sy < this.viewH + pad;
  }
}
