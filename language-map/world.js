// Wortkarte · begehbare 3D-Welt. Inhalte kommen aus content.js, Karte aus map-data.js.
import * as THREE from "three";

const C = window.CONTENT, D = window.MAP_DATA;
const [BX0, BY0, BX1, BY1] = D.bounds;
const U = 10;                       // 1 Einheit = 10 m
const VEX = 1.0;                    // Höhen-Überhöhung (schon in heights eingerechnet)
const $ = s => document.querySelector(s);

/* ======================= Zustand (nur dieses Gerät) ======================= */
const KEY = "wordmap.v2";
let state = { found: {}, quests: {}, glottal: C.language.glottal, curator: {}, seen: {} };
try { const s = JSON.parse(localStorage.getItem(KEY) || "null"); if (s) state = Object.assign(state, s); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} };
const G = () => state.glottal || "ɂ";
const target = p => (p.letter === "G" ? G() : p.letter).normalize("NFC");
const cur = id => state.curator[id] || (state.curator[id] = { word: "", speaker: "", dialect: "", notes: "", approved: false });
const approvedWord = p => { const c = state.curator[p.id]; return c && c.approved && c.word.trim() ? c.word.trim().normalize("NFC") : null; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/* ======================= Rauschen ======================= */
function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash2(x, y) { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
function vnoise(x, y) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
function fbm(x, y) { return vnoise(x, y) * .55 + vnoise(x * 2.1 + 7, y * 2.1 + 3) * .3 + vnoise(x * 4.3 + 1, y * 4.3 + 9) * .15; }

/* ======================= Aquarell-Blatt (Boden-Textur und Karte) ======================= */
let BAKE_S = 0;
function ringPath(path, ring, jit, seed, s) {
  for (let i = 0; i < ring.length; i += 2) {
    const wx = ring[i], wy = ring[i + 1];
    const nx = (fbm(wx / 700 + seed, wy / 700) - .5) * jit, ny = (fbm(wx / 700, wy / 700 + seed) - .5) * jit;
    const px = (wx - BX0 + nx) * s, py = (wy - BY0 + ny) * s;
    if (i === 0) path.moveTo(px, py); else path.lineTo(px, py);
  }
  path.closePath();
}
const featurePath = (f, jit, seed, s) => { const p = new Path2D(); f.rings.forEach(r => ringPath(p, r, jit, seed, s)); return p; };

function paintSheet() {
  BAKE_S = Math.min(3072 / (BX1 - BX0), 0.25);
  const bw = Math.round((BX1 - BX0) * BAKE_S), bh = Math.round((BY1 - BY0) * BAKE_S), s = BAKE_S;
  const c = document.createElement("canvas"); c.width = bw; c.height = bh;
  const g = c.getContext("2d"); const R = rng(36);
  g.fillStyle = "#f3ead6"; g.fillRect(0, 0, bw, bh);
  for (let i = 0; i < 90; i++) {
    const x = R() * bw, y = R() * bh, r = 60 + R() * 280;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    const col = R() < .5 ? "176,140,70" : "110,140,100";
    gr.addColorStop(0, `rgba(${col},${.06 + R() * .07})`); gr.addColorStop(.7, `rgba(${col},.03)`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  const paths = D.water.map(f => featurePath(f, 0, 0, s));
  const tints = ["86,140,132", "62,118,112", "104,150,128"];
  for (let layer = 0; layer < 3; layer++) D.water.forEach((f, i) => {
    g.fillStyle = `rgba(${tints[layer]},${f.river ? .24 : .2})`; g.fill(featurePath(f, 22 - layer * 6, 3 + layer * 5.7 + i * .01, s), "evenodd"); });
  D.water.forEach((f, i) => {
    const p = paths[i]; g.save(); g.clip(p, "evenodd"); g.lineJoin = "round";
    g.strokeStyle = "rgba(38,92,86,.20)"; g.lineWidth = Math.max(6, 70 * s); g.stroke(p);
    g.strokeStyle = "rgba(30,78,72,.32)"; g.lineWidth = Math.max(2.5, 22 * s); g.stroke(p);
    g.strokeStyle = "rgba(24,64,60,.45)"; g.lineWidth = Math.max(1.2, 8 * s); g.stroke(p);
    g.restore();
  });
  D.water.forEach((f, i) => {
    if (!f.river) return;
    g.save(); g.clip(paths[i], "evenodd");
    for (let k = 0; k < 9000; k++) { const x = R() * bw, y = R() * bh; if (fbm(x / 90, y / 90) < .52) continue;
      g.fillStyle = `rgba(30,80,74,${.10 + R() * .18})`; const r = .5 + R() * 1.6; g.fillRect(x, y, r, r); }
    g.restore();
  });
  D.water.forEach(f => { for (let pass = 0; pass < 2; pass++) {
    g.strokeStyle = pass ? "rgba(176,112,58,.35)" : "rgba(160,98,46,.78)"; g.lineWidth = pass ? 1 : 1.4; g.lineJoin = "round";
    g.stroke(featurePath(f, pass ? 9 : 4, 11 + pass * 3, s)); } });
  D.roads.forEach(r => {
    const p = new Path2D(); for (let i = 0; i < r.p.length; i += 2) { const x = (r.p[i] - BX0) * s, y = (r.p[i + 1] - BY0) * s; i ? p.lineTo(x, y) : p.moveTo(x, y); }
    const big = r.k === "primary" || r.k === "secondary" || r.k === "runway";
    g.strokeStyle = big ? "rgba(170,140,95,.4)" : "rgba(170,140,95,.26)"; g.lineWidth = big ? 2 : 1.3; g.lineCap = "round"; g.lineJoin = "round"; g.stroke(p);
    g.strokeStyle = "rgba(80,66,58,.35)"; g.lineWidth = .5; g.stroke(p);
  });
  const nt = document.createElement("canvas"); nt.width = nt.height = 200; const ng = nt.getContext("2d");
  const id = ng.createImageData(200, 200);
  for (let i = 0; i < id.data.length; i += 4) { const v = 200 + R() * 55; id.data[i] = v; id.data[i + 1] = v - 6; id.data[i + 2] = v - 18; id.data[i + 3] = R() < .5 ? 18 : 0; }
  ng.putImageData(id, 0, 0);
  g.globalCompositeOperation = "multiply"; g.fillStyle = g.createPattern(nt, "repeat"); g.fillRect(0, 0, bw, bh); g.globalCompositeOperation = "source-over";
  return { canvas: c, paths };
}

/* ======================= Höhenfeld ======================= */
const GW = 288;
const GH = Math.round(GW * (BY1 - BY0) / (BX1 - BX0));
const CELL = (BX1 - BX0) / (GW - 1);
let H = null; // Float32Array GW*GH, Einheiten
function buildHeights() {
  const m = document.createElement("canvas"); m.width = GW; m.height = GH;
  const g = m.getContext("2d"); const s = (GW - 1) / (BX1 - BX0);
  g.fillStyle = "#000"; g.fillRect(0, 0, GW, GH); g.fillStyle = "#fff";
  D.water.forEach(f => g.fill(featurePath(f, 0, 0, s), "evenodd"));
  const px = g.getImageData(0, 0, GW, GH).data;
  const water = new Uint8Array(GW * GH);
  for (let i = 0; i < GW * GH; i++) water[i] = px[i * 4] > 127 ? 1 : 0;
  // Abstand zum anderen Typ (Chamfer, zwei Durchläufe)
  const dist = (want) => {
    const d = new Float32Array(GW * GH).fill(1e9);
    for (let i = 0; i < GW * GH; i++) if (water[i] === want) d[i] = 0;
    const pass = (x, y, dx, dy, w) => { const j = (y + dy) * GW + (x + dx); if (x + dx < 0 || x + dx >= GW || y + dy < 0 || y + dy >= GH) return; const i = y * GW + x; if (d[j] + w < d[i]) d[i] = d[j] + w; };
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { pass(x, y, -1, 0, 1); pass(x, y, 0, -1, 1); pass(x, y, -1, -1, 1.414); pass(x, y, 1, -1, 1.414); }
    for (let y = GH - 1; y >= 0; y--) for (let x = GW - 1; x >= 0; x--) { pass(x, y, 1, 0, 1); pass(x, y, 0, 1, 1); pass(x, y, 1, 1, 1.414); pass(x, y, -1, 1, 1.414); }
    return d;
  };
  const dLand = dist(1), dWater = dist(0); // dLand: für Landzellen Abstand zum Wasser
  H = new Float32Array(GW * GH);
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const i = y * GW + x, mx = BX0 + x * CELL, my = BY0 + y * CELL;
    if (water[i]) { const d = dWater[i] * CELL; H[i] = -(0.25 + Math.min(d / 300, 1) * 0.9); }
    else {
      const d = dLand[i] * CELL; const t = Math.min(d / 420, 1);
      const bank = 0.55 + 1.6 * (1 - Math.pow(1 - t, 2.2));
      const hills = (fbm(mx / 1800, my / 1800) - .45) * 2.4 + (fbm(mx / 500 + 3, my / 500) - .5) * .5;
      H[i] = Math.max(0.35, bank + Math.max(0, hills) * t);
    }
  }
  // glätten
  const T = new Float32Array(H);
  for (let y = 1; y < GH - 1; y++) for (let x = 1; x < GW - 1; x++) { let s2 = 0; for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) s2 += T[(y + j) * GW + x + k]; H[y * GW + x] = s2 / 9; }
}
function hAt(mx, my) {
  const fx = Math.max(0, Math.min(GW - 1.001, (mx - BX0) / CELL)), fy = Math.max(0, Math.min(GH - 1.001, (my - BY0) / CELL));
  const x = Math.floor(fx), y = Math.floor(fy), u = fx - x, v = fy - y, i = y * GW + x;
  return (H[i] * (1 - u) + H[i + 1] * u) * (1 - v) + (H[i + GW] * (1 - u) + H[i + GW + 1] * u) * v;
}
const isWaterAt = (mx, my) => hAt(mx, my) < 0.02;
// Menschen und Land-Orte auf trockenes Land rücken (Kartendaten sind grob)
function snapToLand(o, min = .75) {
  if (hAt(o.x, o.y) > min) return;
  for (let r = 20; r < 900; r += 20) for (let a = 0; a < 6.28; a += .25) {
    const x = o.x + Math.cos(a) * r, y = o.y + Math.sin(a) * r; if (hAt(x, y) > min) { o.x = Math.round(x); o.y = Math.round(y); return; } }
}
const toV = (mx, my, y = 0) => new THREE.Vector3(mx / U, y, my / U);

/* ======================= Bühne ======================= */
const canvas = $("#gl");
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }); }
catch (e) { $("#nogl").style.display = "block"; $("#loading").remove(); throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const PAPER = new THREE.Color("#efe5cf");
scene.background = PAPER;
scene.fog = new THREE.Fog(PAPER, 60, 300);
const camera = new THREE.PerspectiveCamera(52, 1, 0.05, 1400);
scene.add(new THREE.HemisphereLight(0xfff8ea, 0xb9a98a, 2.1));
const sun = new THREE.DirectionalLight(0xfff1d6, 1.6); sun.position.set(-120, 160, -60); scene.add(sun);

let sheet;
function buildGround() {
  const w = (BX1 - BX0) / U, h = (BY1 - BY0) / U;
  const geo = new THREE.PlaneGeometry(w, h, GW - 1, GH - 1); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, H[i]);
  geo.computeVertexNormals();
  const tex = new THREE.CanvasTexture(sheet.canvas); tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy(); tex.generateMipmaps = true;
  const detail = detailTexture();
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: tex }, detail: { value: detail }, sunDir: { value: new THREE.Vector3(-.5, .8, -.3).normalize() },
      fogColor: { value: PAPER }, fogNear: { value: 60 }, fogFar: { value: 300 } },
    vertexShader: `varying vec2 vUv; varying vec3 vW; varying vec3 vN; varying float vD;
      void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vec4 mv=viewMatrix*w; vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform sampler2D map; uniform sampler2D detail; uniform vec3 sunDir; uniform vec3 fogColor; uniform float fogNear,fogFar;
      varying vec2 vUv; varying vec3 vW; varying vec3 vN; varying float vD;
      void main(){
        vec3 base=texture2D(map,vUv).rgb;
        float land=smoothstep(.12,.45,vW.y);
        float near=1.-smoothstep(25.,90.,vD);
        vec4 d=texture2D(detail,vW.xz*.42);
        vec4 d2=texture2D(detail,vW.xz*.09+.37);
        base=mix(base,base*d.rgb,land*near*d.a);
        base=mix(base,base*d2.rgb,land*.6*d2.a);
        float slope=1.-clamp(vN.y,0.,1.);
        base=mix(base,base*vec3(.82,.72,.6),land*smoothstep(.08,.35,slope));
        float l=.74+.42*max(dot(normalize(vN),sunDir),0.);
        vec3 col=base*l;
        float f=smoothstep(fogNear,fogFar,vD);
        gl_FragColor=vec4(mix(col,fogColor,f),1.);
        #include <colorspace_fragment>
      }`
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set((BX0 + BX1) / 2 / U, 0, (BY0 + BY1) / 2 / U);
  mesh.name = "ground"; scene.add(mesh);
  return mesh;
}

