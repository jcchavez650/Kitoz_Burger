/* ============================================================================
   KITOZ BURGER — The pantry
   ----------------------------------------------------------------------------
   Every ingredient on the menu as a 3D layer. The bun has radius 1; everything
   else is measured against it. `make(kind, seed)` returns { object, h, r }:
   the mesh, how much height it takes in the stack, and how wide it sits.
   ========================================================================== */
import * as THREE from "../../vendor/three.js";
import { food, rgb } from "./material.js";

/* ---- Deterministic randomness and noise --------------------------------- */
function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const fract = (x) => x - Math.floor(x);
const hash = (x, y, z) => fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453);
function noise(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let fx = x - ix, fy = y - iy, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const m = (a, b, t) => a + (b - a) * t;
  const c = (dz) => m(m(hash(ix, iy, iz + dz), hash(ix + 1, iy, iz + dz), fx), m(hash(ix, iy + 1, iz + dz), hash(ix + 1, iy + 1, iz + dz), fx), fy);
  return m(c(0), c(1), fz) * 2 - 1;
}
const fbm = (x, y, z) => noise(x, y, z) * 0.6 + noise(x * 2.1 + 5, y * 2.1, z * 2.1) * 0.28 + noise(x * 4.3, y * 4.3 + 7, z * 4.3) * 0.12;
/** Noise around a circle, so an outline closes on itself. */
const loop = (t, f, s) => fbm(Math.cos(t) * f + s * 3.7, Math.sin(t) * f - s * 1.3, s * 9.1);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2;

/* ---- Geometry builders --------------------------------------------------- */
function finish(pos, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Closed disc. `at(u, t, side)` maps radius fraction u and angle t to a point. */
function slab(at, nr = 30, ns = 128) {
  const pos = [], idx = [];
  const push = (p) => { pos.push(p[0], p[1], p[2]); return pos.length / 3 - 1; };
  const topC = push(at(0, 0, 1)), top = [], bot = [];
  // Rings bunch up toward the rim, where the curvature is
  const U = (i) => 1 - Math.pow(1 - i / nr, 1.7);
  for (let i = 1; i <= nr; i++) { const r = []; for (let j = 0; j < ns; j++) r.push(push(at(U(i), (j / ns) * TAU, 1))); top.push(r); }
  for (let i = 1; i < nr; i++) { const r = []; for (let j = 0; j < ns; j++) r.push(push(at(U(i), (j / ns) * TAU, -1))); bot.push(r); }
  bot.push(top[nr - 1]);
  const botC = push(at(0, 0, -1));
  for (let j = 0; j < ns; j++) {
    const k = (j + 1) % ns;
    idx.push(topC, top[0][k], top[0][j], botC, bot[0][j], bot[0][k]);
    for (let i = 0; i < nr - 1; i++) {
      idx.push(top[i][j], top[i][k], top[i + 1][j], top[i][k], top[i + 1][k], top[i + 1][j]);
      idx.push(bot[i][j], bot[i + 1][j], bot[i][k], bot[i][k], bot[i + 1][j], bot[i + 1][k]);
    }
  }
  return finish(pos, idx);
}

/** Disc with a hole: a rounded cross-section swept around the circle. */
function ring(rIn, rOut, h, wobble = () => 0, ns = 96, nc = 20) {
  const pos = [], idx = [], mid = (rIn + rOut) / 2, w = (rOut - rIn) / 2;
  for (let j = 0; j < ns; j++) {
    const t = (j / ns) * TAU;
    for (let i = 0; i < nc; i++) {
      const a = (i / nc) * TAU, c = Math.cos(a), s = Math.sin(a), e = 0.42;
      const x = Math.sign(c) * Math.pow(Math.abs(c), e), y = Math.sign(s) * Math.pow(Math.abs(s), e);
      const r = mid + x * w + (x > 0 ? wobble(t) : 0);
      pos.push(Math.cos(t) * r, y * h * 0.5, Math.sin(t) * r);
    }
  }
  for (let j = 0; j < ns; j++) for (let i = 0; i < nc; i++) {
    const a = j * nc + i, b = j * nc + ((i + 1) % nc), c = ((j + 1) % ns) * nc + i, d = ((j + 1) % ns) * nc + ((i + 1) % nc);
    idx.push(a, b, c, b, d, c);
  }
  return finish(pos, idx);
}

/** Sweep an oval cross-section along a path. path(s) -> [x,y,z], size(s) -> [w,h]. */
function tube(path, size, ns = 40, nc = 12, twist = () => 0, round = 1) {
  const pos = [], idx = [];
  const P = [], up = new THREE.Vector3(0, 1, 0), T = new THREE.Vector3(), S = new THREE.Vector3(), N = new THREE.Vector3();
  for (let i = 0; i <= ns; i++) P.push(new THREE.Vector3(...path(i / ns)));
  for (let i = 0; i <= ns; i++) {
    T.subVectors(P[Math.min(ns, i + 1)], P[Math.max(0, i - 1)]).normalize();
    S.crossVectors(up, T).normalize(); N.crossVectors(T, S);
    const [w, h] = size(i / ns), tw = twist(i / ns);
    for (let j = 0; j < nc; j++) {
      const a = (j / nc) * TAU, c = Math.cos(a), d = Math.sin(a);
      const cx = Math.sign(c) * Math.pow(Math.abs(c), round) * w, cy = Math.sign(d) * Math.pow(Math.abs(d), round) * h;
      const x = cx * Math.cos(tw) - cy * Math.sin(tw), y = cx * Math.sin(tw) + cy * Math.cos(tw);
      pos.push(P[i].x + S.x * x + N.x * y, P[i].y + S.y * x + N.y * y, P[i].z + S.z * x + N.z * y);
    }
  }
  for (let i = 0; i < ns; i++) for (let j = 0; j < nc; j++) {
    const a = i * nc + j, b = i * nc + ((j + 1) % nc), c = a + nc, d = b + nc;
    idx.push(a, b, c, b, d, c);
  }
  const cap = (row, p, flip) => {
    const c = pos.length / 3; pos.push(p.x, p.y, p.z);
    for (let j = 0; j < nc; j++) { const a = row * nc + j, b = row * nc + ((j + 1) % nc); flip ? idx.push(c, a, b) : idx.push(c, b, a); }
  };
  cap(0, P[0], false); cap(ns, P[ns], true);
  return finish(pos, idx);
}

function merge(list) {
  const pos = [], nor = [], idx = [];
  for (const g of list) {
    const o = pos.length / 3, p = g.attributes.position.array, n = g.attributes.normal.array, ix = g.index.array;
    for (let i = 0; i < p.length; i++) { pos.push(p[i]); nor.push(n[i]); }
    for (let i = 0; i < ix.length; i++) idx.push(ix[i] + o);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}
const place = (g, x, y, z, ry = 0, rx = 0, rz = 0) =>
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, "YXZ")).setPosition(x, y, z));

