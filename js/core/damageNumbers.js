/* ============================================================
   damageNumbers.js — pooled floating combat text. Rapid hits
   on the same enemy within a short window merge into one
   growing number, so machine-gun builds stay readable.
   Toggled by the "Damage Numbers" setting.
   ============================================================ */

class DamageNumberSys {
  constructor() {
    this.enabled = true;     // synced from settings by Game
    this.cap = 220;
    this.list = [];
    this.pool = new Pool(() => ({
      x: 0, y: 0, vy: 0, val: 0, life: 0, maxLife: 0,
      color: "#fff", size: 13, mergeUntil: 0, owner: null,
    }));
    this.time = 0;
  }

  /** Damage on an enemy — merges bursts. `enemy` may be null. */
  add(enemy, x, y, amount, color) {
    if (!this.enabled) return;
    // merge into this enemy's live number if it's fresh
    if (enemy && enemy._dmgNum && enemy._dmgNum.owner === enemy && enemy._dmgNum.mergeUntil > this.time) {
      const e = enemy._dmgNum;
      e.val += amount;
      e.mergeUntil = this.time + 0.09;
      e.life = Math.max(e.life, e.maxLife * 0.8);
      e.size = Math.min(22, 13 + Math.log2(1 + e.val / 25) * 3);
      return;
    }
    if (this.list.length >= this.cap) return;
    const n = this.pool.get();
    n.x = x + rand(-6, 6); n.y = y - 10;
    n.vy = -46;
    n.val = amount;
    n.life = n.maxLife = 0.75;
    n.color = color || "#ffffff";
    n.size = 13;
    n.mergeUntil = this.time + 0.09;
    n.owner = enemy || null;
    if (enemy) enemy._dmgNum = n;
    this.list.push(n);
  }

  /** Plain floating text at a position (heals, XP notices). */
  addText(x, y, text, color) {
    if (!this.enabled) return;
    if (this.list.length >= this.cap) return;
    const n = this.pool.get();
    n.x = x; n.y = y - 12; n.vy = -38;
    n.val = text;             // strings render as-is
    n.life = n.maxLife = 0.9;
    n.color = color || "#5af07a";
    n.size = 13;
    n.mergeUntil = 0;
    n.owner = null;
    this.list.push(n);
  }

  update(dt) {
    this.time += dt;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const n = this.list[i];
      n.life -= dt;
      if (n.life <= 0) {
        if (n.owner && n.owner._dmgNum === n) n.owner._dmgNum = null;
        this.pool.put(swapRemove(this.list, i));
        continue;
      }
      n.y += n.vy * dt;
      n.vy *= 1 - 1.8 * dt;
    }
  }

  draw(ctx) {
    if (!this.list.length) return;
    ctx.save();
    ctx.textAlign = "center";
    for (let i = 0; i < this.list.length; i++) {
      const n = this.list[i];
      const a = clamp(n.life / n.maxLife, 0, 1);
      ctx.globalAlpha = a;
      ctx.font = "700 " + Math.round(n.size) + "px 'Segoe UI', sans-serif";
      const text = typeof n.val === "number" ? String(Math.round(n.val)) : n.val;
      ctx.fillStyle = "rgba(0,0,0,0.6)";
      ctx.fillText(text, n.x + 1, n.y + 1);
      ctx.fillStyle = n.color;
      ctx.fillText(text, n.x, n.y);
    }
    ctx.restore();
  }

  clear() {
    for (let i = 0; i < this.list.length; i++) {
      const n = this.list[i];
      if (n.owner && n.owner._dmgNum === n) n.owner._dmgNum = null;
      this.pool.put(n);
    }
    this.list.length = 0;
  }
}
