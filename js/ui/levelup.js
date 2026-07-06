/* ============================================================
   levelup.js — the 3-card upgrade choice screen.
   Mouse: hover + click. Keyboard: ←/→ or 1/2/3 to select,
   Enter/Space to confirm.
   ============================================================ */

class LevelUpUI {
  constructor(game) {
    this.game = game;
    this.sel = -1;
    this.cardsEl = $id("levelup-cards");

    this.cardsEl.addEventListener("click", (e) => {
      const card = e.target.closest(".upgrade-card");
      if (card) this._choose(Number(card.dataset.index));
    });
    this.cardsEl.addEventListener("mousemove", (e) => {
      const card = e.target.closest(".upgrade-card");
      if (card) this._select(Number(card.dataset.index), false);
    });
  }

  open(cards) {
    const g = this.game;
    $id("levelup-title").textContent = "LEVEL " + g.player.level + " — RIFT ATTUNEMENT";
    this.sel = -1;
    this.cardsEl.innerHTML = "";
    cards.forEach((card, i) => {
      const el = document.createElement("div");
      el.className = "upgrade-card rarity-" + card.rarity;
      el.dataset.index = i;

      const top = document.createElement("div");
      top.className = "card-top";
      const icon = document.createElement("div");
      icon.className = "card-icon";
      icon.style.background = "rgba(255,255,255,0.06)";
      icon.style.boxShadow = "0 0 14px " + card.color + "44 inset";
      icon.appendChild(makeGlyphIcon(card.glyph, card.color, 40));
      const name = document.createElement("div");
      name.className = "card-name";
      name.textContent = card.title;
      top.append(icon, name);

      const type = document.createElement("div");
      type.className = "card-type";
      type.textContent = card.typeLabel;

      const level = document.createElement("div");
      level.className = "card-level";
      if (card.levelText === "NEW") level.innerHTML = '<span class="new-chip">✚ NEW</span>';
      else level.textContent = card.levelText;

      const desc = document.createElement("div");
      desc.className = "card-desc";
      desc.textContent = card.desc;

      el.append(top, type, level, desc);

      if (card.evoHint) {
        const evo = document.createElement("div");
        evo.className = "card-evo";
        evo.textContent = card.evoHint;
        el.appendChild(evo);
      }

      const rar = document.createElement("div");
      rar.className = "card-rarity-label";
      rar.style.color = RARITY[card.rarity].color;
      rar.textContent = RARITY[card.rarity].name;
      el.appendChild(rar);

      this.cardsEl.appendChild(el);
    });
  }

  _select(i, playSound) {
    if (i === this.sel) return;
    this.sel = i;
    this.cardsEl.querySelectorAll(".upgrade-card").forEach((el, k) => {
      el.classList.toggle("kb-focus", k === i);
    });
    if (playSound) this.game.audio.sfx("click");
  }

  _choose(i) {
    this.game.chooseUpgrade(i);
  }

  /** Called every frame while the level-up screen is open. */
  handleInput(input) {
    const n = this.cardsEl.children.length;
    if (!n) return;
    if (input.justPressed("ArrowRight") || input.justPressed("KeyD")) this._select((this.sel + 1 + n) % n, true);
    if (input.justPressed("ArrowLeft") || input.justPressed("KeyA")) this._select((this.sel - 1 + n) % n, true);
    if (input.justPressed("Digit1") || input.justPressed("Numpad1")) return this._choose(0);
    if (input.justPressed("Digit2") || input.justPressed("Numpad2")) return this._choose(1);
    if (input.justPressed("Digit3") || input.justPressed("Numpad3")) return this._choose(2);
    if (input.confirmPressed()) this._choose(this.sel >= 0 ? this.sel : 0);
  }
}