// Wasser: halbtransparente Lasur mit wandernden hellen Strichen
const waterUniforms = { uTime: { value: 0 }, uFogColor: { value: PAPER }, uFogNear: { value: 60 }, uFogFar: { value: 300 } };
function buildWater() {
  const geo = new THREE.PlaneGeometry((BX1 - BX0) / U, (BY1 - BY0) / U, 1, 1); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: waterUniforms,
    vertexShader: `varying vec3 vW; varying float vD; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 mv=viewMatrix*w; vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform float uTime; uniform vec3 uFogColor; uniform float uFogNear,uFogFar; varying vec3 vW; varying float vD;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){
        vec2 p=vW.xz;
        float s=n(vec2(p.x*.5+uTime*.35,p.y*7.))*n(vec2(p.x*1.3-uTime*.15,p.y*3.+3.))*n(p*.08+7.);
        vec3 col=vec3(.25,.47,.45);
        float a=.22+.08*n(p*.05);
        float k=smoothstep(.30,.36,s);
        col=mix(col,vec3(.98,.96,.91),k); a=mix(a,.42,k);
        float f=smoothstep(uFogNear,uFogFar,vD);
        gl_FragColor=vec4(mix(col,uFogColor,f),a*(1.-f*.6));
      }`
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.set((BX0 + BX1) / 2 / U, 0, (BY0 + BY1) / 2 / U); m.renderOrder = 2; scene.add(m);
}

