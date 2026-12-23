/* ============================================================================
   KITOZ BURGER — The stage
   ----------------------------------------------------------------------------
   Holds one burger, lights it, and keeps every layer on a spring so it can be
   stacked, smashed, pulled apart and re-ordered.

     const s = createStage(canvas, { reduced })
     s.setBuild(["sauce","patty","cheese"], ["lettuce"])   // bottom to top
     s.pose({ x, y, size, explode, tilt, spin })           // where on the canvas
     s.smash()                                             // press it
     s.setLight("#ff2f7e", "#ff7a18")                      // stage gels
   ========================================================================== */
import * as THREE from "../../vendor/three.js";
import { shared, MAX_DISCS } from "./material.js";
import { make, makeSide, knows } from "./ingredients.js";

const FOV = 24, DIST = 9;

export function createStage(canvas, opts = {}) {
  const reduced = !!opts.reduced;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance", preserveDrawingBuffer: !!opts.capture });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  let ratio = Math.min(window.devicePixelRatio || 1, opts.maxRatio || 2);
  renderer.setPixelRatio(ratio);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 40);
  camera.position.set(0, 0, DIST);

  /* ---- Light: softboxes for reflections, one warm key, two coloured gels -- */
  scene.environment = softboxes(renderer);
  scene.environmentIntensity = 0.85;

  const rig = new THREE.Group(); scene.add(rig);           // follows the burger
  const key = new THREE.DirectionalLight("#fff3e4", 3.5);
  key.position.set(-2.6, 5.2, 4.4); key.castShadow = true;
  key.shadow.mapSize.set(opts.lowPower ? 1024 : 2048, opts.lowPower ? 1024 : 2048);
  key.shadow.radius = 5; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.012;
  const sc = key.shadow.camera; sc.near = 1; sc.far = 16; sc.left = sc.bottom = -2.7; sc.right = sc.top = 2.7;
  rig.add(key, key.target);
  shared.uKeyDir.value.copy(key.position).normalize();
  const gelA = new THREE.DirectionalLight("#ff2f7e", 3.6); gelA.position.set(5, 1.6, -3.6); rig.add(gelA, gelA.target);
  const gelB = new THREE.DirectionalLight("#ff7a18", 3.2); gelB.position.set(-5, 0.6, -3.2); rig.add(gelB, gelB.target);
  const gel = { a: new THREE.Color("#ff2f7e"), b: new THREE.Color("#ff7a18") };

  /* ---- Burger ------------------------------------------------------------- */
  const root = new THREE.Group(); scene.add(root);         // position + size
  const tilt = new THREE.Group(); root.add(tilt);          // camera-facing lean
  const burger = new THREE.Group(); tilt.add(burger);      // spins
  const table = new THREE.Group(); tilt.add(table);        // stays put: floor, sides
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), floorMaterial());
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.002; table.add(floor);
  const floorShadow = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShadowMaterial({ opacity: 0.34, color: "#120008" }));
  floorShadow.rotation.x = -Math.PI / 2; floorShadow.receiveShadow = true; table.add(floorShadow);

  let onLand = null;  // called once, when a dropped build has fully landed
  let layers = [];   // { kind, id, object, h, r, base, y, v, target, alive, x, vx, spin }
  let sides = [];
  const cur = { x: 0, y: 0, size: 300, explode: 0, tilt: 0.16, spin: 0, squash: 0, sq: 0, sides: 1 };
  const look = { x: 0, y: 0, tx: 0, ty: 0 };
  let want = { ...cur }, spinV = 0, yaw = 0.5, W = 1, H = 1, focus = null, clock = 0, shake = 0;

  function resize(w, h) {
    W = Math.max(1, w); H = Math.max(1, h);
    renderer.setPixelRatio(ratio);
    renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
  }

  /** Swap in a recipe. Layers that stay glide to their new height; the rest fly. */
  function setBuild(kinds, sideKinds = [], o = {}) {
    const wantKinds = ["bunBottom", ...kinds.filter(knows), "bunTop"], count = {}, next = [];
    wantKinds.forEach((k) => {
      const n = (count[k] = (count[k] || 0) + 1), id = k + n;
      let l = layers.find((q) => q.id === id && q.alive);
      if (!l) {
        l = { id, alive: true, v: 0, x: 0, vx: 0, scale: 1, ...make(k, n) };
        l.object.rotation.y = k === "bunTop" || k === "bunBottom" ? 0 : (n * 1.9 + k.length * 0.7) % 6.28;
        if (k === "cheese") l.object.rotation.y = 0.5 + n * 0.62;
        l.y = null; l.fresh = true; burger.add(l.object);
      }
      next.push(l);
    });
    layers.filter((l) => l.alive && !next.includes(l)).forEach((l) => { l.alive = false; l.vx = (hashSign(l.id) * (3.4 + Math.random() * 1.2)); l.v = 1.6 + Math.random(); });
    const gone = layers.filter((l) => !l.alive);
    layers = [...next, ...gone];
    let i = 0;
    next.forEach((l) => {
      if (!l.fresh) return;
      l.fresh = false; l.delay = o.instant ? 0 : (o.stagger ?? 0.05) * i++; l.drop = o.drop ?? 1.6;
      l.pending = !o.instant && !reduced; l.object.visible = !l.pending;
    });
    const spots = { lettuce: [-1.12, 1.12], tomato: [-0.74, 1.46], jalapeno: [-0.16, 1.62], fries: [1.04, 1.24] };
    sides = sides.filter((s) => sideKinds.includes(s.name) || void table.remove(s));
    sideKinds.filter((k) => spots[k] && !sides.some((s) => s.name === k)).forEach((k) => {
      const s = makeSide(k); s.name = k; s.position.set(spots[k][0], 0, spots[k][1]); s.userData.k = o.instant || reduced ? 1 : 0; table.add(s); sides.push(s);
    });
    if (o.instant || reduced) { layout(); layers.forEach((l) => { l.y = l.target; l.v = 0; }); layers = layers.filter((l) => l.alive || void burger.remove(l.object)); }
  }

  function layout() {
    let y = 0; const e = cur.explode, live = layers.filter((l) => l.alive);
    live.forEach((l, i) => {
      l.target = y + l.base;
      y += l.h + e * (i === live.length - 2 ? 0.44 : i === 0 ? 0.3 : 0.25);
    });
    return y;
  }
  const height = () => { const l = layers.filter((q) => q.alive); return l.length ? l[l.length - 1].target + 0.5 : 1; };

  function smash(power = 1) { if (!reduced) { cur.sq -= 0; cur.sqV = (cur.sqV || 0) + 7.5 * power; shake = 0.03 * power; } }

  /* ---- Per frame ---------------------------------------------------------- */
  function step(dt) {
    dt = Math.min(dt, 1 / 24); clock += dt;
    const k = reduced ? 1 : 1 - Math.exp(-dt * 9);
    ["x", "y", "size", "explode", "tilt", "sides"].forEach((p) => (cur[p] += (want[p] - cur[p]) * (want.now || reduced ? 1 : p === "x" || p === "y" || p === "size" ? Math.min(1, k * 1.6) : k)));

    layout();
    for (let i = layers.length - 1; i >= 0; i--) {
      const l = layers[i];
      if (l.pending) { l.delay -= dt; if (l.delay > 0) continue; l.pending = false; l.object.visible = true; l.y = l.target + l.drop; l.v = -1; }
      if (l.y == null) l.y = l.target;
      if (l.alive) {
        const st = 210, da = 21;
        l.v += (-st * (l.y - l.target) - da * l.v) * dt; l.y += l.v * dt;
      } else {
        l.v -= 7 * dt; l.y += l.v * dt; l.x += l.vx * dt; l.scale = Math.max(0, l.scale - dt * 1.7); l.object.rotation.z -= l.vx * dt * 0.7;
        if (l.scale <= 0) { burger.remove(l.object); layers.splice(i, 1); continue; }
      }
      // Pressing squeezes the whole stack toward the plate and spreads it out
      const s = cur.sq, flat = 1 - 0.42 * s, wide = 1 + 0.13 * s;
      l.object.position.set(l.x, l.y * flat, 0);
      l.object.scale.set(l.scale * wide, l.scale * (1 - 0.3 * s), l.scale * wide);
    }
    if (onLand && layers.length && layers.every((l) => !l.pending && l.y - l.target < 0.06)) { const f = onLand; onLand = null; f(); }
    // Squash spring: fast in, a couple of small bounces out
    cur.sqV = (cur.sqV || 0) + (-260 * cur.sq - 15 * (cur.sqV || 0)) * dt; cur.sq = Math.max(-0.16, Math.min(0.75, cur.sq + cur.sqV * dt));

    spinV *= Math.exp(-dt * 2.2);
    yaw += spinV * dt + (reduced ? 0 : 0.12 * dt * (want.idle ?? 1));
    look.x += (look.tx - look.x) * k * 0.5; look.y += (look.ty - look.y) * k * 0.5;
    burger.rotation.y = yaw + look.x;
    shake *= Math.exp(-dt * 9);

    // Canvas pixels -> world units at the burger's distance
    const unit = (2 * DIST * Math.tan((FOV * Math.PI) / 360)) / H, sc = (cur.size * unit) / 2.3, hh = height();
    root.scale.setScalar(sc);
    root.position.set((cur.x - W / 2) * unit, -(cur.y - H / 2) * unit + Math.sin(clock * 70) * shake * sc, 0);
    tilt.rotation.x = cur.tilt + look.y;
    burger.position.y = table.position.y = -hh * 0.5;
    sides.forEach((s) => { const q = (s.userData.k += (1 - s.userData.k) * k) * cur.sides * 0.82; s.scale.setScalar(Math.max(0.0001, q)); s.visible = q > 0.02; });
    floor.material.uniforms.uK.value = floorShadow.material.opacity = 0.36 * (1 - 0.75 * cur.explode);
    rig.position.copy(root.position); rig.scale.setScalar(1);
    key.shadow.camera.left = key.shadow.camera.bottom = -2.4 * sc; key.shadow.camera.right = key.shadow.camera.top = 2.4 * sc; key.shadow.camera.updateProjectionMatrix();
    gelA.color.lerp(gel.a, k); gelB.color.lerp(gel.b, k);

    const live = layers.filter((l) => l.alive && !l.pending);
    for (let i = 0; i < MAX_DISCS; i++) {
      const l = live[i], d = shared.uDisc.value[i];
      l ? d.set(l.object.position.y, l.r * 0.97, l.h * 0.36, 1) : d.set(0, 0, 0, 0);
    }
    for (const l of layers) l.object.traverse((o) => { if (o.material?.userData.lift) o.material.userData.lift.value += ((focus && l.kind === focus ? 1 : 0) - o.material.userData.lift.value) * 0.2; });
  }

  function render() {
    burger.updateWorldMatrix(true, false);
    shared.uInv.value.copy(burger.matrixWorld).invert();
    renderer.render(scene, camera);
  }

  /** Where a layer's edge sits on the canvas, for hanging a label off it. */
  const v = new THREE.Vector3();
  function project(id, side) {
    const l = layers.find((q) => q.id === id && q.alive); if (!l || l.pending) return null;
    root.updateWorldMatrix(true, true);
    v.set(side * l.r * 0.96, l.object.position.y + burger.position.y, 0.25).applyMatrix4(tilt.matrixWorld).project(camera);
    return { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H };
  }

  /** A small square picture of the burger exactly as it stands, for the order list. */
  function snapshot(px = 144) {
    render();
    const c = document.createElement("canvas"); c.width = c.height = px;
    const half = cur.size * 0.6;
    c.getContext("2d").drawImage(canvas, (cur.x - half) * ratio, (cur.y - half) * ratio, half * 2 * ratio, half * 2 * ratio, 0, 0, px, px);
    return c.toDataURL("image/webp", 0.82);
  }

  /** Build shaders ahead of time so the first look at a new ingredient doesn't stutter. */
  function warm(kinds) {
    const g = new THREE.Group(); g.position.set(0, 0, 50);   // behind the camera
    kinds.filter(knows).forEach((k) => g.add(make(k, 1).object));
    scene.add(g);
    return renderer.compileAsync(scene, camera).finally(() => scene.remove(g));
  }

  return {
    snapshot, warm, landed(f) { onLand = f; }, look(x, y) { look.tx = x; look.ty = y; },
    resize, setBuild, smash, step, render, project,
    pose(p) { want = { ...want, now: false, ...p }; if (p.now) { ["x", "y", "size", "explode", "tilt", "sides"].forEach((q) => (cur[q] = want[q])); } },
    setLight(a, b) { gel.a.set(a); gel.b.set(b); if (reduced) { gelA.color.copy(gel.a); gelB.color.copy(gel.b); } },
    fling(dv) { spinV += dv; }, turn(da) { yaw += da; }, setYaw(a) { yaw = a; },
    focus(kind) { focus = kind; },
    setRatio(r) { ratio = r; resize(W, H); }, getRatio: () => ratio,
    settled: () => layers.every((l) => !l.pending && l.alive && Math.abs(l.v) < 0.02 && Math.abs(l.y - l.target) < 0.004),
    layers: () => layers.filter((l) => l.alive).map((l) => l.id),
    renderer, scene, camera, rig, table, burger,
  };
}

const hashSign = (s) => ((s.charCodeAt(0) + s.charCodeAt(s.length - 1) + s.length) % 2 ? 1 : -1);

/** Soft round shadow where the bun meets the surface. */
function floorMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uK: { value: 0.4 } },
    vertexShader: "varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: "varying vec2 p; uniform float uK; void main(){ float r=length(p); float a=smoothstep(1.75,.72,r); gl_FragColor=vec4(.05,0.,.02,a*a*uK*2.1); }",
  });
}

/** A small photo studio: strip lights and a big overhead box, baked to an env map. */
function softboxes(renderer) {
  const s = new THREE.Scene(), box = (w, h, x, y, z, c, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({ color: "#5a4644", side: THREE.BackSide })));
  box(9, 6, -5, 8, 5, "#fff6ea", 10);
  box(3, 9, -10, 2, 2, "#ffd9b0", 4);
  box(2.4, 8, 10, 3, 1, "#ffc9d6", 5);
  box(8, 2.5, 0, 3, 11, "#fff4e6", 2.2);
  box(14, 14, 0, -9, 0, "#a04a28", 1);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.03).texture; p.dispose(); return t;
}
