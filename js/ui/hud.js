/* ============================================================
   hud.js — the in-run canvas HUD: HP/XP bars, timer, kills,
   phase, weapon/passive slots, boss health bar, event banners,
   evolution banner, low-HP vignette.

   Also home of drawGlyph()/makeGlyphIcon() — the procedural
   icon set every screen (cards, codex, pause) reuses.
   ============================================================ */

/** Draw a weapon/passive glyph centered at (x, y). */
function drawGlyph(ctx, glyph, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.5, size * 0.14);
  const s = size;
  switch (glyph) {
    case "star": {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = i % 2 === 0 ? s : s * 0.42;
        const a = -Math.PI / 2 + (i * Math.PI) / 4;
        i === 0 ? ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath(); ctx.fill();
      break;
    }
    case "comet":
      ctx.beginPath(); ctx.arc(s * 0.3, -s * 0.3, s * 0.55, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.moveTo(-s, s);
      ctx.lineTo(s * 0.1, -s * 0.05);
      ctx.lineTo(s * 0.05, s * 0.35);
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      break;
    case "ring":
      ctx.beginPath(); ctx.arc(0, 0, s * 0.72, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.arc(s * 0.72, 0, s * 0.26, 0, TAU); ctx.fill();
      break;
    case "bolt":
      ctx.beginPath();
      ctx.moveTo(s * 0.25, -s);
      ctx.lineTo(-s * 0.45, s * 0.15);
      ctx.lineTo(0, s * 0.15);
      ctx.lineTo(-s * 0.25, s);
      ctx.lineTo(s * 0.45, -s * 0.15);
      ctx.lineTo(0, -s * 0.15);
      ctx.closePath(); ctx.fill();
      break;
    case "dagger":
      ctx.beginPath();
      ctx.moveTo(s, 0); ctx.lineTo(-s * 0.4, s * 0.5); ctx.lineTo(-s * 0.15, 0); ctx.lineTo(-s * 0.4, -s * 0.5);
      ctx.closePath(); ctx.fill();
      ctx.fillRect(-s, -s * 0.12, s * 0.5, s * 0.24);
      break;
    case "mine":
      ctx.beginPath(); ctx.arc(0, 0, s * 0.6, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, s * 0.22, 0, TAU); ctx.fill();
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + Math.PI / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * s * 0.6, Math.sin(a) * s * 0.6);
        ctx.lineTo(Math.cos(a) * s, Math.sin(a) * s);
        ctx.stroke();
      }
      break;
    case "familiar":
      ctx.save(); ctx.rotate(Math.PI / 4);
      ctx.fillRect(-s * 0.55, -s * 0.55, s * 1.1, s * 1.1);
      ctx.restore();
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.beginPath(); ctx.arc(0, 0, s * 0.2, 0, TAU); ctx.fill();
      break;
    case "lens":
      ctx.beginPath(); ctx.arc(0, 0, s * 0.5, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.7;
      ctx.fillRect(-s, -s * 0.12, s * 2, s * 0.24);
      ctx.globalAlpha = 1;
      break;
    case "tome":
      ctx.fillRect(-s * 0.6, -s * 0.75, s * 1.2, s * 1.5);
      ctx.fillStyle = "rgba(10,13,28,0.8)";
      ctx.fillRect(-s * 0.38, -s * 0.5, s * 0.76, s * 0.22);
      ctx.fillRect(-s * 0.38, -s * 0.1, s * 0.76, s * 0.12);
      ctx.fillRect(-s * 0.38, s * 0.18, s * 0.76, s * 0.12);
      break;
    case "damage":
      ctx.beginPath();
      ctx.moveTo(0, -s); ctx.lineTo(s * 0.6, 0); ctx.lineTo(s * 0.25, 0);
      ctx.lineTo(s * 0.25, s); ctx.lineTo(-s * 0.25, s); ctx.lineTo(-s * 0.25, 0);
      ctx.lineTo(-s * 0.6, 0);
      ctx.closePath(); ctx.fill();
      break;
    case "boots":
      ctx.beginPath();
      ctx.moveTo(-s, -s * 0.2); ctx.lineTo(0, -s * 0.2); ctx.lineTo(s * 0.15, s * 0.25);
      ctx.lineTo(s * 0.8, s * 0.25); ctx.lineTo(s * 0.8, s * 0.6); ctx.lineTo(-s, s * 0.6);
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 0.6;
      ctx.fillRect(-s, -s * 0.75, s * 0.8, s * 0.2);
      ctx.globalAlpha = 1;
      break;
    case "magnet":
      ctx.lineWidth = s * 0.36;
      ctx.beginPath();
      ctx.arc(0, -s * 0.1, s * 0.6, Math.PI, 0, false);
      ctx.stroke();
      ctx.fillRect(-s * 0.78, -s * 0.15, s * 0.36, s * 0.7);
      ctx.fillRect(s * 0.42, -s * 0.15, s * 0.36, s * 0.7);
      break;
    case "heart":
      ctx.beginPath();
      ctx.moveTo(0, s * 0.8);
      ctx.bezierCurveTo(-s * 1.2, 0, -s * 0.5, -s * 0.9, 0, -s * 0.25);
      ctx.bezierCurveTo(s * 0.5, -s * 0.9, s * 1.2, 0, 0, s * 0.8);
      ctx.fill();
      break;
    case "prism":
      ctx.beginPath();
      ctx.moveTo(0, -s); ctx.lineTo(s * 0.9, s * 0.7); ctx.lineTo(-s * 0.9, s * 0.7);
      ctx.closePath(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.4); ctx.lineTo(s * 0.4, s * 0.35); ctx.lineTo(-s * 0.4, s * 0.35);
      ctx.closePath(); ctx.fill();
      break;
    case "clover":
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * s * 0.45, Math.sin(a) * s * 0.45, s * 0.34, 0, TAU);
        ctx.fill();
      }
      break;
    case "shield":
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.8, -s * 0.55);
      ctx.lineTo(s * 0.8, s * 0.15);
      ctx.bezierCurveTo(s * 0.8, s * 0.6, 0, s, 0, s);
      ctx.bezierCurveTo(0, s, -s * 0.8, s * 0.6, -s * 0.8, s * 0.15);
      ctx.lineTo(-s * 0.8, -s * 0.55);
      ctx.closePath(); ctx.fill();
      break;
    case "rune":
      ctx.save(); ctx.rotate(Math.PI / 4);
      ctx.strokeRect(-s * 0.55, -s * 0.55, s * 1.1, s * 1.1);
      ctx.restore();
      ctx.beginPath(); ctx.arc(0, 0, s * 0.25, 0, TAU); ctx.fill();
      break;
    case "battery":
      ctx.strokeRect(-s * 0.45, -s * 0.8, s * 0.9, s * 1.5);
      ctx.fillRect(-s * 0.2, -s, s * 0.4, s * 0.2);
      ctx.fillRect(-s * 0.28, 0, s * 0.56, s * 0.5);
      break;
    default:
      ctx.beginPath(); ctx.arc(0, 0, s * 0.6, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

/** Small canvas element with a glyph — used inside DOM cards/lists. */
function makeGlyphIcon(glyph, color, px) {
  const c = document.createElement("canvas");
  c.width = c.height = px;
  const ictx = c.getContext("2d");
  drawGlyph(ictx, glyph, px / 2, px / 2, px * 0.34, color);
  return c;
}

/* ============================================================ */

class HUD {
  constructor(game) {
    this.game = game;
    this.banners = [];      // {text, sub, color, t, dur, big}
    this.bossWarnT = 0;
    this._timeStr = "";
    this._timeSec = -1;
  }

  reset() {
    this.banners.length = 0;
    this.bossWarnT = 0;
  }

  banner(text, color, dur, sub) {
    this.banners.push({ text, sub: sub || "", color: color || "#fff", t: dur || 2.2, dur: dur || 2.2, big: false });
    if (this.banners.length > 3) this.banners.shift();
  }

  bossWarning(text) {
    this.banners.push({ text, sub: "a great hunger turns toward you", color: "#ff2255", t: 3.2, dur: 3.2, big: true });
    this.bossWarnT = 2.6;
  }

  evolutionBanner(name, firstDiscovery) {
    this.banners.push({
      text: "EVOLUTION — " + name.toUpperCase(),
      sub: firstDiscovery ? "new form discovered!" : "",
      color: "#ffb347", t: 3, dur: 3, big: true,
    });
  }

  update(dt) {
    for (let i = this.banners.length - 1; i >= 0; i--) {
      this.banners[i].t -= dt;
      if (this.banners[i].t <= 0) this.banners.splice(i, 1);
    }
    this.bossWarnT = Math.max(0, this.bossWarnT - dt);
  }

  draw(ctx) {
    const g = this.game;
    const cam = g.camera;
    const W = cam.viewW, H = cam.viewH;
    const pl = g.player;
    const phase = g.currentPhase();

    ctx.save();
    ctx.textBaseline = "middle";

    /* ---- XP bar (full width, top) ---- */
    const xpH = 12;
    ctx.fillStyle = "rgba(6,8,18,0.8)";
    ctx.fillRect(0, 0, W, xpH);
    const xpFrac = clamp(pl.xp / pl.xpNeed, 0, 1);
    const grad = ctx.createLinearGradient(0, 0, W, 0);
    grad.addColorStop(0, "#7f5cff");
    grad.addColorStop(1, "#39d5ff");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W * xpFrac, xpH);
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.fillRect(0, 0, W * xpFrac, xpH / 2);

    // level badge
    ctx.fillStyle = "rgba(6,8,18,0.85)";
    ctx.fillRect(W - 74, 0, 74, 26);
    ctx.strokeStyle = "#7f5cff";
    ctx.lineWidth = 1;
    ctx.strokeRect(W - 74, 0, 74, 26);
    ctx.fillStyle = "#e8ecff";
    ctx.font = "700 13px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("LV " + pl.level, W - 37, 14);

    /* ---- HP bar (top-left) ---- */
    const hpY = xpH + 8, hpW = 210, hpH = 17;
    ctx.fillStyle = "rgba(6,8,18,0.8)";
    ctx.fillRect(12, hpY, hpW, hpH);
    const hpFrac = clamp(pl.hp / pl.maxHp, 0, 1);
    ctx.fillStyle = hpFrac > 0.55 ? "#4fd67a" : hpFrac > 0.28 ? "#ffb347" : "#ff5b8d";
    ctx.fillRect(12, hpY, hpW * hpFrac, hpH);
    ctx.strokeStyle = "rgba(255,255,255,0.25)";
    ctx.strokeRect(12, hpY, hpW, hpH);
    ctx.fillStyle = "#fff";
    ctx.font = "700 11px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(Math.ceil(pl.hp) + " / " + pl.maxHp, 12 + hpW / 2, hpY + hpH / 2 + 0.5);
    if (pl.mods.armor > 0) {
      drawGlyph(ctx, "shield", 12 + hpW + 16, hpY + hpH / 2, 7, "#aab6cc");
      ctx.fillStyle = "#aab6cc";
      ctx.font = "700 11px 'Segoe UI', sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(String(pl.mods.armor), 12 + hpW + 26, hpY + hpH / 2 + 0.5);
    }

    /* ---- timer + phase (top-center) ---- */
    if (Math.floor(g.time) !== this._timeSec) {
      this._timeSec = Math.floor(g.time);
      this._timeStr = fmtTime(g.time);
    }
    ctx.fillStyle = "#fff";
    ctx.font = "800 30px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.shadowColor = "rgba(0,0,0,0.7)";
    ctx.shadowBlur = 6;
    ctx.fillText(this._timeStr, W / 2, xpH + 32);
    ctx.shadowBlur = 0;
    ctx.fillStyle = phase.accent;
    ctx.font = "600 11px 'Segoe UI', sans-serif";
    ctx.fillText(phase.name.toUpperCase(), W / 2, xpH + 54);
    if (g.time < g.spawner.surgeUntil) {
      ctx.fillStyle = "#ff5b8d";
      ctx.globalAlpha = 0.6 + 0.4 * Math.sin(performance.now() / 110);
      ctx.fillText("⚠ SURGE ACTIVE", W / 2, xpH + 70);
      ctx.globalAlpha = 1;
    }

    /* ---- kills (top-right, under level badge) ---- */
    ctx.textAlign = "right";
    ctx.fillStyle = "#e8ecff";
    ctx.font = "700 15px 'Segoe UI', sans-serif";
    ctx.fillText(String(g.kills), W - 14, 44);
    ctx.font = "600 9px 'Segoe UI', sans-serif";
    ctx.fillStyle = "#9aa3c2";
    ctx.fillText("KILLS", W - 14, 58);

    /* ---- weapon slots (bottom-left) ---- */
    this._drawSlots(ctx, 12, H - 58, g.weapons.owned, true);
    /* ---- passive slots (bottom-right) ---- */
    this._drawSlots(ctx, W - 12 - 6 * 48 + 4, H - 58, g.passives.owned, false);

    /* ---- boss bar ---- */
    const boss = g.enemies.boss;
    if (boss && !boss.dead) {
      const bw = Math.min(560, W * 0.5), bh = 15;
      const bx = W / 2 - bw / 2, by = H - 92;
      ctx.textAlign = "center";
      ctx.fillStyle = "#ff5b8d";
      ctx.font = "800 13px 'Segoe UI', sans-serif";
      ctx.fillText(boss.def.name, W / 2, by - 11);
      ctx.fillStyle = "rgba(6,8,18,0.85)";
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = boss.enraged ? "#ff2255" : "#ff5b8d";
      ctx.fillRect(bx, by, bw * clamp(boss.hp / boss.maxHp, 0, 1), bh);
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.strokeRect(bx, by, bw, bh);
    }

    /* ---- event banners ---- */
    let bannerY = H * 0.24;
    ctx.textAlign = "center";
    for (let i = 0; i < this.banners.length; i++) {
      const b = this.banners[i];
      const frac = b.t / b.dur;
      const fadeIn = clamp((1 - frac) * 6, 0, 1);
      const fadeOut = clamp(frac * 4, 0, 1);
      const alpha = Math.min(fadeIn, fadeOut);
      const pop = 1 + (1 - fadeIn) * 0.25;
      ctx.save();
      ctx.translate(W / 2, bannerY);
      ctx.scale(pop, pop);
      ctx.globalAlpha = alpha;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 22;
      ctx.fillStyle = b.color;
      ctx.font = (b.big ? "900 40px" : "800 26px") + " 'Segoe UI', sans-serif";
      ctx.fillText(b.text, 0, 0);
      if (b.sub) {
        ctx.shadowBlur = 0;
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        ctx.font = "600 13px 'Segoe UI', sans-serif";
        ctx.fillText(b.sub, 0, b.big ? 32 : 24);
      }
      ctx.restore();
      bannerY += b.big ? 84 : 56;
    }

    /* ---- boss warning red pulse ---- */
    if (this.bossWarnT > 0) {
      const a = Math.min(0.35, this.bossWarnT) * (0.5 + 0.5 * Math.sin(performance.now() / 90));
      this._vignette(ctx, W, H, "255,34,85", a);
    }

    /* ---- low HP vignette ---- */
    if (pl.alive && hpFrac < 0.3) {
      const a = (0.3 - hpFrac) * 1.6 * (0.7 + 0.3 * Math.sin(performance.now() / 220));
      this._vignette(ctx, W, H, "255,59,107", a);
    }

    ctx.restore();
  }

  _drawSlots(ctx, x, y, owned, isWeapons) {
    const g = this.game;
    const size = 44, gap = 4;
    for (let i = 0; i < 6; i++) {
      const sx = x + i * (size + gap);
      const item = owned[i];
      ctx.fillStyle = "rgba(6,8,18,0.72)";
      ctx.fillRect(sx, y, size, size);
      if (item) {
        const def = item.def;
        const evolved = !!def.evolved;
        ctx.strokeStyle = evolved ? "#ffb347" : "rgba(127,92,255,0.6)";
        ctx.lineWidth = evolved ? 2 : 1;
        ctx.strokeRect(sx, y, size, size);
        drawGlyph(ctx, def.visual.glyph, sx + size / 2, y + size / 2 - 3, 11, def.visual.color);
        ctx.textAlign = "center";
        ctx.font = "700 9px 'Segoe UI', sans-serif";
        if (evolved) {
          ctx.fillStyle = "#ffb347";
          ctx.fillText("EVO", sx + size / 2, y + size - 7);
        } else {
          const max = def.maxLevel;
          ctx.fillStyle = item.level >= max ? "#ffd75a" : "#9aa3c2";
          ctx.fillText(item.level >= max ? "MAX" : "Lv " + item.level, sx + size / 2, y + size - 7);
        }
      } else {
        ctx.strokeStyle = "rgba(255,255,255,0.09)";
        ctx.lineWidth = 1;
        ctx.strokeRect(sx, y, size, size);
      }
    }
    ctx.textAlign = "left";
    ctx.font = "600 9px 'Segoe UI', sans-serif";
    ctx.fillStyle = "rgba(154,163,194,0.8)";
    ctx.fillText(isWeapons ? "WEAPONS" : "PASSIVES", x + 1, y - 7);
  }

  _vignette(ctx, W, H, rgb, alpha) {
    const grad = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.32, W / 2, H / 2, Math.max(W, H) * 0.72);
    grad.addColorStop(0, "rgba(" + rgb + ",0)");
    grad.addColorStop(1, "rgba(" + rgb + "," + alpha + ")");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }
}
