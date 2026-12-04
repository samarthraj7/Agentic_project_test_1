'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  RED,
  BLACK,
  PIECES,
  CheckersGame,
  createEmptyBoard,
  createInitialBoard,
  getValidMoves,
  getAllValidMoves,
  applyMove,
  isValidMove,
  checkWinner,
} = require('../src/game');

function destinations(moves) {
  return moves.map(({ to }) => [to.row, to.col]).sort();
}

function copyBoard(board) {
  return board.map((row) => [...row]);
}

test('initial board has the correct pieces, placement, and opening moves', () => {
  const board = createInitialBoard();

  assert.equal(board.length, 8);
  assert.ok(board.every((row) => row.length === 8));
  assert.equal(board.flat().filter((piece) => piece === PIECES.RED).length, 12);
  assert.equal(board.flat().filter((piece) => piece === PIECES.BLACK).length, 12);
  assert.equal(board.flat().filter((piece) => piece == null).length, 40);
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      if ((row + col) % 2 === 0) assert.equal(board[row][col], null);
    }
  }
  assert.equal(getAllValidMoves(board, RED).length, 7);
  assert.equal(getAllValidMoves(board, BLACK).length, 7);
  assert.equal(new CheckersGame().turn, RED);
});

test('red and black men make one-square diagonal moves only in their forward direction', () => {
  const board = createEmptyBoard();
  board[4][3] = PIECES.RED;
  board[2][3] = PIECES.BLACK;

  assert.deepEqual(destinations(getValidMoves(board, 4, 3, RED)), [[3, 2], [3, 4]]);
  assert.deepEqual(destinations(getValidMoves(board, { row: 2, col: 3 }, BLACK)), [[3, 2], [3, 4]]);
  assert.equal(isValidMove(board, { from: [4, 3], to: [5, 2] }, RED), false);
  assert.equal(isValidMove(board, { from: [2, 3], to: [1, 2] }, BLACK), false);
  assert.equal(isValidMove(board, { from: [4, 3], to: [4, 2] }, RED), false);
  assert.equal(isValidMove(board, { from: [4, 3], to: [2, 1] }, RED), false);
});

test('normal moves respect board edges and occupied destinations', () => {
  const board = createEmptyBoard();
  board[5][0] = PIECES.RED;
  board[4][1] = PIECES.RED;
  board[2][7] = PIECES.BLACK;

  assert.deepEqual(getValidMoves(board, 5, 0, RED), []);
  assert.deepEqual(destinations(getValidMoves(board, 2, 7, BLACK)), [[3, 6]]);
  assert.equal(isValidMove(board, [5, 0], [4, 1], RED), false);
});

test('a normal move updates the board, changes turns, and leaves its input unchanged', () => {
  const board = createEmptyBoard();
  board[5][2] = PIECES.RED;
  board[0][1] = PIECES.BLACK;
  const before = copyBoard(board);

  const result = applyMove(board, { row: 5, col: 2 }, { row: 4, col: 1 }, RED);

  assert.deepEqual(board, before);
  assert.equal(result.board[5][2], null);
  assert.equal(result.board[4][1], PIECES.RED);
  assert.equal(result.captured, null);
  assert.equal(result.promoted, false);
  assert.equal(result.mustContinue, false);
  assert.equal(result.nextPlayer, BLACK);
});

test('men jump an adjacent opponent into an empty landing square and remove it', () => {
  const board = createEmptyBoard();
  board[5][0] = PIECES.RED;
  board[4][1] = PIECES.BLACK;
  board[0][1] = PIECES.BLACK;

  const moves = getValidMoves(board, 5, 0, RED);
  assert.equal(moves.length, 1);
  assert.deepEqual(moves[0], {
    from: { row: 5, col: 0 },
    to: { row: 3, col: 2 },
    isJump: true,
    capture: { row: 4, col: 1 },
  });

  const result = applyMove(board, moves[0], RED);
  assert.equal(result.board[5][0], null);
  assert.equal(result.board[4][1], null);
  assert.equal(result.board[3][2], PIECES.RED);
  assert.deepEqual(result.captured, { row: 4, col: 1 });
  assert.equal(result.nextPlayer, BLACK);
});

