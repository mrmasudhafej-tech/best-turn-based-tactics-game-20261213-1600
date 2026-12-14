// Static game data for Cinderline Tactics: terrain, unit classes and the three campaign maps.
// Everything the rules and the renderer need to agree on lives here and nowhere else.

export const COLS = 12;
export const ROWS = 9;
export const TILE = 68;

export const TERRAIN = {
  '.': { name: 'Ashen grass', cost: 1, cover: 0, def: 0, pass: true, color: '#5d7a3d', dark: '#4c6631' },
  'r': { name: 'Old road', cost: 1, cover: 0, def: 0, pass: true, color: '#9a8258', dark: '#85704a' },
  'F': { name: 'Cinder pines', cost: 2, cover: 20, def: 2, pass: true, color: '#3e5c33', dark: '#30492a' },
  'H': { name: 'Ember hill', cost: 2, cover: 10, def: 1, pass: true, high: true, color: '#8a7a4a', dark: '#74653c' },
  '#': { name: 'Broken fort', cost: 2, cover: 30, def: 3, pass: true, color: '#7d7468', dark: '#655d52' },
  '=': { name: 'Stone bridge', cost: 1, cover: 0, def: 0, pass: true, color: '#8d8578', dark: '#766f62' },
  '~': { name: 'Ashen river', cost: 99, cover: 0, def: 0, pass: false, color: '#2e6b8a', dark: '#265a75' },
  'X': { name: 'Basalt crag', cost: 99, cover: 0, def: 0, pass: false, color: '#4a423c', dark: '#3a342f' },
};

// Each class: silhouette key for the renderer, move points, weapon range band,
// attack/defence/speed, and one signature ability with a cooldown in rounds.
export const CLASSES = {
  lancer: { label: 'Lancer', glyph: 'L', hp: 30, move: 5, range: [1, 1], atk: 11, def: 4, spd: 7,
    ability: { id: 'charge', name: 'Cinder Charge', cd: 2, text: 'Strike for +5 damage if you moved 3+ tiles this turn.' },
    flavour: 'A pike, a banner, and a grudge against the far bank.' },
  archer: { label: 'Archer', glyph: 'A', hp: 22, move: 4, range: [2, 3], atk: 10, def: 2, spd: 8,
    ability: { id: 'pierce', name: 'Piercing Shot', cd: 2, text: 'Ignore all cover and terrain defence. Range 2–4.' },
    flavour: 'Counts heartbeats between the pines. Never wastes one.' },
  mage: { label: 'Embermage', glyph: 'M', hp: 20, move: 4, range: [1, 2], atk: 12, def: 1, spd: 5,
    ability: { id: 'burst', name: 'Emberburst', cd: 3, text: 'Blast a 3×3 area at range 2–3. Friend and foe alike.' },
    flavour: 'Carries the last coal of the old forge in a brass cage.' },
  cleric: { label: 'Dawn Cleric', glyph: 'C', hp: 24, move: 4, range: [1, 2], atk: 8, def: 3, spd: 6,
    ability: { id: 'mend', name: 'Mend', cd: 2, text: 'Restore 12 HP to an ally within 3 tiles (or yourself).' },
    flavour: 'Prays at first light, bandages by second, fights by third.' },
  scout: { label: 'Scout', glyph: 'S', hp: 23, move: 6, range: [1, 2], atk: 9, def: 2, spd: 10,
    ability: { id: 'smoke', name: 'Ash Veil', cd: 3, text: 'You and adjacent allies gain +35 cover until your next turn.' },
    flavour: 'Crossed the ford at night. Came back with the enemy\u2019s map.' },
  brute: { label: 'Ash Brute', glyph: 'B', hp: 34, move: 4, range: [1, 1], atk: 12, def: 3, spd: 4,
    ability: { id: 'slam', name: 'Crag Slam', cd: 3, text: 'A crushing blow for +4 damage.' },
    flavour: 'The far bank sends its biggest argument first.' },
  stinger: { label: 'Stinger', glyph: 'T', hp: 21, move: 5, range: [2, 3], atk: 9, def: 1, spd: 9,
    ability: { id: 'venom', name: 'Venom Barb', cd: 2, text: 'Poison the target: 3 damage at each round\u2019s start.' },
    flavour: 'Darts dipped in river-asp venom. The river provides.' },
  hexer: { label: 'Hexer', glyph: 'H', hp: 20, move: 4, range: [1, 3], atk: 11, def: 1, spd: 6,
    ability: { id: 'curse', name: 'Wither', cd: 3, text: 'Curse a foe: −4 attack until your next turn.' },
    flavour: 'Whispers names backwards until they stop answering.' },
  warden: { label: 'Ford Warden', glyph: 'W', hp: 38, move: 3, range: [1, 1], atk: 10, def: 6, spd: 3,
    ability: { id: 'bulwark', name: 'Bulwark', cd: 3, text: 'Gain +4 defence until your next turn.' },
    flavour: 'Has held this bridge for thirty years. Intends thirty more.' },
};

