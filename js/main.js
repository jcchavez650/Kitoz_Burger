/* ============================================================================
   KITOZ BURGER — The page
   ----------------------------------------------------------------------------
   One burger, three moments. It lands in the hero, comes apart as you scroll,
   then settles into the lineup, where it becomes whichever burger you pick,
   minus whatever you leave out.
   ========================================================================== */
const O = window.Order, short = (n) => O.money(n).replace(/\.00$/, ""), { t, L } = window.i18n, esc = O.esc, money = O.money;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const q = clamp((x - a) / (b - a)); return q * q * (3 - 2 * q); }, mix = (a, b, q) => a + (b - a) * q;
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches, phone = matchMedia("(max-width: 1023px)");
const root = document.documentElement;

const BURGERS = window.MENU.find((c) => c.id === "specials").items;
const SIDES = window.MENU.find((c) => c.id === "appetizers")?.items || [], DRINKS = window.MENU.find((c) => c.id === "drinks")?.items || [];
const STAR = BURGERS.find((b) => b.id === "mama-luchona") || BURGERS[0];   // opens the show

/* ---- What's picked -------------------------------------------------------- */
const picks = {};                                 // each burger remembers its own changes
const pick = (id) => (picks[id] = picks[id] || { out: [], extra: [], qty: 1, flavor: "" });
let current = BURGERS.find((b) => "#" + b.id === location.hash) || STAR;

/** The recipe with your changes applied, bottom to top. */
function recipe(item, p) {
  const gone = p.out.map((o) => item.customize.removable.find((r) => r.en === o)?.layer);
  const build = (item.build || ["patty", "cheese"]).filter((k) => !gone.includes(k)), side = (item.side || ["fries"]).filter((k) => !gone.includes(k));
  const after = (kinds) => { let i = -1; build.forEach((k, n) => { if (kinds.includes(k)) i = n; }); return i < 0 ? 0 : i + 1; };
  p.extra.map((e) => O.EXTRAS.find((x) => x.name.en === e)?.layer).filter(Boolean).forEach((k) => {
    if (k === "patty" || k === "cheese") build.splice(after(["patty", "cheese", "mozzarella", "costra"]), 0, k); else build.push(k);
  });
  return [build, side];
}

/* ---- Lineup --------------------------------------------------------------- */
const names = $("#names"), panel = $("#build");
const outChips = (item, p) => (item.customize?.removable || []).map((r) => { const on = p.out.includes(r.en), n = L(r); return `<button class="chip" type="button" data-out="${esc(r.en)}" data-layer="${r.layer || ""}" aria-pressed="${on}"${on ? ` aria-label="${esc(t("build.left", { x: n }))}"` : ""}>${esc(n)}</button>`; }).join("");

