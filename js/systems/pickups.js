/* ============================================================
   pickups.js — everything enemies drop: Astral Shards (XP),
   health orbs, star magnets, and Relic Caches (chests).
   Shards fly to the player once inside the pickup radius.
   Pooled + hard-capped: past the cap, new shard value merges
   into the nearest existing shard instead of spawning.
   ============================================================ */

class PickupSys {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.pool = new Pool(() => ({
      x: 0, y: 0, vx: 0, vy: 0, type: "gem", value: 0,
      magnet: false, big: false, t: 0,
    }));
    this.streak = 0;      // consecutive pickups raise the blip pitch
    this.streakT = 0;
  }

  _make(type, x, y) {
    const p = this.pool.get();
    p.x = x; p.y = y;
    p.vx = rand(-40, 40); p.vy = rand(-40, 40);
    p.type = type;
    p.value = 0;
    p.magnet = false;
    p.big = false;
    p.t = rand(0, TAU);
    this.list.push(p);
    return p;
  }

  gemCount() {
    let n = 0;
    for (let i = 0; i < this.list.length; i++) if (this.list[i].type === "gem") n++;
    return n;
  }

  spawnGem(x, y, value) {
    if (value <= 0) return;
    // cap: merge into the nearest existing shard instead of spawning
    if (this.gemCount() >= BALANCE.caps.gems) {
      let best = null, bestD = Infinity;
      for (let i = 0; i < this.list.length; i++) {
        const p = this.list[i];
        if (p.type !== "gem") continue;
        const d = dist2(x, y, p.x, p.y);
        if (d < bestD) { bestD = d; best = p; }
      }
      if (best) best.value += value;
      return;
    }
    const p = this._make("gem", x + rand(-6, 6), y + rand(-6, 6));
    p.value = value;
  }

  spawnOrb(x, y) { this._make("orb", x, y); }
  spawnMagnet(x, y) { this._make("magnet", x, y); }
  spawnChest(x, y, big) {
    const p = this._make("chest", x, y);
    p.big = !!big;
    p.vx = p.vy = 0;
  }

  /** Pull every shard on the field toward the player (magnet pickup). */
  magnetizeAll() {
    for (let i = 0; i < this.list.length; i++) {
      if (this.list[i].type === "gem") this.list[i].magnet = true;
    }
  }

  update(dt) {
    const g = this.game;
    const pl = g.player;
    if (!pl.alive) return;
    this.streakT -= dt;
    if (this.streakT <= 0) this.streak = 0;

    const pickR = pl.pickupRadius;

    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.t += dt;
      // initial scatter settles quickly
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 4 * dt;
      p.vy *= 1 - 4 * dt;

      const d2 = dist2(p.x, p.y, pl.x, pl.y);

      // chests are contact-only; everything else magnetizes in pickup range
      if (p.type !== "chest" && !p.magnet && d2 < pickR * pickR) p.magnet = true;

      if (p.magnet) {
        const d = Math.sqrt(d2) || 1;
        const spd = Math.max(430, d * 7);
        p.x += ((pl.x - p.x) / d) * spd * dt;
        p.y += ((pl.y - p.y) / d) * spd * dt;
      }

      // collect on contact
      const cr = pl.r + (p.type === "chest" ? 18 : 9);
      if (d2 < cr * cr) {
        this._collect(p);
        this.pool.put(swapRemove(this.list, i));
      }
    }
  }

  _collect(p) {
    const g = this.game;
    const pl = g.player;
    switch (p.type) {
      case "gem": {
        pl.addXP(p.value);
        g.runStats.gemsCollected++;
        this.streak = Math.min(this.streak + 1, 12);
        this.streakT = 1.1;
        g.audio.sfx("pickup", { pitch: 1 + this.streak * 0.05 });
        g.particles.sparkle(pl.x, pl.y - 8, "#39d5ff", 2);
        break;
      }
      case "orb":
        pl.heal(BALANCE.drops.healthOrbHeal);
        g.audio.sfx("heal");
        break;
      case "magnet":
        this.magnetizeAll();
        g.audio.sfx("magnet");
        g.particles.ring(pl.x, pl.y, "#ffd75a", 160, 0.5);
        break;
      case "chest":
        g.openChest(p.big);
        break;
    }
  }

  draw(ctx) {
    const cam = this.game.camera;
    for (let i = 0; i < this.list.length; i++) {
      const p = this.list[i];
      if (!cam.onScreen(p.x, p.y, 30)) continue;
      const bob = Math.sin(p.t * 3) * 2.5;

      if (p.type === "gem") {
        // shard tiers: small cyan / medium violet / large gold
        let size, color;
        if (p.value < 4) { size = 5; color = "#39d5ff"; }
        else if (p.value < BALANCE.drops.largeGemThreshold) { size = 6.5; color = "#b46bff"; }
        else { size = 8.5; color = "#ffd75a"; }
        ctx.save();
        ctx.translate(p.x, p.y + bob);
        ctx.rotate(Math.PI / 4 + Math.sin(p.t * 2) * 0.2);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = color;
        ctx.fillRect(-size * 1.4, -size * 1.4, size * 2.8, size * 2.8);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";
        ctx.fillStyle = color;
        ctx.fillRect(-size / 2, -size / 2, size, size);
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        ctx.fillRect(-size / 5, -size / 5, size / 2.2, size / 2.2);
        ctx.restore();
      } else if (p.type === "orb") {
        ctx.fillStyle = "#5af07a";
        ctx.beginPath();
        ctx.arc(p.x, p.y + bob, 8, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = "#0a2f14";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(p.x - 4, p.y + bob); ctx.lineTo(p.x + 4, p.y + bob);
        ctx.moveTo(p.x, p.y + bob - 4); ctx.lineTo(p.x, p.y + bob + 4);
        ctx.stroke();
      } else if (p.type === "magnet") {
        const pulse = 1 + Math.sin(p.t * 5) * 0.18;
        ctx.save();
        ctx.translate(p.x, p.y + bob);
        ctx.scale(pulse, pulse);
        ctx.fillStyle = "#ffd75a";
        this._star(ctx, 0, 0, 9, 4.2, 5, p.t);
        ctx.restore();
      } else if (p.type === "chest") {
        const w = p.big ? 30 : 22, h = p.big ? 22 : 17;
        // beacon so chests are easy to spot
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.25 + 0.12 * Math.sin(p.t * 4);
        const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 46);
        grad.addColorStop(0, "#ffb347");
        grad.addColorStop(1, "rgba(255,179,71,0)");
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(p.x, p.y, 46, 0, TAU); ctx.fill();
        ctx.restore();
        ctx.fillStyle = "#8a5a1e";
        ctx.strokeStyle = "#ffb347";
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(p.x - w / 2, p.y - h / 2 + bob * 0.4, w, h, 4);
        else ctx.rect(p.x - w / 2, p.y - h / 2 + bob * 0.4, w, h);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#ffd75a";
        ctx.beginPath();
        ctx.arc(p.x, p.y + bob * 0.4, 3.4, 0, TAU);
        ctx.fill();
      }
    }
  }

  _star(ctx, x, y, outer, inner, points, rot) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = rot + (i * Math.PI) / points;
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  clear() {
    for (const p of this.list) this.pool.put(p);
    this.list.length = 0;
    this.streak = 0;
  }

  get count() { return this.list.length; }
}
