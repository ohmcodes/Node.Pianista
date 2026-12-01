import test from 'node:test';
import assert from 'node:assert/strict';
import { transcribe, guessBpm, notesToLesson } from '../public/js/shared/transcribe.js';
import { musicXmlToLesson } from '../public/js/shared/musicxml.js';

const sr = 22050;
function tone(freqs, secs, amp = 0.4) { const n = Math.floor(secs * sr); const x = new Float32Array(n); for (const f of freqs) for (let i = 0; i < n; i++) x[i] += (amp / freqs.length) * Math.sin((2 * Math.PI * f * i) / sr); return x; }
const cat = (...a) => { const o = new Float32Array(a.reduce((s, x) => s + x.length, 0)); let p = 0; for (const x of a) { o.set(x, p); p += x.length; } return o; };
const gap = () => new Float32Array(Math.floor(0.25 * sr));

test('transcribes a melody and a chord from synthetic audio', async () => {
  const x = cat(tone([261.63], 0.8), gap(), tone([329.63], 0.8), gap(), tone([261.63, 329.63, 392], 1.2), gap());
  const notes = await transcribe(x, sr);
  const mids = notes.map((n) => n.midi);
  assert.ok(mids.includes(60) && mids.includes(64) && mids.includes(67), `got ${mids}`);
  const first = notes.find((n) => n.midi === 60); assert.ok(first.t < 0.35 && first.d > 0.5, JSON.stringify(first));
  const second = notes.find((n) => n.midi === 64); assert.ok(Math.abs(second.t - 1.05) < 0.2, JSON.stringify(second));
  const chord = notes.filter((n) => n.t > 1.9); assert.deepEqual(chord.map((n) => n.midi).sort(), [60, 64, 67]);
});

test('guessBpm finds a steady grid and notesToLesson quantizes', () => {
  const notes = Array.from({ length: 16 }, (_, i) => ({ t: i * 0.5, d: 0.4, midi: 60 + (i % 4) })); // 120 bpm quarters
  const bpm = guessBpm(notes); assert.ok(bpm === 120 || bpm === 60, String(bpm));
  const l = notesToLesson(notes, 120); assert.equal(l.noteCount, 16); assert.equal(l.tracks[0].notes[1].t, 1);
});

test('MusicXML import: pitches, chords, backup, staves, tempo', () => {
  const xml = `<?xml version="1.0"?><score-partwise><work><work-title>Test &amp; Tune</work-title></work><part-list/><part id="P1">
  <measure number="1"><attributes><divisions>2</divisions><staves>2</staves></attributes><direction><sound tempo="90"/></direction>
    <note><pitch><step>C</step><octave>5</octave></pitch><duration>2</duration><staff>1</staff><lyric><text>la</text></lyric></note>
    <note><chord/><pitch><step>E</step><alter>1</alter><octave>5</octave></pitch><duration>2</duration><staff>1</staff></note>
    <note><rest/><duration>2</duration></note>
    <backup><duration>4</duration></backup>
    <note><pitch><step>C</step><octave>3</octave></pitch><duration>4</duration><staff>2</staff></note></measure></part></score-partwise>`;
  const l = musicXmlToLesson(xml);
  assert.equal(l.bpm, 90); assert.deepEqual(l.hands, ['R', 'L']);
  const R = l.tracks[0].notes; assert.deepEqual(R.map((n) => [n.t, n.midi]), [[0, 72], [0, 77]]); assert.equal(R[0].lyric, 'la');
  assert.deepEqual(l.tracks[1].notes.map((n) => [n.t, n.midi, n.d > 1.9]), [[0, 48, true]]);
});
