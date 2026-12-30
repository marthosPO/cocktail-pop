// Columns run from the ceiling down. No empty cells inside a settled column.
(() => {
  'use strict';

  const WIDTH = 7, LIMIT = 8;
  const random = items => items[Math.floor(Math.random() * items.length)];
  const menu = level => level < 4 ? [0, 1, 2, 3, 4] : [0, 1, 2, 3, 4, 5];
  const tallest = board => Math.max(...board.map(col => col.length));

  // Find an entire connected component, including bends and branches.
  function group(board, x, y, seen = board.map(() => [])) {
    const type = board[x][y], cells = [];
    function visit(i, j) {
      if (board[i]?.[j] !== type || seen[i][j]) return;
      seen[i][j] = true;
      cells.push({x: i, y: j, type});
      visit(i, j - 1);
      visit(i, j + 1);
      visit(i - 1, j);
      visit(i + 1, j);
    }
    visit(x, y);
    return cells;
  }

  // All groups in a wave disappear simultaneously, then the columns compact.
  function settle(board) {
    const waves = [];
    while (true) {
      const seen = board.map(() => []), holes = board.map(() => []), removed = [];
      board.forEach((col, x) => col.forEach((_, y) => {
        if (seen[x][y]) return;
        const cells = group(board, x, y, seen);
        if (cells.length >= 3) {
          removed.push(...cells);
          for (const cell of cells) holes[cell.x][cell.y] = true;
        }
      }));
      if (!removed.length) return {board, waves};
      const after = board.map((col, x) => col.filter((_, y) => !holes[x][y]));
      waves.push({before: board, removed, after});
      board = after;
    }
  }

  function shoot(board, x, type) {
    if (!Number.isInteger(x) || !board[x] || !Number.isInteger(type) || type < 0 || type > 5) {
      throw new RangeError('Invalid column or drink');
    }
    const copy = board.map(col => col.slice());
    copy[x].push(type);
    return settle(copy);
  }

  function rise(board, level = 1) {
    return settle(board.map(col => [random(menu(level)), ...col]));
  }

  // Only the cells next to the landing spot can help with this shot.
  function neighbors(board, x) {
    const y = board[x].length;
    return [board[x][y - 1], board[x - 1]?.[y], board[x + 1]?.[y]]
      .filter(type => type !== undefined);
  }

  function pick(board, level = 1, avoid) {
    const ready = new Set(), pairs = new Set();
    board.forEach((col, x) => {
      for (const type of new Set(neighbors(board, x))) {
        if (shoot(board, x, type).waves.length) ready.add(type);
        else if (col.length + 1 < LIMIT) pairs.add(type);
      }
    });
    const urgent = tallest(board) >= LIMIT - 1 || board.flat().length <= WIDTH;
    const preferPop = urgent || !pairs.size || Math.random() < Math.max(.55, .94 - level * .06);
    const pool = ready.size && preferPop ? [...ready] : pairs.size ? [...pairs] : menu(level);
    // Allow repeats when only one flavor can be matched (e.g. one glass left).
    return random(pool.length > 1 ? pool.filter(type => type !== avoid) : pool);
  }

  function hint(board, type) {
    let best = -Infinity, target = 0;
    board.forEach((col, x) => {
      const {board: after, waves} = shoot(board, x, type);
      const height = tallest(after);
      const popped = waves.reduce((n, wave) => n + wave.removed.length, 0);
      const score = (height >= LIMIT ? -100000 : 0) + popped * 100 + waves.length * 40
        + (neighbors(board, x).includes(type) ? 30 : 0)
        - height * 8 - after[x].length * 2 - Math.abs(x - (board.length - 1) / 2);
      if (score > best) {
        best = score;
        target = x;
      }
    });
    return target;
  }

  function start(level = 1) {
    const types = menu(level);
    const board = Array.from({length: WIDTH}, (_, x) => {
      const extra = level === 1 ? x === 1 || x === 5 : Math.random() < .45;
      return new Array((level >= 6 ? 5 : 4) + Number(extra));
    });
    const counts = types.map(() => 0);
    const current = level === 1 ? 0 : random(types);
    const next = random(types.filter(t => t !== current));
    const first = level === 1 ? 3 : random([1, 2, 3, 4, 5]);
    const second = random([1, 5].filter(x => Math.abs(x - first) >= 2));
    // Two opening pairs ensure a useful first move and a useful preview.
    for (const [x, type] of [[first, current], [second, next]]) {
      const col = board[x];
      col[col.length - 1] = col[col.length - 2] = type;
      counts[type] += 2;
    }
    for (let y = 0; y < tallest(board); y++) {
      board.forEach((col, x) => {
        if (y >= col.length || col[y] !== undefined) return;
        // At most four neighboring colors can be blocked, and we have five.
        const choices = types.filter(type => {
          // Reserve the only exposed red pair for the center tutorial shot.
          if (level === 1 && type === current && y === col.length - 1) return false;
          col[y] = type;
          return group(board, x, y).length < 3;
        });
        const lowest = Math.min(...choices.map(type => counts[type]));
        col[y] = random(choices.filter(type => counts[type] === lowest));
        counts[col[y]]++;
      });
    }
    return {board, current, next};
  }

  globalThis.FizzEngine = Object.freeze({start, shoot, pick, rise, hint});
})();
