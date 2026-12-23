/* Models for the sides. Only used by tools/render.mjs to make the pictures in
   img/, so none of this is downloaded by customers. */
import * as THREE from "../vendor/three.js";
import { food, rgb } from "../js/3d/material.js";
import { geometry, material, scatter, mesh, rng, tube, slab, merge, place, fbm, noise, smooth, TAU } from "../js/3d/ingredients.js";

const SAUCE = {
  "mango-habanero": ["#ff9408", "#d94f00", "#8e1500", 0.8], buffalo: ["#ea4a12", "#b32406", "#6d1103", 0.35],
  "sweet-chili": ["#f0481f", "#c01f10", "#ffcf7a", 0.75], bbq: ["#7a2a10", "#3d1206", "#1d0803", 0.5],
};
const glazed = (k) => { const [a, b, fleck, amt] = SAUCE[k]; return food({ name: "wing-" + k, clearcoat: 1, clearcoatRoughness: 0.09, sss: 0.05, env: 1.15,
  height: `return .016*fbm(p*7.)+.006*vn(p*26.)+.02*ridge(p*3.2);`,
  color: `float c=smoothstep(.35,.75,fbm(p*4.)); col=mix(${rgb(a)},${rgb(b)},c); col=mix(col,${rgb(b)}*.45,smoothstep(.6,.86,ridge(p*3.4))*.55); col=mix(col,${rgb(fleck)},smoothstep(.71,.78,vn(p*22.))*${amt.toFixed(2)}); rough=.2;` }); };
const plain = (name, hex, o = {}) => food({ name, ...o, height: o.height || "return .003*fbm(p*12.);", color: `col=${rgb(hex)}*(.86+.24*fbm(p*8.)); rough=${(o.rough ?? 0.5).toFixed(2)};` });
const add = (g, geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
const lump = (g, amt, f, s) => { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const k = amt * fbm(p.getX(i) * f + s, p.getY(i) * f, p.getZ(i) * f); p.setXYZ(i, p.getX(i) + n.getX(i) * k, p.getY(i) + n.getY(i) * k, p.getZ(i) + n.getZ(i) * k); } g.computeVertexNormals(); return g; };
const bell = (s, c, w) => Math.exp(-Math.pow((s - c) / w, 2));