/* ---------- Zeichnungen als Texturen (Tusche + Lasur) ---------- */
function canvasTex(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function detailTexture() {
  // Bleistift- und Grasstriche, gekachelt; RGB = Tönung, A = Stärke
  const R = rng(21);
  const t = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = "rgba(255,255,255,0)"; g.clearRect(0, 0, w, h);
    for (let i = 0; i < 520; i++) { const x = R() * w, y = R() * h, l = 3 + R() * 8, a = -1.9 + R() * .6;
      g.strokeStyle = R() < .5 ? "rgba(110,130,80,.55)" : "rgba(140,110,70,.45)"; g.lineWidth = .8 + R() * .9;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    for (let i = 0; i < 40; i++) { const x = R() * w, y = R() * h, r = 4 + R() * 14;
      g.fillStyle = R() < .5 ? "rgba(150,170,110,.25)" : "rgba(190,150,90,.2)"; g.beginPath(); g.ellipse(x, y, r, r * .6, R() * 3, 0, 7); g.fill(); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
function spruceTexture(seed) {
  const R = rng(seed);
  return canvasTex(128, 256, (g, w, h) => {
    // Lasur
    g.fillStyle = `rgba(${R() < .5 ? "70,112,88" : "56,98,92"},.55)`;
    g.beginPath(); g.moveTo(w / 2, 14); g.lineTo(w * .86, h * .86); g.lineTo(w * .14, h * .86); g.closePath(); g.fill();
    g.fillStyle = "rgba(40,80,70,.35)";
    g.beginPath(); g.moveTo(w / 2, 30); g.lineTo(w * .78, h * .84); g.lineTo(w * .5, h * .84); g.closePath(); g.fill();
    // Tusche
    g.strokeStyle = "rgba(43,38,34,.9)"; g.lineWidth = 3.2; g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath(); g.moveTo(w / 2, 10); g.lineTo(w / 2, h - 4); g.stroke();
    g.lineWidth = 2.4;
    for (let j = 1; j < 9; j++) { const y = 18 + j * (h * .82 - 18) / 9, ww = (j / 9) * w * .38 + 6 + R() * 6;
      g.beginPath(); g.moveTo(w / 2 - ww, y + ww * .45); g.quadraticCurveTo(w / 2 - ww * .4, y + 4, w / 2, y); g.quadraticCurveTo(w / 2 + ww * .4, y + 4, w / 2 + ww, y + ww * .45); g.stroke(); }
  });
}
function buildTrees() {
  const R = rng(77);
  const roadCells = new Set();
  D.roads.forEach(r => { for (let i = 2; i < r.p.length; i += 2) { const L = Math.hypot(r.p[i] - r.p[i - 2], r.p[i + 1] - r.p[i - 1]);
    for (let t = 0; t <= L; t += 20) { const x = r.p[i - 2] + (r.p[i] - r.p[i - 2]) * t / (L || 1), y = r.p[i - 1] + (r.p[i + 1] - r.p[i - 1]) * t / (L || 1);
      roadCells.add(Math.floor(x / 40) + "," + Math.floor(y / 40)); } } });
  const spots = [];
  for (let k = 0; k < 40000 && spots.length < 7000; k++) {
    const mx = BX0 + R() * (BX1 - BX0), my = BY0 + R() * (BY1 - BY0);
    if (fbm(mx / 1400, my / 1400) < .40) continue;
    if (roadCells.has(Math.floor(mx / 40) + "," + Math.floor(my / 40))) continue;
    const h = hAt(mx, my); if (h < 0.5) continue;
    if (C.places.some(p => Math.hypot(p.x - mx, p.y - my) < 60) || C.people.some(p => Math.hypot(p.x - mx, p.y - my) < 60)) continue;
    spots.push([mx, my, h]);
  }
  const geo = new THREE.BufferGeometry();
  // zwei gekreuzte Flächen
  const v = [], uv = [], idx = [];
  for (let q = 0; q < 2; q++) { const a = q * Math.PI / 2, cx = Math.cos(a) * .5, cz = Math.sin(a) * .5, b = v.length / 3;
    v.push(-cx, 0, -cz, cx, 0, cz, cx, 1, cz, -cx, 1, -cz); uv.push(0, 0, 1, 0, 1, 1, 0, 1); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  geo.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const kinds = [spruceTexture(1), spruceTexture(2), spruceTexture(3)];
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3(), e = new THREE.Euler();
  kinds.forEach((tex, ki) => {
    const mine = spots.filter((_, i) => i % 3 === ki);
    const mat = new THREE.MeshBasicMaterial({ map: tex, alphaTest: .45, transparent: false, side: THREE.DoubleSide, fog: true });
    const im = new THREE.InstancedMesh(geo, mat, mine.length);
    mine.forEach(([mx, my, h], i) => { const sc = .55 + R() * .75; e.set(0, R() * Math.PI, 0); q4.setFromEuler(e);
      s3.set(sc * .55, sc * 1.25, sc * .55); p3.set(mx / U, h - .04, my / U); m4.compose(p3, q4, s3); im.setMatrixAt(i, m4); });
    im.frustumCulled = false; scene.add(im);
  });
}
function buildHouses() {
  // kleine Häuser entlang der Straßen im Ort, Papierweiß mit Tuschekanten
  const R = rng(5);
  const pos = [], col = [], edges = [];
  const palette = [[.97, .95, .89], [.96, .9, .72], [.86, .9, .9], [.93, .82, .76], [.95, .95, .93]];
  const roof = [[.42, .3, .26], [.31, .37, .4], [.5, .25, .2]];
  const placed = [];
  D.roads.forEach(r => {
    if (!["residential", "tertiary", "secondary", "unclassified"].includes(r.k)) return;
    for (let i = 2; i < r.p.length; i += 2) {
      const x0 = r.p[i - 2], y0 = r.p[i - 1], x1 = r.p[i], y1 = r.p[i + 1];
      const L = Math.hypot(x1 - x0, y1 - y0); if (L < 1) continue;
      const nx = -(y1 - y0) / L, ny = (x1 - x0) / L, ang = Math.atan2(y1 - y0, x1 - x0);
      for (let t = 20; t < L; t += 55 + R() * 30) for (const side of [-1, 1]) {
        if (R() < .35) continue;
        const mx = x0 + (x1 - x0) * t / L + nx * side * 26, my = y0 + (y1 - y0) * t / L + ny * side * 26;
        if (Math.hypot(mx + 60, my + 400) > 2600) continue;           // nur im Ort
        const h = hAt(mx, my); if (h < .4) continue;
        if (placed.some(([a, b]) => Math.hypot(a - mx, b - my) < 22)) continue;
        if (C.places.concat(C.people).some(p => Math.hypot(p.x - mx, p.y - my) < 40)) continue;
        placed.push([mx, my]);
        addHouse(mx / U, h, my / U, ang, .9 + R() * .5, .65 + R() * .3, .5 + R() * .25, palette[Math.floor(R() * palette.length)], roof[Math.floor(R() * roof.length)]);
      }
    }
  });
  function addHouse(cx, cy, cz, a, w, d, hh, wc, rc) {
    const ca = Math.cos(a), sa = Math.sin(a);
    const P = (x, y, z) => [cx + x * ca - z * sa, cy + y, cz + x * sa + z * ca];
    const W = w / 2, Dd = d / 2, rh = hh + d * .45;
    const c = [P(-W, 0, -Dd), P(W, 0, -Dd), P(W, 0, Dd), P(-W, 0, Dd), P(-W, hh, -Dd), P(W, hh, -Dd), P(W, hh, Dd), P(-W, hh, Dd), P(-W, rh, 0), P(W, rh, 0)];
    const tri = (a1, b1, c1, colr, shade) => { [a1, b1, c1].forEach(k => { pos.push(...c[k]); col.push(colr[0] * shade, colr[1] * shade, colr[2] * shade); }); };
    const quad = (a1, b1, c1, d1, colr, shade) => { tri(a1, b1, c1, colr, shade); tri(a1, c1, d1, colr, shade); };
    quad(0, 1, 5, 4, wc, .92); quad(2, 3, 7, 6, wc, .8); quad(1, 2, 6, 5, wc, 1); quad(3, 0, 4, 7, wc, .86);
    tri(4, 5, 9, wc, 1); tri(4, 9, 8, wc, 1); // Giebel kommen über das Dach, hier Füllung
    tri(0, 4, 8, wc, .9); // Platzhalter, wird vom Dach verdeckt
    quad(4, 5, 9, 8, rc, .95); quad(6, 7, 8, 9, rc, .75);
    tri(5, 6, 9, wc, .97); tri(7, 4, 8, wc, .83);
    const E = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7], [8, 9], [4, 8], [7, 8], [5, 9], [6, 9]];
    E.forEach(([p, q]) => edges.push(...c[p], ...c[q]));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  scene.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  const eg = new THREE.BufferGeometry(); eg.setAttribute("position", new THREE.Float32BufferAttribute(edges, 3));
  scene.add(new THREE.LineSegments(eg, new THREE.LineBasicMaterial({ color: 0x2b2622, transparent: true, opacity: .75 })));
}

/* ---------- Figuren mit Tusche-Rand ---------- */
function inked(geo, color, scale = 1.07) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color })));
  const o = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x2b2622, side: THREE.BackSide }));
  o.scale.setScalar(scale); g.add(o);
  return g;
}
function figure(look) {
  const f = new THREE.Group();
  const body = inked(new THREE.CapsuleGeometry(.085, .17, 4, 10), look.coat); body.position.y = .2; f.add(body);
  const legs = inked(new THREE.CapsuleGeometry(.05, .1, 3, 8), 0x3b3a44); legs.position.y = .08; f.add(legs);
  const head = inked(new THREE.SphereGeometry(.075, 14, 10), 0xc99a74); head.position.y = .4; f.add(head);
  const hat = inked(new THREE.SphereGeometry(.078, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), look.hat); hat.position.y = .41; f.add(hat);
  return f;
}
function canoe() {
  const shape = new THREE.SphereGeometry(.5, 18, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  shape.scale(.24, .16, .95);
  const c = inked(shape, 0xb0703a, 1.05); c.rotation.y = 0; return c;
}

/* ---------- Schilder, Beschriftungen als Sprites ---------- */
function textSprite(text, opt = {}) {
  const fs = opt.size || 64, font = `${opt.weight || 700} ${fs}px "AS Dehcho", cursive`;
  const tmp = document.createElement("canvas").getContext("2d"); tmp.font = font;
  const w = Math.ceil(tmp.measureText(text).width) + fs, h = Math.ceil(fs * 1.9);
  const tex = canvasTex(w, h, (g) => {
    if (opt.bg) { g.fillStyle = opt.bg; const r = 10; g.beginPath(); g.roundRect(4, 6, w - 8, h - 12, r); g.fill(); g.strokeStyle = "rgba(43,38,34,.85)"; g.lineWidth = 3; g.stroke(); }
    g.font = font; g.textAlign = "center"; g.textBaseline = "middle";
    if (opt.halo) { g.lineWidth = fs * .18; g.strokeStyle = opt.halo; g.lineJoin = "round"; g.strokeText(text, w / 2, h / 2 + fs * .05); }
    g.fillStyle = opt.color || "#2b2622"; g.fillText(text, w / 2, h / 2 + fs * .05);
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: opt.fog !== false, depthTest: opt.depthTest !== false }));
  const k = (opt.world || 1) / h; sp.scale.set(w * k, h * k, 1); sp.renderOrder = 5;
  return sp;
}
function flagSprite(n, found) {
  const tex = canvasTex(128, 128, (g) => {
    g.fillStyle = found ? "rgba(242,212,58,.6)" : "rgba(242,212,58,.95)";
    g.beginPath(); for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2, r = 50 * (.85 + .25 * vnoise(Math.cos(a) * 1.5 + n, Math.sin(a) * 1.5 + n * 2));
      i ? g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r * .9) : g.moveTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r * .9); } g.closePath(); g.fill();
    g.strokeStyle = "rgba(150,92,40,.95)"; g.lineWidth = 4; g.beginPath(); g.ellipse(64, 64, 36, 34, -.2, 0, Math.PI * 2); g.stroke();
    g.fillStyle = "#2b2622"; g.font = '700 50px "AS Dehcho"'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(found ? "✓" : String(n), 64, 68);
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(.8, .8, 1); sp.renderOrder = 6; return sp;
}

