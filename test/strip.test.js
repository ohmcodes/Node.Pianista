import test from 'node:test';
import assert from 'node:assert/strict';
import { diatonic, isSharp, stripPage } from '../public/js/engine/strip.js';

test('strip: staff positions', () => {
  assert.equal(diatonic(60), 35); // middle C
  assert.equal(diatonic(64), 37); // E4 = treble bottom line
  assert.equal(diatonic(57), 33); // A3 = bass top line
  assert.equal(diatonic(61), diatonic(60)); // C# shares C's line
  assert.ok(isSharp(61) && !isSharp(62));
});

test('strip: page sweeps and flips every two bars', () => {
  assert.deepEqual(stripPage(0, [4, 4]), { start: 0, end: 8, span: 8, bar: 4 });
  assert.equal(stripPage(7.9, [4, 4]).start, 0);
  assert.equal(stripPage(8, [4, 4]).start, 8);
  assert.equal(stripPage(5, [3, 4]).start, 0);
  assert.equal(stripPage(6, [3, 4]).start, 6);
});