function drum(seed) {   // drumette: fat end tapering to the bone
  return lump(tube((s) => [(s - 0.5) * 1.0, 0.03 * Math.sin(s * 5), 0.05 * Math.sin(s * 3)],
    (s) => { const e = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s * 2 - 1), 10)), 0.5), w = (0.1 + 0.2 * bell(s, 0.27, 0.27) + 0.045 * bell(s, 0.97, 0.09)) * e + 0.002; return [w, w * 0.88]; }, 60, 30), 0.07, 5, seed);
}
function flat(seed) {   // the flat: a wide paddle, pinched where the two bones run
  return lump(tube((s) => [(s - 0.5) * 1.05, 0.05 * Math.sin(s * Math.PI), 0.1 * Math.sin(s * 3.1)],
    (s) => { const e = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s * 2 - 1), 8)), 0.5), w = (0.185 + 0.035 * Math.cos((s - 0.5) * 9)) * e + 0.002; return [w, w * 0.56]; }, 60, 30), 0.065, 5.5, seed);
}
export function wings(k) {
  const g = new THREE.Group(), m = glazed(k), bone = plain("bone", "#f3dfbe", { sss: 0.06, clearcoat: 0.3 });
  [[0, -0.62, 0.2, 0.36, 0.5, 0.05], [1, 0.0, 0.2, 0.62, -0.25, 0], [0, 0.66, 0.2, 0.3, 2.5, 0.04], [1, -0.36, 0.2, -0.3, 1.2, 0], [0, 0.42, 0.5, -0.02, 0.3, 0.32], [1, -0.18, 0.52, 0.14, -0.7, -0.2]].forEach(([f, x, y, z, ry, rz], i) => {
    add(g, place(f ? flat(i + 1) : drum(i + 1), x, y, z, ry, 0, rz), m);
    if (!f) add(g, place(tube((s) => [0.44 + s * 0.12, 0.025, 0.01], (s) => [0.04 + 0.02 * s, 0.04 + 0.02 * s], 6, 12), x, y, z, ry, 0, rz), bone);
  });
  // Carrots, celery and ranch
  const carrot = plain("carrot", "#ff8418", { rough: 0.42, sss: 0.05 }), celery = plain("celery", "#b4d86c", { rough: 0.42, sss: 0.08, clearcoat: 0.3 });
  for (let i = 0; i < 4; i++) add(g, place(tube((s) => [(s - 0.5) * 0.95, 0, 0], () => [0.055, 0.055], 4, 20, () => 0, 0.35), -1.18 + 0.07 * i, 0.07 + (i % 2) * 0.1, 0.62 + 0.12 * i, 1.12 + i * 0.09), carrot);
  for (let i = 0; i < 3; i++) add(g, place(tube((s) => [(s - 0.5) * 1.05, 0, 0], () => [0.09, 0.05], 4, 22, () => 0, 0.7), -1.3 + 0.13 * i, 0.06 + (i % 2) * 0.09, -0.02 + 0.13 * i, 0.9 + i * 0.12), celery);
  add(g, cup(1.18, 0.62), plain("cup", "#f4ece0", { clearcoat: 0.4, rough: 0.35 }));
  add(g, place(slab((u, t, s) => [Math.cos(t) * 0.265 * u, s * 0.02 + 0.012 * Math.sin(u * 9 + t), Math.sin(t) * 0.265 * u], 12, 48), 1.18, 0.27, 0.62), food({ name: "ranch", clearcoat: 0.8, clearcoatRoughness: 0.15, height: `return .003*fbm(p*9.);`, color: `col=mix(${rgb("#f8f0dc")},${rgb("#5f8f35")},smoothstep(.77,.82,vn(p*34.))); rough=.3;` }));
  return g;
}
const cup = (x, z) => place(lathe([[0, 0.02], [0.2, 0.02], [0.24, 0.05], [0.3, 0.32], [0.33, 0.33], [0.33, 0.35], [0.29, 0.35], [0.27, 0.3], [0.25, 0.2], [0, 0.18]]), x, 0, z);
/** Spin an outline around the middle: a list of [radius, height], from the bottom centre up. */
function lathe(P, n = 56) {
  const pos = [], idx = [];
  P.forEach(([r, y]) => { for (let j = 0; j < n; j++) pos.push(Math.cos((j / n) * TAU) * Math.max(r, 0.001), y, Math.sin((j / n) * TAU) * Math.max(r, 0.001)); });
  for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + ((j + 1) % n); idx.push(a, a + n, b, b, a + n, b + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Rounds an outline off by cutting its corners a few times. */
const soft = (P, n = 3) => { for (; n--;) { const o = [P[0]]; for (let i = 0; i < P.length - 1; i++) { const [a, b] = [P[i], P[i + 1]]; o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } o.push(P[P.length - 1]); P = o; } return P; };

/* No brands: which soda is in the fridge changes from week to week. */
export function drink(kind) {
  const g = new THREE.Group(), wet = "return 0.;";
  const body = (c, o = {}) => food({ name: "drink-" + kind + c.length, clearcoat: 1, clearcoatRoughness: 0.08, env: 1.3, height: wet, ...o, color: `col=${rgb(c)}; ${o.band || ""} rough=.22;` });
  const metal = plain("lid", "#cfcad0", { rough: 0.25, clearcoat: 0.8, height: "return 0.;" }), cap = (c) => plain("cap" + c, c, { rough: 0.35, clearcoat: 0.6, height: "return .012*sin(atan(p.z,p.x)*26.);" });
  if (kind === "can-soda") {
    add(g, lathe(soft([[0, 0], [0.3, 0], [0.33, 0.05], [0.43, 0.14], [0.43, 1.4], [0.43, 1.42]])), body("#ff6a13", { band: `col=mix(col,${rgb("#fff1dc")},smoothstep(-.012,.012,.1-abs(p.y-.72-.16*sin(atan(p.z,p.x)*2.))));` }));
    add(g, lathe(soft([[0.43, 1.41], [0.42, 1.47], [0.36, 1.56], [0.36, 1.6], [0.33, 1.6], [0.32, 1.55], [0, 1.55]], 2)), metal);
  } else if (kind === "bottle-soda") {
    add(g, lathe(soft([[0, 0], [0.31, 0], [0.33, 0.12], [0.33, 0.9], [0.34, 1.15], [0.2, 1.5], [0.13, 1.8], [0.13, 2.1], [0, 2.1]])), body("#3a1206", { band: `col=mix(col,${rgb("#b8481a")},smoothstep(1.45,1.7,p.y)*.6); col=mix(col,${rgb("#ffc53d")},step(.42,p.y)*step(p.y,.92));` }));
    add(g, lathe([[0, 2.06], [0.17, 2.06], [0.17, 2.14], [0.14, 2.2], [0, 2.2]]), cap("#e8361c"));
  } else if (kind === "bottle-water") {
    add(g, lathe(soft([[0, 0], [0.32, 0], [0.34, 0.1], [0.31, 0.3], [0.34, 0.5], [0.34, 1.2], [0.3, 1.45], [0.14, 1.75], [0.13, 1.95], [0, 1.95]])), body("#a9dcf2", { sss: 0.2, band: `col=mix(col,${rgb("#e9fbff")},smoothstep(.5,.75,vn(p*vec3(3.,9.,3.)))*.7); col=mix(col,${rgb("#1d5fd1")},step(.62,p.y)*step(p.y,1.12));` }));
    add(g, lathe([[0, 1.9], [0.17, 1.9], [0.17, 2.06], [0.15, 2.08], [0, 2.08]]), cap("#f4f7ff"));
  } else {
    add(g, lathe(soft([[0, 0], [0.36, 0], [0.38, 0.12], [0.38, 0.8], [0.34, 0.95], [0.37, 1.1], [0.22, 1.42], [0.16, 1.55], [0.16, 1.68], [0, 1.68]])), body("#ffa31a", { band: `col=mix(col,${rgb("#fff1dc")},step(.28,p.y)*step(p.y,.74));` }));
    add(g, lathe([[0, 1.62], [0.21, 1.62], [0.21, 1.8], [0.19, 1.83], [0, 1.83]]), cap("#2458c9"));
  }
  return g;
}

export function eloteRibs() {
  const g = new THREE.Group(), R = rng(8);
  const kernel = new THREE.SphereGeometry(1, 14, 10), kp = kernel.attributes.position;
  for (let i = 0; i < kp.count; i++) { const f = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.72); kp.setXYZ(i, f(kp.getX(i)) * 0.05, f(kp.getY(i)) * 0.062, f(kp.getZ(i)) * 0.05); } kernel.computeVertexNormals();
  const corn = food({ name: "corn", clearcoat: 0.6, clearcoatRoughness: 0.2, sss: 0.1, height: "return 0.;", color: `col=mix(${rgb("#ffd23c")},${rgb("#f7ad1e")},smoothstep(-.02,.06,p.y)*.6); rough=.36;` });
  const cob = plain("cob", "#efd9a0", { rough: 0.7 }), crema = plain("crema", "#fbf3e2", { clearcoat: 0.8, rough: 0.28, height: "return 0.;" }), queso = plain("queso", "#fff8ea", { rough: 0.8 }), tajin = plain("tajin", "#c92a10", { rough: 0.7 }), cil = plain("cil", "#3f8a22", { rough: 0.5 });
  const ribs = [[-0.98, 0.14, 0.3, 0.35], [-0.36, 0.14, 0.52, 0.1], [0.3, 0.14, 0.5, -0.12], [0.95, 0.14, 0.28, -0.4], [-0.6, 0.42, -0.02, 0.2], [0.05, 0.44, 0.06, -0.02], [0.66, 0.42, -0.02, -0.24]];
  const K = [], Q = [], T = [], M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  ribs.forEach(([x, y, z, ry], ri) => {
    const G = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.62, ry + Math.PI / 2, 0, "YXZ")).setPosition(x, y, z), bend = 0.95 + 0.25 * R();
    const spine = (s) => { const a = (s - 0.5) * 2.1 * bend; return [Math.sin(a) * 0.62, (1 - Math.cos(a)) * -0.62 + 0.2, 0]; };
    add(g, tube(spine, () => [0.115, 0.055], 30, 16).applyMatrix4(G), cob);
    for (let r = 0; r < 4; r++) for (let i = 0; i < 17; i++) {
      const s = 0.02 + (i / 16) * 0.96, a = (s - 0.5) * 2.1 * bend, t = (r - 1.5) * 0.5, rad = 0.62 + 0.085 * Math.cos(t);
      const m = new THREE.Matrix4().compose(v.set(Math.sin(a) * rad, Math.cos(a) * rad - 0.42, Math.sin(t) * 0.2), q.setFromEuler(new THREE.Euler(t * 0.75, 0, -a)), one.clone().multiplyScalar(0.94 + R() * 0.14)); K.push(G.clone().multiply(m));
      if (R() < 0.42) { const top = new THREE.Vector3(Math.sin(a) * (rad + 0.055), Math.cos(a) * (rad + 0.055) - 0.42, Math.sin(t) * 0.23).applyMatrix4(G); if (top.y > 0.2) (R() < 0.5 ? Q : T).push([top.x + (R() - 0.5) * 0.05, top.y + 0.006, top.z + (R() - 0.5) * 0.05, R() * 6, R() * 3, R() * 3, 0.5 + R()]); }
    }
    // zigzag of crema laid over the rows
    const cr = add(g, tube((s) => { const a = (0.06 + s * 0.88 - 0.5) * 2.1 * bend, w = Math.sin(s * 17 + ri), rad = 0.782 - 0.03 * w * w; return [Math.sin(a) * rad, Math.cos(a) * rad - 0.42, w * 0.17]; }, (s) => { const e = 0.6 + 0.4 * Math.sin(Math.PI * s); return [0.034 * e, 0.026 * e]; }, 120, 10).applyMatrix4(G), crema); cr.receiveShadow = false;
  });
  const km = new THREE.InstancedMesh(kernel, corn, K.length); K.forEach((m, i) => km.setMatrixAt(i, m)); km.castShadow = km.receiveShadow = true; g.add(km);
  const crumb = lump(new THREE.SphereGeometry(0.036, 8, 6), 0.02, 40, 1), spk = new THREE.SphereGeometry(0.0085, 6, 5);
  const inst = (geo, mat, S) => { const o = new THREE.InstancedMesh(geo, mat, S.length); S.forEach(([x, y, z, a, b, c, k], i) => o.setMatrixAt(i, M4.compose(new THREE.Vector3(x, y, z), q.setFromEuler(new THREE.Euler(a, b, c)), new THREE.Vector3(k, k * 0.8, k)))); o.castShadow = o.receiveShadow = true; g.add(o); };
  inst(crumb, queso, Q); const dust = []; T.forEach((t) => { for (let i = 0; i < 9; i++) dust.push([t[0] + (R() - 0.5) * 0.11, t[1] + 0.004, t[2] + (R() - 0.5) * 0.11, 0, 0, 0, 0.7 + R() * 0.9]); }); inst(spk, tajin, dust);
  const leaf = slab((u, t, s) => { const r = 0.05 * (0.65 + 0.35 * Math.abs(Math.cos(t * 2.5))) * u; return [Math.cos(t) * r, s * 0.002 + 0.01 * u * Math.sin(t * 2), Math.sin(t) * r]; }, 6, 30);
  inst(leaf, cil, Q.filter((_, i) => i % 3 === 0).map((s) => [s[0] + 0.05, s[1] + 0.02, s[2], (R() - 0.5) * 0.8, s[3], (R() - 0.5) * 0.8, 1.2]));
  return g;
}