const stations = [];   // {p, group, flag, written}
const persons = [];    // {p, group, bubble}
function buildStations() {
  C.places.forEach(p => {
    const g = new THREE.Group(); const h = Math.max(0, hAt(p.x, p.y));
    g.position.copy(toV(p.x, p.y, h));
    const post = new THREE.Mesh(new THREE.CylinderGeometry(.018, .025, 1.2, 6), new THREE.MeshBasicMaterial({ color: 0x2b2622 })); post.position.y = .6; g.add(post);
    const ring = new THREE.Mesh(new THREE.RingGeometry(.55, .62, 32), new THREE.MeshBasicMaterial({ color: 0xf2d43a, transparent: true, opacity: .8, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = .03; g.add(ring);
    const flag = flagSprite(p.id, !!state.found[p.id]); flag.position.y = 1.45; g.add(flag);
    const name = textSprite(p.label, { world: .34, halo: "rgba(251,247,238,.9)" }); name.position.y = 1.98; g.add(name);
    scene.add(g);
    const s = { p, group: g, flag, name, written: null, ring };
    stations.push(s); refreshStation(s);
  });
}
function refreshStation(s) {
  const found = state.found[s.p.id];
  s.group.remove(s.flag); s.flag = flagSprite(s.p.id, !!found); s.flag.position.y = 1.45; s.group.add(s.flag);
  if (s.written) { s.group.remove(s.written); s.written = null; }
  if (found) { s.written = textSprite(approvedWord(s.p) || found.written, { world: .55, bg: "rgba(242,212,58,.9)" }); s.written.position.y = 2.55; s.group.add(s.written); }
}
function buildPeople() {
  C.people.forEach(p => {
    const g = figure(p.look); const h = Math.max(0, hAt(p.x, p.y)); g.position.copy(toV(p.x, p.y, h));
    const name = textSprite(p.label, { world: .26, halo: "rgba(251,247,238,.9)" }); name.position.y = .78; g.add(name);
    const bubble = textSprite("!", { world: .42, bg: "rgba(251,247,238,.95)" }); bubble.position.y = 1.12; g.add(bubble);
    // ein kleines Zelt daneben
    const tent = inked(new THREE.ConeGeometry(.32, .45, 4), 0xe9dfc8, 1.04); tent.position.set(.55, .22, .2); tent.rotation.y = .5; g.add(tent);
    scene.add(g); persons.push({ p, group: g, bubble, name });
  });
}
function buildLabels() {
  C.placeNames.forEach(n => {
    const text = n.text || "Dene name · to come";
    const sp = textSprite(text, { world: n.text ? 3.2 : 1.6, color: n.text ? (n.id.startsWith("dehcho") ? "#1f4c48" : "#2b2622") : "#b0703a", halo: "rgba(246,239,224,.75)", fog: false });
    const h = Math.max(0, hAt(n.x, n.y)); sp.position.copy(toV(n.x, n.y, h + (n.text ? 3.2 : 2.2))); scene.add(sp);
  });
}

/* ======================= Spielfigur und Kamera ======================= */
const player = new THREE.Group();
let walker, boat;
const P = { x: 0, y: 0, face: 0, mode: "land", target: null };
const cam = { yaw: -2.3, pitch: .5, dist: 5.5 };
function buildPlayer() {
  walker = figure({ coat: "#f2d43a", hat: "#2f6f6a" }); player.add(walker);
  boat = new THREE.Group(); const c = canoe(); boat.add(c); const rider = figure({ coat: "#f2d43a", hat: "#2f6f6a" }); rider.scale.setScalar(.85); rider.position.y = -.02; boat.add(rider);
  const paddle = new THREE.Mesh(new THREE.BoxGeometry(.02, .02, .5), new THREE.MeshBasicMaterial({ color: 0x2b2622 })); paddle.position.set(.05, .18, .1); paddle.rotation.x = .9; boat.add(paddle); boat.userData.paddle = paddle;
  boat.visible = false; player.add(boat);
  scene.add(player);
  const start = C.people.find(p => p.id === "elder") || { x: 0, y: 0 };
  // ein Stück neben der älteren Person, an Land
  P.x = start.x; P.y = start.y;
  if (state.pos) { P.x = state.pos[0]; P.y = state.pos[1]; }
  else { // nächstes trockenes Stück Land neben der älteren Person
    for (let r = 40; r < 800; r += 20) { let ok = false;
      for (let a = 0; a < 6.28; a += .3) { const x = start.x + Math.cos(a) * r, y = start.y + Math.sin(a) * r; if (hAt(x, y) > .7) { P.x = x; P.y = y; ok = true; break; } }
      if (ok) break; } }
  P.face = Math.atan2(start.x - P.x, start.y - P.y); cam.yaw = P.face + Math.PI;
}
const keys = new Set();
let uiBusy = () => $("#card").classList.contains("open") || !!document.querySelector(".sheet.open") || $("#mini").classList.contains("big");
const clock = new THREE.Clock();
let stickVec = null;
function update(dt) {
  // Eingabe
  let ix = 0, iz = 0;
  if (!uiBusy()) {
    if (keys.has("w") || keys.has("arrowup")) iz -= 1;
    if (keys.has("s") || keys.has("arrowdown")) iz += 1;
    if (keys.has("a") || keys.has("arrowleft")) ix -= 1;
    if (keys.has("d") || keys.has("arrowright")) ix += 1;
    if (stickVec) { ix += stickVec.x; iz += stickVec.y; }
  }
  const fast = keys.has("shift") ? 2.4 : 1;
  const onWater = isWaterAt(P.x, P.y);
  P.mode = onWater ? "water" : "land";
  const speed = (onWater ? 48 : 38) * fast; // Meter pro Sekunde (stilisiert)
  let mvx = 0, mvy = 0;
  if (ix || iz) {
    P.target = null;
    const len = Math.hypot(ix, iz); ix /= Math.max(1, len); iz /= Math.max(1, len);
    const fwdX = -Math.sin(cam.yaw), fwdY = -Math.cos(cam.yaw), rgtX = Math.cos(cam.yaw), rgtY = -Math.sin(cam.yaw);
    mvx = (fwdX * -iz + rgtX * ix) * speed * dt; mvy = (fwdY * -iz + rgtY * ix) * speed * dt;
  } else if (P.target) {
    const dx = P.target[0] - P.x, dy = P.target[1] - P.y, d = Math.hypot(dx, dy);
    if (d < 6) P.target = null; else { const st = Math.min(d, speed * dt); mvx = dx / d * st; mvy = dy / d * st; }
  }
  if (mvx || mvy) {
    const nx = Math.max(BX0 + 50, Math.min(BX1 - 50, P.x + mvx)), ny = Math.max(BY0 + 50, Math.min(BY1 - 50, P.y + mvy));
    P.x = nx; P.y = ny;
    const want = Math.atan2(mvx, mvy);
    let dA = want - P.face; while (dA > Math.PI) dA -= Math.PI * 2; while (dA < -Math.PI) dA += Math.PI * 2; P.face += dA * Math.min(1, dt * 10);
    if (!onWater) walker.position.y = Math.abs(Math.sin(clock.elapsedTime * 11)) * .03;
    if (boat.userData.paddle) boat.userData.paddle.rotation.z = Math.sin(clock.elapsedTime * 5) * .7;
  } else walker.position.y = 0;
  walker.visible = !onWater; boat.visible = onWater;
  const gy = onWater ? 0.02 + Math.sin(clock.elapsedTime * 2) * .01 : hAt(P.x, P.y);
  player.position.set(P.x / U, gy, P.y / U); player.rotation.y = P.face;

  // Kamera folgt
  const tx = P.x / U, tz = P.y / U, ty = gy + .3;
  const cx = tx + Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist, cz = tz + Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist;
  let cy = ty + Math.sin(cam.pitch) * cam.dist;
  cy = Math.max(cy, hAt(cx * U, cz * U) + .35, .3);
  camera.position.lerp(new THREE.Vector3(cx, cy, cz), Math.min(1, dt * 8));
  camera.lookAt(tx, ty, tz);
  waterUniforms.uTime.value = clock.elapsedTime;

  // Personen schauen zur Figur
  persons.forEach(o => { const dx = P.x - o.p.x, dy = P.y - o.p.y; o.group.rotation.y = Math.atan2(dx, dy); o.bubble.visible = questFor(o.p.id) !== "done"; });
  stations.forEach(s => { s.ring.rotation.z += dt * .4; });
  proximity();
}

/* ======================= Nähe, Ankommen, Banner ======================= */
let near = null, bannerT = 0;
function banner(a, b) { const el = $("#banner"); el.querySelector(".b1").textContent = a; el.querySelector(".b2").textContent = b || "";
  el.classList.remove("show"); void el.offsetWidth; el.classList.add("show"); clearTimeout(bannerT); bannerT = setTimeout(() => el.classList.remove("show"), 3200); }
function proximity() {
  let best = null, bd = 1e9;
  stations.forEach(s => { const d = Math.hypot(s.p.x - P.x, s.p.y - P.y); if (d < bd) { bd = d; best = { kind: "place", o: s }; } });
  persons.forEach(o => { const d = Math.hypot(o.p.x - P.x, o.p.y - P.y); if (d < bd) { bd = d; best = { kind: "person", o }; } });
  const R0 = 32;
  const now = bd < R0 ? best : null;
  const id = now ? now.kind + (now.kind === "place" ? now.o.p.id : now.o.p.id) : null;
  const prevId = near ? near.kind + (near.kind === "place" ? near.o.p.id : near.o.p.id) : null;
  if (id !== prevId) {
    near = now;
    const pr = $("#prompt");
    if (near) {
      if (near.kind === "place") {
        const p = near.o.p, f = state.found[p.id];
        banner(p.label, f ? "here again · your writing is in the journal" : "a word lives here · listen, then write it");
        pr.textContent = f ? "Write again (E)" : "Listen & write (E)";
        if (!f && !state.seen[p.id]) { state.seen[p.id] = 1; save(); setTimeout(() => { if (near && near.o === now.o) openPlace(p); }, 650); }
      } else {
        const q = questFor(near.o.p.id);
        banner(near.o.p.label, q === "done" ? "thanks you again" : "has a request");
        pr.textContent = "Talk (E)";
        if (q === "none" || q === "ready") setTimeout(() => { if (near && near.o === now.o) openPerson(near.o.p); }, 500);
      }
      pr.style.display = "block";
    } else pr.style.display = "none";
  }
}
function interact() { if (!near) return; if (near.kind === "place") openPlace(near.o.p); else openPerson(near.o.p); }
$("#prompt").onclick = interact;

/* ======================= Aufträge ======================= */
const quests = C.quests;
const placeById = id => C.places.find(p => p.id === id);
function questProgress(q) {
  if (q.type === "collect") return C.places.filter(p => p.tags.includes(q.tag) && state.found[p.id]).length;
  if (q.type === "visit") return state.found[q.place] ? 1 : 0;
  return 0;
}
const questNeed = q => q.type === "collect" ? q.n : 1;
function questFor(personId) {
  const q = quests.find(x => x.giver === personId); if (!q) return "done";
  const st = state.quests[q.id] || "none";
  if (st === "open" && questProgress(q) >= questNeed(q)) return "ready";
  return st;
}
function renderQuests() {
  const open = quests.filter(q => state.quests[q.id]);
  const el = $("#quests");
  if (!open.length) { el.style.display = "none"; return; }
  el.innerHTML = `<b>Requests</b>` + open.map(q => {
    const done = state.quests[q.id] === "done", n = Math.min(questProgress(q), questNeed(q)), need = questNeed(q);
    const giver = C.people.find(p => p.id === q.giver);
    return `<div class="q ${done ? "done" : ""}">${esc(q.progress)}<br><span class="dots">${"●".repeat(n)}${"○".repeat(need - n)}</span>
      ${!done && n >= need ? ` <small>→ back to ${esc(giver.label.toLowerCase())}</small>` : ""}</div>`;
  }).join("");
  el.style.display = "block";
}

/* ======================= Karte einer Station / Person ======================= */
const card = $("#card");
let typing = "", active = null;
function openPlace(p) {
  active = p; typing = "";
  const appr = approvedWord(p), c = state.curator[p.id], goal = target(p);
  card.innerHTML = `
    <button class="close" aria-label="Close">×</button>
    <div class="kicker">A word lives here · ${p.tags.join(" · ")}</div>
    <h2 class="place" id="cPlace">${esc(p.label)}</h2>
    <div class="wordbox">
      ${appr ? `<div class="w">${esc(appr)}</div><div class="meta">Approved by the curator${c.speaker ? " · spoken by " + esc(c.speaker) : ""}${c.dialect ? " · " + esc(c.dialect) : ""}</div>`
             : `<div class="w placeholder">Word ${p.id}</div><div class="meta">The word for this place will come from the community.</div>`}
    </div>
    <div class="listen"><button class="play" aria-label="Listen">▶</button><small>Listen first.<br>Recording to come, spoken by an Elder.</small></div>
    <div class="focus"><div class="glyph">${goal}</div><p><b>${esc(p.what)}.</b> ${esc(p.teach)}</p><span class="draft">Draft text · to be checked by the language team</span></div>
    <div class="write">
      <label for="slate">Now you write it: the letter you will meet in this word</label>
      <div class="slate" id="slate" tabindex="0" role="textbox" aria-label="Your writing"></div>
      <div class="feedback" id="fb" aria-live="polite"></div>
      <div class="kbd" id="kbd"></div>
      <div class="hint">On a keyboard: type the vowel, then <kbd>[</kbd> nasal hook, <kbd>]</kbd> high tone. <kbd>\\</kbd> ł, <kbd>=</kbd> glottal stop, <kbd>i</kbd> gives ı.</div>
    </div>`;
  card.classList.add("open"); keys.clear();
  card.querySelector(".close").onclick = closeCard;
  const play = card.querySelector(".play");
  play.onclick = () => { chime(); play.classList.remove("on"); void play.offsetWidth; play.classList.add("on"); };
  buildKbd(); renderSlate();
  if (state.found[p.id]) { typing = state.found[p.id].written; renderSlate(); setFb({ ok: true, msg: "Already in your journal. You can write it again." }); }
}
function openPerson(person) {
  active = null; keys.clear();
  const q = quests.find(x => x.giver === person.id), st = questFor(person.id);
  let body = "";
  if (!q) body = `<p class="say">…</p>`;
  else if (st === "none") body = `<p class="say">“${esc(q.ask)}”</p><p class="hint">The request will be spoken in Dene Zhatıé, with English help at first. This English text is a placeholder.</p><button class="btn primary" id="accept">I’ll do it</button>`;
  else if (st === "open") body = `<p class="say">“${esc(q.progress)}: you have ${Math.min(questProgress(q), questNeed(q))} of ${questNeed(q)}.”</p>`;
  else if (st === "ready") body = `<p class="say">You bring what was asked. ${esc(person.label)} reads your writing out loud.</p>
      <div class="wordbox"><div class="w placeholder">Thank you · in Dene Zhatıé</div><div class="meta">The words of thanks will come from the community.</div></div><button class="btn primary" id="deliver">Give it</button>`;
  else body = `<p class="say">The request is done and in your journal.</p>`;
  card.innerHTML = `<button class="close" aria-label="Close">×</button><div class="kicker">A request</div><h2 class="place" id="cPlace">${esc(person.label)}</h2>
    <div style="font-size:11.5px;color:var(--muted)">Name and voice will come from the community.</div>${body}`;
  card.classList.add("open");
  card.querySelector(".close").onclick = closeCard;
  const a = card.querySelector("#accept"); if (a) a.onclick = () => { state.quests[q.id] = "open"; save(); renderQuests(); closeCard(); toast("Request noted"); };
  const d = card.querySelector("#deliver"); if (d) d.onclick = () => { state.quests[q.id] = "done"; save(); renderQuests(); openPerson(person); toast("Request done ✓"); };
}
function closeCard() { card.classList.remove("open"); active = null; }

/* ---------- Schreiben ---------- */
const VOWELS = "aeıiouAEIOU", NASAL = "̨", HIGH = "́";
function toggleMark(str, mark) {
  const d = str.normalize("NFD"); let i = d.length - 1; while (i >= 0 && /[̀-ͯ]/.test(d[i])) i--;
  if (i < 0 || !VOWELS.includes(d[i])) return { str, ok: false };
  const base = d[i] === "i" ? "ı" : d[i]; const marks = d.slice(i + 1);
  let nas = marks.includes(NASAL), hi = marks.includes(HIGH); if (mark === NASAL) nas = !nas; else hi = !hi;
  return { str: (d.slice(0, i) + base + (nas ? NASAL : "") + (hi ? HIGH : "")).normalize("NFC"), ok: true };
}
const describe = ch => { const d = ch.normalize("NFD"); return { base: d.replace(/[̀-ͯ]/g, ""), nas: d.includes(NASAL), hi: d.includes(HIGH) }; };
function feedbackFor(input, goal) {
  const a = input.normalize("NFC"), b = goal.normalize("NFC");
  if (a === b) return { ok: true, msg: "Yes! That’s it." };
  if (!a) return { ok: false, msg: "Write the letter first, with the keys below." };
  const A = describe(a), B = describe(b);
  if (A.base === B.base) {
    if (B.nas && !A.nas) return { ok: false, msg: "Almost. The nasal hook is missing under the vowel." };
    if (!B.nas && A.nas) return { ok: false, msg: "Almost. This one has no nasal hook." };
    if (B.hi && !A.hi) return { ok: false, msg: "Almost. The high tone mark is missing." };
    if (!B.hi && A.hi) return { ok: false, msg: "Almost. This one has no high tone mark." };
  }
  if (A.base.length > B.base.length && A.base.includes(B.base)) return { ok: false, msg: "Close. There is something extra. Try just the one letter." };
  if ("ɂʔ".includes(B.base) && "ɂʔ".includes(A.base)) return { ok: false, msg: "That is the other glottal stop. The curator chose a different one." };
  return { ok: false, msg: "Not quite yet. Listen again and look at the letter above." };
}
function renderSlate() { const el = $("#slate"); if (!el) return; el.innerHTML = typing ? esc(typing) + '<span class="caret"></span>' : '<span class="ph">Tap the keys below</span><span class="caret"></span>'; }
function setFb(r) { const fb = $("#fb"); fb.textContent = r.msg; fb.className = "feedback " + (r.ok ? "ok" : "try"); }
function buildKbd() {
  const keysDef = [["a", "a"], ["e", "e"], ["ı", "ı"], ["o", "o"], ["u", "u"],
    ["nas", "˛<small>nasal</small>", "mod"], ["high", "´<small>high tone</small>", "mod"], ["ł", "ł"], [G(), G()], ["ʼ", "ʼ"],
    ["back", "⌫<small>delete</small>", "wide"], ["check", "Check ✓", "go wide"], ["clear", "✕<small>clear</small>"]];
  const k = $("#kbd"); k.innerHTML = keysDef.map(([v, l, c]) => `<button type="button" data-k="${v}" class="${c || ""}" aria-label="${v}">${l}</button>`).join("");
  k.querySelectorAll("button").forEach(b => b.addEventListener("click", () => press(b.dataset.k)));
}
function press(k) {
  if (!active) return;
  if (k === "nas" || k === "high") { const r = toggleMark(typing, k === "nas" ? NASAL : HIGH); if (!r.ok) { setFb({ ok: false, msg: "Marks go on a vowel: a, e, ı, o, u. Type the vowel first." }); return; } typing = r.str; }
  else if (k === "back") { const d = typing.normalize("NFD"); let i = d.length - 1; while (i > 0 && /[̀-ͯ]/.test(d[i])) i--; typing = d.slice(0, Math.max(0, i)).normalize("NFC"); }
  else if (k === "clear") typing = "";
  else if (k === "check") return check();
  else { if (typing.normalize("NFD").replace(/[̀-ͯ]/g, "").length >= 12) return; typing = (typing + k).normalize("NFC"); }
  $("#fb").textContent = ""; renderSlate();
}
function check() {
  const p = active, r = feedbackFor(typing, target(p)); setFb(r); if (!r.ok) return;
  const first = !state.found[p.id];
  state.found[p.id] = { written: typing.normalize("NFC"), at: new Date().toISOString() }; save();
  refreshStation(stations.find(s => s.p.id === p.id)); updateUI();
  if (first) { toast(`Written into your journal: ${typing}`); setTimeout(closeCard, 1300);
    quests.forEach(q => { if (state.quests[q.id] === "open" && questProgress(q) >= questNeed(q)) setTimeout(() => toast(`${q.progress}: done. Go back.`), 2200); }); }
}

/* ---------- Ton-Platzhalter ---------- */
let AC = null;
function chime() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); const t = AC.currentTime;
  [523.25, 659.25, 783.99].forEach((f, i) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = "sine"; o.frequency.value = f;
    g.gain.setValueAtTime(0, t + i * .12); g.gain.linearRampToValueAtTime(.08, t + i * .12 + .02); g.gain.exponentialRampToValueAtTime(.0001, t + i * .12 + .9);
    o.connect(g).connect(AC.destination); o.start(t + i * .12); o.stop(t + i * .12 + 1); }); } catch (e) {} }

