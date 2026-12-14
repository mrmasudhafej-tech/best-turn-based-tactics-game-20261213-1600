// Canvas renderer: terrain with texture, readable move/attack overlays that
// never hide the board, and a distinct silhouette per unit class.
import { COLS, ROWS, TILE, TERRAIN, CLASSES } from './data.js';
import { reachableTiles, attackTiles, key, terrainAt } from './rules.js';
import { currentUnit } from './state.js';

const SIDE = {
  player: { body: '#1f6f8f', trim: '#57c7e8', dark: '#14495f' },
  enemy: { body: '#8f2f26', trim: '#ff6b5e', dark: '#5c1d17' },
};

// Deterministic per-tile decoration so the board never shimmers between frames.
function tileHash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 974711) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

export function drawBoard(ctx, state, time) {
  ctx.save();
  if (state.shake > 0.2) ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTerrain(ctx, state, x, y, time);
  drawOverlays(ctx, state, time);
  const units = [...state.units].filter(u => u.hp > 0).sort((a, b) => a.y - b.y);
  for (const u of units) drawUnit(ctx, state, u, time);
  drawCursor(ctx, state, time);
  drawParticles(ctx, state);
  drawFloats(ctx, state);
  ctx.restore();
}

function drawTerrain(ctx, state, x, y, time) {
  const ch = state.grid[y][x];
  const t = TERRAIN[ch];
  const px = x * TILE, py = y * TILE;
  ctx.fillStyle = (x + y) % 2 ? t.color : t.dark;
  ctx.fillRect(px, py, TILE, TILE);
  // Speckle texture, fixed per tile.
  ctx.fillStyle = 'rgba(0,0,0,0.13)';
  for (let i = 0; i < 5; i++) {
    const sx = px + 6 + tileHash(x, y, i) * (TILE - 12);
    const sy = py + 6 + tileHash(x, y, i + 9) * (TILE - 12);
    ctx.fillRect(sx, sy, 3, 3);
  }
  ctx.strokeStyle = 'rgba(20,14,8,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);

  if (ch === 'F') drawPines(ctx, px, py, x, y);
  else if (ch === 'H') drawHill(ctx, px, py);
  else if (ch === '~') drawRiver(ctx, px, py, x, y, time);
  else if (ch === '=') drawBridge(ctx, px, py);
  else if (ch === '#') drawFort(ctx, px, py);
  else if (ch === 'X') drawCrag(ctx, px, py, x, y);
  else if (ch === 'r') drawRoad(ctx, px, py, x, y);
}

