/* ============================================================
   game.js — the Game class: state machine, main update loop,
   arena/background rendering, run lifecycle (start → level-ups
   → chests → boss → death/victory), and debug hooks.
   ============================================================ */

const STATE = Object.freeze({
  MENU: "menu",
  HOWTO: "howto",
  SETTINGS: "settings",
  PLAYING: "playing",
  PAUSED: "paused",
  LEVELUP: "levelup",
  CHEST: "chest",
  END: "end",
});

const STATE_SCREENS = {
  [STATE.MENU]: "screen-menu",
  [STATE.HOWTO]: "screen-howto",
  [STATE.SETTINGS]: "screen-settings",
  [STATE.PLAYING]: null,
  [STATE.PAUSED]: "screen-pause",
  [STATE.LEVELUP]: "screen-levelup",
  [STATE.CHEST]: "screen-chest",
  [STATE.END]: "screen-end",
};

class Game {
  constructor(canvas, ctx) {
    this.canvas = canvas;
    this.ctx = ctx;
    this.dpr = 1;

    /* core services */
    this.input = new InputSys();
    this.save = new SaveSys();
    this.audio = new AudioSys(this.save.settings);
    this.camera = new Camera();
    this.particles = new ParticleSys(BALANCE.caps.particles);
    this.dmgNums = new DamageNumberSys();

    /* world + systems */
    this.grid = new SpatialGrid(96);
    this.player = new Player(this);
    this.enemies = new EnemySys(this);
    this.spawner = new Director(this);
    this.projectiles = new ProjectileSys(this);
    this.pickups = new PickupSys(this);
    this.hazards = new HazardSys(this);
    this.weapons = new WeaponSys(this);
    this.passives = new PassiveSys(this);
    this.upgrades = new UpgradeSys(this);
    this.evolutions = new EvolutionSys(this);
    this.chests = new ChestSys(this);

    /* UI */
    this.hud = new HUD(this);
    this.screens = new ScreenManager(this);
    this.menuUI = new MenuUI(this);
    this.levelUpUI = new LevelUpUI(this);
    this.pauseUI = new PauseUI(this);
    this.chestUI = new ChestUI(this);
    this.endUI = new EndUI(this);

    /* run state */
    this.state = STATE.MENU;
    this.time = 0;
    this.kills = 0;
    this.pendingLevels = 0;
    this.statsVersion = 1;     // bump to invalidate weapon stat caches
    this.scaling = enemyScaling(0);
    this.phaseIdx = 0;
    this.runStats = this._freshRunStats();
    this.endedThisRun = false;
    this.chestWasBig = false;

    /* misc */
    this.menuT = 0;
    this.debugOverlay = false;
    this.debugGod = false;
    this.fps = 60;
    this._bg = { r: 16, g: 20, b: 42 };

    this._applySettings();

    window.addEventListener("blur", () => {
      if (this.state === STATE.PLAYING && this.save.settings.autoPause) {
        this.setState(STATE.PAUSED);
      }
    });

    /* Debug hooks (F3 overlay; console: game.debug.give('cometCore', 8) etc.)
       Kept separate from normal gameplay — nothing calls these. */
    this.debug = {
      give: (id, lv) => {
        lv = lv || 1;
        if (WEAPONS[id]) {
          const inst = this.weapons.get(id) || this.weapons.add(id);
          if (inst) while (inst.level < Math.min(lv, inst.def.maxLevel)) this.weapons.levelUp(inst);
        } else if (PASSIVES[id]) {
          const p = this.passives.get(id) || this.passives.add(id);
          if (p) while (p.level < Math.min(lv, p.def.maxLevel)) this.passives.levelUp(p);
        }
      },
      xp: (n) => this.player.addXP(n || 100),
      time: (sec, fireEvents) => {
        this.time = sec;
        if (!fireEvents) {
          while (this.spawner.evIdx < EVENTS.length && EVENTS[this.spawner.evIdx].t <= sec) this.spawner.evIdx++;
        }
      },
      killAll: () => {
        for (const e of this.enemies.list) if (!e.isBoss && !e.dead) this.enemies.damage(e, 1e9, { noSound: true });
      },
      god: (on) => { this.debugGod = on === undefined ? !this.debugGod : !!on; return this.debugGod; },
      chest: (big) => this.openChest(!!big),
    };
  }

  _freshRunStats() {
    return {
      time: 0, level: 1, kills: 0,
      damageDealt: 0, damageTaken: 0, gemsCollected: 0,
      bossKills: 0, evolutions: [], victory: false,
    };
  }

