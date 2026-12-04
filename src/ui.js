'use strict';

(function checkersUIFactory(root, factory) {
  const logic = typeof module === 'object' && module.exports
    ? require('./game')
    : root.CheckersLogic;
  const api = factory(logic);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CheckersUI = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, function createUI(logic) {
  if (!logic) return {};

  const { CheckersGame, RED, BLACK, PIECES } = logic;

  function ownerOf(piece) {
    if (piece === PIECES.RED || piece === PIECES.RED_KING) return RED;
    if (piece === PIECES.BLACK || piece === PIECES.BLACK_KING) return BLACK;
    return null;
  }

  function titleCase(value) {
    return value.charAt(0).toUpperCase() + value.slice(1);
  }

  class CheckersUI {
    constructor(options = {}) {
      this.document = options.document || (typeof document !== 'undefined' ? document : null);
      if (!this.document) throw new Error('CheckersUI requires a document');
      this.game = options.game || new CheckersGame();
      this.boardElement = options.board || this.document.getElementById('board');
      if (!this.boardElement) throw new Error('CheckersUI requires a board element');
      this.selected = null;
      this.selectedMoves = [];
      this.message = null;
      this.handleBoardClick = this.handleBoardClick.bind(this);
      this.handleReset = this.handleReset.bind(this);
      this.boardElement.addEventListener('click', this.handleBoardClick);
      const resetButton = this.document.getElementById('new-game');
      if (resetButton) resetButton.addEventListener('click', this.handleReset);
      this.render();
    }

    handleBoardClick(event) {
      const square = event.target.closest('[data-row][data-col]');
      if (!square || !this.boardElement.contains(square) || this.game.winner) return;
      this.selectSquare(Number(square.dataset.row), Number(square.dataset.col));
    }

    selectSquare(row, col) {
      const destination = this.selectedMoves.find((move) => move.to.row === row && move.to.col === col);
      if (destination) {
        try {
          const result = this.game.move(destination);
          if (result.mustContinue) {
            this.selected = { ...destination.to };
            this.selectedMoves = result.continuationMoves;
            this.message = 'Capture again with the same piece';
          } else {
            this.selected = null;
            this.selectedMoves = [];
            this.message = result.promoted ? 'Crowned! Your piece is now a king.' : null;
          }
        } catch (error) {
          this.message = error.message;
        }
        this.render();
        return;
      }

      if (this.game.forcedPiece) {
        this.message = 'Complete the capture with the selected piece';
        this.render();
        return;
      }

      const piece = this.game.board[row][col];
      if (ownerOf(piece) === this.game.currentPlayer) {
        const moves = this.game.getValidMoves(row, col);
        if (moves.length) {
          this.selected = { row, col };
          this.selectedMoves = moves;
          this.message = moves[0].isJump ? 'A capture is required' : null;
        } else {
          this.selected = null;
          this.selectedMoves = [];
          this.message = 'That piece has no legal moves';
        }
      } else {
        this.selected = null;
        this.selectedMoves = [];
        this.message = piece ? `It is ${titleCase(this.game.currentPlayer)}'s turn` : 'Select one of your pieces first';
      }
      this.render();
    }

    handleReset() {
      this.game.reset();
      this.selected = null;
      this.selectedMoves = [];
      this.message = null;
      this.render();
    }

    render() {
      const legalMoves = this.game.winner ? [] : this.game.getAllValidMoves();
      const movable = new Set(legalMoves.map((move) => `${move.from.row},${move.from.col}`));
      const destinations = new Map(this.selectedMoves.map((move) => [`${move.to.row},${move.to.col}`, move]));
      const fragment = this.document.createDocumentFragment();

      for (let row = 0; row < 8; row += 1) {
        for (let col = 0; col < 8; col += 1) {
          const piece = this.game.board[row][col];
          const owner = ownerOf(piece);
          const key = `${row},${col}`;
          const square = this.document.createElement('button');
          const dark = (row + col) % 2 === 1;
          square.type = 'button';
          square.className = `square square--${dark ? 'dark' : 'light'}`;
          square.dataset.row = row;
          square.dataset.col = col;
          square.setAttribute('role', 'gridcell');
          square.setAttribute('aria-rowindex', row + 1);
          square.setAttribute('aria-colindex', col + 1);
          square.setAttribute('aria-label', this.squareLabel(row, col, piece, destinations.get(key)));

          if (this.selected && this.selected.row === row && this.selected.col === col) {
            square.classList.add('is-selected');
            square.setAttribute('aria-pressed', 'true');
          }
          if (movable.has(key)) square.classList.add('is-movable');
          if (destinations.has(key)) {
            square.classList.add('is-destination');
            if (destinations.get(key).isJump) square.classList.add('is-capture');
          }
          if (piece) {
            const pieceElement = this.document.createElement('span');
            pieceElement.className = `piece piece--${owner}`;
            if (piece === PIECES.RED_KING || piece === PIECES.BLACK_KING) pieceElement.classList.add('piece--king');
            pieceElement.setAttribute('aria-hidden', 'true');
            square.appendChild(pieceElement);
          }
          fragment.appendChild(square);
        }
      }

      this.boardElement.replaceChildren(fragment);
      this.updateStatus();
      this.updatePlayerCards();
    }

    squareLabel(row, col, piece, move) {
      const coordinate = `${String.fromCharCode(65 + col)}${8 - row}`;
      if (move) return `${coordinate}, valid ${move.isJump ? 'capture' : 'move'} destination`;
      const owner = ownerOf(piece);
      if (!owner) return `${coordinate}, empty`;
      const king = piece === PIECES.RED_KING || piece === PIECES.BLACK_KING;
      return `${coordinate}, ${owner}${king ? ' king' : ' piece'}`;
    }

    updateStatus() {
      const status = this.document.getElementById('status');
      const hint = this.document.getElementById('hint');
      if (!status) return;
      const player = titleCase(this.game.winner || this.game.currentPlayer);
      const winner = Boolean(this.game.winner);
      const detail = winner
        ? 'Start a new game to play again'
        : (this.message || (this.selected ? 'Choose a highlighted square' : 'Select a piece to move'));
      status.innerHTML = `<span class="turn-dot ${winner ? 'turn-dot--winner' : `turn-dot--${this.game.currentPlayer}`}" aria-hidden="true"></span>` +
        `<span><strong>${winner ? `${player} wins!` : `${player}'s turn`}</strong><small>${detail}</small></span>`;
      if (hint) hint.textContent = winner
        ? `${player} has won the match.`
        : (this.game.forcedPiece ? 'Complete the capture sequence with the selected piece.' : 'Select one of your pieces, then choose a highlighted square.');
    }

    updatePlayerCards() {
      for (const player of [RED, BLACK]) {
        const card = this.document.getElementById(`${player}-card`);
        const count = this.document.getElementById(`${player}-count`);
        const total = this.game.board.flat().filter((piece) => ownerOf(piece) === player).length;
        if (card) card.classList.toggle('is-active', !this.game.winner && this.game.currentPlayer === player);
        if (count) {
          count.textContent = total;
          count.setAttribute('aria-label', `${total} ${player} ${total === 1 ? 'piece' : 'pieces'}`);
        }
      }
    }

    destroy() {
      this.boardElement.removeEventListener('click', this.handleBoardClick);
      const resetButton = this.document.getElementById('new-game');
      if (resetButton) resetButton.removeEventListener('click', this.handleReset);
    }
  }

  function init(options) {
    return new CheckersUI(options);
  }

  if (typeof document !== 'undefined') {
    const boot = () => {
      if (document.getElementById('board') && !document.getElementById('board').dataset.initialized) {
        document.getElementById('board').dataset.initialized = 'true';
        init();
      }
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
    else boot();
  }

  return { CheckersUI, init };
}));