function drawNames() {
  names.innerHTML = BURGERS.map((b) => `<button class="name" role="tab" type="button" id="tab-${b.id}" data-burger="${b.id}" aria-controls="build" aria-selected="${b === current}" tabindex="${b === current ? 0 : -1}"><span>${esc(L(b.name))}</span><small>${short(b.price)}</small></button>`).join("");
  fitNames();
}
function drawPanel() {
  const b = current, p = pick(b.id), each = b.price + p.extra.reduce((s, e) => s + (O.EXTRAS.find((x) => x.name.en === e)?.price || 0), 0);
  panel.setAttribute("aria-labelledby", "tab-" + b.id);
  panel.innerHTML = `
    <div class="build-top"><span class="build-price">${short(each)}</span>${b.tag ? `<span class="tag">${esc(L(b.tag))}</span>` : ""}</div>
    <p class="build-desc">${esc(L(b.desc))}</p>
    <p class="build-fries">${t("lineup.note")}</p>
    ${b.customize ? `<h3>${t("build.out")}</h3><div class="chips">${outChips(b, p)}</div>` : ""}
    <h3>${t("build.extra")}</h3><div class="chips">${O.EXTRAS.map((x) => `<button class="chip" type="button" data-extra="${esc(x.name.en)}" data-layer="${x.layer || ""}" aria-pressed="${p.extra.includes(x.name.en)}">${esc(L(x.name))} <i>+${short(x.price)}</i></button>`).join("")}</div>
    <div class="build-go">
      <div class="qty"><button type="button" data-q="-1" aria-label="${esc(t("qty.less", { x: L(b.name) }))}">−</button><output>${p.qty}</output><button type="button" data-q="1" aria-label="${esc(t("qty.more", { x: L(b.name) }))}">+</button></div>
      <button class="btn btn-main" type="button" data-add>${t("build.add")}${p.qty > 1 ? ` ${money(each * p.qty)}` : ""}</button>
    </div>`;
}
/** Redraw without dropping keyboard focus from the chip that was just pressed. */
function redraw(draw, host) {
  const f = document.activeElement, sel = host.contains(f) && ["out", "extra", "q", "flavor"].map((k) => f.dataset[k] != null && `[data-${k}="${CSS.escape(f.dataset[k])}"]`).find(Boolean);
  const add = host.contains(f) && f.dataset.add != null && "[data-add]"; draw(); if (sel || add) $(sel || add, host)?.focus({ preventScroll: true });
}
function centerName(glide) {
  const n = $("[aria-selected=true]", names); if (n && phone.matches) names.scrollTo({ left: n.offsetLeft - (names.clientWidth - n.offsetWidth) / 2, behavior: glide ? "smooth" : "auto" });
}
function choose(id, focus) {
  const b = BURGERS.find((x) => x.id === id); if (!b) return;
  current = b;
  $$(".name", names).forEach((n) => { const on = n.dataset.burger === id; n.setAttribute("aria-selected", on); n.tabIndex = on ? 0 : -1; if (on && focus) n.focus({ preventScroll: true }); });
  centerName(!reduced);
  drawPanel(); show();
}
names.addEventListener("transitionend", (e) => { if (e.propertyName === "font-stretch" && e.target.matches("[aria-selected=true]")) centerName(!reduced); });   // it is wider now
names.addEventListener("click", (e) => { const n = e.target.closest("[data-burger]"); if (n) choose(n.dataset.burger); });
names.addEventListener("keydown", (e) => {
  const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d) return;
  e.preventDefault(); choose(BURGERS[(BURGERS.indexOf(current) + d + BURGERS.length) % BURGERS.length].id, true);
});
const toggle = (list, v) => { const i = list.indexOf(v); i < 0 ? list.push(v) : list.splice(i, 1); };
panel.addEventListener("click", (e) => {
  const b = e.target.closest("button"), p = pick(current.id); if (!b) return;
  if (b.dataset.out != null) toggle(p.out, b.dataset.out);
  else if (b.dataset.extra != null) toggle(p.extra, b.dataset.extra);
  else if (b.dataset.q) p.qty = clamp(p.qty + +b.dataset.q, 1, 20);
  else if (b.dataset.add != null) {
    let img = ""; try { img = stage && stage.settled() ? stage.snapshot() : ""; } catch (err) {}
    O.add({ id: current.id, out: [...p.out], extra: [...p.extra], qty: p.qty, img });
    delete picks[current.id]; stage?.smash(0.7);
  }
  redraw(drawPanel, panel); show();
});
// Point at an ingredient and it lights up in the stack
["pointerover", "focusin"].forEach((ev) => panel.addEventListener(ev, (e) => stage?.focus(e.target.closest?.("[data-layer]")?.dataset.layer || null)));
["pointerleave", "focusout"].forEach((ev) => panel.addEventListener(ev, () => stage?.focus(null)));

