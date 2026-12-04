'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  RED,
  BLACK,
  CheckersGame,
  createEmptyBoard,
  createInitialBoard,
  applyMove,
  getAllValidMoves,
  isValidMove,
  checkWinner,
} = require('../src/game');

test('initial board has twelve pieces per side on playable squares', () => {
  const board = createInitialBoard();

  assert.equal(board.flat().filter((piece) => piece === 'r').length, 12);
  assert.equal(board.flat().filter((piece) => piece === 'b').length, 12);
  assert.equal(getAllValidMoves(board, RED).length, 7);
  assert.equal(new CheckersGame().turn, RED);
});

test('men move diagonally forward and captures are mandatory board-wide', () => {
  const board = createEmptyBoard();
  board[5][0] = 'r';
  board[4][1] = 'b';
  board[5][4] = 'r';

  const moves = getAllValidMoves(board, RED);

  assert.equal(moves.length, 1);
  assert.deepEqual(moves[0].to, { row: 3, col: 2 });
  assert.deepEqual(moves[0].capture, { row: 4, col: 1 });
});

test('applyMove does not mutate its input board', () => {
  const board = createEmptyBoard();
  board[5][2] = 'r';
  board[0][1] = 'b';
  const before = board.map((row) => [...row]);

  const result = applyMove(board, { row: 5, col: 2 }, { row: 4, col: 1 }, RED);

  assert.deepEqual(board, before);
  assert.equal(result.board[5][2], null);
  assert.equal(result.board[4][1], 'r');
});

test('move-object helpers accept an explicit player', () => {
  const board = createEmptyBoard();
  board[5][2] = 'r';
  board[0][1] = 'b';
  const move = { from: [5, 2], to: [4, 3] };

  assert.equal(isValidMove(board, move, RED), true);
  assert.equal(isValidMove(board, move, BLACK), false);
  assert.equal(applyMove(board, move, RED).nextPlayer, BLACK);
});

test('a multi-jump must continue with the piece that made the first jump', () => {
  const board = createEmptyBoard();
  board[6][1] = 'r';
  board[5][2] = 'b';
  board[3][4] = 'b';
  board[6][5] = 'r';
  board[5][6] = 'b';
  const game = new CheckersGame({ board, currentPlayer: RED });

  game.makeMove(6, 1, 4, 3);

  assert.throws(() => game.makeMove(6, 5, 4, 7), /Invalid move/);
  assert.deepEqual(game.getAllValidMoves().map((move) => move.from), [{ row: 4, col: 3 }]);
});

test('promotion ends a capture sequence and kings can move backward', () => {
  const board = createEmptyBoard();
  board[2][1] = 'r';
  board[1][2] = 'b';
  board[1][4] = 'b';
  const game = new CheckersGame({ board, currentPlayer: RED });

  const result = game.makeMove(2, 1, 0, 3);

  assert.equal(result.promoted, true);
  assert.equal(result.mustContinue, false);
  assert.equal(game.turn, BLACK);
  assert.equal(game.board[0][3], 'R');
  assert.ok(getAllValidMoves(game.board, RED).some((move) =>
    move.from.row === 0 && move.from.col === 3 && move.to.row > move.from.row
  ));
});

test('a player wins when the opponent has no pieces or no legal moves', () => {
  const eliminated = createEmptyBoard();
  eliminated[4][1] = 'r';
  assert.equal(checkWinner(eliminated, BLACK), RED);

  const blocked = createEmptyBoard();
  blocked[0][1] = 'r';
  blocked[7][0] = 'b';
  assert.equal(checkWinner(blocked, BLACK), RED);
});

test('invalid moves do not modify game state', () => {
  const game = new CheckersGame();
  const before = game.board.map((row) => [...row]);

  assert.throws(() => game.makeMove(5, 0, 3, 2), /Invalid move/);
  assert.deepEqual(game.board, before);
  assert.equal(game.turn, RED);
});
