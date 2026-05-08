'use strict';

// ══════════════════════════════════════════════
//  Data
// ══════════════════════════════════════════════

const FOODS = [
  { type: 'apple',      emoji: '🍎', color: '#C1121F', bg: '#FFE8E8' },
  { type: 'orange',     emoji: '🍊', color: '#E76F51', bg: '#FFF0E5' },
  { type: 'lemon',      emoji: '🍋', color: '#C89B00', bg: '#FFFBE0' },
  { type: 'grape',      emoji: '🍇', color: '#7B2D8B', bg: '#F5E5FF' },
  { type: 'strawberry', emoji: '🍓', color: '#C1121F', bg: '#FFE5EC' },
  { type: 'carrot',     emoji: '🥕', color: '#D4620A', bg: '#FFF0E0' },
  { type: 'broccoli',   emoji: '🥦', color: '#1B7754', bg: '#E5F8EE' },
  { type: 'mushroom',   emoji: '🍄', color: '#8B5E3C', bg: '#F5EDE5' },
];

// Level config: types = food variety, setsPerType = triples of each, maxLayers = stack depth
const LEVELS = [
  { types: 3, setsPerType: 2, maxLayers: 1 },  // L1 : 18 tiles
  { types: 4, setsPerType: 2, maxLayers: 1 },  // L2 : 24 tiles
  { types: 4, setsPerType: 3, maxLayers: 2 },  // L3 : 36 tiles, stacked
  { types: 5, setsPerType: 3, maxLayers: 2 },  // L4 : 45 tiles
  { types: 6, setsPerType: 3, maxLayers: 2 },  // L5 : 54 tiles
  { types: 6, setsPerType: 4, maxLayers: 3 },  // L6 : 72 tiles, deep
  { types: 7, setsPerType: 4, maxLayers: 3 },  // L7 : 84 tiles
  { types: 8, setsPerType: 4, maxLayers: 3 },  // L8+: 96 tiles
];

const COLS        = 7;
const ROWS        = 5;
const TRAY_SLOTS  = 7;
const MATCH_COUNT = 3;

const SPEECHES = [
  'Mmm, delicious! 😋',
  'Great choice! ✨',
  'Keep it up! 🌟',
  'The bistro thanks you! 💫',
  'Yum yum! 🍽️',
  'You\'re on fire! 🔥',
  'Superb! 🎊',
];

// ══════════════════════════════════════════════
//  State
// ══════════════════════════════════════════════

const state = {
  level : 1,
  score : 0,
  tiles : [],              // board tiles
  tray  : Array(TRAY_SLOTS).fill(null), // always length TRAY_SLOTS; nulls = empty
  busy  : false,
};

// ══════════════════════════════════════════════
//  Utilities
// ══════════════════════════════════════════════

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const delay = ms => new Promise(r => setTimeout(r, ms));

// ══════════════════════════════════════════════
//  Level Generation
// ══════════════════════════════════════════════

function genLevel(num) {
  const cfg = LEVELS[Math.min(num - 1, LEVELS.length - 1)];
  const { types, setsPerType, maxLayers } = cfg;

  // Pick food types
  const foods = shuffle(FOODS).slice(0, types);

  // Build tile pool (each type appears setsPerType × MATCH_COUNT times)
  const pool = [];
  foods.forEach(f => {
    for (let i = 0; i < setsPerType * MATCH_COUNT; i++) pool.push({ ...f });
  });
  shuffle(pool); // shuffle in place (returns new array, reassign)
  const shuffledPool = shuffle(pool);

  // Build unique (gridX, gridY, layer) positions
  const positions = [];
  for (let layer = 0; layer < maxLayers; layer++) {
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        positions.push({ gridX: x, gridY: y, layer });
      }
    }
  }
  const chosen = shuffle(positions).slice(0, shuffledPool.length);

  // Assign
  const tiles = shuffledPool.map((food, i) => ({
    id     : `t${i}`,
    type   : food.type,
    emoji  : food.emoji,
    color  : food.color,
    bg     : food.bg,
    gridX  : chosen[i].gridX,
    gridY  : chosen[i].gridY,
    layer  : chosen[i].layer,
    blocked: false,
  }));

  computeBlocked(tiles);
  return tiles;
}

