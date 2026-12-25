/* =====================================================================
 * Kudbee Abyss - scene.js (THE STAGE, three.js r128)
 * The art is a plane in a living void. The camera glides to whoever is speaking
 * (the Queen in the middle, the Guardian on the left, Vey on the right), the world
 * changes mood with the story (light, fog, tint, shards), the crystal and the gate
 * step forward for their scenes, and every choice throws a burst of sparks.
 * Layout is phone first: in landscape the art sits in the left half and the
 * dialogue takes the right; in portrait the art sits up and the dialogue below.
 * ===================================================================== */
var ABY = window.ABY = window.ABY || {};

// The frame-time governor: 0 = full, 1 = lite, 2 = minimal. A weak GPU (an older iPhone) is found by how long its frames take, never by a model name:
// when a window of frames averages slower than ~38 fps the tier steps down one (never back up in a session, so it cannot flap). Pure: it takes milliseconds, returns the tier.
ABY.Perf = (function () {
  var P = { tier: 0, auto: true, SLOW: 26, WIN: 60, SKIP: 90, n: 0, sum: 0, seen: 0 };
  P.reset = function (tier, auto) { P.tier = tier || 0; P.auto = auto !== false; P.n = 0; P.sum = 0; P.seen = 0; };
  P.step = function (ms) {                                    // -> the new tier when it just dropped, else -1
    if (!P.auto || P.tier >= 2 || !(ms > 0) || ms > 250) return -1;       // (a gap over a quarter second is a hidden tab or a stall, not the GPU)
    if (P.seen++ < P.SKIP) return -1;                           // (the first frames carry the page loading)
    P.sum += ms;
    if (++P.n < P.WIN) return -1;
    var slow = P.sum / P.n > P.SLOW; P.n = 0; P.sum = 0;
    if (!slow) return -1;
    P.seen = P.SKIP - 30; return ++P.tier;                       // (half a second to settle at the new tier before it is judged)
  };
  return P;
})();

