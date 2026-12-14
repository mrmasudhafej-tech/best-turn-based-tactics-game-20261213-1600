// Battle state: building a map, the initiative queue, applying actions,
// status effects at round boundaries, and win/lose detection.
import { MAPS, CLASSES } from './data.js';
import { forecast, living, dist } from './rules.js';

let nextId = 1;

export function makeUnit(cls, name, x, y, side) {
  const c = CLASSES[cls];
  return {
    id: nextId++, cls, name, x, y, side,
    hp: c.hp, maxHp: c.hp, cooldown: 0,
    movedTiles: 0, hasMoved: false, hasActed: false,
    poisoned: false, cursed: false, veiled: false, bulwark: false,
    flash: 0, dead: false,
  };
}

export function newBattle(mapIndex, rng) {
  const map = MAPS[mapIndex];
  nextId = 1;
  const units = [
    ...map.player.map(([cls, name, x, y]) => makeUnit(cls, name, x, y, 'player')),
    ...map.enemy.map(([cls, name, x, y]) => makeUnit(cls, name, x, y, 'enemy')),
  ];
  const state = {
    mapIndex, map, grid: map.rows.map(r => r.split('')), units,
    round: 1, queue: [], turnIndex: 0, phase: 'title',
    mode: 'move', cursor: { x: 1, y: 4 }, hover: null,
    log: [], floats: [], particles: [], shake: 0, rng,
    winner: null, busy: false, banner: null,
  };
  startRound(state, true);
  return state;
}

// Initiative: fastest first; ties go to the player so plans feel fair.
export function initiativeOrder(state) {
  return living(state).sort((a, b) =>
    CLASSES[b.cls].spd - CLASSES[a.cls].spd
    || (a.side === b.side ? a.id - b.id : a.side === 'player' ? -1 : 1));
}

export function startRound(state, first = false) {
  if (!first) {
    state.round++;
    for (const u of living(state)) {
      if (u.poisoned) hurt(state, u, 3, 'venom');
      if (u.cooldown > 0) u.cooldown--;
    }
    pushLog(state, '— Round ' + state.round + ' —', '');
  }
  for (const u of state.units) {
    u.hasMoved = false; u.hasActed = false; u.movedTiles = 0;
  }
  state.queue = initiativeOrder(state).map(u => u.id);
  state.turnIndex = 0;
  beginTurn(state);
}

export function currentUnit(state) {
  while (state.turnIndex < state.queue.length) {
    const u = state.units.find(x => x.id === state.queue[state.turnIndex]);
    if (u && u.hp > 0) return u;
    state.turnIndex++;
  }
  return null;
}

export function beginTurn(state) {
  const u = currentUnit(state);
  if (!u) { startRound(state); return; }
  // Veils, curses and bulwarks last until the owner's next turn begins.
  for (const x of state.units) if (x.veilFrom === u.id) { x.veiled = false; x.veilFrom = null; }
  u.cursed = false; u.bulwark = false;
  state.mode = 'move';
  state.cursor = { x: u.x, y: u.y };
}

export function endTurn(state) {
  const u = currentUnit(state);
  if (u) { u.hasMoved = true; u.hasActed = true; }
  state.turnIndex++;
  if (!currentUnit(state)) startRound(state);
  else beginTurn(state);
  checkEnd(state);
}

export function pushLog(state, text, cls = '') {
  state.log.push({ text, cls });
  if (state.log.length > 40) state.log.shift();
}

export function addFloat(state, x, y, text, color) {
  state.floats.push({ x, y, text, color, t: 0 });
}

export function hurt(state, unit, amount, why) {
  unit.hp = Math.max(0, unit.hp - amount);
  unit.flash = 1;
  addFloat(state, unit.x, unit.y, '−' + amount, '#ff8a76');
  if (unit.hp <= 0 && !unit.dead) {
    unit.dead = true;
    pushLog(state, unit.name + ' the ' + CLASSES[unit.cls].label + ' falls!', unit.side === 'enemy' ? 'good' : 'hurt');
    burst(state, unit.x, unit.y, unit.side === 'enemy' ? '#ff6b5e' : '#57c7e8');
  }
  checkEnd(state);
}

export function burst(state, x, y, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const a = state.rng() * Math.PI * 2, sp = 0.6 + state.rng() * 2.2;
    state.particles.push({ x: x + 0.5, y: y + 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.7,
      t: 0, life: 0.5 + state.rng() * 0.5, color });
  }
}

// Resolve one strike. Returns a result the UI narrates, including why it missed.
export function strike(state, attacker, defender, opts = {}) {
  const f = forecast(state, attacker, defender, opts);
  const roll = Math.floor(state.rng() * 100) + 1;
  attacker.hasActed = true;
  if (roll > f.hit) {
    addFloat(state, defender.x, defender.y, 'MISS', '#cfe8ff');
    pushLog(state, attacker.name + ' strikes at ' + defender.name + ' — missed (rolled ' + roll
      + ' vs ' + f.hit + '% to hit' + (f.reasons.length ? '; ' + f.reasons.join(', ') : '') + ').', '');
    return { hit: false, roll, forecast: f };
  }
  pushLog(state, attacker.name + ' hits ' + defender.name + ' for ' + f.damage
    + ' (' + f.atk + ' ATK − ' + f.def + ' DEF).', attacker.side === 'player' ? 'hit' : 'hurt');
  hurt(state, defender, f.damage, 'strike');
  burst(state, defender.x, defender.y, '#ffb45e', 10);
  state.shake = Math.min(6, 2 + f.damage / 4);
  return { hit: true, roll, forecast: f };
}

export function checkEnd(state) {
  if (state.winner) return state.winner;
  if (living(state, 'enemy').length === 0) state.winner = 'player';
  else if (living(state, 'player').length === 0) state.winner = 'enemy';
  if (state.winner) state.phase = 'over';
  return state.winner;
}

export function survivors(state, side) {
  return living(state, side).map(u => u.name + ' ' + u.hp + '/' + u.maxHp).join(' · ');
}

export { dist };