test('captures are mandatory across the entire board', () => {
  const board = createEmptyBoard();
  board[5][0] = PIECES.RED;
  board[4][1] = PIECES.BLACK;
  board[5][4] = PIECES.RED;
  board[0][7] = PIECES.BLACK;

  const moves = getAllValidMoves(board, RED);
  assert.equal(moves.length, 1);
  assert.deepEqual(moves[0].from, { row: 5, col: 0 });
  assert.deepEqual(moves[0].to, { row: 3, col: 2 });
  assert.equal(isValidMove(board, [5, 4], [4, 3], RED), false);
  assert.throws(() => applyMove(board, [5, 4], [4, 3], RED), /Invalid move/);
});

test('a jump cannot cross a friendly piece, an empty square, or an occupied landing square', () => {
  const friendly = createEmptyBoard();
  friendly[5][2] = PIECES.RED;
  friendly[4][3] = PIECES.RED;
  assert.equal(isValidMove(friendly, [5, 2], [3, 4], RED), false);

  const emptyMiddle = createEmptyBoard();
  emptyMiddle[5][2] = PIECES.RED;
  assert.equal(isValidMove(emptyMiddle, [5, 2], [3, 4], RED), false);

  const blockedLanding = createEmptyBoard();
  blockedLanding[5][2] = PIECES.RED;
  blockedLanding[4][3] = PIECES.BLACK;
  blockedLanding[3][4] = PIECES.RED;
  assert.equal(isValidMove(blockedLanding, [5, 2], [3, 4], RED), false);
});

test('both available captures are offered when a piece can jump either way', () => {
  const board = createEmptyBoard();
  board[5][2] = PIECES.RED;
  board[4][1] = PIECES.BLACK;
  board[4][3] = PIECES.BLACK;

  const moves = getAllValidMoves(board, RED);
  assert.equal(moves.every((move) => move.isJump), true);
  assert.deepEqual(destinations(moves), [[3, 0], [3, 4]]);
});

test('a multi-jump keeps the turn and forces continuation with the jumping piece', () => {
  const board = createEmptyBoard();
  board[6][1] = PIECES.RED;
  board[5][2] = PIECES.BLACK;
  board[3][4] = PIECES.BLACK;
  board[6][5] = PIECES.RED;
  board[5][6] = PIECES.BLACK;
  const game = new CheckersGame({ board, currentPlayer: RED });

  const first = game.makeMove(6, 1, 4, 3);
  assert.equal(first.mustContinue, true);
  assert.equal(first.nextPlayer, RED);
  assert.equal(game.turn, RED);
  assert.deepEqual(first.continuationMoves.map((move) => move.to), [{ row: 2, col: 5 }]);
  assert.deepEqual(game.getAllValidMoves().map((move) => move.from), [{ row: 4, col: 3 }]);
  assert.throws(() => game.makeMove(6, 5, 4, 7), /Invalid move/);

  const second = game.makeMove(4, 3, 2, 5);
  assert.equal(second.mustContinue, false);
  assert.equal(game.turn, BLACK);
  assert.equal(game.board[5][2], null);
  assert.equal(game.board[3][4], null);
  assert.equal(game.board[2][5], PIECES.RED);
});

test('a branching multi-jump exposes every continuation from the landing square', () => {
  const board = createEmptyBoard();
  board[6][1] = PIECES.RED;
  board[5][2] = PIECES.BLACK;
  board[3][2] = PIECES.BLACK;
  board[3][4] = PIECES.BLACK;
  board[0][1] = PIECES.BLACK;

  const result = applyMove(board, [6, 1], [4, 3], RED);
  assert.equal(result.mustContinue, true);
  assert.equal(result.nextPlayer, RED);
  assert.deepEqual(destinations(result.continuationMoves), [[2, 1], [2, 5]]);
});

test('red and black men are crowned on their far rank', () => {
  const redBoard = createEmptyBoard();
  redBoard[1][2] = PIECES.RED;
  redBoard[7][0] = PIECES.BLACK;
  const redResult = applyMove(redBoard, [1, 2], [0, 1], RED);
  assert.equal(redResult.board[0][1], PIECES.RED_KING);
  assert.equal(redResult.promoted, true);

  const blackBoard = createEmptyBoard();
  blackBoard[6][3] = PIECES.BLACK;
  blackBoard[0][1] = PIECES.RED;
  const blackResult = applyMove(blackBoard, [6, 3], [7, 4], BLACK);
  assert.equal(blackResult.board[7][4], PIECES.BLACK_KING);
  assert.equal(blackResult.promoted, true);
});

