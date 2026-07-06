/* ============================================================
   projectiles.js — pooled projectiles for both sides, plus
   mines / singularity wells, explosions, and lingering burn
   fields. Player shots collide via the spatial grid.
   ============================================================ */

class ProjectileSys {
  constructor(game) {
    this.game = game;
    this.shots = [];      // player projectiles
    this.enemyShots = [];
    this.mines = [];
    this.zones = [];      // friendly burn fields (Supernova Core)
    this.pool = new Pool(() => ({
      x: 0, y: 0, vx: 0, vy: 0, dmg: 0, pierce: 0, size: 6, life: 0,
      color: "#fff", kind: "bolt", homing: 0, knockback: 0,
      blast: 0, burnDps: 0, burnDur: 0, burnRadius: 0,
      hitList: [],
    }));
    this.minePool = new Pool(() => ({
      x: 0, y: 0, state: "arm", t: 0, dmg: 0, blast: 0, trigger: 0, size: 9,
      fuse: 0, color: "#fff", pullRadius: 0, pullTime: 0, pullForce: 0, spin: 0,
    }));
  }

  /** Fire a player projectile. Returns false when the cap is hit. */
  fire(o) {
    if (this.shots.length >= BALANCE.caps.projectiles) return false;
    const p = this.pool.get();
    p.x = o.x; p.y = o.y;
    p.vx = Math.cos(o.angle) * o.speed;
    p.vy = Math.sin(o.angle) * o.speed;
    p.dmg = o.dmg;
    p.pierce = o.pierce || 0;
    p.size = o.size || 6;
    p.life = o.life || 1.7;
    p.color = o.color || "#fff";
    p.kind = o.kind || "bolt";
    p.homing = o.homing || 0;
    p.knockback = o.knockback || 0;
    p.blast = o.blast || 0;
    p.burnDps = o.burnDps || 0;
    p.burnDur = o.burnDur || 0;
    p.burnRadius = o.burnRadius || 0;
    p.hitList.length = 0;
    this.shots.push(p);
    return true;
  }

  fireEnemy(o) {
    const p = this.pool.get();
    p.x = o.x; p.y = o.y;
    p.vx = Math.cos(o.angle) * o.speed;
    p.vy = Math.sin(o.angle) * o.speed;
    p.dmg = o.dmg;
    p.size = o.size || 7;
    p.life = o.life || 5;
    p.color = o.color || "#ff7b9d";
    p.kind = "enemy";
    p.hitList.length = 0;
    this.enemyShots.push(p);
  }

  dropMine(o) {
    const m = this.minePool.get();
    m.x = o.x; m.y = o.y;
    m.state = "arm";
    m.t = o.arm;
    m.dmg = o.dmg; m.blast = o.blast;
    m.trigger = o.trigger; m.fuse = o.fuse;
    m.size = o.size; m.color = o.color;
    m.pullRadius = o.pullRadius || 0;
    m.pullTime = o.pullTime || 0;
    m.pullForce = o.pullForce || 0;
    m.spin = rand(0, TAU);
    this.mines.push(m);
    this.game.audio.sfx("mine");
  }

  /** Area explosion: damages every enemy in radius, spawns effects. */
  explode(x, y, radius, dmg, color, opts) {
    const g = this.game;
    g.enemies.eachInCircle(x, y, radius, (e) => {
      g.enemies.damage(e, dmg, { fromX: x, fromY: y, knockback: 120, color });
    });
    g.particles.ring(x, y, color, radius, 0.32);
    g.particles.burst(x, y, color, 14, 220, 4, 0.45);
    g.camera.shake(Math.min(0.4, 0.12 + radius / 600));
    g.audio.sfx("explosion");
    if (opts && opts.burnDps) {
      this.zones.push({
        x, y, r: opts.burnRadius || radius * 0.75,
        dps: opts.burnDps, life: opts.burnDur, maxLife: opts.burnDur,
        tickT: 0, color,
      });
    }
  }