// Tile is blocked if another tile sits at the same (gridX, gridY) with a higher layer
function computeBlocked(tiles) {
  // Build a quick lookup: key -> max layer at that position
  const maxLayer = {};
  tiles.forEach(t => {
    const k = `${t.gridX},${t.gridY}`;
    if (maxLayer[k] === undefined || t.layer > maxLayer[k]) maxLayer[k] = t.layer;
  });
  tiles.forEach(t => {
    t.blocked = t.layer < maxLayer[`${t.gridX},${t.gridY}`];
  });
}

// ══════════════════════════════════════════════
//  DOM helpers
// ══════════════════════════════════════════════

const $ = id => document.getElementById(id);

function cellSize() {
  const wrap = $('board-wrap');
  const availW = wrap.clientWidth  - 16;
  const availH = wrap.clientHeight - 16;
  const byW = Math.floor(availW / COLS);
  const byH = Math.floor(availH / ROWS);
  return Math.min(64, Math.max(38, Math.min(byW, byH)));
}

// ══════════════════════════════════════════════
//  Rendering
// ══════════════════════════════════════════════

function renderBoard() {
  const cs    = cellSize();
  const board = $('board');
  const STACK = 4; // px offset per layer
  board.innerHTML = '';
  board.style.width  = `${COLS * cs}px`;
  board.style.height = `${ROWS * cs + STACK * 4}px`;

  state.tiles.forEach(tile => {
    const el = document.createElement('div');
    el.className = `tile ${tile.blocked ? 'blocked' : 'free'}`;
    el.id = tile.id;

    const left = tile.gridX * cs + tile.layer * STACK;
    const top  = tile.gridY * cs - tile.layer * STACK;

    el.style.cssText = `
      left: ${left}px;
      top : ${top}px;
      width : ${cs - 5}px;
      height: ${cs - 5}px;
      z-index: ${tile.layer * 10 + (ROWS - tile.gridY)};
      background: ${tile.bg};
      border-color: ${tile.color};
    `;
    el.textContent = tile.emoji;

    if (!tile.blocked) {
      el.addEventListener('click', () => onTileClick(tile.id));
    }
    board.appendChild(el);
  });

  $('remaining-val').textContent = state.tiles.length;
}

function renderTray() {
  const tray = $('tray');
  tray.innerHTML = '';
  state.tray.forEach(item => {
    const slot = document.createElement('div');
    slot.className = 'tray-slot' + (item ? ' filled' : '');
    if (item) {
      slot.style.setProperty('--slot-bg', item.bg);
      slot.style.background    = item.bg;
      slot.style.borderColor   = item.color;
      if (item.flash)   slot.classList.add('flash');
      if (item.serving) slot.classList.add('serve-out');
      slot.textContent = item.emoji;
    }
    tray.appendChild(slot);
  });
}

// ══════════════════════════════════════════════
//  Tray logic  (tray is always length TRAY_SLOTS; nulls = empty, compact at end)
// ══════════════════════════════════════════════

// Insert item into tray, grouping same types together.
// Invariant: tray is compact (filled items first, nulls at end).
function insertTray(item) {
  // Find last same-type position
  let insertAfter = -1;
  for (let i = 0; i < TRAY_SLOTS; i++) {
    if (state.tray[i] && state.tray[i].type === item.type) insertAfter = i;
  }

  if (insertAfter !== -1) {
    // Remove the last null to make space, then insert after same-type group
    for (let i = TRAY_SLOTS - 1; i >= 0; i--) {
      if (state.tray[i] === null) { state.tray.splice(i, 1); break; }
    }
    state.tray.splice(insertAfter + 1, 0, item);
    // Ensure length
    state.tray = state.tray.slice(0, TRAY_SLOTS);
  } else {
    // No same type: put in first null slot
    const ni = state.tray.indexOf(null);
    if (ni !== -1) state.tray[ni] = item;
  }
}

// Find index of first run of MATCH_COUNT consecutive identical types; -1 if none
function findMatch() {
  for (let i = 0; i <= TRAY_SLOTS - MATCH_COUNT; i++) {
    const a = state.tray[i];
    if (!a) continue;
    if (
      state.tray[i + 1] && state.tray[i + 2] &&
      state.tray[i + 1].type === a.type &&
      state.tray[i + 2].type === a.type
    ) return i;
  }
  return -1;
}

