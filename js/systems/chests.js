/* ============================================================
   chests.js — Relic Cache rewards (dropped by elites, Astral
   Sentinels and bosses). Opening a cache:
     1. triggers a READY evolution first, if any
     2. otherwise upgrades random owned items (+1 level each)
     3. boss caches always roll 3 rewards; Luck can turn normal
        caches into triple caches
     4. always includes a small heal
   Rewards are applied immediately; the Chest screen just
   presents them.
   ============================================================ */

class ChestSys {
  constructor(game) {
    this.game = game;
  }

  /** Open a cache. Returns reward descriptors for the reward screen. */
  open(big) {
    const g = this.game;
    const rewards = [];

    // 1) ready evolution takes the spotlight
    const ready = g.evolutions.readyList();
    if (ready.length) {
      const evo = ready[0];
      g.evolutions.evolve(evo);
      rewards.push({
        evoReward: true,
        glyph: WEAPONS[evo.result].visual.glyph,
        color: WEAPONS[evo.result].visual.color,
        text: "<b>EVOLUTION!</b> " + WEAPONS[evo.base].name + " has become <b>" + WEAPONS[evo.result].name + "</b>",
      });
    }

    // 2) item upgrades
    const c = BALANCE.chest;
    let rolls = big ? c.bossRolls
      : (Math.random() < c.multiChance * g.player.mods.luck ? c.multiCount : 1);
    while (rolls-- > 0) {
      const upgradable = [];
      for (const w of g.weapons.owned) {
        if (!w.def.evolved && w.level < w.def.maxLevel) upgradable.push({ type: "w", item: w });
      }
      for (const p of g.passives.owned) {
        if (p.level < p.def.maxLevel) upgradable.push({ type: "p", item: p });
      }
      if (upgradable.length) {
        const pick = choice(upgradable);
        if (pick.type === "w") {
          g.weapons.levelUp(pick.item);
          rewards.push({
            glyph: pick.item.def.visual.glyph, color: pick.item.def.visual.color,
            text: pick.item.def.name + " upgraded to <b>Lv " + pick.item.level + "</b>",
          });
        } else {
          g.passives.levelUp(pick.item);
          rewards.push({
            glyph: pick.item.def.visual.glyph, color: pick.item.def.visual.color,
            text: pick.item.def.name + " upgraded to <b>Lv " + pick.item.level + "</b>",
          });
        }
      } else {
        g.player.addXP(c.gemFallback);
        rewards.push({
          glyph: "magnet", color: "#39d5ff",
          text: "Absorbed <b>" + c.gemFallback + "</b> Astral Shards",
        });
      }
    }

    // 3) a bit of patching-up
    g.player.heal(c.healFlat, true);
    rewards.push({ glyph: "heart", color: "#5af07a", text: "Restored <b>" + c.healFlat + "</b> health" });

    g.audio.sfx("chest");
    return rewards;
  }
}