  _applySettings() {
    const s = this.save.settings;
    this.camera.shakeEnabled = s.shake;
    this.dmgNums.enabled = s.damageNumbers;
    this.audio.applyVolumes();
  }

  currentPhase() { return PHASES[this.phaseIdx]; }

  /* ------------------- state machine ------------------- */

  setState(next) {
    this.state = next;
    this.screens.show(STATE_SCREENS[next]);
    switch (next) {
      case STATE.MENU:
        this.menuUI.refresh();
        this.audio.setMusicMode("menu");
        break;
      case STATE.SETTINGS:
        this.menuUI.syncSettings();
        break;
      case STATE.PAUSED:
        this.pauseUI.refresh();
        break;
      case STATE.PLAYING:
        this.audio.setMusicMode(this.currentPhase().music);
        this.audio.resume();
        break;
    }
  }

  uiAction(action) {
    switch (action) {
      case "start": this.startRun(); break;
      case "howto": this.setState(STATE.HOWTO); break;
      case "settings": this.setState(STATE.SETTINGS); break;
      case "back": this.setState(STATE.MENU); break;
      case "resume": this.setState(STATE.PLAYING); break;
      case "restart": this.startRun(); break;
      case "menu": this.setState(STATE.MENU); break;
      case "chest-continue": this.closeChest(); break;
      case "quit": {
        window.close(); // only works for script-opened tabs...
        const foot = document.querySelector(".menu-footer");
        if (foot) foot.textContent = "Browsers keep games sandboxed — just close this tab to exit.";
        break;
      }
    }
  }

  /* ------------------- run lifecycle ------------------- */

  startRun() {
    this.player.reset();
    this.weapons.reset();
    this.passives.reset();            // recomputes mods on the fresh player
    this.enemies.clear();
    this.projectiles.clear();
    this.pickups.clear();
    this.hazards.reset();
    this.spawner.reset();
    this.particles.clear();
    this.dmgNums.clear();
    this.hud.reset();

    this.time = 0;
    this.kills = 0;
    this.pendingLevels = 0;
    this.statsVersion++;
    this.scaling = enemyScaling(0);
    this.phaseIdx = 0;
    this.runStats = this._freshRunStats();
    this.endedThisRun = false;

    this.weapons.add(BALANCE.startingWeapon);
    this.camera.snapTo(0, 0);
    this.setState(STATE.PLAYING);
    this.hud.banner("SURVIVE THE SIEGE", "#39d5ff", 2.6, "the rifts are opening");
  }

  openLevelUp() {
    const offers = this.upgrades.generateOffers();
    this.levelUpUI.open(offers);
    this.setState(STATE.LEVELUP);
    this.audio.sfx("levelup");
    this.particles.ring(this.player.x, this.player.y, "#7f5cff", 120, 0.6);
  }

  chooseUpgrade(index) {
    this.upgrades.apply(index);
    this.audio.sfx("click");
    this.pendingLevels = Math.max(0, this.pendingLevels - 1);
    if (this.pendingLevels > 0) this.openLevelUp();  // queued level-ups chain
    else this.setState(STATE.PLAYING);
  }

  openChest(big) {
    const rewards = this.chests.open(big);
    this.chestUI.open(rewards, big);
    this.chestWasBig = big;
    this.setState(STATE.CHEST);
    this.camera.shake(0.2);
  }

  closeChest() {
    if (this.pendingLevels > 0) this.openLevelUp();
    else this.setState(STATE.PLAYING);
  }

  onPlayerDeath() {
    if (this.endedThisRun) return;
    this.audio.sfx("death");
    this.camera.shake(0.9);
    this.particles.burst(this.player.x, this.player.y, "#e8ecff", 40, 320, 4, 1);
    this.particles.ring(this.player.x, this.player.y, "#ff5b8d", 220, 0.8);
    this.finishRun(false);
  }

  onBossDeath(boss) {
    this.runStats.bossKills++;
    this.hud.banner(boss.def.name + " DESTROYED", "#ffd75a", 3);
    this.pickups.spawnOrb(boss.x + 40, boss.y);
    this.pickups.spawnOrb(boss.x - 40, boss.y);
  }

  finishRun(victory) {
    this.endedThisRun = true;
    this.runStats.victory = victory;
    this.runStats.level = this.player.level;
    this.runStats.kills = this.kills;
    const beat = this.save.recordRun(this.runStats);
    this.endUI.show(victory, beat);
    if (victory) this.audio.sfx("victory");
    this.setState(STATE.END);
    this.audio.setMusicMode("menu");
  }

  onSettingChange(key, value) {
    this.save.setSetting(key, value);
    this._applySettings();
    this.menuUI.updateSettingLabels();
  }

  /* ------------------- per-frame update ------------------- */

