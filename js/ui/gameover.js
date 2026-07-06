/* ============================================================
   gameover.js — end-of-run screen, used for both defeat and
   victory. Shows the full run summary, final build, and marks
   freshly beaten records.
   ============================================================ */

class EndUI {
  constructor(game) {
    this.game = game;
  }

  show(victory, beat) {
    const g = this.game;
    const stats = g.runStats;
    const panel = document.querySelector("#screen-end .end-panel");
    panel.classList.toggle("victory", victory);

    $id("end-title").textContent = victory ? "RIFT SEALED" : "RIFT COLLAPSED";
    $id("end-sub").innerHTML = victory
      ? "You held the astral arena through the full siege. The rifts close&hellip; for now."
      : "The corruption claimed you at <b>" + fmtTime(stats.time) + "</b>.";

    const best = (flag) => (flag ? ' <span class="new-best">★ NEW BEST</span>' : "");
    const rows = [
      ["Survival Time", fmtTime(stats.time) + best(beat.time)],
      ["Level Reached", stats.level + best(beat.level)],
      ["Enemies Defeated", stats.kills + best(beat.kills)],
      ["Bosses Defeated", String(stats.bossKills)],
      ["Damage Dealt", this._fmtBig(stats.damageDealt)],
      ["Damage Taken", this._fmtBig(stats.damageTaken)],
      ["Shards Collected", String(stats.gemsCollected)],
      ["Evolutions This Run", String(stats.evolutions.length)],
    ];
    $id("end-stats").innerHTML = rows
      .map((r) => '<div class="stat-row"><span>' + r[0] + "</span><span>" + r[1] + "</span></div>")
      .join("");

    fillWeaponList($id("end-weapons"), g);
    fillPassiveList($id("end-passives"), g);
  }

  _fmtBig(n) {
    n = Math.round(n);
    if (n >= 1000000) return (n / 1000000).toFixed(1) + "M";
    if (n >= 10000) return (n / 1000).toFixed(1) + "k";
    return String(n);
  }
}
