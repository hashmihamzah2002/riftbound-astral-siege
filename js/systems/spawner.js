/* ============================================================
   spawner.js — the Director. Reads SEGMENTS/EVENTS from
   js/data/waves.js and paces the entire run: continuous
   spawning, Rift Surges, Elite Breaches, Astral Collapses and
   boss arrivals — with warning banners for all major events.

   Spawns happen on a ring just outside the visible screen,
   never on top of the player, and always inside the arena.
   ============================================================ */

class Director {
  constructor(game) {
    this.game = game;
    this.reset();
  }

  reset() {
    this.segIdx = 0;
    this.evIdx = 0;
    this.credit = 0;             // fractional spawns carried between frames
    this.surgeUntil = 0;
    this.surgeMult = 1;
    this.rifts = [];             // visual rift tears at event spawn points
  }

  update(dt) {
    const g = this.game;
    const t = g.time;

    // advance the active spawn segment
    while (this.segIdx + 1 < SEGMENTS.length && SEGMENTS[this.segIdx + 1].t <= t) this.segIdx++;
    const seg = SEGMENTS[this.segIdx];

    // fire due events
    while (this.evIdx < EVENTS.length && EVENTS[this.evIdx].t <= t) {
      this._trigger(EVENTS[this.evIdx]);
      this.evIdx++;
    }

    // effective spawn rate
    let rate = seg.rate;
    if (t < this.surgeUntil) rate *= this.surgeMult;
    if (g.enemies.boss) rate *= 0.55;   // breathe a little during boss fights

    this.credit += rate * dt;
    while (this.credit >= 1) {
      this.credit -= 1;
      if (g.enemies.count >= BALANCE.caps.enemies) break;
      this._spawnFromPool(seg.pool);
    }

    // fade rift visuals
    for (let i = this.rifts.length - 1; i >= 0; i--) {
      this.rifts[i].t -= dt;
      if (this.rifts[i].t <= 0) swapRemove(this.rifts, i);
    }
  }

  _trigger(ev) {
    const g = this.game;
    switch (ev.type) {
      case "surge":
        this.surgeUntil = g.time + ev.dur;
        this.surgeMult = ev.mult;
        g.hud.banner(ev.text, "#b46bff", 2.4, "spawn rate increased");
        g.audio.sfx("warn");
        break;

      case "collapse": {
        this.surgeUntil = g.time + ev.dur;
        this.surgeMult = ev.mult;
        g.hud.banner(ev.text, "#ff5b8d", 3, "the arena is failing");
        g.audio.sfx("bossWarn");
        // instant ring of enemies all around the player
        const seg = SEGMENTS[this.segIdx];
        const n = 22;
        const dist = g.camera.offscreenRadius() * 0.95;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU;
          const pos = this._clampIntoArena(g.player.x + Math.cos(a) * dist, g.player.y + Math.sin(a) * dist, 20);
          const id = this._pickFromPool(seg.pool);
          if (id) {
            g.enemies.spawn(id, pos.x, pos.y);
            if (i % 3 === 0) this.rifts.push({ x: pos.x, y: pos.y, t: 0.9, max: 0.9 });
          }
        }
        break;
      }

      case "elite": {
        g.hud.banner(ev.text, "#ffd75a", 2.6, "empowered creatures incoming");
        g.audio.sfx("warn");
        for (let i = 0; i < ev.count; i++) {
          const pos = this._spawnPos();
          if (i === 0) {
            g.enemies.spawn("astralSentinel", pos.x, pos.y);
          } else {
            g.enemies.spawn(choice(ELITE_POOL), pos.x, pos.y, { elite: true });
          }
          this.rifts.push({ x: pos.x, y: pos.y, t: 1.1, max: 1.1 });
        }
        break;
      }

      case "boss": {
        g.hud.bossWarning(ev.text);
        g.audio.sfx("bossWarn");
        g.camera.shake(0.5);
        const boss = g.enemies.spawnBoss(ev.id);
        if (boss) this.rifts.push({ x: boss.x, y: boss.y, t: 1.6, max: 1.6 });
        break;
      }
    }
  }

  _pickFromPool(pool) {
    let total = 0;
    for (const id in pool) total += pool[id];
    let roll = Math.random() * total;
    for (const id in pool) {
      roll -= pool[id];
      if (roll <= 0) return id;
    }
    return null;
  }

  _spawnFromPool(pool) {
    const id = this._pickFromPool(pool);
    if (!id) return;
    const pos = this._spawnPos();
    this.game.enemies.spawn(id, pos.x, pos.y);
  }

  /** Position just off-screen, inside the arena, never near the player. */
  _spawnPos() {
    const g = this.game;
    const base = g.camera.offscreenRadius();
    let best = null, bestD = -1;
    for (let tries = 0; tries < 8; tries++) {
      const a = rand(0, TAU);
      const d = base + rand(20, 240);
      const pos = this._clampIntoArena(g.player.x + Math.cos(a) * d, g.player.y + Math.sin(a) * d, 30);
      const pd = dist2(pos.x, pos.y, g.player.x, g.player.y);
      if (pd > 420 * 420) return pos;        // safely far — use it
      if (pd > bestD) { bestD = pd; best = pos; } // otherwise keep the farthest candidate
    }
    return best;
  }

  _clampIntoArena(x, y, pad) {
    const maxR = BALANCE.arenaRadius - pad;
    const len = Math.sqrt(x * x + y * y);
    if (len > maxR) { x = (x / len) * maxR; y = (y / len) * maxR; }
    return { x, y };
  }

  /** Purple rift tears where event enemies breached in. */
  draw(ctx) {
    for (let i = 0; i < this.rifts.length; i++) {
      const r = this.rifts[i];
      const a = clamp(r.t / r.max, 0, 1);
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = a * 0.85;
      ctx.strokeStyle = "#b46bff";
      ctx.fillStyle = "rgba(30,8,50,0.9)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 10 * a + 3, 44 * a + 8, 0.35, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.globalAlpha = a * 0.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 20 * a + 5, 62 * a + 10, 0.35, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }
}
