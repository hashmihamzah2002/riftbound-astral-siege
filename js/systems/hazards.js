/* ============================================================
   hazards.js — environmental hazards for the Astral Collapse
   phase: astral storm zones that telegraph, then turn deadly.
   Config lives in HAZARD_CONF (js/data/waves.js).
   ============================================================ */

class HazardSys {
  constructor(game) {
    this.game = game;
    this.zones = [];   // { x, y, r, state: 'tele'|'on', t, dur, tickT }
    this.nextAt = HAZARD_CONF.startT + 4;
  }

  reset() {
    this.zones.length = 0;
    this.nextAt = HAZARD_CONF.startT + 4;
  }

  update(dt) {
    const g = this.game;
    const c = HAZARD_CONF;

    // spawn new storm groups during phase 3
    if (g.time >= c.startT && g.time >= this.nextAt) {
      this.nextAt = g.time + c.period;
      const n = randInt(c.countMin, c.countMax);
      for (let i = 0; i < n; i++) {
        const a = rand(0, TAU), d = rand(90, c.spawnDist);
        let x = g.player.x + Math.cos(a) * d;
        let y = g.player.y + Math.sin(a) * d;
        const len = Math.sqrt(x * x + y * y);
        const maxR = BALANCE.arenaRadius - 60;
        if (len > maxR) { x = (x / len) * maxR; y = (y / len) * maxR; }
        this.zones.push({
          x, y, r: rand(c.radiusMin, c.radiusMax),
          state: "tele", t: c.telegraph, dur: c.telegraph, tickT: 0,
        });
      }
      g.audio.sfx("warn");
    }

    const pl = g.player;
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.t -= dt;
      if (z.state === "tele") {
        if (z.t <= 0) {
          z.state = "on";
          z.t = c.activeDur;
          z.dur = c.activeDur;
          g.particles.ring(z.x, z.y, "#ff5b8d", z.r, 0.3);
        }
      } else {
        // damage the player while standing inside
        z.tickT -= dt;
        if (z.tickT <= 0 && pl.alive) {
          z.tickT = c.tick;
          const rr = z.r + pl.r * 0.4;
          if (dist2(z.x, z.y, pl.x, pl.y) < rr * rr) pl.hurt(c.dmg);
        }
        if (Math.random() < dt * 8) {
          const a = rand(0, TAU), d = rand(0, z.r);
          g.particles.spawn(z.x + Math.cos(a) * d, z.y + Math.sin(a) * d,
            rand(-15, 15), rand(-60, -20), 0.3, 2, "#ff5b8d", { shape: "spark" });
        }
        if (z.t <= 0) swapRemove(this.zones, i);
      }
    }
  }

  draw(ctx) {
    const cam = this.game.camera;
    for (let i = 0; i < this.zones.length; i++) {
      const z = this.zones[i];
      if (!cam.onScreen(z.x, z.y, z.r + 40)) continue;
      const frac = clamp(z.t / z.dur, 0, 1);
      ctx.save();
      if (z.state === "tele") {
        // filling warning circle
        ctx.globalAlpha = 0.13;
        ctx.fillStyle = "#ff5b8d";
        ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU); ctx.fill();
        ctx.globalAlpha = 0.7;
        ctx.strokeStyle = "#ff5b8d";
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 8]);
        ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU); ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(z.x, z.y, z.r * (1 - frac), 0, TAU); ctx.stroke();
      } else {
        const pulse = 0.22 + 0.1 * Math.sin(performance.now() / 60);
        ctx.globalAlpha = pulse * (0.4 + 0.6 * frac);
        ctx.fillStyle = "#ff5b8d";
        ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU); ctx.fill();
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = "#ffb0c4";
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU); ctx.stroke();
      }
      ctx.restore();
    }
  }
}