/* ======================= Journal, Kuratorin, Karte ======================= */
function updateUI() { $("#nJournal").textContent = Object.keys(state.found).length; renderQuests(); }
function renderJournal() {
  $("#journalGrid").innerHTML = C.places.map(p => {
    const f = state.found[p.id];
    if (!f) return `<div class="entry empty"><div class="num">${p.id}</div><div class="t">?</div><div class="ph">Not found yet. Somewhere near the ${p.tags.includes("water") ? "water" : "trees"}.</div></div>`;
    const appr = approvedWord(p);
    return `<div class="entry"><div class="num">${p.id} · ${esc(p.label)}</div><div class="t">${appr ? esc(appr) : "Word " + p.id}</div>
      <div class="written">${esc(f.written)}</div><div class="ph">${appr ? "" : "Word and recording to come. "}You wrote: ${esc(p.what.toLowerCase())}.</div></div>`;
  }).join("") + quests.filter(q => state.quests[q.id] === "done").map(q => `<div class="entry"><div class="num">Request</div><div class="t">${esc(q.progress)}</div><div class="written">✓</div></div>`).join("");
}
function renderCurator() {
  const t = $("#curTable");
  t.innerHTML = `<tr><th>Place</th><th>Word</th><th>Recording</th><th>Speaker</th><th>Dialect</th><th>Notes</th><th>Approved</th></tr>` +
    C.places.map(p => { const c = cur(p.id); return `<tr data-id="${p.id}">
      <td><b>${p.id}</b> ${esc(p.label)}<br><small style="color:var(--muted)">${esc(p.tags.join(", "))} · letter <span class="hand" style="font-weight:700;font-size:16px">${target(p)}</span></small></td>
      <td><input type="text" class="dz" data-f="word" value="${esc(c.word)}" placeholder="Word ${p.id}" lang="den"></td>
      <td><small style="color:var(--muted)">none yet</small></td>
      <td><input type="text" data-f="speaker" value="${esc(c.speaker)}" placeholder="Name, with consent"></td>
      <td><input type="text" data-f="dialect" value="${esc(c.dialect)}" placeholder="e.g. Łı́ı́dlı̨ı̨ Kų́ę́"></td>
      <td><input type="text" data-f="notes" value="${esc(c.notes)}"></td>
      <td style="text-align:center"><input type="checkbox" data-f="approved" ${c.approved ? "checked" : ""} aria-label="Approved"></td></tr>`; }).join("");
  t.querySelectorAll("input").forEach(inp => inp.addEventListener(inp.type === "checkbox" ? "change" : "input", () => {
    const id = +inp.closest("tr").dataset.id, c = cur(id);
    c[inp.dataset.f] = inp.type === "checkbox" ? inp.checked : inp.value.normalize("NFC"); save();
    refreshStation(stations.find(s => s.p.id === id));
  }));
  document.querySelectorAll("input[name=glottal]").forEach(r => { r.checked = r.value === G(); r.onchange = () => { state.glottal = r.value; save(); renderCurator(); }; });
}
function openSheet(id) { closeCard(); closeMap(); if (id === "sJournal") renderJournal(); if (id === "sCurator") renderCurator(); $("#" + id).classList.add("open"); keys.clear(); }
function closeSheets() { document.querySelectorAll(".sheet.open").forEach(s => s.classList.remove("open")); }
$("#bJournal").onclick = () => openSheet("sJournal");
$("#bCurator").onclick = () => openSheet("sCurator");
$("#bAbout").onclick = () => openSheet("sAbout");
document.querySelectorAll(".sheet").forEach(s => s.addEventListener("click", e => { if (e.target === s || e.target.hasAttribute("data-close")) closeSheets(); }));
$("#bExport").onclick = () => {
  const data = { exported: new Date().toISOString(), note: "Word Map prototype · curator data from this device", glottal: G(),
    places: C.places.map(p => ({ id: p.id, place: p.label, tags: p.tags, letter: target(p), ...cur(p.id) })) };
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  a.download = "word-map-curator.json"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$("#bReset").onclick = () => { if (!confirm("Reset your found words, requests and position on this device? Curator entries stay.")) return;
  state.found = {}; state.quests = {}; state.seen = {}; delete state.pos; save(); location.reload(); };
let tt = 0; function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.remove("show"); void t.offsetWidth; t.classList.add("show"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("show"), 2800); }

