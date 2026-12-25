import { hasMoves, move, newGame, size, target } from './game.js';
import { normalizeUsername, usernameHint, usernameKey } from './profile.js';

const get = id => document.getElementById(id);
const usernameStorageKey = '2048.username';
const numberFormat = new Intl.NumberFormat();
const format = value => numberFormat.format(value);
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const board = get('board');
const cells = [];

let username = normalizeUsername(readStorage(usernameStorageKey));
let state = newGame();
let best = readBest();
let won = false;
let paused = false;
let finishSlide = null;
let pointerStart = null;
let entries = [];
let leaderboardLoaded = false;
let syncing = false;
const pendingScores = new Map();

for (let row = 0; row < size; row++) {
  const rowElement = document.createElement('div');
  rowElement.className = 'board-row';
  rowElement.setAttribute('role', 'row');
  for (let column = 0; column < size; column++) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    cell.setAttribute('role', 'gridcell');
    cells.push(cell);
    rowElement.append(cell);
  }
  board.append(rowElement);
}

function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // The current game still works when browser storage is unavailable.
  }
}

function bestKey() {
  return `2048.best.${usernameKey(username)}`;
}

function readBest() {
  const stored = Number(readStorage(bestKey()));
  return Number.isSafeInteger(stored) && stored > 0 ? stored : 0;
}

function tileElement(value) {
  const tile = document.createElement('div');
  tile.className = 'tile';
  tile.dataset.value = value;
  tile.dataset.digits = String(value).length;
  tile.textContent = value;
  tile.setAttribute('aria-hidden', 'true');
  return tile;
}

function paintBoard() {
  state.board.forEach((value, index) => {
    const cell = cells[index];
    cell.setAttribute('aria-label', value ? String(value) : 'Empty');
    cell.replaceChildren(...(value ? [tileElement(value)] : []));
  });
}

function paintScores() {
  get('score').textContent = format(state.score);
  get('best').textContent = format(best);
}

