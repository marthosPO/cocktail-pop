'use strict';
// Run with: node engine.test.cjs
const assert = require('node:assert/strict');
require('./engine.js');
const {start, shoot, rise, pick, hint} = globalThis.FizzEngine;
const columns = (...cols) => Array.from({length: 7}, (_, x) => cols[x] || []);
const frozen = board => Object.freeze(board.map(col => Object.freeze(col)));
const alive = board => board.every(col => col.length < 8);

// Independent check: every cell of a group of 3+ is either a vertex with
// two matching neighbors or immediately adjacent to such a vertex.
function matches(board) {
  const hits = new Set();
  board.forEach((col, x) => col.forEach((type, y) => {
    const near = [[x-1,y], [x+1,y], [x,y-1], [x,y+1]]
      .filter(([i,j]) => board[i]?.[j] === type);
    if (near.length >= 2) {
      for (const [i,j] of [[x,y], ...near]) hits.add(i + ',' + j);
    }
  }));
  return hits;
}

let turns = 0, cascades = 0;
function verify(input, result, column, type) {
  turns++;
  if (result.waves.length > 1) cascades++;
  let state = result.waves[0]?.before ?? result.board;
  if (column === undefined) {
    assert.deepEqual(state.map(col => col.slice(1)), input);
  } else {
    assert.deepEqual(state, input.map((col, x) => x === column ? [...col, type] : col));
  }
  for (const {before, removed, after} of result.waves) {
    assert.deepEqual(before, state);
    const hits = matches(before);
    assert.ok(hits.size >= 3);
    assert.equal(removed.length, hits.size);
    for (const cell of removed) {
      assert.equal(cell.type, before[cell.x][cell.y]);
      assert.ok(hits.delete(cell.x + ',' + cell.y));
    }
    const holes = matches(before);
    state = before.map((col, x) => col.filter((_, y) => !holes.has(x + ',' + y)));
    assert.deepEqual(after, state);
  }
  assert.deepEqual(result.board, state);
  assert.equal(matches(state).size, 0);
  return result.board;
}

const diagonal = frozen(columns([0], [1,0], [2,3]));
assert.equal(shoot(diagonal, 2, 0).waves.length, 0);
const branch = frozen(columns([1,0], [0], [3,0], [4,0]));
assert.deepEqual(shoot(branch, 1, 0).board, columns([1], [], [3], [4]));
const chain = frozen(columns([1,2], [3,2], [4,0,2], [1,0]));
const result = shoot(chain, 3, 0);
assert.deepEqual(result.waves.map(w => w.removed.length), [3, 3]);
assert.deepEqual(verify(chain, result, 3, 0), columns([1], [3], [4], [1]));
const danger = frozen(columns([], [1,2,3,4,1,0,0]));
assert.equal(pick(danger, 9, 0), 0);
assert.equal(hint(danger, 0), 1);
assert.ok(alive(shoot(danger, 1, 0).board));
assert.ok(alive(shoot(danger, hint(danger, 2), 2).board));
assert.equal(hint(columns(), 2), 3);
assert.equal(pick(columns([], [5]), 8, 5), 5);
assert.throws(() => shoot(columns(), 7, 1), RangeError);
assert.throws(() => shoot(columns(), 1, -1), RangeError);

const original = Math.random;
try {
  const draws = [0,0,0,.65,.65,.65,.41];
  Math.random = () => draws.shift();
  const empty = frozen(columns());
  const simultaneous = rise(empty);
  assert.equal(simultaneous.waves.length, 1);
  assert.deepEqual(verify(empty, simultaneous), columns([],[],[],[],[],[],[2]));

  // Fixed seed for reproducible property checks.
  let seed = 20261230;
  Math.random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let round = 0; round < 240; round++) {
    const level = round % 3 === 0 ? 1 : 1 + round % 10;
    let {board, current, next} = start(level);
    assert.equal(board.length, 7);
    assert.equal(matches(board).size, 0);
    assert.notEqual(current, next);
    assert.ok(board.flat().every(t => Number.isInteger(t) && t >= 0 && t < (level < 4 ? 5 : 6)));
    if (level === 1) {
      assert.equal(current, 0);
      assert.equal(hint(board, current), 3);
      assert.equal(new Set(board.flat()).size, 5);
      assert.ok(board.every(col => [4,5].includes(col.length)));
      const first = shoot(board, 3, current);
      assert.deepEqual(first.waves.map(w => w.removed.length), [3]);
      assert.ok(shoot(first.board, hint(first.board, next), next).waves.length > 0);
    }
    for (let move = 0; move < 25 && alive(board); move++) {
      frozen(board);
      const best = hint(board, current);
      assert.ok(Number.isInteger(best) && best >= 0 && best < 7);
      const recommended = shoot(board, best, current);
      if (!alive(recommended.board)) {
        assert.ok(board.every((_, x) => !alive(shoot(board, x, current).board)));
      }
      const x = Math.random() < .4 ? Math.floor(Math.random() * 7) : best;
      board = verify(board, shoot(board, x, current), x, current);
      if (move % 5 === 4 && alive(board)) board = verify(frozen(board), rise(board, level));
      current = next;
      next = pick(frozen(board), level, current);
      assert.ok(Number.isInteger(next) && next >= 0 && next < (level < 4 ? 5 : 6));
    }
  }
} finally {
  Math.random = original;
}
assert.ok(cascades > 1);
console.log('Passed 240 rounds,', turns, 'state transitions,', cascades, 'cascades.');