// Karte (klein und groß)
const mini = $("#mini"), mc = mini.querySelector("canvas");
function drawMap() {
  const big = mini.classList.contains("big");
  const r = mc.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
  if (mc.width !== Math.round(r.width * dpr)) { mc.width = Math.round(r.width * dpr); mc.height = Math.round(r.height * dpr); }
  const g = mc.getContext("2d"), W = mc.width, Hh = mc.height;
  // Ausschnitt: klein um die Figur, groß alles
  const span = big ? Math.max((BX1 - BX0), (BY1 - BY0) * W / Hh) : 2600;
  const sx = W / span; const cx = big ? (BX0 + BX1) / 2 : P.x, cy = big ? (BY0 + BY1) / 2 : P.y;
  const X = mx => (mx - cx) * sx + W / 2, Y = my => (my - cy) * sx + Hh / 2;
  g.fillStyle = "#efe5cf"; g.fillRect(0, 0, W, Hh);
  g.drawImage(sheet.canvas, X(BX0), Y(BY0), (BX1 - BX0) * sx, (BY1 - BY0) * sx);
  C.places.forEach(p => { const f = state.found[p.id]; g.fillStyle = f ? "rgba(242,212,58,.6)" : "#f2d43a"; g.strokeStyle = "#2b2622"; g.lineWidth = 1.2 * dpr;
    g.beginPath(); g.arc(X(p.x), Y(p.y), (big ? 9 : 6) * dpr, 0, Math.PI * 2); g.fill(); g.stroke();
    if (big) { g.fillStyle = "#2b2622"; g.font = `700 ${12 * dpr}px "AS Dehcho"`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(f ? "✓" : p.id, X(p.x), Y(p.y) + 1);
      g.textAlign = "left"; g.fillText(p.label, X(p.x) + 12 * dpr, Y(p.y)); } });
  C.people.forEach(p => { g.fillStyle = "#b5432f"; g.beginPath(); g.arc(X(p.x), Y(p.y), (big ? 5 : 4) * dpr, 0, Math.PI * 2); g.fill(); });
  if (big) C.placeNames.forEach(n => { if (!n.text) return; g.font = `700 ${16 * dpr}px "AS Dehcho"`; g.fillStyle = "#1f4c48"; g.textAlign = "center"; g.fillText(n.text, X(n.x), Y(n.y)); });
  // Figur als Pfeil
  g.save(); g.translate(X(P.x), Y(P.y)); g.rotate(-P.face + Math.PI);
  g.fillStyle = "#b5432f"; g.strokeStyle = "#2b2622"; g.lineWidth = 1.5 * dpr; const a = (big ? 10 : 8) * dpr;
  g.beginPath(); g.moveTo(0, -a); g.lineTo(a * .7, a * .8); g.lineTo(0, a * .4); g.lineTo(-a * .7, a * .8); g.closePath(); g.fill(); g.stroke(); g.restore();
}
function toggleMap() { mini.classList.toggle("big"); drawMap(); }
function closeMap() { mini.classList.remove("big"); }
mini.addEventListener("click", e => {
  if (mini.classList.contains("big")) { // auf der großen Karte hinlaufen
    const r = mc.getBoundingClientRect(), W = r.width, Hh = r.height, span = Math.max((BX1 - BX0), (BY1 - BY0) * W / Hh), sx = W / span;
    const mx = (e.clientX - r.left - W / 2) / sx + (BX0 + BX1) / 2, my = (e.clientY - r.top - Hh / 2) / sx + (BY0 + BY1) / 2;
    if (mx > BX0 && mx < BX1 && my > BY0 && my < BY1) { P.target = [mx, my]; toast("Walking there …"); }
    closeMap();
  } else toggleMap();
});
$("#bMap").onclick = toggleMap;

