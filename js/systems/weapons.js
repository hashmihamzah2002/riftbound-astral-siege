/* ============================================================
   weapons.js (system) — owns the player's weapon instances and
   implements every attack behavior. Definitions + stats live in
   js/data/weapons.js; this file is the "how they fire" half.

   To add a behavior: add a function to BEHAVIORS at the bottom
   and reference it from a weapon def's `behavior` field.

   Stat resolution: base stats + upgrade rows up to the current
   level, then the player's global modifiers (damage%, cooldown%,
   +projectiles, area%). Results are cached and invalidated via
   game.statsVersion whenever anything changes.
   ============================================================ */

/* stats scaled by the Expansion Rune / area modifier */
const AREA_KEYS = ["size", "blast", "radius", "length", "width", "pullRadius", "burnRadius", "oscMin", "oscMax"];

class WeaponSys {
  constructor(game) {
    this.game = game;
    this.owned = [];
    this.bolts = [];   // lightning visual segments {x1,y1,x2,y2,life,max,color}
    this.beams = [];   // beam flashes {x,y,angle,len,width,life,max,color}
    this._uid = 0;
  }

  reset() {
    this.owned.length = 0;
    this.bolts.length = 0;
    this.beams.length = 0;
  }

  has(id) { return this.owned.some((w) => w.def.id === id); }
  get(id) { return this.owned.find((w) => w.def.id === id) || null; }

  add(id) {
    if (this.owned.length >= BALANCE.maxWeapons && !this.has(id)) return null;
    const def = WEAPONS[id];
    if (!def || this.has(id)) return null;
    const inst = {
      def, level: 1, timer: 0.25, uid: ++this._uid,
      state: {}, _stats: null, _cacheV: -1,
    };
    this._initState(inst);
    this.owned.push(inst);
    return inst;
  }

  levelUp(inst) {
    if (inst.level >= inst.def.maxLevel) return;
    inst.level++;
    this.game.statsVersion++;
  }

  /** Swap a base weapon for its evolved form (same slot). */
  replaceWithEvolution(baseId, resultId) {
    const inst = this.get(baseId);
    if (!inst || !WEAPONS[resultId]) return null;
    inst.def = WEAPONS[resultId];
    inst.level = 1;
    inst.timer = 0.3;
    inst.state = {};
    this._initState(inst);
    this.game.statsVersion++;
    return inst;
  }

  _initState(inst) {
    const st = inst.state;
    switch (inst.def.behavior) {
      case "orbit": st.angle = rand(0, TAU); break;
      case "aegis": st.angle = rand(0, TAU); break;
      case "familiar":
        st.familiars = [];
        st.healT = inst.def.base.healEvery || 0;
        break;
    }
  }

  /** Resolved stats for an instance (cached until statsVersion changes). */
  stats(inst) {
    const g = this.game;
    if (inst._cacheV === g.statsVersion && inst._stats) return inst._stats;
    const def = inst.def;
    const s = Object.assign({}, def.base);
    for (let r = 0; r < inst.level - 1 && r < def.up.length; r++) {
      const row = def.up[r];
      for (const k in row) s[k] = (s[k] || 0) + row[k];
    }
    const m = g.player.mods;
    s.dmg *= m.dmgMul;
    if (s.cd > 0) s.cd = Math.max(BALANCE.cdFloor, s.cd * m.cdMul);
    if (def.countStat && s.count != null) s.count += m.proj;
    for (let i = 0; i < AREA_KEYS.length; i++) {
      const k = AREA_KEYS[i];
      if (s[k] != null) s[k] *= m.areaMul;
    }
    inst._stats = s;
    inst._cacheV = g.statsVersion;
    return s;
  }