ABY.Scene = (function () {
  var T = window.THREE;
  var S = { ready: false, frames: 0, mood: 'void', focus: 'queen', stage: 'chat', dim: 1, dimT: 1, dark: 0, throne: 0, eye: 0, eyeT: 0, torch: 0, torchT: 0, dread: 0, who: '', night: 0, nightT: 0, blink: 0, reduced: false, layout: { land: false, d0: 12 } };
  var scene, camera, renderer, art, artMat, bg, bgMat, bg2, bg2Mat, bg3, bg3Mat, bg4, bg4Mat, torchL, torchCone, shards, crystal, gate, gateMat, rays = [], motes, sparks, keyL, rimL, fillL, crystalL;
  var W = 1, H = 1, Hp = 8, Wp = 6, pointer = { x: 0, y: 0 }, tilt = { x: 0, y: 0 };
  var cam = { x: 0, y: 0, z: 9, lx: 0, ly: 0 }, camT = { x: 0, y: 0, z: 9, lx: 0, ly: 0 };
  var look = { crystal: 0, gate: 0, artA: 1, open: 0, who: 0, scene: 0 }, lookT = { crystal: 0, gate: 0, artA: 1, open: 0, who: 0, scene: 0 };
  var MOODS = {
    void:  { fog: 0x0a0420, key: 0xc46bff, rim: 0x39e6ff, shard: 0x6a3cff, tint: [0.80, 0.78, 0.95], rays: 0.05, dens: 0.020 },
    spire: { fog: 0x041a2a, key: 0x39e6ff, rim: 0xff6ec7, shard: 0x2fd0ff, tint: [0.70, 0.90, 1.00], rays: 0.09, dens: 0.016 },
    dusk:  { fog: 0x1a0a30, key: 0xff8a5c, rim: 0x7cffb2, shard: 0xff7a5c, tint: [1.00, 0.82, 0.80], rays: 0.06, dens: 0.018 },
    gate:  { fog: 0x120830, key: 0xffd34d, rim: 0xc46bff, shard: 0xffd34d, tint: [0.90, 0.85, 1.00], rays: 0.12, dens: 0.014 },
    dawn:  { fog: 0x24163c, key: 0xffe9b0, rim: 0x7cffb2, shard: 0xffe9b0, tint: [1.00, 1.00, 1.00], rays: 0.14, dens: 0.012 },
    throne: { fog: 0x0e0006, key: 0xff3a2a, rim: 0xffa83c, shard: 0xff4a1c, tint: [0.78, 0.66, 0.7], rays: 0.1, dens: 0.022 },
    dark:  { fog: 0x070008, key: 0xff3c3c, rim: 0x6a0fcc, shard: 0xb01030, tint: [0.55, 0.50, 0.62], rays: 0.03, dens: 0.026 },
  };
  var GATE = { dawn: [0xffd34d, 0xff9a5c], song: [0x39e6ff, 0xff6ec7], echo: [0xc46bff, 0x7cffb2], silence: [0x8890a8, 0x40485c], crown: [0xff2040, 0x400010], daybreak: [0xfff1b0, 0xffd34d], keeper: [0x8aa0ff, 0x1a1a3a], loop: [0x30ff90, 0x101020], chorus: [0xff9ad5, 0xffd34d], watched: [0xff4d5e, 0x05030c], names: [0xf4f0e0, 0x3fd6c0], caller: [0x9fe870, 0x0a1a10], drowned: [0x3fd6c0, 0x03141a], warned: [0xfff1b0, 0xffc27a], nightline: [0xffc27a, 0x1a1030], passed: [0xff7aa8, 0x08040e], firstpage: [0xffb8d0, 0x3a1030], cradle: [0xff9ab8, 0x1a0610], seventh: [0xfff6d8, 0xffb86b], lowdoor: [0xffe9c4, 0xff9ec7], throne: [0xc46bff, 0x1a0030], again: [0x39e6ff, 0x05030c] };
  var CHAR = { queen: [0.47, 0.20, 0.60], guardian: [0.17, 0.30, 0.78], vey: [0.80, 0.60, 0.78] };   // art u, v(from the top), how close the camera comes (1 = framing the whole art)
  var plate = null, plateP = [0.5, 0.5], plateT = 0, plates = {}, hand = { x: 0.5, w: 0, hold: 0 }, live = null, pres = null, mist, watch = [], soft, gaze = { x: 0, y: 0, tx: 0, ty: 0, hold: 0 }, ptr = { x: 0, y: 0 }, blinkIn = 2.5, blinkT = -1, talk = 0, tear = 0, beam = { x: 0, y: 0 }, aimed = false;   // the living stage (alive.js)
  var STAND = { WREN: [0.5, 0.5, 0.50, -0.62], SORREL: [0.56, 0.5, 0.54, -1.05], CHOIR: [0.5, 0.5, 0.60, -0.35], ECHO: [0.5, 0.5, 0.66, -0.50], HOLE: [0.5, 0.5, 0.58, -0.35] };   // the same for the others' own stages, + how far the view drops in portrait to keep them above the sheet
  var tmpC;                                                       // (made in make(): THREE may not have loaded, and the game still runs without the 3D)

  // a far painting stacked behind the city, faded in by the mood: 2 the city corrupted (the red eye), 3 the stairway to the eye (mood 'throne'), 4 the Eye itself
  // looking out (setEye). Its picture may arrive after the stage is made, so a world can be added at any time; one that is missing leaves the city alone.
  var WORLD_Z = { 2: -45.5, 3: -45, 4: -44.5 };
  function addWorld(n, im) {
    if (!bg || !scene || !im || !im.naturalWidth || (n === 2 && bg2) || (n === 3 && bg3) || (n === 4 && bg4)) return false;
    var tex = new T.Texture(im); tex.needsUpdate = true;
    var mat = new T.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, fog: false });
    var mesh = new T.Mesh(new T.PlaneGeometry(96, 96 * im.naturalHeight / im.naturalWidth), mat); mesh.position.set(0, 1, WORLD_Z[n]); scene.add(mesh);
    if (n === 2) { bg2Mat = mat; bg2 = mesh; } else if (n === 3) { bg3Mat = mat; bg3 = mesh; } else { bg4Mat = mat; bg4 = mesh; }
    return true;
  }
  function make(container, img, bgImg, bgImg2, bgImg3, bgImg4) {
    T = window.THREE;                                                // (the library loads without blocking the page, so it is read when the stage is made, not when this file runs)
    if (!T) return false;
    tmpC = new T.Color();
    try {
      var coarse = window.matchMedia && window.matchMedia('(pointer:coarse)').matches;
      renderer = new T.WebGLRenderer({ antialias: !coarse, powerPreference: 'high-performance' });
    } catch (e) { return false; }
    S.reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    S.applyQuality(true);
    container.appendChild(renderer.domElement);
    scene = new T.Scene(); scene.background = new T.Color(0x05031a); scene.fog = new T.FogExp2(0x0a0420, 0.02);
    camera = new T.PerspectiveCamera(46, 1, 0.1, 120);

    scene.add(new T.AmbientLight(0x505070, 1.0));
    keyL = new T.DirectionalLight(0xc46bff, 1.0); keyL.position.set(4, 5, 6); scene.add(keyL);
    rimL = new T.PointLight(0x39e6ff, 1.5, 30); rimL.position.set(-5, 2, 5); scene.add(rimL);
    fillL = new T.PointLight(0xff6ec7, 0.9, 30); fillL.position.set(5, -3, 4); scene.add(fillL);
    torchL = new T.PointLight(0xfff0d0, 0, 28); scene.add(torchL);                                      // the phone's flashlight
    var tc = document.createElement('canvas'); tc.width = tc.height = 128; var tx = tc.getContext('2d'), tg = tx.createRadialGradient(64, 64, 0, 64, 64, 64); tg.addColorStop(0, 'rgba(255,244,214,0.9)'); tg.addColorStop(0.4, 'rgba(255,236,190,0.35)'); tg.addColorStop(1, 'rgba(255,230,180,0)'); tx.fillStyle = tg; tx.fillRect(0, 0, 128, 128);
    torchCone = new T.Mesh(new T.PlaneGeometry(16, 16), new T.MeshBasicMaterial({ map: new T.CanvasTexture(tc), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false })); torchCone.position.z = 3; scene.add(torchCone);

    // far nebula
    var nc = document.createElement('canvas'); nc.width = nc.height = 256; var nx = nc.getContext('2d');
    var ng = nx.createRadialGradient(128, 128, 0, 128, 128, 128);
    ng.addColorStop(0, 'rgba(120,40,220,0.55)'); ng.addColorStop(0.5, 'rgba(57,230,255,0.14)'); ng.addColorStop(1, 'rgba(5,3,26,0)');
    nx.fillStyle = ng; nx.fillRect(0, 0, 256, 256);
    var neb = new T.Mesh(new T.PlaneGeometry(46, 34), new T.MeshBasicMaterial({ map: new T.CanvasTexture(nc), transparent: true, opacity: 0.35, depthWrite: false }));
    neb.position.z = -26; scene.add(neb); S.neb = neb;

    // the world behind her: a far painting of the city of towers (parallax; the mood tints it; a missing image just leaves the nebula)
    if (bgImg && bgImg.naturalWidth) {
      var bt = new T.Texture(bgImg); bt.needsUpdate = true; bgMat = new T.MeshBasicMaterial({ map: bt, transparent: true, depthWrite: false, fog: false });
      bg = new T.Mesh(new T.PlaneGeometry(96, 96 * bgImg.naturalHeight / bgImg.naturalWidth), bgMat); bg.position.set(0, 1, -46); scene.add(bg);
      // the other worlds (the corrupted city, the stairway to the eye, the Eye itself) are added by addWorld: at once if their pictures are here, or later when they arrive
      addWorld(2, bgImg2); addWorld(3, bgImg3); addWorld(4, bgImg4);
    }

    plate = new T.Mesh(new T.PlaneGeometry(2, 2), ABY.Alive.plate(T)); plate.frustumCulled = false; plate.renderOrder = 900; plate.visible = false; scene.add(plate);

    // stars (every point is a soft round light, never a square)
    soft = ABY.Alive.soft(T);
    var sp = new Float32Array(360 * 3);
    for (var i = 0; i < 360; i++) { sp[i * 3] = (Math.random() - 0.5) * 70; sp[i * 3 + 1] = (Math.random() - 0.5) * 42; sp[i * 3 + 2] = -14 - Math.random() * 28; }
    var sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3));
    S.stars = new T.Points(sg, new T.PointsMaterial({ color: 0xffffff, map: soft, size: 0.16, transparent: true, opacity: 0.8, depthWrite: false })); scene.add(S.stars);

    // the art: a plane with soft edges, so it floats in the void
    var tex = new T.Texture(img); tex.needsUpdate = true;
    var mc = document.createElement('canvas'); mc.width = 128; mc.height = 170; var mx = mc.getContext('2d');
    mx.fillStyle = '#000'; mx.fillRect(0, 0, 128, 170);
    var gx = mx.createLinearGradient(0, 0, 128, 0); gx.addColorStop(0, '#000'); gx.addColorStop(0.16, '#fff'); gx.addColorStop(0.84, '#fff'); gx.addColorStop(1, '#000');
    mx.fillStyle = gx; mx.fillRect(0, 0, 128, 170);
    mx.globalCompositeOperation = 'multiply';
    var gy = mx.createLinearGradient(0, 0, 0, 170); gy.addColorStop(0, '#000'); gy.addColorStop(0.1, '#fff'); gy.addColorStop(0.88, '#fff'); gy.addColorStop(1, '#000');
    mx.fillStyle = gy; mx.fillRect(0, 0, 128, 170);
    artMat = new T.MeshBasicMaterial({ map: tex, alphaMap: new T.CanvasTexture(mc), transparent: true, depthWrite: false, fog: false });
    live = ABY.Alive.art(T, artMat);
    Hp = 8; Wp = Hp * (img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 0.75);
    art = new T.Mesh(new T.PlaneGeometry(Wp, Hp), artMat); scene.add(art);

    // whoever else is talking (Wren, Sorrel, the drowned): a scene of their own that takes her place
    pres = new T.Mesh(new T.PlaneGeometry(14, 10), ABY.Alive.presence(T)); pres.position.z = 0.2; pres.visible = false; scene.add(pres);
    // eyes that open in the dark, and shut when the torch finds them
    var wt = ABY.Alive.watcher(T);
    [[-1.75, 2.9, 0.42], [1.7, 1.5, 0.34], [-1.55, -0.4, 0.3], [1.95, 3.35, 0.26], [1.35, -0.9, 0.4]].forEach(function (w, i) { var m = new T.Mesh(new T.PlaneGeometry(w[2] * 2, w[2] * 0.75), new T.MeshBasicMaterial({ map: wt, transparent: true, opacity: 0, depthWrite: false, fog: false })); m.position.set(w[0], w[1], 0.4); m.visible = false; m.userData.i = i; scene.add(m); watch.push(m); });
    mist = new T.Mesh(new T.PlaneGeometry(17, 7), ABY.Alive.mist(T)); mist.position.z = 1.1; scene.add(mist);

    // splinters of black glass: most drift behind her, every sixth one hangs near the lens at the edge of the view (never across a face)
    var N = 90, geo = new T.OctahedronGeometry(0.28, 0);
    shards = new T.InstancedMesh(geo, new T.MeshStandardMaterial({ color: 0x141026, emissive: 0x6a3cff, emissiveIntensity: 0.32, flatShading: true, roughness: 0.18, metalness: 0.55 }), N);
    S.shardData = []; for (i = 0; i < N; i++) { var near = i % 6 === 0; S.shardData.push({ near: near, side: i % 12 === 0 ? -1 : 1, e: Math.random(), a: Math.random() * 6.28, r: 3 + Math.random() * 9, y: (Math.random() - 0.5) * 9, z: near ? 0.8 + Math.random() * 1.6 : -10 + Math.random() * 7, s: near ? 0.35 + Math.random() * 0.5 : 0.4 + Math.random() * 1.2, w: 0.22 + Math.random() * 0.25, h: 1.2 + Math.random() * 1.5, sp: 0.03 + Math.random() * 0.08, rx: Math.random() * 6, ry: Math.random() * 6 }); }
    scene.add(shards);

    // god rays
    for (i = 0; i < 3; i++) {
      var r = new T.Mesh(new T.PlaneGeometry(1.6 + i * 0.7, 18), new T.MeshBasicMaterial({ color: 0xc46bff, transparent: true, opacity: 0.06, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide }));
      r.position.set(-3 + i * 3, 4, -4 - i); r.rotation.z = -0.35 + i * 0.28; scene.add(r); rays.push(r);
    }

    // the crystal
    crystal = new T.Group(); S.crystalM = ABY.Alive.crystal(T);
    var cm = new T.Mesh(new T.OctahedronGeometry(1, 0), S.crystalM); cm.scale.set(0.7, 1.35, 0.7); crystal.add(cm);
    var cw = new T.Mesh(new T.PlaneGeometry(5.2, 6.4), new T.MeshBasicMaterial({ map: soft, color: 0x1f8fb0, transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false, fog: false })); cw.position.z = -0.9; S.crystalG = cw;
    crystalL = new T.PointLight(0x39e6ff, 0, 14); crystal.add(crystalL);
    crystal.position.set(0, 0.3, 2.4); crystal.scale.setScalar(0.001); scene.add(crystal); scene.add(cw);

    // the gate: a ring of slow fire around a swirling way through, in the ending's two colours (alive.js)
    gateMat = ABY.Alive.gate(T); gate = new T.Mesh(new T.PlaneGeometry(7.82, 7.82), gateMat);
    gate.position.set(0, 0.2, 2.2); gate.visible = false; scene.add(gate);

    // motes + sparks (additive points)
    var mp = new Float32Array(70 * 3); for (i = 0; i < 70; i++) { mp[i * 3] = (Math.random() - 0.5) * 22; mp[i * 3 + 1] = (Math.random() - 0.5) * 13; mp[i * 3 + 2] = -6 + Math.random() * 9; }
    var mg = new T.BufferGeometry(); mg.setAttribute('position', new T.BufferAttribute(mp, 3));
    motes = new T.Points(mg, new T.PointsMaterial({ color: 0x7cffb2, map: soft, size: 0.17, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false })); scene.add(motes);
    var SN = 160, spp = new Float32Array(SN * 3), spc = new Float32Array(SN * 3);
    var spg = new T.BufferGeometry(); spg.setAttribute('position', new T.BufferAttribute(spp, 3)); spg.setAttribute('color', new T.BufferAttribute(spc, 3));
    sparks = new T.Points(spg, new T.PointsMaterial({ map: soft, size: 0.3, vertexColors: true, transparent: true, opacity: 1, blending: T.AdditiveBlending, depthWrite: false }));
    sparks.frustumCulled = false; S.sp = { n: SN, v: new Float32Array(SN * 3), life: new Float32Array(SN), pos: spp, col: spc, i: 0 }; scene.add(sparks);

    S.ready = true; S.applyQuality(true); resize(); S.setMood('void', true); S.setFocus('queen', true);
    return true;
  }

  // quality tiers: 0 full; 1 lite (pixel ratio 1.25, half the shards, no motes); 2 minimal (pixel ratio 1, no shards, every other frame)
  var PR = [2, 1.25, 1];
  S.quality = 0;
  S.applyQuality = function (noResize) {
    var q = S.quality = Math.max(0, Math.min(2, S.quality | 0));
    if (!renderer) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, PR[q]));
    if (shards) { shards.count = q === 0 ? S.shardData.length : q === 1 ? S.shardData.length >> 1 : 0; shards.visible = shards.count > 0; }
    if (motes) motes.visible = q === 0;
    if (mist) mist.visible = q === 0;
    if (!noResize) resize();
  };
  S.setQuality = function (q) { S.quality = q; S.applyQuality(); };
  S.onTier = null;                                              // (the game listens: it saves the tier the phone settled on)

  function resize() {
    if (!renderer) return;
    var c = renderer.domElement.parentNode, r = c.getBoundingClientRect();
    W = Math.max(2, r.width); H = Math.max(2, r.height);
    renderer.setSize(W, H, true); camera.aspect = W / H; camera.updateProjectionMatrix();
    aim(true);
  }

  // where the camera goes for the current focus (the art is kept clear of the dialogue)
  function aim(snap) {
    var land = W / H >= 1.05, d0, fov = camera.fov * Math.PI / 180, tanH = Math.tan(fov / 2);
    var wall = S.stage !== 'chat';                              // the phone's lock / home / app screens: the art is a wallpaper, centred
    var vh = wall ? 0.88 : (land ? 1 : 0.62);                   // the share of the height the art may use (in the chat, portrait: the sheet takes the lower part)
    d0 = (Hp * 1.02) / (2 * tanH * vh);                          // distance at which the whole art fits that share
    var f = S.focus, ch = S.who ? STAND[S.who] : CHAR[f], zoom = ch ? (wall ? Math.max(0.9, ch[2]) : ch[2]) : 1.0;
    var cx = ch ? (ch[0] - 0.5) * Wp : 0, cy = ch ? (0.5 - ch[1]) * Hp : 0;
    if (S.who && !wall) cy = land ? ch[3] * 0.35 : ch[3];
    var d = d0 * (ch ? zoom : 1.0);
    var vis = 2 * d * tanH, visW = vis * camera.aspect;
    var shiftX = (!wall && land) ? visW * 0.20 : 0, shiftY = wall ? -vis * 0.02 : (land ? 0 : -vis * 0.17);   // in the chat the world moves left (landscape) or up (portrait), out of the sheet's way
    camT.lx = cx + shiftX; camT.ly = cy + shiftY; camT.x = camT.lx; camT.y = camT.ly; camT.z = d;
    S.layout = { land: land, d0: d0 };
    if (snap) { for (var k in camT) cam[k] = camT[k]; }
  }

  S.setMood = function (m, snap) {
    S.mood = MOODS[m] ? m : 'void'; S.moodT = MOODS[S.mood];
    if (snap && S.ready) { var M = S.moodT; scene.fog.color.setHex(M.fog); scene.background.setHex(M.fog); keyL.color.setHex(M.key); rimL.color.setHex(M.rim); shards.material.emissive.setHex(M.shard); artMat.color.setRGB(M.tint[0], M.tint[1], M.tint[2]); if (bgMat) bgMat.color.setRGB(M.tint[0], M.tint[1], M.tint[2]); scene.fog.density = M.dens; }
  };
  S.setFocus = function (f, snap) {
    S.focus = f;
    dress();
    if (S.ready) { aim(!!snap); if (snap) { look.crystal = lookT.crystal; look.gate = lookT.gate; look.artA = lookT.artA; } }
  };
  function dress() {                                               // what stands on the stage: a set piece, somebody else, or her
    var f = S.focus, set = !S.who && (f === 'crystal' || f === 'gate'); lookT.scene = S.img ? 1 : 0;
    lookT.crystal = !S.who && f === 'crystal' ? 1 : 0; lookT.gate = !S.who && f === 'gate' ? 1 : 0; lookT.who = S.who ? 1 : 0;
    lookT.artA = S.who || S.img ? 0 : S.eyeT && S.possess ? 0.1 : set ? 0.18 : 1;
  }
  // who is talking: Wren, Sorrel and the drowned have a stage of their own; the Eye borrows the Queen's face (hers go red and stop blinking) until it shows itself (setEye)
  S.setSpeaker = function (sp, snap) {
    var k = ABY.Alive.KIND[sp] || 0; S.who = k ? sp : ''; S.possess = sp === 'EYE';
    if (!S.ready) return;
    if (k && k !== S.presK) { if (look.who > 0.05 && !snap) { S.presK = k; look.who = 0; } S.presK = k; pres.material.uniforms.k.value = k; }
    dress(); aim(!!snap); if (snap) look.who = lookT.who;
  };
  S.aimTorch = function (nx, ny) { beam.x = nx; beam.y = ny; aimed = true; hand.x = S.layout.land ? nx + 1 : (nx + 1) / 2; hand.hold = 2.5; };   // (-1..1 on the screen; until she aims it, it rests on the middle of the stage)
  S.speak = function () { talk = 1; };                              // a message lands: her stone flares, a mouth opens
  S.tear = function () { tear = 1; };                               // a glitch pulls the colours apart
  S.setNight = function (on) { S.nightT = on ? 1 : 0; aimed = false; };            // a dark scene: only the torch shows it
  S.glance = function (nx, ny, ms) { gaze.tx = nx; gaze.ty = ny; gaze.hold = (ms || 900) / 1000; };   // she looks at a point on the screen (-1..1)
  S.setStage = function (stage, dim) { S.stage = stage; S.dimT = dim == null ? 1 : dim; if (S.ready) aim(false); };
  // a painting takes the whole stage: im is a loaded picture (null: the stage goes back to whoever is there), from/to where across it the slow pan goes (0..1)
  S.setScene = function (key, im, from, to) {
    var was = S.img; S.img = im && im.naturalWidth ? key : ''; if (!S.ready) return; dress(); if (!S.img || was === S.img) return;
    var u = plate.material.uniforms; if (!plates[key]) { plates[key] = new T.Texture(im); plates[key].minFilter = T.LinearFilter; plates[key].generateMipmaps = false; plates[key].needsUpdate = true; }
    u.m0.value = u.m1.value || plates[key]; u.m1.value = plates[key]; u.k.value = look.scene > 0.05 ? 0 : 1; u.pan.value.x = u.pan.value.y; plateP = [from, to]; plateT = 0; hand.hold = hand.w = 0;
  };
  // where it stands: above the sheet on an upright phone, on the open side of it on a phone held sideways; the pan never runs off the painting
  function plateOn(t, dt, rm) {
    plate.visible = look.scene * S.dim > 0.004; if (!plate.visible) return; plateT += dt;
    var u = plate.material.uniforms, land = S.layout.land, h = land ? 0.98 : 0.43, x = land ? 0.25 : 0.5, e = rm ? 0.5 - 0.5 * Math.cos(plateT * 0.2) : 0.35, z = 1.02 + (rm ? 0.05 * e : 0), half = x * camera.aspect / (h * 1.7778) / z;
    u.box.value.set(x, land ? -0.17 : 0.485, h); u.asp.value = camera.aspect; u.land.value = land ? 1 : 0; u.zoom.value = z; u.t.value = rm ? t : 0; u.a.value = Math.min(1, look.scene * 1.05) * S.dim;
    // a thumb on the painting looks across it, edge to edge; let go and the slow pan takes over again
    hand.hold -= dt; hand.w += ((hand.hold > 0 ? 1 : 0) - hand.w) * (1 - Math.pow(hand.hold > 0 ? 0.01 : 0.35, dt)); var auto = plateP[0] + (plateP[1] - plateP[0]) * e + ptr.x * 0.02, want = auto + (half + (1 - 2 * half) * Math.max(0, Math.min(1, hand.x)) - auto) * hand.w;
    u.k.value += (1 - u.k.value) * (1 - Math.pow(0.12, dt)); u.pan.value.y = half > 0.5 ? 0.5 : Math.max(half, Math.min(1 - half, want));
  }
  S.setEye = function (on) { S.eyeT = on ? 1 : 0; dress(); };
  S.setTorch = function (on) { S.torchT = on ? 1 : 0; };
  S.setDread = function (d) { S.dread = Math.max(0, Math.min(1, d || 0)); };
  S.setGate = function (ending) {
    if (!S.ready) return;                                           // no 3D (blocked library, no WebGL): the ending still shows over the picture
    var g = GATE[ending] || GATE.dawn; gateMat.uniforms.c1.value.setHex(g[0]); gateMat.uniforms.c2.value.setHex(g[1]);
  };
  S.openGate = function (v) { lookT.open = v ? 1 : 0; };

  // sparks from a point on the screen (px) - a choice, a note, a gate
  S.burst = function (px, py, color, n, speed) {
    if (!S.ready || S.reduced) return;
    var v = new T.Vector3((px / W) * 2 - 1, -(py / H) * 2 + 1, 0.5).unproject(camera), dir = v.sub(camera.position).normalize();
    var p = camera.position.clone().add(dir.multiplyScalar((1.5 - camera.position.z) / (dir.z || -1)));      // where that ray meets the plane z = 1.5, in front of the art
    var P = S.sp, c = tmpC.setHex(color || 0x39e6ff); n = n || 26; speed = speed || 3.2;
    for (var i = 0; i < n; i++) {
      var k = P.i++ % P.n, a = Math.random() * 6.283, b = (Math.random() - 0.3) * 2, s = speed * (0.4 + Math.random());
      P.pos[k * 3] = p.x; P.pos[k * 3 + 1] = p.y; P.pos[k * 3 + 2] = p.z;
      P.v[k * 3] = Math.cos(a) * s; P.v[k * 3 + 1] = Math.sin(a) * s * 0.8 + b; P.v[k * 3 + 2] = (Math.random() - 0.5) * 2;
      P.col[k * 3] = c.r; P.col[k * 3 + 1] = c.g; P.col[k * 3 + 2] = c.b; P.life[k] = 0.7 + Math.random() * 0.8;
    }
  };

  S.pointer = function (nx, ny) { pointer.x = nx; pointer.y = ny; S.glance(nx, ny, 1600); };
  S.tilt = function (x, y) { tilt.x = x; tilt.y = y; };

  // the painting, the voice behind it, the dark: everything that breathes (alive.js holds the shaders, this feeds them)
  function living(t, dt, rm) {
    var u = live, dk = S.dread, beat = Math.pow(Math.max(0, Math.sin(t * (2.6 + dk * 4.4))), 6) + 0.55 * Math.pow(Math.max(0, Math.sin(t * (2.6 + dk * 4.4) - 0.9)), 8), red = S.possess && !S.who ? 1 : 0;
    talk *= Math.pow(0.12, dt); tear *= Math.pow(0.04, dt);
    // she blinks; when something else is looking out of her, or the dread is high, she stops
    if (rm) { if (blinkT >= 0) { blinkT += dt; if (blinkT > 0.26) { blinkT = -1; blinkIn = Math.random() < 0.18 ? 0.12 : 2.2 + Math.random() * 4.2; } } else if (!S.possess && dk < 0.8 && (blinkIn -= dt) <= 0) blinkT = 0; }
    S.blink = blinkT < 0 ? 0 : blinkT < 0.09 ? blinkT / 0.09 : Math.max(0, 1 - (blinkT - 0.13) / 0.13); if (S.blink > 1) S.blink = 1;
    // her eyes: on the thumb for a moment, otherwise mostly on you, with a small glance away now and then
    if ((gaze.hold -= dt) <= 0) { if (S.possess || Math.random() < 0.62) { gaze.tx = 0; gaze.ty = 0; gaze.hold = 1.6 + Math.random() * 3; } else { gaze.tx = Math.random() * 1.6 - 0.8; gaze.ty = Math.random() * 0.9 - 0.2; gaze.hold = 0.5 + Math.random() * 0.9; } }
    var ge = 1 - Math.pow(0.0002, dt); gaze.x += (gaze.tx - gaze.x) * ge; gaze.y += (gaze.ty - gaze.y) * ge;
    u.uT.value = rm ? t : 0; u.uMove.value = rm; u.uBlink.value = S.blink; u.uBeat.value = rm ? beat : 0.4; u.uTalk.value = talk; u.uRed.value += (red - u.uRed.value) * (1 - Math.pow(0.1, dt));
    u.uGaze.value.set(gaze.x * 4.2, gaze.y * 3.0); u.uTurn.value.set(-ptr.x * rm, -ptr.y * 0.6 * rm); u.uSplit.value = rm ? tear * 0.012 : 0;
    // the torch: a beam that follows the thumb, never quite steady; without it a dark scene keeps only the eyes
    var tan = Math.tan(camera.fov * Math.PI / 360), hh = cam.z * tan, bx = cam.lx + beam.x * hh * camera.aspect, by = cam.ly - beam.y * hh; if (!aimed) { bx = cam.lx - (S.layout.land ? hh * camera.aspect * 0.4 : 0); by = cam.ly + (S.layout.land ? 0 : hh * 0.34); }
    bx += (Math.sin(t * 1.3) * 0.10 + Math.sin(t * 2.9) * 0.03) * rm; by += Math.cos(t * 1.1) * 0.08 * rm;
    if (!S.beamAt) S.beamAt = { x: bx, y: by }; var be = 1 - Math.pow(0.004, dt); bx = S.beamAt.x += (bx - S.beamAt.x) * be; by = S.beamAt.y += (by - S.beamAt.y) * be;
    u.uBeam.value.set(bx, by, S.layout.d0 * 0.085); u.uTorch.value = S.torch * (rm && Math.sin(t * 31) > 0.97 ? 0.6 : 1); u.uDark.value = S.night;
    for (var i = 0; i < watch.length; i++) {
      var w = watch[i], dx = w.position.x - bx, dy = w.position.y - by, seen = S.torch && dx * dx + dy * dy < 2.2, on = S.night * look.artA * S.dim * (i < 2 + dk * 5 ? 1 : 0) * (Math.sin(t * 0.37 + i * 2.1) > -0.3 ? 1 : 0) * (seen ? 0 : 0.75), m = w.material; m.opacity += (on - m.opacity) * (1 - Math.pow(on < m.opacity ? 0.0001 : 0.25, dt)); w.visible = m.opacity > 0.01; w.scale.y = Math.sin(t * 0.9 + i * 1.7) > 0.985 && rm ? 0.1 : 1;
    }
    var pu = pres.material.uniforms; pres.visible = look.who > 0.01 && S.dim > 0.02;
    if (pres.visible) { pu.t.value = rm ? t : 3; pu.a.value = look.who * Math.min(1, S.dim * 1.1); pu.talk.value = talk; pu.dread.value = dk; pu.warm.value += ((S.mood === 'dawn' || S.mood === 'gate' ? 1 : 0) - pu.warm.value) * (1 - Math.pow(0.2, dt)); pu.dark.value = S.night * (1 - S.torch * 0.7); pu.look.value.set(gaze.x, gaze.y); }
    if (mist) mist.visible = S.quality === 0 && S.dim > 0.3 && !S.who && S.eye < 0.5 && S.stage === 'chat';
    if (mist.visible) { mist.material.uniforms.t.value = rm ? t : 0; mist.material.uniforms.c.value.copy(keyL.color).lerp(rimL.color, 0.3); mist.material.uniforms.a.value = (0.20 + dk * 0.14) * (1 - S.night * 0.8) * (S.who ? 0.5 : 1) * (1 - S.eye * 0.8); mist.position.x = cam.x; mist.position.y = cam.ly - hh * (S.layout.land ? 0.55 : 0.12); }
  }

  var m4 = null, q = null, e = null, v3 = null, sc = null, lastT = 0;
  S.render = function (now) {
    if (!S.ready) return;
    var t = now * 0.001, raw = lastT ? t - lastT : 0.016, dt = Math.min(0.05, raw); lastT = t;
    var nt = ABY.Perf.step(raw * 1000); if (nt > S.quality) { S.setQuality(nt); if (S.onTier) S.onTier(nt); }
    if (S.quality === 2 && (S.frames & 1)) { S.frames++; return; }          // (minimal: every other frame, a steady 30 on a 60 Hz screen)
    var rm = S.reduced ? 0 : 1, ease = 1 - Math.pow(0.001, dt * 0.9), M = S.moodT;

    // mood: fog, lights, tint, shard glow
    tmpC.setHex(M.fog); scene.fog.color.lerp(tmpC, ease); scene.background.lerp(tmpC, ease); scene.fog.density += (M.dens - scene.fog.density) * ease;
    S.night += (S.nightT - S.night) * ease; var gloom = 1 - S.night * (0.92 - S.torch * 0.12);
    tmpC.setHex(M.key); keyL.color.lerp(tmpC, ease); tmpC.setHex(M.rim); rimL.color.lerp(tmpC, ease);
    tmpC.setHex(M.shard); shards.material.emissive.lerp(tmpC, ease); if (S.dread > 0) { tmpC.setHex(0xff1830); shards.material.emissive.lerp(tmpC, S.dread * 0.35 * ease * 3); }
    if (bgMat) { bgMat.color.r += (M.tint[0] - bgMat.color.r) * ease; bgMat.color.g += (M.tint[1] - bgMat.color.g) * ease; bgMat.color.b += (M.tint[2] - bgMat.color.b) * ease; var fade = 1 - Math.pow(0.25, dt); S.dark += ((S.mood === 'dark' ? 1 : 0) - S.dark) * fade; S.throne += ((S.mood === 'throne' ? 1 : 0) - S.throne) * fade; S.eye += (S.eyeT - S.eye) * fade; var other = Math.max(S.dark, S.throne, S.eye);
      bgMat.opacity = Math.min(1, 0.55 + 0.45 * (1 - S.dim) + (1 - look.artA) * 0.25) * (1 - other * 0.9) * gloom;
      if (bg3) { bg3Mat.opacity = Math.min(1, S.throne * (0.75 + 0.25 * (1 - S.dim) + (1 - look.artA) * 0.3)) * gloom * (1 - S.eye * 0.9); bg3.position.x = bg.position.x; bg3.position.y = bg.position.y; bg3.scale.setScalar(1.02 + Math.sin(t * 0.4) * 0.012 * rm); bg3Mat.color.setScalar(0.85 + 0.15 * Math.sin(t * 1.1)); }
      if (bg4) { bg4Mat.opacity = Math.min(1, S.eye * (S.possess ? 1 : 0.8 + 0.2 * (1 - S.dim))); var chat = S.stage === 'chat', wide = chat && S.layout.land;   /* in the chat the Eye itself is framed clear of the messages, not the stair under it */ bg4.position.x = chat ? camera.position.x * 0.6 - 4.5 - (wide ? 19 : 0) : bg.position.x; bg4.position.y = bg.position.y - (chat ? (wide ? 19 : 17) : 0); bg4.scale.setScalar((chat ? 1.5 : 1.03) + Math.sin(t * 0.3) * 0.015 * rm); bg4Mat.color.setScalar(0.8 + 0.2 * Math.sin(t * 1.7)); }
      if (bg2) { bg2Mat.opacity = Math.min(1, S.dark * (0.7 + 0.3 * (1 - S.dim) + (1 - look.artA) * 0.3)) * gloom * (1 - S.eye * 0.9); bg2.position.x = bg.position.x; bg2.position.y = bg.position.y; bg2.scale.setScalar(1 + Math.sin(t * 0.55) * 0.012 * rm); bg2Mat.color.setScalar(0.85 + 0.15 * Math.sin(t * 0.9)); } bg.position.x = -camera.position.x * 2.2 + Math.sin(t * 0.02) * 1.2 * rm; bg.position.y = 1 - camera.position.y * 1.2; }
    S.torch += (S.torchT - S.torch) * ease; var tb = 1 + S.torch * 0.4;
    artMat.color.r += (M.tint[0] * tb - artMat.color.r) * ease; artMat.color.g += (M.tint[1] * tb - artMat.color.g) * ease; artMat.color.b += (M.tint[2] * tb - artMat.color.b) * ease;
    for (var i = 0; i < rays.length; i++) { rays[i].material.color.lerp(keyL.color, ease); rays[i].material.opacity += (M.rays * gloom * (0.8 + 0.4 * Math.sin(t * 0.4 + i)) - rays[i].material.opacity) * ease; rays[i].position.x += Math.sin(t * 0.12 + i) * 0.0015 * rm; }

    // focus: look and set pieces
    for (var k in lookT) look[k] += (lookT[k] - look[k]) * (1 - Math.pow(0.002, dt));
    for (k in camT) cam[k] += (camT[k] - cam[k]) * (1 - Math.pow(0.0006, dt));
    var sway = rm * 0.22, pe = 1 - Math.pow(0.02, dt); ptr.x += (pointer.x - ptr.x) * pe; ptr.y += (pointer.y - ptr.y) * pe; var px = ptr.x * 0.35 + tilt.x * 0.5, py = ptr.y * 0.2 + tilt.y * 0.3;
    camera.position.set(cam.x + Math.sin(t * 0.17) * sway + px, cam.y + Math.sin(t * 0.13) * sway * 0.6 + py, cam.z);
    if (S.dread > 0.66 && rm) { camera.position.x += (Math.random() - 0.5) * 0.04 * S.dread; camera.position.y += (Math.random() - 0.5) * 0.03 * S.dread; }
    torchL.intensity = S.torch * 2.6; torchL.position.set(camera.position.x, camera.position.y, camera.position.z - 3); torchCone.material.opacity = S.torch * (1 - S.night) * 0.22 * (0.85 + 0.15 * Math.sin(t * 9)); torchCone.position.set(cam.lx, cam.ly, 3);
    camera.lookAt(cam.lx, cam.ly, 0);
    S.dim += (S.dimT - S.dim) * ease; artMat.opacity = look.artA * S.dim * (1 - S.throne * 0.5); art.position.z = (1 - look.artA) * -1.2;
    art.visible = artMat.opacity > 0.004; living(t, dt, rm); plateOn(t, dt, rm);

    crystal.visible = look.crystal > 0.01;
    if (crystal.visible) {
      var cs = (0.2 + look.crystal * 1.25) * (S.layout.land ? 0.8 : 1); crystal.scale.setScalar(cs); crystal.rotation.y = t * 0.6 * (rm || 0.2); crystal.position.y = 0.3 + Math.sin(t * 0.9) * 0.18 * rm + cam.ly * 0.0;
      crystal.position.x = cam.lx; crystalL.intensity = look.crystal * (2.2 + Math.sin(t * 2.4) * 0.6); S.crystalM.uniforms.t.value = rm ? t : 1; S.crystalM.uniforms.a.value = Math.min(1, look.crystal * 1.4);
      S.crystalG.position.set(cam.lx, crystal.position.y, 1.2); S.crystalG.material.opacity = look.crystal * (0.42 + 0.12 * Math.sin(t * 2.4) * rm);
    }
    S.crystalG.visible = crystal.visible;
    gate.visible = look.gate > 0.01;
    if (gate.visible) {
      gate.position.x = cam.lx; gate.scale.setScalar((0.35 + look.gate * 0.65) * (S.layout.land ? 0.62 : 0.8)); gateMat.uniforms.a.value = Math.min(1, look.gate * 1.2);
      gateMat.uniforms.t.value = rm ? t : 2; gateMat.uniforms.open.value += (lookT.open * 1.0 - gateMat.uniforms.open.value) * (1 - Math.pow(0.15, dt));
    }

    // shards
    if (!m4) { m4 = new T.Matrix4(); q = new T.Quaternion(); e = new T.Euler(); v3 = new T.Vector3(); sc = new T.Vector3(); }
    var tan = Math.tan(camera.fov * Math.PI / 360);
    if (shards.visible) for (i = 0; i < shards.count; i++) {
      var s = S.shardData[i], a = s.a + t * s.sp * rm;
      if (s.near) { var hh = (cam.z - s.z) * tan, hw = hh * camera.aspect, yy = ((s.e * 2 + t * s.sp * 0.18 * rm) % 1) * 2.4 - 1.2; v3.set(cam.x + s.side * hw * (0.90 + 0.10 * Math.sin(a)), cam.y + yy * hh, s.z); }
      else v3.set(Math.cos(a) * s.r, s.y + Math.sin(t * 0.3 + i) * 0.3 * rm, s.z + Math.sin(a) * 2.2);
      e.set(s.rx + t * 0.2 * rm, s.ry + t * 0.15 * rm, 0); q.setFromEuler(e); var ss = s.s * (1 - S.night * 0.7); sc.set(ss * s.w * 1.6, ss * s.h, ss * s.w);
      m4.compose(v3, q, sc); shards.setMatrixAt(i, m4);
    }
    shards.instanceMatrix.needsUpdate = true;
    S.stars.rotation.y = t * 0.006 * rm; S.neb.position.x = Math.sin(t * 0.03) * 0.5 * rm;
    if (rm && motes.visible) { var mp = motes.geometry.attributes.position; for (i = 0; i < mp.count; i++) { mp.setX(i, mp.getX(i) + Math.sin(t * 0.5 + i) * 0.0025); mp.setY(i, mp.getY(i) + Math.cos(t * 0.4 + i * 0.5) * 0.0025 + 0.0006); if (mp.getY(i) > 7) mp.setY(i, -7); } mp.needsUpdate = true; }

    // sparks
    var P = S.sp, any = false;
    for (i = 0; i < P.n; i++) if (P.life[i] > 0) {
      any = true; P.life[i] -= dt; var j = i * 3;
      P.pos[j] += P.v[j] * dt; P.pos[j + 1] += P.v[j + 1] * dt; P.pos[j + 2] += P.v[j + 2] * dt; P.v[j] *= 0.97; P.v[j + 1] = P.v[j + 1] * 0.97 - 1.2 * dt;
      if (P.life[i] <= 0) P.pos[j + 1] = -999;
    }
    if (any) sparks.geometry.attributes.position.needsUpdate = true;

    renderer.render(scene, camera); S.frames++;
  };

  S.init = function (container, img, bgImg, bgImg2, bgImg3, bgImg4) { return make(container, img, bgImg, bgImg2, bgImg3, bgImg4); };
  S.addWorld = function (n, im) { return addWorld(n, im); };
  S.resize = resize;
  S.drawCalls = function () { return renderer ? renderer.info.render.calls : 0; };
  S.camera = function () { return camera ? { x: camera.position.x, y: camera.position.y, z: camera.position.z } : null; };
 // for the evaluator: what the living stage is doing, and any shader the graphics card refused
  S.probe = function () {
    if (!S.ready) return null; var bad = (renderer.info.programs || []).filter(function (p) { return p.diagnostics && !p.diagnostics.runnable; }).length;
    return { img: S.img || '', scene: look.scene, pan: plate.material.uniforms.pan.value.y, who: S.who, whoA: look.who, artA: look.artA, night: S.night, torch: S.torch, blink: S.blink, red: live.uRed.value, gaze: [gaze.x, gaze.y], beam: [live.uBeam.value.x, live.uBeam.value.y], t: live.uT.value, bad: bad, programs: (renderer.info.programs || []).length };
  };
  S.canvas = function () { return renderer && renderer.domElement; };
  return S;
})();