/* ======================= Eingabe ======================= */
addEventListener("keydown", e => {
  if (document.querySelector(".sheet.open")) { if (e.key === "Escape") closeSheets(); return; }
  if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
  if (active) { // Schreiben
    if (e.key === "Escape") { closeCard(); return; }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const map = { "[": "nas", "]": "high", "\\": "ł", "=": G(), "Backspace": "back", "Enter": "check", "'": "ʼ" };
    let k = map[e.key]; if (!k && /^[a-zA-Z]$/.test(e.key)) k = e.key === "i" ? "ı" : e.key;
    if (!k && "ąęįǫųáéíóúłɂʔı".includes(e.key)) k = e.key;
    if (k) { e.preventDefault(); press(k); }
    return;
  }
  if (e.key === "Escape") { closeCard(); closeMap(); return; }
  const k = e.key.toLowerCase();
  if (k === "e" || k === "enter") { interact(); return; }
  if (k === "m") { toggleMap(); return; }
  keys.add(k); if (k.startsWith("arrow")) e.preventDefault();
});
addEventListener("keyup", e => keys.delete(e.key.toLowerCase()));
addEventListener("blur", () => keys.clear());

const ptrs = new Map(); let downAt = null, moved = 0, pinch = null, stickId = null;
const isCoarse = matchMedia("(pointer:coarse)").matches;
canvas.addEventListener("pointerdown", e => {
  canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 1) { downAt = { x: e.clientX, y: e.clientY, t: performance.now() }; moved = 0; }
  if (isCoarse && e.clientX < innerWidth * .4 && e.clientY > innerHeight * .35 && stickId === null && ptrs.size === 1) {
    stickId = e.pointerId; const st = $("#stick"); st.style.left = (e.clientX - 55) + "px"; st.style.top = (e.clientY - 55) + "px"; st.style.bottom = "auto"; st.style.display = "block";
    st.dataset.cx = e.clientX; st.dataset.cy = e.clientY; stickVec = { x: 0, y: 0 };
  }
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), dist: cam.dist }; }
  canvas.classList.add("dragging");
});
canvas.addEventListener("pointermove", e => {
  if (!ptrs.has(e.pointerId)) return;
  const prev = ptrs.get(e.pointerId), now = { x: e.clientX, y: e.clientY }; ptrs.set(e.pointerId, now);
  moved += Math.abs(now.x - prev.x) + Math.abs(now.y - prev.y);
  if (e.pointerId === stickId) {
    const st = $("#stick"), dx = e.clientX - st.dataset.cx, dy = e.clientY - st.dataset.cy, L = Math.min(45, Math.hypot(dx, dy)), a = Math.atan2(dy, dx);
    st.querySelector("i").style.transform = `translate(${Math.cos(a) * L}px,${Math.sin(a) * L}px)`;
    stickVec = { x: Math.cos(a) * L / 45, y: Math.sin(a) * L / 45 }; return;
  }
  if (ptrs.size === 2 && pinch) { const [a, b] = [...ptrs.values()]; cam.dist = Math.max(1.6, Math.min(60, pinch.dist * pinch.d / Math.hypot(a.x - b.x, a.y - b.y))); return; }
  cam.yaw -= (now.x - prev.x) * .006; cam.pitch = Math.max(.12, Math.min(1.35, cam.pitch + (now.y - prev.y) * .004));
});
function endPtr(e) {
  if (!ptrs.has(e.pointerId)) return; ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null;
  if (e.pointerId === stickId) { stickId = null; stickVec = null; $("#stick").style.display = "none"; $("#stick i").style.transform = ""; return; }
  if (ptrs.size === 0) { canvas.classList.remove("dragging");
    if (moved < 8 && downAt && performance.now() - downAt.t < 500) clickAt(e.clientX, e.clientY); }
}
canvas.addEventListener("pointerup", endPtr); canvas.addEventListener("pointercancel", endPtr);
canvas.addEventListener("wheel", e => { e.preventDefault(); cam.dist = Math.max(1.6, Math.min(60, cam.dist * Math.exp(e.deltaY * .0012))); }, { passive: false });
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let ground = null;
function clickAt(x, y) {
  if (uiBusy()) return;
  ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  // Schilder und Menschen zuerst
  const objs = stations.map(s => s.flag).concat(persons.map(o => o.bubble));
  const hit = ray.intersectObjects(objs, false)[0];
  if (hit) { const s = stations.find(s => s.flag === hit.object); const o = persons.find(o => o.bubble === hit.object);
    if (s) P.target = [s.p.x, s.p.y + 10]; if (o) P.target = [o.p.x - 15, o.p.y]; return; }
  const g = ray.intersectObject(ground, false)[0];
  if (g) P.target = [g.point.x * U, g.point.z * U];
}

