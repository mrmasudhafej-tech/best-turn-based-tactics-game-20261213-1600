// Screenshot staging: ?shot=cover|preview|ability|victory&seed=1 builds a
// fixed mid-battle moment through the game's own state, so screenshots are
// real renders of real positions — never edited or composited.
import { pushLog } from './state.js';
import * as ui from './ui.js';

function place(state, name, x, y, hp) {
  const u = state.units.find(v => v.name === name);
  u.x = x; u.y = y;
  if (hp !== undefined) u.hp = hp;
  return u;
}

function setQueue(state, firstName) {
  const first = state.units.find(u => u.name === firstName);
  const rest = state.queue.filter(id => id !== first.id);
  state.queue = [first.id, ...rest];
  state.turnIndex = 0;
  first.hasMoved = false; first.hasActed = false; first.movedTiles = 0;
  return first;
}

// A believable round-2 clash at the bridge: both lines bloodied, cover in play.
function stageClash(state) {
  state.phase = 'play';
  state.round = 2;
  place(state, 'Wren', 5, 3, 19);
  place(state, 'Bram', 6, 4, 24);
  place(state, 'Sella', 4, 2, 22);
  place(state, 'Odile', 4, 5, 21);
  place(state, 'Casimir', 5, 5, 17);
  place(state, 'Vex', 9, 2, 15);
  place(state, 'Gorath', 8, 3, 26);
  place(state, 'Marda', 8, 4, 31);
  place(state, 'Ilsa', 10, 4, 20);
  place(state, 'Tusk', 8, 5, 29);
  place(state, 'Nix', 9, 6, 12);
  state.log = [];
  pushLog(state, '— Round 2 —', '');
  pushLog(state, 'Sella hits Vex for 6 (10 ATK − 4 DEF).', 'hit');
  pushLog(state, 'Vex strikes at Wren — missed (rolled 74 vs 72% to hit; Cinder pines +2 DEF, 20% cover).', '');
  pushLog(state, 'Gorath hits Bram for 7 (12 ATK − 5 DEF).', 'hurt');
  pushLog(state, 'Odile mends Bram for 9 HP.', 'good');
}

export function applyShot(name, api) {
  api.startBattle(0, 'play');
  const state = api.getState();
  stageClash(state);

  if (name === 'cover') {
    const wren = setQueue(state, 'Wren');
    state.mode = 'move';
    state.cursor = { x: wren.x, y: wren.y };
    state.hover = { x: wren.x, y: wren.y };
    ui.hideBanner();
  } else if (name === 'preview') {
    // Sella on the hilltop, Vex sheltering in the pines: forecast explains cover.
    place(state, 'Sella', 5, 2, 22);
    place(state, 'Vex', 8, 2, 15);
    state.grid[2][8] = 'F';
    const sella = setQueue(state, 'Sella');
    sella.hasMoved = true; sella.movedTiles = 2;
    state.mode = 'attack';
    state.cursor = { x: 8, y: 2 };
    state.hover = { x: 8, y: 2 };
    ui.hideBanner();
  } else if (name === 'ability') {
    place(state, 'Casimir', 6, 4, 17);
    place(state, 'Bram', 5, 4, 24);
    const mage = setQueue(state, 'Casimir');
    mage.hasMoved = true;
    state.mode = 'ability';
    state.cursor = { x: 8, y: 4 };
    state.hover = { x: 8, y: 4 };
    ui.hideBanner();
  } else if (name === 'victory') {
    for (const u of state.units) if (u.side === 'enemy') { u.hp = 0; u.dead = true; }
    place(state, 'Bram', 8, 4, 18);
    place(state, 'Wren', 9, 3, 14);
    place(state, 'Sella', 7, 3, 22);
    state.round = 5;
    state.winner = 'player';
    state.phase = 'over';
    pushLog(state, 'Marda the Ford Warden falls!', 'good');
    api.refresh();
    api.finishBattle();
    return;
  } else {
    api.showTitle();
    return;
  }
  api.refresh();
}
