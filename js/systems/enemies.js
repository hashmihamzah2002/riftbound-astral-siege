/* ============================================================
   enemies.js — enemy entities, movement behaviors, elites,
   and boss AI. Definitions live in js/data/enemies.js.

   Behaviors: chase | rush | swarm | ranged | sentinel | boss
   To add a new one: add a case in _behave() below.

   Death happens in two steps so collision queries stay safe:
   kill() plays effects and flags e.dead; the actual removal
   is swept at the start of the next update.
   ============================================================ */

class EnemySys {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.boss = null;          // reference to the live boss (for the HP bar)
    this._scratch = [];        // reused for on-screen queries
    this.pool = new Pool(() => ({
      def: null, x: 0, y: 0, vx: 0, vy: 0,
      hp: 0, maxHp: 0, spd: 0, dmg: 0, xpVal: 0, r: 10,
      elite: false, isBoss: false, dead: false,
      flash: 0, t: 0, fireT: 0, auraT: 0,
      kx: 0, ky: 0, knockResist: 0,
      state: "chase", stateT: 0, dashX: 0, dashY: 0,
      burstWavesLeft: 0, burstT: 0, enraged: false,
      hitMemo: null, _dmgNum: null,
    }));
  }

  get count() { return this.list.length; }

  /** Spawn one enemy, applying time scaling (and elite mods if asked). */
  spawn(defId, x, y, opts) {
    if (this.list.length >= BALANCE.caps.enemies) return null;
    const def = ENEMIES[defId];
    if (!def) return null;
    const sc = this.game.scaling;
    const e = this.pool.get();
    e.def = def;
    e.x = x; e.y = y; e.vx = 0; e.vy = 0;
    e.maxHp = e.hp = def.hp * sc.hp;
    e.spd = def.spd * sc.spd * rand(0.92, 1.08);
    e.dmg = def.dmg * sc.dmg;
    e.xpVal = Math.max(1, Math.round(def.xp * sc.xp));
    e.r = def.r;
    e.elite = !!(opts && opts.elite);
    e.isBoss = false;
    e.dead = false;
    e.flash = 0;
    e.t = rand(0, TAU);
    e.fireT = def.fireCd ? def.fireCd * rand(0.5, 1) : 0;
    e.auraT = def.auraPeriod || 0;
    e.kx = e.ky = 0;
    e.knockResist = def.knockResist || 0;
    e.state = "chase"; e.stateT = 0;
    e.burstWavesLeft = 0; e.burstT = 0; e.enraged = false;
    e.hitMemo = {};            // per-weapon contact cooldowns
    e._dmgNum = null;
    if (e.elite) {
      e.maxHp = e.hp = e.hp * ELITE_MOD.hpMul;
      e.dmg *= ELITE_MOD.dmgMul;
      e.xpVal = Math.round(e.xpVal * ELITE_MOD.xpMul);
      e.r = Math.round(e.r * ELITE_MOD.sizeMul);
      e.spd *= ELITE_MOD.spdMul;
      e.knockResist = Math.max(e.knockResist, ELITE_MOD.knockResist);
    }
    this.list.push(e);
    return e;
  }

  spawnBoss(bossId) {
    const def = BOSSES[bossId];
    if (!def) return null;
    const g = this.game;
    const a = rand(0, TAU);
    let x = g.player.x + Math.cos(a) * 620;
    let y = g.player.y + Math.sin(a) * 620;
    const len = Math.sqrt(x * x + y * y), maxR = BALANCE.arenaRadius - def.r - 20;
    if (len > maxR) { x = (x / len) * maxR; y = (y / len) * maxR; }

    const sc = g.scaling;
    const e = this.pool.get();
    e.def = def;
    e.x = x; e.y = y; e.vx = 0; e.vy = 0;
    e.maxHp = e.hp = def.hp * sc.hp;
    e.spd = def.spd * sc.spd;
    e.dmg = def.dmg * sc.dmg;
    e.xpVal = Math.round(def.xp * sc.xp);
    e.r = def.r;
    e.elite = false;
    e.isBoss = true;
    e.dead = false;
    e.flash = 0;
    e.t = 0;
    e.kx = e.ky = 0;
    e.knockResist = 1;
    e.state = "chase";
    e.stateT = def.chaseT;
    e.burstWavesLeft = 0; e.burstT = 0; e.enraged = false;
    e.hitMemo = {};
    e._dmgNum = null;
    this.list.push(e);
    this.boss = e;
    return e;
  }

  update(dt) {
    const g = this.game;
    const pl = g.player;

    // sweep last frame's dead
    for (let i = this.list.length - 1; i >= 0; i--) {
      if (this.list[i].dead) this.pool.put(swapRemove(this.list, i));
    }

    for (let i = 0; i < this.list.length; i++) {
      const e = this.list[i];
      e.t += dt;
      e.flash = Math.max(0, e.flash - dt);

      this._behave(e, dt);

      // knockback impulse decays
      e.x += e.kx * dt;
      e.y += e.ky * dt;
      e.kx *= 1 - Math.min(1, 6 * dt);
      e.ky *= 1 - Math.min(1, 6 * dt);

      // stay inside the arena
      const maxR = BALANCE.arenaRadius - e.r;
      const len = Math.sqrt(e.x * e.x + e.y * e.y);
      if (len > maxR) {
        e.x = (e.x / len) * maxR;
        e.y = (e.y / len) * maxR;
        if (e.isBoss && e.state === "dash") e.stateT = 0; // dash ends at the wall
      }

      // leech self-repair
      if (e.def.regen && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.def.regen * dt);

      // contact damage
      if (pl.alive) {
        const rr = e.r + pl.r - 2;
        if (dist2(e.x, e.y, pl.x, pl.y) < rr * rr) {
          const landed = pl.hurt(e.dmg * (e.isBoss && e.state === "dash" ? 1.3 : 1));
          if (landed && e.def.leech) e.hp = Math.min(e.maxHp, e.hp + e.def.leech);
        }
      }
    }

    // gentle separation so big enemies don't stack into one blob
    for (let i = 0; i < this.list.length; i++) {
      const e = this.list[i];
      if (e.r < 18 || e.dead) continue;
      g.grid.queryCircle(e.x, e.y, e.r, (o) => {
        if (o === e || o.dead) return false;
        const rr = (e.r + o.r) * 0.62;
        const d2v = dist2(e.x, e.y, o.x, o.y);
        if (d2v < rr * rr && d2v > 0.01) {
          const d = Math.sqrt(d2v);
          const push = (rr - d) * 0.5;
          const nx = (e.x - o.x) / d, ny = (e.y - o.y) / d;
          e.x += nx * push; e.y += ny * push;
          o.x -= nx * push; o.y -= ny * push;
        }
        return false;
      });
    }

    // rebuild the collision grid with final positions (weapons/projectiles query it next)
    g.grid.clear();
    for (let i = 0; i < this.list.length; i++) g.grid.insert(this.list[i]);
  }

  /* ------------------- behaviors ------------------- */

  _behave(e, dt) {
    const g = this.game;
    const pl = g.player;
    const dx = pl.x - e.x, dy = pl.y - e.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;

    switch (e.def.behavior) {
      case "chase": {
        e.x += (dx / d) * e.spd * dt;
        e.y += (dy / d) * e.spd * dt;
        break;
      }
      case "rush": {
        // keeps momentum, so it overshoots and has to swing back around
        const k = 1 - Math.exp(-2.6 * dt);
        e.vx += ((dx / d) * e.spd * 1.35 - e.vx) * k;
        e.vy += ((dy / d) * e.spd * 1.35 - e.vy) * k;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        break;
      }
      case "swarm": {
        // weaving approach
        const px = -dy / d, py = dx / d; // perpendicular
        const weave = Math.sin(e.t * 4) * 0.55;
        e.x += ((dx / d) + px * weave) * e.spd * dt;
        e.y += ((dy / d) + py * weave) * e.spd * dt;
        break;
      }
      case "ranged": {
        const def = e.def;
        if (d > def.keepMax) {
          e.x += (dx / d) * e.spd * dt;
          e.y += (dy / d) * e.spd * dt;
        } else if (d < def.keepMin) {
          e.x -= (dx / d) * e.spd * dt;
          e.y -= (dy / d) * e.spd * dt;
        } else {
          // strafe sideways while in the comfort band
          e.x += (-dy / d) * e.spd * 0.5 * dt * (e.t % 6 < 3 ? 1 : -1);
          e.y += (dx / d) * e.spd * 0.5 * dt * (e.t % 6 < 3 ? 1 : -1);
        }
        e.fireT -= dt;
        if (e.fireT <= 0 && d < 560 && pl.alive) {
          e.fireT = def.fireCd * rand(0.9, 1.15);
          g.projectiles.fireEnemy({
            x: e.x, y: e.y,
            angle: Math.atan2(dy, dx),
            speed: def.projSpd,
            dmg: def.projDmg * g.scaling.dmg,
            size: 6, life: 5,
          });
        }
        break;
      }
      case "sentinel": {
        e.x += (dx / d) * e.spd * dt;
        e.y += (dy / d) * e.spd * dt;
        // pulsing damage aura
        e.auraT -= dt;
        if (e.auraT <= 0) {
          e.auraT = e.def.auraPeriod;
          const auraR = e.def.auraRadius * (e.elite ? ELITE_MOD.sizeMul : 1);
          g.particles.ring(e.x, e.y, e.def.color, auraR, 0.4);
          if (pl.alive && d < auraR + pl.r) pl.hurt(e.def.auraDmg * g.scaling.dmg);
        }
        break;
      }
      case "boss": this._bossBehave(e, dt, dx, dy, d); break;
    }
  }

  _bossBehave(e, dt, dx, dy, d) {
    const g = this.game;
    const def = e.def;
    e.stateT -= dt;

    // enrage below the HP threshold
    if (!e.enraged && e.hp < e.maxHp * def.enrageAt) {
      e.enraged = true;
      e.spd *= 1.25;
      g.hud.banner(def.name + " IS ENRAGED", "#ff2255", 2.2);
      g.audio.sfx("bossWarn");
      g.camera.shake(0.5);
    }

    switch (e.state) {
      case "chase": {
        e.x += (dx / d) * e.spd * dt;
        e.y += (dy / d) * e.spd * dt;
        if (e.stateT <= 0) { e.state = "telegraph"; e.stateT = def.telegraphT; }
        break;
      }
      case "telegraph": {
        // winds up, locks dash direction at the end
        if (e.stateT <= 0) {
          e.dashX = dx / d;
          e.dashY = dy / d;
          e.state = "dash";
          e.stateT = def.dashT;
          g.audio.sfx("shootHeavy");
        }
        break;
      }
      case "dash": {
        e.x += e.dashX * def.dashSpd * dt;
        e.y += e.dashY * def.dashSpd * dt;
        if (Math.random() < dt * 30) {
          g.particles.spawn(e.x - e.dashX * e.r, e.y - e.dashY * e.r,
            rand(-30, 30), rand(-30, 30), 0.3, 4, def.color);
        }
        if (e.stateT <= 0) {
          e.state = "burst";
          e.burstWavesLeft = def.burstWaves + (e.enraged ? 1 : 0);
          e.burstT = 0.25;
          e.stateT = 99; // leaves via burstWavesLeft
        }
        break;
      }
      case "burst": {
        e.burstT -= dt;
        if (e.burstT <= 0) {
          e.burstT = 0.55;
          e.burstWavesLeft--;
          const n = def.burstCount + (e.enraged ? 6 : 0);
          const offset = rand(0, TAU);
          for (let i = 0; i < n; i++) {
            g.projectiles.fireEnemy({
              x: e.x, y: e.y,
              angle: offset + (i / n) * TAU,
              speed: def.burstProjSpd,
              dmg: def.burstProjDmg * g.scaling.dmg,
              size: 7, life: 4.5,
            });
          }
          g.audio.sfx("zap");
          g.camera.shake(0.2);
          if (e.burstWavesLeft <= 0) { e.state = "summon"; e.stateT = 0.4; }
        }
        break;
      }
      case "summon": {
        if (e.stateT <= 0) {
          const s = def.summon;
          for (let i = 0; i < s.n; i++) {
            const a = (i / s.n) * TAU;
            this.spawn(s.id, e.x + Math.cos(a) * (e.r + 40), e.y + Math.sin(a) * (e.r + 40));
          }
          g.particles.ring(e.x, e.y, def.color, e.r + 50, 0.4);
          e.state = "chase";
          e.stateT = def.chaseT * (e.enraged ? 0.7 : 1);
        }
        break;
      }
    }
  }

  /* ------------------- damage & death ------------------- */

  damage(e, amount, opts) {
    if (e.dead || e.hp <= 0) return;
    const dmg = Math.max(1, Math.round(amount));
    e.hp -= dmg;
    e.flash = 0.09;
    const g = this.game;
    g.runStats.damageDealt += dmg;
    g.dmgNums.add(e, e.x, e.y - e.r * 0.5, dmg, (opts && opts.color) || "#ffffff");
    if (!opts || !opts.noSound) g.audio.sfx("hit");
    if (opts && opts.knockback) {
      const fx = opts.fromX !== undefined ? opts.fromX : g.player.x;
      const fy = opts.fromY !== undefined ? opts.fromY : g.player.y;
      const d = Math.sqrt(dist2(fx, fy, e.x, e.y)) || 1;
      const kb = opts.knockback * (1 - e.knockResist);
      e.kx += ((e.x - fx) / d) * kb;
      e.ky += ((e.y - fy) / d) * kb;
    }
    if (e.hp <= 0) this.kill(e);
  }

  kill(e) {
    if (e.dead) return;
    e.dead = true;
    const g = this.game;
    g.kills++;

    // drops
    g.pickups.spawnGem(e.x, e.y, e.xpVal);
    if (e.def.dropsChest || e.elite) {
      g.pickups.spawnChest(e.x, e.y, !!e.def.bigChest);
    } else {
      if (Math.random() < BALANCE.drops.healthOrbChance) g.pickups.spawnOrb(e.x, e.y);
      else if (Math.random() < BALANCE.drops.magnetChance) g.pickups.spawnMagnet(e.x, e.y);
    }

    // effects
    const big = e.isBoss || e.elite || e.def.behavior === "sentinel";
    g.particles.burst(e.x, e.y, e.def.color, big ? 26 : 9, big ? 260 : 140, big ? 5 : 3, big ? 0.7 : 0.45);
    if (big) {
      g.particles.ring(e.x, e.y, e.def.color, e.r * 2.6, 0.5);
      g.camera.shake(e.isBoss ? 0.7 : 0.35);
      g.audio.sfx("eliteDie");
    } else {
      g.audio.sfx("enemyDie");
    }

    if (e.isBoss) {
      if (this.boss === e) this.boss = null;
      g.onBossDeath(e);
    }
  }

  /* ------------------- queries used by weapons ------------------- */

  /** cb(enemy) for every live enemy whose body overlaps the circle. */
  eachInCircle(x, y, r, cb) {
    this.game.grid.queryCircle(x, y, r + 60, (e) => {
      if (e.dead) return false;
      const rr = r + e.r;
      if (dist2(x, y, e.x, e.y) <= rr * rr) cb(e);
      return false;
    });
  }

  nearest(x, y, maxDist, exclude) {
    let best = null, bestD = maxDist * maxDist;
    for (let i = 0; i < this.list.length; i++) {
      const e = this.list[i];
      if (e.dead || e === exclude) continue;
      const d = dist2(x, y, e.x, e.y);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  /** Fills scratch with live on-screen enemies and returns it. */
  onScreenList() {
    const cam = this.game.camera;
    this._scratch.length = 0;
    for (let i = 0; i < this.list.length; i++) {
      const e = this.list[i];
      if (!e.dead && cam.onScreen(e.x, e.y, 20)) this._scratch.push(e);
    }
    return this._scratch;
  }

  /* ------------------- rendering ------------------- */

  draw(ctx) {
    const g = this.game;
    const cam = g.camera;
    const outline = g.save.settings.highContrast;
    for (let i = 0; i < this.list.length; i++) {
      const e = this.list[i];
      if (e.dead || !cam.onScreen(e.x, e.y, e.r + 60)) continue;
      this._drawOne(ctx, e, outline);
    }
  }

  _drawOne(ctx, e, outline) {
    const g = this.game;
    ctx.save();
    ctx.translate(e.x, e.y);

    // elite golden halo
    if (e.elite) {
      ctx.strokeStyle = "#ffd75a";
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.75 + 0.25 * Math.sin(e.t * 5);
      ctx.beginPath();
      ctx.arc(0, 0, e.r + 7, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    const color = e.flash > 0 ? "#ffffff" : e.def.color;
    ctx.fillStyle = color;
    ctx.strokeStyle = color;

    const pl = g.player;
    const ang = Math.atan2(pl.y - e.y, pl.x - e.x);

    switch (e.def.shape) {
      case "blob": {
        const wob = 1 + Math.sin(e.t * 6) * 0.08;
        ctx.beginPath();
        ctx.ellipse(0, 0, e.r * wob, e.r / wob, e.t * 0.5, 0, TAU);
        ctx.fill();
        this._eyes(ctx, e, ang);
        break;
      }
      case "tri": {
        ctx.rotate(Math.atan2(e.vy, e.vx) || ang);
        ctx.beginPath();
        ctx.moveTo(e.r * 1.4, 0);
        ctx.lineTo(-e.r, e.r * 0.9);
        ctx.lineTo(-e.r * 0.5, 0);
        ctx.lineTo(-e.r, -e.r * 0.9);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case "hex": {
        ctx.rotate(e.t * 0.4);
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * TAU;
          k === 0 ? ctx.moveTo(Math.cos(a) * e.r, Math.sin(a) * e.r)
                  : ctx.lineTo(Math.cos(a) * e.r, Math.sin(a) * e.r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.rotate(-e.t * 0.4);
        this._eyes(ctx, e, ang);
        break;
      }
      case "spike": {
        ctx.beginPath();
        ctx.arc(0, 0, e.r * 0.75, 0, TAU);
        ctx.fill();
        ctx.lineWidth = 2.5;
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * TAU + e.t;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * e.r * 0.7, Math.sin(a) * e.r * 0.7);
          ctx.lineTo(Math.cos(a) * e.r * 1.35, Math.sin(a) * e.r * 1.35);
          ctx.stroke();
        }
        break;
      }
      case "worm": {
        ctx.rotate(ang);
        for (let k = 0; k < 3; k++) {
          const off = -k * e.r * 0.85;
          const sway = Math.sin(e.t * 7 + k * 1.4) * e.r * 0.3;
          ctx.globalAlpha = 1 - k * 0.24;
          ctx.beginPath();
          ctx.arc(off, sway, e.r * (1 - k * 0.22), 0, TAU);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        break;
      }
      case "sentinel": {
        // aura range hint
        const auraR = e.def.auraRadius * (e.elite ? ELITE_MOD.sizeMul : 1);
        const warn = clamp(1 - e.auraT / e.def.auraPeriod, 0, 1);
        ctx.globalAlpha = 0.08 + warn * 0.1;
        ctx.beginPath(); ctx.arc(0, 0, auraR, 0, TAU); ctx.fill();
        ctx.globalAlpha = 0.35 + warn * 0.5;
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(0, 0, auraR, 0, TAU); ctx.stroke();
        ctx.globalAlpha = 1;
        // body: rotating double hex
        ctx.rotate(e.t * 0.6);
        ctx.lineWidth = 4;
        for (let ring = 0; ring < 2; ring++) {
          const rr = e.r * (1 - ring * 0.4);
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * TAU + ring * 0.5;
            k === 0 ? ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr)
                    : ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
          }
          ctx.closePath();
          ring === 0 ? ctx.stroke() : ctx.fill();
        }
        break;
      }
      case "boss": {
        // outer glow (redder when enraged)
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const grad = ctx.createRadialGradient(0, 0, e.r * 0.4, 0, 0, e.r * 2);
        grad.addColorStop(0, (e.enraged ? "rgba(255,34,85," : "rgba(255,59,107,") + "0.4)");
        grad.addColorStop(1, "rgba(255,59,107,0)");
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(0, 0, e.r * 2, 0, TAU); ctx.fill();
        ctx.restore();
        // telegraph: flashing aim line before the dash
        if (e.state === "telegraph") {
          ctx.save();
          ctx.rotate(ang);
          ctx.globalAlpha = 0.35 + 0.3 * Math.sin(e.t * 25);
          ctx.fillStyle = "#ff2255";
          ctx.fillRect(e.r, -e.r * 0.5, 520, e.r);
          ctx.restore();
        }
        // rotating teeth
        ctx.fillStyle = color;
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * TAU + e.t * (e.state === "dash" ? 3 : 1);
          ctx.save();
          ctx.rotate(a);
          ctx.beginPath();
          ctx.moveTo(e.r * 1.15, 0);
          ctx.lineTo(e.r * 0.8, e.r * 0.22);
          ctx.lineTo(e.r * 0.8, -e.r * 0.22);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        // body + maw
        ctx.beginPath(); ctx.arc(0, 0, e.r * 0.95, 0, TAU); ctx.fill();
        ctx.fillStyle = "#1a0510";
        ctx.beginPath(); ctx.arc(0, 0, e.r * 0.55, 0, TAU); ctx.fill();
        // eye tracking the player
        ctx.fillStyle = e.enraged ? "#ff2255" : "#ffd75a";
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * e.r * 0.25, Math.sin(ang) * e.r * 0.25, e.r * 0.16, 0, TAU);
        ctx.fill();
        break;
      }
    }

    if (outline) {
      ctx.strokeStyle = "rgba(255,255,255,0.7)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, e.r + 1, 0, TAU);
      ctx.stroke();
    }

    // small HP bar for tough enemies once damaged
    if ((e.def.showHpBar || e.elite) && e.hp < e.maxHp && !e.isBoss) {
      const w = e.r * 2;
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fillRect(-w / 2, -e.r - 11, w, 4.5);
      ctx.fillStyle = "#ff5b8d";
      ctx.fillRect(-w / 2, -e.r - 11, w * clamp(e.hp / e.maxHp, 0, 1), 4.5);
    }

    ctx.restore();
  }

  _eyes(ctx, e, ang) {
    ctx.fillStyle = "rgba(10,6,20,0.9)";
    const ex = Math.cos(ang) * e.r * 0.35, ey = Math.sin(ang) * e.r * 0.35;
    ctx.beginPath();
    ctx.arc(ex - e.r * 0.22, ey, e.r * 0.14, 0, TAU);
    ctx.arc(ex + e.r * 0.22, ey, e.r * 0.14, 0, TAU);
    ctx.fill();
  }

  clear() {
    for (const e of this.list) this.pool.put(e);
    this.list.length = 0;
    this.boss = null;
  }
}
