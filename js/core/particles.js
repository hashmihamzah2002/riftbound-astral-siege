/* ============================================================
   particles.js — pooled particle system for hits, deaths,
   explosions, pickups, trails and rings. Hard-capped so heavy
   fights can never allocate unbounded effects.
   ============================================================ */

class ParticleSys {
  constructor(cap) {
    this.cap = cap || 900;
    this.list = [];
    this.pool = new Pool(() => ({
      x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0,
      size: 3, color: "#fff", drag: 0, shape: "dot", grow: 0,
    }));
  }

  spawn(x, y, vx, vy, life, size, color, opts) {
    if (this.list.length >= this.cap) return null; // cap reached: drop new effects, never old gameplay
    const p = this.pool.get();
    p.x = x; p.y = y; p.vx = vx; p.vy = vy;
    p.life = life; p.maxLife = life;
    p.size = size; p.color = color;
    p.drag = opts && opts.drag !== undefined ? opts.drag : 2.5;
    p.shape = (opts && opts.shape) || "dot";
    p.grow = (opts && opts.grow) || 0;
    this.list.push(p);
    return p;
  }

  /** Radial burst — enemy deaths, impacts. */
  burst(x, y, color, count, speed, size, life) {
    count = count || 8; speed = speed || 120; size = size || 3; life = life || 0.4;
    for (let i = 0; i < count; i++) {
      const a = rand(0, TAU), s = speed * rand(0.35, 1);
      this.spawn(x, y, Math.cos(a) * s, Math.sin(a) * s, life * rand(0.6, 1.2), size * rand(0.6, 1.3), color);
    }
  }

  /** Expanding ring — explosions, level ups, auras. */
  ring(x, y, color, targetRadius, life) {
    const p = this.spawn(x, y, 0, 0, life || 0.35, 4, color, { shape: "ring", drag: 0 });
    if (p) p.grow = (targetRadius || 60) / (life || 0.35);
  }

  /** Rising sparkles — pickups, heals, evolutions. */
  sparkle(x, y, color, count) {
    for (let i = 0; i < (count || 5); i++) {
      this.spawn(x + rand(-8, 8), y + rand(-8, 8), rand(-20, 20), rand(-70, -30),
        rand(0.3, 0.6), rand(1.5, 3), color, { drag: 0.5, shape: "spark" });
    }
  }

  update(dt) {
    const list = this.list;
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.life -= dt;
      if (p.life <= 0) { this.pool.put(swapRemove(list, i)); continue; }
      const d = 1 - Math.min(1, p.drag * dt);
      p.vx *= d; p.vy *= d;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.grow) p.size += p.grow * dt;
    }
  }

  draw(ctx) {
    const list = this.list;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      const a = clamp(p.life / p.maxLife, 0, 1);
      ctx.globalAlpha = a * 0.9;
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;
      if (p.shape === "ring") {
        ctx.lineWidth = 2.5 * a + 0.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.1, p.size), 0, TAU);
        ctx.stroke();
      } else if (p.shape === "spark") {
        ctx.fillRect(p.x - p.size / 2, p.y - p.size * 1.5, p.size, p.size * 3);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.1, p.size * a), 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  clear() {
    for (let i = 0; i < this.list.length; i++) this.pool.put(this.list[i]);
    this.list.length = 0;
  }
}