// Compact tray: move non-null items to front, nulls to back
function compactTray() {
  const items = state.tray.filter(x => x !== null);
  while (items.length < TRAY_SLOTS) items.push(null);
  state.tray = items;
}

// ══════════════════════════════════════════════
//  Speech bubble
// ══════════════════════════════════════════════

function speak(text) {
  const el = $('speech');
  el.textContent = text;
  el.classList.remove('pop');
  void el.offsetWidth; // reflow to restart animation
  el.classList.add('pop');
}

function randomSpeech() {
  return SPEECHES[Math.floor(Math.random() * SPEECHES.length)];
}

// ══════════════════════════════════════════════
//  Game logic – tile click
// ══════════════════════════════════════════════

async function onTileClick(id) {
  if (state.busy) return;

  const tile = state.tiles.find(t => t.id === id);
  if (!tile || tile.blocked) return;

  // Tray full?
  if (state.tray.indexOf(null) === -1) {
    speak('Tray is full! 😰');
    return;
  }

  state.busy = true;

  // Animate tile removal
  const tileEl = $(id);
  if (tileEl) {
    tileEl.classList.add('picking');
    await delay(220);
  }

  // Remove from board, recompute blocked
  state.tiles = state.tiles.filter(t => t.id !== id);
  computeBlocked(state.tiles);

  // Add to tray
  insertTray({ type: tile.type, emoji: tile.emoji, color: tile.color, bg: tile.bg });

  renderBoard();
  renderTray();

  // Resolve all matches in a loop (chain reactions)
  let anyMatch = false;
  let matchIdx;
  while ((matchIdx = findMatch()) !== -1) {
    anyMatch = true;

    // Flash animation
    for (let k = matchIdx; k < matchIdx + MATCH_COUNT; k++) {
      if (state.tray[k]) state.tray[k].flash = true;
    }
    renderTray();
    await delay(400);

    // Remove matched, compact
    state.tray.splice(matchIdx, MATCH_COUNT);
    compactTray();
    state.score += MATCH_COUNT * 10;
    $('score-val').textContent = state.score;

    renderTray();
    speak('Served! 🎉');
    await delay(200);
  }

  if (!anyMatch) speak(randomSpeech());

  // ── Win check ──────────────────────────────
  if (state.tiles.length === 0 && state.tray.every(x => x === null)) {
    await delay(350);
    showScreen('win');
    state.busy = false;
    return;
  }

  // ── Lose check ─────────────────────────────
  // Lose if tray has no empty slot (can't pick any more tiles)
  if (state.tray.indexOf(null) === -1) {
    await delay(350);
    showScreen('lose');
    state.busy = false;
    return;
  }

  state.busy = false;
}

// ══════════════════════════════════════════════
//  Screen management
// ══════════════════════════════════════════════

function showScreen(name) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  $(`${name}-screen`).classList.add('active');
}

// ══════════════════════════════════════════════
//  Level start / new game
// ══════════════════════════════════════════════

function startLevel(num) {
  state.level = num;
  state.tiles = genLevel(num);
  state.tray  = Array(TRAY_SLOTS).fill(null);
  state.busy  = false;

  $('level-val').textContent = num;
  $('score-val').textContent = state.score;

  showScreen('game');
  renderBoard();
  renderTray();
  speak('Let\'s cook! 🦫');
}

function newGame() {
  state.score = 0;
  startLevel(1);
}

// ══════════════════════════════════════════════
//  Event listeners
// ══════════════════════════════════════════════

$('play-btn')     .addEventListener('click', newGame);
$('home-btn')     .addEventListener('click', () => showScreen('title'));
$('next-btn')     .addEventListener('click', () => startLevel(state.level + 1));
$('retry-btn')    .addEventListener('click', () => startLevel(state.level));
$('menu-win-btn') .addEventListener('click', () => showScreen('title'));
$('menu-lose-btn').addEventListener('click', () => showScreen('title'));

window.addEventListener('resize', () => {
  if ($('game-screen').classList.contains('active')) renderBoard();
});
