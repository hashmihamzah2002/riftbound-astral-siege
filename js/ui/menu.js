/* ============================================================
   menu.js — main menu records + settings screen sync.
   ============================================================ */

class MenuUI {
  constructor(game) {
    this.game = game;
  }

  refresh() {
    const r = this.game.save.records;
    const disc = this.game.save.data.discovered.length;
    const total = EVOLUTIONS.length;
    const el = $id("menu-records");
    if (r.runs === 0) {
      el.innerHTML = "No runs yet — the rift awaits.";
      return;
    }
    el.innerHTML =
      "Best time <b>" + fmtTime(r.bestTime) + "</b> · " +
      "Best level <b>" + r.bestLevel + "</b> · " +
      "Most kills <b>" + r.bestKills + "</b><br>" +
      "Evolutions discovered <b>" + disc + " / " + total + "</b> · " +
      "Runs <b>" + r.runs + "</b> · Victories <b>" + r.wins + "</b>";
  }

  /** Push saved settings into the settings screen inputs. */
  syncSettings() {
    const s = this.game.save.settings;
    document.querySelectorAll("[data-setting]").forEach((input) => {
      const key = input.dataset.setting;
      if (input.type === "checkbox") input.checked = !!s[key];
      else input.value = Math.round((s[key] || 0) * 100);
    });
    this.updateSettingLabels();
  }

  updateSettingLabels() {
    const s = this.game.save.settings;
    document.querySelectorAll("[data-setting-val]").forEach((span) => {
      const key = span.dataset.settingVal;
      span.textContent = Math.round((s[key] || 0) * 100) + "%";
    });
  }
}
