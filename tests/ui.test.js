'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { CheckersGame, PIECES, RED, createEmptyBoard } = require('../src/game');
const { CheckersUI } = require('../src/ui');

class FakeClassList {
  constructor(element) {
    this.element = element;
  }

  values() {
    return this.element.className.split(/\s+/).filter(Boolean);
  }

  set(values) {
    this.element.className = [...new Set(values)].join(' ');
  }

  add(...names) {
    this.set([...this.values(), ...names]);
  }

  remove(...names) {
    this.set(this.values().filter((name) => !names.includes(name)));
  }

  contains(name) {
    return this.values().includes(name);
  }

  toggle(name, force) {
    const enabled = force === undefined ? !this.contains(name) : Boolean(force);
    if (enabled) this.add(name);
    else this.remove(name);
    return enabled;
  }
}

class FakeElement {
  constructor(tagName, ownerDocument) {
    this.tagName = tagName.toUpperCase();
    this.ownerDocument = ownerDocument;
    this.parentNode = null;
    this.children = [];
    this.dataset = {};
    this.attributes = new Map();
    this.listeners = new Map();
    this.className = '';
    this.classList = new FakeClassList(this);
    this.textContent = '';
    this.innerHTML = '';
  }

  appendChild(child) {
    if (child.tagName === '#FRAGMENT') {
      for (const grandchild of [...child.children]) this.appendChild(grandchild);
      child.children = [];
      return child;
    }
    child.parentNode = this;
    this.children.push(child);
    return child;
  }

  replaceChildren(...children) {
    this.children.forEach((child) => { child.parentNode = null; });
    this.children = [];
    children.forEach((child) => this.appendChild(child));
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value));
  }

  getAttribute(name) {
    return this.attributes.get(name) ?? null;
  }

  addEventListener(type, listener) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type).add(listener);
  }

  removeEventListener(type, listener) {
    this.listeners.get(type)?.delete(listener);
  }

  dispatchEvent(event) {
    event.target ||= this;
    for (const listener of this.listeners.get(event.type) || []) listener(event);
  }

  contains(candidate) {
    for (let node = candidate; node; node = node.parentNode) {
      if (node === this) return true;
    }
    return false;
  }

  closest(selector) {
    for (let node = this; node; node = node.parentNode) {
      if (selector === '[data-row][data-col]' &&
          node.dataset.row !== undefined && node.dataset.col !== undefined) return node;
    }
    return null;
  }
}

class FakeDocument {
  constructor() {
    this.elements = new Map();
  }

  createElement(tagName) {
    return new FakeElement(tagName, this);
  }

  createDocumentFragment() {
    return new FakeElement('#fragment', this);
  }

  getElementById(id) {
    return this.elements.get(id) || null;
  }

  add(id, tagName = 'div') {
    const element = this.createElement(tagName);
    element.id = id;
    this.elements.set(id, element);
    return element;
  }
}

function makeFixture(game = new CheckersGame()) {
  const document = new FakeDocument();
  const board = document.add('board');
  const reset = document.add('new-game', 'button');
  const status = document.add('status');
  const hint = document.add('hint', 'p');
  const redCard = document.add('red-card', 'aside');
  const blackCard = document.add('black-card', 'aside');
  const redCount = document.add('red-count', 'span');
  const blackCount = document.add('black-count', 'span');
  const ui = new CheckersUI({ document, board, game });
  return { document, board, reset, status, hint, redCard, blackCard, redCount, blackCount, ui };
}

function squareAt(board, row, col) {
  return board.children.find((square) =>
    Number(square.dataset.row) === row && Number(square.dataset.col) === col
  );
}

function click(element, target = element) {
  element.dispatchEvent({ type: 'click', target });
}

test('the UI renders an accessible opening board and reports the first turn', () => {
  const fixture = makeFixture();

  assert.equal(fixture.board.children.length, 64);
  assert.equal(fixture.board.children.filter((square) => square.children.length === 1).length, 24);
  assert.equal(squareAt(fixture.board, 5, 0).getAttribute('aria-label'), 'A3, red piece');
  assert.match(fixture.status.innerHTML, /Red's turn/);
  assert.equal(fixture.redCount.textContent, 12);
  assert.equal(fixture.blackCount.textContent, 12);
  assert.equal(fixture.redCard.classList.contains('is-active'), true);
  assert.equal(fixture.blackCard.classList.contains('is-active'), false);

  fixture.ui.destroy();
});

test('selecting and moving a piece updates destinations, the board, and turn indicators', () => {
  const fixture = makeFixture();
  click(fixture.board, squareAt(fixture.board, 5, 0));

  assert.equal(squareAt(fixture.board, 5, 0).classList.contains('is-selected'), true);
  assert.equal(squareAt(fixture.board, 4, 1).classList.contains('is-destination'), true);
  assert.equal(squareAt(fixture.board, 4, 1).getAttribute('aria-label'), 'B4, valid move destination');

  click(fixture.board, squareAt(fixture.board, 4, 1));

  assert.equal(squareAt(fixture.board, 5, 0).children.length, 0);
  assert.equal(squareAt(fixture.board, 4, 1).children[0].classList.contains('piece--red'), true);
  assert.match(fixture.status.innerHTML, /Black's turn/);
  assert.equal(fixture.redCard.classList.contains('is-active'), false);
  assert.equal(fixture.blackCard.classList.contains('is-active'), true);

  fixture.ui.destroy();
});

test('a winning capture reports the result and New game restores all UI state', () => {
  const board = createEmptyBoard();
  board[5][0] = PIECES.RED;
  board[4][1] = PIECES.BLACK;
  const fixture = makeFixture(new CheckersGame({ board, currentPlayer: RED }));

  click(fixture.board, squareAt(fixture.board, 5, 0));
  click(fixture.board, squareAt(fixture.board, 3, 2));

  assert.match(fixture.status.innerHTML, /Red wins!/);
  assert.equal(fixture.hint.textContent, 'Red has won the match.');
  assert.equal(fixture.blackCount.textContent, 0);
  assert.equal(fixture.redCard.classList.contains('is-active'), false);
  assert.equal(fixture.blackCard.classList.contains('is-active'), false);

  click(fixture.reset);

  assert.match(fixture.status.innerHTML, /Red's turn/);
  assert.equal(fixture.redCount.textContent, 12);
  assert.equal(fixture.blackCount.textContent, 12);
  assert.equal(fixture.redCard.classList.contains('is-active'), true);
  assert.equal(fixture.board.children.filter((square) => square.children.length === 1).length, 24);

  fixture.ui.destroy();
});

test('the page includes reset controls, turn markers, and a live match summary', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, '..', 'public', 'style.css'), 'utf8');

  assert.match(html, /id="new-game"/);
  assert.equal((html.match(/class="current-turn"/g) || []).length, 2);
  assert.match(html, /class="game-summary"/);
  assert.match(html, /id="summary-turn"/);
  assert.match(html, /MutationObserver/);
  assert.match(css, /\.player-card\.is-active \.current-turn/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
});
