// combat.js — ordinary encounters with a real choice. Every foe telegraphs its
// next move; strike first, brace to halve and counter, step aside, or drink.
export const FOES = {
  wolf:   { glyph: 'w', name: 'pass wolf', hp: 5, dmg: 3, move: 'LUNGE' },
  goat:   { glyph: 'g', name: 'iron goat', hp: 7, dmg: 2, move: 'BUTT (knocks you back)' },
  wraith: { glyph: 'W', name: 'dark wraith', hp: 4, dmg: 4, move: 'CHILL' },
  beast:  { glyph: 'B', name: 'the Beast', hp: 16, dmg: 5, move: 'MAUL' },
};
export function spawnFoes(world) {
  const rng = world.rng, foes = [];
  const kinds = ['wolf', 'goat', 'wolf', 'goat', 'wraith', 'wolf', 'goat', 'wolf'];
  kinds.forEach((kind, i) => {
    const region = i + 1;
    foes.push({
      kind, hp: FOES[kind].hp, alive: true, windup: false,
      x: (region % 3) * 19 + rng.range(3, 15),
      y: ((region / 3) | 0) * 11 + rng.range(2, 8),
    });
  });
  if (world.quest.id === 'beast') {
    foes.push({ kind: 'beast', hp: FOES.beast.hp, alive: true, windup: false, x: world.goal.x, y: world.goal.y });
  }
  return foes;
}
export function intentLine(foe, enraged) {
  const f = FOES[foe.kind];
  return foe.windup
    ? `${f.name} will ${f.move} for ${f.dmg + (enraged ? 1 : 0)} — strike it, brace [.] to halve + counter, or step aside.`
    : `${f.name} circles you (${foe.hp} hp). It strikes next turn.`;
}
