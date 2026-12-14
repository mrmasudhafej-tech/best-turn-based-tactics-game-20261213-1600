// Enemy brain: scores every reachable tile by what it could strike from there,
// cover it would gain, and distance closed — then uses abilities when they pay.
import { CLASSES, TERRAIN } from './data.js';
import { reachableTiles, forecast, targetable, dist, terrainAt, living } from './rules.js';
import { strike, hurt, pushLog, addFloat, burst } from './state.js';

function bestTargetFrom(state, unit, x, y, mode = 'attack') {
  const ghost = { ...unit, x, y };
  let best = null;
  for (const foe of living(state, 'player')) {
    if (!targetable(state, ghost, foe, mode)) continue;
    const f = forecast(state, ghost, foe, mode === 'pierce' ? { ignoreCover: true } : {});
    const score = f.damage * f.hit / 100 + (f.kills ? 40 : 0) + (foe.maxHp - foe.hp) * 0.15;
    if (!best || score > best.score) best = { foe, score, forecast: f };
  }
  return best;
}

export function planEnemyTurn(state, unit) {
  const tiles = reachableTiles(state, unit);
  const foes = living(state, 'player');
  let best = null;
  for (const [k, cost] of tiles) {
    const [x, y] = k.split(',').map(Number);
    const shot = bestTargetFrom(state, unit, x, y);
    const terr = terrainAt(state, x, y);
    const nearest = Math.min(...foes.map(f => Math.abs(f.x - x) + Math.abs(f.y - y)));
    let score = -nearest * 2.2 + terr.cover * 0.08 + terr.def * 1.4 - cost * 0.15;
    if (shot) score += 30 + shot.score;
    // Ranged units dislike standing next to a lancer; brutes love it.
    const adjacentFoes = foes.filter(f => Math.abs(f.x - x) + Math.abs(f.y - y) === 1).length;
    if (CLASSES[unit.cls].range[1] > 1) score -= adjacentFoes * 7;
    else score += adjacentFoes * 3;
    if (!best || score > best.score) best = { x, y, score, shot };
  }
  return best;
}

// Executes one full enemy activation. Returns narration lines via the log.
export function runEnemyTurn(state, unit) {
  const plan = planEnemyTurn(state, unit);
  const from = { x: unit.x, y: unit.y };
  unit.x = plan.x; unit.y = plan.y;
  unit.movedTiles = Math.abs(plan.x - from.x) + Math.abs(plan.y - from.y);
  unit.hasMoved = true;
  const ability = CLASSES[unit.cls].ability;
  const canAbility = unit.cooldown === 0;

  if (canAbility && ability.id === 'bulwark' && unit.hp < unit.maxHp * 0.65) {
    unit.bulwark = true; unit.cooldown = ability.cd; unit.hasActed = true;
    addFloat(state, unit.x, unit.y, 'BULWARK', '#ffd98a');
    pushLog(state, unit.name + ' braces behind her shield (Bulwark +4 DEF).', '');
    return;
  }
  if (canAbility && ability.id === 'curse') {
    const target = living(state, 'player')
      .filter(f => dist(unit, f) <= 3 && !f.cursed)
      .sort((a, b) => CLASSES[b.cls].atk - CLASSES[a.cls].atk)[0];
    if (target && !plan.shot) {
      target.cursed = true; unit.cooldown = ability.cd; unit.hasActed = true;
      addFloat(state, target.x, target.y, 'WITHERED', '#c9a8ff');
      pushLog(state, unit.name + ' withers ' + target.name + ' (−4 ATK).', 'hurt');
      return;
    }
  }
  const shot = bestTargetFrom(state, unit, unit.x, unit.y);
  if (!shot) {
    unit.hasActed = true;
    pushLog(state, unit.name + ' advances through the ' + terrainAt(state, unit.x, unit.y).name.toLowerCase() + '.', '');
    return;
  }
  if (canAbility && ability.id === 'slam') {
    unit.cooldown = ability.cd;
    strike(state, unit, shot.foe, { bonusAtk: 4, bonusWhy: 'Crag Slam +4 ATK' });
  } else if (canAbility && ability.id === 'venom' && !shot.foe.poisoned) {
    unit.cooldown = ability.cd;
    const r = strike(state, unit, shot.foe);
    if (r.hit && shot.foe.hp > 0) {
      shot.foe.poisoned = true;
      addFloat(state, shot.foe.x, shot.foe.y, 'POISONED', '#a8e68a');
      pushLog(state, shot.foe.name + ' is poisoned — 3 damage each round.', 'hurt');
    }
  } else {
    strike(state, unit, shot.foe);
  }
}

export { TERRAIN, hurt, burst };