/** Bend a flat sheet over the edge of whatever it lies on, like melted cheese. */
function drape(r, r0, maxAngle, rho = 0.07) {
  const s = r - r0;
  if (s <= 0) return [r, 0];
  const phi = Math.min(s / rho, maxAngle), rest = Math.max(0, s - rho * maxAngle);
  return [r0 + rho * Math.sin(phi) + rest * Math.cos(maxAngle), -(rho * (1 - Math.cos(phi)) + rest * Math.sin(maxAngle))];
}

/* ---- Materials ----------------------------------------------------------- */
const M = {
  bun: () => food({ name: "bun", clearcoat: 0.6, clearcoatRoughness: 0.3, sheen: 0.25, sheenColor: "#ffd9a0", sss: 0.1,
    height: `return .0045*fbm(p*vec3(9.,14.,9.))+.0016*vn(p*46.);`,
    color: `
      float dome=smoothstep(-.05,.42,p.y), m=fbm(p*3.1), pores=vn(p*46.);
      vec3 pale=${rgb("#f4c67c")}, gold=${rgb("#e0953a")}, deep=${rgb("#b05a18")};
      col=mix(pale,gold,smoothstep(.0,.55,dome+m*.35-.12));
      col=mix(col,deep,smoothstep(.55,1.15,dome+m*.55-.12)*.85);
      col*=.93+.1*pores; rough=.46+.12*m;
      if(n.y<-.75){ float r=length(p.xz); col=mix(${rgb("#f0cf92")},${rgb("#bf7a35")},smoothstep(.2,.95,fbm(p*4.)*.6+.45*r)); rough=.85; }` }),
  bunBase: () => food({ name: "bunBase", clearcoat: 0.15, clearcoatRoughness: 0.5, sss: 0.1,
    height: `return .005*fbm(p*vec3(9.,14.,9.))+.002*vn(p*46.);`,
    color: `
      float m=fbm(p*3.4), y=p.y;
      col=mix(${rgb("#c9802f")},${rgb("#f0bd70")},smoothstep(-.12,.07,y+m*.08-.04)); col*=.93+.1*vn(p*46.); rough=.6;
      if(n.y>.75){ float r=length(p.xz); col=mix(${rgb("#f0cf92")},${rgb("#bf7a35")},smoothstep(.2,.95,fbm(p*4.)*.6+.45*r)); rough=.85; }` }),
  seed: () => food({ name: "seed", sss: 0.12, height: "return 0.;",
    color: `col=mix(${rgb("#f6e3b8")},${rgb("#dcb072")},smoothstep(-.5,.9,p.z*18.)); rough=.5;` }),
  patty: () => food({ name: "patty", clearcoat: 0.5, clearcoatRoughness: 0.3, env: 1.1,
    height: `return .030*ridge(p*6.5)+.013*fbm(p*17.)+.004*vn(p*60.);`,
    color: `
      float c=ridge(p*6.5), f=fbm(p*15.), r=length(p.xz);
      vec3 crust=${rgb("#4a200d")}, meat=${rgb("#8a4a26")}, burnt=${rgb("#1f0c05")};
      col=mix(meat,crust,smoothstep(.28,.62,c)); col=mix(col,burnt,smoothstep(.52,.86,f+.12*c));
      col=mix(col,${rgb("#5f2a0e")},smoothstep(.98,1.12,r)*.6);
      rough=mix(.38,.8,smoothstep(.3,.7,f));` }),
  cheese: () => food({ name: "cheese", clearcoat: 0.22, clearcoatRoughness: 0.28, spec: 0.4, sss: 0.02,
    height: `return .004*fbm2(p*5.);`,
    color: `col=mix(${rgb("#fbac00")},${rgb("#f29200")},fbm(p*2.6)); rough=.42;` }),
  mozzarella: () => food({ name: "mozzarella", clearcoat: 0.45, clearcoatRoughness: 0.25, sss: 0.03,
    height: `return .012*fbm(p*6.);`,
    color: `float b=smoothstep(.56,.74,fbm(p*5.2)); col=mix(${rgb("#fff3d8")},${rgb("#d99a4a")},b*.75); rough=.36+.2*b;` }),
  costra: () => food({ name: "costra", clearcoat: 0.4, clearcoatRoughness: 0.35, sss: 0.1,
    height: `return .022*fbm(p*8.)+.006*vn(p*40.);`,
    color: `
      float r=length(p.xz), b=smoothstep(.40,.72,fbm(p*5.)+.32*smoothstep(.85,1.25,r));
      col=mix(${rgb("#ffe7b3")},${rgb("#c97a24")},b); col=mix(col,${rgb("#6e330d")},smoothstep(.62,.95,fbm(p*8.)+.30*smoothstep(.95,1.3,r)));
      rough=.38+.25*b;` }),
  ham: () => food({ name: "ham", clearcoat: 0.35, clearcoatRoughness: 0.4, sss: 0.05, doubleSide: true,
    height: `return .004*fbm(p*9.);`,
    color: `
      float r=length(p.xz), m=fbm(p*4.5);
      col=mix(${rgb("#f0a7a3")},${rgb("#d9787c")},smoothstep(.35,.7,m)); col=mix(col,${rgb("#a8492f")},smoothstep(.96,1.05,r+.05*m));
      col=mix(col,${rgb("#8c3a22")},smoothstep(.66,.8,vn(p*3.2+4.))*.5); rough=.45;` }),
  link: () => food({ name: "link", clearcoat: 0.8, clearcoatRoughness: 0.16, sss: 0.06,
    height: `return .005*fbm(p*9.);`,
    color: `
      float d=fract((p.x+p.z*.9)*2.6+.12*vn(p*7.)), g=smoothstep(.10,.03,abs(d-.5))*smoothstep(.01,.06,p.y);
      col=mix(${rgb("#b5341a")},${rgb("#db6331")},fbm(p*5.)); col=mix(col,${rgb("#7d1d0c")},smoothstep(.55,.75,vn(p*12.))*.35);
      col=mix(col,${rgb("#2a0d06")},g*.85); rough=.32+.3*g;` }),
  bacon: () => food({ name: "bacon", clearcoat: 0.6, clearcoatRoughness: 0.25, sss: 0.08,
    height: `return .012*fbm(p*vec3(5.,12.,16.));`,
    color: `
      float v=p.z+.05*sin(p.x*3.1)+.05*fbm(p*vec3(2.,6.,6.)), s=sin(v*34.)*.5+.5;
      vec3 lean=mix(${rgb("#8e2513")},${rgb("#5a1409")},fbm(p*9.)), fat=mix(${rgb("#f0bd86")},${rgb("#cf8443")},fbm(p*7.));
      col=mix(lean,fat,smoothstep(.50,.78,s)); rough=.36;` }),
  onions: () => food({ name: "onions", clearcoat: 0.6, clearcoatRoughness: 0.22, sss: 0.08,
    height: `return .003*fbm(p*20.);`,
    color: `float b=fbm(p*4.2); col=mix(${rgb("#f3cf8d")},${rgb("#c17a2c")},smoothstep(.3,.66,b)); col=mix(col,${rgb("#5e2a0c")},smoothstep(.64,.82,b)); rough=.34;` }),
  redOnion: () => food({ name: "redOnion", clearcoat: 0.55, clearcoatRoughness: 0.2, sss: 0.1,
    height: `return .002*fbm2(p*16.);`,
    color: `col=mix(${rgb("#f7e3ee")},${rgb("#8d1f63")},smoothstep(-.1,.75,n.y*.15+abs(n.x*.5+n.z*.5)*.4+.55*vn(p*2.2))); rough=.3;` }),
  pineapple: () => food({ name: "pineapple", clearcoat: 0.55, clearcoatRoughness: 0.22, sss: 0.08,
    height: `
      float a=atan(p.z,p.x), r=length(p.xz);
      float bars=smoothstep(.86,.97,sin(p.x*13.+.6)*.5+.5);
      return .010*vn(vec3(a*26.,r*4.,p.y*5.))+.006*fbm(p*11.)-.012*bars;`,
    color: `
      float a=atan(p.z,p.x), r=length(p.xz), f=vn(vec3(a*26.,r*4.,p.y*5.));
      col=mix(${rgb("#ffd23a")},${rgb("#f7a712")},f*.85); col=mix(col,${rgb("#ffe07a")},smoothstep(.36,.22,r)*.7);
      float bars=smoothstep(.90,.985,sin(p.x*13.+.6)*.5+.5)*smoothstep(-.02,.05,p.y);
      col=mix(col,${rgb("#5b2606")},bars*(.62+.4*vn(p*9.))); rough=.4+.2*bars;` }),
  tomato: () => food({ name: "tomato", clearcoat: 0.7, clearcoatRoughness: 0.12, sss: 0.05,
    height: `return .004*fbm(p*9.);`,
    color: `
      float a=atan(p.z,p.x), r=length(p.xz)/.56;
      float cell=smoothstep(.20,.62,abs(sin(a*3.+.4)))*smoothstep(.24,.36,r)*smoothstep(.86,.74,r);
      col=mix(${rgb("#dc3320")},${rgb("#ab170c")},cell);
      float s=smoothstep(.70,.80,vn(vec3(a*7.,r*8.,1.))); col=mix(col,${rgb("#f3b65c")},cell*s*.9);
      col=mix(col,${rgb("#ee6a52")},smoothstep(.2,.05,r)*.6); col=mix(col,${rgb("#c1170c")},smoothstep(.90,.97,r)); rough=.24;` }),
  lettuce: () => food({ name: "lettuce", clearcoat: 0.25, clearcoatRoughness: 0.35, sss: 0.12, doubleSide: true,
    height: `float a=atan(p.z,p.x); return .006*ridge(vec3(a*7.,length(p.xz)*5.,p.y*3.));`,
    color: `
      float r=length(p.xz), a=atan(p.z,p.x), v=ridge(vec3(a*7.,r*5.,1.));
      col=mix(${rgb("#d8e59a")},${rgb("#63ad2b")},smoothstep(.35,1.0,r+.2*vn(p*4.))); col=mix(col,${rgb("#2f7d17")},smoothstep(.98,1.25,r)*.75);
      col=mix(col,${rgb("#e6efb6")},smoothstep(.6,.86,v)*.3); rough=.45;` }),
  avocado: () => food({ name: "avocado", clearcoat: 0.3, clearcoatRoughness: 0.35, sss: 0.08,
    height: `return .003*fbm(p*10.);`,
    color: `col=mix(${rgb("#efe88f")},${rgb("#8dbb2c")},smoothstep(.75,.25,abs(n.y))*.85+.12*vn(p*5.)); rough=.42;` }),
  jalapeno: () => food({ name: "jalapeno", clearcoat: 0.6, clearcoatRoughness: 0.18, sss: 0.16,
    height: `return .002*fbm2(p*20.);`,
    color: `float s=smoothstep(.2,.7,abs(n.y)); col=mix(${rgb("#2f7a16")},${rgb("#a8cf4a")},s); rough=.28;` }),
  shrimp: () => food({ name: "shrimp", clearcoat: 0.6, clearcoatRoughness: 0.2, sss: 0.08,
    height: `return .004*fbm(p*14.);`,
    color: `
      float a=atan(p.z,p.x), rr=length(p.xz), b=smoothstep(.1,.95,sin(a*11.+1.5*vn(p*6.))*.5+.5), back=smoothstep(.16,.30,rr);
      col=mix(${rgb("#ffc79a")},${rgb("#f3793a")},.3+.55*back); col=mix(col,${rgb("#dd4a14")},b*back*.8); col=mix(col,${rgb("#c93a12")},smoothstep(.66,.9,vn(p*11.))*.45); rough=.34;` }),
  houseSauce: () => food({ name: "houseSauce", clearcoat: 0.9, clearcoatRoughness: 0.12, sss: 0.05,
    height: `return .003*fbm2(p*7.);`,
    color: `col=mix(${rgb("#f0a040")},${rgb("#e07a24")},fbm(p*4.)); col=mix(col,${rgb("#9a2f14")},smoothstep(.72,.8,vn(p*26.))*.7); rough=.24;` }),
  mayo: () => food({ name: "mayo", clearcoat: 0.8, clearcoatRoughness: 0.15, sss: 0.03,
    height: `return .003*fbm2(p*7.);`, color: `col=${rgb("#f7e8c0")}; rough=.3;` }),
  mangoHabanero: () => food({ name: "mangoHabanero", clearcoat: 1, clearcoatRoughness: 0.06, sss: 0.1,
    height: `return .003*fbm2(p*7.);`,
    color: `col=mix(${rgb("#ff8a00")},${rgb("#e04e00")},fbm(p*4.)); col=mix(col,${rgb("#8e1500")},smoothstep(.70,.78,vn(p*24.))*.85); rough=.14;` }),
  fries: () => food({ name: "fries", clearcoat: 0.15, sss: 0.05,
    height: `return .006*fbm(p*18.);`,
    color: `float m=fbm(p*5.); col=mix(${rgb("#ffd066")},${rgb("#dc9022")},smoothstep(.3,.7,m)); rough=.55;` }),
};
const matCache = {};
export const material = (k) => (matCache[k] = matCache[k] || M[k]());

