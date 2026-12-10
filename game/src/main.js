// main.js — game state and keyboard turns. Death ends the run; the outcome is reported.
import { buildPass, shiftPass, regionOf, REGION_NAMES, GEAR, W, H } from './world.js';
import { spawnFoes, FOES, intentLine } from './combat.js';
import { render } from './render.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(location.search);
let seed = params.get('seed') || '7';
let S;
export function newRun(newSeed) {
  seed = String(newSeed);
  const world = buildPass(seed);
  S = {
    world, foes: spawnFoes(world), turn: 0, over: false, won: false, shifted: false,
    player: { x: world.start.x, y: world.start.y, hp: 14, maxHp: 14, potions: 1, gear: new Set(), braced: false },
    seen: new Set([0]), log: ['The mountain calls. Cross nine regions, finish the quest, come back.'],
    cause: '',
  };
  return S;
}
const tileAt = (x, y) => S.world.tiles[y * W + x];
const foeAt = (x, y) => S.foes.find((f) => f.alive && f.x === x && f.y === y);
function say(msg) { S.log.push(msg); if (S.log.length > 6) S.log.shift(); }
function hurt(n, why) {
  if (S.player.braced) n = Math.ceil(n / 2);
  S.player.hp -= n;
  if (S.player.hp <= 0) { S.over = true; S.cause = why; }
}
function objectiveDone() {
  return S.world.quest.id === 'beast'
    ? !S.foes.some((f) => f.kind === 'beast' && f.alive)
    : S.objective;
}
function maybeShift() {
  if (!S.shifted && objectiveDone()) {
    S.shifted = true;
    const { sealed } = shiftPass(S.world);
    say(`THE PASS SHIFTS: rockfall seals a gate near ${REGION_NAMES[sealed.between[1]]}; a scree chute (/) opens. Foes are enraged (+1 dmg). Get home.`);
  }
}
function passable(x, y) {
  if (x < 0 || y < 0 || x >= W || y >= H) return false;
  const t = tileAt(x, y);
  if ('#^t%'.includes(t)) return false;
  if (t === ':' && !S.player.gear.has('rope')) { say('Chasm. No rope, no crossing — the rope lies in the Wind Gap.'); return false; }
  return true;
}
function strike(foe) {
  const plain = foe.kind === 'beast' && !S.player.gear.has('spear');
  const dmg = plain ? 0 : S.player.gear.has('spear') ? 4 : 3;
  foe.hp -= dmg;
  say(plain ? 'Your steel skates off the Beast\'s hide. You need the silver spear (Ice Teeth).'
            : `You hit the ${FOES[foe.kind].name} for ${dmg}.`);
  if (foe.hp <= 0) { foe.alive = false; say(`The ${FOES[foe.kind].name} is driven off.`); maybeShift(); }
}
function foeTurns() {
  for (const foe of S.foes) {
    if (!foe.alive || S.over) continue;
    const dx = S.player.x - foe.x, dy = S.player.y - foe.y;
    const dist = Math.abs(dx) + Math.abs(dy);
    if (dist > 7) { foe.windup = false; continue; }
    if (dist === 1 && foe.windup) {
      const dmg = FOES[foe.kind].dmg + (S.shifted ? 1 : 0);
      hurt(dmg, `killed by the ${FOES[foe.kind].name}`);
      say(`The ${FOES[foe.kind].name} lands its ${FOES[foe.kind].move} for ${S.player.braced ? Math.ceil(dmg / 2) : dmg}.`);
      if (S.player.braced && foe.alive) { foe.hp -= 2; say('Braced: you counter for 2.'); if (foe.hp <= 0) { foe.alive = false; maybeShift(); } }
      if (foe.kind === 'goat') { const bx = S.player.x + Math.sign(dx), by = S.player.y + Math.sign(dy); if (passable(bx, by)) { S.player.x = bx; S.player.y = by; } }
      foe.windup = false;
    } else if (dist === 1) {
      foe.windup = true;
    } else {
      foe.windup = false;
      const nx = foe.x + Math.sign(dx), ny = foe.y + Math.sign(dy);
      if (Math.abs(dx) >= Math.abs(dy) && passable(nx, foe.y) && !foeAt(nx, foe.y)) foe.x = nx;
      else if (passable(foe.x, ny) && !foeAt(foe.x, ny)) foe.y = ny;
    }
  }
}
function afterMove() {
  const p = S.player, t = tileAt(p.x, p.y);
  S.seen.add(regionOf(p.x, p.y));
  for (const item of S.world.items) {
    if (!item.taken && item.x === p.x && item.y === p.y) {
      item.taken = true;
      if (item.id === 'potion') { p.potions++; say('Picked up a potion (!). Press q to drink.'); }
      else { p.gear.add(item.id); say(`Gear: ${GEAR[item.id].name} — gates ${GEAR[item.id].gates}.`); }
    }
  }
  if (t === '=' && regionOf(p.x, p.y) === 5 && !p.gear.has('crampons')) {
    hurt(1, 'frozen on the Ice Teeth without crampons');
    say('Bare boots on ice: you slide and freeze (-1 hp). Crampons are in the Scree Bowl.');
  }
  if (p.x === S.world.goal.x && p.y === S.world.goal.y && !S.objective) {
    if (S.world.quest.id === 'relic') { S.objective = true; say('You take the Sun Relic (*). Now the hard part: home.'); maybeShift(); }
    if (S.world.quest.id === 'curse') {
      if (p.gear.has('ward')) { S.objective = true; say('The ward charm drinks the curse; the stone cracks. Run home.'); maybeShift(); }
      else { hurt(3, 'cursed at the stone without a ward charm'); say('The curse stone burns you (-3). Bring the ward charm (Goat Stairs).'); }
    }
  }
  if (t === '>' && objectiveDone() && S.turn > 0) { S.over = true; S.won = true; }
}
export function act(dx, dy, action) {
  if (S.over) return;
  S.player.braced = action === 'brace';
  if (action === 'potion') {
    if (S.player.potions > 0) { S.player.potions--; S.player.hp = Math.min(S.player.maxHp, S.player.hp + 6); say('You drink. +6 hp.'); }
    else say('No potions left.');
  } else if (dx || dy) {
    const nx = S.player.x + dx, ny = S.player.y + dy;
    const foe = foeAt(nx, ny);
    if (foe) strike(foe);
    else if (passable(nx, ny)) { S.player.x = nx; S.player.y = ny; afterMove(); }
    else return;
  } else if (action === 'brace') say('You brace behind your pack, watching for the telegraphed blow.');
  S.turn++;
  foeTurns();
  S.player.braced = false;
  if (S.over) S.outcomeText = outcome();
  render(S);
}
export function state() { return S; }
export function outcome() {
  const q = S.world.quest.id;
  return S.won
    ? `You came home. Quest done (${q}), ${S.turn} turns, ${S.seen.size}/9 regions seen, ${S.player.hp} hp left.`
    : `The mountain keeps you: ${S.cause || 'lost'}. ${S.turn} turns, ${S.seen.size}/9 regions seen, quest ${objectiveDone() ? 'done but never brought home' : 'unfinished'}.`;
}
newRun(seed);
applyShot(S, params.get('shot'), { act, say, maybeShift, objectiveDone });
render(S);
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  const dirs = { arrowup: [0, -1], w: [0, -1], k: [0, -1], arrowdown: [0, 1], s: [0, 1], j: [0, 1],
                 arrowleft: [-1, 0], a: [-1, 0], h: [-1, 0], arrowright: [1, 0], d: [1, 0], l: [1, 0] };
  if (dirs[k]) { e.preventDefault(); act(dirs[k][0], dirs[k][1]); }
  else if (k === '.' || k === ' ') act(0, 0, 'brace');
  else if (k === 'q') act(0, 0, 'potion');
  else if (k === 'r') { newRun(seed); render(S); }
  else if (k === 'n') { newRun(String(Number(seed) + 1 || 8)); render(S); }
});