  update(dt) {
    const g = this.game;

    /* ---- player shots ---- */
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const p = this.shots[i];
      p.life -= dt;
      if (p.life <= 0) {
        if (p.kind === "comet") this._detonate(p);
        this.pool.put(swapRemove(this.shots, i));
        continue;
      }
      if (p.homing > 0) {
        const target = g.enemies.nearest(p.x, p.y, 260);
        if (target) {
          const want = Math.atan2(target.y - p.y, target.x - p.x);
          const cur = Math.atan2(p.vy, p.vx);
          let diff = want - cur;
          while (diff > Math.PI) diff -= TAU;
          while (diff < -Math.PI) diff += TAU;
          const turn = clamp(diff, -p.homing * dt, p.homing * dt);
          const spd = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
          p.vx = Math.cos(cur + turn) * spd;
          p.vy = Math.sin(cur + turn) * spd;
        }
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // collide with enemies
      let dead = false;
      g.grid.queryCircle(p.x, p.y, p.size + 40, (e) => {
        if (e.dead || p.hitList.includes(e)) return false;
        const rr = p.size + e.r;
        if (dist2(p.x, p.y, e.x, e.y) > rr * rr) return false;
        p.hitList.push(e);
        if (p.kind === "comet") {
          this._detonate(p);
          dead = true;
          return true;
        }
        g.enemies.damage(e, p.dmg, { fromX: p.x, fromY: p.y, knockback: p.knockback, color: p.color });
        if (p.pierce > 0) { p.pierce--; return false; }
        dead = true;
        return true;
      });
      if (dead) { this.pool.put(swapRemove(this.shots, i)); continue; }
    }

    /* ---- enemy shots ---- */
    const pl = g.player;
    for (let i = this.enemyShots.length - 1; i >= 0; i--) {
      const p = this.enemyShots[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const rr = p.size + pl.r;
      if (pl.alive && dist2(p.x, p.y, pl.x, pl.y) < rr * rr) {
        pl.hurt(p.dmg);
        p.life = 0;
      }
      if (p.life <= 0) this.pool.put(swapRemove(this.enemyShots, i));
    }

    /* ---- mines ---- */
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i];
      m.spin += dt * 2;
      if (m.state === "arm") {
        m.t -= dt;
        if (m.t <= 0) { m.state = "armed"; m.t = m.fuse; }
      } else if (m.state === "armed") {
        m.t -= dt;
        let triggered = m.t <= 0;
        if (!triggered) {
          g.grid.queryCircle(m.x, m.y, m.trigger + 40, (e) => {
            if (e.dead) return false;
            const rr = m.trigger + e.r;
            if (dist2(m.x, m.y, e.x, e.y) < rr * rr) { triggered = true; return true; }
            return false;
          });
        }
        if (triggered) {
          if (m.pullRadius > 0) { m.state = "pull"; m.t = m.pullTime; }
          else { this._explodeMine(m); this.minePool.put(swapRemove(this.mines, i)); continue; }
        }
      } else if (m.state === "pull") {
        // black hole: drag enemies toward the core
        m.t -= dt;
        g.grid.queryCircle(m.x, m.y, m.pullRadius, (e) => {
          if (e.dead) return false;
          const d = Math.sqrt(dist2(m.x, m.y, e.x, e.y));
          if (d < m.pullRadius && d > 4) {
            const pull = m.pullForce * (1 - e.knockResist * 0.5) * dt;
            e.x += ((m.x - e.x) / d) * pull;
            e.y += ((m.y - e.y) / d) * pull;
          }
          return false;
        });
        if (Math.random() < dt * 20) {
          const a = rand(0, TAU), d = rand(20, m.pullRadius);
          const px = m.x + Math.cos(a) * d, py = m.y + Math.sin(a) * d;
          g.particles.spawn(px, py, (m.x - px) * 3, (m.y - py) * 3, 0.3, 2, m.color);
        }
        if (m.t <= 0) { this._explodeMine(m); this.minePool.put(swapRemove(this.mines, i)); continue; }
      }
    }

    /* ---- burn fields ---- */
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.life -= dt;
      z.tickT -= dt;
      if (z.tickT <= 0) {
        z.tickT = 0.25;
        g.enemies.eachInCircle(z.x, z.y, z.r, (e) => {
          g.enemies.damage(e, z.dps * 0.25, { color: z.color, noSound: true });
        });
      }
      if (z.life <= 0) swapRemove(this.zones, i);
    }
  }

  _detonate(p) {
    this.explode(p.x, p.y, p.blast, p.dmg, p.color,
      p.burnDps ? { burnDps: p.burnDps, burnDur: p.burnDur, burnRadius: p.burnRadius } : null);
  }

  _explodeMine(m) {
    this.explode(m.x, m.y, m.blast, m.dmg, m.color);
  }

  draw(ctx) {
    ctx.save();

    // burn fields (under everything else)
    for (let i = 0; i < this.zones.length; i++) {
      const z = this.zones[i];
      const a = clamp(z.life / z.maxLife, 0, 1);
      ctx.globalAlpha = 0.16 * a + 0.05 * Math.sin(performance.now() / 90);
      ctx.fillStyle = z.color;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.5 * a;
      ctx.strokeStyle = z.color;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // mines
    for (let i = 0; i < this.mines.length; i++) {
      const m = this.mines[i];
      const armed = m.state !== "arm";
      const pulse = 0.75 + 0.25 * Math.sin(m.spin * 3);
      if (m.state === "pull") {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const grad = ctx.createRadialGradient(m.x, m.y, 1, m.x, m.y, m.pullRadius * 0.6);
        grad.addColorStop(0, "rgba(20,8,30,0.9)");
        grad.addColorStop(0.4, m.color + "55");
        grad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.pullRadius * 0.6, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      ctx.strokeStyle = m.color;
      ctx.fillStyle = armed ? m.color : "rgba(255,255,255,0.25)";
      ctx.lineWidth = 2;
      ctx.globalAlpha = armed ? pulse : 0.6;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.size, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.size * 0.45, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // player shots with additive glow trails
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < this.shots.length; i++) {
      const p = this.shots[i];
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = p.size * 0.8;
      ctx.beginPath();
      ctx.moveTo(p.x - p.vx * 0.045, p.y - p.vy * 0.045);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = p.color;
      if (p.kind === "dagger") {
        const a = Math.atan2(p.vy, p.vx);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(p.size * 1.8, 0);
        ctx.lineTo(-p.size, p.size * 0.7);
        ctx.lineTo(-p.size, -p.size * 0.7);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, TAU);
        ctx.fill();
        if (p.kind === "comet") {
          ctx.globalAlpha = 0.35;
          ctx.beginPath();
          ctx.arc(p.x - p.vx * 0.08, p.y - p.vy * 0.08, p.size * 0.7, 0, TAU);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
    }

    // enemy shots — high-visibility hot pink
    ctx.globalCompositeOperation = "source-over";
    for (let i = 0; i < this.enemyShots.length; i++) {
      const p = this.enemyShots[i];
      ctx.fillStyle = "#2b0d18";
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size + 2, 0, TAU);
      ctx.fill();
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  clear() {
    for (const p of this.shots) this.pool.put(p);
    for (const p of this.enemyShots) this.pool.put(p);
    for (const m of this.mines) this.minePool.put(m);
    this.shots.length = 0;
    this.enemyShots.length = 0;
    this.mines.length = 0;
    this.zones.length = 0;
  }

  get count() { return this.shots.length + this.enemyShots.length + this.mines.length; }
}