  update(dt) {
    for (let i = 0; i < this.owned.length; i++) {
      const inst = this.owned[i];
      const fn = BEHAVIORS[inst.def.behavior];
      if (fn) fn(this, inst, this.stats(inst), dt);
    }
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      this.bolts[i].life -= dt;
      if (this.bolts[i].life <= 0) swapRemove(this.bolts, i);
    }
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life -= dt;
      if (this.beams[i].life <= 0) swapRemove(this.beams, i);
    }
  }

  /* -------- shared helpers used by behaviors -------- */

  fireProjectile(inst, s, x, y, angle, kindOverrides) {
    const o = {
      x, y, angle,
      speed: s.speed, dmg: s.dmg, pierce: s.pierce || 0, size: s.size || 6,
      color: inst.def.visual.color, kind: "bolt",
      homing: s.homing || 0, knockback: 30, life: 1.6,
    };
    if (kindOverrides) Object.assign(o, kindOverrides);
    return this.game.projectiles.fire(o);
  }

  strikeEnemy(inst, s, e, dmg) {
    const g = this.game;
    // main hit + half-damage splash
    g.enemies.damage(e, dmg, { color: inst.def.visual.color });
    g.enemies.eachInCircle(e.x, e.y, s.blast, (o) => {
      if (o !== e) g.enemies.damage(o, dmg * 0.5, { color: inst.def.visual.color, noSound: true });
    });
    this.bolts.push({
      x1: e.x + rand(-40, 40), y1: e.y - 340, x2: e.x, y2: e.y,
      life: 0.16, max: 0.16, color: inst.def.visual.color,
    });
    g.particles.burst(e.x, e.y, inst.def.visual.color, 7, 160, 3, 0.3);
  }

  damageAlongBeam(inst, s, x, y, angle, applyHitCd) {
    const g = this.game;
    const ex = x + Math.cos(angle) * s.length;
    const ey = y + Math.sin(angle) * s.length;
    g.grid.querySegment(x, y, ex, ey, s.width + 60, (e) => {
      if (e.dead) return false;
      if (distToSegment(e.x, e.y, x, y, ex, ey) < s.width / 2 + e.r) {
        if (applyHitCd) {
          const last = e.hitMemo[inst.uid];
          if (last !== undefined && g.time - last < s.hitCd) return false;
          e.hitMemo[inst.uid] = g.time;
        }
        g.enemies.damage(e, s.dmg, {
          color: inst.def.visual.color, noSound: applyHitCd,
          fromX: x, fromY: y, knockback: s.knockback || 0,
        });
      }
      return false;
    });
    return { ex, ey };
  }

  /* ------------------- rendering ------------------- */

  draw(ctx) {
    const g = this.game;
    ctx.save();

    for (let w = 0; w < this.owned.length; w++) {
      const inst = this.owned[w];
      const s = this.stats(inst);
      const st = inst.state;
      const color = inst.def.visual.color;

      if (inst.def.behavior === "orbit" && st.positions) {
        ctx.globalCompositeOperation = "lighter";
        for (let i = 0; i < st.positions.length; i += 2) {
          const rx = st.positions[i], ry = st.positions[i + 1];
          ctx.globalAlpha = 0.3;
          ctx.fillStyle = color;
          ctx.beginPath(); ctx.arc(rx, ry, s.size * 1.7, 0, TAU); ctx.fill();
          ctx.globalAlpha = 1;
          ctx.beginPath(); ctx.arc(rx, ry, s.size, 0, TAU); ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,0.8)";
          ctx.beginPath(); ctx.arc(rx, ry, s.size * 0.4, 0, TAU); ctx.fill();
        }
        ctx.globalCompositeOperation = "source-over";
      }

      if (inst.def.behavior === "familiar" && st.familiars) {
        for (let i = 0; i < st.familiars.length; i++) {
          const f = st.familiars[i];
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.rotate(g.time * 2 + i);
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = 0.35;
          ctx.fillStyle = color;
          ctx.fillRect(-9, -9, 18, 18);
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = "source-over";
          ctx.fillStyle = color;
          ctx.fillRect(-6, -6, 12, 12);
          ctx.fillStyle = "rgba(255,255,255,0.9)";
          ctx.fillRect(-2.5, -2.5, 5, 5);
          ctx.restore();
        }
      }

      if (inst.def.behavior === "aegis") {
        const pl = g.player;
        ctx.globalCompositeOperation = "lighter";
        for (let i = 0; i < s.count; i++) {
          const a = st.angle + (i / s.count) * TAU;
          const ex = pl.x + Math.cos(a) * s.length;
          const ey = pl.y + Math.sin(a) * s.length;
          const grad = ctx.createLinearGradient(pl.x, pl.y, ex, ey);
          grad.addColorStop(0, color);
          grad.addColorStop(1, "rgba(255,226,161,0)");
          ctx.strokeStyle = grad;
          ctx.lineCap = "round";
          ctx.globalAlpha = 0.28;
          ctx.lineWidth = s.width;
          ctx.beginPath(); ctx.moveTo(pl.x, pl.y); ctx.lineTo(ex, ey); ctx.stroke();
          ctx.globalAlpha = 0.85;
          ctx.lineWidth = s.width * 0.35;
          ctx.beginPath(); ctx.moveTo(pl.x, pl.y); ctx.lineTo(ex, ey); ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";
      }
    }

    // lightning bolts — jagged, flickering
    if (this.bolts.length) {
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      for (let i = 0; i < this.bolts.length; i++) {
        const b = this.bolts[i];
        const a = clamp(b.life / b.max, 0, 1);
        ctx.globalAlpha = a;
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        const segs = 6;
        for (let k = 1; k <= segs; k++) {
          const t = k / segs;
          const jit = k === segs ? 0 : rand(-16, 16);
          ctx.lineTo(lerp(b.x1, b.x2, t) + jit, lerp(b.y1, b.y2, t) + jit * 0.5);
        }
        ctx.stroke();
        ctx.globalAlpha = a * 0.4;
        ctx.lineWidth = 7;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }

    // beam flashes
    if (this.beams.length) {
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round";
      for (let i = 0; i < this.beams.length; i++) {
        const b = this.beams[i];
        const a = clamp(b.life / b.max, 0, 1);
        const ex = b.x + Math.cos(b.angle) * b.len;
        const ey = b.y + Math.sin(b.angle) * b.len;
        ctx.globalAlpha = a * 0.35;
        ctx.strokeStyle = b.color;
        ctx.lineWidth = b.width;
        ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.globalAlpha = a;
        ctx.lineWidth = Math.max(2, b.width * 0.3);
        ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(ex, ey); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }

    ctx.restore();
  }
}

/* ============================================================
   BEHAVIORS — one function per attack pattern.
   Signature: (sys, inst, s, dt) with s = resolved stats.
   ============================================================ */
const BEHAVIORS = {

  /** Star Needle / Celestial Barrage: bolts at the nearest enemy. */
  needle(sys, inst, s, dt) {
    inst.timer -= dt;
    if (inst.timer > 0) return;
    const g = sys.game;
    const target = g.enemies.nearest(g.player.x, g.player.y, 750);
    if (!target) { inst.timer = 0.12; return; }
    inst.timer = s.cd;
    const base = angleTo(g.player.x, g.player.y, target.x, target.y);
    for (let i = 0; i < s.count; i++) {
      sys.fireProjectile(inst, s, g.player.x, g.player.y, base + rand(-0.09, 0.09));
    }
    g.audio.sfx("shoot");
  },

  /** Comet Core / Supernova Core: heavy exploding shot at a random target. */
  comet(sys, inst, s, dt) {
    inst.timer -= dt;
    if (inst.timer > 0) return;
    const g = sys.game;
    const candidates = g.enemies.onScreenList();
    if (!candidates.length) { inst.timer = 0.2; return; }
    inst.timer = s.cd;
    for (let i = 0; i < s.count; i++) {
      const target = choice(candidates);
      const d = Math.sqrt(dist2(g.player.x, g.player.y, target.x, target.y));
      sys.fireProjectile(inst, s, g.player.x, g.player.y,
        angleTo(g.player.x, g.player.y, target.x, target.y), {
          kind: "comet",
          blast: s.blast,
          life: clamp(d / s.speed, 0.4, 2.4),
          burnDps: s.burnDps || 0, burnDur: s.burnDur || 0, burnRadius: s.burnRadius || 0,
        });
    }
    g.audio.sfx("shootHeavy");
  },

  /** Orbiting Relic / Rift Cyclone: contact damage on a spinning ring. */
  orbit(sys, inst, s, dt) {
    const g = sys.game;
    const st = inst.state;
    st.angle += s.rotSpeed * dt;
    let radius;
    if (s.oscMin != null) {
      const osc = (Math.sin((g.time * TAU) / s.oscPeriod) + 1) / 2; // breathing cyclone
      radius = lerp(s.oscMin, s.oscMax, osc);
    } else {
      radius = s.radius;
    }
    if (!st.positions) st.positions = [];
    st.positions.length = s.count * 2;
    for (let i = 0; i < s.count; i++) {
      const a = st.angle + (i / s.count) * TAU;
      const rx = g.player.x + Math.cos(a) * radius;
      const ry = g.player.y + Math.sin(a) * radius;
      st.positions[i * 2] = rx;
      st.positions[i * 2 + 1] = ry;
      g.enemies.eachInCircle(rx, ry, s.size, (e) => {
        const last = e.hitMemo[inst.uid];
        if (last !== undefined && g.time - last < s.hitCd) return;
        e.hitMemo[inst.uid] = g.time;
        g.enemies.damage(e, s.dmg, {
          color: inst.def.visual.color,
          fromX: g.player.x, fromY: g.player.y, knockback: s.knockback,
        });
      });
    }
  },

  /** Void Lightning / Judgment Storm: strikes random on-screen enemies (Storm chains). */
  lightning(sys, inst, s, dt) {
    inst.timer -= dt;
    if (inst.timer > 0) return;
    const g = sys.game;
    const candidates = g.enemies.onScreenList();
    if (!candidates.length) { inst.timer = 0.15; return; }
    inst.timer = s.cd;
    const struck = [];
    const strikes = Math.min(s.count, candidates.length);
    for (let i = 0; i < strikes; i++) {
      let e = choice(candidates);
      let guard = 8;
      while (struck.includes(e) && guard-- > 0) e = choice(candidates);
      struck.push(e);
      sys.strikeEnemy(inst, s, e, s.dmg);

      // Judgment Storm: chain to nearby victims (elites can be hit again)
      if (s.chains) {
        let cur = e, dmg = s.dmg;
        for (let c = 0; c < s.chains; c++) {
          const next = sys._chainTarget(cur, s.chainRange, struck);
          if (!next) break;
          dmg *= s.falloff;
          sys.bolts.push({
            x1: cur.x, y1: cur.y, x2: next.x, y2: next.y,
            life: 0.16, max: 0.16, color: inst.def.visual.color,
          });
          g.enemies.damage(next, dmg, { color: inst.def.visual.color });
          struck.push(next);
          cur = next;
        }
      }
    }
    g.audio.sfx("zap");
    g.camera.shake(0.08);
  },

  /** Phase Daggers / Infinite Blades: volleys along the movement direction. */
  daggers(sys, inst, s, dt) {
    inst.timer -= dt;
    if (inst.timer > 0) return;
    inst.timer = s.cd;
    const g = sys.game;
    const base = Math.atan2(g.player.facing.y, g.player.facing.x);
    const dirs = s.dirs || 1;
    for (let d = 0; d < dirs; d++) {
      const dirAngle = base + (d / dirs) * TAU;
      for (let i = 0; i < s.count; i++) {
        const spread = (i - (s.count - 1) / 2) * s.spread;
        sys.fireProjectile(inst, s, g.player.x, g.player.y, dirAngle + spread, { kind: "dagger", life: 1.1 });
      }
    }
    g.audio.sfx("shoot");
  },

  /** Gravity Mine / Singularity Well: scatters mines around the player. */
  mine(sys, inst, s, dt) {
    inst.timer -= dt;
    if (inst.timer > 0) return;
    inst.timer = s.cd;
    const g = sys.game;
    for (let i = 0; i < s.count; i++) {
      const a = rand(0, TAU), d = rand(50, 150);
      g.projectiles.dropMine({
        x: g.player.x + Math.cos(a) * d,
        y: g.player.y + Math.sin(a) * d,
        arm: s.arm, fuse: s.fuse, trigger: s.trigger,
        dmg: s.dmg, blast: s.blast, size: s.size,
        color: inst.def.visual.color,
        pullRadius: s.pullRadius || 0, pullTime: s.pullTime || 0, pullForce: s.pullForce || 0,
      });
    }
  },

  /** Astral Familiar / Starbound Legion: constructs orbit you and snipe on their own. */
  familiar(sys, inst, s, dt) {
    const g = sys.game;
    const st = inst.state;
    // keep the construct roster in sync with the stat count
    while (st.familiars.length < s.count) {
      st.familiars.push({ x: g.player.x, y: g.player.y, fireT: rand(0.2, s.cd) });
    }
    st.familiars.length = Math.min(st.familiars.length, s.count);

    const n = st.familiars.length;
    for (let i = 0; i < n; i++) {
      const f = st.familiars[i];
      const a = g.time * 0.9 + (i / n) * TAU;
      const tx = g.player.x + Math.cos(a) * 58;
      const ty = g.player.y + Math.sin(a) * 58;
      const k = 1 - Math.exp(-5 * dt);
      f.x += (tx - f.x) * k;
      f.y += (ty - f.y) * k;

      f.fireT -= dt;
      if (f.fireT <= 0) {
        const target = g.enemies.nearest(f.x, f.y, s.range);
        if (target) {
          f.fireT = s.cd;
          sys.fireProjectile(inst, s, f.x, f.y, angleTo(f.x, f.y, target.x, target.y), { life: 1.2 });
          g.audio.sfx("shoot");
        } else {
          f.fireT = 0.15;
        }
      }
    }

    // Starbound Legion: periodic healing pulse
    if (s.healEvery) {
      st.healT -= dt;
      if (st.healT <= 0) {
        st.healT = s.healEvery;
        g.player.heal(s.healAmt);
        g.particles.ring(g.player.x, g.player.y, inst.def.visual.color, 70, 0.5);
        g.audio.sfx("heal");
      }
    }
  },

  /** Solar Lens: periodic piercing rays toward the nearest enemy. */
  beam(sys, inst, s, dt) {
    inst.timer -= dt;
    if (inst.timer > 0) return;
    const g = sys.game;
    const target = g.enemies.nearest(g.player.x, g.player.y, s.length * 1.15);
    if (!target) { inst.timer = 0.2; return; }
    inst.timer = s.cd;
    const base = angleTo(g.player.x, g.player.y, target.x, target.y);
    for (let i = 0; i < s.count; i++) {
      const a = base + (i / s.count) * TAU; // 2 beams = front + back
      sys.damageAlongBeam(inst, s, g.player.x, g.player.y, a, false);
      sys.beams.push({
        x: g.player.x, y: g.player.y, angle: a, len: s.length, width: s.width,
        life: 0.18, max: 0.18, color: inst.def.visual.color,
      });
    }
    g.audio.sfx("beam");
    g.camera.shake(0.07);
  },

  /** Dawn Aegis: continuously rotating laser barrier. */
  aegis(sys, inst, s, dt) {
    const g = sys.game;
    const st = inst.state;
    st.angle += s.rotSpeed * dt;
    for (let i = 0; i < s.count; i++) {
      const a = st.angle + (i / s.count) * TAU;
      sys.damageAlongBeam(inst, s, g.player.x, g.player.y, a, true);
    }
  },
};

/* chain helper: nearest enemy not yet struck (elites/bosses may be re-struck) */
WeaponSys.prototype._chainTarget = function (from, range, struck) {
  const list = this.game.enemies.list;
  let best = null, bestD = range * range;
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (e.dead || e === from) continue;
    if (struck.includes(e) && !(e.elite || e.isBoss)) continue;
    const d = dist2(from.x, from.y, e.x, e.y);
    if (d < bestD) { bestD = d; best = e; }
  }
  return best;
};
