/* ============================================================
   rarity.js — rarity tiers for upgrade cards.
   Every weapon/passive has an innate rarity; rarer items are
   stronger and appear less often. The Luck stat multiplies the
   appearance weight of everything above Common.
   ============================================================ */

const RARITY = {
  common:    { name: "Common",    w: 100, color: "#9aa3b2" },
  uncommon:  { name: "Uncommon",  w: 52,  color: "#4fd67a" },
  rare:      { name: "Rare",      w: 24,  color: "#3fa9ff" },
  epic:      { name: "Epic",      w: 10,  color: "#b46bff" },
  legendary: { name: "Legendary", w: 4,   color: "#ffb347" },
};

const RARITY_ORDER = ["common", "uncommon", "rare", "epic", "legendary"];

/** Appearance weight of an item of this tier given the player's luck (1.0 = base). */
function rarityWeight(tier, luck) {
  const def = RARITY[tier] || RARITY.common;
  return tier === "common" ? def.w : def.w * luck;
}