/* ---- Sides and drinks ----------------------------------------------------- */
const platePic = (i) => (i.options ? `img/${i.id}-${O.slug(pick(i.id).flavor || i.options.choices[0])}.webp` : `img/${i.id}.webp`);
const PLATE_LIGHT = ["#ffb300", "#ff2f7e", "#ff5a1f"];
function drawPlate(i, n) {
  const p = pick(i.id);
  return `<article class="plate" data-plate="${i.id}" style="--pa:${PLATE_LIGHT[n % 3]}">
    <div class="plate-pic"><img src="${platePic(i)}" alt="" width="720" height="610" loading="lazy" onerror="this.remove()"></div>
    <h3><span>${esc(L(i.name))}</span><b>${short(i.price)}</b></h3>
    <p class="plate-desc">${esc(L(i.desc))}</p>
    <div>${i.options ? `<h4 id="fl-${i.id}">${t("build.flavor")}</h4><div class="chips" role="radiogroup" aria-labelledby="fl-${i.id}">${i.options.choices.map((c) => `<button class="chip" type="button" role="radio" data-flavor="${esc(c)}" aria-checked="${p.flavor === c}">${esc(c)}</button>`).join("")}</div>` : ""}
    ${i.customize ? `<h4>${t("build.out")}</h4><div class="chips">${outChips(i, p)}</div>` : ""}</div>
    <button class="btn btn-main" type="button" data-add>${t("build.add")}</button></article>`;
}
function drawSides() {
  $("#plates").innerHTML = SIDES.map(drawPlate).join("");
  $("#drinks").innerHTML = DRINKS.map((d) => `<li><img src="img/${d.id}.webp" alt="" width="200" height="280" loading="lazy" onerror="this.remove()"><b>${esc(L(d.name))}</b><span>${money(d.price)}</span><button class="plus" type="button" data-drink="${d.id}" aria-label="${esc(t("build.add"))}: ${esc(L(d.name))}">+</button></li>`).join("");
}
$("#plates").addEventListener("click", (e) => {
  const b = e.target.closest("button"), host = e.target.closest("[data-plate]"); if (!b) return;
  const item = O.find(host.dataset.plate), p = pick(item.id);
  if (b.dataset.flavor) { p.flavor = b.dataset.flavor; $$("[data-flavor]", host).forEach((x) => x.setAttribute("aria-checked", x === b)); const im = $("img", host); if (im) im.src = platePic(item); return; }
  if (b.dataset.out != null) { toggle(p.out, b.dataset.out); const n = SIDES.indexOf(item); redraw(() => { const c = $$(".chips", host).pop(); c.innerHTML = outChips(item, p); }, host); return void n; }
  if (b.dataset.add != null) {
    if (item.options && !p.flavor) { O.toast(t("toast.flavor")); $("[data-flavor]", host).focus(); return; }
    O.add({ id: item.id, flavor: p.flavor, out: [...p.out], img: item.options ? platePic(item) : "" });
    delete picks[item.id]; $$("[data-flavor]", host).forEach((x) => x.setAttribute("aria-checked", "false")); $$(".chips", host).pop().innerHTML = outChips(item, pick(item.id));
  }
});
$("#drinks").addEventListener("click", (e) => { const b = e.target.closest("[data-drink]"); if (b) O.add({ id: b.dataset.drink }); });

