export const size = 4;
export const target = 2048;

function spawnTile(board, random) {
  const empty = board.flatMap((value, index) => value === 0 ? [index] : []);
  const index = empty[Math.floor(random() * empty.length)];
  board[index] = random() < 0.9 ? 2 : 4;
  return index;
}

export function newGame(random = Math.random) {
  const board = Array(size * size).fill(0);
  spawnTile(board, random);
  spawnTile(board, random);
  return { board, score: 0 };
}

function lineIndices(direction, line) {
  return Array.from({ length: size }, (_, step) => {
    switch (direction) {
      case 'left': return line * size + step;
      case 'right': return line * size + size - 1 - step;
      case 'up': return step * size + line;
      case 'down': return (size - 1 - step) * size + line;
    }
  });
}

export function move(state, direction, random = Math.random) {
  if (!['left', 'right', 'up', 'down'].includes(direction)) return null;

  const board = Array(size * size).fill(0);
  const movements = [];
  const merged = [];
  let earned = 0;

  for (let line = 0; line < size; line++) {
    const indices = lineIndices(direction, line);
    const occupied = indices.filter(index => state.board[index] !== 0);
    let destination = 0;

    for (let i = 0; i < occupied.length; i++) {
      const from = occupied[i];
      const to = indices[destination++];
      const value = state.board[from];
      board[to] = value;
      movements.push({ from, to, value });

      if (i + 1 < occupied.length && state.board[occupied[i + 1]] === value) {
        movements.push({ from: occupied[++i], to, value });
        board[to] *= 2;
        earned += board[to];
        merged.push(to);
      }
    }
  }

  if (board.every((value, index) => value === state.board[index])) return null;

  return { board, score: state.score + earned, earned, movements, merged, spawned: spawnTile(board, random) };
}

export function hasMoves(board) {
  return board.some((value, index) => value === 0
    || (index % size < size - 1 && value === board[index + 1])
    || (index < board.length - size && value === board[index + size]));
}
