/* ============================================================
   save.js — settings + meta progression, stored in the
   browser's localStorage. Fails safely: if storage is blocked
   (some file:// setups, private mode), everything still works
   in memory for the session.
   ============================================================ */

const SAVE_KEY = "riftbound_save_v1";

class SaveSys {
  constructor() {
    this.data = this._defaults();
    this.storageOk = true;
    this.load();
  }

  _defaults() {
    return {
      settings: {
        master: 0.8,
        music: 0.6,
        sfx: 0.9,
        shake: true,
        damageNumbers: true,
        autoPause: true,
        highContrast: false,
      },
      records: {
        bestTime: 0,
        bestLevel: 0,
        bestKills: 0,
        totalKills: 0,
        runs: 0,
        wins: 0,
      },
      // ids of evolved weapons the player has discovered at least once
      discovered: [],
    };
  }

  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        // merge so new fields added in updates get sane defaults
        const d = this._defaults();
        this.data = {
          settings: Object.assign(d.settings, parsed.settings || {}),
          records: Object.assign(d.records, parsed.records || {}),
          discovered: Array.isArray(parsed.discovered) ? parsed.discovered : [],
        };
      }
    } catch (e) {
      this.storageOk = false;
    }
  }

  save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
    } catch (e) {
      this.storageOk = false;
    }
  }

  get settings() { return this.data.settings; }
  get records() { return this.data.records; }

  setSetting(key, value) {
    this.data.settings[key] = value;
    this.save();
  }

  discoverEvolution(id) {
    if (!this.data.discovered.includes(id)) {
      this.data.discovered.push(id);
      this.save();
      return true; // first discovery
    }
    return false;
  }

  /** Called at the end of a run. Returns which records were beaten (for "NEW BEST!" labels). */
  recordRun(stats) {
    const r = this.data.records;
    const beat = { time: false, level: false, kills: false };
    if (stats.time > r.bestTime) { r.bestTime = stats.time; beat.time = true; }
    if (stats.level > r.bestLevel) { r.bestLevel = stats.level; beat.level = true; }
    if (stats.kills > r.bestKills) { r.bestKills = stats.kills; beat.kills = true; }
    r.totalKills += stats.kills;
    r.runs += 1;
    if (stats.victory) r.wins += 1;
    this.save();
    return beat;
  }
}
