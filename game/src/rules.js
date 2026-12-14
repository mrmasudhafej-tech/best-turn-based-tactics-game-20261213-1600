// Pure tactics rules: movement flood-fill, weapon ranges, line of sight,
// and the damage/hit forecast the preview panel shows before you commit.
import { COLS, ROWS, TERRAIN, CLASSES } from './data.js';

export const key = (x, y) => x + ',' + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const terrainAt = (state, x, y) => TERRAIN[state.grid[y][x]];

export function unitAt(state, x, y) {
  return state.units.find(u => u.hp > 0 && u.x === x && u.y === y) || null;
}

// Dijkstra over terrain costs. Enemies block passage; allies may be passed
// through but not stopped on. Returns a Map of "x,y" -> movement cost spent.
export function reachableTiles(state, unit) {
  const cls = CLASSES[unit.cls];
  const best = new Map([[key(unit.x, unit.y), 0]]);
  const frontier = [[0, unit.x, unit.y]];
  while (frontier.length) {
    frontier.sort((a, b) => a[0] - b[0]);
    const [cost, x, y] = frontier.shift();
    if (cost > best.get(key(x, y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inBounds(nx, ny)) continue;
      const t = terrainAt(state, nx, ny);
      if (!t.pass) continue;
      const other = unitAt(state, nx, ny);
      if (other && other.side !== unit.side) continue;
      const next = cost + t.cost;
      if (next > cls.move) continue;
      if (next < (best.get(key(nx, ny)) ?? Infinity)) {
        best.set(key(nx, ny), next);
        frontier.push([next, nx, ny]);
      }
    }
  }
  for (const [k] of [...best]) {
    const [x, y] = k.split(',').map(Number);
    const other = unitAt(state, x, y);
    if (other && other !== unit) best.delete(k);
  }
  return best;
}

// Hills stretch a ranged weapon by one tile; melee never benefits.
export function rangeBand(state, unit) {
  const [lo, hi] = CLASSES[unit.cls].range;
  const bonus = hi > 1 && terrainAt(state, unit.x, unit.y).high ? 1 : 0;
  return [lo, hi + bonus];
}

export function inRangeBand(state, unit, x, y, band = rangeBand(state, unit)) {
  const d = Math.abs(unit.x - x) + Math.abs(unit.y - y);
  return d >= band[0] && d <= band[1];
}

// Tiles a unit could strike from where it stands (red overlay).
export function attackTiles(state, unit, band = rangeBand(state, unit)) {
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++)
    if (inRangeBand(state, unit, x, y, band) && lineOfSight(state, unit.x, unit.y, x, y))
      tiles.push([x, y]);
  return tiles;
}

// Basalt crags and the fort walls block sight; pines do not (they give cover instead).
export function lineOfSight(state, x0, y0, x1, y1) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2;
  for (let i = 1; i < steps; i++) {
    const x = Math.round(x0 + (x1 - x0) * i / steps);
    const y = Math.round(y0 + (y1 - y0) * i / steps);
    if (x === x1 && y === y1) continue;
    const ch = state.grid[y][x];
    if (ch === 'X') return false;
  }
  return true;
}

// The full forecast: damage, hit chance, and plain-language reasons for both,
// so a miss never feels arbitrary and cover is worth planning around.
export function forecast(state, attacker, defender, opts = {}) {
  const aCls = CLASSES[attacker.cls];
  const dTerr = terrainAt(state, defender.x, defender.y);
  const aTerr = terrainAt(state, attacker.x, attacker.y);
  const reasons = [];
  let atk = aCls.atk + (attacker.cursed ? -4 : 0) + (opts.bonusAtk || 0);
  if (attacker.cursed) reasons.push('Wither curse −4 ATK');
  if (opts.bonusAtk) reasons.push(opts.bonusWhy || ('ability +' + opts.bonusAtk + ' ATK'));
  let def = CLASSES[defender.cls].def + (defender.bulwark ? 4 : 0);
  if (defender.bulwark) reasons.push('Bulwark +4 DEF');
  let cover = 0;
  if (!opts.ignoreCover) {
    def += dTerr.def;
    cover = dTerr.cover + (defender.veiled ? 35 : 0);
    if (dTerr.def) reasons.push(dTerr.name + ' +' + dTerr.def + ' DEF, ' + dTerr.cover + '% cover');
    if (defender.veiled) reasons.push('Ash Veil +35% cover');
  } else {
    reasons.push('Piercing: cover ignored');
  }
  let hit = 92 - cover;
  if (aTerr.high && aCls.range[1] > 1) { hit += 10; reasons.push('High ground +10% hit'); }
  const d = dist(attacker, defender);
  if (d >= 3) { hit -= (d - 2) * 6; reasons.push('Long shot −' + (d - 2) * 6 + '% hit'); }
  hit = Math.max(15, Math.min(100, hit));
  const damage = Math.max(1, atk - def);
  return { damage, hit, atk, def, reasons, kills: damage >= defender.hp };
}

// Can this unit still act on the target with the chosen mode?
export function targetable(state, unit, target, mode) {
  if (!target || target.hp <= 0) return false;
  if (mode === 'mend') return target.side === unit.side && dist(unit, target) <= 3;
  if (target.side === unit.side) return false;
  const band = mode === 'pierce' ? [2, 4] : rangeBand(state, unit);
  return inRangeBand(state, unit, target.x, target.y, band)
    && lineOfSight(state, unit.x, unit.y, target.x, target.y);
}

export function living(state, side) {
  return state.units.filter(u => u.hp > 0 && (!side || u.side === side));
}
