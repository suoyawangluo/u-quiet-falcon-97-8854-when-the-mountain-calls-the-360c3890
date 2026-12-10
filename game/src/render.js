// render.js — draws the ASCII pass and the side panel the judge reads:
// seed, region n/9, quest, true clue, gear checklist, foe intent, credits.
import { W, H, REGION_NAMES, GEAR, regionOf } from './world.js';
import { FOES, intentLine } from './combat.js';

const COLORS = {
  '@': '#ffd75e', '#': '#8a7f72', '^': '#b8c4ce', 't': '#5fae5f', '=': '#a8d8ea',
  ':': '#3a4a6b', ',': '#4a4458', '+': '#d8b25e', '/': '#e08a4e', '%': '#9c6b4f',
  '*': '#ffe97a', '&': '#c07ae0', 'A': '#e07a7a', '>': '#7ae0a8', '!': '#e05e8a',
  'w': '#e08a5e', 'g': '#d8d8d8', 'W': '#9a8ae0', 'B': '#ff5e5e',
};
const esc = (c) => c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '&' ? '&amp;' : c;
export function render(S) {
  const p = S.player, region = regionOf(p.x, p.y);
  const dark = region === 4 && !p.gear.has('lantern');
  const foeMap = new Map(S.foes.filter((f) => f.alive).map((f) => [f.y * W + f.x, f]));
  const itemMap = new Map(S.world.items.filter((i) => !i.taken).map((i) => [i.y * W + i.x, i]));
  let html = '';
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let ch = S.world.tiles[y * W + x];
      const item = itemMap.get(y * W + x);
      if (item) ch = item.glyph;
      const foe = foeMap.get(y * W + x);
      if (foe) ch = FOES[foe.kind].glyph;
      if (x === p.x && y === p.y) ch = '@';
      if (dark && Math.max(Math.abs(x - p.x), Math.abs(y - p.y)) > 2) ch = ' ';
      const color = COLORS[ch] || (GEAR && Object.values(GEAR).some((g) => g.glyph === ch) ? '#7ae0d8' : '#c8c0b0');
      html += `<span style="color:${color}">${esc(ch)}</span>`;
    }
    html += '\n';
  }
  document.getElementById('map').innerHTML = html;
  const near = S.foes.filter((f) => f.alive && Math.abs(f.x - p.x) + Math.abs(f.y - p.y) <= 2)
    .map((f) => intentLine(f, S.shifted)).join('<br>');
  const gearList = Object.entries(GEAR).map(([id, g]) =>
    `${p.gear.has(id) ? '[x]' : '[ ]'} ${g.name} (${g.glyph}) — ${g.gates}`).join('<br>');
  document.getElementById('panel').innerHTML = `
    <h1>WHEN THE MOUNTAIN CALLS</h1>
    <div>Seed <b>${S.world.seed}</b> · Turn ${S.turn} · HP <b>${Math.max(0, p.hp)}/${p.maxHp}</b> · Potions ${p.potions} [q]</div>
    <div>Region <b>${region + 1}/9 — ${REGION_NAMES[region]}</b> (seen ${S.seen.size}/9)</div>
    <div class="quest">Quest: ${S.world.quest.title}</div>
    <div class="clue">${S.world.clue}</div>
    <div class="gear">${gearList}</div>
    ${near ? `<div class="intent">${near}</div>` : ''}
    <div class="log">${S.log.map(esc).join('<br>')}</div>
    ${S.over ? `<div class="over">${S.won ? 'RUN COMPLETE' : 'YOU DIED'} — ${S.outcomeText || ''} Press R to retry seed, N for next.</div>` : ''}
    <div class="keys">Move/attack: arrows or WASD · Brace [.]: halve a telegraphed blow + counter · Potion [q] · R retry · N next seed</div>
    <div class="credits">Credits: original ASCII art, code and design for this entry; no external asset packs used.</div>`;
}
