// Side panel, turn-order bar, banners and overlays: everything outside the canvas.
import { CLASSES, TERRAIN } from './data.js';
import { forecast, targetable, terrainAt, unitAt, living } from './rules.js';
import { currentUnit } from './state.js';

const el = id => document.getElementById(id);
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function renderChrome(state) {
  el('mission').textContent = state.map.name + ' — ' + state.map.mission;
  el('roundbox').textContent = 'ROUND ' + state.round + ' · Foes left ' + living(state, 'enemy').length;
  el('objective').innerHTML = '<b>OBJECTIVE</b> · ' + esc(state.map.objective);
  renderTurnOrder(state);
  renderLegend();
}

export function renderTurnOrder(state) {
  const now = currentUnit(state);
  el('turn-order').innerHTML = state.queue.map((id, i) => {
    const u = state.units.find(x => x.id === id);
    if (!u) return '';
    const cls = ['turn-chip', u.side, u === now ? 'now' : '', i < state.turnIndex ? 'done' : '',
      u.hp <= 0 ? 'dead' : ''].join(' ');
    return '<span class="' + cls + '"><span class="dot">' + CLASSES[u.cls].glyph + '</span>'
      + esc(u.name) + ' ' + Math.max(0, u.hp) + '♥</span>';
  }).join('');
}

function renderLegend() {
  const items = [['F', 'Pines +cover'], ['H', 'Hill +range'], ['#', 'Fort +cover'],
    ['~', 'River'], ['=', 'Bridge'], ['X', 'Crag blocks']];
  el('terrain-legend').innerHTML = items.map(([ch, label]) =>
    '<span><i class="sw" style="background:' + TERRAIN[ch].color + '"></i>' + label + '</span>').join('');
}

export function inspectedUnit(state) {
  const hovered = state.hover && unitAt(state, state.hover.x, state.hover.y);
  return hovered || unitAt(state, state.cursor.x, state.cursor.y) || currentUnit(state);
}

export function renderUnitCard(state) {
  const u = inspectedUnit(state);
  const card = el('unit-card');
  if (!u) { card.innerHTML = ''; return; }
  const c = CLASSES[u.cls];
  const terr = terrainAt(state, u.x, u.y);
  const status = [u.poisoned && '☠ poisoned', u.cursed && '✦ withered −4 ATK',
    u.veiled && '≋ veiled +35 cover', u.bulwark && '⛨ bulwark +4 DEF'].filter(Boolean).join(' · ');
  const turn = currentUnit(state) === u ? ' · <b style="color:#ffd98a">ACTING NOW</b>' : '';
  card.innerHTML =
    '<h2>' + esc(u.name) + ' <span class="cls">' + c.label.toUpperCase() + ' · '
    + (u.side === 'player' ? 'YOUR SQUAD' : 'ENEMY') + turn + '</span></h2>'
    + '<div class="flavour">' + esc(c.flavour) + '</div>'
    + '<div class="stat-row">'
    + '<span class="stat">HP <b>' + u.hp + '/' + u.maxHp + '</b></span>'
    + '<span class="stat">Move <b>' + c.move + '</b></span>'
    + '<span class="stat">Range <b>' + c.range[0] + '–' + c.range[1] + '</b></span>'
    + '<span class="stat">ATK <b>' + (c.atk - (u.cursed ? 4 : 0)) + '</b></span>'
    + '<span class="stat">DEF <b>' + (c.def + terr.def + (u.bulwark ? 4 : 0)) + '</b></span>'
    + '<span class="stat">SPD <b>' + c.spd + '</b></span>'
    + '<span class="stat">' + terr.name + (terr.cover ? ' <b>' + terr.cover + '% cover</b>' : '') + '</span>'
    + '</div>'
    + '<div class="hpbar' + (u.hp / u.maxHp < 0.35 ? ' low' : '') + '"><i style="width:'
    + Math.round(100 * u.hp / u.maxHp) + '%"></i></div>'
    + '<div style="margin-top:7px;font-size:14px">✦ <b>' + c.ability.name + '</b> — ' + esc(c.ability.text)
    + (u.cooldown ? ' <span style="color:#ffb9a8">(ready in ' + u.cooldown + ')</span>' : '')
    + (status ? '<br>' + status : '') + '</div>';
}

