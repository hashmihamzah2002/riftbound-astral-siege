/* ============================================================
   passives.js (system) — owns the player's passive abilities
   and aggregates them into the player's modifier block.
   Definitions live in js/data/passives.js.

   recompute() runs after ANY passive change and rebuilds
   player.mods from scratch — passives never stack stale state.
   ============================================================ */

class PassiveSys {
  constructor(game) {
    this.game = game;
    this.owned = [];   // { def, level }
  }

  reset() {
    this.owned.length = 0;
    this.recompute();
  }

  has(id) { return this.owned.some((p) => p.def.id === id); }
  get(id) { return this.owned.find((p) => p.def.id === id) || null; }

  add(id) {
    if (this.has(id) || this.owned.length >= BALANCE.maxPassives) return null;
    const def = PASSIVES[id];
    if (!def) return null;
    const p = { def, level: 1 };
    this.owned.push(p);
    this.recompute();
    return p;
  }

  levelUp(p) {
    if (p.level >= p.def.maxLevel) return;
    p.level++;
    this.recompute();
  }

  /** Rebuild the aggregated modifier block and hand it to the player. */
  recompute() {
    const mods = Player.defaultMods();
    for (let i = 0; i < this.owned.length; i++) {
      const p = this.owned[i];
      const v = p.def.values[p.level - 1];
      switch (p.def.stat) {
        case "dmg":    mods.dmgMul += v; break;
        case "cd":     mods.cdMul = Math.max(0.3, mods.cdMul - v); break;
        case "speed":  mods.speedMul += v; break;
        case "pickup": mods.pickupMul += v; break;
        case "maxhp":  mods.maxhp += v; break;
        case "proj":   mods.proj += v; break;
        case "luck":   mods.luck += v; break;
        case "armor":  mods.armor += v; break;
        case "area":   mods.areaMul += v; break;
        case "xp":
          mods.xpMul += v;
          mods.healOnLevel += p.level * 2;   // Soul Battery: mends on level-up
          break;
        // new stat keys: add a case here and consume the mod where relevant
      }
    }
    this.game.player.applyMods(mods);
    this.game.statsVersion++;   // invalidate weapon stat caches
  }
}
