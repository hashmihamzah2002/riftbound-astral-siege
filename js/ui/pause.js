/* ============================================================
   pause.js — pause screen: live survivor stats, current build,
   and the EVOLUTION CODEX with real-time status per recipe.
   ============================================================ */

class PauseUI {
  constructor(game) {
    this.game = game;
  }

  refresh() {
    const g = this.game;
    const pl = g.player;
    const m = pl.mods;
    const phase = g.currentPhase();

    $id("pause-run-info").innerHTML =
      "Time <b>" + fmtTime(g.time) + "</b> · Level <b>" + pl.level + "</b> · " +
      "Kills <b>" + g.kills + "</b> · Phase: <b>" + phase.name + "</b>";

    /* ---- survivor stats ---- */
    const pct = (v) => (v >= 0 ? "+" : "") + Math.round(v * 100) + "%";
    const rows = [
      ["Health", Math.ceil(pl.hp) + " / " + pl.maxHp],
      ["Damage", pct(m.dmgMul - 1)],
      ["Cooldowns", pct(m.cdMul - 1)],
      ["Move Speed", pct(m.speedMul - 1)],
      ["Effect Area", pct(m.areaMul - 1)],
      ["Pickup Range", pct(m.pickupMul - 1)],
      ["Armor", String(m.armor)],
      ["Luck", pct(m.luck - 1)],
      ["XP Gain", pct(m.xpMul - 1)],
      ["Extra Projectiles", "+" + m.proj],
    ];
    $id("pause-stats").innerHTML = rows
      .map((r) => '<div class="stat-row"><span>' + r[0] + "</span><span>" + r[1] + "</span></div>")
      .join("");

    /* ---- build ---- */
    $id("pause-weapon-count").textContent = "(" + g.weapons.owned.length + " / " + BALANCE.maxWeapons + ")";
    $id("pause-passive-count").textContent = "(" + g.passives.owned.length + " / " + BALANCE.maxPassives + ")";
    fillWeaponList($id("pause-weapons"), g);
    fillPassiveList($id("pause-passives"), g);

    /* ---- Evolution Codex ---- */
    this.buildCodex($id("pause-codex"));
  }

  /** Renders every evolution recipe with its live status. */
  buildCodex(container) {
    const g = this.game;
    container.innerHTML = "";
    for (const evo of EVOLUTIONS) {
      const st = g.evolutions.statusOf(evo);
      const base = WEAPONS[evo.base];
      const passive = PASSIVES[evo.passive];
      const result = WEAPONS[evo.result];

      const entry = document.createElement("div");
      entry.className = "codex-entry" +
        (st.code === "ready" ? " ready" : st.code === "evolved" ? " evolved" : "");

      // formula line: [icon] Base Lv 8 + [icon] Passive Lv 2 → Result
      const formula = document.createElement("div");
      formula.className = "codex-formula";
      formula.appendChild(this._item(base.visual, base.name, "Lv " + g.evolutions.reqWeaponLv(evo)));
      formula.appendChild(this._op("+"));
      formula.appendChild(this._item(passive.visual, passive.name, "Lv " + g.evolutions.reqPassiveLv(evo) + "+"));
      formula.appendChild(this._op("="));
      const res = this._item(result.visual, result.name, "");
      res.classList.add("cf-result");
      formula.appendChild(res);
      entry.appendChild(formula);

      // status chip
      const chip = document.createElement("span");
      const cls = st.code === "ready" ? "st-ready"
        : st.code === "evolved" ? "st-evolved"
        : (st.code === "weaponLevel" || st.code === "passiveLevel") ? "st-progress"
        : "st-missing";
      chip.className = "codex-status " + cls;
      chip.textContent = st.label;
      entry.appendChild(chip);

      // evolved behavior description
      const desc = document.createElement("div");
      desc.className = "codex-desc";
      desc.textContent = evo.blurb;
      entry.appendChild(desc);

      container.appendChild(entry);
    }
  }

  _item(visual, name, req) {
    const span = document.createElement("span");
    span.className = "cf-item";
    const icon = document.createElement("span");
    icon.className = "codex-icon-mini";
    icon.appendChild(makeGlyphIcon(visual.glyph, visual.color, 18));
    span.appendChild(icon);
    span.appendChild(document.createTextNode(name + " "));
    if (req) {
      const r = document.createElement("span");
      r.className = "cf-req";
      r.textContent = req;
      span.appendChild(r);
    }
    return span;
  }

  _op(ch) {
    const span = document.createElement("span");
    span.className = "cf-op";
    span.textContent = ch;
    return span;
  }
}