/* ---- Words, hours, contact ------------------------------------------------ */
function words() {
  root.lang = window.i18n.get();
  $$("[data-i18n]").forEach((e) => (e.textContent = t(e.dataset.i18n)));
  $$("[data-i18n-aria]").forEach((e) => e.setAttribute("aria-label", t(e.dataset.i18nAria)));
  $$("[data-lang]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.lang === window.i18n.get()));
  const C = window.CONFIG, h = C.hours[0], es = window.i18n.get() === "es", m = (s) => { const [a, b] = s.split(":"); return +a * 60 + +b; };
  const days = new Intl.ListFormat(es ? "es" : "en", { type: "conjunction" }).format(h.days.map((d) => O.dayName(Date.UTC(2023, 0, 1 + d))));
  $("#whenDays").textContent = days[0].toUpperCase() + days.slice(1);
  $("#whenTime").textContent = t("when.time", { a: O.time(m(h.open)), b: O.time(m(h.close)) });
  const num = O.digits(C.phone).replace(/^1(\d{3})(\d{3})(\d{4})$/, "($1) $2-$3");
  const social = { instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok" };
  $("#contact").innerHTML = `<li><a class="link" href="https://wa.me/${O.digits(C.phone)}" target="_blank" rel="noopener">${t("contact.wa", { n: num })}</a></li>` +
    Object.keys(social).filter((k) => C.social[k]).map((k) => `<li><a class="link" href="${esc(C.social[k])}" target="_blank" rel="noopener">${social[k]} @${esc(C.social[k].replace(/\/$/, "").split("/").pop().replace(/^@/, ""))}</a></li>`).join("");
  const a = $("#address"); a.hidden = !C.address; if (C.address) a.innerHTML = `<a class="link" href="https://maps.google.com/?q=${encodeURIComponent(C.address)}" target="_blank" rel="noopener">${esc(C.address)}</a>`;
  $("#copy").textContent = `© ${new Date().getFullYear()} Kitoz Burger`;
  drawNames(); drawPanel(); drawSides(); hours(); drawTags(); O.refresh();
}
function hours() { const s = O.status(); $$("[data-status]").forEach((e) => { e.textContent = s.text; e.hidden = !s.text; e.classList.toggle("is-open", s.open); }); }
setInterval(hours, 30000);
$(".lang").addEventListener("click", (e) => { const b = e.target.closest("[data-lang]"); if (b) { window.i18n.set(b.dataset.lang); words(); } });
$(".layers .link").addEventListener("click", () => choose(STAR.id));

/* ---- Type that gets smashed ----------------------------------------------- */
const STOPS = [50, 75, 100, 125, 150], ruler = Object.assign(document.createElement("span"), { ariaHidden: "true" });
ruler.style.cssText = "display:inline-block;white-space:nowrap;font:900 100px Anybody";
const rulerBox = document.createElement("div"); rulerBox.style.cssText = "position:fixed;left:0;top:0;width:0;height:0;overflow:hidden;visibility:hidden";   // must not widen the page
rulerBox.append(ruler); document.body.append(rulerBox);
/** Width of a word per 1px of font size, at each stop along the width axis. */
function widths(text) { ruler.textContent = text; return STOPS.map((s) => { ruler.style.fontStretch = s + "%"; return ruler.getBoundingClientRect().width / 100; }); }
const at = (w, s) => { const i = clamp(Math.floor((s - 50) / 25), 0, 3); return mix(w[i], w[i + 1], (s - STOPS[i]) / 25); };
const stretchFor = (w, em) => { if (em <= w[0]) return 50; for (let i = 0; i < 4; i++) if (em <= w[i + 1]) return mix(STOPS[i], STOPS[i + 1], (em - w[i]) / (w[i + 1] - w[i])); return 150; };

const word = $("#wordmark"); let wordW = null, wordS = 50, wordEnd = 150, wordV = 0, wordGo = false;
function setWord(s) { wordS = s; word.style.fontStretch = s + "%"; word.style.fontSize = (innerWidth - 2 * parseFloat(getComputedStyle(root).fontSize) * (phone.matches ? 1 : 2)) / at(wordW, clamp(s, 50, 150)) + "px"; }
function fitNames() {
  if (!wordW) return;
  const col = names.clientWidth;
  $$(".name", names).forEach((n) => { const px = parseFloat(getComputedStyle(n).fontSize); n.style.setProperty("--fit", stretchFor(widths(n.firstChild.textContent), (col - n.lastChild.offsetWidth - 14) / px).toFixed(1) + "%"); });
}

/* ---- The stage ------------------------------------------------------------ */
const canvas = $("#burger"), front = $("#front"), still = $("#still"), showEl = $("#show"), hero = $("#hero"), layersEl = $("#layers"), lineup = $("#lineup"), slot = $("#slot");
let stage = null, W = 0, H = 0, P = null, onNow = "", introDone = reduced;

function measure() {
  W = front.clientWidth; H = front.clientHeight;
  if (wordW) { wordEnd = phone.matches ? clamp(stretchFor(wordW, (innerWidth - 32) / (H * 0.17 / 0.7)), 78, 150) : 150; if (introDone) setWord(wordEnd); }
  const top = showEl.offsetTop, wm = word.offsetTop + (wordW ? ((innerWidth - (phone.matches ? 32 : 64)) / at(wordW, wordEnd)) * 0.74 : H * 0.3);
  const footTop = H - $(".hero-foot").offsetHeight, m = phone.matches;
  const barH = parseFloat(getComputedStyle(slot).top), sh = slot.clientHeight, sx = slot.offsetLeft + lineup.offsetLeft + slot.clientWidth / 2;
  const hs = m ? Math.min(W * 0.8, (footTop - wm) * 0.8) : Math.min(W * 0.36, (H - wm) * 0.84);
  P = {
    top, a: layersEl.offsetTop, aEnd: layersEl.offsetTop + layersEl.offsetHeight - H, l: lineup.offsetTop,
    hero: { x: W / 2, y: m ? (wm + footTop) / 2 + 2 : wm + hs * 0.385 - 6, size: hs, explode: 0, tilt: 0.15, sides: m ? 1 : 0.86 },
    open: { x: m ? W * 0.67 : W * 0.6, y: m ? H * 0.43 : H * 0.525, size: Math.min(m ? W * 0.62 : W * 0.3, (m ? H * 0.66 : H * 0.83) * 0.41), explode: 1, tilt: 0.24, sides: 0 },
    line: { x: sx, y: barH + sh * (m ? 0.46 : 0.47), size: Math.min(slot.clientWidth * (m ? 0.62 : 0.75), sh * (m ? 0.9 : 0.8)), explode: 0, tilt: 0.17, sides: m ? 1 : 0.86 },
  };
  stage?.resize(W, H); fitNames(); centerName();
}
const blend = (a, b, q) => Object.fromEntries(Object.keys(a).map((k) => [k, mix(a[k], b[k], q)]));

function pose(now) {
  if (!P) return;
  let s = scrollY - P.top;
  let toOpen = smooth(P.a * 0.25, P.a * 0.95, s), toLine = smooth(P.aEnd + H * 0.12, P.l - H * 0.04, s);
  if (reduced) { toOpen = Math.round(toOpen); toLine = Math.round(toLine); }
  let p = blend(P.hero, P.open, toOpen); if (toLine > 0) p = blend(p, P.line, toLine);
  const lit = toLine > 0.5 ? current : STAR;
  root.style.setProperty("--open", (toOpen * (1 - toLine * 2)).toFixed(3));
  front.parentElement.style.setProperty("--gx", (p.x / W) * 100 + "%"); front.parentElement.style.setProperty("--gy", (p.y / H) * 100 + "%");
  word.style.opacity = 1 - smooth(P.a * 0.1, P.a * 0.6, s);
  if (onNow !== lit.id + (toLine > 0.5)) { onNow = lit.id + (toLine > 0.5); show(); }
  if (stage) stage.pose({ ...p, now, idle: toLine > 0.5 ? 0.8 : 1 });
  else { still.style.left = p.x + "px"; still.style.top = p.y + "px"; still.style.width = p.size * 1.6 + "px"; still.src = `img/${toOpen > 0.5 && toLine < 0.5 ? STAR.id + "-open" : lit.id}.webp`; }
  tagsOn = toOpen > 0.97 && toLine < 0.03;
}
/** Put the right burger on stage under its own lights. */
function show() {
  const inLine = onNow.endsWith("true"), b = inLine ? current : STAR, light = b.light || ["#ff2f7e", "#ff7a18"];
  root.style.setProperty("--a", light[0]); root.style.setProperty("--b", light[1]);
  if (!stage || !introDone) return;
  stage.setLight(...light); stage.setBuild(...recipe(b, inLine ? pick(b.id) : { out: [], extra: [] }));
}

/* ---- Labels on the open burger -------------------------------------------- */
let tags = [], tagsOn = false;
function drawTags() {
  const seen = {}, list = []; [...STAR.build].forEach((k) => (seen[k] = (seen[k] || 0) + 1));
  [...new Set([...STAR.build].reverse())].forEach((k) => list.push({ k, id: k + seen[k] }));
  $("#tags").innerHTML = list.map((x, i) => `<span class="${phone.matches || i % 2 ? "l" : "r"}">${esc(L(window.LAYER_NAMES[x.k]))}</span>`).join("");
  $("#leads").innerHTML = list.map(() => "<path/>").join("");
  tags = list.map((x, i) => ({ ...x, side: phone.matches || i % 2 ? -1 : 1, el: $("#tags").children[i], path: $("#leads").children[i], a: 0 }));
}
function placeTags() {
  const last = { "-1": -1e3, 1: -1e3 }, m = phone.matches, gap = m ? 27 : 34;
  tags.forEach((g) => {
    g.a += ((tagsOn ? 1 : 0) - g.a) * 0.16; const o = g.a < 0.01 ? 0 : g.a;
    g.el.style.opacity = o; g.path.style.opacity = o * 0.65; if (!o) return;
    const q = stage.project(g.id, g.side); if (!q) return;
    const y = Math.max(q.y, last[g.side] + gap); last[g.side] = y;
    const reach = m ? 16 : 92, x = q.x + g.side * reach;
    g.path.setAttribute("d", `M${q.x + g.side * 5} ${q.y}L${x - g.side * reach * 0.45} ${y}L${x} ${y}`);
    g.el.style.top = y + "px"; if (g.side > 0) g.el.style.left = x + 9 + "px"; else { g.el.style.right = W - x + 7 + "px"; }
  });
}

/* ---- Hands on ------------------------------------------------------------- */
$$("[data-grab]").forEach((g) => {
  let x0 = 0, last = 0, v = 0, on = false, moved = 0;
  g.addEventListener("pointerdown", (e) => { on = true; moved = 0; x0 = last = e.clientX; v = 0; g.setPointerCapture(e.pointerId); });
  g.addEventListener("pointermove", (e) => { if (!on) return; const d = e.clientX - last; last = e.clientX; moved += Math.abs(d); v = d; stage?.turn(d * 0.009); });
  g.addEventListener("pointerup", () => { if (!on) return; on = false; if (moved < 7) { stage?.smash(1); navigator.vibrate?.(14); if (introDone && g.closest("#hero")) { wordGo = true; wordV = 260; } } else stage?.fling(clamp(v * 0.35, -9, 9)); });
  g.addEventListener("pointercancel", () => (on = false));
});
if (matchMedia("(pointer: fine)").matches && !reduced) addEventListener("pointermove", (e) => stage?.look((e.clientX / innerWidth - 0.5) * 0.35, (e.clientY / innerHeight - 0.5) * 0.09), { passive: true });

/* ---- Loop: only while the burger is on screen ------------------------------ */
let running = false, prev = 0, slow = 0, frames = 0, busy = 0, odd = false;
["pointerdown", "pointermove", "keydown", "scroll"].forEach((ev) => addEventListener(ev, () => (busy = performance.now()), { passive: true }));
function loop(ts) {
  if (!running) return; requestAnimationFrame(loop);
  // Nobody touching it and nothing falling: every other frame is enough, and kinder to the battery
  const calm = introDone && !wordGo && performance.now() - busy > 2500 && stage.settled(); if (calm && (odd = !odd)) return;
  const dt = Math.min(0.1, (ts - prev) / 1000 || 0.016); prev = ts;
  if (wordGo) {   // spring from squeezed to smashed
    wordV += ((wordEnd - wordS) * 190 - wordV * 17) * Math.min(dt, 0.033); let s = wordS + wordV * Math.min(dt, 0.033);
    if (s > 150) { s = 150; wordV *= -0.35; } if (Math.abs(wordEnd - s) < 0.15 && Math.abs(wordV) < 2) { s = wordEnd; wordGo = false; } setWord(Math.max(50, s));
  }
  stage.step(dt); stage.render(); placeTags();
  // Slower phone: draw fewer pixels rather than fewer frames
  if (introDone && !calm && ++frames > 20) { slow = slow * 0.95 + (dt > 0.027 ? 0.05 : 0); if (slow > 0.6 && stage.getRatio() > 0.8) { stage.setRatio(Math.max(0.8, stage.getRatio() * 0.8)); slow = 0; frames = 0; } }
}
const run = (on) => { if (on && !running && stage) { running = true; prev = performance.now(); requestAnimationFrame(loop); } else if (!on) running = false; };
let inView = true; const wake = () => run(inView && !document.hidden && !$("#order").open);
new IntersectionObserver(([e]) => { inView = e.isIntersecting; wake(); }).observe(showEl);
new MutationObserver(wake).observe($("#order"), { attributeFilter: ["open"] });
document.addEventListener("visibilitychange", wake);

addEventListener("scroll", () => { pose(); $("#bar").classList.toggle("on", scrollY > P?.aEnd + H * 0.6); }, { passive: true });
let rt, lastW = innerWidth; const relayout = () => { measure(); pose(true); };
addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { if (lastW !== innerWidth) { lastW = innerWidth; drawTags(); } relayout(); }, 90); });

