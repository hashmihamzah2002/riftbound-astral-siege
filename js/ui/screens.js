/* ============================================================
   screens.js — shows/hides the HTML overlay screens, routes
   button clicks to the game, and provides keyboard navigation
   (arrows + Enter) for every menu.
   ============================================================ */

function $id(id) { return document.getElementById(id); }

class ScreenManager {
  constructor(game) {
    this.game = game;
    this.current = null;
    this.focusIdx = -1;
    this.focusables = [];

    // one delegated click handler for every [data-action] button
    $id("ui-root").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      game.audio.sfx("click");
      game.uiAction(btn.dataset.action);
    });

    // hovering with the mouse clears keyboard focus highlight
    $id("ui-root").addEventListener("mousemove", () => this._clearFocus());

    // settings inputs
    document.querySelectorAll("[data-setting]").forEach((input) => {
      input.addEventListener("input", () => {
        const key = input.dataset.setting;
        const value = input.type === "checkbox" ? input.checked : Number(input.value) / 100;
        game.onSettingChange(key, value);
      });
    });
  }

  show(id) {
    document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
    if (id) {
      const el = $id(id);
      if (el) el.classList.add("active");
      this.current = id;
    } else {
      this.current = null;
    }
    this._clearFocus();
    this._collectFocusables();
  }

  _collectFocusables() {
    this.focusables = this.current
      ? Array.from($id(this.current).querySelectorAll(".btn"))
      : [];
  }

  _clearFocus() {
    this.focusIdx = -1;
    document.querySelectorAll(".kb-focus").forEach((el) => el.classList.remove("kb-focus"));
  }

  _applyFocus() {
    document.querySelectorAll(".kb-focus").forEach((el) => el.classList.remove("kb-focus"));
    const el = this.focusables[this.focusIdx];
    if (el) el.classList.add("kb-focus");
  }

  /** Arrow/Enter navigation for standard menu screens. Called each frame. */
  handleKeys(input) {
    if (!this.focusables.length) this._collectFocusables();
    const n = this.focusables.length;
    if (!n) return;
    let moved = 0;
    if (input.justPressed("ArrowDown") || input.justPressed("ArrowRight") || input.justPressed("KeyS") || input.justPressed("KeyD")) moved = 1;
    if (input.justPressed("ArrowUp") || input.justPressed("ArrowLeft") || input.justPressed("KeyW") || input.justPressed("KeyA")) moved = -1;
    if (moved) {
      this.focusIdx = this.focusIdx < 0 ? (moved > 0 ? 0 : n - 1) : (this.focusIdx + moved + n) % n;
      this._applyFocus();
      this.game.audio.sfx("click");
    }
    if (input.confirmPressed()) {
      const el = this.focusables[this.focusIdx < 0 ? 0 : this.focusIdx];
      if (el) el.click();
    }
  }
}

/* ---- shared list builders (pause + end screens) ---- */

function fillWeaponList(container, game) {
  container.innerHTML = "";
  const owned = game.weapons.owned;
  if (!owned.length) {
    container.innerHTML = '<div class="build-empty">None</div>';
    return;
  }
  for (const inst of owned) {
    const def = inst.def;
    const s = game.weapons.stats(inst);
    const row = document.createElement("div");
    row.className = "build-item" + (def.evolved ? " evolved" : "");
    const icon = document.createElement("div");
    icon.className = "bi-icon";
    icon.style.background = "rgba(255,255,255,0.05)";
    icon.appendChild(makeGlyphIcon(def.visual.glyph, def.visual.color, 30));
    const name = document.createElement("div");
    name.className = "bi-name";
    const statBits = [Math.round(s.dmg) + " dmg"];
    if (s.cd > 0) statBits.push(s.cd.toFixed(2) + "s cd");
    if (s.count > 1) statBits.push("×" + s.count);
    name.innerHTML = def.name + '<span class="bi-desc">' + statBits.join(" · ") + "</span>";
    const lvl = document.createElement("div");
    lvl.className = "bi-level";
    lvl.textContent = def.evolved ? "EVO" : (inst.level >= def.maxLevel ? "MAX" : "Lv " + inst.level);
    row.append(icon, name, lvl);
    container.appendChild(row);
  }
}

function fillPassiveList(container, game) {
  container.innerHTML = "";
  const owned = game.passives.owned;
  if (!owned.length) {
    container.innerHTML = '<div class="build-empty">None</div>';
    return;
  }
  for (const p of owned) {
    const def = p.def;
    const row = document.createElement("div");
    row.className = "build-item";
    const icon = document.createElement("div");
    icon.className = "bi-icon";
    icon.style.background = "rgba(255,255,255,0.05)";
    icon.appendChild(makeGlyphIcon(def.visual.glyph, def.visual.color, 30));
    const name = document.createElement("div");
    name.className = "bi-name";
    name.innerHTML = def.name + '<span class="bi-desc">' + def.fmt(def.values[p.level - 1], p.level) + "</span>";
    const lvl = document.createElement("div");
    lvl.className = "bi-level";
    lvl.textContent = p.level >= def.maxLevel ? "MAX" : "Lv " + p.level;
    row.append(icon, name, lvl);
    container.appendChild(row);
  }
}
