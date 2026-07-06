/* ============================================================
   upgrades.js — builds the 3 level-up cards and applies the
   player's choice.

   Card rules:
   - a READY evolution always claims the first card
   - owned items below max level offer upgrades (slightly boosted
     weight so builds can actually finish)
   - new items only appear while a slot is free, and never if the
     player already owns their evolved form
   - rarity weights come from each item's innate rarity × Luck
   - no duplicate items on one screen; heal/shard cards fill in
     when the pools run dry
   ============================================================ */

class UpgradeSys {
  constructor(game) {
    this.game = game;
    this.offers = [];
  }

  generateOffers() {
    const g = this.game;
    const luck = g.player.mods.luck;
    const cards = [];

    // 1) ready evolution takes priority
    const ready = g.evolutions.readyList();
    if (ready.length) cards.push(this._evolutionCard(ready[0]));

    // 2) weighted pool of valid weapon/passive options
    const pool = [];

    for (const id in WEAPONS) {
      const def = WEAPONS[id];
      if (def.evolved) continue;                       // evolved forms come only from evolving
      const inst = g.weapons.get(id);
      if (inst) {
        if (inst.level < def.maxLevel) {
          pool.push({ card: this._weaponUpCard(def, inst), w: rarityWeight(def.rarity, luck) * 1.35 });
        }
      } else if (
        g.weapons.owned.length < BALANCE.maxWeapons &&
        !(def.evolvesTo && g.weapons.has(def.evolvesTo))
      ) {
        pool.push({ card: this._weaponNewCard(def), w: rarityWeight(def.rarity, luck) });
      }
    }

    for (const id in PASSIVES) {
      const def = PASSIVES[id];
      const p = g.passives.get(id);
      if (p) {
        if (p.level < def.maxLevel) {
          pool.push({ card: this._passiveUpCard(def, p), w: rarityWeight(def.rarity, luck) * 1.35 });
        }
      } else if (g.passives.owned.length < BALANCE.maxPassives) {
        pool.push({ card: this._passiveNewCard(def), w: rarityWeight(def.rarity, luck) });
      }
    }

    // 3) draw without replacement
    while (cards.length < 3 && pool.length) {
      const entry = weightedPick(pool.map((e) => ({ item: e, w: e.w })));
      pool.splice(pool.indexOf(entry), 1);
      cards.push(entry.card);
    }

    // 4) fillers when everything is maxed/full
    if (cards.length < 3) cards.push(this._healCard());
    if (cards.length < 3) cards.push(this._xpCard());
    if (cards.length < 3) cards.push(this._healCard());

    this.offers = cards.slice(0, 3);
    return this.offers;
  }

  apply(index) {
    const g = this.game;
    const card = this.offers[index];
    if (!card) return;
    switch (card.kind) {
      case "weaponNew": g.weapons.add(card.id); break;
      case "weaponUp": g.weapons.levelUp(g.weapons.get(card.id)); break;
      case "passiveNew": g.passives.add(card.id); break;
      case "passiveUp": g.passives.levelUp(g.passives.get(card.id)); break;
      case "evolution": g.evolutions.evolve(card.evo); break;
      case "heal": g.player.heal(Math.round(g.player.maxHp * 0.4)); break;
      case "xp": g.player.addXP(60); break;
    }
  }

  /* ---------------- card builders ---------------- */

  _weaponNewCard(def) {
    return {
      kind: "weaponNew", id: def.id, rarity: def.rarity,
      title: def.name, typeLabel: "New Weapon", levelText: "NEW",
      desc: def.desc,
      evoHint: this._weaponEvoHint(def),
      glyph: def.visual.glyph, color: def.visual.color,
    };
  }

  _weaponUpCard(def, inst) {
    return {
      kind: "weaponUp", id: def.id, rarity: def.rarity,
      title: def.name, typeLabel: "Weapon Upgrade",
      levelText: "Lv " + inst.level + " → " + (inst.level + 1),
      desc: describeUpgradeRow(def, def.up[inst.level - 1]),
      evoHint: this._weaponEvoHint(def),
      glyph: def.visual.glyph, color: def.visual.color,
    };
  }

  _passiveNewCard(def) {
    return {
      kind: "passiveNew", id: def.id, rarity: def.rarity,
      title: def.name, typeLabel: "New Passive", levelText: "NEW",
      desc: def.desc + " (" + def.fmt(def.values[0], 1) + ")",
      evoHint: this._passiveEvoHint(def),
      glyph: def.visual.glyph, color: def.visual.color,
    };
  }

  _passiveUpCard(def, p) {
    return {
      kind: "passiveUp", id: def.id, rarity: def.rarity,
      title: def.name, typeLabel: "Passive Upgrade",
      levelText: "Lv " + p.level + " → " + (p.level + 1),
      desc: "Now: " + def.fmt(def.values[p.level - 1], p.level) +
            " → Next: " + def.fmt(def.values[p.level], p.level + 1),
      evoHint: this._passiveEvoHint(def),
      glyph: def.visual.glyph, color: def.visual.color,
    };
  }

  _evolutionCard(evo) {
    const result = WEAPONS[evo.result];
    const base = WEAPONS[evo.base];
    return {
      kind: "evolution", id: evo.result, evo, rarity: "legendary",
      title: result.name, typeLabel: "EVOLUTION",
      levelText: base.name + " → " + result.name,
      desc: evo.blurb,
      evoHint: null,
      glyph: result.visual.glyph, color: result.visual.color,
    };
  }

  _healCard() {
    return {
      kind: "heal", id: "heal", rarity: "common",
      title: "Astral Mending", typeLabel: "Recovery", levelText: "",
      desc: "Restore 40% of your maximum health.",
      evoHint: null, glyph: "heart", color: "#5af07a",
    };
  }

  _xpCard() {
    return {
      kind: "xp", id: "xp", rarity: "uncommon",
      title: "Shard Infusion", typeLabel: "Special", levelText: "",
      desc: "Instantly absorb 60 Astral Shards.",
      evoHint: null, glyph: "magnet", color: "#39d5ff",
    };
  }

  /* evolution hints shown on card footers */

  _weaponEvoHint(def) {
    const evo = this.game.evolutions.pairingForWeapon(def.id);
    if (!evo || this.game.weapons.has(evo.result)) return null;
    const st = this.game.evolutions.statusOf(evo);
    // on a card OFFERING this weapon, "Missing <this weapon>" reads odd — name the catalyst instead
    const label = st.code === "missingWeapon"
      ? "pairs with " + PASSIVES[evo.passive].name
      : st.label;
    return "✦ Evolves into " + WEAPONS[evo.result].name + " — " + label;
  }

  _passiveEvoHint(def) {
    const list = EVOLUTIONS.filter((e) => e.passive === def.id);
    if (!list.length) return null;
    const parts = list
      .filter((e) => !this.game.weapons.has(e.result))
      .map((e) => WEAPONS[e.base].name + " → " + WEAPONS[e.result].name);
    if (!parts.length) return null;
    return "✦ Evolution catalyst: " + parts.join(", ");
  }
}
