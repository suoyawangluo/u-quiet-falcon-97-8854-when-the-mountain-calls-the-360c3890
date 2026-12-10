// world.js — builds the seeded mountain pass: nine connected regions (3x3),
// one quest, one true clue, gear that gates danger, and the changed return.
import { makeRng } from './rng.js';

export const W = 57, H = 33, RW = 19, RH = 11;
export const REGION_NAMES = [
  'Low Gate', 'Pine Shelf', 'Goat Stairs',
  'Scree Bowl', 'Lantern Dark', 'Ice Teeth',
  'Wind Gap', 'Chasm Bridge', 'Summit Shrine',
];
const REGION_KIND = ['gate', 'pine', 'pine', 'scree', 'dark', 'ice', 'scree', 'chasm', 'shrine'];
export const GEAR = {
  crampons: { glyph: 'c', name: 'crampons', gates: 'ice (=): no sliding, no frost bite' },
  lantern:  { glyph: 'l', name: 'lantern',  gates: 'the Dark: see farther than your boots' },
  rope:     { glyph: 'r', name: 'rope',     gates: 'chasm (:): cross where there is no bridge' },
  ward:     { glyph: 'w', name: 'ward charm', gates: 'the curse stone: break it and live' },
  spear:    { glyph: 's', name: 'silver spear', gates: 'the beast: its hide turns plain steel' },
};
const QUESTS = [
  { id: 'relic', title: 'Recover the Sun Relic (*) from the Summit Shrine, then return to the Low Gate.' },
  { id: 'curse', title: 'Break the curse stone (&) at the Summit Shrine with a ward charm, then return.' },
  { id: 'beast', title: 'Drive out the beast (B) lairing at the Summit Shrine, then return alive.' },
];

export function regionOf(x, y) {
  return Math.min(2, (y / RH) | 0) * 3 + Math.min(2, (x / RW) | 0);
}
const idx = (x, y) => y * W + x;

export function buildPass(seed) {
  const rng = makeRng('pass:' + seed);
  const tiles = new Array(W * H).fill('.');
  // Region floors by kind, with scattered rock and pine.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const kind = REGION_KIND[regionOf(x, y)];
    let t = kind === 'ice' ? '=' : kind === 'dark' ? ',' : kind === 'chasm' ? ':' : '.';
    if (kind === 'pine' && rng.chance(0.16)) t = 't';
    if (kind === 'scree' && rng.chance(0.10)) t = '%';
    if (rng.chance(0.03)) t = '^';
    tiles[idx(x, y)] = t;
  }
  // Chasm region: a real bridge line, the rest needs rope.
  for (let x = 2 * RW; x < W; x++) tiles[idx(x, 2 * RH + 5)] = '=';
  // Walls between regions, one gate per shared border.
  const gates = [];
  for (let i = 1; i < 3; i++) {
    for (let y = 0; y < H; y++) tiles[idx(i * RW - 1, y)] = '#';
    for (let x = 0; x < W; x++) tiles[idx(x, i * RH - 1)] = '#';
  }
  for (let ry = 0; ry < 3; ry++) for (let rx = 0; rx < 2; rx++) {
    const gx = (rx + 1) * RW - 1, gy = ry * RH + rng.range(2, RH - 3);
    tiles[idx(gx, gy)] = '+'; gates.push({ x: gx, y: gy, between: [ry * 3 + rx, ry * 3 + rx + 1] });
  }
  for (let ry = 0; ry < 2; ry++) for (let rx = 0; rx < 3; rx++) {
    const gy = (ry + 1) * RH - 1, gx = rx * RW + rng.range(2, RW - 3);
    tiles[idx(gx, gy)] = '+'; gates.push({ x: gx, y: gy, between: [ry * 3 + rx, (ry + 1) * 3 + rx] });
  }
  for (let x = 0; x < W; x++) { tiles[idx(x, 0)] = '^'; tiles[idx(x, H - 1)] = '^'; }
  for (let y = 0; y < H; y++) { tiles[idx(0, y)] = '^'; tiles[idx(W - 1, y)] = '^'; }

  const quest = QUESTS[rng.int(3)];
  const freeIn = (region) => {
    for (let tries = 0; tries < 400; tries++) {
      const x = (region % 3) * RW + rng.range(1, RW - 2);
      const y = ((region / 3) | 0) * RH + rng.range(1, RH - 2);
      if ('.,='.includes(tiles[idx(x, y)])) return { x, y };
    }
    return { x: (region % 3) * RW + 2, y: ((region / 3) | 0) * RH + 2 };
  };
  // Gear spread over the middle regions so the route is a decision, not a corridor.
  const gearSpots = { crampons: 3, lantern: 1, rope: 6, ward: 2, spear: 5 };
  const items = [];
  for (const [id, region] of Object.entries(gearSpots)) {
    const p = freeIn(region);
    items.push({ id, ...p, glyph: GEAR[id].glyph, taken: false });
  }
  for (let i = 0; i < 4; i++) items.push({ id: 'potion', ...freeIn(rng.range(0, 7)), glyph: '!', taken: false });
  const goal = freeIn(8);
  tiles[idx(goal.x, goal.y)] = quest.id === 'relic' ? '*' : quest.id === 'curse' ? '&' : 'A';
  const start = { x: 2, y: RH - 3 };
  tiles[idx(start.x, start.y)] = '>';
  const clueGear = quest.id === 'curse' ? 'ward charm' : quest.id === 'beast' ? 'silver spear' : 'crampons';
  const clueRegion = REGION_NAMES[gearSpots[quest.id === 'curse' ? 'ward' : quest.id === 'beast' ? 'spear' : 'crampons']];
  const clue = `True clue: the ${clueGear} lies in the ${clueRegion}; without it the summit kills you. Ice bites bare boots, the Dark hides its teeth, and no rope means no chasm crossing.`;
  return { seed, tiles, gates, items, quest, goal, start, clue, rng };
}

// The pass changes on the way back: rockfall seals one gate, a scree chute opens.
export function shiftPass(world) {
  const rng = world.rng;
  const sealable = world.gates.filter((g) => g.between.includes(8) || g.between.includes(5));
  const sealed = sealable[rng.int(sealable.length)] || world.gates[0];
  world.tiles[sealed.y * W + sealed.x] = '%';
  let chute = null;
  for (let tries = 0; tries < 200 && !chute; tries++) {
    const x = rng.range(2, W - 3), y = rng.pick([RH - 1, 2 * RH - 1]);
    if (world.tiles[y * W + x] === '#') { world.tiles[y * W + x] = '/'; chute = { x, y }; }
  }
  return { sealed, chute };
}
