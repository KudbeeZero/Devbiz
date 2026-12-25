/* =====================================================================
 * Kudbee Abyss - fx.js (SOUND)
 * Everything is made in the browser (no audio files): a reverb, a slow pad chord
 * that follows the mood of the scene, a breathy flute that wanders a pentatonic
 * scale on its own and plays the Song of Recall, and one closing sound per ending.
 * Nothing starts until a tap (browsers keep audio locked until then).
 * ===================================================================== */
var ABY = window.ABY = window.ABY || {};

ABY.Audio = (function () {
  var A = { ctx: null, muted: false, started: false };
  var master, dry, wet, padBus, roomBus, hiss = null, roomNow = null, nextBit = 0, nextTick = 0, nextBeat = 0, padNow = null, lastPhrase = 0, duck = 1;
  var SCALE = [220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99];       // A minor pentatonic
  var PADS = {                                                                                   // Hz of the chord under each mood
    void: [55, 82.4, 110, 130.8], spire: [73.4, 110, 146.8, 174.6], dusk: [87.3, 130.8, 174.6, 207.7],
    gate: [55, 82.4, 123.5, 164.8], dawn: [65.4, 98, 164.8, 261.6], dark: [58.3, 87.3, 92.5, 138.6],
  };

  function impulse(c, secs) {
    var n = Math.floor(c.sampleRate * secs), b = c.createBuffer(2, n, c.sampleRate);
    for (var ch = 0; ch < 2; ch++) { var d = b.getChannelData(ch); for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6); }
    return b;
  }

  A.init = function () {
    if (A.ctx) { if (A.ctx.state === 'suspended') A.ctx.resume(); return; }
    var C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try { A.ctx = new C(); } catch (e) { return; }
    var c = A.ctx, comp = c.createDynamicsCompressor();
    master = c.createGain(); master.gain.value = A.muted ? 0 : 0.8 * A.vol; master.connect(comp); comp.connect(c.destination);
    dry = c.createGain(); dry.connect(master);
    var conv = c.createConvolver(); conv.buffer = impulse(c, 2.8); wet = c.createGain(); wet.gain.value = 0.55; wet.connect(conv); conv.connect(master);
    padBus = c.createGain(); padBus.gain.value = 0.5; padBus.connect(dry); padBus.connect(wet);
    roomBus = c.createGain(); roomBus.gain.value = 1; roomBus.connect(dry); roomBus.connect(wet);
    A.started = true; A.room(A.roomKey);
  };
  A.vol = 1;                                                                                  // the player's sound level (a multiplier on the master gain)
  A.setMuted = function (m) { A.muted = !!m; if (master) master.gain.setTargetAtTime(A.muted ? 0 : 0.8 * A.vol, A.ctx.currentTime, 0.05); };
  A.setVol = function (v) { A.vol = v; if (master && !A.muted) master.gain.setTargetAtTime(0.8 * A.vol, A.ctx.currentTime, 0.05); };
  A.duck = function (v) { duck = v; if (padBus) padBus.gain.setTargetAtTime(0.5 * v, A.ctx.currentTime, 0.4); if (roomBus) roomBus.gain.setTargetAtTime(v < 1 ? 0 : 1, A.ctx.currentTime, 0.4); };

  // one note of the flute: a soft sine with a little triangle, vibrato and a breath of noise
  A.flute = function (freq, dur, vol, at, bright) {
    if (!A.ctx || A.muted) return;
    var c = A.ctx, t = c.currentTime + (at || 0), o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
    o.type = 'sine'; o2.type = 'triangle'; o.frequency.value = freq; o2.frequency.value = freq * 2;
    lfo.frequency.value = 5 + Math.random(); lg.gain.value = freq * 0.006; lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
    var g2 = c.createGain(); g2.gain.value = bright ? 0.22 : 0.1; o2.connect(g2); g2.connect(g); o.connect(g);
    var v = (vol || 0.2) * duck * 1;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.06); g.gain.setTargetAtTime(v * 0.7, t + 0.1, dur * 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(dry); g.connect(wet);
    var nb = c.createBuffer(1, c.sampleRate * 0.12, c.sampleRate), nd = nb.getChannelData(0); for (var i = 0; i < nd.length; i++) nd[i] = (Math.random() * 2 - 1) * (1 - i / nd.length);
    var ns = c.createBufferSource(), bp = c.createBiquadFilter(), ng = c.createGain(); ns.buffer = nb; bp.type = 'bandpass'; bp.frequency.value = freq * 3; bp.Q.value = 2; ng.gain.value = v * 0.35;
    ns.connect(bp); bp.connect(ng); ng.connect(dry); ns.start(t);
    o.start(t); o2.start(t); lfo.start(t); var end = t + dur + 0.05; o.stop(end); o2.stop(end); lfo.stop(end);
  };

  A.tone = function (freq, dur, type, vol, slideTo, at) {
    if (!A.ctx || A.muted) return;
    var c = A.ctx, t = c.currentTime + (at || 0), o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t); if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.1, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dry); g.connect(wet); o.start(t); o.stop(t + dur + 0.03);
  };

  // a pad: four soft saws per note through a low-pass; the old chord fades out as the new one fades in
  A.pad = function (mood) {
    if (!A.ctx) return; var c = A.ctx, notes = PADS[mood] || PADS.void; if (padNow && padNow.mood === mood) return;
    if (padNow) { var old = padNow; old.g.gain.setTargetAtTime(0.0001, c.currentTime, 1.4); setTimeout(function () { old.o.forEach(function (o) { try { o.stop(); } catch (e) {} }); }, 6500); }
    var g = c.createGain(), lp = c.createBiquadFilter(), os = []; lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = 0.6;
    g.gain.value = 0.0001; g.gain.setTargetAtTime(0.16, c.currentTime, 1.8); lp.connect(g); g.connect(padBus);
    var lf = c.createOscillator(), lg = c.createGain(); lf.frequency.value = 0.07; lg.gain.value = 180; lf.connect(lg); lg.connect(lp.frequency); lf.start(); os.push(lf);
    notes.forEach(function (f, i) { [-6, 5].forEach(function (d) { var o = c.createOscillator(), og = c.createGain(); o.type = i < 2 ? 'sawtooth' : 'triangle'; o.frequency.value = f; o.detune.value = d; og.gain.value = i < 2 ? 0.18 : 0.12; o.connect(og); og.connect(lp); o.start(); os.push(o); }); });
    padNow = { mood: mood, g: g, o: os };
  };

  // the room behind the voice (the sound of alive.js's scenes): a bed of filtered noise that never stops, and small sounds that come and go in roomTick.
  // WREN rain on her window; SORREL a clock and a child humming; CHOIR deep water and murmurs; EYE something breathing; NIGHT a dark scene, wind and a drip. '' is silence.
  var ROOMS = {                                                                                  // [filter, Hz, Q, gain, how fast it swells, how far (Hz)]
    WREN: [['highpass', 2600, 0.5, 0.020, 0.11, 500], ['lowpass', 420, 0.5, 0.045, 0.07, 120]], SORREL: [['lowpass', 240, 0.6, 0.060, 0.05, 60]],
    CHOIR: [['lowpass', 210, 2.5, 0.130, 0.16, 110], ['bandpass', 640, 5, 0.030, 0.09, 260]], EYE: [['bandpass', 190, 2.2, 0.120, 0.23, 90], ['bandpass', 2300, 6, 0.012, 0.31, 700]], NIGHT: [['bandpass', 330, 3, 0.070, 0.08, 150]],
    ECHO: [['lowpass', 120, 3, 0.110, 0.05, 20], ['bandpass', 1050, 9, 0.016, 0.13, 260]],
  };
  A.roomKey = '';
  A.room = function (key) {
    key = ROOMS[key] ? key : ''; A.roomKey = key; if (!A.ctx || (roomNow ? roomNow.key : '') === key) return;
    var c = A.ctx, t = c.currentTime;
    if (roomNow) { var old = roomNow; old.g.gain.setTargetAtTime(0.0001, t, 0.5); old.n.forEach(function (n) { try { n.stop(t + 3); } catch (e) {} }); roomNow = null; }
    if (!key) return;
    if (!hiss) { hiss = c.createBuffer(1, c.sampleRate * 3, c.sampleRate); var d = hiss.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    var g = c.createGain(), ns = []; g.gain.value = 0.0001; g.gain.setTargetAtTime(1, t, 1.1); g.connect(roomBus);
    ROOMS[key].forEach(function (r) { var s = c.createBufferSource(), f = c.createBiquadFilter(), v = c.createGain(), lf = c.createOscillator(), lg = c.createGain(); s.buffer = hiss; s.loop = true; f.type = r[0]; f.frequency.value = r[1]; f.Q.value = r[2]; v.gain.value = r[3]; lf.frequency.value = r[4]; lg.gain.value = r[5]; lf.connect(lg); lg.connect(f.frequency); s.connect(f); f.connect(v); v.connect(g); s.start(t, Math.random() * 2); lf.start(); ns.push(s, lf); });
    roomNow = { key: key, g: g, n: ns }; nextBit = 0; nextTick = 0;
  };
  // called every frame in the chat: the small sounds of the room, and her heart once the dread is 3 or more (faster and louder as it climbs)
  A.roomTick = function (now, dread) {
    if (!A.ctx || A.muted) return; var k = A.roomKey, R = Math.random;
    if (dread >= 3 && now > nextBeat) { var hv = 0.05 + (dread - 3) * 0.045; nextBeat = now + 1150 - (dread - 3) * 170; A.beats = (A.beats || 0) + 1; A.tone(92, 0.16, 'sine', hv * 1.6, 46); A.tone(74, 0.2, 'sine', hv, 40, 0.24); }
    if (k === 'SORREL' && now > nextTick) { nextTick = now + 1000; A.tick = !A.tick; A.tone(A.tick ? 1900 : 1500, 0.03, 'triangle', 0.018); }
    if (!k || now < nextBit) return; var first = !nextBit; nextBit = now + 4500 + R() * 5000; if (first) return;
    if (k === 'WREN') { for (var i = 0; i < 4; i++) A.tone(1400 + R() * 1600, 0.05, 'sine', 0.012, 900, R() * 1.8); if (R() < 0.25) A.noise(3.2, 0.06, 130, 55, 0.7); }                      // drops on the sill, sometimes far thunder
    else if (k === 'SORREL') { if (R() < 0.6) [5, 3, 5, 6, 5, 3, 2].slice(0, 4 + (R() * 4 | 0)).forEach(function (n, j) { A.tone(SCALE[n] * 1.5, 0.5, 'sine', 0.014, null, j * 0.42); }); else A.noise(0.9, 0.03, 900, 1500, 2); }   // humming, or a breath through the mouth
    else if (k === 'CHOIR') { [0, 1, 2].forEach(function (j) { var f = 130 + R() * 120; A.tone(f, 1.5 + R(), 'triangle', 0.018, f * (0.86 + R() * 0.2), j * 0.35 + R() * 0.3); }); for (var b = 0; b < 5; b++) A.tone(300 + R() * 300, 0.09, 'sine', 0.02, 900, 1.2 + b * 0.13); }   // voices under the water, then bubbles
    else if (k === 'ECHO') { if (R() < 0.5) [0, 1].forEach(function (j) { A.tone(440, 0.42, 'sine', 0.010, null, j * 0.62); A.tone(480, 0.42, 'sine', 0.010, null, j * 0.62); }); else for (var h = 0; h < 4; h++) A.tone(620 + (R() * 5 | 0) * 110, 0.07, 'square', 0.004, null, h * 0.13); }   // a phone ringing in another building, or a number being dialled
    else if (k === 'EYE') { A.noise(1.7, 0.05, 1500, 2600, 3); A.noise(1.9, 0.045, 1800, 700, 3, 1.9); }                                                                                 // in, and out
    else { A.tone(1700 + R() * 300, 0.06, 'sine', 0.035, 760); if (R() < 0.3) A.tone(58, 1.6, 'triangle', 0.05, 44, 0.8); }
  };

  // while the story is quiet, the flute wanders: three or four soft notes now and then
  A.wander = function (nowMs, mood) {
    if (!A.ctx || A.muted || nowMs - lastPhrase < 7000 + Math.random() * 5000) return; lastPhrase = nowMs;
    var base = mood === 'dark' ? 0 : mood === 'dawn' ? 4 : 2, n = 3 + (Math.random() * 2 | 0), i = base + (Math.random() * 3 | 0);
    for (var k = 0; k < n; k++) { i = Math.max(0, Math.min(SCALE.length - 1, i + (Math.random() < 0.5 ? -1 : 1) * (1 + (Math.random() * 2 | 0)))); A.flute(SCALE[i] * (mood === 'dark' ? 0.5 : 1), 1.4 + Math.random(), 0.07, k * 0.7); }
  };

  // filtered noise: breath, static, a gust, a scream (f0 -> f1 is the filter sweep)
  A.noise = function (dur, vol, f0, f1, q, at, type) {
    if (!A.ctx || A.muted) return; var c = A.ctx, t = c.currentTime + (at || 0), n = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    var src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); src.buffer = b; f.type = type || 'bandpass'; f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur); f.Q.value = q || 1;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.06, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); src.connect(f); f.connect(g); g.connect(dry); g.connect(wet); src.start(t);
  };
  var last = {};
  A.sfx = function (name) {
    if (!A.ctx || A.muted) return; var now = performance.now(); if (now - (last[name] || 0) < 30) return; last[name] = now;
    switch (name) {
      case 'choice': A.tone(392, 0.35, 'sine', 0.09, 784); A.tone(587, 0.5, 'sine', 0.07, 1174, 0.06); A.flute(SCALE[5], 0.9, 0.08, 0.04); break;
      case 'ding': A.tone(988, 0.16, 'sine', 0.08, 1318); A.tone(1318, 0.28, 'sine', 0.06, 1568, 0.09); break;
      case 'send': A.tone(520, 0.12, 'sine', 0.07, 880); break;
      case 'rewind': A.noise(1.3, 0.1, 5200, 260, 1.2); [9, 7, 5, 3, 2, 0].forEach(function (s, i) { A.flute(SCALE[s] * 0.5, 0.7, 0.07, i * 0.13, true); }); A.tone(1760, 1.2, 'sine', 0.04, 220); break;   // the clock runs back: a falling sweep and a falling scale
      case 'forward': A.noise(1.3, 0.1, 240, 5200, 1.2); [0, 2, 3, 5, 7, 9].forEach(function (s, i) { A.flute(SCALE[s] * 2, 0.7, 0.06, i * 0.13, true); }); A.tone(220, 1.2, 'sine', 0.04, 1760); break;   // and ahead: a rising sweep and a rising scale
      case 'pick': A.tone(98, 0.22, 'sine', 0.18, 49); A.tone(784, 0.2, 'triangle', 0.07, 1046, 0.01); A.tone(1175, 0.42, 'sine', 0.05, 1568, 0.07); A.noise(0.3, 0.05, 7000, 2600, 2, 0.02); break;   // a reply lands: a soft thump, a bright struck chime, a shimmer
      case 'pickdark': A.tone(62, 0.6, 'sawtooth', 0.12, 36); A.tone(466, 0.5, 'sine', 0.05, 440, 0.03); A.tone(494, 0.5, 'sine', 0.05, 466, 0.03); A.noise(0.7, 0.08, 700, 3200, 1.5, 0.06); break;   // a frightening one: low, sour, a breath drawn in
      case 'ring2': A.tone(988, 0.12, 'square', 0.05); A.tone(740, 0.12, 'square', 0.05, null, 0.13); A.tone(988, 0.12, 'square', 0.05, null, 0.36); A.tone(740, 0.12, 'square', 0.05, null, 0.49); A.tone(55, 0.7, 'sawtooth', 0.08, 41); A.noise(0.5, 0.05, 2400, 600, 1, 0.1); break;   // a call that will not stop: harsher, lower, closer
      case 'click': A.tone(2400, 0.02, 'square', 0.03); break;
      case 'ring': A.tone(1046, 0.14, 'square', 0.035); A.tone(784, 0.14, 'square', 0.035, null, 0.16); A.tone(1046, 0.14, 'square', 0.035, null, 0.5); A.tone(784, 0.14, 'square', 0.035, null, 0.66); break;
      case 'creep': A.tone(90, 1.4, 'sawtooth', 0.05, 58); A.noise(1.2, 0.05, 700, 260, 2); break;
      case 'whisper': A.noise(1.5, 0.09, 2600, 1700, 3.2); A.noise(1.1, 0.06, 3400, 2100, 4, 0.5); break;
      case 'glitch': A.noise(0.06, 0.16, 3000, 800, 1); A.noise(0.05, 0.14, 600, 4000, 1, 0.1); A.noise(0.08, 0.12, 2000, 300, 1, 0.22); A.tone(220, 0.1, 'square', 0.04, 90, 0.05); break;
      case 'jump': A.noise(0.5, 0.55, 5000, 260, 0.7); A.tone(70, 0.6, 'sawtooth', 0.22, 38); A.tone(1500, 0.2, 'square', 0.08, 300); break;
      case 'eyes': A.tone(41, 3.2, 'sine', 0.3, 27); A.tone(61, 3, 'sine', 0.12, 40, 0.2); A.noise(2.8, 0.18, 160, 90, 0.7); break;
      case 'blackfx': A.tone(120, 1.8, 'sine', 0.22, 30); A.noise(1.6, 0.1, 900, 80, 1); break;
      case 'hollow': A.tone(82, 3.4, 'sawtooth', 0.12, 41); A.noise(3, 0.07, 2200, 900, 3); break;
      case 'eye': A.tone(41, 3.6, 'sine', 0.3, 27); A.flute(SCALE[0], 4, 0.1, 0.4); A.noise(3, 0.14, 140, 70, 0.7); break;
      case 'mirror': [5, 3, 0].forEach(function (s, i) { A.flute(SCALE[s], 3, 0.1, i * 0.6, true); }); A.tone(55, 3.5, 'sine', 0.08); break;
      case 'betrayal': A.flute(SCALE[4], 2.5, 0.12); A.flute(SCALE[4] * 1.06, 2.5, 0.09, 0.5); A.tone(98, 3, 'sawtooth', 0.06, 70, 0.5); break;
      case 'tick': A.tone(1400 + Math.random() * 400, 0.025, 'sine', 0.012); break;
      case 'chapter': A.flute(SCALE[2], 1.6, 0.12); A.flute(SCALE[5], 1.8, 0.1, 0.25); A.flute(SCALE[8], 2.2, 0.08, 0.5); break;
      case 'miss': A.tone(150, 0.2, 'sawtooth', 0.05, 90); break;
      case 'ui': A.tone(660, 0.08, 'sine', 0.06, 880); break;
      case 'dawn': [0, 2, 4, 5, 7, 9].forEach(function (s, i) { A.flute(SCALE[s], 2.4, 0.13, i * 0.28, true); }); break;
      case 'song': [0, 2, 3, 5, 7, 9, 8, 9].forEach(function (s, i) { A.flute(SCALE[s], 2.6, 0.14, i * 0.22, true); }); A.tone(110, 3, 'sine', 0.1, 220); break;
      case 'echo': [9, 7, 5, 9, 8, 6].forEach(function (s, i) { A.flute(SCALE[s], 3, 0.1, i * 0.3, true); A.tone(SCALE[s] * 2, 2.5, 'sine', 0.04, null, i * 0.3); }); break;
      case 'silence': A.flute(SCALE[0], 4.5, 0.12); A.tone(55, 4, 'sine', 0.08, 40); break;
      case 'daybreak': [0, 2, 4, 5, 7, 9, 11].forEach(function (s, i) { A.flute(SCALE[s % SCALE.length], 3, 0.13, i * 0.3, true); }); A.tone(220, 3.5, 'sine', 0.08, 440); break;
      case 'keeper': A.tone(55, 4, 'sine', 0.2, 41); A.flute(SCALE[0], 4.5, 0.09, 0.4); A.noise(3, 0.05, 400, 120, 0.8); break;
      case 'loop': A.tone(1318, 0.12, 'square', 0.04); A.tone(1318, 0.12, 'square', 0.04, null, 0.9); A.noise(1.6, 0.08, 2400, 300, 1, 1.6); A.tone(74, 3, 'sawtooth', 0.1, 50, 1.6); break;
      case 'chorus': [0, 2, 3, 5, 7, 9, 10, 12].forEach(function (s, i) { A.flute(SCALE[s % SCALE.length], 3, 0.13, i * 0.25, true); }); A.tone(110, 4, 'sine', 0.12, 220); A.tone(165, 4, 'sine', 0.06, 330, 0.3); break;
      case 'watched': A.tone(48, 4, 'sine', 0.2, 30); A.noise(3, 0.07, 3000, 200, 2); A.tone(1760, 0.1, 'square', 0.03, null, 1.4); break;
      case 'names': [9, 7, 5, 3, 2, 0].forEach(function (s, i) { A.flute(SCALE[s], 3, 0.12, i * 0.4, true); }); A.tone(110, 4.5, 'sine', 0.08, 165, 1.6); break;
      case 'caller': A.tone(1318, 0.1, 'square', 0.04); A.tone(1568, 0.1, 'square', 0.04, null, 0.15); A.tone(62, 3.5, 'sine', 0.2, 40, 0.6); A.noise(2.4, 0.06, 2600, 300, 1, 0.8); break;
      case 'drowned': [0, 2, 3, 5, 3, 2, 0].forEach(function (s, i) { A.flute(SCALE[s] * 0.5, 3.4, 0.09, i * 0.55, true); }); A.noise(4, 0.1, 500, 120, 0.6); A.tone(41, 4, 'sine', 0.2, 30); break;
      case 'warned': [0, 2, 4, 5, 7, 9, 11, 12].forEach(function (s, i) { A.flute(SCALE[s % SCALE.length], 2.6, 0.12, i * 0.22, true); }); A.tone(1318, 0.2, 'sine', 0.05, null, 1.9); A.tone(1568, 0.2, 'sine', 0.05, null, 2.1); break;
      case 'nightline': A.tone(440, 0.5, 'sine', 0.06, null); A.tone(440, 0.5, 'sine', 0.06, null, 0.8); A.flute(SCALE[2], 4, 0.09, 1.6, true); A.tone(82, 4, 'sine', 0.1, 70); break;
      case 'passed': A.tone(1318, 0.1, 'square', 0.04); A.noise(0.4, 0.1, 2200, 200, 1, 0.3); A.tone(55, 4, 'sine', 0.18, 36, 0.5); A.tone(1175, 0.1, 'square', 0.03, null, 1.6); break;
      case 'firstpage': [2, 3, 5, 3, 2].forEach(function (s, i) { A.flute(SCALE[s] * 2, 2.4, 0.07, i * 0.45, true); }); A.tone(82, 4, 'sine', 0.1, 98); break;
      case 'cradle': [5, 3, 2, 0].forEach(function (s, i) { A.flute(SCALE[s] * 2, 3, 0.08, i * 0.6, true); }); A.tone(48, 4.5, 'sine', 0.18, 36, 0.8); A.noise(2.4, 0.05, 900, 200, 1, 1.2); break;
      case 'seventh': [0, 2, 3, 5, 7, 9, 10, 12, 14].forEach(function (s, i) { A.flute(SCALE[s % SCALE.length] * (s >= SCALE.length ? 2 : 1), 3.2, 0.13, i * 0.24, true); }); A.tone(110, 5, 'sine', 0.12, 220); A.tone(165, 5, 'sine', 0.07, 330, 0.4); A.tone(1318, 0.3, 'sine', 0.05, null, 2.6); break;
      case 'throne': A.tone(55, 4.5, 'sawtooth', 0.08, 41); [0, 3, 5].forEach(function (s, i) { A.flute(SCALE[s], 4, 0.1, i * 0.7, true); }); A.noise(3, 0.04, 600, 200, 1); break;
      case 'again': A.tone(1318, 0.12, 'square', 0.04); A.tone(1318, 0.12, 'square', 0.04, null, 0.6); A.tone(1318, 0.12, 'square', 0.04, null, 1.2); A.noise(1.8, 0.1, 2600, 200, 1, 1.4); [2, 3, 5].forEach(function (s, i) { A.flute(SCALE[s], 2.2, 0.08, 2.2 + i * 0.3, true); }); break;
      case 'lowdoor': A.tone(2200, 0.04, 'square', 0.05); A.tone(1500, 0.06, 'square', 0.04, null, 0.14); [0, 2, 4, 5, 7, 9, 11, 12].forEach(function (s, i) { A.flute(SCALE[s % SCALE.length] * (s >= SCALE.length ? 2 : 1), 2.8, 0.1, 1 + i * 0.3, true); }); A.tone(131, 5, 'sine', 0.1, 196, 1); break;   // a key turns very low down, then the eleven notes, right
      case 'blackout': A.tone(60, 3.5, 'sine', 0.22, 24); A.noise(2.5, 0.12, 300, 60, 0.8); break;
      case 'door': A.tone(95, 1.3, 'sawtooth', 0.06, 210); A.tone(140, 1.1, 'sawtooth', 0.04, 330, 0.1); A.noise(1.3, 0.1, 500, 1800, 5); A.tone(48, 0.5, 'sine', 0.2, 30, 1.1); break;
      case 'crack': A.noise(0.09, 0.5, 6000, 900, 0.8); A.noise(0.05, 0.4, 3000, 400, 1, 0.06); A.tone(180, 0.18, 'square', 0.07, 40); break;
      case 'drip': A.tone(1800, 0.05, 'sine', 0.07, 700); A.noise(0.12, 0.05, 2400, 900, 2, 0.04); break;
      case 'knock': A.tone(70, 0.14, 'sine', 0.35, 45); A.tone(70, 0.14, 'sine', 0.3, 45, 0.28); A.tone(70, 0.16, 'sine', 0.38, 42, 0.52); A.noise(0.1, 0.12, 400, 150, 1.2); break;
      case 'scream': A.noise(0.9, 0.3, 1800, 5200, 2.5); A.tone(880, 0.8, 'sawtooth', 0.07, 1760); A.tone(1320, 0.7, 'square', 0.04, 600, 0.1); break;
      case 'thud': A.tone(55, 0.45, 'sine', 0.45, 28); A.noise(0.25, 0.25, 300, 80, 0.8); break;
      case 'crown': A.tone(110, 3.2, 'sawtooth', 0.1, 55); A.tone(116, 3.2, 'sawtooth', 0.08, 58); A.tone(55, 3.5, 'sine', 0.14, 36); break;
    }
  };
  // vibration (Android; iPhone Safari has no navigator.vibrate): a number, or a [on, off, on, ...] pattern in ms, scaled by the player's strength.
  // Off when the player turned it off: the flute rites call this directly, so the switch lives here and not only in game.js.
  A.hapOn = true; A.hap = 1;
  // iPhone Safari (17.4+) ticks when a switch control is toggled by a tap: a hidden one, clicked inside the tap, gives a light tick (a buzz fired later, by a timer, does nothing there)
  var tickEl = null, IOS = typeof navigator !== 'undefined' && /iPhone|iPad|iPod/.test(navigator.userAgent || '');
  function iosTick() {
    try { if (!tickEl) { tickEl = document.createElement('label'); tickEl.setAttribute('aria-hidden', 'true'); tickEl.style.cssText = 'position:fixed;left:-99px;top:-99px;width:1px;height:1px;opacity:0;pointer-events:none'; var i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); i.tabIndex = -1; tickEl.appendChild(i); document.body.appendChild(tickEl); } tickEl.click(); } catch (e) {}
  }
  A.buzz = function (p) { if (!A.hapOn) return; if (IOS && !navigator.vibrate) return iosTick(); try { if (!navigator.vibrate) return; var k = A.hap; navigator.vibrate(Array.isArray(p) ? p.map(function (v, i) { return i % 2 ? v : Math.round(v * k); }) : Math.round(p * k)); } catch (e) {} };
  A.buzzStop = function () { try { if (navigator.vibrate) navigator.vibrate(0); } catch (e) {} };
  A.scale = SCALE;
  return A;
})();