function drawPines(ctx, px, py, x, y) {
  const spots = [[0.28, 0.62], [0.55, 0.4], [0.76, 0.66]];
  for (const [fx, fy] of spots) {
    const cx = px + fx * TILE, base = py + fy * TILE + 14, h = 34 + tileHash(x, y, fx * 10) * 8;
    ctx.fillStyle = '#4a3421';
    ctx.fillRect(cx - 2, base - 6, 4, 8);
    for (let tier = 0; tier < 3; tier++) {
      const w = 15 - tier * 4, ty = base - 6 - tier * (h / 3.4);
      ctx.fillStyle = ['#24401f', '#2c4f26', '#376331'][tier];
      ctx.beginPath();
      ctx.moveTo(cx - w, ty); ctx.lineTo(cx + w, ty); ctx.lineTo(cx, ty - h / 2.6);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawHill(ctx, px, py) {
  ctx.fillStyle = '#9a874f';
  ctx.beginPath();
  ctx.moveTo(px + 6, py + TILE - 10);
  ctx.quadraticCurveTo(px + TILE / 2, py + 4, px + TILE - 6, py + TILE - 10);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(70,55,25,0.55)'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px + 16, py + TILE - 16);
  ctx.quadraticCurveTo(px + TILE / 2, py + 16, px + TILE - 16, py + TILE - 16);
  ctx.stroke();
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 13px Georgia'; ctx.textAlign = 'center';
  ctx.fillText('▲', px + TILE / 2, py + 24);
}

function drawRiver(ctx, px, py, x, y, time) {
  const grad = ctx.createLinearGradient(px, py, px + TILE, py);
  grad.addColorStop(0, '#2e6b8a'); grad.addColorStop(0.5, '#3a84a8'); grad.addColorStop(1, '#2e6b8a');
  ctx.fillStyle = grad;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = 'rgba(190,235,255,0.55)'; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const wy = py + 14 + i * 20 + Math.sin(time / 700 + x + i) * 2;
    ctx.beginPath();
    ctx.moveTo(px + 8 + tileHash(x, y, i) * 14, wy);
    ctx.quadraticCurveTo(px + TILE / 2, wy - 5, px + TILE - 10, wy);
    ctx.stroke();
  }
}

function drawBridge(ctx, px, py) {
  ctx.fillStyle = '#6e6252';
  ctx.fillRect(px, py + 8, TILE, TILE - 16);
  ctx.fillStyle = '#8d8578';
  for (let i = 0; i < 4; i++) ctx.fillRect(px + 3 + i * 17, py + 12, 13, TILE - 24);
  ctx.fillStyle = '#574c3e';
  ctx.fillRect(px, py + 6, TILE, 5);
  ctx.fillRect(px, py + TILE - 11, TILE, 5);
}

function drawFort(ctx, px, py) {
  ctx.fillStyle = '#6a6156';
  ctx.fillRect(px + 5, py + 16, TILE - 10, TILE - 22);
  ctx.fillStyle = '#7d7468';
  for (let i = 0; i < 4; i++) ctx.fillRect(px + 7 + i * 15, py + 7, 10, 12);
  ctx.strokeStyle = 'rgba(30,25,20,0.5)'; ctx.lineWidth = 1.5;
  ctx.strokeRect(px + 5, py + 16, TILE - 10, TILE - 22);
  ctx.beginPath();
  ctx.moveTo(px + 5, py + 34); ctx.lineTo(px + TILE - 5, py + 34);
  ctx.moveTo(px + TILE / 2, py + 16); ctx.lineTo(px + TILE / 2, py + TILE - 6);
  ctx.stroke();
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 12px Georgia'; ctx.textAlign = 'center';
  ctx.fillText('⛨', px + TILE / 2, py + TILE - 12);
}

function drawCrag(ctx, px, py, x, y) {
  ctx.fillStyle = '#554c45';
  ctx.beginPath();
  ctx.moveTo(px + 6, py + TILE - 6);
  ctx.lineTo(px + 22, py + 14 + tileHash(x, y) * 8);
  ctx.lineTo(px + 38, py + TILE - 18);
  ctx.lineTo(px + 50, py + 10);
  ctx.lineTo(px + TILE - 5, py + TILE - 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,235,200,0.28)';
  ctx.beginPath();
  ctx.moveTo(px + 50, py + 10); ctx.lineTo(px + 58, py + 26); ctx.lineTo(px + 46, py + 28);
  ctx.closePath(); ctx.fill();
}

function drawRoad(ctx, px, py, x, y) {
  ctx.fillStyle = 'rgba(60,45,28,0.35)';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.ellipse(px + 12 + tileHash(x, y, i + 3) * 44, py + 12 + tileHash(x, y, i + 6) * 44, 6, 4, 0, 0, 7);
    ctx.fill();
  }
}

// Blue = can move there, red outline = can strike there, gold = ability area.
// Outlines and corner ticks keep terrain and units visible underneath.
function drawOverlays(ctx, state, time) {
  const unit = currentUnit(state);
  if (!unit || state.phase !== 'play' || state.winner) return;
  const pulse = 0.16 + Math.sin(time / 260) * 0.05;
  if (unit.side === 'player' && !unit.hasMoved && state.mode === 'move') {
    for (const [k] of reachableTiles(state, unit)) {
      const [x, y] = k.split(',').map(Number);
      if (x === unit.x && y === unit.y) continue;
      ctx.fillStyle = 'rgba(87,199,232,' + pulse + ')';
      ctx.fillRect(x * TILE + 2, y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(160,230,255,0.75)'; ctx.lineWidth = 2;
      cornerTicks(ctx, x * TILE + 4, y * TILE + 4, TILE - 8);
    }
  }
  if (unit.side === 'player' && !unit.hasActed && (state.mode === 'attack' || state.mode === 'ability')) {
    const band = state.mode === 'ability' && CLASSES[unit.cls].ability.id === 'pierce' ? [2, 4]
      : state.mode === 'ability' && CLASSES[unit.cls].ability.id === 'burst' ? [2, 3]
      : state.mode === 'ability' && CLASSES[unit.cls].ability.id === 'mend' ? [0, 3]
      : undefined;
    const gold = state.mode === 'ability';
    for (const [x, y] of attackTiles(state, unit, band)) {
      ctx.fillStyle = gold ? 'rgba(255,180,94,0.30)' : 'rgba(255,90,70,0.30)';
      ctx.fillRect(x * TILE + 2, y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = gold ? 'rgba(255,217,138,0.9)' : 'rgba(255,130,110,0.9)';
      ctx.lineWidth = 2;
      cornerTicks(ctx, x * TILE + 4, y * TILE + 4, TILE - 8);
    }
  }
  // Threat preview: hovering an enemy paints where it could reach next.
  if (state.hover) {
    const foe = state.units.find(u => u.hp > 0 && u.x === state.hover.x && u.y === state.hover.y && u.side === 'enemy');
    if (foe && foe !== unit) {
      for (const [k] of reachableTiles(state, foe)) {
        const [x, y] = k.split(',').map(Number);
        ctx.fillStyle = 'rgba(255,107,94,0.10)';
        ctx.fillRect(x * TILE + 3, y * TILE + 3, TILE - 6, TILE - 6);
      }
    }
  }
}

function cornerTicks(ctx, px, py, size) {
  const t = 11;
  ctx.beginPath();
  for (const [cx, cy, dx, dy] of [[px, py, 1, 1], [px + size, py, -1, 1], [px, py + size, 1, -1], [px + size, py + size, -1, -1]]) {
    ctx.moveTo(cx + dx * t, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * t);
  }
  ctx.stroke();
}

function drawCursor(ctx, state, time) {
  if (state.phase !== 'play') return;
  const { x, y } = state.cursor;
  ctx.strokeStyle = '#ffe9c4';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 5]);
  ctx.lineDashOffset = -time / 40;
  ctx.strokeRect(x * TILE + 3, y * TILE + 3, TILE - 6, TILE - 6);
  ctx.setLineDash([]);
}

function drawUnit(ctx, state, u, time) {
  const cx = u.x * TILE + TILE / 2;
  const bob = Math.sin(time / 480 + u.id * 1.7) * 1.6;
  const cy = u.y * TILE + TILE / 2 + bob;
  const side = SIDE[u.side];
  const active = currentUnit(state) === u && state.phase === 'play';
  // Ground shadow + side ring.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, u.y * TILE + TILE - 9, 21, 6, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = active ? '#ffd98a' : side.trim;
  ctx.lineWidth = active ? 4 : 2.5;
  ctx.beginPath(); ctx.ellipse(cx, u.y * TILE + TILE - 9, 23, 7.5, 0, 0, 7); ctx.stroke();
  if (active) {
    ctx.fillStyle = '#ffd98a';
    const ay = u.y * TILE + 2 + Math.sin(time / 200) * 2;
    ctx.beginPath();
    ctx.moveTo(cx - 8, ay); ctx.lineTo(cx + 8, ay); ctx.lineTo(cx, ay + 10);
    ctx.closePath(); ctx.fill();
  }
  drawSilhouette(ctx, u, cx, cy, side);
  if (u.flash > 0) {
    ctx.fillStyle = 'rgba(255,240,220,' + (u.flash * 0.55) + ')';
    ctx.beginPath(); ctx.arc(cx, cy - 4, 24, 0, 7); ctx.fill();
  }
  // Name + HP bar: readable at contact-sheet size.
  ctx.font = 'bold 12.5px Georgia'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10,8,6,0.72)';
  const label = u.name;
  const w = ctx.measureText(label).width + 10;
  ctx.fillRect(cx - w / 2, u.y * TILE + TILE - 24, w, 15);
  ctx.fillStyle = u.side === 'player' ? '#c9f0ff' : '#ffc9c0';
  ctx.fillText(label, cx, u.y * TILE + TILE - 12.5);
  const frac = u.hp / u.maxHp;
  ctx.fillStyle = 'rgba(10,8,6,0.8)';
  ctx.fillRect(cx - 22, u.y * TILE + 5, 44, 7);
  ctx.fillStyle = frac > 0.5 ? '#7ed957' : frac > 0.25 ? '#ffb45e' : '#ff6b5e';
  ctx.fillRect(cx - 21, u.y * TILE + 6, 42 * frac, 5);
  ctx.font = 'bold 10.5px Georgia'; ctx.fillStyle = '#fff3da';
  ctx.fillText(u.hp + '', cx, u.y * TILE + 4);
  const badges = [];
  if (u.poisoned) badges.push(['☠', '#a8e68a']);
  if (u.cursed) badges.push(['✦', '#c9a8ff']);
  if (u.veiled) badges.push(['≋', '#cfe8ff']);
  if (u.bulwark) badges.push(['⛨', '#ffd98a']);
  badges.forEach(([g, c], i) => {
    ctx.font = 'bold 14px Georgia'; ctx.fillStyle = c;
    ctx.fillText(g, cx + 24, u.y * TILE + 22 + i * 15);
  });
  if (u.hasActed && u.side === 'player' && state.phase === 'play') {
    ctx.fillStyle = 'rgba(16,12,9,0.45)';
    ctx.beginPath(); ctx.arc(cx, cy - 4, 23, 0, 7); ctx.fill();
  }
}

