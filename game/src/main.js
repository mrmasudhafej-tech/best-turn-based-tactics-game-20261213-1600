// Cinderline Tactics entry point: input (mouse + keyboard), player actions,
// enemy sequencing, campaign flow between the three maps, and the render loop.
import { COLS, ROWS, TILE, CLASSES, MAPS } from './data.js';
import { reachableTiles, targetable, unitAt, key, dist, living } from './rules.js';
import { newBattle, currentUnit, endTurn, strike, hurt, pushLog, addFloat, burst, survivors } from './state.js';
import { runEnemyTurn } from './ai.js';
import { drawBoard, tickEffects } from './render.js';
import * as ui from './ui.js';
import { sfx, setMuted, isMuted } from './audio.js';
import { applyShot } from './shots.js';

// Seeded RNG so screenshot staging and replays are deterministic.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');

let state = newBattle(0, mulberry32(seed));
let enemyTimer = null;

function refresh() {
  ui.renderChrome(state);
  ui.renderUnitCard(state);
  ui.renderPreview(state);
  ui.renderActions(state, handlers);
  ui.renderLog(state);
}

function startBattle(mapIndex, keepPhase = 'play') {
  state = newBattle(mapIndex, mulberry32(seed + mapIndex * 101));
  state.phase = keepPhase;
  pushLog(state, state.map.name + ': ' + state.map.objective, '');
  refresh();
}

function showTitle() {
  state.phase = 'title';
  ui.showOverlay(
    '<h1>CINDERLINE TACTICS</h1>'
    + '<p>Five wardens. Three maps. One river that only crosses at the bridge.</p>'
    + '<p>Units act in <b>speed order</b> (see the turn bar). Move on blue tiles, '
    + 'strike on red, and read the <b>damage forecast</b> before you commit — '
    + 'pines, forts and hills all change the odds. Each class has one signature ability.</p>'
    + '<p>Defeat the whole enemy force on every map. If your squad falls, the ford falls.</p>'
    + '<button class="big-btn" id="start-btn">▶ Hold the ford</button>');
  document.getElementById('start-btn').onclick = () => { ui.hideOverlay(); beginPlay(); };
  refresh();
}

function beginPlay() {
  state.phase = 'play';
  ui.showBanner(state.map.name.toUpperCase(), state.map.mission, 1600);
  sfx.turn();
  refresh();
  maybeEnemy();
}

function finishBattle() {
  const won = state.winner === 'player';
  if (won) sfx.win(); else sfx.lose();
  const last = state.mapIndex >= MAPS.length - 1;
  const title = won ? (last ? '🏆 THE FORD IS YOURS' : '⚔ MAP CLEARED') : '☠ THE SQUAD FALLS';
  const body = won
    ? '<p>Every enemy is down in round ' + state.round + '. Survivors: ' + survivors(state, 'player') + '.</p>'
      + (last ? '<p>Three maps, one unbroken line. The mist lifts on a held river.</p>'
              : '<p>The next map is already smoking on the horizon.</p>')
    : '<p>The ford guard holds. Survivors of the enemy: ' + survivors(state, 'enemy') + '.</p>'
      + '<p>Tip: take the hill with Sella, veil with Wren, and never end a turn on the bridge.</p>';
  const label = won ? (last ? '▶ Play the campaign again' : '▶ Next map: ' + MAPS[state.mapIndex + 1].name) : '↻ Retry this map';
  ui.showOverlay('<h1>' + title + '</h1>' + body + '<button class="big-btn" id="next-btn">' + label + '</button>');
  document.getElementById('next-btn').onclick = () => {
    ui.hideOverlay();
    startBattle(won ? (last ? 0 : state.mapIndex + 1) : state.mapIndex);
    beginPlay();
  };
  refresh();
}

const handlers = {
  setMode(mode) {
    const unit = currentUnit(state);
    if (!unit || unit.side !== 'player') return;
    if (mode === 'ability' && CLASSES[unit.cls].ability.id === 'smoke') return useSmoke(unit);
    if (mode === 'ability' && CLASSES[unit.cls].ability.id === 'bulwark') return;
    state.mode = mode;
    sfx.select();
    refresh();
  },
  wait() {
    const unit = currentUnit(state);
    if (!unit || unit.side !== 'player' || state.busy) return;
    pushLog(state, unit.name + ' waits, watching the far bank.', '');
    advance();
  },
};