export function kitozFries() {
  const g = new THREE.Group(), R = rng(77), S = [];
  for (let i = 0; i < 118; i++) { const l = Math.floor(i / 27), w = 1.18 - l * 0.16, a = R() * TAU, d = Math.sqrt(R()) * w; S.push([Math.cos(a) * d * 1.12, 0.06 + l * 0.1 + R() * 0.03, Math.sin(a) * d * 0.72, R() * Math.PI, 0, (R() - 0.5) * 0.34, 0.86 + R() * 0.34]); }
  g.add(scatter(geometry("fry"), "fries", S));
  const patty = mesh(geometry("patty", 1), "patty"); patty.scale.set(0.66, 1.15, 0.6); patty.position.set(0, 0.62, 0.05); patty.rotation.set(0.1, 0.4, 0.02); g.add(patty);
  const on = mesh(geometry("onions", 1), "onions"); on.scale.set(0.62, 0.9, 0.54); on.position.set(-0.05, 0.71, 0.08); g.add(on);
  // Find the real surface below a point, so toppings lie on the pile instead of hovering
  g.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), drop = (x, z) => { ray.set(new THREE.Vector3(x, 3, z), down); return ray.intersectObjects(g.children, true)[0]?.point.y ?? 0; };
  const pine = material("pineapple");
  [[0.34, 0.1, 0.3], [-0.25, 0.26, 2.2], [0.04, -0.16, 4.1], [-0.46, -0.04, 5.4], [0.1, 0.44, 3.0], [0.62, 0.36, 1.1], [-0.62, 0.42, 0.2]].forEach(([x, z, r]) => {
    // A wedge cut from a ring: keep it out at the ring's radius so the grain runs the right way
    const c = Math.cos(r) * 0.62, d = Math.sin(r) * 0.62, chunk = slab((u, t, s) => {
      const e = 0.34, cx = Math.sign(Math.cos(t)) * Math.pow(Math.abs(Math.cos(t)), e), cz = Math.sign(Math.sin(t)) * Math.pow(Math.abs(Math.sin(t)), e), q = 0.62 + cz * 0.125 * u, a = r - cx * 0.17 * u;   // minus keeps the faces pointing out
     
      return [Math.cos(a) * q, s * 0.05 * Math.pow(Math.max(0, 1 - Math.pow(u, 12)), 0.5), Math.sin(a) * q]; }, 14, 72);
    const h = new THREE.Group(), m = add(h, chunk, pine); m.position.set(-c, 0, -d); h.position.set(x, drop(x, z) + 0.035, z); h.rotation.set((R() - 0.5) * 0.3, R() * 3, (R() - 0.5) * 0.3); h.userData.top = 1; g.add(h); });
  g.updateMatrixWorld(true);
  const N = 260, path = []; for (let k = 0; k <= N; k++) { const s = k / N, x = (s - 0.5) * 1.75, z = 0.12 + 0.4 * Math.sin(s * 40) * Math.pow(Math.sin(Math.PI * (0.08 + s * 0.84)), 0.5); path.push([x, drop(x, z) + 0.026, z]); }
  for (let n = 0; n < 5; n++) for (let k = 1; k < N; k++) path[k][1] = Math.max(path[k][1] * 0.5 + (path[k - 1][1] + path[k + 1][1]) * 0.25, path[k][1] - 0.02);
  const sauce = add(g, tube((s) => path[Math.round(s * N)], (s) => { const w = 0.04 + 0.008 * Math.sin(s * 70); return [w, w * 0.7]; }, N, 12), material("houseSauce")); sauce.receiveShadow = false;
  return g;
}