// The campaign: three maps, each with its own terrain puzzle. Coordinates are [x, y].
export const MAPS = [
  {
    name: 'Map 1 · The Ashen Ford',
    mission: 'Cross the river and break the ford guard before the mist lifts.',
    objective: 'Defeat every enemy. The bridge is the only crossing — pines and the broken fort give cover.',
    rows: [
      '..F....~~.F.',
      '.F..H..~~...',
      '....F..~~H..',
      '..rr...==.#.',
      '.F.rr..==...',
      '....rr.~~.F.',
      '..H....~~...',
      '.F...F.~~.H.',
      '....F..~~..F',
    ],
    player: [
      ['scout', 'Wren', 1, 3], ['lancer', 'Bram', 1, 4], ['archer', 'Sella', 0, 4],
      ['cleric', 'Odile', 0, 5], ['mage', 'Casimir', 1, 5],
    ],
    enemy: [
      ['stinger', 'Vex', 9, 2], ['brute', 'Gorath', 9, 3], ['warden', 'Marda', 8, 4],
      ['hexer', 'Ilsa', 10, 4], ['brute', 'Tusk', 9, 5], ['stinger', 'Nix', 10, 6],
    ],
  },
  {
    name: 'Map 2 · Pines of the Toll',
    mission: 'The toll-keepers ambush from the pines. Flush them out.',
    objective: 'Defeat every enemy. Hills extend ranged weapons by 1 — take the high ground first.',
    rows: [
      'F.F...H..F.F',
      '.F..F....F..',
      '..H..##..H..',
      'F....##....F',
      '..rr....rr..',
      '.F..F..F..F.',
      '....H..H....',
      '.F....F...F.',
      'F..H....H..F',
    ],
    player: [
      ['scout', 'Wren', 5, 8], ['lancer', 'Bram', 6, 8], ['archer', 'Sella', 4, 8],
      ['cleric', 'Odile', 7, 8], ['mage', 'Casimir', 6, 7],
    ],
    enemy: [
      ['stinger', 'Vex', 2, 2], ['hexer', 'Ilsa', 5, 1], ['warden', 'Marda', 6, 3],
      ['brute', 'Gorath', 5, 3], ['stinger', 'Nix', 9, 2], ['brute', 'Tusk', 8, 4],
      ['hexer', 'Pell', 3, 4],
    ],
  },
  {
    name: 'Map 3 · The Cinder Gate',
    mission: 'One gate, one warden-captain, and the whole far bank watching.',
    objective: 'Defeat every enemy, including Captain Marda. Crags block sight and movement alike.',
    rows: [
      '..X..##..X..',
      '.F...##...F.',
      '....X..X....',
      '.H..rrrr..H.',
      'F..r....r..F',
      '...r.##.r...',
      '.F.r.##.r.F.',
      '....rrrr....',
      '..F......F..',
    ],
    player: [
      ['scout', 'Wren', 4, 8], ['lancer', 'Bram', 5, 8], ['archer', 'Sella', 3, 8],
      ['cleric', 'Odile', 7, 8], ['mage', 'Casimir', 6, 8],
    ],
    enemy: [
      ['warden', 'Marda', 5, 1], ['brute', 'Gorath', 6, 1], ['hexer', 'Ilsa', 3, 2],
      ['stinger', 'Vex', 8, 2], ['brute', 'Tusk', 5, 4], ['stinger', 'Nix', 6, 4],
      ['hexer', 'Pell', 2, 3], ['brute', 'Harg', 9, 3],
    ],
  },
];
