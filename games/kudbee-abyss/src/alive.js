/* =====================================================================
 * Kudbee Abyss - alive.js (THE LIVING STAGE: the shaders scene.js puts on it)
 * 1. art(): the painting moves. She breathes, her hair and the tentacles drift, the water
 *    ripples, the stone in her belt beats like a heart, she blinks, and her eyes follow
 *    a thumb. In a dark scene only a torch beam shows her, and her eyes shine without it.
 * 2. presence(): who is really talking when it is not the Queen: Wren at her window,
 *    Sorrel behind the door, the drowned (everyone before you) under the glass.
 * 3. gate(), crystal(), mist(), soft(): the set pieces and the air.
 * Everything is measured on assets/character/queen-960.webp (960 x 1280, y down): repaint
 * her and the numbers in ART must be measured again. No state: scene.js feeds the uniforms.
 * ===================================================================== */
var ABY = window.ABY = window.ABY || {};

ABY.Alive = (function () {
  var L = {};
  var NOISE = [
    'float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
    'float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }',
    'float fbm(vec2 p){ return vn(p) * 0.55 + vn(p * 2.1 + 7.3) * 0.28 + vn(p * 4.3 + 1.7) * 0.17; }',
  ].join('\n');
  var VERT = 'varying vec2 v; void main(){ v = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

  // ---- 1. the painting ----
  var ART = [
    'uniform float uT, uMove, uBlink, uBeat, uTalk, uRed, uDark, uTorch, uSplit; uniform vec2 uGaze, uTurn; uniform vec3 uBeam;',
    NOISE,
    'float blob(vec2 p, vec2 c, vec2 r){ vec2 d = (p - c) / r; return exp(-dot(d, d)); }',
    'vec2 rot(vec2 d, float a){ float c = cos(a), s = sin(a); return vec2(d.x * c + d.y * s, d.y * c - d.x * s); }',
    // where each pixel of the painting is read from (p is in pixels of the 960 x 1280 art)
    'vec2 warp(vec2 p){',
    '  vec2 o = vec2(0.0); float t = uT;',
    '  float head = blob(p, vec2(485.0, 190.0), vec2(150.0, 170.0)), body = blob(p, vec2(480.0, 560.0), vec2(250.0, 560.0));',
    '  o += uTurn * (body * 7.0 + head * 11.0 - 5.0);',                                                    // depth: she turns a little against the world behind her
    '  vec2 hd = p - vec2(470.0, 330.0); float a = sin(t * 0.47) * 0.012 + sin(t * 0.21 + 1.0) * 0.009; o += vec2(-hd.y, hd.x) * a * head;',   // the head tilts on the neck
    '  float breath = sin(t * 1.15) * 0.5 + 0.5; o += (p - vec2(470.0, 470.0)) * -0.018 * breath * blob(p, vec2(470.0, 420.0), vec2(150.0, 110.0));',
    '  o.x += sin(p.y * 0.017 - t * 1.25) * 6.0 * blob(p, vec2(345.0, 430.0), vec2(75.0, 210.0));',        // the long hair
    '  o += vec2(sin(p.y * 0.022 + t * 1.4), cos(p.x * 0.021 - t * 1.1)) * 6.5 * blob(p, vec2(700.0, 460.0), vec2(105.0, 130.0));',   // what she holds
    '  o += vec2(sin(p.y * 0.016 - t * 1.0), cos(p.x * 0.02 + t * 0.8) * 0.6) * 7.0 * blob(p, vec2(150.0, 600.0), vec2(150.0, 260.0));',   // the Guardian's arms
    '  vec2 gd = p - vec2(160.0, 470.0); o += vec2(-gd.y, gd.x) * sin(t * 0.63 + 2.0) * 0.03 * blob(p, vec2(155.0, 370.0), vec2(120.0, 110.0));',   // and its flower of a face
    '  o += (p - vec2(740.0, 700.0)) * -0.016 * sin(t * 1.7) * blob(p, vec2(735.0, 680.0), vec2(130.0, 120.0));',   // Vey pants
    '  o.x += sin(p.y * 0.05 - t * 2.1) * 5.0 * blob(p, vec2(750.0, 880.0), vec2(85.0, 70.0));',
    '  o.x += sin(p.y * 0.008 + t * 0.7) * 4.0 * blob(p, vec2(480.0, 1000.0), vec2(330.0, 190.0));',       // her skirt
    '  float wet = smoothstep(1010.0, 1150.0, p.y) * (1.0 - blob(p, vec2(420.0, 1050.0), vec2(300.0, 170.0))); o.x += sin(p.y * 0.19 + t * 1.9) * 3.2 * wet;',   // the water
    '  return o * uMove;',
    '}',
    // an eye: c centre, i iris, ang tilt, r half size. Returns the shifted read position; lid = how much of this pixel is closed lid
    'vec2 look(vec2 p, vec2 i, float rad){ return p - uGaze * blob(p, i, vec2(rad)); }',
    'vec2 lid(vec2 p, vec2 c, float ang, vec2 r){ vec2 d = rot(p - c, ang) / r; float inside = smoothstep(1.12, 0.92, length(d)); float edge = mix(-1.15, 1.0, uBlink); float shut = smoothstep(edge + 0.12, edge - 0.02, d.y) * step(0.01, uBlink); float lash = exp(-pow((d.y - edge) * 5.0, 2.0)) * step(0.01, uBlink); return vec2(shut * inside, lash * inside); }',
  ].join('\n');
  var ART_MAP = [
    'vec2 P0 = vec2(vUv.x * 960.0, (1.0 - vUv.y) * 1280.0), P = P0 - warp(P0);',
    'vec2 PE = look(look(P, vec2(450.0, 219.0), 9.0), vec2(512.0, 254.0), 7.5);',
    'vec2 Q = vec2(PE.x / 960.0, 1.0 - PE.y / 1280.0);',
    'vec4 texelColor = texture2D(map, Q);',
    'if (uSplit > 0.004) { texelColor.r = texture2D(map, Q + vec2(uSplit, 0.0)).r; texelColor.b = texture2D(map, Q - vec2(uSplit, 0.0)).b; }',
    'vec2 l1 = lid(P, vec2(451.0, 221.0), 0.72, vec2(24.0, 13.0)), l2 = lid(P, vec2(513.0, 255.0), 0.08, vec2(17.0, 9.0));',
    'float shut = max(l1.x, l2.x), lash = max(l1.y, l2.y);',
    'texelColor.rgb = mix(texelColor.rgb, vec3(0.30, 0.32, 0.44), shut); texelColor.rgb = mix(texelColor.rgb, vec3(0.03, 0.02, 0.06), lash);',
    'texelColor = mapTexelToLinear(texelColor); vec3 paint = texelColor.rgb; float open = 1.0 - max(shut, lash);',
    'vec3 lit = diffuseColor.rgb * paint;',
    'vec2 wp = (vUv - 0.5) * vec2(6.0, 8.0); float bd = length(wp - uBeam.xy); float beam = uTorch * (smoothstep(uBeam.z, uBeam.z * 0.35, bd) * 1.25 + smoothstep(uBeam.z * 1.9, 0.0, bd) * 0.22);',
    'lit = mix(lit, lit * vec3(0.05, 0.05, 0.09) + paint * vec3(1.0, 0.92, 0.76) * beam, uDark);',
    'float iris = blob(P, vec2(450.0, 219.0) + uGaze, vec2(8.5)) + blob(P, vec2(512.0, 254.0) + uGaze, vec2(7.0)), orbit = blob(P, vec2(451.0, 221.0), vec2(34.0, 26.0)) + blob(P, vec2(513.0, 255.0), vec2(28.0, 20.0));',
    'vec3 eyeC = mix(vec3(0.85, 0.35, 1.0), vec3(1.0, 0.05, 0.08), uRed);',
    'lit += eyeC * iris * open * (0.10 + uDark * 0.75 + uRed * 1.1) + eyeC * orbit * open * (uDark * 0.10 + uRed * 0.28);',
    'float gem = blob(P, vec2(487.0, 557.0), vec2(34.0, 36.0)), gemG = blob(P, vec2(487.0, 557.0), vec2(120.0, 110.0));',
    'vec3 gemC = mix(vec3(0.85, 0.3, 1.0), vec3(1.0, 0.12, 0.2), uRed); lit += gemC * (gem * paint.b * (0.25 + uBeat * 1.3 + uTalk * 0.8) + gemG * (uBeat * 0.13 + uTalk * 0.16));',
    'float ring = exp(-pow((length(P0 - vec2(458.0, 255.0)) - 238.0) / 9.0, 2.0)), turn = 0.5 + 0.5 * sin(atan(P0.y - 255.0, P0.x - 458.0) * 2.0 - uT * 0.9);',
    'lit += mix(vec3(0.75, 0.25, 1.0), vec3(1.0, 0.1, 0.15), uRed) * ring * paint.r * (0.12 + turn * turn * 0.9 + uTalk * 0.6) * (1.0 - uDark * 0.7);',
    'float edge = smoothstep(0.35, 0.95, paint.b - paint.g * 0.9); lit += paint * edge * (0.12 + 0.12 * sin(uT * 2.3 + P0.y * 0.01)) * (1.0 - uDark);',
    'diffuseColor = vec4(lit, diffuseColor.a);',
  ].join('\n');
  L.art = function (T, mat) {
    var u = { uT: { value: 0 }, uMove: { value: 1 }, uBlink: { value: 0 }, uBeat: { value: 0 }, uTalk: { value: 0 }, uRed: { value: 0 }, uDark: { value: 0 }, uTorch: { value: 0 }, uSplit: { value: 0 }, uGaze: { value: new T.Vector2() }, uTurn: { value: new T.Vector2() }, uBeam: { value: new T.Vector3(0, 0, 1.2) } };
    mat.onBeforeCompile = function (sh) {
      for (var k in u) sh.uniforms[k] = u[k];
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', ART + '\nvoid main() {').replace('#include <map_fragment>', ART_MAP);
    };
    return u;
  };

  // ---- 2. who is talking ----
  L.KIND = { CHOIR: 1, WREN: 2, SORREL: 3, ECHO: 4, HOLE: 5 };   // HOLE is the Eye at home, behind its keyhole (thread 'eye'); everywhere else it borrows the Queen's face
  L.presence = function (T) {
    return new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { t: { value: 0 }, k: { value: 1 }, a: { value: 0 }, talk: { value: 0 }, dread: { value: 0 }, warm: { value: 0 }, dark: { value: 0 }, look: { value: new T.Vector2() } },
      vertexShader: VERT,
      fragmentShader: ['varying vec2 v; uniform float t, k, a, talk, dread, warm, dark; uniform vec2 look;', NOISE,
        'float el(vec2 p, vec2 c, vec2 r){ return (length((p - c) / r) - 1.0) * min(r.x, r.y); }',
        'float bx(vec2 p, vec2 c, vec2 r){ vec2 d = abs(p - c) - r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }',
        'float cap(vec2 p, vec2 a1, vec2 b, float r){ vec2 q = p - a1, w = b - a1; return length(q - w * clamp(dot(q, w) / dot(w, w), 0.0, 1.0)) - r; }',
        'float sm(float x, float y, float s){ float h = clamp(0.5 + 0.5 * (y - x) / s, 0.0, 1.0); return mix(y, x, h) - s * h * (1.0 - h); }',
        'float in1(float d, float s){ return smoothstep(s, -s, d); }',
        // the drowned: faces come up to the glass, look, open their mouths and sink again
        'vec3 choir(vec2 p){',
        '  vec2 w = p + (vec2(vn(p * 2.6 + t * 0.16), vn(p * 2.6 - t * 0.13 + 4.0)) - 0.5) * 0.07;',
        '  float c1 = abs(vn(w * 4.0 + t * 0.22) - 0.5), c2 = abs(vn(w * 6.3 - t * 0.17) - 0.5); float ca = pow(1.0 - clamp((c1 + c2) * 1.7, 0.0, 1.0), 5.0);',
        '  vec3 col = mix(vec3(0.004, 0.022, 0.040), vec3(0.02, 0.17, 0.20), smoothstep(-1.0, 1.1, p.y)) + vec3(0.10, 0.42, 0.40) * ca * 0.5;',
        '  for (int i = 0; i < 7; i++) { float f = float(i); float ph = t * 0.11 + f * 0.37, n = floor(ph), up = sin(fract(ph) * 3.14159); up *= up;',
        '    vec2 c = i == 0 ? vec2(0.02, 0.12) : vec2(h21(vec2(f, n)) * 1.7 - 0.85, h21(vec2(n, f + 9.0)) * 1.25 - 0.5); if (i == 0) up = 0.75 + 0.25 * sin(t * 0.3);',
        '    float s = (i == 0 ? 0.40 : 0.17 + 0.13 * h21(vec2(f, 3.0))) * (0.8 + 0.2 * up); vec2 q = (w - c) / s; if (dot(q, q) > 1.7) continue; q.x += q.y * (h21(vec2(f, 5.0)) - 0.5) * 0.3;',
        '    vec2 hq = q + vec2(sin(q.y * 3.0 + t * 0.5 + f) * 0.10, 0.0); hq.x += sign(q.x) * 0.10 * smoothstep(0.2, -1.0, q.y); float strand = vn(vec2(hq.x * 13.0 + f * 5.0, q.y * 1.1 - t * 0.10)); float mane = in1(el(hq, vec2(0.0, -0.02), vec2(0.84, 1.02)), 0.16) * (1.0 - in1(el(q, vec2(0.0, -0.10), vec2(0.52, 0.72)), 0.10)); col *= 1.0 - 0.88 * up * mane * smoothstep(0.22, 0.60, strand + 0.25 * smoothstep(0.9, 0.5, length(hq)));',   // hair, loose in the water
        '    float skull = sm(el(q, vec2(0.0, 0.12), vec2(0.62, 0.66)), el(q, vec2(0.0, -0.42), vec2(0.38, 0.46)), 0.3); float fc = in1(skull, 0.07);',
        '    float m = 0.10 + 0.17 * (0.5 + 0.5 * sin(t * 1.3 + f * 2.0)) * (0.35 + talk); float eyes = in1(el(q, vec2(-0.25, 0.06), vec2(0.17, 0.125)), 0.04) + in1(el(q, vec2(0.25, 0.06), vec2(0.17, 0.125)), 0.04), mouth = in1(el(q, vec2(0.0, -0.50), vec2(0.13, m)), 0.05);',
        '    float nose = in1(el(q, vec2(0.0, -0.17), vec2(0.07, 0.17)), 0.07), brow = in1(el(q, vec2(0.0, 0.24), vec2(0.5, 0.10)), 0.12), cheek = in1(el(q, vec2(-0.33, -0.2), vec2(0.15, 0.2)), 0.12) + in1(el(q, vec2(0.33, -0.2), vec2(0.15, 0.2)), 0.12);',
        '    float form = smoothstep(0.70, 0.16, abs(q.x)) * 0.62 + 0.38, hollow = in1(el(q, vec2(-0.36, -0.36), vec2(0.12, 0.22)), 0.14) + in1(el(q, vec2(0.36, -0.36), vec2(0.12, 0.22)), 0.14), lip = in1(el(q, vec2(0.0, -0.50), vec2(0.18, m + 0.05)), 0.04) * 0.25;',
        '    float sh = form * (1.0 - 0.5 * hollow - lip) * fc * (0.38 + 0.34 * smoothstep(-0.9, 0.7, q.y) + nose * 0.22 + brow * 0.20 + cheek * 0.10) * (1.0 - 0.94 * clamp(eyes + mouth, 0.0, 1.0));',
        '    float glint = exp(-dot(q - vec2(-0.25, 0.06) - look * 0.05, q - vec2(-0.25, 0.06) - look * 0.05) * 900.0) + exp(-dot(q - vec2(0.25, 0.06) - look * 0.05, q - vec2(0.25, 0.06) - look * 0.05) * 900.0);',
        '    float k1 = up * (i == 0 ? 1.0 : 0.62); col = mix(col, vec3(0.52, 0.92, 0.84) * sh * (0.80 + ca * 0.9), fc * k1 * 0.94); col += vec3(0.6, 1.0, 0.9) * glint * k1 * 0.8; }',
        '  vec2 hp = (w - vec2(-0.42, -0.10)) / 0.30; hp = vec2(hp.x * 0.97 + hp.y * 0.24, hp.y * 0.97 - hp.x * 0.24); float hd = 9.0; if (dot(hp, hp) < 2.4) { hd = el(hp, vec2(0.0, -0.22), vec2(0.30, 0.34)); hd = min(hd, cap(hp, vec2(-0.20, 0.05), vec2(-0.32, 0.52), 0.075)); hd = min(hd, cap(hp, vec2(-0.06, 0.10), vec2(-0.10, 0.70), 0.080)); hd = min(hd, cap(hp, vec2(0.09, 0.10), vec2(0.13, 0.66), 0.078)); hd = min(hd, cap(hp, vec2(0.22, 0.02), vec2(0.34, 0.48), 0.068)); hd = min(hd, cap(hp, vec2(0.22, -0.26), vec2(0.52, 0.02), 0.080)); }',   // a hand, flat against the glass
        '  float press = smoothstep(-0.2, 0.7, sin(t * 0.42)); col = mix(col, vec3(0.46, 0.80, 0.74) * (0.55 + 0.45 * smoothstep(0.0, -0.10, hd)), in1(hd, 0.03) * press * 0.80);',
        '  vec2 g = p * 7.0; vec2 id = floor(g); vec2 dc = vec2(h21(id), h21(id + 7.0)) * 0.6 + 0.2; float dr = length(fract(g) - dc); float rr = 0.05 + 0.08 * h21(id + 3.0);',
        '  col += vec3(0.35, 0.65, 0.62) * smoothstep(rr, rr * 0.7, dr) * smoothstep(rr * 0.35, rr, dr) * 0.45;',       // drops on this side of the glass
        '  return col; }',
        // Wren, on her bedroom floor at the window, the phone at her ear
        'vec3 wren(vec2 p){',
        '  vec3 night = mix(vec3(0.05, 0.08, 0.17), vec3(0.13, 0.19, 0.32), smoothstep(-0.4, 1.0, p.y)), dawn = mix(vec3(0.62, 0.36, 0.26), vec3(0.33, 0.36, 0.46), smoothstep(-0.3, 0.9, p.y)); vec3 sky = mix(night, dawn, warm);',
        '  sky += vec3(0.7, 0.8, 1.0) * exp(-pow(length(p - vec2(-0.27, 0.62)) * 9.0, 2.0)) * (1.0 - warm) * 0.8 + vec3(0.2, 0.26, 0.4) * exp(-pow(length(p - vec2(-0.27, 0.62)) * 2.6, 2.0)) * (1.0 - warm);',
        '  float roof = 0.02 + 0.10 * step(0.5, h21(vec2(floor(p.x * 6.0), 2.0))) + 0.05 * h21(vec2(floor(p.x * 6.0), 8.0)); sky = mix(sky, sky * 0.32, smoothstep(0.006, -0.006, p.y - roof));',
        '  vec2 wi = floor(p * vec2(26.0, 20.0)); sky += vec3(1.0, 0.72, 0.36) * step(0.93, h21(wi)) * step(p.y, roof - 0.02) * 0.4 * (1.0 - warm * 0.7);',
        '  vec2 r = vec2(p.x * 26.0 + p.y * 1.5, p.y * 1.7 + t * (1.3 + h21(vec2(floor(p.x * 26.0 + p.y * 1.5), 1.0)))); float rain = smoothstep(0.86, 1.0, vn(vec2(floor(r.x) * 7.0, r.y * 2.4))) * smoothstep(0.5, 0.1, abs(fract(r.x) - 0.5)); sky += vec3(0.4, 0.5, 0.65) * rain * 0.35;',
        '  float win = in1(bx(p, vec2(0.0, 0.32), vec2(0.60, 0.62)), 0.006); float bars = in1(abs(p.x) - 0.016, 0.004) + in1(abs(p.y - 0.36) - 0.014, 0.004), frame = in1(bx(p, vec2(0.0, 0.32), vec2(0.65, 0.67)), 0.006);',
        '  float pap = 0.5 + 0.5 * sin(p.x * 34.0); vec3 room = mix(vec3(0.030, 0.022, 0.045), vec3(0.055, 0.036, 0.060), pap * 0.5) + vec3(0.07, 0.08, 0.13) * exp(-length(p - vec2(0.0, 0.3)) * 1.5) * (1.0 + warm);',
        '  vec3 col = mix(room, vec3(0.045, 0.036, 0.060), frame); col = mix(col, sky, win * (1.0 - clamp(bars, 0.0, 1.0)));',
        '  float cur = 0.52 + 0.05 * sin(p.y * 3.0 + t * 0.5) + 0.05 * (p.y); float ct = smoothstep(cur, cur + 0.02, abs(p.x)) * in1(abs(p.x) - 0.86, 0.02) * step(-0.72, p.y); col = mix(col, vec3(0.13, 0.075, 0.10) * (0.55 + 0.45 * sin(abs(p.x) * 60.0 + sin(p.y * 5.0 + t * 0.4))) + sky * 0.10, ct * 0.94);',
        '  float br = sin(t * 1.1) * 0.008; vec2 q = p - vec2(-0.02 + sin(t * 0.4) * 0.008, br); ',
        '  float head = el(q, vec2(0.0, 0.03), vec2(0.155, 0.185)), hair = sm(el(q, vec2(-0.005, 0.07), vec2(0.195, 0.20)), sm(el(q, vec2(-0.15, -0.10), vec2(0.075, 0.23)), el(q, vec2(0.145, -0.10), vec2(0.075, 0.23)), 0.05), 0.07);',
        '  float body = sm(el(q, vec2(0.0, -0.72), vec2(0.36, 0.44)), bx(q, vec2(0.0, -0.22), vec2(0.05, 0.10)), 0.10), arm = cap(q, vec2(0.33, -0.62), vec2(0.245, -0.14), 0.062), hand = el(q, vec2(0.215, -0.07), vec2(0.062, 0.078)), ph = bx(q, vec2(0.185, -0.015), vec2(0.018, 0.115));',
        '  float fig = min(min(sm(min(head, hair), body, 0.05), arm), hand); float inside = in1(fig, 0.007);',
        '  float glow = exp(-length(q - vec2(0.165, -0.02)) * 6.5) * (0.8 + 0.12 * sin(t * 7.0) + talk * 0.7); vec3 amber = vec3(1.0, 0.62, 0.28);',
        '  vec3 skin = vec3(0.012, 0.010, 0.022) + amber * glow * 0.75 * in1(min(head, hand), 0.02) * smoothstep(-0.16, 0.16, q.x);',
        '  float strands = 0.6 + 0.4 * sin(q.x * 130.0 + sin(q.y * 14.0) * 2.0); vec3 hc = vec3(0.012, 0.009, 0.02) + amber * glow * 0.22 * strands;',
        '  float bangs = in1(el(q, vec2(-0.03, 0.17), vec2(0.17, 0.115)), 0.02), side = max(in1(el(q, vec2(-0.16, -0.10), vec2(0.075, 0.24)), 0.02), in1(el(q, vec2(0.150, -0.13), vec2(0.045, 0.22)), 0.02)); vec3 f = mix(hc, skin, in1(head, 0.012) * (1.0 - max(bangs, side)));',
        '  f = mix(f, vec3(0.020, 0.014, 0.030) + amber * glow * 0.30, in1(min(body, arm), 0.01) * (1.0 - in1(min(head, hair), 0.01))); f = mix(f, skin * 1.1, in1(hand, 0.01));',
        '  vec2 e1 = (q - vec2(0.055, 0.015)) / vec2(0.026, 0.012), e0 = (q - vec2(-0.055, 0.015)) / vec2(0.026, 0.012); float bl = step(0.035, fract(t * 0.23)); f += (amber * 0.5 + 0.35) * (exp(-dot(e1, e1) * 2.0) * 0.55 + exp(-dot(e0, e0) * 2.0) * 0.25) * bl;',
        '  float mo = 0.006 + 0.012 * talk; vec2 mq = (q - vec2(0.012, -0.085)) / vec2(0.034, mo); f = mix(f, vec3(0.10, 0.02, 0.03), exp(-dot(mq, mq)) * 0.6);',
        '  float rim = smoothstep(-0.022, -0.002, fig) * inside * step(-0.7, q.y); f += mix(vec3(0.20, 0.28, 0.46), vec3(0.85, 0.52, 0.38), warm) * rim * smoothstep(-0.75, 0.25, q.y) * 0.8;',
        '  col = mix(col, f, inside); col = mix(col, vec3(0.02), in1(ph, 0.005)); col += amber * exp(-abs(q.x - 0.163) * 90.0) * in1(abs(q.y + 0.015) - 0.105, 0.01) * 0.8 + amber * glow * 0.10;',
        '  return col; }',
        // Sorrel: a door that is not quite shut, the light on the far side, small fingers and one eye
        'vec3 sorrel(vec2 p){',
        '  float open = 0.050 + 0.016 * sin(t * 0.5) + talk * 0.014, dx = 0.34; vec3 lamp = mix(vec3(1.0, 0.50, 0.44), vec3(1.0, 0.76, 0.50), warm);',
        '  float gapD = bx(p, vec2(dx + open * 0.5, -0.2), vec2(open * 0.5, 1.02)); float wallN = vn(p * vec2(5.0, 2.0)); vec3 col = vec3(0.034, 0.022, 0.042) * (0.6 + wallN * 0.9);',
        '  float tally = 0.0; if (p.x > 0.46 && p.x < 0.70 && p.y > 0.08 && p.y < 0.45) for (int i = 0; i < 9; i++) { float f = float(i), x = 0.475 + mod(f, 5.0) * 0.042, y = 0.30 - floor(f / 5.0) * 0.17; tally = max(tally, in1(cap(p, vec2(x, y), vec2(x + 0.010 * (h21(vec2(f, 1.0)) - 0.5), y + 0.09 + 0.03 * h21(vec2(f, 2.0))), 0.0035), 0.004)); } ',
        '  float d = bx(p, vec2(dx - 0.40, -0.2), vec2(0.40, 1.02)); float door = in1(d, 0.004); float grain = vn(vec2(p.x * 22.0, p.y * 1.6)) * 0.6 + 0.4 * vn(vec2(p.x * 70.0, p.y * 3.0));',
        '  vec3 wood = mix(vec3(0.060, 0.032, 0.046), vec3(0.135, 0.072, 0.082), grain); float pn = 1.0; vec2 pq = p - vec2(dx - 0.40, 0.0);',
        '  if (d < 0.0) for (int i = 0; i < 4; i++) { float f = float(i); vec2 c = vec2(mod(f, 2.0) * 0.36 - 0.18, i < 2 ? 0.44 : -0.42); float b = bx(pq, c, vec2(0.125, i < 2 ? 0.24 : 0.44)); wood *= 1.0 - 0.55 * exp(-pow(b * 85.0, 2.0)); wood += vec3(0.10, 0.05, 0.06) * exp(-pow((b - 0.014) * 120.0, 2.0)) * 0.5; wood *= 1.0 - 0.16 * in1(b, 0.005); }',
        '  wood *= 0.45 + 0.75 * smoothstep(-0.55, 0.35, p.x); col = mix(col, wood, door);',
        '  float fr = in1(bx(p, vec2(dx - 0.40 + open * 0.5, -0.2), vec2(0.47 + open * 0.5, 1.09)), 0.004) * (1.0 - door) ; col = mix(col, vec3(0.075, 0.042, 0.056) * (0.7 + grain * 0.5), fr);',
        '  float gap = in1(gapD, 0.004); float fl = 0.88 + 0.12 * vn(vec2(t * 5.0, 1.0));',
        '  float spill = exp(-max(p.x - dx - open, 0.0) * 4.2) * step(dx + open, p.x) * 0.55 + exp(-max(dx - p.x, 0.0) * 13.0) * step(p.x, dx) * 0.42; col += lamp * spill * fl * (0.16 + 0.10 * talk) * smoothstep(0.95, 0.3, abs(p.y + 0.05)); col = mix(col, vec3(0.62, 0.36, 0.38), tally * 0.75);',
        '  vec3 beyond = lamp * (0.80 + 0.25 * smoothstep(-0.9, 0.7, p.y)) * fl; vec2 c = vec2(dx + open * 0.55, -0.10 + 0.006 * sin(t * 1.3));',
        '  float kid = min(el(p, c, vec2(0.13, 0.155)), el(p, c - vec2(-0.03, 0.52), vec2(0.17, 0.38))); beyond = mix(beyond, vec3(0.115, 0.045, 0.062) + lamp * 0.10 * smoothstep(0.05, 0.13, abs(p.x - c.x)), in1(kid, 0.008));',
        '  vec2 e = (p - c - vec2(-0.004, 0.0)) / vec2(0.034, 0.024); float bk = step(0.045, fract(t * 0.19 + 0.3)); float ew = smoothstep(1.0, 0.72, length(vec2(e.x, e.y * (1.0 + abs(e.x) * 0.35)))) * bk; vec2 ei = e - vec2(look.x * 0.22, -look.y * 0.18);',
        '  beyond = mix(beyond, vec3(0.90, 0.83, 0.84), ew); beyond = mix(beyond, mix(vec3(0.26, 0.12, 0.10), vec3(0.012), smoothstep(0.42, 0.30, length(ei * vec2(1.35, 1.0)))), ew * smoothstep(0.66, 0.56, length(ei * vec2(1.35, 1.0)))); beyond += vec3(0.9) * exp(-dot(ei - vec2(-0.14, 0.24), ei - vec2(-0.14, 0.24)) * 60.0) * ew;',
        '  col = mix(col, beyond, gap);',
        '  if (abs(p.x - dx) < 0.12 && abs(p.y + 0.39) < 0.13) for (int i = 0; i < 4; i++) { float f = float(i); float y = -0.325 - f * 0.046 + 0.004 * sin(t * 0.9 + f); float fg = cap(p, vec2(dx + 0.012, y), vec2(dx - 0.050 + 0.010 * abs(f - 1.3), y + 0.004), 0.0185); float m = in1(fg, 0.003); vec3 sk = mix(vec3(0.27, 0.15, 0.17), vec3(0.88, 0.56, 0.50), smoothstep(dx - 0.075, dx + 0.018, p.x)) * (0.72 + 0.28 * smoothstep(-0.020, 0.012, p.y - y)); col *= 1.0 - 0.45 * in1(fg - 0.012, 0.012) * door; col = mix(col, sk, m);',
        '    vec2 nq = (p - vec2(dx - 0.050 + 0.010 * abs(f - 1.3), y + 0.006)) / vec2(0.010, 0.0095); col = mix(col, vec3(0.80, 0.60, 0.60), exp(-dot(nq, nq) * 1.3) * 0.65 * m); }',
        '  vec2 kn = p - vec2(dx - 0.075, 0.05); col = mix(col, vec3(0.34, 0.23, 0.13) * (0.5 + 0.9 * exp(-dot(kn - vec2(0.012, 0.012), kn - vec2(0.012, 0.012)) * 1800.0)), in1(length(kn) - 0.032, 0.004)); return col; }',
        // ECHO: an engineer in the exchange, the helmet and visor of the paintings, a wall of line lamps behind; one lamp has been lit for a hundred years
        'vec3 echo(vec2 p){ vec3 cy = vec3(0.16, 0.86, 1.0);',
        '  vec3 col = mix(vec3(0.004, 0.012, 0.030), vec3(0.018, 0.060, 0.100), smoothstep(-1.1, 1.0, p.y)) + cy * 0.13 * exp(-length((p - vec2(0.0, 0.2)) * vec2(1.0, 0.8)) * 1.9) * (0.7 + 0.6 * vn(p * 2.2 + vec2(t * 0.08, -t * 0.05)));',
        '  vec2 g = p * vec2(15.0, 11.0), id = floor(g), c = fract(g) - 0.5; float rack = step(0.10, fract(p.x * 1.55 + 0.45)); col *= 0.62 + 0.38 * rack; float h = h21(id), on = step(0.62, h) * (0.35 + 0.65 * step(0.45, fract(h * 9.0 + t * (0.10 + h * 0.25))));',
        '  float lamp = exp(-dot(c, c) * 42.0) + 0.16 * exp(-dot(c, c) * 9.0); col += cy * lamp * on * rack * 0.62; float mine = step(abs(id.x + 6.0), 0.1) * step(abs(id.y - 2.0), 0.1); col += vec3(1.0, 0.30, 0.22) * (exp(-dot(c, c) * 26.0) + 0.45 * exp(-dot(c, c) * 7.0)) * mine * (0.75 + 0.25 * sin(t * 1.6));',
        '  float rr = length(p - vec2(0.0, 0.10)); col += cy * 0.10 * smoothstep(0.93, 1.0, sin(rr * 16.0 - t * 1.5)) * smoothstep(1.5, 0.35, rr) * (0.5 + talk);',      // the signal, going out
        '  vec2 q = p - vec2(sin(t * 0.33) * 0.010, 0.06 + sin(t * 0.9) * 0.006); q -= vec2(look.x, -look.y) * 0.012; float ax = abs(q.x); vec2 m = vec2(ax, q.y);',
        '  float dome = sm(el(q, vec2(0.0, 0.10), vec2(0.265, 0.285)), el(q, vec2(0.0, -0.14), vec2(0.165, 0.215)), 0.08); float crest = min(cap(q, vec2(0.02, 0.30), vec2(0.20, 0.60), 0.040 * smoothstep(0.64, 0.24, q.y)), min(cap(q, vec2(0.13, 0.26), vec2(0.38, 0.50), 0.036 * smoothstep(0.54, 0.20, q.y)), cap(q, vec2(0.20, 0.14), vec2(0.45, 0.31), 0.030 * smoothstep(0.36, 0.10, q.y)))); float aer = min(cap(q, vec2(-0.232, 0.02), vec2(-0.262, 0.56), 0.009), el(q, vec2(-0.235, 0.0), vec2(0.045, 0.095))); float helm = min(min(dome, crest), aer);',
        '  float neck = bx(q, vec2(0.0, -0.38), vec2(0.12, 0.12)), chest = sm(el(q, vec2(0.0, -1.02), vec2(0.52, 0.60)), el(m, vec2(0.50, -0.68), vec2(0.27, 0.24)), 0.05); float body = min(neck, chest), fig = min(helm, body), inside = in1(fig, 0.006);',
        '  float pl = vn(vec2(ax * 9.0, q.y * 7.0)); vec3 f = vec3(0.004, 0.006, 0.010) * (0.6 + pl); f += vec3(0.050, 0.075, 0.110) * exp(-pow(length((q - vec2(-0.10, 0.27)) * vec2(1.0, 1.7)) * 6.5, 2.0)) * in1(dome, 0.02); f += vec3(0.020, 0.032, 0.050) * exp(-pow((el(m, vec2(0.50, -0.68), vec2(0.27, 0.24)) + 0.07) * 22.0, 2.0)) * step(-0.72, q.y) * pl;',
        '  float seam = exp(-pow((ax - 0.045 - 0.10 * smoothstep(0.1, 0.42, q.y)) * 120.0, 2.0)) * step(0.17, q.y) + exp(-pow((m.y + 0.62 - ax * 0.55) * 90.0, 2.0)) * step(m.y, -0.4) + exp(-pow((el(m, vec2(0.50, -0.68), vec2(0.21, 0.18))) * 80.0, 2.0)) * step(0.34, ax) * step(m.y, -0.55);',
        '  f += cy * seam * (0.16 + 0.10 * sin(t * 1.1)) * in1(fig, 0.02);',
        '  float top = 0.030 + ax * 0.62, bot = -0.205 + ax * 0.92; float vis = max(max(q.y - top, bot - q.y), ax - 0.205); float vi = in1(vis, 0.005), vo = exp(-abs(vis) * 75.0);',      // the visor: a blade of light
        '  float wave = (vn(vec2(q.x * 26.0, t * 7.0)) - 0.5) * (0.015 + 0.20 * talk) * smoothstep(0.20, 0.0, ax); float line = exp(-abs(q.y - (-0.052 + ax * 0.70) - wave) * 95.0);',
        '  f = mix(f, vec3(0.006, 0.090, 0.130) + cy * (0.14 + 0.9 * line * (0.55 + 0.6 * talk)), vi); f += cy * vo * 0.85 * in1(dome, 0.02);',
        '  float rim = smoothstep(-0.026, -0.002, fig) * inside; f += mix(cy, vec3(0.62, 0.34, 1.0), smoothstep(-0.1, 0.35, q.x)) * rim * 0.42 * smoothstep(-1.1, 0.1, q.y);',
        '  col = mix(col, f, inside); col += cy * 0.20 * exp(-max(vis, 0.0) * 9.0) * (0.75 + 0.5 * talk);',
        '  return mix(col, col * vec3(1.12, 1.02, 0.92) + vec3(0.03, 0.025, 0.02), warm); }',
        // the keyhole: a door in the dark, an iron plate, and behind the hole something pressed so close that all of it is one wet red eye
        'vec3 hole(vec2 p){ float gr = fbm(vec2(p.x * 7.0, p.y * 0.8 + 4.0)); vec3 col = mix(vec3(0.030, 0.014, 0.012), vec3(0.095, 0.045, 0.034), gr) * (0.55 + 0.6 * vn(vec2(p.x * 46.0, p.y * 2.0))); col *= 1.0 - 0.75 * exp(-pow(abs(abs(p.x) - 0.78) * 46.0, 2.0));',
        '  vec2 q = p - vec2(0.0, 0.02); float disc = length(q - vec2(0.0, 0.15)) - 0.285, sl = max(abs(q.x) - mix(0.205, 0.075, smoothstep(-0.52, 0.10, q.y)), max(q.y - 0.10, -0.52 - q.y)); float kh = min(disc, sl), pd = min(length(q - vec2(0.0, 0.15)) - 0.43, sm(bx(q, vec2(0.0, -0.22), vec2(0.27, 0.44)), length(q - vec2(0.0, 0.15)) - 0.43, 0.08));',
        '  float pi = in1(pd, 0.006); vec3 iron = vec3(0.060, 0.048, 0.058) * (0.55 + 0.9 * fbm(p * 11.0)) + vec3(0.17, 0.11, 0.13) * exp(-pow((pd + 0.016) * 75.0, 2.0)) * smoothstep(-0.7, 0.6, q.y - q.x * 0.5); vec2 s1 = q - vec2(0.0, 0.52), s2 = q - vec2(0.0, -0.605); float sc = min(length(s1), length(s2));',
        '  iron = mix(iron, vec3(0.13, 0.10, 0.11) * (0.5 + 14.0 * max(s1.y * step(length(s1), 0.05), 0.0)), in1(sc - 0.026, 0.004)); col = mix(col, iron, pi); col *= 1.0 - 0.6 * (1.0 - pi) * exp(-max(pd, 0.0) * 16.0);',
        '  vec2 e = q - vec2(0.0, 0.12); e -= vec2(look.x, -look.y) * 0.035 + vec2(vn(vec2(t * 0.55, 2.0)) - 0.5, vn(vec2(t * 0.5, 8.0)) - 0.5) * 0.050 * step(0.001, t); float r = length(e), an = atan(e.y, e.x);',
        '  float vein = pow(1.0 - abs(fbm(vec2(an * 2.6 + 9.0, r * 5.0)) - 0.5) * 2.0, 9.0); vec3 b = mix(vec3(0.62, 0.44, 0.42), vec3(0.34, 0.12, 0.12), smoothstep(0.20, 0.55, r)); b = mix(b, vec3(0.60, 0.03, 0.05), vein * smoothstep(0.17, 0.34, r) * 0.85);',
        '  float fib = 0.55 + 0.45 * vn(vec2(an * 21.0, r * 7.0)) + 0.35 * vn(vec2(an * 43.0, 3.0)); vec3 ir = mix(vec3(1.0, 0.36, 0.13), vec3(0.62, 0.03, 0.06), smoothstep(0.07, 0.19, r)) * fib; ir *= 1.0 - 0.75 * smoothstep(0.165, 0.200, r); b = mix(b, ir, smoothstep(0.203, 0.190, r));',
        '  float pu = 0.074 + 0.030 * talk + 0.006 * sin(t * 0.8); b = mix(b, vec3(0.004, 0.0, 0.002), smoothstep(pu + 0.010, pu - 0.004, r)); vec2 c1 = (e - vec2(-0.062, 0.078)) * vec2(1.5, 1.0); b += vec3(1.0, 0.86, 0.66) * (exp(-dot(c1, c1) * 1700.0) + 0.35 * exp(-dot(e - vec2(0.07, -0.08), e - vec2(0.07, -0.08)) * 2600.0));',
        '  float bl = t < 0.01 ? 0.0 : smoothstep(0.955, 0.985, abs(fract(t * 0.16) - 0.5) * 2.0); float lid = mix(0.40, -0.16, bl) - e.x * e.x * 0.55, low = mix(-0.60, -0.17, bl) + e.x * e.x * 0.5; vec3 skin = vec3(0.20, 0.055, 0.060) * (0.5 + 0.8 * fbm(p * 9.0)); b *= 0.45 + 0.55 * smoothstep(0.0, 0.16, lid - e.y); b = mix(b, skin, max(smoothstep(-0.008, 0.008, e.y - lid), smoothstep(-0.008, 0.008, low - e.y)));',
        '  b *= 0.30 + 0.70 * smoothstep(0.0, -0.075, kh); float ki = in1(kh, 0.005); col = mix(col, b * 1.05, ki); col += vec3(0.85, 0.09, 0.08) * (exp(-max(kh, 0.0) * 15.0) * 0.26 + exp(-max(kh, 0.0) * 3.2) * 0.13) * (1.0 - ki) * (0.75 + 0.35 * sin(t * 1.1) + 0.5 * talk);',
        '  return mix(col, col * vec3(1.10, 0.98, 0.86), warm); }',
        'void main(){ if (a < 0.004) discard; vec2 p = v * vec2(5.8333, 4.1667); if (length(p * vec2(0.9, 1.0)) > 1.9) discard; vec3 col = k < 1.5 ? choir(p) : k < 2.5 ? wren(p) : k < 3.5 ? sorrel(p) : k < 4.5 ? echo(p) : hole(p);',
        '  col = mix(col, vec3(dot(col, vec3(0.4))) * vec3(1.0, 0.18, 0.22), dread * 0.28); col *= 1.0 - dark * 0.55; float n = a > 0.98 ? 0.5 : fbm(p * 2.6 + 3.0); float edge = smoothstep(1.9, 1.15, length(p * vec2(0.9, 1.0))); float al = smoothstep(n - 0.14, n + 0.14, a * 1.3 - 0.15);',
        '  gl_FragColor = vec4(col * (0.35 + 0.65 * smoothstep(1.9, 0.5, length(p))), al * edge); }'].join('\n'),
    });
  };

  // ---- 3. the set pieces ----
  L.gate = function (T) {
    return new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: { t: { value: 0 }, c1: { value: new T.Color(0xffd34d) }, c2: { value: new T.Color(0xff9a5c) }, open: { value: 0 }, a: { value: 1 } },
      vertexShader: VERT,
      fragmentShader: ['varying vec2 v; uniform float t, open, a; uniform vec3 c1, c2;', NOISE,
        'void main(){ vec2 p = v * 3.4; float r = length(p), an = atan(p.y, p.x); vec2 d = p / max(r, 0.001);',
        '  float fl = fbm(d * 2.4 + vec2(t * 0.35, -t * 0.55)), lick = fbm(d * 5.0 - vec2(t * 0.8, t * 0.5) + r * 2.0);',
        '  float rim = r - 1.0 + (fl - 0.5) * 0.10; float core = exp(-pow(rim * 26.0, 2.0)), halo = exp(-abs(rim) * 7.0) * 0.38, tongue = smoothstep(0.0, 0.5, lick) * exp(-max(rim, 0.0) * 6.0) * step(0.0, rim) * 0.30;',
        '  vec3 col = mix(c1, vec3(1.0), 0.35) * core * 1.0 + c1 * halo + c2 * tongue;',
        '  float o = clamp(open, 0.0, 1.0), hole = smoothstep(1.0, 0.86, r / max(o, 0.001)) * step(0.01, o); float sw = fbm(vec2(an * 0.0, 0.0) + rotv(p, r * 2.6 - t * 0.5) * 2.6); float arms = 0.5 + 0.5 * sin(an * 3.0 + r * 9.0 - t * 1.6 + sw * 4.0);',
        '  col += hole * (mix(c2, c1, arms) * (0.10 + 0.75 * arms * arms * sw + 0.22 * pow(1.0 - min(r, 1.0), 2.0)) + vec3(1.0) * exp(-r * r * 26.0) * 0.45 * o);',
        '  float rune = step(0.72, h21(vec2(floor(an * 7.639), 3.0))) * exp(-pow((r - 1.22) * 40.0, 2.0)) * smoothstep(0.42, 0.30, abs(fract(an * 7.639) - 0.5)); col += c2 * rune * (0.4 + 0.4 * sin(t * 1.4 + floor(an * 7.639)));',
        '  col *= smoothstep(1.7, 1.25, r); gl_FragColor = vec4(col * a, 1.0); }'].join('\n').replace('void main(){', 'vec2 rotv(vec2 p, float q){ float c = cos(q), s = sin(q); return vec2(p.x * c - p.y * s, p.x * s + p.y * c); }\nvoid main(){'),
    });
  };
  L.crystal = function (T) {
    return new T.ShaderMaterial({
      transparent: true, uniforms: { t: { value: 0 }, a: { value: 1 } }, extensions: { derivatives: true },
      vertexShader: 'varying vec3 vP, vO; void main(){ vO = position; vec4 m = modelViewMatrix * vec4(position, 1.0); vP = m.xyz; gl_Position = projectionMatrix * m; }',
      fragmentShader: ['varying vec3 vP, vO; uniform float t, a;', NOISE,
        'void main(){ vec3 n = normalize(cross(dFdx(vP), dFdy(vP))), e = normalize(-vP); float f = pow(1.0 - abs(dot(n, e)), 2.2); vec3 r = refract(-e, n, 0.72);',
        '  vec3 q = vO + r * 0.6; float veins = pow(1.0 - abs(fbm(q.xy * 3.2 + q.z * 2.0 + vec2(0.0, -t * 0.12)) - 0.5) * 2.0, 7.0), core = exp(-dot(vO.xz, vO.xz) * 9.0) * (0.65 + 0.35 * sin(t * 2.4));',
        '  float spec = pow(max(dot(reflect(-e, n), normalize(vec3(0.5, 0.8, 0.6))), 0.0), 24.0); vec3 col = mix(vec3(0.02, 0.10, 0.22), vec3(0.06, 0.42, 0.60), 0.5 + 0.5 * n.y) + vec3(0.25, 0.95, 1.0) * (f * 0.75 + veins * 0.55) + mix(vec3(0.5, 1.0, 1.0), vec3(1.0, 0.6, 0.95), 0.5 + 0.5 * sin(t * 0.7 + vO.y * 3.0)) * core * 0.8 + spec * 1.1;',
        '  gl_FragColor = vec4(col, (0.80 + f * 0.2) * a); }'].join('\n'),
    });
  };
  // a painting that takes the whole stage (a node's `scene`): it pans slowly, its lights breathe, its edges drift, and it melts into the dark behind the messages.
  // box = where it stands on the screen (x centre, y bottom, height; 0..1, y up); m0 -> m1 is the crossfade from one painting to the next
  L.plate = function (T) {
    return new T.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, fog: false,
      uniforms: { m0: { value: null }, m1: { value: null }, k: { value: 1 }, t: { value: 0 }, a: { value: 0 }, asp: { value: 1 }, box: { value: new T.Vector3(0.5, 0.5, 0.5) }, pan: { value: new T.Vector2(0.5, 0.5) }, zoom: { value: 1 }, land: { value: 0 } },
      vertexShader: 'varying vec2 v; void main(){ v = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: ['varying vec2 v; uniform sampler2D m0, m1; uniform float k, t, a, asp, zoom, land; uniform vec3 box; uniform vec2 pan;', NOISE,
        'vec3 look(sampler2D m, float u){ vec2 p = vec2(u + (v.x - box.x) * asp / (box.z * 1.7778) / zoom, 0.5 + ((v.y - box.y) / box.z - 0.5) / zoom);',
        '  p += (vec2(vn(p * 7.0 + t * 0.35), vn(p * 7.0 - t * 0.30 + 9.0)) - 0.5) * 0.006 * step(0.001, t); vec3 c = texture2D(m, clamp(p, 0.001, 0.999)).rgb; float hi = max(c.r, max(c.g, c.b)), sat = hi - min(c.r, min(c.g, c.b));',
        '  float lit = smoothstep(0.28, 0.75, sat) ; c *= 1.12 + lit * 0.50 * sin(t * 1.7 + vn(p * 5.0) * 9.0); return c * smoothstep(-0.02, 0.05, p.x) * smoothstep(1.02, 0.95, p.x); }',
        'void main(){ float y = (v.y - box.y) / box.z; if (y < 0.0 || a < 0.004) discard; vec3 c = k > 0.996 ? look(m1, pan.y) : mix(look(m0, pan.x), look(m1, pan.y), k);',
        '  c *= smoothstep(1.02, 0.9, y); gl_FragColor = vec4(c, a * mix(smoothstep(0.0, 0.16, y), 1.0, land)); }'].join('\n'),
    });
  };
  L.mist = function (T) {
    return new T.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, c: { value: new T.Color(0x6a3cff) }, a: { value: 0.3 } }, vertexShader: VERT,
      fragmentShader: ['varying vec2 v; uniform float t, a; uniform vec3 c;', NOISE, 'void main(){ vec2 p = v * vec2(5.0, 2.6); float e = smoothstep(0.5, 0.1, abs(v.x)) * smoothstep(0.5, 0.05, abs(v.y)); if (e < 0.02) discard; float n = fbm(p + vec2(t * 0.07, sin(t * 0.05)) + vn(p * 1.4 - t * 0.05)); float d = smoothstep(0.42, 0.95, n) * e; gl_FragColor = vec4(c, d * a); }'].join('\n'),
    });
  };
  function tex(T, w, h, fn) { var c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); return new T.CanvasTexture(c); }
  L.soft = function (T) { return tex(T, 32, 32, function (x) { var g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(0.35, 'rgba(255,255,255,0.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); }); };
  L.watcher = function (T) {                                      // a pair of eyes, for the dark
    return tex(T, 128, 48, function (x) { [36, 92].forEach(function (cx, i) { var g = x.createRadialGradient(cx, 24, 0, cx, 24, 22); g.addColorStop(0, 'rgba(255,70,60,0.55)'); g.addColorStop(1, 'rgba(255,40,40,0)'); x.fillStyle = g; x.fillRect(cx - 24, 0, 48, 48); x.fillStyle = '#ffe2c8'; x.beginPath(); x.ellipse(cx, 24, 10, 5.5, i ? -0.25 : 0.25, 0, 6.29); x.fill(); x.fillStyle = '#200'; x.beginPath(); x.ellipse(cx, 24, 1.8, 5, 0, 0, 6.29); x.fill(); }); });
  };
  return L;
})();