/* ---- Shapes -------------------------------------------------------------- */
const domeTop = (u) => 0.56 * Math.pow(Math.max(0, 1 - Math.pow(u, 2.35)), 0.6);

const G = {
  bunTop: () => slab((u, t, s) => {
    const R = 1.0 + 0.012 * loop(t, 1.2, 2), r = R * u;
    const y = s > 0 ? domeTop(u) + 0.008 * fbm(r * Math.cos(t) * 3, u, r * Math.sin(t) * 3) : -0.085 * Math.pow(Math.max(0, 1 - Math.pow(u, 9)), 0.55);
    return [Math.cos(t) * r, y, Math.sin(t) * r];
  }, 40, 128),
  bunBottom: () => slab((u, t, s) => {
    const R = 1.0 + 0.014 * loop(t, 1.3, 5), r = R * u, e = Math.pow(Math.max(0, 1 - Math.pow(u, 7)), 0.5);
    return [Math.cos(t) * r, s > 0 ? 0.13 * e : -0.13 * Math.pow(Math.max(0, 1 - Math.pow(u, 5)), 0.55), Math.sin(t) * r];
  }, 30, 128),

  // Smashed: thin in the middle, thinner and torn at the edge, sagging past the bun
  patty: (seed) => slab((u, t, s) => {
    const R = 1.12 + 0.07 * loop(t, 1.6, seed) + 0.055 * loop(t, 6.5, seed + 3) + 0.028 * loop(t, 17, seed + 8), r = R * u;
    const x = Math.cos(t) * r, z = Math.sin(t) * r;
    const th = 0.058 * (1 - 0.72 * smooth(0.72, 1, u)) * Math.pow(Math.max(0, 1 - Math.pow(u, 14)), 0.5);
    const bump = 0.02 * fbm(x * 5 + seed, 0, z * 5) + 0.012 * noise(x * 13, seed, z * 13);
    const sag = -0.32 * Math.pow(Math.max(0, r - 0.93), 1.35) + 0.03 * smooth(0.8, 1, u) * loop(t, 7, seed + 21);
    return [x, s * th + bump * (s > 0 ? 1 : 0.6) + sag, z];
  }, 40, 200),

  cheese: (seed) => slab((u, t, s) => {
    const n = 7, a = 0.965, c = Math.abs(Math.cos(t)), d = Math.abs(Math.sin(t));
    const R = a / Math.pow(Math.pow(c, n) + Math.pow(d, n), 1 / n) + 0.012 * loop(t, 3, seed);
    const hang = 1.02 + 0.03 * loop(t, 2, seed + 4), [rr, dy] = drape(R * u, hang, 1.28);
    const bead = 0.017 + 0.012 * smooth(0.86, 0.98, u);
    const th = bead * Math.pow(Math.max(0, 1 - Math.pow(u, 26)), 0.5);
    const lean = smooth(hang, hang + 0.12, R * u);
    return [Math.cos(t) * (rr + s * th * lean), s * th * (1 - lean * 0.8) + dy + 0.008 * noise(rr * Math.cos(t) * 4, seed, rr * Math.sin(t) * 4), Math.sin(t) * (rr + s * th * lean)];
  }, 34, 192),

  mozzarella: (seed) => slab((u, t, s) => {
    const R = 1.12 + 0.13 * loop(t, 1.8, seed) + 0.09 * Math.max(0, loop(t, 5, seed + 2)), [rr, dy] = drape(R * u, 1.0, 1.35);
    const th = (0.024 + 0.016 * smooth(0.84, 0.97, u)) * Math.pow(Math.max(0, 1 - Math.pow(u, 22)), 0.5), lean = smooth(1.0, 1.12, R * u);
    return [Math.cos(t) * (rr + s * th * lean), s * th * (1 - lean * 0.75) + dy + 0.012 * noise(rr * Math.cos(t) * 4, seed, rr * Math.sin(t) * 4), Math.sin(t) * (rr + s * th * lean)];
  }, 34, 160),

  // A patty sealed inside griddled cheese, with the crisp skirt it leaves behind
  costra: (seed) => slab((u, t, s) => {
    const R = 1.24 + 0.09 * loop(t, 2, seed) + 0.05 * loop(t, 8, seed + 3) + 0.025 * loop(t, 19, seed + 6), r = R * u;
    const body = 0.095 * (1 - smooth(0.86, 1.06, r)), lip = 0.012 * Math.pow(Math.max(0, 1 - Math.pow(u, 18)), 0.5);
    const wave = 0.05 * smooth(1.0, 1.25, r) * loop(t, 5, seed + 11) - 0.05 * smooth(1.0, 1.3, r);
    return [Math.cos(t) * r, s * (body + lip) + wave + 0.014 * fbm(r * Math.cos(t) * 5, s, r * Math.sin(t) * 5), Math.sin(t) * r];
  }, 40, 200),

  ham: (seed) => slab((u, t, s) => {
    const R = 1.07 + 0.03 * loop(t, 1.5, seed), r = R * u;
    const w = 0.05 * smooth(0.55, 1, u) * loop(t, 3.2, seed + 4), dy = -0.2 * Math.pow(Math.max(0, r - 0.95), 1.2);
    return [Math.cos(t) * r, s * 0.014 * Math.pow(Math.max(0, 1 - Math.pow(u, 30)), 0.5) + w + dy, Math.sin(t) * r];
  }, 26, 144),

  sauce: (seed) => slab((u, t, s) => {
    const drip = Math.pow(Math.max(0, loop(t, 3.4, seed + 5)), 1.4) * 0.62;
    const R = 0.96 + 0.05 * loop(t, 2, seed) + drip, [rr, dy] = drape(R * u, 0.985, 1.45, 0.05);
    const th = (0.02 + 0.02 * smooth(0.86, 0.97, u) * (1 + drip * 1.5)) * Math.pow(Math.max(0, 1 - Math.pow(u, 16)), 0.5), lean = smooth(0.985, 1.06, R * u);
    return [Math.cos(t) * (rr + s * th * lean), s * th * (1 - lean * 0.8) + dy, Math.sin(t) * (rr + s * th * lean)];
  }, 36, 200),

  link: () => {
    const out = [];
    [-0.62, -0.21, 0.21, 0.62].forEach((z, i) => {
      const L = (Math.abs(z) > 0.5 ? 0.8 : 1.08), b = 0.05 * (i % 2 ? 1 : -1);
      out.push(tube((s) => [(s * 2 - 1) * L, 0.01 * Math.sin(s * 9 + i), z + b * Math.sin(s * Math.PI)],
        (s) => { const e = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s * 2 - 1), 9)), 0.5); return [0.15 * e + 0.002, 0.105 * e + 0.002]; }, 44, 18));
    });
    return merge(out);
  },

  bacon: (seed) => {
    const out = [];
    [-0.4, 0.36].forEach((z, i) => {
      const ph = seed * 1.7 + i * 2.3;
      out.push(tube(
        (s) => { const q = s * 2 - 1, over = Math.max(0, Math.abs(q) * 1.24 - 0.98); return [q * 1.24, 0.042 * Math.sin(s * 17 + ph) - over * 0.55, z + 0.05 * Math.sin(s * 6 + ph)]; },
        (s) => { const e = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s * 2 - 1), 40)), 0.5); return [(0.25 + 0.022 * Math.sin(s * 13 + ph)) * e + 0.001, 0.021]; },
        110, 26, (s) => 0.13 * Math.sin(s * 10 + ph), 0.8));
    });
    return merge(out);
  },

  onions: (seed) => {
    const R = rng(seed + 3), out = [];
    for (let i = 0; i < 46; i++) {
      const a = R() * TAU, d = Math.sqrt(R()) * 0.78, cx = Math.cos(a) * d, cz = Math.sin(a) * d;
      const rad = 0.16 + R() * 0.24, st = R() * TAU, len = 1.3 + R() * 2.4, y = (R() - 0.5) * 0.085, w = 0.02 + R() * 0.018, tilt = (R() - 0.5) * 0.16;
      out.push(tube((s) => {
        const q = st + s * len, x = cx + Math.cos(q) * rad, z = cz + Math.sin(q) * rad, over = Math.max(0, Math.hypot(x, z) - 0.98);
        return [x, y + tilt * Math.sin(q) + 0.012 * Math.sin(s * 9 + i) - over * 0.75, z];
      }, (s) => { const e = 0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, Math.max(0, s))); return [w * e, w * 1.35 * e]; }, 18, 7));
    }
    return merge(out);
  },

  redOnion: (seed) => {
    const R = rng(seed + 9), out = [];
    [[0.1, 0, 0.62], [0.42, 1.0, 0.44], [0.46, 3.0, 0.42], [0.44, 4.9, 0.46], [0.52, 2.0, 0.3], [0.5, 4.0, 0.3], [0.5, 5.8, 0.3]].forEach(([d, a, r]) => {
      const wob = R() * 9;
      out.push(place(ring(r - 0.035, r, 0.05, (t) => 0.018 * Math.sin(t * 2 + wob), 56, 10), Math.cos(a) * d, (R() - 0.5) * 0.05, Math.sin(a) * d, 0, (R() - 0.5) * 0.09, (R() - 0.5) * 0.09));
    });
    return merge(out);
  },

  pineapple: () => ring(0.23, 1.02, 0.135, (t) => 0.02 * Math.sin(t * 13) + 0.012 * Math.sin(t * 5 + 1), 156, 26),

  // Modelled one slice at the origin so the seed pattern lines up; laid out as instances
  tomato: () => slab((u, t, s) => {
    const r = 0.56 * (1 + 0.02 * Math.sin(t * 5)) * u;
    return [Math.cos(t) * r, s * 0.042 * Math.pow(Math.max(0, 1 - Math.pow(u, 16)), 0.5), Math.sin(t) * r];
  }, 16, 72),

  lettuce: (seed) => slab((u, t, s) => {
    const R = 1.15 + 0.07 * loop(t, 2.2, seed) + 0.02 * Math.sin(t * 34 + 5 * loop(t, 2, seed + 2)), r = R * u, k = Math.pow(smooth(0.5, 1.02, u), 1.5);
    const f = t * 9 + 4.2 * loop(t, 1.6, seed), ruff = 0.085 * Math.sin(f) * (0.65 + 0.5 * loop(t, 2.4, seed + 5)) + 0.03 * k * Math.sin(t * 27 + 3 * loop(t, 3, seed + 6));
    return [Math.cos(t) * r, k * ruff - 0.075 * k + s * 0.006, Math.sin(t) * r];
  }, 26, 288),

  avocado: () => {
    const out = [];
    for (let i = 0; i < 7; i++) {
      const a = -0.95 + i * 0.32;
      const g = tube((s) => { const q = (s - 0.5) * 2.0; return [Math.sin(q) * 0.62, 0, (1 - Math.cos(q)) * 0.62]; },
        (s) => { const e = Math.pow(Math.max(0, Math.sin(Math.PI * (0.03 + s * 0.94))), 0.55); return [0.135 * e, 0.052 * e]; }, 26, 14);
      out.push(place(g, a * 0.86, 0.012 * i - 0.03, -0.28 + 0.05 * Math.sin(i), Math.PI / 2, 0, 0.16));
    }
    return merge(out);
  },

  jalapeno: () => merge([ring(0.105, 0.15, 0.05, (t) => 0.008 * Math.sin(t * 3), 40, 10),
    ...[0, 2.09, 4.19].map((a) => tube((s) => [Math.cos(a) * 0.115 * s, 0, Math.sin(a) * 0.115 * s], () => [0.016, 0.02], 4, 6))]),

  shrimp: () => {
    const body = tube(
      (s) => { const q = 0.35 + s * 4.1, r = 0.235 - 0.075 * s; return [Math.cos(q) * r, 0.02 * Math.sin(s * 5), Math.sin(q) * r]; },
      (s) => { const e = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s * 2 - 1), 8)), 0.5), seg = 1 + 0.07 * Math.abs(Math.sin(s * 22)); const w = (0.128 - 0.085 * s) * seg * Math.pow(Math.min(1, 0.02 + s / 0.16), 0.5) * (0.4 + 0.6 * e); return [w, w * 1.1]; }, 64, 16);
    const fan = [-0.42, 0, 0.42].map((a) => {
      const q = 4.45, r = 0.16, x = Math.cos(q) * r, z = Math.sin(q) * r, d = q + Math.PI / 2 + a;
      return tube((s) => [x + Math.cos(d) * 0.17 * s, 0.02 + 0.03 * s, z + Math.sin(d) * 0.17 * s], (s) => [0.012 + 0.045 * Math.sin(Math.PI * Math.min(0.95, s * 0.9 + 0.05)), 0.01], 10, 8);
    });
    return merge([body, ...fan]);
  },

  fry: () => tube((s) => [(s * 2 - 1) * 0.46, 0.035 * Math.sin(s * Math.PI), 0],
    (s) => { const e = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s * 2 - 1), 30)), 0.5); return [0.055 * e + 0.001, 0.055 * e + 0.001]; }, 26, 28, () => 0, 0.34),

  seed: () => {
    const g = new THREE.SphereGeometry(1, 10, 8), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const z = p.getZ(i), k = 1 - 0.38 * (z * 0.5 + 0.5); p.setXYZ(i, p.getX(i) * 0.021 * k, p.getY(i) * 0.011, z * 0.036); }
    g.computeVertexNormals(); return g;
  },
};
const geoCache = {};
const geo = (k, seed = 0) => (geoCache[k + seed] = geoCache[k + seed] || G[k](seed));

