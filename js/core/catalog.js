// Everything that can be bought in the shop.
// Rule: nothing here may ever give a gameplay or leaderboard advantage.
// Freeze tokens only protect a streak; they never add points.
// Level frames and event frames are in borders.js – they can't be bought.

export const ITEMS = [
  // Themes (colour schemes for the whole app)
  { id: 'theme-night',  slot: 'theme', price: 0,   colors: ['#141627', '#8b5cf6', '#fbbf24'] },
  { id: 'theme-forest', slot: 'theme', price: 150, colors: ['#0f1f17', '#22c55e', '#facc15'] },
  { id: 'theme-sunset', slot: 'theme', price: 150, colors: ['#25131c', '#f97316', '#fde047'] },
  { id: 'theme-ocean',  slot: 'theme', price: 200, colors: ['#0b1a2b', '#0ea5e9', '#5eead4'] },
  { id: 'theme-candy',  slot: 'theme', price: 250, colors: ['#2a1630', '#ec4899', '#a5f3fc'] },
  { id: 'theme-gold',   slot: 'theme', price: 500, colors: ['#1c1708', '#eab308', '#fef08a'] },

  // Profile frames you can buy
  { id: 'fr-nature',  slot: 'border', price: 120 },
  { id: 'fr-neon',    slot: 'border', price: 150 },
  { id: 'fr-pixel',   slot: 'border', price: 180 },
  { id: 'fr-ice',     slot: 'border', price: 200 },
  { id: 'fr-ocean',   slot: 'border', price: 220 },
  { id: 'fr-fire',    slot: 'border', price: 250 },
  { id: 'fr-galaxy',  slot: 'border', price: 350 },
  { id: 'fr-rainbow', slot: 'border', price: 400 },
];

/** Items everybody owns from the start. */
export const STARTER_ITEMS = ['theme-night'];
// border: null = automatic (your best level frame)
export const DEFAULT_EQUIPPED = { theme: 'theme-night', border: null };

export const FREEZE_PRICE = 150;
export const MAX_FREEZE_TOKENS = 5;

export const itemById = id => ITEMS.find(i => i.id === id);

// Prices of the old dragon cosmetics (removed in v3) – used once to refund them.
export const RETIRED_ITEM_PRICES = {
  'hat-flower': 60, 'hat-party': 80, 'hat-beanie': 100, 'hat-wizard': 200, 'hat-crown': 300, 'hat-halo': 400,
  'acc-bowtie': 90, 'acc-scarf': 80, 'acc-glasses': 120, 'acc-cape': 250, 'acc-star': 350,
  'bg-meadow': 80, 'bg-night': 120, 'bg-beach': 120, 'bg-castle': 300, 'bg-rainbow': 400, 'bg-none': 0,
};
