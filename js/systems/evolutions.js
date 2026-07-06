/* ============================================================
   evolutions.js (system) — the evolution manager. Reads the
   recipes in js/data/evolutions.js, reports live status for
   the Codex/cards, and performs the transformation.
   ============================================================ */

class EvolutionSys {
  constructor(game) {
    this.game = game;
  }

  reqWeaponLv(evo) { return evo.weaponLv || BALANCE.evolution.weaponLv; }
  reqPassiveLv(evo) { return evo.passiveLv || BALANCE.evolution.passiveLv; }

  pairingForWeapon(weaponId) {
    return EVOLUTIONS.find((e) => e.base === weaponId) || null;
  }

  /**
   * Live status of one recipe. Codes:
   * evolved | ready | missingWeapon | missingPassive | weaponLevel | passiveLevel
   */
  statusOf(evo) {
    const g = this.game;
    const wName = WEAPONS[evo.base].name;
    const pName = PASSIVES[evo.passive].name;

    if (g.weapons.has(evo.result)) {
      return { code: "evolved", ready: false, label: "Already evolved" };
    }
    const w = g.weapons.get(evo.base);
    if (!w) return { code: "missingWeapon", ready: false, label: "Missing " + wName };
    const p = g.passives.get(evo.passive);
    if (!p) return { code: "missingPassive", ready: false, label: "Missing " + pName };
    if (w.level < this.reqWeaponLv(evo)) {
      return {
        code: "weaponLevel", ready: false,
        label: wName + " Lv " + w.level + "/" + this.reqWeaponLv(evo),
      };
    }
    if (p.level < this.reqPassiveLv(evo)) {
      return {
        code: "passiveLevel", ready: false,
        label: pName + " Lv " + p.level + "/" + this.reqPassiveLv(evo),
      };
    }
    return { code: "ready", ready: true, label: "READY — open a cache or take the card" };
  }

  readyList() {
    return EVOLUTIONS.filter((e) => this.statusOf(e).ready);
  }

  /** Perform the evolution: swap the weapon, celebrate, record the discovery. */
  evolve(evo) {
    const g = this.game;
    const inst = g.weapons.replaceWithEvolution(evo.base, evo.result);
    if (!inst) return null;
    const def = WEAPONS[evo.result];
    g.runStats.evolutions.push(evo.result);
    const firstDiscovery = g.save.discoverEvolution(evo.result);
    g.hud.evolutionBanner(def.name, firstDiscovery);
    g.audio.sfx("evolve");
    g.particles.ring(g.player.x, g.player.y, def.visual.color, 180, 0.7);
    g.particles.burst(g.player.x, g.player.y, def.visual.color, 30, 260, 4, 0.8);
    g.camera.shake(0.4);
    return inst;
  }
}