  update(dt) {
    if (this.input.justPressed("F3")) this.debugOverlay = !this.debugOverlay;

    switch (this.state) {
      case STATE.PLAYING: {
        if (this.input.pausePressed()) { this.setState(STATE.PAUSED); break; }
        this.simUpdate(dt);
        if (!this.endedThisRun) {
          if (this.time >= BALANCE.runDuration && this.player.alive) {
            this.finishRun(true);
          } else if (this.pendingLevels > 0 && this.player.alive && this.state === STATE.PLAYING) {
            this.openLevelUp();
          }
        }
        break;
      }
      case STATE.PAUSED:
        if (this.input.pausePressed()) { this.setState(STATE.PLAYING); break; }
        this.screens.handleKeys(this.input);
        break;
      case STATE.LEVELUP:
        this.levelUpUI.handleInput(this.input);
        break;
      case STATE.CHEST:
        if (this.input.confirmPressed() || this.input.pausePressed()) this.closeChest();
        else this.screens.handleKeys(this.input);
        break;
      case STATE.HOWTO:
      case STATE.SETTINGS:
        if (this.input.justPressed("Escape")) { this.setState(STATE.MENU); break; }
        this.screens.handleKeys(this.input);
        break;
      case STATE.MENU:
      case STATE.END:
        this.screens.handleKeys(this.input);
        break;
    }

    // gentle camera drift behind the menus
    if (this.state === STATE.MENU || this.state === STATE.HOWTO || this.state === STATE.SETTINGS) {
      this.menuT += dt;
      this.camera.snapTo(Math.sin(this.menuT * 0.07) * 420, Math.cos(this.menuT * 0.05) * 320);
      this.particles.update(dt);
    }
  }

  simUpdate(dt) {
    this.time += dt;
    this.runStats.time = this.time;
    this.scaling = enemyScaling(this.time);

    // phase transitions (visuals + music + banner)
    let idx = 0;
    for (let i = 0; i < PHASES.length; i++) if (this.time >= PHASES[i].t) idx = i;
    if (idx !== this.phaseIdx) {
      this.phaseIdx = idx;
      const ph = PHASES[idx];
      this.hud.banner("PHASE — " + ph.name.toUpperCase(), ph.accent, 3, "the arena grows unstable");
      this.audio.setMusicMode(ph.music);
      this.audio.sfx("warn");
    }

    this.spawner.update(dt);
    this.player.update(dt);
    this.enemies.update(dt);
    this.weapons.update(dt);
    this.projectiles.update(dt);
    this.pickups.update(dt);
    this.hazards.update(dt);
    this.particles.update(dt);
    this.dmgNums.update(dt);

    this.camera.follow(this.player.x, this.player.y, dt);
    this.camera.update(dt);
    this.hud.update(dt);
  }

  /* ------------------- rendering ------------------- */

  render() {
    const ctx = this.ctx;
    const cam = this.camera;
    const W = cam.viewW, H = cam.viewH;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    this._drawBackdrop(ctx, W, H);

    cam.begin(ctx);
    this._drawWorldDecor(ctx);
    this.spawner.draw(ctx);
    this.hazards.draw(ctx);
    this.pickups.draw(ctx);
    this.enemies.draw(ctx);
    if (this.player.alive) this.player.draw(ctx);
    this.weapons.draw(ctx);
    this.projectiles.draw(ctx);
    this.particles.draw(ctx);
    this.dmgNums.draw(ctx);
    cam.end(ctx);

    const inRun = this.state === STATE.PLAYING || this.state === STATE.PAUSED ||
                  this.state === STATE.LEVELUP || this.state === STATE.CHEST;
    if (inRun) this.hud.draw(ctx);
    if (this.debugOverlay) this._drawDebug(ctx, H);
  }

  /** Screen-space backdrop: phase-tinted space + parallax starfield. */
  _drawBackdrop(ctx, W, H) {
    // smooth phase color blending
    const ph = this.currentPhase();
    const target = ph.bg;
    const tr = parseInt(target.slice(1, 3), 16);
    const tg = parseInt(target.slice(3, 5), 16);
    const tb = parseInt(target.slice(5, 7), 16);
    this._bg.r = lerp(this._bg.r, tr, 0.02);
    this._bg.g = lerp(this._bg.g, tg, 0.02);
    this._bg.b = lerp(this._bg.b, tb, 0.02);
    ctx.fillStyle = "rgb(" + (this._bg.r | 0) + "," + (this._bg.g | 0) + "," + (this._bg.b | 0) + ")";
    ctx.fillRect(0, 0, W, H);

    // two parallax star layers (deterministic per world cell — nothing stored)
    const now = performance.now() / 1000;
    this._drawStars(ctx, W, H, 0.25, 300, 0.5, now);
    this._drawStars(ctx, W, H, 0.55, 220, 0.85, now);
  }