function advance() {
  endTurn(state);
  refresh();
  if (state.winner) return finishBattle();
  maybeEnemy();
}

function maybeEnemy() {
  const unit = currentUnit(state);
  if (!unit || state.phase !== 'play' || state.winner) return;
  if (unit.side === 'player') {
    ui.showBanner(unit.name.toUpperCase() + ' — YOUR MOVE',
      CLASSES[unit.cls].label + ' · move ' + CLASSES[unit.cls].move + ' · range ' + CLASSES[unit.cls].range.join('–'), 900);
    sfx.turn();
    refresh();
    return;
  }
  state.busy = true;
  refresh();
  enemyTimer = setTimeout(() => {
    runEnemyTurn(state, unit);
    sfx.hit();
    state.busy = false;
    advance();
  }, params.has('shot') ? 60 : 850);
}

function tryMove(unit, x, y) {
  const tiles = reachableTiles(state, unit);
  if (!tiles.has(key(x, y)) || (x === unit.x && y === unit.y)) return false;
  unit.movedTiles = Math.abs(x - unit.x) + Math.abs(y - unit.y);
  unit.x = x; unit.y = y; unit.hasMoved = true;
  state.mode = 'attack';
  sfx.move();
  pushLog(state, unit.name + ' moves to the ' + terrainName(x, y) + '.', '');
  refresh();
  return true;
}

function terrainName(x, y) {
  return { '.': 'grass', r: 'old road', F: 'pines', H: 'hilltop', '#': 'broken fort', '=': 'bridge' }[state.grid[y][x]] || 'field';
}

function tryStrike(unit, target) {
  const mode = state.mode === 'ability' ? CLASSES[unit.cls].ability.id : 'attack';
  if (!targetable(state, unit, target, mode)) return false;
  const opts = ui.previewOptions(state, unit);
  if (mode === 'charge' || mode === 'pierce') unit.cooldown = CLASSES[unit.cls].ability.cd;
  const result = strike(state, unit, target, opts);
  if (result.hit) sfx.hit(); else sfx.miss();
  if (target.hp <= 0) sfx.death();
  // Counterattack: a surviving defender in range answers once.
  if (target.hp > 0 && !state.winner && targetable(state, target, unit, 'attack')) {
    pushLog(state, target.name + ' counterattacks!', target.side === 'enemy' ? 'hurt' : 'hit');
    const back = strike(state, target, unit);
    if (back.hit) sfx.hit();
  }
  refresh();
  setTimeout(() => { if (state.winner) finishBattle(); else advance(); }, params.has('shot') ? 40 : 620);
  state.busy = true;
  return true;
}

function useSmoke(unit) {
  if (unit.hasActed || unit.cooldown > 0) return;
  unit.cooldown = CLASSES[unit.cls].ability.cd;
  unit.hasActed = true;
  for (const ally of living(state, 'player')) {
    if (dist(unit, ally) <= 1) { ally.veiled = true; ally.veilFrom = unit.id; }
  }
  addFloat(state, unit.x, unit.y, 'ASH VEIL', '#cfe8ff');
  burst(state, unit.x, unit.y, '#cfe8ff', 22);
  pushLog(state, unit.name + ' throws an ash veil — nearby allies gain +35 cover.', 'good');
  sfx.heal();
  refresh();
  setTimeout(advance, 500);
  state.busy = true;
}

function tryAbilityTile(unit, x, y) {
  const id = CLASSES[unit.cls].ability.id;
  if (id === 'burst') {
    const d = Math.abs(unit.x - x) + Math.abs(unit.y - y);
    if (d < 2 || d > 3) return false;
    unit.cooldown = CLASSES[unit.cls].ability.cd;
    unit.hasActed = true;
    sfx.blast();
    state.shake = 7;
    pushLog(state, unit.name + ' looses an Emberburst!', 'hit');
    for (const u of [...state.units]) {
      if (u.hp > 0 && Math.abs(u.x - x) <= 1 && Math.abs(u.y - y) <= 1) {
        burst(state, u.x, u.y, '#ff9a3c', 14);
        hurt(state, u, Math.max(1, 13 - CLASSES[u.cls].def), 'burst');
      }
    }
    refresh();
    setTimeout(() => { state.busy = false; if (state.winner) finishBattle(); else advance(); }, 650);
    state.busy = true;
    return true;
  }
  if (id === 'mend') {
    const target = unitAt(state, x, y);
    if (!target || target.side !== 'player' || dist(unit, target) > 3) return false;
    unit.cooldown = CLASSES[unit.cls].ability.cd;
    unit.hasActed = true;
    const healed = Math.min(12, target.maxHp - target.hp);
    target.hp += healed;
    addFloat(state, target.x, target.y, '+' + healed, '#a8e68a');
    burst(state, target.x, target.y, '#a8e68a', 14);
    pushLog(state, unit.name + ' mends ' + target.name + ' for ' + healed + ' HP.', 'good');
    sfx.heal();
    refresh();
    setTimeout(() => { state.busy = false; advance(); }, 550);
    state.busy = true;
    return true;
  }
  return false;
}

