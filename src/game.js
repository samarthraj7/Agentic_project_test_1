'use strict';

const BOARD_SIZE = 8;
const RED = 'red';
const BLACK = 'black';
// Display color per player. The 'red' player id stays for compatibility; it now renders green.
const PLAYER_COLORS = Object.freeze({ [RED]: 'green', [BLACK]: 'black' });

const PIECES = Object.freeze({
  RED: 'r',
  RED_KING: 'R',
  BLACK: 'b',
  BLACK_KING: 'B',
});

function otherPlayer(player) {
  assertPlayer(player);
  return player === RED ? BLACK : RED;
}

function assertPlayer(player) {
  if (player !== RED && player !== BLACK) {
    throw new TypeError(`Unknown player: ${player}`);
  }
}

function inBounds(row, col) {
  return Number.isInteger(row) && Number.isInteger(col) &&
    row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE;
}

function isPiece(piece) {
  return piece === PIECES.RED || piece === PIECES.RED_KING ||
    piece === PIECES.BLACK || piece === PIECES.BLACK_KING;
}

function pieceOwner(piece) {
  if (piece === PIECES.RED || piece === PIECES.RED_KING) return RED;
  if (piece === PIECES.BLACK || piece === PIECES.BLACK_KING) return BLACK;
  return null;
}

function isKing(piece) {
  return piece === PIECES.RED_KING || piece === PIECES.BLACK_KING;
}

function assertBoard(board) {
  if (!Array.isArray(board) || board.length !== BOARD_SIZE ||
      board.some((row) => !Array.isArray(row) || row.length !== BOARD_SIZE)) {
    throw new TypeError('Board must be an 8 by 8 array');
  }
  for (const row of board) {
    for (const square of row) {
      if (square !== null && square !== undefined && !isPiece(square)) {
        throw new TypeError(`Invalid board piece: ${square}`);
      }
    }
  }
}

function cloneBoard(board) {
  assertBoard(board);
  return board.map((row) => row.map((square) => square ?? null));
}

function createEmptyBoard() {
  return Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(null));
}

function createInitialBoard() {
  const board = createEmptyBoard();
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      if ((row + col) % 2 === 1) board[row][col] = PIECES.BLACK;
    }
  }
  for (let row = 5; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      if ((row + col) % 2 === 1) board[row][col] = PIECES.RED;
    }
  }
  return board;
}