  _drawStars(ctx, W, H, scale, tile, alphaBase, now) {
    const cam = this.camera;
    const ox = cam.x * scale, oy = cam.y * scale;
    const x0 = Math.floor((ox - W / 2) / tile) - 1, x1 = Math.floor((ox + W / 2) / tile) + 1;
    const y0 = Math.floor((oy - H / 2) / tile) - 1, y1 = Math.floor((oy + H / 2) / tile) + 1;
    ctx.fillStyle = "#cfe4ff";
    for (let ix = x0; ix <= x1; ix++) {
      for (let iy = y0; iy <= y1; iy++) {
        const h1 = hash2(ix, iy);
        const h2b = hash2(ix + 917, iy - 313);
        const sx = ix * tile + h1 * tile - ox + W / 2;
        const sy = iy * tile + h2b * tile - oy + H / 2;
        const size = 0.6 + h2b * 1.7;
        const tw = 0.55 + 0.45 * Math.sin(now * (0.8 + h1 * 2) + h1 * 40);
        ctx.globalAlpha = alphaBase * (0.35 + h1 * 0.65) * tw * 0.8;
        ctx.fillRect(sx, sy, size, size);
      }
    }
    ctx.globalAlpha = 1;
  }

  /** World-space floor: grid, astral ruins, arena boundary. */
  _drawWorldDecor(ctx) {
    const cam = this.camera;
    const ph = this.currentPhase();
    const left = cam.x - cam.viewW / 2, right = cam.x + cam.viewW / 2;
    const top = cam.y - cam.viewH / 2, bottom = cam.y + cam.viewH / 2;

    // faint grid
    ctx.strokeStyle = ph.accent;
    ctx.globalAlpha = 0.05;
    ctx.lineWidth = 1;
    const step = 160;
    ctx.beginPath();
    for (let x = Math.floor(left / step) * step; x <= right; x += step) {
      ctx.moveTo(x, top); ctx.lineTo(x, bottom);
    }
    for (let y = Math.floor(top / step) * step; y <= bottom; y += step) {
      ctx.moveTo(left, y); ctx.lineTo(right, y);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;

    // astral ruins — fixed rune circles scattered across the arena
    if (!Game._ruins) {
      Game._ruins = [];
      for (let i = 0; i < 14; i++) {
        const h1 = hash2(i * 13 + 5, 7), h2b = hash2(i * 31 + 2, 19);
        const a = h1 * TAU, d = (0.2 + h2b * 0.72) * BALANCE.arenaRadius;
        Game._ruins.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, r: 60 + h1 * 140 });
      }
    }
    ctx.globalAlpha = 0.09;
    ctx.strokeStyle = ph.accent;
    ctx.lineWidth = 2;
    for (const ru of Game._ruins) {
      if (!cam.onScreen(ru.x, ru.y, ru.r + 40)) continue;
      ctx.beginPath(); ctx.arc(ru.x, ru.y, ru.r, 0, TAU); ctx.stroke();
      ctx.beginPath();
      ctx.setLineDash([10, 22]);
      ctx.arc(ru.x, ru.y, ru.r * 0.7, this.time * 0.1, this.time * 0.1 + TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.globalAlpha = 1;

    // arena boundary + dimmed void outside
    const R = BALANCE.arenaRadius;
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, TAU);
    ctx.arc(0, 0, R * 4, 0, TAU, true);
    ctx.fillStyle = "rgba(2,2,8,0.55)";
    ctx.fill("evenodd");

    ctx.strokeStyle = ph.accent;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.55;
    ctx.setLineDash([26, 20]);
    ctx.lineDashOffset = -this.time * 30;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.18;
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(0, 0, R + 8, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  _drawDebug(ctx, H) {
    const lines = [
      "FPS " + Math.round(this.fps),
      "state " + this.state,
      "time " + this.time.toFixed(1),
      "enemies " + this.enemies.count,
      "projectiles " + this.projectiles.count,
      "particles " + this.particles.list.length,
      "pickups " + this.pickups.count,
      "pendingLv " + this.pendingLevels,
      "god " + this.debugGod,
    ];
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillRect(8, H - 20 * lines.length - 16, 170, 20 * lines.length + 8);
    ctx.fillStyle = "#8ef05a";
    ctx.font = "12px Consolas, monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    lines.forEach((l, i) => ctx.fillText(l, 16, H - 20 * lines.length - 8 + i * 20));
    ctx.restore();
  }
}