/* ---- Curtain up ------------------------------------------------------------ */
words();
(async function start() {
  await Promise.race([Promise.all([document.fonts.load("900 40px Anybody"), document.fonts.load("400 16px Hanken")]), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
  wordW = widths("KITOZ"); measure();
  const top = scrollY < H * 0.3 && !location.hash; if (!top) introDone = true;
  setWord(introDone ? wordEnd : 50); pose(true);
  if (location.hash === "#" + current.id) { choose(current.id); lineup.scrollIntoView(); }
  try {
    const { createStage } = await import("./3d/stage.js");
    stage = createStage(canvas, { reduced, maxRatio: phone.matches ? 1.75 : 2, lowPower: phone.matches });
    stage.resize(W, H); const [b, s] = recipe(STAR, { out: [], extra: [] });
    await Promise.race([stage.warm([...new Set(["bunTop", "bunBottom", ...STAR.build, "lettuce", "tomato", "jalapeno"])]), new Promise((r) => setTimeout(r, 6000))]);
    pose(true); stage.setLight(...STAR.light);
    if (introDone) { show(); stage.setBuild(...(onNow.endsWith("true") ? recipe(current, pick(current.id)) : [b, s]), { instant: true }); }
    else {
      stage.setBuild(b, s, { stagger: 0.075, drop: 2.6 });
      stage.landed(() => { stage.smash(1.15); wordGo = true; wordV = 300; introDone = true; show(); });
    }
    root.classList.add("ready"); wake();
    // Everything else on the menu, once the page is quiet
    (window.requestIdleCallback || setTimeout)(() => stage.warm([...new Set(BURGERS.flatMap((x) => x.build || []))]), { timeout: 4000 });
  } catch (err) {
    console.warn("3D unavailable, using pictures instead:", err);
    stage = null; introDone = true; setWord(wordEnd); canvas.remove(); still.hidden = false; onNow = ""; pose(true);
  }
})();

/* ---- For search engines ---------------------------------------------------- */
{
  const C = window.CONFIG, D = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], el = document.createElement("script"); el.type = "application/ld+json";
  el.textContent = JSON.stringify({ "@context": "https://schema.org", "@type": "Restaurant", name: "Kitoz Burger", url: location.origin + location.pathname, telephone: C.phone, servesCuisine: ["Burgers", "Mexican American"], priceRange: "$$", image: new URL("img/share.jpg", location.href).href,
    ...(C.address ? { address: C.address } : {}), sameAs: Object.values(C.social).filter(Boolean),
    openingHoursSpecification: C.hours.map((h) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: h.days.map((d) => D[d]), opens: h.open, closes: h.close })),
    hasMenu: { "@type": "Menu", hasMenuSection: window.MENU.map((c) => ({ "@type": "MenuSection", name: c.title.en, hasMenuItem: c.items.map((i) => ({ "@type": "MenuItem", name: i.name.en || i.name, description: i.desc?.en, offers: { "@type": "Offer", price: i.price, priceCurrency: "USD" } })) })) } });
  document.head.append(el);
}
if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