function mesh(g, m) { const o = new THREE.Mesh(g, material(m)); o.castShadow = o.receiveShadow = true; return o; }

/** Many copies of one shape. spots: [x, y, z, rotY, rotX, rotZ, scale] */
function scatter(g, m, spots) {
  const o = new THREE.InstancedMesh(g, material(m), spots.length), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion();
  spots.forEach(([x, y, z, ry = 0, rx = 0, rz = 0, k = 1], i) =>
    o.setMatrixAt(i, M4.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(new THREE.Euler(rx, ry, rz, "YXZ")), new THREE.Vector3(k, k, k))));
  o.castShadow = o.receiveShadow = true; o.frustumCulled = false;
  return o;
}

/* ---- Layers -------------------------------------------------------------- */
const LAYERS = {
  bunTop: () => {
    const g = new THREE.Group(); g.add(mesh(geo("bunTop"), "bun"));
    // Sesame, evenly spread with some jitter, each lying flat against the crust
    const R = rng(12), N = 120, seeds = new THREE.InstancedMesh(geo("seed"), material("seed"), N), m = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < N; i++) {
      const u = Math.sqrt((i + 0.5) / N) * 0.93 + (R() - 0.5) * 0.05, t = i * 2.39996 + (R() - 0.5) * 0.5, e = 0.004;
      const s = (domeTop(Math.min(0.99, Math.abs(u) + e)) - domeTop(Math.abs(u) - e)) / (2 * e), n = new THREE.Vector3(-s * Math.cos(t), 1, -s * Math.sin(t)).normalize();
      q.setFromUnitVectors(up, n); q2.setFromAxisAngle(up, R() * TAU);
      const k = 0.85 + R() * 0.4;
      m.compose(new THREE.Vector3(Math.cos(t) * u, domeTop(Math.abs(u)) + 0.004, Math.sin(t) * u), q.multiply(q2), new THREE.Vector3(k, k, k));
      seeds.setMatrixAt(i, m);
    }
    seeds.castShadow = seeds.receiveShadow = true; g.add(seeds);
    return { object: g, h: 0.5, r: 1, base: 0.06 };
  },
  bunBottom: () => ({ object: mesh(geo("bunBottom"), "bunBase"), h: 0.25, r: 1, base: 0.13 }),
  patty: (s) => ({ object: mesh(geo("patty", 1 + (s % 2)), "patty"), h: 0.12, r: 1.1, base: 0.062 }),
  costra: () => ({ object: mesh(geo("costra", 3), "costra"), h: 0.2, r: 1.18, base: 0.1 }),
  cheese: (s) => ({ object: mesh(geo("cheese", 1 + (s % 2)), "cheese"), h: 0.034, r: 1.04, base: 0.02 }),
  mozzarella: () => ({ object: mesh(geo("mozzarella", 2), "mozzarella"), h: 0.045, r: 1.06, base: 0.024 }),
  ham: (s) => ({ object: mesh(geo("ham", 1 + (s % 2)), "ham"), h: 0.05, r: 1.05, base: 0.025 }),
  hotlinks: () => ({ object: mesh(geo("link"), "link"), h: 0.19, r: 0.95, base: 0.1 }),
  bacon: (s) => ({ object: mesh(geo("bacon", s % 2), "bacon"), h: 0.085, r: 1.0, base: 0.045 }),
  onions: (s) => ({ object: mesh(geo("onions", 1 + (s % 2)), "onions"), h: 0.12, r: 0.98, base: 0.06 }),
  redOnion: () => ({ object: mesh(geo("redOnion", 1), "redOnion"), h: 0.075, r: 0.92, base: 0.04 }),
  pineapple: () => ({ object: mesh(geo("pineapple"), "pineapple"), h: 0.135, r: 1.0, base: 0.068 }),
  lettuce: () => ({ object: mesh(geo("lettuce", 1), "lettuce"), h: 0.09, r: 1.12, base: 0.075 }),
  avocado: () => ({ object: mesh(geo("avocado"), "avocado"), h: 0.11, r: 0.95, base: 0.05 }),
  tomato: () => ({ object: scatter(geo("tomato"), "tomato", [[-0.43, -0.012, 0.28, 0.4, 0.03, 0.02], [0.45, 0.0, 0.26, 2.1, 0.03, -0.03], [0.02, 0.02, -0.46, 4.0, -0.05, 0]]), h: 0.095, r: 1.0, base: 0.05 }),
  jalapeno: () => {
    const R = rng(5), s = []; for (let i = 0; i < 11; i++) { const a = i * 2.4, d = 0.18 + 0.7 * Math.sqrt(i / 11); s.push([Math.cos(a) * d, (R() - 0.5) * 0.02, Math.sin(a) * d, R() * 6, (R() - 0.5) * 0.2, (R() - 0.5) * 0.2, 1 + R() * 0.25]); }
    return { object: scatter(geo("jalapeno"), "jalapeno", s), h: 0.055, r: 0.95, base: 0.03 };
  },
  shrimp: () => {
    const s = []; for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; s.push([Math.cos(a) * 0.82, 0.01 * (i % 2), Math.sin(a) * 0.82, 2.46 - a + ((i % 3) - 1) * 0.22, 0.05, 0.05 * (i % 2 ? 1 : -1), 1.16]); }
    s.push([0.26, 0, 0.1, 1, 0, 0, 1.05], [-0.28, 0, -0.08, 4, 0, 0, 1.05]);
    return { object: scatter(geo("shrimp"), "shrimp", s), h: 0.24, r: 1.05, base: 0.12 };
  },
  houseSauce: () => ({ object: mesh(geo("sauce", 1), "houseSauce"), h: 0.036, r: 0.98, base: 0.02 }),
  mayo: () => ({ object: mesh(geo("sauce", 4), "mayo"), h: 0.036, r: 0.98, base: 0.02 }),
  mangoHabanero: () => ({ object: mesh(geo("sauce", 7), "mangoHabanero"), h: 0.036, r: 0.98, base: 0.02 }),
};

