import test from 'node:test';
import assert from 'node:assert/strict';
import { Player } from '../public/js/engine/player.js';
import { sustain } from '../public/js/audio/sustain.js';

const sheet = () => ({ bpm: 120, duration: 8, timeSig: [4, 4], tracks: [{ hand: 'R', notes: [{ t: 0, d: 1, midi: 60 }, { t: 0, d: 1, midi: 64 }, { t: 1, d: 1, midi: 67 }] }] });
await new Promise((r) => setTimeout(r, 800)); // performance.now() must exceed the 700 ms chord look-back so 'nothing heard yet' is really nothing
const make = (settings = {}) => { const heard = []; const p = new Player({ noteOn: (m) => heard.push(m), resume() {} }); p.load(sheet()); p.applySettings(settings); p.pos = 0; p.running = true; return { p, heard }; };

test('wait mode: with the chord shortcut one key of a 2-key chord is enough, and the other note sounds', () => {
  const { p, heard } = make({ mode: 'wait', chordAssist: true });
  p.update(0.01); assert.ok(p.waiting);
  p.noteOn(60, 'held');
  assert.equal(p.events.filter((e) => e.state === 'hit').length, 2);
  assert.ok(heard.includes(64), 'the skipped chord note is played for the player');
});

test('wait mode: without the shortcut both chord keys are required', () => {
  const { p } = make({ mode: 'wait', chordAssist: false });
  p.update(0.01); p.noteOn(60, 'held');
  assert.equal(p.events.filter((e) => e.state === 'hit').length, 0);
  p.noteOn(64, 'held'); assert.equal(p.events.filter((e) => e.state === 'hit').length, 2);
});

test('wait mode: a wrong key does not complete the chord', () => {
  const { p } = make({ mode: 'wait', chordAssist: true });
  p.update(0.01); p.noteOn(61, 'held');
  assert.equal(p.events.filter((e) => e.state === 'hit').length, 0);
});

test('follow mode: first key of a chord grades the whole chord', () => {
  const { p } = make({ mode: 'follow', chordAssist: true });
  p.pos = 0; p.noteOn(64, 'held');
  assert.equal(p.stats.perfect, 2);
});

test('wrong keys never cost score, combo or accuracy', () => {
  const { p } = make({ mode: 'follow', chordAssist: true });
  p.noteOn(60, 'held'); const before = { ...p.stats }; const acc = p.accuracy;
  for (const m of [30, 31, 99, 100]) p.noteOn(m, 'held');
  assert.equal(p.stats.score, before.score); assert.equal(p.stats.combo, before.combo); assert.equal(p.accuracy, acc);
  assert.equal(p.stats.bad, before.bad); assert.equal(p.stats.missed, before.missed);
});

test('sustain pedal: sources are independent and subscribers hear changes', () => {
  const seen = []; const off = sustain.subscribe((on) => seen.push(on));
  sustain.set(true, 'midi'); sustain.set(true, 'kbd'); sustain.set(false, 'midi'); assert.equal(sustain.on, true);
  sustain.set(false, 'kbd'); assert.equal(sustain.on, false); assert.deepEqual(seen, [true, false]); off();
});

test('sustain modes: toggle latches on press, off ignores the pedal', () => {
  sustain.setMode('toggle'); sustain.set(true, 'midi'); sustain.set(false, 'midi'); assert.equal(sustain.on, true);
  sustain.set(true, 'midi'); assert.equal(sustain.on, false);
  sustain.setMode('off'); sustain.set(true, 'midi'); assert.equal(sustain.on, false);
  sustain.setMode('hold'); sustain.set(true, 'midi'); assert.equal(sustain.on, true); sustain.set(false, 'midi'); assert.equal(sustain.on, false);
});

test('auto sustain mode is accepted and counts as an active indicator', () => {
  sustain.setMode('auto'); assert.equal(sustain.on, false); assert.equal(sustain.active, true); sustain.setMode('hold'); assert.equal(sustain.active, false);
});

test('strict chords: keys pressed seconds apart do not count, together they do', async () => {
  const { p } = make({ mode: 'wait', chordAssist: false });
  p.update(0.01); p.noteOn(60, 'held'); await new Promise((r) => setTimeout(r, 650)); p.noteOn(64, 'held');
  assert.equal(p.events.filter((e) => e.state === 'hit').length, 0, 'sequential presses are not a chord');
  p.noteOn(60, 'held'); assert.equal(p.events.filter((e) => e.state === 'hit').length, 2, 're-pressing together completes it');
});

test('midi hotkeys: learn binds a pad, handler fires, bound note is consumed, CC buttons edge-trigger', async () => {
  globalThis.localStorage ??= { getItem: () => null, setItem() {} };
  const { midimap } = await import('../public/js/audio/midimap.js');
  let hits = 0, vol = -1; midimap.register({ record: () => hits++, volume: (v) => { vol = v; } });
  midimap.learn('record', () => {}); assert.equal(midimap.handle([0x90, 36, 100]), true);
  assert.equal(midimap.handle([0x90, 36, 100]), true); assert.equal(hits, 1);
  assert.equal(midimap.handle([0x80, 36, 0]), true);
  assert.equal(midimap.handle([0x90, 60, 100]), false, 'unbound keys still play');
  midimap.handle([0xb0, 7, 127]); assert.equal(vol, 1);
  midimap.set('record', { t: 'c', n: 20 }); midimap.handle([0xb0, 20, 127]); midimap.handle([0xb0, 20, 127]); midimap.handle([0xb0, 20, 0]); midimap.handle([0xb0, 20, 127]); assert.equal(hits, 3);
});

test('midi hotkeys: endless encoders step once per tick, pot knobs step per several ticks, hold actions press and release', async () => {
  globalThis.localStorage ??= { getItem: () => null, setItem() {} };
  const { midimap } = await import('../public/js/audio/midimap.js');
  const steps = []; const holds = []; midimap.register({ octave: (d) => steps.push(d), pedal: (v) => holds.push(v) });
  midimap.set('octave', { t: 'c', n: 30 }); midimap.set('pedal', { t: 'n', n: 90 });
  for (const v of [1, 1, 1, 127]) midimap.handle([0xb0, 30, v]); assert.deepEqual(steps, [1, 1, -1], 'endless encoder: once detected, 1 = up and 127 = down per tick');
  steps.length = 0; midimap.set('octave', { t: 'c', n: 31 }); for (let v = 40; v <= 70; v++) midimap.handle([0xb0, 31, v]);
  assert.ok(steps.length >= 1 && steps.length <= 3 && steps.every((d) => d === 1), 'absolute knob turned up: a few +1 steps');
  midimap.handle([0x90, 90, 100]); midimap.handle([0x80, 90, 0]); assert.deepEqual(holds, [1, 0]);
});