// The forecast panel: exact damage and hit chance, with every modifier named,
// before the player commits — plus a counterattack warning when in reach.
export function renderPreview(state) {
  const box = el('preview');
  const unit = currentUnit(state);
  const target = inspectedUnit(state);
  if (state.phase !== 'play' || !unit) { box.innerHTML = '<b>Forecast</b> — start the battle.'; return; }
  if (unit.side === 'enemy') {
    box.innerHTML = '<b>' + esc(unit.name) + '</b> is acting… watch the red tiles: '
      + 'that is where the enemy can reach.';
    return;
  }
  if (state.mode === 'move' && !unit.hasMoved) {
    box.innerHTML = '<b>' + esc(unit.name) + '</b> to move — click a <b>blue tile</b> (move '
      + CLASSES[unit.cls].move + '), or press <b>1</b> to attack from here. '
      + 'Hover any enemy to see its reach.';
    return;
  }
  if (!target || target === unit || target.side === unit.side) {
    box.innerHTML = state.mode === 'ability'
      ? '<b>' + CLASSES[unit.cls].ability.name + '</b> — ' + esc(CLASSES[unit.cls].ability.text)
        + ' Click a gold tile or target.'
      : '<b>Choose a target</b> on a red tile. The forecast shows damage, hit chance and cover first.';
    return;
  }
  if (!targetable(state, unit, target, state.mode === 'ability' ? CLASSES[unit.cls].ability.id : 'attack')) {
    box.innerHTML = '<b>' + esc(target.name) + '</b> is out of reach from here (range '
      + CLASSES[unit.cls].range.join('–') + '). Move closer, or take a hill to stretch range.';
    return;
  }
  const opts = previewOptions(state, unit);
  const f = forecast(state, unit, target, opts);
  const counter = targetable(state, target, unit, 'attack')
    ? forecast(state, target, unit) : null;
  box.innerHTML = '<b>' + esc(unit.name) + ' → ' + esc(target.name) + '</b> · '
    + '<span class="dmg">' + f.damage + ' dmg</span> · <b>' + f.hit + '% to hit</b>'
    + (f.kills ? ' · <b style="color:#a8e68a">LETHAL</b>' : ' · leaves ' + (target.hp - f.damage) + ' HP')
    + '<br>' + f.atk + ' ATK − ' + f.def + ' DEF'
    + (f.reasons.length ? ' · <span class="miss-why">' + esc(f.reasons.join(' · ')) + '</span>' : '')
    + (counter ? '<br>⚠ Counterattack if it survives: ' + counter.damage + ' dmg at ' + counter.hit + '%.' : '');
}

export function previewOptions(state, unit) {
  if (state.mode !== 'ability') return {};
  const id = CLASSES[unit.cls].ability.id;
  if (id === 'pierce') return { ignoreCover: true };
  if (id === 'charge') return unit.movedTiles >= 3
    ? { bonusAtk: 5, bonusWhy: 'Cinder Charge +5 ATK' } : {};
  return {};
}

export function renderActions(state, handlers) {
  const box = el('actions');
  const unit = currentUnit(state);
  box.innerHTML = '';
  if (state.phase !== 'play' || !unit || unit.side !== 'player' || state.busy) return;
  const ability = CLASSES[unit.cls].ability;
  const mk = (label, fn, opts = {}) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.disabled = !!opts.disabled;
    if (opts.armed) b.className = 'armed';
    b.onclick = fn;
    box.appendChild(b);
  };
  mk('⚔ Attack (1)', () => handlers.setMode('attack'),
    { disabled: unit.hasActed, armed: state.mode === 'attack' });
  mk('✦ ' + ability.name + ' (2)', () => handlers.setMode('ability'),
    { disabled: unit.hasActed || unit.cooldown > 0, armed: state.mode === 'ability' });
  if (!unit.hasMoved) mk('➜ Move', () => handlers.setMode('move'), { armed: state.mode === 'move' });
  mk('⏳ Wait (Space)', () => handlers.wait());
}

export function renderLog(state) {
  el('log').innerHTML = state.log.slice(-7)
    .map(l => '<div class="' + l.cls + '">' + esc(l.text) + '</div>').join('');
}

export function showBanner(text, sub = '', ms = 1400) {
  const b = el('banner');
  b.innerHTML = esc(text) + (sub ? '<small>' + esc(sub) + '</small>' : '');
  b.hidden = false;
  clearTimeout(showBanner.timer);
  if (ms > 0) showBanner.timer = setTimeout(() => { b.hidden = true; }, ms);
}

export function hideBanner() { el('banner').hidden = true; }

export function showOverlay(html) {
  const o = el('overlay');
  o.innerHTML = '<div class="overlay-card">' + html + '</div>';
  o.hidden = false;
}

export function hideOverlay() { el('overlay').hidden = true; }