export const knows = (kind) => !!LAYERS[kind];
export function make(kind, seed = 0) { return { kind, ...LAYERS[kind](seed) }; }

/* ---- What comes beside the burger ---------------------------------------- */
export function makeSide(kind) {
  const g = new THREE.Group(), R = rng(31);
  if (kind === "lettuce") { [[0, 0.1, 0, 0.6, 0.12, -0.16, 0.44], [0.1, 0.17, -0.06, 2.6, -0.2, 0.14, 0.36]].forEach(([x, y, z, ry, rx, rz, k]) => { const m = mesh(geo("lettuce", 2), "lettuce"); m.scale.set(k, k * 0.95, k); m.rotation.set(rx, ry, rz); m.position.set(x, y, z); g.add(m); }); }
  if (kind === "tomato") g.add(scatter(geo("tomato"), "tomato", [[0, 0.05, 0, 0.3, 0, 0, 0.8], [0.3, 0.13, 0.1, 1.4, 0.1, 0.32, 0.8]]));
  if (kind === "jalapeno") g.add(scatter(geo("jalapeno"), "jalapeno", [[0, 0.03, 0, 0, 0, 0, 1.15], [0.24, 0.03, 0.12, 1, 0, 0, 1.05], [0.1, 0.08, 0.1, 2, 0.3, 0.2, 1.1], [0.2, 0.03, -0.16, 3, 0, 0, 0.95]]));
  if (kind === "fries") {
    const s = []; for (let i = 0; i < 30; i++) { const l = Math.floor(i / 9); s.push([(R() - 0.5) * (0.9 - l * 0.16), 0.055 + l * 0.095, (R() - 0.5) * (0.66 - l * 0.14), R() * Math.PI, 0, (R() - 0.5) * 0.24, 0.85 + R() * 0.3]); }
    g.add(scatter(geo("fry"), "fries", s));
  }
  return g;
}

export { geo as geometry, mesh, scatter, rng, tube, slab, ring, merge, place, fbm, noise, smooth, TAU };