function directionsFor(piece) {
  if (isKing(piece)) return [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  if (pieceOwner(piece) === RED) return [[-1, -1], [-1, 1]];
  if (pieceOwner(piece) === BLACK) return [[1, -1], [1, 1]];
  return [];
}

function movesForPiece(board, row, col, capturesOnly = false) {
  assertBoard(board);
  if (!inBounds(row, col)) return [];
  const piece = board[row][col];
  const owner = pieceOwner(piece);
  if (!owner) return [];

  const moves = [];
  for (const [dr, dc] of directionsFor(piece)) {
    const adjacentRow = row + dr;
    const adjacentCol = col + dc;
    if (!inBounds(adjacentRow, adjacentCol)) continue;

    if (!capturesOnly && board[adjacentRow][adjacentCol] == null) {
      moves.push(makeMove(row, col, adjacentRow, adjacentCol));
      continue;
    }

    const landingRow = row + (2 * dr);
    const landingCol = col + (2 * dc);
    if (pieceOwner(board[adjacentRow][adjacentCol]) === otherPlayer(owner) &&
        inBounds(landingRow, landingCol) && board[landingRow][landingCol] == null) {
      moves.push(makeMove(row, col, landingRow, landingCol, adjacentRow, adjacentCol));
    }
  }
  return capturesOnly ? moves.filter((move) => move.isJump) : moves;
}

function makeMove(fromRow, fromCol, toRow, toCol, capturedRow, capturedCol) {
  const isJump = capturedRow !== undefined;
  return {
    from: { row: fromRow, col: fromCol },
    to: { row: toRow, col: toCol },
    isJump,
    capture: isJump ? { row: capturedRow, col: capturedCol } : null,
  };
}

function getAllValidMoves(board, player, forcedPiece = null) {
  assertBoard(board);
  assertPlayer(player);

  if (forcedPiece) {
    const { row, col } = normalizePosition(forcedPiece);
    if (!inBounds(row, col) || pieceOwner(board[row][col]) !== player) return [];
    return movesForPiece(board, row, col, true);
  }

  const captures = [];
  const simpleMoves = [];
  for (let row = 0; row < BOARD_SIZE; row += 1) {
    for (let col = 0; col < BOARD_SIZE; col += 1) {
      if (pieceOwner(board[row][col]) !== player) continue;
      const moves = movesForPiece(board, row, col);
      for (const move of moves) (move.isJump ? captures : simpleMoves).push(move);
    }
  }
  return captures.length > 0 ? captures : simpleMoves;
}

function getValidMoves(board, rowOrPosition, colOrPlayer, maybePlayer) {
  assertBoard(board);
  const position = normalizePosition(
    typeof rowOrPosition === 'object' ? rowOrPosition : { row: rowOrPosition, col: colOrPlayer }
  );
  const requestedPlayer = typeof rowOrPosition === 'object' ? colOrPlayer : maybePlayer;
  if (!inBounds(position.row, position.col)) return [];
  const player = requestedPlayer || pieceOwner(board[position.row][position.col]);
  if (!player) return [];
  assertPlayer(player);
  if (pieceOwner(board[position.row][position.col]) !== player) return [];
  return getAllValidMoves(board, player).filter((move) =>
    move.from.row === position.row && move.from.col === position.col
  );
}

function normalizePosition(position) {
  if (Array.isArray(position)) return { row: position[0], col: position[1] };
  if (position && typeof position === 'object') {
    return { row: position.row, col: position.col ?? position.column };
  }
  return { row: undefined, col: undefined };
}

function normalizeMove(moveOrFrom, maybeTo) {
  const source = maybeTo === undefined ? moveOrFrom.from : moveOrFrom;
  const target = maybeTo === undefined ? moveOrFrom.to : maybeTo;
  if (!source || !target) throw new TypeError('A move requires from and to positions');
  return { from: normalizePosition(source), to: normalizePosition(target) };
}

function normalizeMoveArguments(moveOrFrom, maybeTo, maybePlayer) {
  if (moveOrFrom && typeof moveOrFrom === 'object' && moveOrFrom.from &&
      maybePlayer === undefined && (maybeTo === RED || maybeTo === BLACK)) {
    return {
      move: normalizeMove(moveOrFrom),
      player: maybeTo,
    };
  }
  return {
    move: normalizeMove(moveOrFrom, maybeTo),
    player: maybePlayer,
  };
}

function sameMove(left, right) {
  return left.from.row === right.from.row && left.from.col === right.from.col &&
    left.to.row === right.to.row && left.to.col === right.to.col;
}

function promote(piece, row) {
  if (piece === PIECES.RED && row === 0) return PIECES.RED_KING;
  if (piece === PIECES.BLACK && row === BOARD_SIZE - 1) return PIECES.BLACK_KING;
  return piece;
}

function applyMove(board, moveOrFrom, maybeTo, maybePlayer) {
  assertBoard(board);
  const normalized = normalizeMoveArguments(moveOrFrom, maybeTo, maybePlayer);
  const requested = normalized.move;
  if (!inBounds(requested.from.row, requested.from.col) ||
      !inBounds(requested.to.row, requested.to.col)) {
    throw new RangeError('Move is outside the board');
  }
  const piece = board[requested.from.row][requested.from.col];
  const player = normalized.player || pieceOwner(piece);
  if (normalized.player) assertPlayer(normalized.player);
  if (!player || pieceOwner(piece) !== player) throw new Error('No movable piece at source');

  const valid = getAllValidMoves(board, player).find((move) => sameMove(move, requested));
  if (!valid) throw new Error('Invalid move');

  const nextBoard = cloneBoard(board);
  nextBoard[valid.from.row][valid.from.col] = null;
  if (valid.capture) nextBoard[valid.capture.row][valid.capture.col] = null;
  const movedPiece = promote(piece, valid.to.row);
  nextBoard[valid.to.row][valid.to.col] = movedPiece;

  const promoted = movedPiece !== piece;
  const continuation = valid.isJump && !promoted
    ? movesForPiece(nextBoard, valid.to.row, valid.to.col, true)
    : [];
  return {
    board: nextBoard,
    move: valid,
    captured: valid.capture,
    promoted,
    mustContinue: continuation.length > 0,
    continuationMoves: continuation,
    nextPlayer: continuation.length > 0 ? player : otherPlayer(player),
  };
}

function isValidMove(board, moveOrFrom, maybeTo, maybePlayer) {
  try {
    assertBoard(board);
    const normalized = normalizeMoveArguments(moveOrFrom, maybeTo, maybePlayer);
    const requested = normalized.move;
    if (!inBounds(requested.from.row, requested.from.col)) return false;
    const player = normalized.player || pieceOwner(board[requested.from.row][requested.from.col]);
    if (normalized.player) assertPlayer(normalized.player);
    return Boolean(player && getAllValidMoves(board, player).some((move) => sameMove(move, requested)));
  } catch {
    return false;
  }
}

function countPieces(board, player) {
  assertBoard(board);
  assertPlayer(player);
  return board.flat().filter((piece) => pieceOwner(piece) === player).length;
}

function checkWinner(board, playerToMove) {
  assertBoard(board);
  const redCount = countPieces(board, RED);
  const blackCount = countPieces(board, BLACK);
  if (redCount === 0) return BLACK;
  if (blackCount === 0) return RED;
  if (playerToMove !== undefined && playerToMove !== null) {
    assertPlayer(playerToMove);
    if (getAllValidMoves(board, playerToMove).length === 0) return otherPlayer(playerToMove);
  } else {
    const redMoves = getAllValidMoves(board, RED).length;
    const blackMoves = getAllValidMoves(board, BLACK).length;
    if (redMoves === 0 && blackMoves > 0) return BLACK;
    if (blackMoves === 0 && redMoves > 0) return RED;
  }
  return null;
}

class CheckersGame {
  constructor(options = {}) {
    if (options === null || (!Array.isArray(options) && typeof options !== 'object')) {
      throw new TypeError('Game options must be an object or an 8 by 8 board');
    }
    const suppliedBoard = Array.isArray(options) ? options : options.board;
    this.board = suppliedBoard ? cloneBoard(suppliedBoard) : createInitialBoard();
    this.currentPlayer = Array.isArray(options) ? RED : (options.currentPlayer || options.turn || RED);
    assertPlayer(this.currentPlayer);
    this.forcedPiece = null;
    this.winner = checkWinner(this.board, this.currentPlayer);
  }

  get turn() {
    return this.currentPlayer;
  }

  getValidMoves(rowOrPosition, maybeCol) {
    if (arguments.length === 0) {
      return getAllValidMoves(this.board, this.currentPlayer, this.forcedPiece);
    }
    const position = normalizePosition(
      typeof rowOrPosition === 'object' ? rowOrPosition : { row: rowOrPosition, col: maybeCol }
    );
    return getAllValidMoves(this.board, this.currentPlayer, this.forcedPiece).filter((move) =>
      move.from.row === position.row && move.from.col === position.col
    );
  }

  getAllValidMoves() {
    return this.getValidMoves();
  }

  move(moveOrFrom, maybeTo) {
    if (this.winner) throw new Error('Game is over');
    const requested = normalizeMove(moveOrFrom, maybeTo);
    const legalMove = this.getValidMoves().find((move) => sameMove(move, requested));
    if (!legalMove) throw new Error('Invalid move');

    const result = applyMove(this.board, legalMove, undefined, this.currentPlayer);
    this.board = result.board;
    if (result.mustContinue) {
      this.forcedPiece = { ...legalMove.to };
    } else {
      this.forcedPiece = null;
      this.currentPlayer = result.nextPlayer;
    }
    this.winner = checkWinner(this.board, this.currentPlayer);
    return { ...result, winner: this.winner };
  }

  makeMove(...args) {
    if (args.length === 4 && args.every(Number.isInteger)) {
      return this.move({ row: args[0], col: args[1] }, { row: args[2], col: args[3] });
    }
    return this.move(...args);
  }

  checkWinner() {
    this.winner = checkWinner(this.board, this.currentPlayer);
    return this.winner;
  }

  reset() {
    this.board = createInitialBoard();
    this.currentPlayer = RED;
    this.forcedPiece = null;
    this.winner = null;
    return this.board;
  }
}

module.exports = {
  BOARD_SIZE,
  RED,
  BLACK,
  PLAYER_COLORS,
  PIECES,
  CheckersGame,
  Game: CheckersGame,
  createEmptyBoard,
  createInitialBoard,
  initializeBoard: createInitialBoard,
  cloneBoard,
  getValidMoves,
  getAllValidMoves,
  isValidMove,
  applyMove,
  makeMove: applyMove,
  checkWinner,
  getWinner: checkWinner,
  countPieces,
  pieceOwner,
  isKing,
  otherPlayer,
};

module.exports.default = CheckersGame;