test('promotion by capture ends the sequence even if the new king could jump backward', () => {
  const board = createEmptyBoard();
  board[2][1] = PIECES.RED;
  board[1][2] = PIECES.BLACK;
  board[1][4] = PIECES.BLACK;
  const game = new CheckersGame({ board, currentPlayer: RED });

  const result = game.makeMove(2, 1, 0, 3);
  assert.equal(result.promoted, true);
  assert.equal(result.mustContinue, false);
  assert.equal(game.turn, BLACK);
  assert.equal(game.board[0][3], PIECES.RED_KING);
});

test('kings move and capture diagonally in both forward and backward directions', () => {
  const movementBoard = createEmptyBoard();
  movementBoard[4][3] = PIECES.RED_KING;
  assert.deepEqual(destinations(getAllValidMoves(movementBoard, RED)), [
    [3, 2], [3, 4], [5, 2], [5, 4],
  ]);

  const captureBoard = createEmptyBoard();
  captureBoard[3][2] = PIECES.BLACK_KING;
  captureBoard[2][1] = PIECES.RED;
  captureBoard[4][3] = PIECES.RED;
  const moves = getAllValidMoves(captureBoard, BLACK);
  assert.deepEqual(destinations(moves), [[1, 0], [5, 4]]);
  assert.equal(moves.every((move) => move.isJump), true);
});

test('move helpers accept object and array positions and enforce the explicit player', () => {
  const board = createEmptyBoard();
  board[5][2] = PIECES.RED;
  board[0][1] = PIECES.BLACK;
  const move = { from: [5, 2], to: [4, 3] };

  assert.equal(isValidMove(board, move, RED), true);
  assert.equal(isValidMove(board, move, BLACK), false);
  assert.equal(isValidMove(board, {
    from: { row: 5, column: 2 },
    to: { row: 4, column: 1 },
  }, RED), true);
  assert.equal(applyMove(board, move, RED).nextPlayer, BLACK);
});

test('invalid moves are rejected without modifying game state', () => {
  const invalidMoves = [
    [5, 0, 3, 2],
    [5, 0, 4, 0],
    [5, 0, 6, 1],
    [2, 1, 3, 0],
    [5, 0, 4, -1],
  ];

  for (const coordinates of invalidMoves) {
    const game = new CheckersGame();
    const before = copyBoard(game.board);
    assert.throws(() => game.makeMove(...coordinates), /Invalid move/);
    assert.deepEqual(game.board, before);
    assert.equal(game.turn, RED);
    assert.equal(game.forcedPiece, null);
  }
});

test('isValidMove returns false for malformed, empty-source, and out-of-range moves', () => {
  const board = createInitialBoard();
  assert.equal(isValidMove(board, { from: [4, 1], to: [3, 0] }, RED), false);
  assert.equal(isValidMove(board, { from: [5, 0], to: [8, 3] }, RED), false);
  assert.equal(isValidMove(board, { from: [5, 0] }, RED), false);
  assert.equal(isValidMove(board, null, RED), false);
});

test('a player wins when the opponent has no pieces', () => {
  const board = createEmptyBoard();
  board[4][1] = PIECES.RED;
  assert.equal(checkWinner(board, BLACK), RED);
  assert.equal(checkWinner(board), RED);
});

test('a player wins when the opponent has pieces but no legal move', () => {
  const board = createEmptyBoard();
  board[2][1] = PIECES.RED;
  board[7][0] = PIECES.BLACK;
  assert.equal(checkWinner(board, BLACK), RED);
  assert.equal(checkWinner(board), RED);
});

test('the game rejects further moves after a winner is determined', () => {
  const board = createEmptyBoard();
  board[2][1] = PIECES.RED;
  board[1][2] = PIECES.BLACK;
  const game = new CheckersGame({ board, currentPlayer: RED });

  const result = game.makeMove(2, 1, 0, 3);
  assert.equal(result.winner, RED);
  assert.equal(game.winner, RED);
  assert.throws(() => game.makeMove(0, 3, 1, 2), /Game is over/);
});
