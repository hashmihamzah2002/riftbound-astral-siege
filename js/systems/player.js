/* ============================================================
   player.js — the Riftbound survivor: movement, health, XP,
   i-frames, and how passives modify the base stats.
   ============================================================ */

class Player {
  constructor(game) {
    this.game = game;
    this._axis = { x: 0, y: 0 };
    this.reset();
  }

  reset() {
    const b = BALANCE.player;
    this.x = 0;
    this.y = 0;
    this.r = b.radius;
    this.alive = true;

    this.maxHp = b.hp;
    this.hp = b.hp;

    this.level = 1;
    this.xp = 0;
    this.xpNeed = xpForLevel(1);

    this.iframes = 0;
    this.flash = 0;         // red damage flash timer
    this.spin = 0;          // cosmetic ring rotation
    this.facing = { x: 1, y: 0 };  // last movement direction (Phase Daggers aim here)
    this.moving = false;

    // aggregated passive modifiers — PassiveSys.recompute() rewrites this
    this.mods = Player.defaultMods();
  }

  static defaultMods() {
    return {
      dmgMul: 1, cdMul: 1, speedMul: 1, pickupMul: 1, areaMul: 1, xpMul: 1,
      maxhp: 0, armor: 0, luck: 1, proj: 0, healOnLevel: 0,
    };
  }

  /** Called by PassiveSys whenever passives change. */
  applyMods(mods) {
    const oldMax = this.maxHp;
    this.mods = mods;
    this.maxHp = BALANCE.player.hp + mods.maxhp;
    if (this.maxHp > oldMax) this.hp += this.maxHp - oldMax; // gaining max HP also heals the difference
    this.hp = Math.min(this.hp, this.maxHp);
  }

  get speed() { return BALANCE.player.speed * this.mods.speedMul; }
  get pickupRadius() { return BALANCE.player.pickup * (1 + (this.mods.pickupMul - 1)); }

  update(dt) {
    const g = this.game;
    const axis = g.input.moveAxis(this._axis);
    this.moving = axis.x !== 0 || axis.y !== 0;
    if (this.moving) {
      this.facing.x = axis.x;
      this.facing.y = axis.y;
    }
    this.x += axis.x * this.speed * dt;
    this.y += axis.y * this.speed * dt;

    // keep inside the circular arena
    const maxR = BALANCE.arenaRadius - this.r - 6;
    const len = Math.sqrt(this.x * this.x + this.y * this.y);
    if (len > maxR) {
      this.x = (this.x / len) * maxR;
      this.y = (this.y / len) * maxR;
    }

    this.iframes = Math.max(0, this.iframes - dt);
    this.flash = Math.max(0, this.flash - dt);
    this.spin += dt * 1.2;
  }

  /** Take a hit. Returns true if damage actually landed (i-frames may block it). */
  hurt(amount) {
    if (!this.alive || this.iframes > 0 || this.game.debugGod) return false;
    const dmg = Math.max(1, Math.round(amount - this.mods.armor));
    this.hp -= dmg;
    this.iframes = BALANCE.player.iframes;
    this.flash = 0.3;
    const g = this.game;
    g.runStats.damageTaken += dmg;
    g.camera.shake(0.28);
    g.audio.sfx("hurt");
    g.dmgNums.addText(this.x, this.y, "-" + dmg, "#ff5b8d");
    g.particles.burst(this.x, this.y, "#ff5b8d", 10, 150, 3, 0.4);
    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
      g.onPlayerDeath();
    }
    return true;
  }

  heal(amount, quiet) {
    if (!this.alive || amount <= 0) return;
    const before = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + amount);
    const gained = Math.round(this.hp - before);
    if (gained > 0 && !quiet) {
      this.game.dmgNums.addText(this.x, this.y, "+" + gained, "#5af07a");
      this.game.particles.sparkle(this.x, this.y, "#5af07a", 5);
    }
  }

  /** Award XP (already scaled by shard value); queues level-ups for the Game to open. */
  addXP(value) {
    if (!this.alive) return;
    this.xp += value * this.mods.xpMul;
    while (this.xp >= this.xpNeed) {
      this.xp -= this.xpNeed;
      this.level++;
      this.xpNeed = xpForLevel(this.level);
      this.game.pendingLevels++;
      if (this.mods.healOnLevel > 0) this.heal(this.mods.healOnLevel, true);
    }
  }

  draw(ctx) {
    const t = performance.now() / 1000;
    // i-frame blink
    const blink = this.iframes > 0 && Math.sin(t * 30) > 0;
    ctx.save();
    ctx.globalAlpha = blink ? 0.45 : 1;

    // soft glow
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const grad = ctx.createRadialGradient(this.x, this.y, 2, this.x, this.y, 34);
    grad.addColorStop(0, "rgba(127,92,255,0.5)");
    grad.addColorStop(1, "rgba(127,92,255,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(this.x, this.y, 34, 0, TAU);
    ctx.fill();
    ctx.restore();

    // rotating attunement ring
    ctx.strokeStyle = this.flash > 0 ? "#ff5b8d" : "#7f5cff";
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 9]);
    ctx.lineDashOffset = -this.spin * 24;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.r + 6, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);

    // body
    ctx.fillStyle = this.flash > 0 ? "#ffb0c4" : "#e8ecff";
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.r, 0, TAU);
    ctx.fill();

    // core
    ctx.fillStyle = this.flash > 0 ? "#ff5b8d" : "#39d5ff";
    ctx.beginPath();
    ctx.arc(this.x, this.y, 5, 0, TAU);
    ctx.fill();

    // facing pointer
    ctx.fillStyle = "#7f5cff";
    ctx.beginPath();
    ctx.arc(this.x + this.facing.x * (this.r + 2) * 0.8, this.y + this.facing.y * (this.r + 2) * 0.8, 3, 0, TAU);
    ctx.fill();

    ctx.restore();
  }
}