function slide(result, onFinish) {
  if (reduceMotion.matches) {
    paintBoard();
    onFinish();
    return;
  }

  const bounds = board.getBoundingClientRect();
  const positions = cells.map(cell => cell.getBoundingClientRect());
  const sprites = result.movements.map(({ from, to, value }) => {
    const start = positions[from];
    const end = positions[to];
    const tile = tileElement(value);
    tile.classList.add('moving-tile');
    tile.style.left = `${start.left - bounds.left}px`;
    tile.style.top = `${start.top - bounds.top}px`;
    tile.style.width = `${start.width}px`;
    tile.style.height = `${start.height}px`;
    return { tile, x: end.left - start.left, y: end.top - start.top };
  });

  cells.forEach(cell => cell.replaceChildren());
  for (const { tile, x, y } of sprites) {
    board.append(tile);
    tile.animate([{ transform: 'translate(0, 0)' }, { transform: `translate(${x}px, ${y}px)` }], {
      duration: 110,
      easing: 'ease-out',
      fill: 'forwards',
    });
  }

  const timer = window.setTimeout(() => finishSlide(), 110);
  finishSlide = () => {
    window.clearTimeout(timer);
    finishSlide = null;
    sprites.forEach(({ tile }) => tile.remove());
    paintBoard();
    for (const index of [...result.merged, result.spawned]) {
      cells[index].firstElementChild.animate([{ opacity: .65, transform: 'scale(.82)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 145, easing: 'ease-out' });
    }
    onFinish();
  };
}

function startGame() {
  finishSlide?.();
  state = newGame();
  won = false;
  paused = false;
  get('game-result').hidden = true;
  paintBoard();
  paintScores();
  get('game-status').textContent = 'New game started.';
}

function showResult(isWin, canContinue) {
  get('result-title').textContent = isWin ? 'You reached 2048!' : 'No moves left';
  get('result-description').textContent = canContinue ? 'Keep merging to raise your score.' : `Final score: ${format(state.score)}`;
  get('result-action').textContent = canContinue ? 'Keep playing' : 'Play again';
  get('game-result').hidden = false;
  get('result-action').focus({ preventScroll: true });
}

function play(direction) {
  if (!username || paused || document.querySelector('dialog[open]')) return;

  finishSlide?.();
  const result = move(state, direction);
  if (!result) return;

  state = result;
  if (result.earned > 0) {
    if (state.score > best) {
      best = state.score;
      writeStorage(bestKey(), best);
    }
    const key = usernameKey(username);
    if (state.score > (pendingScores.get(key)?.score ?? 0)) {
      pendingScores.set(key, { username, score: state.score });
    }
    void syncLeaderboard();
  }

  paintScores();
  const canContinue = hasMoves(state.board);
  const reachedTarget = !won && state.board.includes(target);
  if (reachedTarget) won = true;
  paused = reachedTarget || !canContinue;
  get('game-status').textContent = reachedTarget ? 'You reached 2048!' : `Score ${format(state.score)}.`;

  slide(result, () => {
    if (paused) showResult(reachedTarget, canContinue);
  });
}

function paintProfile() {
  get('open-profile').hidden = !username;
}

function showProfile() {
  const editing = Boolean(username);
  get('profile-title').textContent = editing ? 'Change username' : 'Choose a username';
  get('save-profile').textContent = editing ? 'Save username' : 'Start playing';
  get('cancel-profile').hidden = !editing;
  get('username').value = username;
  get('username').removeAttribute('aria-invalid');
  get('username-error').hidden = true;
  get('profile-dialog').showModal();
}

get('profile-form').addEventListener('submit', event => {
  event.preventDefault();
  const name = normalizeUsername(get('username').value);
  if (!name) {
    get('username-error').textContent = `${usernameHint}. Start with a letter or number.`;
    get('username-error').hidden = false;
    get('username').setAttribute('aria-invalid', 'true');
    get('username').focus();
    return;
  }

  const changedPlayer = usernameKey(username) !== usernameKey(name);
  username = name;
  writeStorage(usernameStorageKey, username);
  best = readBest();
  get('profile-dialog').close();
  paintProfile();
  drawLeaderboard();
  if (changedPlayer) startGame();
  board.focus({ preventScroll: true });
});

get('profile-dialog').addEventListener('cancel', event => {
  if (!username) event.preventDefault();
});
get('cancel-profile').addEventListener('click', () => get('profile-dialog').close());
get('open-profile').addEventListener('click', showProfile);
get('new-game').addEventListener('click', () => {
  startGame();
  board.focus({ preventScroll: true });
});
get('result-action').addEventListener('click', () => {
  if (hasMoves(state.board)) {
    paused = false;
    get('game-result').hidden = true;
  } else {
    startGame();
  }
  board.focus({ preventScroll: true });
});

const keys = new Map([
  ['arrowleft', 'left'], ['a', 'left'], ['arrowright', 'right'], ['d', 'right'],
  ['arrowup', 'up'], ['w', 'up'], ['arrowdown', 'down'], ['s', 'down'],
]);
document.addEventListener('keydown', event => {
  if (!username || event.altKey || event.ctrlKey || event.metaKey || document.querySelector('dialog[open]')) return;

  const direction = keys.get(event.key.toLowerCase());
  if (direction) {
    event.preventDefault();
    play(direction);
  }
});

document.querySelectorAll('[data-direction]').forEach(button => {
  button.addEventListener('click', () => play(button.dataset.direction));
});

const boardFrame = get('board-frame');
boardFrame.addEventListener('pointerdown', event => {
  if (!event.isPrimary || paused || event.pointerType === 'mouse') return;

  pointerStart = { x: event.clientX, y: event.clientY, id: event.pointerId };
  boardFrame.setPointerCapture(event.pointerId);
});
boardFrame.addEventListener('pointercancel', () => { pointerStart = null; });
boardFrame.addEventListener('pointerup', event => {
  if (pointerStart?.id !== event.pointerId) return;

  const x = event.clientX - pointerStart.x;
  const y = event.clientY - pointerStart.y;
  pointerStart = null;
  if (Math.max(Math.abs(x), Math.abs(y)) < 24) return;

  if (Math.abs(x) > Math.abs(y)) play(x > 0 ? 'right' : 'left');
  else play(y > 0 ? 'down' : 'up');
});

function drawLeaderboard() {
  const rows = entries.map((entry, index) => {
    const row = document.createElement('tr');
    row.classList.toggle('is-player', usernameKey(entry.username) === usernameKey(username));
    for (const value of [index + 1, entry.username, format(entry.score)]) {
      row.insertCell().textContent = value;
    }
    return row;
  });

  get('leaderboard-rows').replaceChildren(...rows);
  const empty = get('leaderboard-empty');
  empty.hidden = rows.length > 0;
  if (leaderboardLoaded) empty.textContent = 'No scores yet. Make a merge to set the first one.';
}

async function fetchScores(submission) {
  const options = { signal: AbortSignal.timeout(5000) };
  if (submission) {
    Object.assign(options, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(submission),
      keepalive: true,
    });
  }

  const response = await fetch('./api/leaderboard', options);
  if (!response.ok) throw new Error('Leaderboard unavailable');

  const data = await response.json();
  entries = data.entries;
  leaderboardLoaded = true;
  drawLeaderboard();
}

async function syncLeaderboard() {
  if (syncing) return;

  syncing = true;
  const status = get('sync-status');
  try {
    if (pendingScores.size === 0) await fetchScores();
    while (pendingScores.size > 0) {
      const [key, submission] = pendingScores.entries().next().value;
      await fetchScores(submission);
      if (pendingScores.get(key) === submission) pendingScores.delete(key);
    }
    status.hidden = true;
  } catch {
    if (!leaderboardLoaded) get('leaderboard-empty').textContent = 'Scores are currently unavailable.';
    status.textContent = pendingScores.size ? 'Score is waiting to sync. Retrying shortly.' : 'Could not refresh scores. Retrying shortly.';
    status.hidden = !leaderboardLoaded && pendingScores.size === 0;
  } finally {
    syncing = false;
  }
}

paintBoard();
paintScores();
paintProfile();
if (!username) showProfile();
void syncLeaderboard();
window.setInterval(syncLeaderboard, 15000);
window.addEventListener('online', syncLeaderboard);