// One readable silhouette per class: pike, bow, orb-staff, sun-cross,
// twin daggers, horns, sting-tail, hex hood, tower shield.
function drawSilhouette(ctx, u, cx, cy, side) {
  ctx.lineCap = 'round';
  // Cloak / body
  ctx.fillStyle = side.body;
  ctx.beginPath();
  ctx.moveTo(cx - 15, cy + 20);
  ctx.quadraticCurveTo(cx - 17, cy - 8, cx - 7, cy - 16);
  ctx.lineTo(cx + 7, cy - 16);
  ctx.quadraticCurveTo(cx + 17, cy - 8, cx + 15, cy + 20);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = side.dark; ctx.lineWidth = 2; ctx.stroke();
  // Head
  ctx.fillStyle = '#e8c39a';
  ctx.beginPath(); ctx.arc(cx, cy - 20, 8.5, 0, 7); ctx.fill();
  ctx.strokeStyle = side.dark; ctx.stroke();
  ctx.strokeStyle = side.trim; ctx.fillStyle = side.trim; ctx.lineWidth = 3;
  const k = u.cls;
  if (k === 'lancer' || k === 'brute') {
    ctx.strokeStyle = '#d8c39a'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(cx + 14, cy + 20); ctx.lineTo(cx + 20, cy - 34); ctx.stroke();
    ctx.fillStyle = '#e8e2d4';
    ctx.beginPath();
    ctx.moveTo(cx + 20, cy - 42); ctx.lineTo(cx + 15, cy - 30); ctx.lineTo(cx + 25, cy - 30);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = side.trim;
    ctx.beginPath();
    ctx.moveTo(cx + 19, cy - 30); ctx.lineTo(cx + 4, cy - 24); ctx.lineTo(cx + 18, cy - 18);
    ctx.closePath(); ctx.fill();
    if (k === 'brute') { // horns
      ctx.strokeStyle = '#e8e2d4'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx - 7, cy - 26); ctx.quadraticCurveTo(cx - 16, cy - 32, cx - 15, cy - 22); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + 7, cy - 26); ctx.quadraticCurveTo(cx + 16, cy - 32, cx + 15, cy - 22); ctx.stroke();
    }
  } else if (k === 'archer' || k === 'stinger') {
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(cx + 13, cy - 6, 19, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = '#f2e7d5'; ctx.lineWidth = 1.4;
    const bx = cx + 13 + Math.cos(1.25) * 19, by = 19 * Math.sin(1.25);
    ctx.beginPath(); ctx.moveTo(bx, cy - 6 - by); ctx.lineTo(bx, cy - 6 + by); ctx.stroke();
    ctx.strokeStyle = '#d8c39a'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(cx - 2, cy - 6); ctx.lineTo(cx + 24, cy - 6); ctx.stroke();
    ctx.fillStyle = side.trim;
    ctx.beginPath(); ctx.moveTo(cx - 9, cy - 27); ctx.lineTo(cx + 9, cy - 27); ctx.lineTo(cx, cy - 35);
    ctx.closePath(); ctx.fill();
  } else if (k === 'mage' || k === 'hexer') {
    ctx.strokeStyle = '#6e4a26'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(cx + 15, cy + 20); ctx.lineTo(cx + 17, cy - 26); ctx.stroke();
    const glow = ctx.createRadialGradient(cx + 17, cy - 32, 1, cx + 17, cy - 32, 13);
    glow.addColorStop(0, k === 'mage' ? '#ffd98a' : '#c9a8ff');
    glow.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(cx + 17, cy - 32, 13, 0, 7); ctx.fill();
    ctx.fillStyle = k === 'mage' ? '#ff9a3c' : '#9a6bff';
    ctx.beginPath(); ctx.arc(cx + 17, cy - 32, 6, 0, 7); ctx.fill();
    ctx.fillStyle = side.dark; // pointed hat / hood
    ctx.beginPath();
    ctx.moveTo(cx - 11, cy - 25); ctx.lineTo(cx + 11, cy - 25); ctx.lineTo(cx + 3, cy - 44);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = side.trim; ctx.fillRect(cx - 12, cy - 27, 24, 3.5);
  } else if (k === 'cleric') {
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.arc(cx + 16, cy - 24, 9, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff3da'; ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(cx + 16 + Math.cos(a) * 11, cy - 24 + Math.sin(a) * 11);
      ctx.lineTo(cx + 16 + Math.cos(a) * 15, cy - 24 + Math.sin(a) * 15);
      ctx.stroke();
    }
    ctx.fillStyle = '#fff3da';
    ctx.fillRect(cx - 2.5, cy - 12, 5, 20);
    ctx.fillRect(cx - 8, cy - 6, 16, 5);
  } else if (k === 'scout') {
    ctx.strokeStyle = '#e8e2d4'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx - 14, cy + 8); ctx.lineTo(cx - 24, cy - 8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + 14, cy + 8); ctx.lineTo(cx + 24, cy - 8); ctx.stroke();
    ctx.fillStyle = side.dark;
    ctx.beginPath(); ctx.arc(cx, cy - 21, 10, Math.PI, 0); ctx.fill();
    ctx.fillStyle = side.trim; ctx.fillRect(cx - 10, cy - 23, 20, 3.5);
  } else if (k === 'warden') {
    ctx.fillStyle = side.dark;
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy - 18); ctx.lineTo(cx + 14, cy - 18); ctx.lineTo(cx + 14, cy + 8);
    ctx.quadraticCurveTo(cx, cy + 24, cx - 14, cy + 8);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = side.trim; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = side.trim;
    ctx.beginPath(); ctx.arc(cx, cy - 2, 6, 0, 7); ctx.fill();
    ctx.fillRect(cx - 2, cy - 18, 4, 30);
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x * TILE, p.y * TILE, 3.2, 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloats(ctx, state) {
  ctx.textAlign = 'center';
  for (const f of state.floats) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.15);
    ctx.font = 'bold 21px Georgia';
    ctx.strokeStyle = 'rgba(10,8,6,0.85)'; ctx.lineWidth = 4;
    const px = f.x * TILE + TILE / 2, py = f.y * TILE + 16 - f.t * 34;
    ctx.strokeText(f.text, px, py);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, px, py);
  }
  ctx.globalAlpha = 1;
}

export function tickEffects(state, dt) {
  state.shake = Math.max(0, state.shake - dt * 14);
  for (const u of state.units) u.flash = Math.max(0, u.flash - dt * 3.2);
  state.floats = state.floats.filter(f => (f.t += dt) < 1.15);
  state.particles = state.particles.filter(p => {
    p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 3.4 * dt;
    return p.t < p.life;
  });
}

export { key, terrainAt };