/* ======================= Start ======================= */
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  camera.fov = w < h ? 64 : 52; camera.updateProjectionMatrix(); }
addEventListener("resize", resize);
function grain() { const c = document.createElement("canvas"); c.width = c.height = 220; const g = c.getContext("2d"); const id = g.createImageData(220, 220); const R = rng(9);
  for (let i = 0; i < id.data.length; i += 4) { const v = 215 + R() * 40; id.data[i] = v; id.data[i + 1] = v - 5; id.data[i + 2] = v - 14; id.data[i + 3] = R() < .45 ? 28 : 0; }
  g.putImageData(id, 0, 0); $("#grain").style.backgroundImage = `url(${c.toDataURL()})`; }

(async function start() {
  try { await Promise.all([document.fonts.load('700 20px "AS Dehcho"'), document.fonts.load('400 20px "AS Dehcho"'), document.fonts.load('400 12px "Public Sans"')]); } catch (e) {}
  sheet = paintSheet(); buildHeights();
  C.people.forEach(p => snapToLand(p)); C.places.filter(p => !p.tags.includes("water")).forEach(p => snapToLand(p));
  ground = buildGround(); buildWater(); buildTrees(); buildHouses(); buildStations(); buildPeople(); buildLabels(); buildPlayer();
  grain(); resize(); updateUI();
  // Kamera sofort an die Figur setzen
  update(0.016); camera.position.set(P.x / U + Math.sin(cam.yaw) * cam.dist, hAt(P.x, P.y) + 2, P.y / U + Math.cos(cam.yaw) * cam.dist);
  $("#loading").remove();
  banner("Łı́ı́dlı̨ı̨ Kų́ę́", "where the rivers meet · find the yellow signs");
  let last = 0, saveT = 0;
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), .05);
    update(dt); renderer.render(scene, camera);
    if ((last += dt) > .25) { last = 0; drawMap(); }
    if ((saveT += dt) > 3) { saveT = 0; state.pos = [Math.round(P.x), Math.round(P.y)]; save(); }
  });
})();
window.__wm = { P, cam, hAt, stations, persons, state }; // zum Prüfen
