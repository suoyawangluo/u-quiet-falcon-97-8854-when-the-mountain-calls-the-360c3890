// shots.js — deterministic screenshot scenes (?shot=...&seed=...), real game state.
import { REGION_NAMES } from './world.js';

export function applyShot(S, shot, api) {
  if (!shot) return;
  const p = S.player;
  if (shot === 'start') {
    // Cover: early pass, gear found, quest and clue on the panel.
    p.gear.add('lantern'); p.gear.add('crampons');
    p.x = 24; p.y = 14; S.turn = 31; S.seen = new Set([0, 1, 3, 4]);
    api.say('Region 5/9 — Lantern Dark. Lantern lit: the wraith (W) cannot hide.');
  } else if (shot === 'fight') {
    // Ordinary encounter: wolf telegraphs its lunge; the choice is the game.
    p.gear.add('crampons'); p.hp = 11; S.turn = 47; S.seen = new Set([0, 1, 2, 3, 4, 5]);
    p.x = 40; p.y = 14;
    const wolf = S.foes.find((f) => f.kind === 'wolf');
    Object.assign(wolf, { x: 41, y: 14, windup: true, hp: 3 });
    S.foes.forEach((f) => { if (f !== wolf) f.alive = false; });
    api.say('Ice Teeth: crampons bite, so the ice cannot. The wolf winds up beside you.');
  } else if (shot === 'return') {
    // The changed pass on the way back: sealed gate, scree chute, enraged foes.
    p.gear.add('crampons'); p.gear.add('lantern'); p.gear.add('rope'); p.gear.add('ward'); p.gear.add('spear');
    S.objective = true; S.turn = 96; p.hp = 8; S.seen = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    p.x = 47; p.y = 24;
    S.foes.forEach((f) => { if (f.kind === 'beast') f.alive = false; });
    api.say(`Quest done. The way back is not the way up: rockfall (%) and a scree chute (/) rewrite ${REGION_NAMES[8]}.`);
    api.maybeShift();
  } else if (shot === 'end') {
    p.gear.add('crampons'); p.gear.add('lantern');
    S.over = true; S.won = false; S.turn = 63; p.hp = 0;
    S.seen = new Set([0, 1, 3, 4, 5, 8]);
    p.x = 47; p.y = 24;
    S.outcomeText = 'The mountain keeps you: mauled at the Summit Shrine. 63 turns, 6/9 regions seen, quest unfinished. Death ends the run — the seed remembers.';
    api.say('The Beast\'s MAUL lands. Death ends the run.');
  }
}
