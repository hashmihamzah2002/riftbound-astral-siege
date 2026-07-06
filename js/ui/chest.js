/* ============================================================
   chest.js — Relic Cache reward reveal screen. Rewards were
   already applied by ChestSys; this just presents them with a
   staggered animation (CSS handles the timing).
   ============================================================ */

class ChestUI {
  constructor(game) {
    this.game = game;
  }

  open(rewards, big) {
    $id("chest-title").textContent = big ? "GRAND RELIC CACHE" : "RELIC CACHE";
    const wrap = $id("chest-rewards");
    wrap.innerHTML = "";
    for (const r of rewards) {
      const row = document.createElement("div");
      row.className = "chest-reward" + (r.evoReward ? " evo-reward" : "");
      const icon = document.createElement("span");
      icon.appendChild(makeGlyphIcon(r.glyph, r.color, 28));
      const text = document.createElement("span");
      text.innerHTML = r.text;   // reward strings are built by our own code
      row.append(icon, text);
      wrap.appendChild(row);
    }
  }
}