function activateTile(x, y) {
  if (state.phase === 'title') { ui.hideOverlay(); beginPlay(); return; }
  if (state.phase !== 'play' || state.busy || state.winner) return;
  const unit = currentUnit(state);
  if (!unit || unit.side !== 'player') return;
  state.cursor = { x, y };
  const clicked = unitAt(state, x, y);
  if (state.mode === 'move' && !unit.hasMoved && tryMove(unit, x, y)) return;
  if (state.mode === 'ability' && tryAbilityTile(unit, x, y)) return;
  if (clicked && clicked.side === 'enemy' && !unit.hasActed && tryStrike(unit, clicked)) return;
  if (clicked && clicked.side === 'player' && clicked !== unit && state.mode === 'ability'
      && tryAbilityTile(unit, x, y)) return;
  refresh();
}

function tileFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((event.clientX - rect.left) / rect.width * COLS);
  const y = Math.floor((event.clientY - rect.top) / rect.height * ROWS);
  return { x: Math.max(0, Math.min(COLS - 1, x)), y: Math.max(0, Math.min(ROWS - 1, y)) };
}

canvas.addEventListener('mousemove', event => {
  const t = tileFromEvent(event);
  if (!state.hover || state.hover.x !== t.x || state.hover.y !== t.y) {
    state.hover = t;
    state.cursor = t;
    ui.renderUnitCard(state);
    ui.renderPreview(state);
  }
});
canvas.addEventListener('click', event => {
  canvas.focus();
  const t = tileFromEvent(event);
  activateTile(t.x, t.y);
});

window.addEventListener('keydown', event => {
  const k = event.key.toLowerCase();
  if (state.phase === 'title' && (k === 'enter' || k === ' ')) { ui.hideOverlay(); beginPlay(); return; }
  if (k === 'm') { setMuted(!isMuted()); pushLog(state, isMuted() ? 'Sound off.' : 'Sound on.', ''); refresh(); return; }
  if (k === 'h') { showTitle(); return; }
  if (state.phase !== 'play' || state.busy) return;
  const moves = { arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
    arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1] };
  if (moves[k]) {
    event.preventDefault();
    state.cursor.x = Math.max(0, Math.min(COLS - 1, state.cursor.x + moves[k][0]));
    state.cursor.y = Math.max(0, Math.min(ROWS - 1, state.cursor.y + moves[k][1]));
    state.hover = { ...state.cursor };
    ui.renderUnitCard(state); ui.renderPreview(state);
  } else if (k === 'enter') activateTile(state.cursor.x, state.cursor.y);
  else if (k === '1') handlers.setMode('attack');
  else if (k === '2') handlers.setMode('ability');
  else if (k === ' ') { event.preventDefault(); handlers.wait(); }
  else if (k === 'escape') { state.mode = currentUnit(state)?.hasMoved ? 'attack' : 'move'; refresh(); }
  else if (k === 'tab') {
    event.preventDefault();
    const unit = currentUnit(state);
    if (unit) { state.cursor = { x: unit.x, y: unit.y }; state.hover = { ...state.cursor }; refresh(); }
  }
});

// Fixed-step effect ticking; the board itself is turn-based and static.
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  tickEffects(state, dt);
  drawBoard(ctx, state, now);
  requestAnimationFrame(frame);
}

const shot = params.get('shot');
if (shot) {
  applyShot(shot, { state, startBattle, beginPlay, refresh, showTitle, finishBattle,
    setState: s => { state = s; }, getState: () => state, mulberry32, seed });
} else {
  showTitle();
}
refresh();
requestAnimationFrame(frame);

export { mulberry32, TILE };
