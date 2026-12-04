'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { PLAYER_COLORS, RED, BLACK } = require('../src/game');

test('first player checkers are green instead of red', () => {
  assert.equal(PLAYER_COLORS[RED], 'green');
  assert.notEqual(PLAYER_COLORS[RED], 'red');
});

test('black player checkers are yellow', () => {
  assert.equal(PLAYER_COLORS[BLACK], 'yellow');
  assert.notEqual(PLAYER_COLORS[BLACK], 'black');
});
