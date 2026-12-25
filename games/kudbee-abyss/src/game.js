/* =====================================================================
 * Kudbee Abyss - game.js (THE GAME: the story told through the phone)
 * The story (story.js) arrives as text messages in Messages: typing dots, then the
 * speaker's bubbles (a long beat is split in two or three, like texting). Her answers
 * are quick-reply chips. The Song of Recall is the Echo Flute app (also a practice
 * mode), every ending is saved as a memory in the Gallery, the three hidden stats are
 * the Pulse rings, and the status bar clock / signal / battery answer the story. The phone
 * itself is the horror: a real battery, a flashlight she must manage, calls, clues in Notes,
 * and scares (glitches, jumps, whispers, the Eye) that grow with her dread.
 * Progress is saved after every choice; a save from outside is never trusted.
 * ===================================================================== */
(function () {
  'use strict';
  var ABY = window.ABY, N = ABY.NODES, P = ABY.Phone, $ = function (id) { return document.getElementById(id); };
  var KEY = 'kudbee.abyss.v2', URL = 'https://devbiz.kudbee.workers.dev/games/kudbee-abyss/';
  var G = ABY.game = { state: ABY.newState(), found: {}, lastEnd: '', run: false, log: [], saved: null, node: null, busy: false, delivering: false, fast: false, pending: 0, songBest: 0, haptics: true, hapLv: 1, sndLv: 1, gfx: 0, gfxTier: 0, badges: {}, apps: {}, stSeen: {}, faction: '', lean: '', ending: null, practice: false, seen: {}, orient: 'portrait', cp: null, wakes: ABY.WAKES, pend: null, epi: null, epiSeen: false };
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var raf = 0, last = 0, endTimer = 0, delayT = 0, shareTimer = 0, armT = {}, scareT = 0, ringT = 0, ambT = 0, noteN = 0;
  var WHO = { NARRATOR: 'Unknown', QUEEN: 'Queen', GUARDIAN: 'Guardian', VEY: 'Vey', EYE: 'No Caller ID', CHOIR: 'Everyone Before You', WREN: 'Wren', SORREL: 'Sorrel', ECHO: 'ECHO' };
  ABY.STORE.forEach(function (a) { WHO['APP_' + a.id.toUpperCase()] = a.name; });
  var DARK_HINT = 'It is too dark to see. Switch on the flashlight (the torch button above).';   // not one of the scene's messages, so `deliver` never counts it as delivered   // an installed app speaks as itself (ABY.APP_WHISPERS)
  var ECOL = { dawn: ['#ffd34d', '#ff9a5c'], song: ['#39e6ff', '#ff6ec7'], echo: ['#c46bff', '#7cffb2'], silence: ['#8890a8', '#4a5268'], crown: ['#ff2040', '#6a0010'], hollow: ['#8a2be2', '#2a0044'], eye: ['#ff4d5e', '#4a0010'], mirror: ['#9fb0cc', '#26324a'], betrayal: ['#7cffb2', '#06301a'], blackout: ['#6a6a7a', '#101018'], daybreak: ['#fff1b0', '#ffd34d'], keeper: ['#8aa0ff', '#1a1a3a'], loop: ['#30ff90', '#101020'], chorus: ['#ff9ad5', '#ffd34d'], watched: ['#ff4d5e', '#05030c'], names: ['#f4f0e0', '#3fd6c0'], caller: ['#9fe870', '#0a1a10'], drowned: ['#3fd6c0', '#03141a'], warned: ['#fff1b0', '#ffc27a'], nightline: ['#ffc27a', '#1a1030'], passed: ['#ff7aa8', '#08040e'], firstpage: ['#ffb8d0', '#3a1030'], cradle: ['#ff9ab8', '#1a0610'], seventh: ['#fff6d8', '#ffb86b'], lowdoor: ['#ffe9c4', '#ff9ec7'], throne: ['#c46bff', '#1a0030'], again: ['#39e6ff', '#05030c'] };
  var CREEPS = ['behind you', 'it is 3:07', 'i can hear you breathing', 'don\u2019t look at the screen', 'you left the door open', 'she is not the one texting you', 'count the steps', 'turn around slowly'];

  // ---- save ----
  function cleanLog(raw) {
    var out = []; if (!Array.isArray(raw)) return out;
    raw.slice(-60).forEach(function (e) {
      if (!e || typeof e !== 'object' || ['in', 'out', 'sys', 'stamp', 'img'].indexOf(e.k) < 0 || typeof e.t !== 'string') return;
      out.push({ k: e.k, who: ABY.SPEAKERS[e.who] ? e.who : '', t: e.t.slice(0, 400), n: typeof e.n === 'string' && Object.prototype.hasOwnProperty.call(N, e.n) ? e.n : '' });
    });
    return out;
  }
  function load() {
    var d = null; try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { d = null; }
    if (!d || typeof d !== 'object') d = {};
    G.found = {}; if (d.found && typeof d.found === 'object') ABY.ENDING_IDS.forEach(function (id) { if (d.found[id] === 1) G.found[id] = 1; });
    G.deduced = {}; if (d.deduced && typeof d.deduced === 'object') ABY.LINK_IDS.forEach(function (id) { if (d.deduced[id] === 1) G.deduced[id] = 1; });   // deductions pinned on any night
    G.helped = {}; if (d.helped && typeof d.helped === 'object') ABY.LINK_IDS.forEach(function (id) { if (ABY.CLUE_APPS.indexOf(d.helped[id]) >= 0) G.helped[id] = d.helped[id]; });   // which app's clue went into a deduction (credit only)
    G.badges = {}; if (d.badges && typeof d.badges === 'object') ABY.BADGE_IDS.forEach(function (id) { if (d.badges[id] === 1) G.badges[id] = 1; });
    var own = function (k) { return typeof k === 'string' && Object.prototype.hasOwnProperty.call(ABY.FACTIONS, k); }; G.faction = own(d.faction) ? d.faction : ''; G.lean = own(d.lean) ? d.lean : ''; G.guided = d.guided === true;
    ABY.Audio.muted = d.muted === true; G.haptics = d.haptics !== false; G.hapLv = d.hapLv === 0 || d.hapLv === 2 ? d.hapLv : 1; syncHap(); G.sndLv = d.sndLv === 0 || d.sndLv === 2 ? d.sndLv : 1; ABY.Audio.setVol(SNDS[G.sndLv]); G.gfx = d.gfx === 1 || d.gfx === 2 ? d.gfx : 0; G.gfxTier = d.gfxTier === 1 || d.gfxTier === 2 ? d.gfxTier : 0; applyGfx(); G.songBest = Number.isInteger(d.songBest) ? Math.max(0, Math.min(100, d.songBest)) : 0; G.orient = d.orient === 'landscape' ? 'landscape' : 'portrait';
    G.calm = typeof d.calm === 'boolean' ? d.calm : reduced; calmed();   // calm flashes: on by default for anyone who asked their device for less motion
    G.lastOpen = ABY.OPENINGS.indexOf(d.lastOpen) >= 0 ? d.lastOpen : ''; G.lastEnd = ABY.ENDING_IDS.indexOf(d.lastEnd) >= 0 ? d.lastEnd : '';   // how the last journey ended (its first scene remembers)
    G.apps = {}; if (d.apps && typeof d.apps === 'object') ABY.STORE.forEach(function (a) { if (d.apps[a.id] === 1) G.apps[a.id] = 1; });
    G.visits = Math.max(0, Math.min(1e6, d.visits | 0)); G.install = d.install === 1 ? 1 : 0;   // (the install card shows from the second visit; 1 = installed)
    G.stSeen = {}; if (d.stSeen && typeof d.stSeen === 'object') ABY.STORE.forEach(function (a) { if (d.stSeen[a.id] === 1) G.stSeen[a.id] = 1; }); else ABY.storeOpen(storeMeta()).forEach(function (id) { G.stSeen[id] = 1; });   // a save from before the store kept track: what is open now is not news
    G.epi = ABY.cleanSnap(d.epi); G.epiSeen = d.epiSeen === true;   // how she treated the five, kept when she wins the seventh night; the epilogue it earns
    G.saved = null;
    G.cp = d.cp && typeof d.cp === 'object' ? ABY.cleanState(d.cp) : null; G.wakes = Number.isInteger(d.wakes) ? Math.max(0, Math.min(ABY.WAKES, d.wakes)) : ABY.WAKES;   // the last dawn, and the wakes left
    // what an ending offered (the next day, or a wake at dawn) outlives the card: she can leave the card, close the app, and still take it
    G.pend = null; var pd = d.pend; if (pd && typeof pd === 'object' && ABY.ENDINGS[pd.id]) {
      if (pd.kind === 'carry' && ABY.ENDINGS[pd.id].cont && pd.state) { var cs = ABY.cleanState(pd.state); if (!ABY.NODES[cs.node].ending && cs.node === ABY.ENDINGS[pd.id].cont) G.pend = { kind: 'carry', id: pd.id, state: cs }; }
      else if (pd.kind === 'wake' && ABY.isFall(pd.id) && G.cp && G.wakes > 0) G.pend = { kind: 'wake', id: pd.id };
    }
    if (d.run && typeof d.run === 'object') { var s = ABY.cleanState(d.run); if (s.choices > 0 || s.node !== ABY.START) G.saved = { state: s, log: cleanLog(d.run.log) }; }
  }
  function save() {
    var run = null; if (G.run) { run = Object.assign({}, G.state); run.log = G.log; }
    try { localStorage.setItem(KEY, JSON.stringify({ run: run, found: G.found, deduced: G.deduced, helped: G.helped, badges: G.badges, faction: G.faction, lean: G.lean, muted: ABY.Audio.muted, haptics: G.haptics, hapLv: G.hapLv, sndLv: G.sndLv, gfx: G.gfx, gfxTier: G.gfxTier, calm: G.calm, songBest: G.songBest, orient: G.orient, guided: G.guided, apps: G.apps, stSeen: G.stSeen, visits: G.visits, install: G.install, lastOpen: G.lastOpen, lastEnd: G.lastEnd, cp: G.cp, wakes: G.wakes, pend: G.pend, epi: G.epi, epiSeen: G.epiSeen })); } catch (e) { /* private window or full: the game still plays */ }
  }
  function active() { return G.run || !!G.saved; }
  function storeMeta() { var h = {}; for (var k in G.helped || {}) h[G.helped[k]] = 1; return { found: G.found, deduced: G.deduced || {}, helped: h }; }
  // the apps whose clue went into a deduction she holds now (each was pinned with its clue on this journey), for the credit in Notes and on the ending card
  function credits(s) { return ABY.LINKS.filter(function (l) { var a = (G.helped || {})[l.id]; return a && s && s.flags['link_' + l.id] && s.notes.indexOf('a_' + a) >= 0; }).map(function (l) { return { link: l, app: ABY.STORE.filter(function (x) { return x.id === G.helped[l.id]; })[0] }; }); }
  function storeNews() { var fresh = ABY.storeOpen(storeMeta()).filter(function (id) { return !G.stSeen[id]; }); P.badge('store', fresh.length); return fresh; }
  function storeAlert(before) {                                              // a listing an ending or a deduction just opened: a badge, and a banner naming it
    var now = ABY.storeOpen(storeMeta()).filter(function (id) { return before.indexOf(id) < 0 && !G.stSeen[id]; }); storeNews(); if (!now.length) return;
    var a = ABY.STORE.filter(function (x) { return x.id === now[0]; })[0];
    setTimeout(function () { if (!G.stSeen[a.id]) P.banner({ title: 'App Store', icon: 'ic-store', glyph: '\u25A0', text: now.length === 1 ? 'New listing: ' + a.name + ' \u2014 ' + a.tag : now.length + ' new listings, starting with ' + a.name, onTap: function () { open('store'); } }); }, 4600);   // after the banner the ending or deduction raised has had its say
  }
  function foundN() { return ABY.ENDING_IDS.filter(function (id) { return G.found[id]; }).length; }
  function calmed() { document.documentElement.classList.toggle('calm', !!G.calm); }
  // Graphics: Auto (starts full and steps down on a phone whose frames run slow, then remembers where it settled), Full, Lite
  var GFXN = ['Auto', 'Full', 'Lite'], TIERN = ['', ' \u00b7 lite', ' \u00b7 minimal'];
  function applyGfx() { var tier = G.gfx === 1 ? 0 : G.gfx === 2 ? 1 : G.gfxTier; ABY.Perf.reset(tier, G.gfx === 0); ABY.Scene.quality = tier; ABY.Scene.applyQuality(); }
  ABY.Scene.onTier = function (t) { G.gfxTier = t; save(); if (typeof renderSettings === 'function') renderSettings(); };
  var HAPS = [0.6, 1, 1.6], HAPN = ['Light', 'Normal', 'Strong'], SNDS = [0.5, 1, 1.3], SNDN = ['Quiet', 'Normal', 'Loud'];
  function syncHap() { ABY.Audio.hapOn = G.haptics; ABY.Audio.hap = HAPS[G.hapLv]; }          // (the rites vibrate through Audio directly)
  function buzz(p) { syncHap(); ABY.Audio.buzz(p); }
  function pulse() { var d = G.state.dread; return d >= 4 ? [30, 90, 55] : d >= 2 ? [22, 110, 36] : 10; }     // a message lands like a heartbeat once she is afraid

  // ---- the phone's face follows the story ----
  function world() {
    var s = G.state, sc = ABY.scarsOf(G.found).length; $('screen').setAttribute('data-scars', sc >= 6 ? 3 : sc >= 3 ? 2 : sc >= 1 ? 1 : 0); var tm = (N[s.node] || {}).time; if ((N[s.node] || {}).thread === 'minute') tm = 'minute'; /* one night, one minute: everyone keeps their own colours, and the clock says so */ $('screen').setAttribute('data-time', tm || ''); P.setTime(tm === 'minute' ? 187 : tm === 'past' ? 68 : tm === 'future' ? 411 : 187 + s.choices * 3 + s.tries * 2); /* inside a slip the clock reads another hour */ P.setBattery(s.bat);
    P.setSignal(G.node ? G.node.mood : 'void');
    [['sH', '\u2665', s.heart], ['sR', '\u25C6', s.resolve], ['sT', '\u2726', s.trust], ['sD', '\u25C9', s.dread]].forEach(function (a) {
      var el = $(a[0]), v = a[2], was = +el.getAttribute('data-v') || 0; el.textContent = a[1] + v;
      if (v > was) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); } el.setAttribute('data-v', v);
    });
    $('stats3').classList.toggle('on', active() && s.choices > 0);
    var d = active() ? s.dread / ABY.MAX_DREAD : 0; $('screen').style.setProperty('--dread', d.toFixed(2)); $('screen').classList.toggle('uneasy', d >= 0.66);
    var t = $('torchBtn'); t.classList.toggle('on', !!s.light); t.setAttribute('aria-pressed', s.light ? 'true' : 'false'); t.classList.toggle('hint', !!(G.node && G.node.dark && !s.light));
    ABY.Scene.setTorch(!!s.light); ABY.Scene.setDread(d);
  }
  function contact(sp) {
    var key = (ABY.SPEAKERS[sp] ? sp : 'NARRATOR'), av = $('mAv'), app = ABY.SPEAKERS[key].app && ABY.STORE.filter(function (a) { return a.id === ABY.SPEAKERS[key].app; })[0]; av.className = 'av ' + (app ? 'app' : key.toLowerCase()); av.style.background = app ? 'linear-gradient(145deg,' + app.c[0] + ',' + app.c[1] + ')' : ''; av.textContent = app ? app.glyph : key === 'NARRATOR' ? '✦' : key === 'EYE' ? '◉' : key === 'CHOIR' ? '≈' : key === 'WREN' ? 'W' : key === 'SORREL' ? 'S' : key === 'ECHO' ? '\u2582\u2585\u2587' : '';
    $('mName').textContent = WHO[key]; $('mName').style.color = ABY.SPEAKERS[key].color;
    $('mSub').innerHTML = key === 'GUARDIAN' ? '<span class="live" style="background:var(--ember);box-shadow:0 0 8px var(--ember)"></span>signal unstable' : key === 'EYE' ? '<span class="live" style="background:#ff4d5e;box-shadow:0 0 8px #ff4d5e"></span>it knows you are here' : key === 'NARRATOR' ? 'unknown number' : key === 'ECHO' ? 'your carrier' : '<span class="live"></span>online';
    if (app) $('mSub').textContent = 'installed app \u00b7 ' + app.tag;
  }

  // ---- the chat ----
  function scrollEnd(soft) {                                              // soft = a new message arrives: follow it only if she is reading the end, otherwise leave her place and offer the jump
    var t = $('thread'), away = t.scrollHeight - t.scrollTop - t.clientHeight;
    if (soft && away > 160 && t.scrollHeight > t.clientHeight + 40) { threadState(true); return; }
    t.style.scrollBehavior = soft && !reduced ? 'smooth' : 'auto'; t.scrollTop = t.scrollHeight;
  }
  function threadState(fresh) {                                           // the fade at the top, the jump-to-latest button, the slim bar while moving
    var t = $('thread'), b = $('toLatest'), away = t.scrollHeight - t.scrollTop - t.clientHeight;
    t.classList.toggle('up', t.scrollTop > 8);
    b.classList.toggle('on', away > 120); if (fresh && away > 120) b.classList.add('fresh'); if (away <= 120) b.classList.remove('fresh');
  }
  function movingBar(el) { el.classList.add('scrolling'); clearTimeout(el._sT); el._sT = setTimeout(function () { el.classList.remove('scrolling'); }, 900); }
  $('thread').addEventListener('scroll', function () { threadState(false); movingBar($('thread')); }, { passive: true });
  $('replies').addEventListener('scroll', function () { movingBar($('replies')); }, { passive: true });
  $('toLatest').addEventListener('click', function () { try { ABY.Audio.sfx('ui'); } catch (e) {} var t = $('thread'); t.style.scrollBehavior = reduced ? 'auto' : 'smooth'; t.scrollTop = t.scrollHeight; $('toLatest').classList.remove('fresh'); });
  function bubble(kind, who, text, quiet) {
    var th = $('thread'), el = document.createElement('div'); el.className = 'm ' + kind; if (quiet) el.style.animation = 'none';
    if (kind === 'in' && who) { var w = document.createElement('span'); w.className = 'who'; w.textContent = WHO[who] || who; w.style.color = ABY.SPEAKERS[who] ? ABY.SPEAKERS[who].color : '#fff'; el.appendChild(w); }
    el.appendChild(document.createTextNode(text)); th.appendChild(el); scrollEnd(!quiet); return el;
  }
  var PICS = { corrupt: 'assets/world/abyss-city-corrupt.webp', stairs: 'assets/world/abyss-stairs.webp', eye: 'assets/world/abyss-eye.webp', city: 'assets/world/abyss-city.webp', queen: 'assets/character/queen-960.webp' };
  // paintings that take the whole stage (a node's `scene`): the picture, where across it the slow pan goes, what it shows. Fetched when the story first needs one, the rest of the set with it
  var SCENES = { dark: ['war-dark', 0.40, 0.74, 'The Queen holds out a thing with teeth; something horned stands in the gate behind it'], rift: ['war-rift', 0.40, 0.74, 'The Queen wrestles a knot of eyes and tentacles'],
    echo: ['war-echo', 0.62, 0.30, 'Armoured figures with blue visors and blades of light fall on the Queen from a gate'], hunt: ['war-hunt', 0.54, 0.30, 'Five armoured figures surround the Queen with weapons and screens of light'] }, sceneIm = {}, sceneNow = '';
  function setScene(key) {
    sceneNow = key && SCENES[key] ? key : ''; $('screen').classList.toggle('plate', !!sceneNow); var c = $('three-canvas'), fb = $('artFb'), s = SCENES[sceneNow]; if (fb) fb.style.background = s ? '#0a0420 url(assets/world/' + s[0] + '.webp) no-repeat 50% 0 / auto 54%' : '';
    if (c) { if (s) { c.setAttribute('role', 'img'); c.setAttribute('aria-label', s[3]); } else { c.removeAttribute('role'); c.removeAttribute('aria-label'); } }
    if (!s) return ABY.Scene.setScene('', null);
    Object.keys(SCENES).forEach(function (k) { if (sceneIm[k]) return; var im = sceneIm[k] = new Image(); im.onload = function () { if (sceneNow === k) show(k); }; im.src = 'assets/world/' + SCENES[k][0] + '.webp'; });
    show(sceneNow);
    function show(k) { if (sceneIm[k].complete) ABY.Scene.setScene(k, sceneIm[k], SCENES[k][1], SCENES[k][2]); }
  }
  function photo(key, quiet) {
    var th = $('thread'), el = document.createElement('div'); el.className = 'm photo'; if (quiet) el.style.animation = 'none'; el.setAttribute('role', 'img'); el.setAttribute('aria-label', 'A photo from the phone'); el.style.backgroundImage = 'url(' + (PICS[key] || PICS.corrupt) + ')'; th.appendChild(el); scrollEnd(!quiet); return el;
  }
  function entry(kind, who, text, nodeId) { G.log.push({ k: kind, who: who || '', t: text, n: nodeId || '' }); if (G.log.length > 60) G.log.shift(); }
  function split(text) {                                                  // a long beat arrives as two or three texts, like a person typing
    var parts = text.split(/(?<=[.!?…])\s+/), out = [], cur = '';
    parts.forEach(function (p) { if (cur && (cur + ' ' + p).length > 105 && out.length < 2) { out.push(cur); cur = p; } else cur = cur ? cur + ' ' + p : p; });
    if (cur) out.push(cur); return out;
  }
  function wait(ms, fn) { clearTimeout(delayT); G.flush = fn; delayT = setTimeout(function () { G.flush = null; fn(); }, G.fast || reduced ? Math.min(ms, 60) : ms); }
  function skip() { if (G.delivering && G.flush) { var f = G.flush; G.flush = null; clearTimeout(delayT); G.fast = true; f(); } }

  // the grip: the story takes most of the screen (portrait only; the grip is not shown on a phone held wide)
  var tall = false; try { tall = localStorage.getItem('kudbee.abyss.tall') === '1'; } catch (e) {}
  function setTall(v, quiet) {
    tall = !!v; $('sheet').classList.toggle('tall', tall); var g = $('grab'); g.setAttribute('aria-pressed', tall ? 'true' : 'false'); g.setAttribute('aria-label', tall ? 'Show less of the story' : 'Show more of the story');
    try { localStorage.setItem('kudbee.abyss.tall', tall ? '1' : '0'); } catch (e) {}
    if (!quiet) { try { ABY.Audio.sfx('click'); } catch (e) {} buzz(8); }
    setTimeout(function () { scrollEnd(false); moreChoices($('replies')); }, 340);
  }
  var gripY = null, gripSwiped = false;
  $('grab').addEventListener('pointerdown', function (e) { gripY = e.clientY; gripSwiped = false; try { this.setPointerCapture(e.pointerId); } catch (x) {} });
  $('grab').addEventListener('pointerup', function (e) { if (gripY === null) return; var dy = e.clientY - gripY; gripY = null; if (Math.abs(dy) > 24) { gripSwiped = true; setTall(dy < 0); } });
  $('grab').addEventListener('pointercancel', function () { gripY = null; });
  $('grab').addEventListener('click', function () { if (gripSwiped) { gripSwiped = false; return; } setTall(!tall); });
  if (tall) setTall(true, true);
  function moreChoices(box) { box.classList.toggle('more', box.scrollTop + box.clientHeight < box.scrollHeight - 4); }   // a fade says there are more choices below
  $('replies').addEventListener('scroll', function () { moreChoices($('replies')); }, { passive: true });
  function showReplies(n) {
    var box = $('replies'); box.innerHTML = ''; box.classList.remove('on');
    var opts = ABY.options(G.state);
    if (n.beat && G.run && window.__abySkipBeats && opts.length) { setTimeout(function () { choose(opts[0].i); }, 0); return; }   // tests only: walk through a beat (a pure pass-through) to the scene they mean
    if (!G.run) { chip('Begin a new journey', true, function () { startRun(); }); }
    else if (n.song) chip('\u266A Raise the flute', true, function () { startSong(false); });
    else if (n.call) { showCall(n, opts); }
    else opts.forEach(function (o) { chip(ABY.labelOf(o.c, G.state), opts.length === 1, function (ev) { choose(o.i, ev); }); });
    requestAnimationFrame(function () { box.classList.add('on'); scrollEnd(false); box.scrollTop = 0; moreChoices(box); });
    if (G.autoPick != null && G.run && G.state.node === ABY.START && !n.song && !n.call && !n.ending) { var k = G.autoPick; G.autoPick = null; (function go() { if (!G.run || G.state.node !== ABY.START || G.state.choices) return; if (G.busy || G.delivering || !$('guide').hidden) return setTimeout(go, 300); choose(k); })(); }   // a reply sent from the lock screen
    var f = box.querySelector('.chip'); if (f && matchMedia('(pointer:fine)').matches && P.screen === 'msg') f.focus({ preventScroll: true });
  }
  // an incoming call: a full-screen ring with the node's two choices as Answer / Decline
  function showCall(n, opts) {
    var el = $('call'), lv = Math.max(1, Math.min(3, n.call.ring || 1)); $('callWho').textContent = n.call.from; $('callSub').textContent = n.call.sub || 'incoming call';
    el.setAttribute('data-ring', lv); G.ringLv = lv;                         // how insistent: 2 rings louder and faster, 3 has already answered itself
    var act = $('callAct'); act.innerHTML = '';
    opts.forEach(function (o, k) { var b = document.createElement('button'); b.type = 'button'; b.className = 'cbtn ' + (k === 0 ? 'yes' : 'no'); b.innerHTML = '<i>' + (k === 0 ? '\u260E' : '\u2715') + '</i><span></span>'; b.querySelector('span').textContent = ABY.labelOf(o.c, G.state); b.addEventListener('click', function (ev) { stopRing(); choose(o.i, ev); }); act.appendChild(b); });
    el.classList.add('on'); P.lockAll(true); ring1(); clearInterval(ringT); ringT = setInterval(ring1, [1500, 1500, 1000, 700][lv]);
    if (lv > 1) { scare(lv > 2 ? 'jump' : 'glitch'); fx($('call'), 'shudder', 600); }
  }
  function ring1() { var lv = G.ringLv || 1; ABY.Audio.sfx(lv > 1 ? 'ring2' : 'ring'); buzz(lv > 2 ? [150, 60, 150, 60, 150] : lv > 1 ? [220, 80, 220] : 200); }
  function stopRing() { ABY.Audio.buzzStop(); clearInterval(ringT); ringT = 0; $('call').classList.remove('on'); P.lockAll(false); }
  function chip(label, go, fn) { var b = document.createElement('button'); b.type = 'button'; b.className = 'chip' + (go ? ' go' : ''); b.textContent = label; b.addEventListener('click', fn); $('replies').appendChild(b); }

  function roomOf(n) { return n.ending ? '' : ABY.Alive.KIND[n.speaker] || n.speaker === 'EYE' ? n.speaker : n.dark ? 'NIGHT' : ''; }   // whose room is heard behind the messages
  // deliver a node: typing dots, then its bubbles, then the reply chips
  function deliver(id, fromLog) {
    var n = N[id] || N[ABY.START]; id = N[id] ? id : ABY.START; G.node = n; G.state.node = id; G.delivering = true; G.fast = false;
    // the Clock: a flashback or flash-forward is announced when she goes in, and the glass settles when she comes out
    if (!fromLog) { if (n.time && !G.slip) { var ts = n.time === 'line' ? (n.thread === 'sorrel' ? '\u21C4 Behind the door \u00B7 Sorrel' : n.thread === 'vey' ? '\u21C4 Just behind you \u00B7 Vey' : n.thread === 'echo' ? '\u21C4 Beside the bars \u00B7 ECHO' : n.thread === 'eye' ? '\u21C4 At the keyhole \u00B7 No Caller ID' : n.thread === 'choir' ? '\u21C4 The other end \u00B7 Everyone Before You' : n.thread === 'corvin' ? '\u21C4 At the door \u00B7 the Guardian' : '\u21C4 The other end of the line \u00B7 Wren') : n.thread === 'minute' ? '3:07 \u00B7 the night it rang' : n.time === 'past' ? '\u21BA Flashback \u00B7 the clock runs back' : '\u21BB Flash-forward \u00B7 the clock runs ahead'; bubble('stamp', '', ts); entry('stamp', '', ts, id); ABY.Audio.sfx(n.time === 'line' ? 'ring' : n.time === 'past' ? 'rewind' : 'forward'); buzz(40); } else if (!n.time && G.slip) { var te = G.slip === 'line' ? '\u2014 back on your end \u2014' : '\u2014 the clock settles \u2014'; bubble('stamp', '', te); entry('stamp', '', te, id); ABY.Audio.sfx('ding'); } } G.slip = n.time || '';
    contact(n.speaker); setScene(n.ending ? '' : n.scene); ABY.Scene.setMood(n.mood); ABY.Scene.setSpeaker(n.ending ? '' : n.thread === 'eye' ? 'HOLE' : n.speaker); ABY.Scene.setNight(!!n.dark && !n.ending); ABY.Scene.setEye(n.img === 'eye' || (n.speaker === 'EYE' && n.mood === 'throne')); ABY.Scene.setFocus(n.focus); ABY.Audio.pad(n.mood); ABY.Audio.room(roomOf(n)); world();
    // an ending: the people she met get the last word (ABY.CODAS, for what she did) while the thread is still on screen, then the gate and the card
    var codas = n.ending && !fromLog ? ABY.codasFor(ABY.endingOf(G.state), G.state) : []; if (n.ending && !codas.length) return finale();
    if (n.dark && !n.ending && !G.state.light && !fromLog) { bubble('sys', '', DARK_HINT); entry('sys', '', DARK_HINT, id); }
    if (!fromLog && !n.ending && n.ch > 1 && G.lastCh !== n.ch) { var st = 'Chapter ' + n.ch + ' · ' + ABY.CHAPTERS[n.ch - 1].label; bubble('stamp', '', st); entry('stamp', '', st, id); ABY.Audio.sfx('chapter'); } G.lastCh = n.ch;
    // what people said while she slept (ABY.OVERNIGHT), or a line from someone who remembers an earlier journey (ABY.SECOND_SIGHT), comes first, each from its own contact; then the scene's own text
    var items = (n.ending ? codas : ABY.overnightFor(G.state)).map(function (m) { return { who: m.who, text: m.text, note: m.note || '', fx: m.fx || '' }; });
    if (!n.ending) (n.speaker === 'NARRATOR' ? [n.text] : split(n.text)).forEach(function (t, k, all) { items.push({ who: n.speaker, text: t, note: k === all.length - 1 ? n.note || '' : '' }); });
    var done = G.log.filter(function (e) { return e.n === id && e.k !== 'stamp' && e.t !== DARK_HINT; }).length, cur = n.speaker;
    $('replies').classList.remove('on');
    (function step(i) {
      if (i >= items.length) { if (n.ending) return wait(2400, finale);   // a beat to read the last word before the gate takes the screen
      G.delivering = false; if (G.run) save(); return showReplies(n); }
      var typing = document.createElement('div'); typing.className = 'm typing'; typing.innerHTML = '<i></i><i></i><i></i>'; $('thread').appendChild(typing); scrollEnd(true);
      var it = items[i];
      wait(380 + it.text.length * 9 > 1500 ? 1500 : 380 + it.text.length * 9, function () {
        typing.remove(); ABY.Scene.speak(); var narr = it.who === 'NARRATOR', b = bubble(narr ? 'sys' : 'in', it.who, it.text); entry(narr ? 'sys' : 'in', it.who, it.text, id);
        if (it.who !== cur) { cur = it.who; contact(cur); }
        if (i === 0 && !fromLog && !n.ending) { if (n.scare) scare(n.scare); if (n.img) { photo(n.img); entry('img', '', n.img, id); } } if (G.state.dread >= 4) corrupt(b, it.text);
        if (it.fx === 'flicker') { fx($('screen'), 'flicker', 1400); ABY.Audio.sfx('click'); buzz([10, 60, 10, 60, 10]); }   // an installed app arrives as itself: the torch stutters, an old call rings, the glass glitches
        else if (it.fx === 'ring') { ABY.Audio.sfx('ring'); buzz([200, 120, 200]); } else if (it.fx === 'glitch') { fx($('screen'), 'glitch', 400); ABY.Audio.sfx('glitch'); buzz(pulse()); }
        else if (it.who === 'EYE') { ABY.Audio.sfx('creep'); buzz(pulse()); } else { ABY.Audio.sfx('ding'); buzz(pulse()); }
        if (it.note && !G.seen[it.note]) { G.seen[it.note] = 1; P.badge('notes', ++noteN); P.banner({ title: 'Notes', icon: 'ic-notes', glyph: '\u270E', text: 'New clue: ' + ABY.NOTES[it.note].title, onTap: function () { open('notes'); } }); }
        if (P.screen !== 'msg') { G.pending++; P.badge('msg', G.pending); P.banner({ title: WHO[it.who] || 'Unknown', text: it.text, onTap: function () { open('msg'); } }); }
        step(i + 1);
      });
    })(done);
  }

  function choose(i, ev) {
    if (G.busy || G.delivering) return; var ns = ABY.choose(G.state, i); if (!ns) return; clearTimeout(scareT);
    var c = G.node.choices[i], label = ABY.labelOf(c, G.state), dark = !!(c.add && c.add.dread > 0); ABY.Audio.init(); ABY.Audio.sfx(dark ? 'pickdark' : 'pick'); buzz(dark ? [34, 40, 22] : 14);
    var r = ev && ev.target && ev.target.getBoundingClientRect ? ev.target.getBoundingClientRect() : null;
    if (r) { var sr = $('screen').getBoundingClientRect(); ABY.Scene.burst(r.left - sr.left + 24, r.top - sr.top + r.height / 2, parseInt(ABY.SPEAKERS[G.node.speaker].color.slice(1), 16), 24, 3.2); }
    struck(ev, r, dark);
    $('replies').classList.remove('on'); bubble('out', '', label); entry('out', '', label, '');
    G.state = ns; deliver(ns.node);
  }

  // a reply is felt: a ring of light spreads from the thumb, the glass flexes, and a choice that frightens her lands dark and low (red, a shudder)
  function struck(ev, r, dark) {
    var sc = $('screen'), sr = sc.getBoundingClientRect(), x = ev && ev.clientX ? ev.clientX : (r ? r.left + r.width / 2 : sr.left + sr.width / 2), y = ev && ev.clientY ? ev.clientY : (r ? r.top + r.height / 2 : sr.top + sr.height * 0.8);
    var w = document.createElement('i'); w.className = 'ripple' + (dark ? ' dark' : ''); w.setAttribute('aria-hidden', 'true'); w.style.left = (x - sr.left) + 'px'; w.style.top = (y - sr.top) + 'px'; sc.appendChild(w);
    setTimeout(function () { if (w.parentNode) w.parentNode.removeChild(w); }, 800);
    sc.classList.remove('struck', 'struck-dark'); void sc.offsetWidth; fx(sc, dark ? 'struck-dark' : 'struck', dark ? 520 : 360);
  }

  // ---- scares: the phone and the dark do things to her ----
  function fx(el, cls, ms) { el.classList.add(cls); setTimeout(function () { el.classList.remove(cls); }, reduced && !G.calm ? Math.min(ms, 500) : ms); }   // (calm effects are slow fades: let them finish)
  function scare(type) {
    var sc = $('screen');
    if (type === 'jump') { ABY.Audio.sfx('jump'); buzz([70, 40, 110]); fx(sc, 'jump', 700); ABY.Scene.burst(240, 300, 0xff3050, 40, 5); }
    else if (type === 'glitch') { ABY.Audio.sfx('glitch'); buzz([15, 25, 15, 25, 30]); ABY.Scene.tear(); fx(sc, 'glitch', 900); }
    else if (type === 'eye') { ABY.Audio.sfx('eyes'); buzz([40, 70, 40, 70, 90]); fx(sc, 'eyeflash', 2600); }
    else if (type === 'blackout') { ABY.Audio.sfx('blackfx'); buzz([220, 70, 140]); var b = $('blackout'); b.classList.add('on'); setTimeout(function () { b.classList.remove('on'); }, reduced && !G.calm ? 500 : 2200); }
    else { ABY.Audio.sfx('whisper'); fx(sc, 'flick', 1100); }                     // whisper
  }
  function corrupt(el, text) {                                                    // at high dread her own words are not quite stable
    if (reduced || Math.random() < 0.4) return; var node = el.lastChild; if (!node || node.nodeType !== 3) return;
    var glyphs = '\u2593\u2592\u2591#@%&?', arr = text.split(''), n = Math.min(5, Math.floor(text.length / 8));
    for (var k = 0; k < n; k++) { var i = Math.floor(Math.random() * arr.length); if (arr[i] !== ' ') arr[i] = glyphs.charAt(Math.floor(Math.random() * glyphs.length)); }
    node.nodeValue = arr.join(''); setTimeout(function () { node.nodeValue = text; }, 700);
  }
  function ambient(dt) {                                                          // dread >= 4: the screen glitches by itself; >= 5: strangers text
    if (!G.run || G.state.dread < 4 || P.screen !== 'msg' || ABY.Song.active || G.delivering || document.body.classList.contains('finale')) return;
    ambT -= dt; if (ambT > 0) return; ambT = 9 + Math.random() * 9;
    scare('glitch'); if (G.state.dread >= 5 && Math.random() < 0.55) { ABY.Audio.sfx('creep'); P.banner({ title: 'No Caller ID', icon: 'ic-eye', glyph: '\u25C9', text: CREEPS[Math.floor(Math.random() * CREEPS.length)] }); }
  }

  // ---- the song (the Echo Flute) ----
  function startSong(practice) {
    if (G.busy) return; ABY.Audio.init(); G.practice = !!practice; G.busy = true;
    flash(function () {
      G.busy = false; P.lockAll(true); document.body.classList.add('song'); $('songCv').classList.add('on'); $('replies').classList.remove('on');
      ABY.Scene.setStage('wall', 0.8); ABY.Scene.setFocus(practice ? 'queen' : 'guardian'); ABY.Song.start(songDone, practice ? null : ABY.RITES[ABY.NODES[G.state.node].song]);
    });
  }
  function songDone(won, st) {
    $('songCv').classList.remove('on'); document.body.classList.remove('song'); P.lockAll(false);
    var rite = !G.practice && ABY.RITES[ABY.NODES[G.state.node].song], pct = Math.round(st.acc * 100), note = (rite ? rite.name.replace(/\b(\w)(\w*)/g, function (m, a, b) { return a + b.toLowerCase(); }) : 'Song of Recall') + ': ' + pct + '%  ·  ' + st.perfect + ' perfect, ' + st.good + ' good, ' + st.miss + ' missed' + (st.chords ? ', ' + st.slam + '/' + st.chords + ' slams' : '');
    if (pct > G.songBest) { G.songBest = pct; }
    if (won) { ABY.Audio.sfx('song'); ABY.Scene.burst(240, 260, 0xffffff, 70, 5); }
    if (G.practice) { P.show('flute'); $('fTxt').textContent = (won ? 'The song held. ' : 'The song faltered. ') + note.replace(/^[^:]*: /, ''); save(); return; }
    P.show('msg'); G.state = ABY.songDone(G.state, won); bubble('sys', '', '♪ ' + note); entry('sys', '', '♪ ' + note, ''); save();
    wait(won ? 1100 : 500, function () { deliver(G.state.node); });
  }

  // ---- the end: the gate opens, then the memory ----
  function finale() {
    var id = ABY.endingOf(G.state), E = ABY.ENDINGS[id]; G.ending = id; G.delivering = false; stopRing();
    P.lockAll(true); document.body.classList.add('finale'); ABY.Scene.setStage('chat', 1); ABY.Scene.setSpeaker(''); setScene(''); ABY.Audio.room(''); ABY.Scene.setNight(false); ABY.Scene.setGate(id); ABY.Scene.setMood(E.mood); ABY.Scene.setFocus('gate'); ABY.Scene.openGate(true);
    P.setSignal(E.mood); ABY.Audio.sfx(id); buzz(ABY.isFall(id) ? [90, 60, 70, 90, 50, 120, 30] : [30, 60, 30, 60, 60]); if (id === 'blackout') { $('blackout').classList.add('on'); setTimeout(function () { $('blackout').classList.remove('on'); }, reduced && !G.calm ? 400 : 2400); } ABY.Scene.burst(240, 300, 0xffd34d, 60, 4.5);
    var stB = ABY.storeOpen(storeMeta()); G.credit = credits(G.state); if (id === 'seventh') { G.epi = ABY.bondSnap(G.state); G.epiSeen = false; }
    var first = !G.found[id]; G.found[id] = 1; G.lastEnd = id; G.lean = ABY.leaning(G.state); var gain = ABY.badgesFor(G.found, G.state, G.deduced).filter(function (b) { return !G.badges[b]; }); gain.forEach(function (b) { G.badges[b] = 1; }); G.run = false; var nx = ABY.isFall(id) ? (G.wakes > 0 && G.cp ? { kind: 'wake', id: id } : null) : (E.cont && ABY.carry(G.state) ? { kind: 'carry', id: id, state: ABY.carry(G.state) } : null); G.pend = nx; bubble('stamp', '', '— end —', true); G.log = []; save(); if (first) P.badge('gallery', 1);
    storeAlert(stB);
    clearTimeout(endTimer); endTimer = setTimeout(function () { P.lockAll(false); memory(id, first ? 'New memory saved' : 'Memory', true, gain); }, reduced ? 300 : 2600);
  }
  function badge(id) { return ABY.BADGES.filter(function (b) { return b.id === id; })[0]; }
  function memory(id, kicker, ended, gain) {
    $('blackout').classList.remove('on');
    var E = ABY.ENDINGS[id]; G.shown = id; $('eKick').textContent = kicker; $('eName').textContent = E.name; $('eText').textContent = E.text;
    var cr = ended ? G.credit || [] : []; $('eCredit').hidden = !cr.length; $('eCredit').textContent = cr.map(function (c) { return c.app.name + ' helped you see it: ' + c.link.title + '.'; }).join(' ');   // the apps that helped on this journey (credit only)
    var dots = $('eDots'); dots.innerHTML = ''; ABY.ENDING_IDS.forEach(function (e) { var d = document.createElement('i'); if (G.found[e]) d.className = 'f'; dots.appendChild(d); });
    gain = gain || []; var eb = $('eBadge'); eb.hidden = !gain.length; eb.textContent = ''; eb.setAttribute('data-n', gain.length); eb.setAttribute('aria-label', gain.length ? (gain.length === 1 ? 'Badge earned: ' : gain.length + ' badges earned: ') + gain.map(function (b) { return badge(b).name; }).join(', ') + '. Open the Gallery' : '');   // the badges this ending just earned sit in the card, not in a banner over the art
    if (gain.length) { var bi = document.createElement('i'), bt = document.createElement('span'), bk = document.createElement('b'); bi.textContent = '\u2605'; bk.textContent = gain.length === 1 ? 'Badge earned' : gain.length + ' badges earned'; bt.appendChild(bk); gain.forEach(function (g, i) { var n = document.createElement('span'); n.textContent = badge(g).name; if (i) { var sp = document.createElement('span'); sp.className = 'sep'; sp.textContent = ' \u00B7 '; bt.appendChild(sp); } bt.appendChild(n); }); eb.appendChild(bi); eb.appendChild(bt); }
    $('memAct').textContent = ended ? 'New journey' : 'Close'; $('memAct').setAttribute('data-ended', ended ? '1' : '0'); var fall = ended && ABY.isFall(id), mine = ended && G.pend && G.pend.id === id, canWake = mine && G.pend.kind === 'wake';   // (the offer is the saved one, so it is the same after the card was left)
    $('memNext').hidden = !mine; $('memNext').setAttribute('data-wake', canWake ? '1' : '0');
    if (canWake) $('memNext').textContent = 'Wake at dawn \u00B7 ' + G.wakes + ' left'; else if (E && E.cont) $('memNext').textContent = dayOf(E.cont);
    if (fall && !canWake) { $('eKick').textContent = 'The phone will not wake again'; $('memAct').textContent = 'Start over'; } $('shareBtn').textContent = 'Share';
    $('memory').classList.add('on');
  }
  function closeMemory() { $('memory').classList.remove('on'); document.body.classList.remove('finale'); }
  // ---- sharing: a card painted from the game's art, a Share screen, a landing page per ending ----
  function openShare(kind, id, from) {
    var m = ABY.Share.moment(kind, id, G.found, { faction: G.faction, badges: badgeN() }); G.share = m; G.shareFrom = from || 'gallery'; m.cv = ABY.Share.card(m.info);
    var prev = $('shPrev');
    var paint = function () { m.cv = ABY.Share.card(m.info); prev.innerHTML = ''; prev.appendChild(m.cv); m.cv.setAttribute('role', 'img'); m.cv.setAttribute('aria-label', 'Share card: ' + m.info.title); ABY.Share.file(m.cv).then(function (f) { m.file = f; }); };   // the file is ready before the tap that shares it
    paint(); if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('700 30px "Space Grotesk"'), document.fonts.load('500 20px "Space Grotesk"')]).then(function () { if (G.share === m) paint(); }, function () {});   // repaint once the game's font is in
    $('shSub').textContent = kind === 'ending' ? ABY.ENDINGS[id].name : kind === 'case' ? 'Case closed' : 'My progress'; $('shLink').textContent = m.url.replace(/^https:\/\//, '');
    $('shNative').hidden = !navigator.share; ['shCopy'].forEach(function (b) { $(b).textContent = 'Copy link'; });
    P.show('share');
  }
  function shareAct(what) {
    var m = G.share; if (!m) return; ABY.Audio.sfx('ui');
    var done = function (id, msg, back) { var b = $(id); b.textContent = msg; clearTimeout(shareTimer); shareTimer = setTimeout(function () { b.textContent = back; }, 2200); };
    if (what === 'native') { var d = { title: 'Kudbee Abyss', text: m.text, url: m.url }; if (m.file && ABY.Share.canFiles(m.file)) d.files = [m.file]; if (navigator.share) navigator.share(d).catch(function () {}); return; }
    if (what === 'copy') { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(m.text + ' ' + m.url).then(function () { done('shCopy', 'Link copied', 'Copy link'); }, function () { done('shCopy', 'Copy failed', 'Copy link'); }); else done('shCopy', 'Copy failed', 'Copy link'); return; }
    if (what === 'save') { var a = document.createElement('a'); a.download = 'kudbee-abyss-' + m.slug + '.png'; a.href = m.cv.toDataURL('image/png'); document.body.appendChild(a); a.click(); a.remove(); done('shSave', 'Saved', 'Save image'); return; }
    window.open(ABY.Share.intent(what, m.text, m.url), '_blank', 'noopener');
  }

  // ---- a journey ----
  function dayOf(id) { var n = ABY.NODES[id], c = n && ABY.CHAPTERS[n.ch - 1]; return c ? c.label : 'Day Two'; }   // the act a carried run opens on (its chapter's name)
  function startRun(carry) {
    var day2 = carry && G.pend && G.pend.kind === 'carry' ? JSON.parse(JSON.stringify(G.pend.state)) : null, forced = window.__abyOpening, opening = ABY.OPENINGS.indexOf(forced) >= 0 ? forced : ABY.pickOpening(Math.random(), foundN(), G.lastOpen);   // (a test may pin the opening)
    G.pend = null;                                                                   // whatever the last ending offered is taken (or let go)
    if (!day2) { G.lastOpen = opening; G.wakes = ABY.WAKES; }                       // a new journey: a new opening, and every wake back
    var st = day2 || ABY.newState(foundN(), opening, G.found, G.apps, G.lastEnd), scars = day2 ? [] : st.notes.filter(function (k) { return /^scar_/.test(k); });
    if (day2) return begin(st, dayOf(day2.node) + ' \u00B7 ', true, scars);
    if (typeof window.__abyHero === 'string') return begin(ABY.heroStart(st, window.__abyHero), 'Today ', true, scars);   // (a test may pin who she is, or no one)
    pickHero(function (id) { begin(ABY.heroStart(st, id), 'Today ', true, scars); });   // a new journey: first, who you were
  }
  function pickHero(then) {                                              // the "who were you?" sheet: three people who knew Wren; a choice of who, never of how the week ends
    var box = $('whoList'); box.innerHTML = '';
    ABY.HEROES.forEach(function (h) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'hcard'; b.setAttribute('data-hero', h.id);
      var t = document.createElement('b'), g = document.createElement('small'), p = document.createElement('span'); t.textContent = h.name; g.textContent = h.tag; p.textContent = h.blurb;
      b.appendChild(t); b.appendChild(g); b.appendChild(p); box.appendChild(b);
      b.addEventListener('click', function () { if ($('who').hidden) return; $('who').hidden = true; ABY.Audio.sfx('click'); buzz(12); then(h.id); });
    });
    $('who').hidden = false; ABY.Audio.sfx('ui'); var f = box.querySelector('.hcard'); if (f && matchMedia('(pointer:fine)').matches) f.focus({ preventScroll: true });
  }
  function wakeRun() {                                                     // a fall: back to the last dawn, one wake fewer, a little more afraid
    G.pend = null; var s = ABY.wake(G.cp, G.wakes, foundN(), G.found); if (!s) return startRun();
    var had = G.cp.notes || []; G.wakes--; begin(s, (dayOf(s.node) === ABY.CHAPTERS[0].label ? 'You wake again' : dayOf(s.node) + ', again') + ' \u00B7 ' + G.wakes + (G.wakes === 1 ? ' wake left' : ' wakes left') + ' \u00B7 ', false, s.notes.filter(function (k) { return had.indexOf(k) < 0; }));
  }
  function begin(state, stampHead, checkpoint, told) {   // `told`: notes from her past self to point out (her scars)
    G.state = state; if (checkpoint) G.cp = ABY.cleanState(JSON.parse(JSON.stringify(state)));   // every dawn is a checkpoint (a wake starts from the one it had)
    G.run = true; G.started = true; G.saved = null; G.log = []; G.lastCh = 0; G.pending = 0; G.slip = ''; G.ending = null; G.seen = {}; state.notes.forEach(function (k) { G.seen[k] = 1; }); if (checkpoint) ABY.overnightFor(state).forEach(function (m) { if (m.note && !(told || []).some(function (k) { return k === m.note; })) delete G.seen[m.note]; }); noteN = 0; P.badge('notes', 0); stopRing(); ABY.Scene.setTorch(false); ABY.Scene.openGate(false); closeMemory(); P.lockAll(false);
    if (told && told.length) { noteN = told.length; P.badge('notes', noteN); P.banner({ title: 'Notes', icon: 'ic-notes', glyph: '\u270E', text: told.length === 1 ? 'In your own handwriting: ' + ABY.NOTES[told[0]].title.replace(/^Note to self: /, '') : 'You left yourself ' + told.length + ' notes', onTap: function () { open('notes'); } }); }
    $('thread').innerHTML = ''; $('replies').innerHTML = ''; P.badge('msg', 0);
    var stamp = stampHead + P.fmt(187); bubble('stamp', '', stamp, true); entry('stamp', '', stamp, '');
    if (P.screen !== 'msg') P.show('msg'); maybeGuide(); world(); var at = G.state.node; save(); wait(700, function () { deliver(at); });
  }
  function rebuild() {                                                     // the saved chat, drawn at once
    $('thread').innerHTML = ''; G.log.forEach(function (e) { if (e.k === 'img') photo(e.t, true); else bubble(e.k, e.who, e.t, true); }); scrollEnd(false);
  }
  function openMsgApp() {
    if (G.run && G.started) { scrollEnd(false); return; }
    if (G.saved && !G.run) { resume(); return; }
    if (G.pend && !G.run) { G.ending = G.pend.id; memory(G.pend.id, G.pend.kind === 'wake' ? 'The phone is waking you' : 'Your journey is waiting', true); return; }   // she left the ending card: the way on is still hers
    startRun();
  }
  function resume() {
    G.state = G.saved.state; G.log = G.saved.log; G.saved = null; G.run = true; G.seen = {}; G.state.notes.forEach(function (k) { G.seen[k] = 1; }); G.started = true; G.lastCh = N[G.state.node] ? N[G.state.node].ch : 0; G.pending = 0; rebuild();
    deliver(G.state.node, true);
  }

  // ---- apps ----
  function ring(svg, cx, r, w, frac, color) {
    var c = 2 * Math.PI * r, bg = document.createElementNS('http://www.w3.org/2000/svg', 'circle'), fg = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    [bg, fg].forEach(function (e) { e.setAttribute('cx', cx); e.setAttribute('cy', cx); e.setAttribute('r', r); e.setAttribute('stroke-width', w); svg.appendChild(e); });
    bg.setAttribute('class', 'bg'); fg.setAttribute('stroke', color); fg.setAttribute('stroke-dasharray', '0 ' + c); requestAnimationFrame(function () { requestAnimationFrame(function () { fg.setAttribute('stroke-dasharray', (c * Math.max(0.02, frac)) + ' ' + c); }); });
  }
  function rings(svg, size, rs, w) { svg.innerHTML = ''; var s = G.state, v = active() ? [s.heart, s.resolve, s.trust, s.dread * 5 / ABY.MAX_DREAD] : [0, 0, 0, 0], col = ['#ff6ec7', '#ffd34d', '#7cffb2', '#ff4d5e']; rs.forEach(function (r, i) { ring(svg, size / 2, r, w, v[i] / 5, col[i]); }); }
  function renderHome() {
    rings($('wRings'), 64, [29, 23, 17, 11], 4); var s = G.state;
    $('wT').textContent = active() && G.node ? 'Chapter ' + G.node.ch + ' · ' + ABY.CHAPTERS[G.node.ch - 1].label : 'The Guardian’s Gate';
    $('wS').textContent = active() ? 'Heart ' + s.heart + ' · Resolve ' + s.resolve + ' · Trust ' + s.trust + ' · Dread ' + s.dread : (foundN() ? 'Endings found ' + foundN() + '/' + ABY.ENDING_IDS.length + ' · open Messages' : 'A message is waiting in Messages');
  }
  function renderLock() {
    var list = [], last = null; for (var i = G.log.length - 1; i >= 0; i--) if (G.log[i].k === 'in' || G.log[i].k === 'sys') { last = G.log[i]; break; }
    if (G.pend && !G.run) list.push({ title: G.pend.kind === 'wake' ? 'The phone is waking you' : dayOf(ABY.ENDINGS[G.pend.id].cont) + ' is waiting', icon: 'ic-msg', glyph: '\u2709', text: G.pend.kind === 'wake' ? 'Wake at dawn \u00B7 ' + G.wakes + (G.wakes === 1 ? ' wake left' : ' wakes left') : 'The night is over. The next one has already begun.', when: 'now', onTap: function () { open('msg'); } });
    if (G.epi && !G.epiSeen && !G.run && !G.pend) list.push({ title: 'A week later', icon: 'ic-msg', glyph: '\u2709', text: 'Five messages, all unread.', when: 'today', onTap: function () { openEpi(); } });
    if (active() && last) list.push({ title: WHO[last.who] || 'Unknown', text: last.t, when: 'now', onTap: function () { open('msg'); } });
    else if (!active() && foundN() > 0) list.push({ title: 'Gallery', icon: 'ic-gal', glyph: '❉', text: 'You have found ' + foundN() + ' of ' + ABY.ENDING_IDS.length + ' memories.', when: 'today', onTap: function () { open('gallery'); } });
    else list.push({ title: 'Unknown', text: 'You’re awake. Do you hear it? The flute is calling.', when: 'now', onTap: function () { open('msg'); },
      replies: N[ABY.START].choices.map(function (c, i) { return { label: c.label, fn: function () { G.autoPick = i; open('msg'); } }; }) });
    list.push({ title: 'Echo Flute', icon: 'ic-flute', glyph: '♪', text: G.songBest ? 'Your best: ' + G.songBest + '%. The song is waiting.' : 'Your flute is ready. The Song of Recall is waiting.', when: '3:07', onTap: function () { open('flute'); } });
    P.setNotes(list);
  }
  function renderHome2() {
    var n = foundN(), tot = ABY.ENDING_IDS.length; rings($('h2Rings'), 64, [29, 23, 17, 11], 4);
    $('h2N').textContent = n + ' of ' + tot + ' endings'; $('h2S').textContent = n ? ABY.rank(badgeN()) + ' · ' + badgeN() + ' of ' + ABY.BADGE_IDS.length + ' badges' + (G.faction ? ' · ' + ABY.FACTIONS[G.faction].name : '') : 'Every choice you make can end it differently.';
    var d = $('h2Dots'); d.innerHTML = ''; ABY.ENDING_IDS.forEach(function (id) { var i = document.createElement('i'); if (G.found[id]) { i.className = 'f'; i.style.background = ECOL[id][1]; i.style.color = ECOL[id][0]; i.title = ABY.ENDINGS[id].title; } d.appendChild(i); });
    var b = $('h2Badges'); b.innerHTML = ''; ABY.BADGES.forEach(function (x) { var e = document.createElement('span'); e.textContent = G.badges[x.id] ? x.name : '? ' + x.hint; if (!G.badges[x.id]) e.className = 'off'; b.appendChild(e); });
  }
  function maybeGuide() {                                                   // first run only: say what to do, once
    if (G.guided || foundN() > 0 || !$('guide').hidden || $('memory').classList.contains('on') || ABY.Song.active) return; renderSettings(); $('guide').hidden = false; $('gOk').focus({ preventScroll: true });
  }
  function renderGallery() {
    var box = $('tiles'); box.innerHTML = ''; $('gSub').textContent = foundN() + ' of ' + ABY.ENDING_IDS.length + ' memories'; P.badge('gallery', 0); $('gShare').hidden = foundN() === 0; $('gEpi').hidden = !G.epi;
    ABY.ENDING_IDS.forEach(function (id) {
      var E = ABY.ENDINGS[id], f = G.found[id], b = document.createElement('button'); b.type = 'button'; b.className = 'tile ' + (f ? 'f' : 'locked');
      if (f) { b.style.setProperty('--g1', ECOL[id][0] + '88'); b.style.setProperty('--g2', ECOL[id][1]); }
      var h = document.createElement('h3'), p = document.createElement('p'); h.textContent = f ? E.name : 'Locked'; p.textContent = f ? '' : E.hint; b.appendChild(h); b.appendChild(p);
      if (f) b.addEventListener('click', function () { ABY.Audio.sfx('ui'); memory(id, 'Memory', false); }); box.appendChild(b);
    });
    renderFaction(); renderBadges();
  }
  function badgeN() { return ABY.BADGE_IDS.filter(function (b) { return G.badges[b]; }).length; }
  function renderFaction() {
    var box = $('faction'); box.innerHTML = ''; var F = ABY.FACTIONS, cur = G.faction && F[G.faction], lean = G.lean && F[G.lean];
    var h = document.createElement('h3'); h.textContent = cur ? 'Sworn to ' + cur.name : 'Factions'; box.appendChild(h);
    var p = document.createElement('p'); p.textContent = cur ? ABY.rank(badgeN()) + ' \u00B7 ' + badgeN() + ' of ' + ABY.BADGE_IDS.length + ' badges. ' + cur.blurb : (foundN() ? (lean ? lean.name + ' is calling you. ' : '') + 'Pledge to one. It is your own choice, and you can change it.' : 'Find an ending to hear them call.'); box.appendChild(p);
    if (!foundN()) return;
    var row = document.createElement('div'); row.className = 'facrow';
    ABY.FACTION_IDS.forEach(function (id) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'fbtn' + (G.faction === id ? ' on' : '') + (G.lean === id ? ' lean' : ''); b.style.setProperty('--fc', F[id].color); b.setAttribute('aria-pressed', G.faction === id ? 'true' : 'false'); b.textContent = F[id].name.replace('The ', '');
      b.addEventListener('click', function () { ABY.Audio.sfx('ui'); G.faction = id; save(); renderFaction(); }); row.appendChild(b);
    }); box.appendChild(row);
  }
  function renderBadges() {
    var box = $('badges'); box.innerHTML = ''; $('bSub').textContent = badgeN() + ' of ' + ABY.BADGE_IDS.length + ' badges';
    ABY.BADGES.forEach(function (b) {
      var e = !!G.badges[b.id], d = document.createElement('div'); d.className = 'bdg' + (e ? ' on' : ''); var i = document.createElement('i'); i.textContent = e ? '\u2605' : '\u2022'; var t = document.createElement('span'); t.textContent = e ? b.name : b.hint; d.appendChild(i); d.appendChild(t); d.setAttribute('title', b.hint); box.appendChild(d);
    });
  }
  function renderPulse() {
    rings($('bigR'), 120, [54, 44, 34, 24], 8); var s = G.state, v = active() ? [s.heart, s.resolve, s.trust, s.dread] : [0, 0, 0, 0], box = $('ringsL'); box.innerHTML = '';
    [['Heart', '#ff6ec7', 'What she remembers'], ['Resolve', '#ffd34d', 'What she will risk'], ['Trust', '#7cffb2', 'Who she lets in'], ['Dread', '#ff4d5e', 'What has seen her (at 6 she comes apart)']].forEach(function (r, i) {
      var d = document.createElement('div'); d.className = 'rl'; var l = document.createElement('div'), b = document.createElement('b'), sm = document.createElement('small'), val = document.createElement('span');
      b.textContent = r[0]; b.style.color = r[1]; sm.textContent = r[2]; l.appendChild(b); l.appendChild(sm); val.className = 'v'; val.style.color = r[1]; val.textContent = v[i] + '/' + (i === 3 ? ABY.MAX_DREAD : 5); d.appendChild(l); d.appendChild(val); box.appendChild(d);
    });
    if (active()) ABY.BOND_IDS.forEach(function (w) {   // how she has treated each of the five (only those she has touched, so nothing is spoiled)
      var n = ABY.bond(s, w); if (!n) return; var nm = ABY.BONDS[w].name, col = n > 0 ? '#c9b8ff' : '#ff8a9a', d = document.createElement('div'); d.className = 'rl bond'; var l = document.createElement('div'), b = document.createElement('b'), sm = document.createElement('small'), val = document.createElement('span');
      b.textContent = nm.charAt(0).toUpperCase() + nm.slice(1); b.style.color = col; sm.textContent = n >= 3 ? 'Devoted to you' : n === 2 ? 'Warm toward you' : n === 1 ? 'Kind to you' : 'Cold toward you'; l.appendChild(b); l.appendChild(sm); val.className = 'v'; val.style.color = col; val.textContent = (n > 0 ? '+' : '') + n; d.appendChild(l); d.appendChild(val); box.appendChild(d); });
    if (active()) ABY.carried(s).forEach(function (o) {   // her pocket: what she picked up and has not spent yet (a cursed one says so)
      var col = o.cursed ? '#ff4d5e' : '#e8d9a8', d = document.createElement('div'); d.className = 'rl pocket'; var l = document.createElement('div'), b = document.createElement('b'), sm = document.createElement('small'), val = document.createElement('span');
      b.textContent = o.name; b.style.color = col; sm.textContent = o.blurb; l.appendChild(b); l.appendChild(sm); val.className = 'v'; val.style.color = col; val.textContent = o.cursed ? '\u2620' : '\u25C6'; d.appendChild(l); d.appendChild(val); box.appendChild(d); });
    $('pSub').textContent = (active() ? 'Choices made ' + s.choices + ' · ' : '') + 'Endings found ' + foundN() + '/' + ABY.ENDING_IDS.length + (G.songBest ? ' · Song best ' + G.songBest + '%' : '');
  }
  // Notes is also the evidence board: tap two clues to pin them together. The right pair files a deduction that opens a hidden choice later on;
  // a wrong one costs battery and dread (ABY.link). Clues can only be pinned during a journey, never on an ending or in a rite.
  var pick = null, caseOpen = false;
  // the case file (ABY.caseFile): every deduction ever pinned, on any night, as one line of what really happened, in order; blanks for the rest
  function renderCase() {
    var box = $('noteList'), cf = ABY.caseFile(G.deduced || {}); box.innerHTML = '';
    $('nSub').textContent = 'Case File · ' + cf.have + ' of ' + cf.total + ' lines';
    var back = document.createElement('button'); back.type = 'button'; back.className = 'pincancel caseback'; back.id = 'nCaseBack'; back.textContent = '\u2039 Clues';
    back.addEventListener('click', function () { caseOpen = false; ABY.Audio.sfx('click'); renderNotes(); }); box.appendChild(back);
    cf.entries.forEach(function (e, i) {
      var d = document.createElement('div'); d.className = 'nt case' + (e.lines.some(function (l) { return l.text; }) ? '' : ' empty'); d.setAttribute('data-case', i);
      var h = document.createElement('h3'); h.textContent = e.when; d.appendChild(h);
      e.lines.forEach(function (l) { var p = document.createElement('p'); p.className = l.text ? 'cl' : 'cl blank'; p.setAttribute('data-line', l.id); p.textContent = l.text || 'A pair you have not pinned yet.'; d.appendChild(p); });
      box.appendChild(d);
    });
    if (cf.coda) { var c = document.createElement('div'); c.className = 'nt ded casecoda'; c.id = 'nCaseCoda'; var w = document.createElement('h3'), t = document.createElement('p'); w.textContent = WHO[cf.coda.who] || cf.coda.who; t.textContent = cf.coda.text; c.appendChild(w); c.appendChild(t); box.appendChild(c); }
    if (cf.done) { var sb = document.createElement('button'); sb.type = 'button'; sb.className = 'nt casebtn'; sb.id = 'nCaseShare'; var sh = document.createElement('h3'), sp = document.createElement('p'); sh.textContent = '\u2756 Share the closed case'; sp.textContent = 'A card with every line filled in.'; sb.appendChild(sh); sb.appendChild(sp); sb.addEventListener('click', function () { ABY.Audio.sfx('ui'); openShare('case', null, 'notes'); }); box.appendChild(sb); }
  }
  function caseButton(box) {
    var cf = ABY.caseFile(G.deduced || {}), b = document.createElement('button'); b.type = 'button'; b.className = 'nt casebtn'; b.id = 'nCase';
    var h = document.createElement('h3'), p = document.createElement('p'); h.textContent = '\u2756 Case File'; p.textContent = cf.done ? 'Every line filled in. Sorrel wrote the last one.' : cf.have + ' of ' + cf.total + ' lines of what really happened. Each deduction fills one, on any night.';
    b.appendChild(h); b.appendChild(p); b.addEventListener('click', function () { caseOpen = true; pick = null; ABY.Audio.sfx('click'); buzz(8); renderNotes(); }); box.appendChild(b);
  }
  function emptyNotes() {                                                 // nothing found yet: say what will land here, and fill the page while it waits
    var d = document.createElement('div'), g = document.createElement('div'), h = document.createElement('h3'), p = document.createElement('p'), ul = document.createElement('ul'); d.className = 'nempty'; g.className = 'ng'; g.setAttribute('aria-hidden', 'true'); g.textContent = '\u270E';
    h.textContent = 'No clues yet'; p.textContent = 'What you find is kept here, and some of it unlocks things you can say. Pin two together and they may tell you something neither could.';
    ['Photos', 'Recordings', 'Calls', 'Pages'].forEach(function (t) { var li = document.createElement('li'); li.textContent = t; ul.appendChild(li); }); d.appendChild(g); d.appendChild(h); d.appendChild(p); d.appendChild(ul); return d;
  }
  function renderNotes(msg) {
    if (caseOpen) { noteN = 0; P.badge('notes', 0); return renderCase(); }
    var box = $('noteList'); box.innerHTML = ''; noteN = 0; P.badge('notes', 0); var ks = active() ? G.state.notes : [], live = canPin();
    var ded = active() ? ABY.LINKS.filter(function (l) { return G.state.flags['link_' + l.id]; }) : [];
    if (ks.indexOf(pick) < 0) pick = null;
    $('nSub').textContent = ks.length + ' of ' + Object.keys(ABY.NOTES).length + ' clues' + (ded.length ? ' · ' + ded.length + (ded.length === 1 ? ' deduction' : ' deductions') : '');
    if (!ks.length) { if (Object.keys(G.deduced || {}).length) caseButton(box); box.appendChild(emptyNotes()); return; }
    // the tray stays on screen while the list scrolls (position: sticky): what she has picked, a way to put it down, and what her last pin did
    var tray = document.createElement('div'); tray.className = 'pintray' + (live ? ' on' : ''); tray.setAttribute('role', 'status'); tray.setAttribute('aria-live', 'polite');
    var tt = document.createElement('span'); tt.id = 'nMsg';
    tt.textContent = msg || (live ? (pick ? '' : 'Tap two clues that belong together to pin them. A wrong pair costs you.') : 'Clues can be pinned together during a journey.');
    if (pick) { var b = document.createElement('b'); b.textContent = '\u201C' + ABY.NOTES[pick].title + '\u201D'; tt.appendChild(document.createTextNode('Pinning ')); tt.appendChild(b); tt.appendChild(document.createTextNode(': now tap the clue it goes with.')); }
    tray.appendChild(tt);
    if (pick) { var x = document.createElement('button'); x.type = 'button'; x.className = 'pincancel'; x.id = 'nCancel'; x.textContent = 'Cancel'; x.addEventListener('click', function () { pick = null; ABY.Audio.sfx('click'); renderNotes(); }); tray.appendChild(x); }
    box.appendChild(tray); caseButton(box);
    var cr = credits(G.state);
    ded.forEach(function (l) { var d = document.createElement('div'); d.className = 'nt ded'; d.setAttribute('data-ded', l.id); var h = document.createElement('h3'), p = document.createElement('p'); h.textContent = '✦ ' + l.title; p.textContent = l.text; d.appendChild(h); d.appendChild(p);
      cr.filter(function (c) { return c.link === l; }).forEach(function (c) { var m = document.createElement('small'); m.className = 'cred'; m.style.color = c.app.c[0]; m.textContent = c.app.glyph + ' ' + c.app.name + ' showed you this'; d.appendChild(m); });
      box.appendChild(d); });
    ks.forEach(function (k) {
      var n = ABY.NOTES[k], d = document.createElement(live ? 'button' : 'div'); d.className = 'nt' + (live ? ' pin' : '') + (pick === k ? ' sel' : ''); d.setAttribute('data-note', k);
      if (live) { d.type = 'button'; d.setAttribute('aria-pressed', pick === k ? 'true' : 'false'); d.addEventListener('click', function () { pinTap(k); }); }
      var h = document.createElement('h3'), p = document.createElement('p'); h.textContent = n.title; p.textContent = n.text; d.appendChild(h); d.appendChild(p); box.appendChild(d);
    });
  }
  function canPin() { return G.run && G.state && N[G.state.node] && !N[G.state.node].ending && !N[G.state.node].song && !ABY.Song.active; }
  function pinTap(k) {
    if (!canPin()) return renderNotes();
    ABY.Audio.init();
    if (!pick || pick === k) { pick = pick === k ? null : k; ABY.Audio.sfx('click'); buzz(8); return renderNotes(); }
    var a = pick; pick = null; var ns = ABY.link(G.state, a, k), app = ABY.helpedBy(a, k);
    if (!ns) { ABY.Audio.sfx('ui'); return renderNotes('Those two are already pinned together.'); }
    var id = ns.linked; delete ns.linked; G.state = ns;
    if (id) {
      var L = ABY.LINKS.filter(function (l) { return l.id === id; })[0], stB = ABY.storeOpen(storeMeta()); G.deduced[id] = 1; if (app) G.helped[id] = app;
      ABY.Audio.sfx('choice'); buzz(30); P.banner({ title: 'Notes', icon: 'ic-notes', glyph: '✦', text: 'Deduction: ' + L.title });
      renderNotes(app ? 'They fit. ' + ABY.STORE.filter(function (x) { return x.id === app; })[0].name + ' saw it first. Somewhere later, this will matter.' : 'They fit. Somewhere later, this will matter.'); storeAlert(stB);
    } else {
      ABY.Audio.sfx('glitch'); buzz([60, 50, 60]); fx($('screen'), 'glitch', 400);
      renderNotes('They don’t fit. The phone laughs at you, very quietly. (−2% battery, +1 dread)');
    }
    world(); save();
    if (!G.delivering && G.node && !G.node.ending && !G.node.song) showReplies(G.node);   // a deduction can open a choice in the scene she is in
  }
  function renderStore() {
    var box = $('stList'); box.innerHTML = ''; var m = storeMeta(), got = 0, fresh = storeNews(); if (canInstall()) installRow(box);
    ABY.STORE.forEach(function (a) {
      var ok = ABY.storeHas(m, a.key), has = G.apps[a.id], isNew = fresh.indexOf(a.id) >= 0; if (has) got++;
      var row = document.createElement('div'); row.className = 'sti' + (ok ? '' : ' lk'); row.setAttribute('data-id', a.id);
      var ic = document.createElement('span'); ic.className = 'ico'; ic.textContent = ok ? a.glyph : '?'; ic.style.background = 'linear-gradient(145deg,' + a.c[0] + ',' + a.c[1] + ')';
      var tx = document.createElement('div'); tx.className = 'tx'; var b = document.createElement('b'), sm = document.createElement('small');
      b.textContent = ok ? a.name : 'Locked'; if (isNew) { var nw = document.createElement('span'); nw.className = 'new'; nw.textContent = 'NEW'; b.appendChild(nw); }
      sm.textContent = ok ? a.tag + ' — ' + a.blurb : 'found' in a.key ? 'Find ' + a.key.found + ' ending' + (a.key.found === 1 ? '' : 's') + ' to see this listing.' : '“' + a.hint + '”';
      tx.appendChild(b); tx.appendChild(sm);
      var g = document.createElement('button'); g.type = 'button'; g.className = 'get' + (ok ? '' : ' lk'); g.textContent = !ok ? 'LOCKED' : has ? 'OPEN' : 'GET'; g.disabled = !ok;
      g.addEventListener('click', function () { if (!ok) return; if (!G.apps[a.id]) { G.apps[a.id] = 1; [G.state, G.cp].forEach(function (s) { if (s && s.flags) s.flags['app_' + a.id] = 1; }); save(); ABY.Audio.sfx('ui'); } renderApp(a.id); P.show('appx'); });
      row.appendChild(ic); row.appendChild(tx); row.appendChild(g); box.appendChild(row);
    });
    var open = ABY.storeOpen(m); open.forEach(function (id) { G.stSeen[id] = 1; }); if (fresh.length) save(); P.badge('store', 0);   // seen now: the NEW tags stay until she leaves
    $('stSub').textContent = got + ' installed · ' + open.length + ' of ' + ABY.STORE.length + ' listings';
  }
  // ---- the app on her REAL phone: offline + install ----
  // sw.js keeps a copy of the game so it opens with no signal. Android Chrome offers an install prompt (kept for the card); iPhone Safari has none,
  // so the card opens a sheet with Safari's three taps. The card sits at the top of the phone's own App Store: phones only, from the second visit,
  // never inside the installed app or once it is installed.
  var bip = null, standalone = !!(navigator.standalone || (window.matchMedia && window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches));
  var coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches), ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  function appSetup() {
    try { if (navigator.serviceWorker && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(function () {}); } catch (e) { /* no service worker: online only */ }
    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); bip = e; if (P.screen === 'store') renderStore(); if (P.screen === 'settings') renderSettings(); });
    window.addEventListener('appinstalled', function () { bip = null; G.install = 1; save(); if (P.screen === 'store') renderStore(); });
    if (standalone && G.install !== 1) { G.install = 1; save(); }
  }
  function installNow() {                                             // the App Store card and the Settings row
    ABY.Audio.sfx('ui');
    if (bip) { var e = bip; bip = null; try { e.prompt(); e.userChoice.then(function (c) { if (c && c.outcome === 'accepted') { G.install = 1; save(); } renderStore(); renderSettings(); }, function () {}); } catch (err) { /* a prompt only works once */ } return; }
    $('inst').hidden = false; $('instOk').focus({ preventScroll: true });
  }
  // What's New (Settings): the releases a player would have seen, newest first, from what actually shipped. Add one with each player-facing change.
  var RELEASES = [
    { v: '2.7', d: '25 Dec 2026', n: ['The Eye\u2019s end of the line: what it sees, what it dreamed, and who was at the keyhole', 'Everyone Before You: three nights with two hundred and fourteen people who had never been introduced'] },
    { v: '2.6', d: '25 Dec 2026', n: ['Day Seven: with the door open, ask them all what happened at 3:07', 'The Guardian\u2019s end: three nights with his hands on the door'] },
    { v: '2.5', d: '25 Dec 2026', n: ['ECHO writes back: three nights of messages from the name beside the bars', 'Drag a thumb across a painting to look around it', 'Upright: drag the top of the chat to give the story the screen'] },
    { v: '2.4', d: '25 Dec 2026', n: ['She breathes, blinks and watches your thumb, and everyone who calls has a stage of their own', 'Every voice has its own room of sound, and dread has a heartbeat', 'Day Six: ask the Queen who else came for the phone'] },
    { v: '2.3', d: '22 Oct 2026', n: ['Add Abyss to your Home Screen: it opens full screen and plays with no signal', 'Settings: About (your data stays on this phone) and What\'s New', 'When an app\'s clue opens a deduction, Notes, the ending card and the app\'s own page give it the credit'] },
    { v: '2.2', d: '22 Oct 2026', n: ['The App Store grows: twelve listings, opened by what you have done, with reviews that remember you', 'Installed apps reach into the night: each speaks once, on a later day', 'Four apps leave a clue that can open a deduction your journey missed'] },
    { v: '2.1', d: '21 Oct 2026', n: ['Salt, a crayon and a cursed mirror: picked up early, spent days later', 'Codas, detours and second sight: the story remembers your other journeys', 'Bonds: how you treat the five who speak to you opens and closes choices', 'Day Seven: the accusation, and a new ending', 'Haptics: a heartbeat as dread rises, calls that shake the phone', 'A photosensitivity warning and a Calm flashes setting'] },
    { v: '2.0', d: '20 Oct 2026', n: ['Seven nights, and ten different ways to begin', 'Falls and checkpoints: wake at the last dawn, or start over', 'Scars: every fall marks every later journey', 'The evidence board: pin clues together in Notes', 'The Clock, overnight messages, and calls you have to answer'] },
    { v: '1.2', d: '19 Oct 2026', n: ['Day Two and Day Three', 'Rhythm rites on the Echo Flute', 'Reply from the lock screen'] },
    { v: '1.0', d: '21 Sep 2026', n: ['Kudbee Abyss: a story told through a haunted phone'] },
  ];
  function openEpi() {
    var box = $('epiList'); box.innerHTML = '';
    ABY.epilogueFor(G.epi).forEach(function (m) {
      var d = document.createElement('section'); d.className = 'nrel'; var h = document.createElement('h4'), u = document.createElement('ul'), li = document.createElement('li');
      h.textContent = WHO[m.who]; li.textContent = m.text; u.appendChild(li); d.appendChild(h); d.appendChild(u); box.appendChild(d);
    });
    $('epi').hidden = false; ABY.Audio.sfx('ui'); $('epiOk').focus({ preventScroll: true });
    if (!G.epiSeen) { G.epiSeen = true; save(); renderLock(); }
  }
  function renderNews() {
    var box = $('newsList'); box.innerHTML = '';
    RELEASES.forEach(function (r) {
      var d = document.createElement('section'); d.className = 'nrel'; var h = document.createElement('h4'), s = document.createElement('small'), u = document.createElement('ul');
      h.textContent = 'Version ' + r.v; s.textContent = r.d; h.appendChild(s); r.n.forEach(function (t) { var li = document.createElement('li'); li.textContent = t; u.appendChild(li); });
      d.appendChild(h); d.appendChild(u); box.appendChild(d);
    });
  }
  function canInstall() { return coarse && !standalone && G.install !== 1 && G.visits >= 2 && (!!bip || ios); }
  function installRow(box) {
    var row = document.createElement('div'); row.className = 'sti real'; row.setAttribute('data-id', 'abyss');
    var ic = document.createElement('img'); ic.className = 'ico'; ic.src = 'assets/app/apple-touch-icon.png'; ic.alt = '';
    var tx = document.createElement('div'); tx.className = 'tx'; var b = document.createElement('b'), sm = document.createElement('small');
    b.textContent = 'Kudbee Abyss'; var nw = document.createElement('span'); nw.className = 'new'; nw.textContent = 'YOUR PHONE'; b.appendChild(nw);
    sm.textContent = 'Put this phone on your real one: it opens full screen from your home screen, and it works with no signal.';
    tx.appendChild(b); tx.appendChild(sm);
    var g = document.createElement('button'); g.type = 'button'; g.className = 'get'; g.id = 'stInstall'; g.textContent = 'GET';
    g.addEventListener('click', installNow);
    row.appendChild(ic); row.appendChild(tx); row.appendChild(g); box.appendChild(row);
  }
  function stars(n) { var r = Math.round(n); return '★★★★★'.slice(0, r) + '☆☆☆☆☆'.slice(0, 5 - r); }
  function renderApp(id) {
    var a = ABY.STORE.filter(function (x) { return x.id === id; })[0]; if (!a) return;
    var rv = ABY.storeReviews(storeMeta(), id), avg = rv.shown.reduce(function (t, r) { return t + r.stars; }, 0) / Math.max(1, rv.shown.length);
    $('axName').textContent = a.name; $('axTag').textContent = a.tag; var box = $('axBody'); box.innerHTML = '';
    function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
    var hero = el('div', 'axh'), ic = el('span', 'ico', a.glyph); ic.style.background = 'linear-gradient(145deg,' + a.c[0] + ',' + a.c[1] + ')';
    var ht = el('div', 'tx'); ht.appendChild(el('b', '', a.name)); ht.appendChild(el('small', 'rate', stars(avg) + ' ' + avg.toFixed(1) + ' · ' + rv.shown.length + ' review' + (rv.shown.length === 1 ? '' : 's'))); ht.appendChild(el('small', '', 'Free · v3.07 · ' + (G.apps[id] ? 'Installed' : 'Not installed')));
    hero.appendChild(ic); hero.appendChild(ht); box.appendChild(hero);
    var bl = el('div', 'nt'); bl.appendChild(el('p', '', a.blurb)); box.appendChild(bl);
    a.lore.forEach(function (t) { var d = el('div', 'nt'); d.appendChild(el('p', '', t)); box.appendChild(d); });
    box.appendChild(el('h3', 'axr', 'Reviews'));
    rv.shown.forEach(function (r) {
      var d = el('div', 'rv' + (r.key ? ' k' : '')), top = el('div', 'rvt'); top.appendChild(el('span', 'st', stars(r.stars))); top.appendChild(el('b', '', r.who)); if (r.key) top.appendChild(el('i', '', 'because you were there'));
      d.appendChild(top); d.appendChild(el('p', '', r.text)); box.appendChild(d);
    });
    if (rv.sealed) box.appendChild(el('p', 'hint2 sealed', rv.sealed === 1 ? '1 more review is here. It is not written for you yet.' : rv.sealed + ' more reviews are here. They are not written for you yet.'));
  }
  function renderFlute() { $('fBest').textContent = G.songBest ? G.songBest + '%' : '—'; }
  function renderSettings() {
    $('togSnd').classList.toggle('on', !ABY.Audio.muted); $('setSnd').setAttribute('aria-pressed', ABY.Audio.muted ? 'false' : 'true');
    $('gfxS').textContent = GFXN[G.gfx] + (G.gfx === 0 ? TIERN[G.gfxTier] : ''); $('sndLvS').textContent = SNDN[G.sndLv]; $('setSndLv').disabled = ABY.Audio.muted; $('hapLvS').textContent = HAPN[G.hapLv]; $('setHapLv').disabled = !G.haptics;
    $('setInstall').hidden = !canInstall(); $('setVer').textContent = 'Version ' + RELEASES[0].v + ' · ' + RELEASES[0].d;
    $('togHap').classList.toggle('on', G.haptics); $('setHap').setAttribute('aria-pressed', G.haptics ? 'true' : 'false');
    ['setCalm', 'gCalm'].forEach(function (id) { $(id).setAttribute('aria-pressed', G.calm ? 'true' : 'false'); }); $('togCalm').classList.toggle('on', !!G.calm); $('togCalmG').classList.toggle('on', !!G.calm);
  }
  function arm(id, msg, doIt) {                                           // a danger button needs two taps
    var b = $(id), s = b.querySelector('small'), orig = s.getAttribute('data-o') || s.textContent; s.setAttribute('data-o', orig);
    b.addEventListener('click', function () { if (armT[id]) { clearTimeout(armT[id]); armT[id] = 0; s.textContent = orig; doIt(); } else { ABY.Audio.sfx('ui'); s.textContent = msg; armT[id] = setTimeout(function () { armT[id] = 0; s.textContent = orig; }, 3200); } });
  }

    function open(app) { P.show(app); }
  function onShow(name) {
    if (name !== 'msg') closeMemory(); else G.pending = 0;
    if (name !== 'msg') G.autoPick = null;
    $('inst').hidden = true; $('news').hidden = true; $('epi').hidden = true; $('who').hidden = true;
    if (name === 'home') { maybeGuide(); if (G.pend && !G.run) P.badge('msg', 1); }       // an unfinished night waits behind the Messages icon
    if (name === 'lock') renderLock(); else if (name === 'home') renderHome(); else if (name === 'home2') renderHome2(); else if (name === 'gallery') renderGallery(); else if (name === 'pulse') renderPulse(); else if (name === 'store') renderStore(); else if (name === 'flute') renderFlute(); else if (name === 'notes') { caseOpen = false; renderNotes(); } else if (name === 'settings') renderSettings();
    else if (name === 'msg') openMsgApp();
    if (name !== 'msg' && G.node && name !== 'lock') { /* the wallpaper keeps the speaker in view */ }
  }

  // ---- loop ----
  function flash(fn) { var f = $('flash'); f.style.opacity = '1'; setTimeout(function () { fn(); setTimeout(function () { f.style.opacity = '0'; }, 60); }, reduced ? 30 : 200); }
  function update(dt, now) { if (ABY.Song.active) ABY.Song.update(dt); else { ABY.Audio.wander(now, ABY.Scene.mood); if (P.screen === 'msg' && G.run) ABY.Audio.roomTick(now, G.state.dread); ambient(dt); } }
  function frame(now) { raf = requestAnimationFrame(frame); var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016; last = now; update(dt, now); ABY.Scene.render(now); ABY.Song.draw(); }
  function wake() { if (!raf && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } }
  function sleep() { cancelAnimationFrame(raf); raf = 0; }
  document.addEventListener('visibilitychange', function () { if (document.hidden) { sleep(); if (ABY.Audio.ctx) ABY.Audio.ctx.suspend(); } else { wake(); if (ABY.Audio.ctx && !ABY.Audio.muted) ABY.Audio.ctx.resume(); } });
  ABY.debug = { frames: function () { return ABY.Scene.frames; }, running: function () { return !!raf; }, scare: function (t) { scare(t); },
    // test hook: be at scene `id` with some stats (the evaluator and the screenshots use it; a player never does)
    goto: function (id, patch) {
      G.state = Object.assign(ABY.newState(), patch || {}); G.state.node = id; G.state.flags = Object.assign({}, (patch && patch.flags) || {}); G.state.notes = ((patch && patch.notes) || []).slice();
      G.cp = ABY.cleanState(JSON.parse(JSON.stringify(G.state))); G.wakes = ABY.WAKES;   // (the scene it jumps to is its dawn; a test sets ABY.game.wakes to spend them)
      clearTimeout(delayT); G.run = true; G.started = true; G.saved = null; G.log = []; G.lastCh = 0; G.slip = ''; G.seen = {}; G.ending = null; closeMemory(); stopRing(); P.lockAll(false); $('thread').innerHTML = ''; $('replies').innerHTML = '';
      if (P.screen !== 'msg') P.show('msg'); world(); deliver(id);
    },
    tick: function (dt) { ambient(dt); } };
  function resize() { ABY.Scene.resize(); ABY.Song.resize(); }
  window.addEventListener('resize', resize); window.addEventListener('orientationchange', function () { setTimeout(resize, 200); });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);

  // ---- input ----
  // the stage follows the hand: a mouse as it moves, a thumb while it is down (she looks at it, and it aims the torch in a dark scene)
  ['pointermove', 'pointerdown'].forEach(function (type) { $('screen').addEventListener(type, function (e) {
    var r = $('screen').getBoundingClientRect(), x = ((e.clientX - r.left) / r.width - 0.5) * 2, y = ((e.clientY - r.top) / r.height - 0.5) * 2;
    ABY.Scene.pointer(x, y); if (P.screen === 'msg' && !(e.target.closest && e.target.closest('#sheet, .bar, button'))) ABY.Scene.aimTorch(x, y);
  }, { passive: true }); });
  document.addEventListener('pointerdown', function () { ABY.Audio.init(); ABY.Audio.pad(G.node ? G.node.mood : 'void'); }, { once: true });
  $('thread').addEventListener('click', skip);
  $('torchBtn').addEventListener('click', function () {                            // the flashlight: costs battery, and the dark is worse without it
    if (!G.run || P.locked || G.busy) return; ABY.Audio.init(); ABY.Audio.sfx('click'); buzz(8);
    var ns = ABY.toggleLight(G.state), moved = ns.node !== G.state.node; G.state = ns; world(); save();
    if (moved) { $('replies').classList.remove('on'); deliver(ns.node); } else if (!G.delivering && G.node && !G.node.ending) showReplies(G.node);
  });
  $('rotBtn').addEventListener('click', function () { ABY.Audio.sfx('ui'); P.setOrient(G.orient === 'landscape' ? 'portrait' : 'landscape'); G.orient = P.orient; save(); });
  $('setInstall').addEventListener('click', installNow);
  $('setNews').addEventListener('click', function () { renderNews(); $('news').hidden = false; ABY.Audio.sfx('ui'); $('newsOk').focus({ preventScroll: true }); });
  $('gEpi').addEventListener('click', function () { openEpi(); });
  $('epiOk').addEventListener('click', function () { $('epi').hidden = true; ABY.Audio.sfx('click'); });
  $('newsOk').addEventListener('click', function () { $('news').hidden = true; ABY.Audio.sfx('click'); });
  $('instOk').addEventListener('click', function () { $('inst').hidden = true; ABY.Audio.sfx('click'); });
  $('gOk').addEventListener('click', function () { G.guided = true; $('guide').hidden = true; save(); });
  $('fPlay').addEventListener('click', function () { startSong(true); });
  $('shareBtn').addEventListener('click', function () { ABY.Audio.sfx('ui'); openShare('ending', G.shown, 'gallery'); });
  $('eBadge').addEventListener('click', function () { ABY.Audio.sfx('ui'); open('gallery'); });
  $('shNative').addEventListener('click', function () { shareAct('native'); }); $('shX').addEventListener('click', function () { shareAct('x'); }); $('shFb').addEventListener('click', function () { shareAct('fb'); }); $('shWa').addEventListener('click', function () { shareAct('wa'); }); $('shCopy').addEventListener('click', function () { shareAct('copy'); }); $('shSave').addEventListener('click', function () { shareAct('save'); });
  $('axBack').addEventListener('click', function () { ABY.Audio.sfx('ui'); P.show('store'); });
  $('shBack').addEventListener('click', function () { ABY.Audio.sfx('ui'); P.show(G.shareFrom || 'home'); });
  $('pShare').addEventListener('click', function () { ABY.Audio.sfx('ui'); openShare('progress', null, 'pulse'); }); $('gShare').addEventListener('click', function () { ABY.Audio.sfx('ui'); openShare('progress', null, 'gallery'); });
  $('memNext').addEventListener('click', function () { ABY.Audio.sfx('ui'); closeMemory(); if ($('memNext').getAttribute('data-wake') === '1') wakeRun(); else startRun(true); });
  $('memAct').addEventListener('click', function () { ABY.Audio.sfx('ui'); if ($('memAct').getAttribute('data-ended') === '1') { closeMemory(); startRun(); } else closeMemory(); });
  $('setSnd').addEventListener('click', function () { ABY.Audio.init(); ABY.Audio.setMuted(!ABY.Audio.muted); renderSettings(); save(); });
  function toggleCalm() { G.calm = !G.calm; calmed(); renderSettings(); save(); }
  $('setCalm').addEventListener('click', toggleCalm); $('gCalm').addEventListener('click', toggleCalm);
  $('setHap').addEventListener('click', function () { G.haptics = !G.haptics; syncHap(); renderSettings(); save(); buzz(15); });
  $('setGfx').addEventListener('click', function () { G.gfx = (G.gfx + 1) % 3; applyGfx(); renderSettings(); save(); ABY.Audio.sfx('ui'); });
  $('setSndLv').addEventListener('click', function () { ABY.Audio.init(); G.sndLv = (G.sndLv + 1) % 3; ABY.Audio.setVol(SNDS[G.sndLv]); renderSettings(); save(); ABY.Audio.sfx('ui'); });   // (it plays a tone at the new level)
  $('setHapLv').addEventListener('click', function () { G.hapLv = (G.hapLv + 1) % 3; renderSettings(); save(); buzz([40, 50, 40]); });
  arm('setNew', 'Tap again to erase this chat', function () { G.saved = null; G.run = false; G.log = []; save(); startRun(); });
  arm('setRes', 'Tap again to erase every memory', function () { G.pend = null; G.epi = null; G.epiSeen = false; G.found = {}; G.lastEnd = ''; G.deduced = {}; G.helped = {}; G.badges = {}; G.apps = {}; G.faction = ''; G.lean = ''; save(); renderGallery(); P.badge('gallery', 0); });
  window.addEventListener('keydown', function (e) {
    var k = e.key.toLowerCase(); if (e.repeat) return;
    if (k === 'm') { ABY.Audio.setMuted(!ABY.Audio.muted); renderSettings(); save(); return; }
    if (k === 'r' && P.canRotate()) { P.setOrient(G.orient === 'landscape' ? 'portrait' : 'landscape'); G.orient = P.orient; save(); return; }
    if (k === 'f' && P.screen === 'msg' && G.run) { $('torchBtn').click(); return; }
    if (ABY.Song.active) return;
    if (P.screen === 'lock' && (k === 'enter' || k === ' ')) { e.preventDefault(); P.unlock(); return; }
    if (P.screen === 'msg') {
      if ((k === 'enter' || k === ' ') && G.delivering) { e.preventDefault(); skip(); return; }
      var n = parseInt(k, 10), b = $('replies').querySelectorAll('.chip'); if (n >= 1 && n <= b.length) b[n - 1].click();
    }
  });

  // ---- boot ----
  function bootScreen() {                                                  // the phone powers on under the studio's name, then the lock screen is already waiting
    var b = $('boot'), l = $('bLine'), ms = reduced ? 500 : 2200, steps = ['Starting phone', 'Listening for the Abyss', 'Kudbee Nightmares Studio'];
    b.style.setProperty('--bt', ms + 'ms'); steps.forEach(function (t, i) { setTimeout(function () { l.textContent = t; }, ms * i / steps.length); });
    setTimeout(function () { b.classList.add('done'); setTimeout(function () { b.classList.add('gone'); }, 700); }, ms);
  }
  function boot() {
    load(); G.visits++; save(); appSetup(); storeNews(); if (/[?&]fresh=1(&|$)/.test(location.search)) { G.saved = null; G.pend = null; try { history.replaceState(null, '', location.pathname); } catch (e) { /* a shared link starts a clean journey: the old one stays on the phone until she plays */ } }
    ABY.Song.init($('songCv')); P.init({ onShow: onShow }); P.setOrient(G.orient);
    var pre = $('pre'), booted = false, stage = $('screen');
    function ready(gl) {
      if (booted) return; booted = true; if (!gl) stage.classList.add('nogl');
      if (G.saved) { G.state = G.saved.state; G.node = N[G.state.node]; G.log = G.saved.log; } ABY.Scene.setMood('void'); ABY.Scene.setFocus('queen'); world(); P.show('lock');
      setTimeout(function () { pre.classList.add('done'); }, 250); bootScreen(); wake();
    }
    var img = new Image(), bgi = new Image(), bgi2 = new Image(), bgi3 = new Image(), bgi4 = new Image(), tried = 0, got = 0;
    function whenThree(go) { var tag = $('three'); if (window.THREE || window.__noThree || !tag) return go(); tag.addEventListener('load', go); tag.addEventListener('error', go); }   // the 3D library loads without blocking the page: wait for it (or its failure) before the stage is made
    // the stage waits for the Queen and the city only; the other three paintings load once those are in, and join the stage as they arrive (they fade in with the mood)
    function later() { [[2, bgi2, 'assets/world/abyss-city-corrupt.webp'], [3, bgi3, 'assets/world/abyss-stairs.webp'], [4, bgi4, 'assets/world/abyss-eye.webp']].forEach(function (w) { w[1].onload = function () { ABY.Scene.addWorld(w[0], w[1]); }; w[1].src = w[2]; }); }
    function both() { if (++got === 2) later(); if (got === 2) whenThree(function () { ready(ABY.Scene.init($('three-canvas'), img, bgi.naturalWidth ? bgi : null, bgi2.naturalWidth ? bgi2 : null, bgi3.naturalWidth ? bgi3 : null, bgi4.naturalWidth ? bgi4 : null)); }); }
    img.onload = both; bgi.onload = both; bgi.onerror = both;      // the cities are a bonus: without them the nebula stays
    img.onerror = function () { if (tried++ === 0) img.src = 'assets/character/queen.png'; else ready(false); };
    var eyeImg = bgi4;
    ABY.Art = { queen: img, city: bgi, corrupt: bgi2, stairs: bgi3, eye: eyeImg };                       // the share cards are painted from these
    img.src = 'assets/character/queen-960.webp'; bgi.src = 'assets/world/abyss-city.webp';
    setTimeout(function () { ready(false); }, 6000);                    // a slow or blocked 3D library never keeps her waiting
  }
  boot();
})();
