/* ============================================================================
   KITOZ BURGER — Hours, cart and sending the order
   ========================================================================== */
window.Order = (function () {
  "use strict";
  const C = window.CONFIG, MENU = window.MENU, EXTRAS = window.BURGER_EXTRAS || [];
  const { t, L } = window.i18n;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  const money = (n) => (C.currency || "$") + Number(n || 0).toFixed(2);
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const find = (id) => { for (const c of MENU) { const i = c.items.find((x) => x.id === id); if (i) return i; } return null; };

  /* ---- Hours, always in the shop's own time zone ------------------------- */
  const locale = () => (window.i18n.get() === "es" ? "es-MX" : "en-US");
  const mins = (s) => { const [h, m] = s.split(":"); return +h * 60 + +m; };
  function shopNow() {
    const p = {};
    new Intl.DateTimeFormat("en-CA", { timeZone: C.timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date()).forEach((x) => (p[x.type] = +x.value));
    return { day: Date.UTC(p.year, p.month - 1, p.day), min: p.hour * 60 + p.minute };
  }
  const time = (min) => new Intl.DateTimeFormat(locale(), { hour: "numeric", minute: min % 60 ? "2-digit" : undefined, hour12: true, timeZone: "UTC" }).format(min * 60000);
  const dayName = (ms, o = { weekday: "long" }) => new Intl.DateTimeFormat(locale(), { ...o, timeZone: "UTC" }).format(ms);

  /** The next `n` nights we serve, tonight included if we haven't closed yet. */
  function nights(n) {
    const now = shopNow(), out = [];
    for (let i = 0; i < 60 && out.length < n; i++) {
      const day = now.day + i * 864e5, iso = new Date(day).toISOString().slice(0, 10), dow = new Date(day).getUTCDay();
      const h = (C.hours || []).find((x) => x.days.includes(dow));
      if (!h || (C.closedDates || []).includes(iso) || (i === 0 && now.min >= mins(h.close))) continue;
      out.push({ day, today: i === 0, far: i > 6, open: mins(h.open), close: mins(h.close), now: now.min });
    }
    return out;
  }
  function status() {
    const n = nights(1)[0]; if (!n) return { open: false, text: "" };
    if (n.today && n.now >= n.open) return { open: true, text: t("status.open", { t: time(n.close) }) };
    return { open: false, text: n.today ? t("status.today", { t: time(n.open) }) : t("status.next", { d: dayName(n.day, n.far ? { weekday: "long", month: "long", day: "numeric" } : undefined), t: time(n.open) }) };
  }
  function pickupOptions() {
    const STEP = 30, out = [];
    nights(2).forEach((n) => {
      const live = n.today && n.now >= n.open, slots = [];
      if (live) slots.push({ v: "asap", l: t("order.asap") });
      const from = n.today ? Math.max(n.open + STEP, Math.ceil((n.now + 20) / STEP) * STEP) : n.open + STEP;
      for (let m = from; m <= n.close - STEP; m += STEP) slots.push({ v: n.day + m * 60000, l: time(m) });
      if (slots.length) out.push({ label: dayName(n.day, { weekday: "long", month: "long", day: "numeric" }), slots });
    });
    return out;
  }
  function pickupText(v) {
    if (!v || v === "asap") return t("order.asap");
    const day = Math.floor(v / 864e5) * 864e5;
    return `${dayName(day, { weekday: "long", month: "short", day: "numeric" })}, ${time((v - day) / 60000)}`;
  }

  /* ---- Cart ---------------------------------------------------------------
     A line stores ids, not text, so it follows the language switch:
     { id, flavor, out: ["cheese"], extra: ["Bacon"], qty, img }              */
  const CART = "kitoz_cart_v2", LAST = "kitoz_last_v1", CUST = "kitoz_cust_v1";
  let cart = read(CART, []).filter((l) => find(l.id)), form = { ...read(CUST, {}), notes: "", when: "" }, sent = null;
  const key = (l) => [l.id, l.flavor || "", l.out.join(), l.extra.join()].join("|");
  const unit = (l) => (find(l.id).price || 0) + l.extra.reduce((s, e) => s + (EXTRAS.find((x) => x.name.en === e)?.price || 0), 0);
  const count = () => cart.reduce((s, l) => s + l.qty, 0), total = () => cart.reduce((s, l) => s + l.qty * unit(l), 0);
  function mods(l) {
    const rem = find(l.id).customize?.removable || [];
    return [...l.out.map((o) => t("mod.no") + L(rem.find((r) => r.en === o) || o)),
            ...l.extra.map((e) => t("mod.add") + L(EXTRAS.find((x) => x.name.en === e)?.name || e))];
  }
  // The kitchen screen splits names on " — " and " (", so keep this shape
  function label(l) {
    const m = mods(l);
    return L(find(l.id).name) + (l.flavor ? ` — ${l.flavor}` : "") + (m.length ? ` (${m.join(", ")})` : "");
  }
  function add(line) {
    const l = { flavor: "", out: [], extra: [], qty: 1, ...line }, same = cart.find((x) => key(x) === key(l));
    same ? (same.qty += l.qty) : cart.push(l);
    sent = null; changed(); toast(t("toast.added", { x: L(find(l.id).name) }));
  }
  function changed() {
    write(CART, cart);
    const n = count();
    $$("[data-count]").forEach((e) => { e.textContent = n; e.hidden = !n; });
    $("#tray").hidden = !n; document.body.classList.toggle("has-tray", !!n);
    $("#traySum").textContent = money(total());
    if (dlg.open) draw();
    document.dispatchEvent(new CustomEvent("cart"));
  }

  /* ---- The order panel ---------------------------------------------------- */
  const dlg = $("#order"), box = $("#orderIn");
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const pic = (l) => `<img src="${esc(l.img || `img/${l.id}${l.flavor ? "-" + slug(l.flavor) : ""}.webp`)}" alt="" width="72" height="72" loading="lazy" onerror="this.style.visibility='hidden'">`;
  const head = (title) => `<header class="order-head"><h2 id="orderT">${title}</h2><button class="x" type="button" data-close aria-label="${t("order.close")}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button></header>`;

  function draw() {
    const at = $(".order-body", box)?.scrollTop || 0;
    if (sent) return drawSent();
    if (!cart.length) {
      const last = read(LAST, []).filter((l) => find(l.id));
      box.innerHTML = head(t("order.title")) + `<div class="order-body order-none"><p>${t("order.empty")}</p>
        <button class="btn btn-main" type="button" data-browse>${t("order.browse")}</button>
        ${last.length ? `<div class="again"><button class="btn" type="button" data-again>${t("order.again")}</button><p>${last.map((l) => `${l.qty} × ${esc(label(l))}`).join("<br>")}</p></div>` : ""}</div>`;
      return;
    }
    const thirsty = (MENU.find((c) => c.id === "drinks")?.items || []), hasDrink = cart.some((l) => thirsty.some((d) => d.id === l.id));
    const opts = pickupOptions(), all = opts.flatMap((g) => g.slots.map((s) => String(s.v)));
    if (!all.includes(String(form.when))) form.when = opts[0]?.slots[0].v ?? "asap";
    box.innerHTML = head(t("order.title")) + `
      <form class="order-body" id="orderForm" novalidate>
        <ul class="lines">${cart.map((l, i) => { const m = mods(l), n = L(find(l.id).name); return `
          <li>${pic(l)}<div class="line-txt"><b>${esc(n)}</b>${l.flavor ? `<span>${esc(l.flavor)}</span>` : ""}${m.length ? `<span>${esc(m.join(", "))}</span>` : ""}</div>
            <span class="line-sum">${money(unit(l) * l.qty)}</span>
            <div class="qty"><button type="button" data-less="${i}" aria-label="${esc(t("qty.less", { x: n }))}">−</button><output>${l.qty}</output><button type="button" data-more="${i}" aria-label="${esc(t("qty.more", { x: n }))}">+</button></div></li>`; }).join("")}
        </ul>
        ${hasDrink ? "" : `<div class="thirsty"><p>${t("order.thirsty")}</p><div class="chips">${thirsty.map((d) => `<button class="chip chip-add" type="button" data-drink="${d.id}">${esc(L(d.name))} <i>${money(d.price)}</i></button>`).join("")}</div></div>`}
        <label class="f"><span>${t("order.when")}</span><select name="when">${opts.map((g) => `<optgroup label="${esc(g.label)}">${g.slots.map((s) => `<option value="${s.v}"${String(s.v) === String(form.when) ? " selected" : ""}>${esc(s.v === "asap" ? s.l : pickupText(s.v))}</option>`).join("")}</optgroup>`).join("")}</select></label>
        <div class="f2">
          <label class="f"><span>${t("order.name")}</span><input name="name" maxlength="80" autocomplete="name" value="${esc(form.name)}" required aria-describedby="eName"><em id="eName" role="alert"></em></label>
          <label class="f"><span>${t("order.phone")}</span><input name="phone" type="tel" maxlength="40" inputmode="tel" autocomplete="tel" value="${esc(form.phone)}" required aria-describedby="ePhone"><em id="ePhone" role="alert"></em></label>
        </div>
        <label class="f"><span>${t("order.notes")}</span><textarea name="notes" rows="2" maxlength="1000" placeholder="${esc(t("order.notesPh"))}">${esc(form.notes)}</textarea></label>
      </form>
      <footer class="order-foot">
        <p class="sum"><span>${t("order.total")}</span><b>${money(total())}</b></p>
        <button class="btn btn-main btn-wide" type="submit" form="orderForm">${t(C.orderMethod === "sms" ? "order.sendSms" : "order.send")}</button>
        <p class="fine">${t("order.fine")}</p>
      </footer>`;
    $(".order-body", box).scrollTop = at;
  }
  function drawSent() {
    box.innerHTML = head(t("order.title")) + `<div class="order-body order-sent">
      <h3 tabindex="-1">${t("sent.title")}</h3><p>${t("sent.text")}</p>
      <a class="btn btn-main btn-wide" href="${esc(sent.url)}" target="_blank" rel="noopener">${t("sent.open")}</a>
      <p class="kitchen" role="status">${sent.kitchen ? t("sent.kitchen") : ""}</p>
      <div class="receipt"><p>${esc(t("sent.pickup", { x: pickupText(sent.when) }))}</p><ul>${sent.lines.map((l) => `<li><span>${l.qty} × ${esc(label(l))}</span><span>${money(unit(l) * l.qty)}</span></li>`).join("")}</ul><p class="sum"><span>${t("order.total")}</span><b>${money(sent.total)}</b></p></div>
      <button class="btn" type="button" data-new>${t("sent.done")}</button></div>`;
  }

  /* ---- Sending ------------------------------------------------------------ */
  const digits = (s) => String(s || "").replace(/\D/g, "");
  function message() {
    const l = [`🍔 *${t("msg.title")}*`, "", `${t("msg.name")}: ${form.name}`, `${t("msg.phone")}: ${form.phone}`, `${t("msg.pickup")}: ${pickupText(form.when)}`, ""];
    cart.forEach((x) => l.push(`• ${x.qty}× ${label(x)}: ${money(unit(x) * x.qty)}`));
    l.push("", `*${t("msg.total")}: ${money(total())}*`);
    if (form.notes) l.push("", `${t("msg.notes")}: ${form.notes}`);
    return l.join("\n");
  }
  /** Puts the order on the kitchen screen. Resolves true only if it was saved.
      `order` is a function so that nothing going wrong here can stop WhatsApp. */
  async function toKitchen(order) {
    const api = (C.ordersApi || "").replace(/\/$/, ""); if (!api) return false;
    try {
      const r = await fetch(`${api}/rest/v1/kz_orders`, { method: "POST", headers: { apikey: C.ordersKey, "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify(order()) });
      return r.ok;
    } catch (e) { return false; }
  }
  function submit() {
    form.name = (form.name || "").trim(); form.phone = (form.phone || "").trim(); form.notes = (form.notes || "").trim();
    const bad = { name: !form.name && t("order.noName"), phone: digits(form.phone).length < 10 && t("order.noPhone") };
    let first = null;
    ["name", "phone"].forEach((n) => {
      const el = $(`[name=${n}]`, box); el.setAttribute("aria-invalid", !!bad[n]); el.nextElementSibling.textContent = bad[n] || ""; if (bad[n] && !first) first = el;
    });
    if (first) { first.focus(); return; }

    const text = encodeURIComponent(message());
    const url = C.orderMethod === "sms" ? `sms:${C.phone}?&body=${text}` : `https://wa.me/${digits(C.phone)}?text=${text}`;
    const job = toKitchen(() => ({
      // Shop time, no zone ("2026-12-25T16:30"). Empty means as soon as possible.
      pickup: form.when === "asap" ? null : new Date(form.when).toISOString().slice(0, 16),
      items: cart.map((l) => ({ name: label(l), qty: l.qty, price: unit(l) })),
      customer_name: form.name, customer_phone: form.phone, notes: form.notes, total: total()
    }));
    window.open(url, "_blank");      // must happen inside the tap, or phones block it

    const mine = (sent = { url, lines: cart, total: total(), when: form.when, kitchen: false });
    write(CUST, { name: form.name, phone: form.phone }); write(LAST, cart.map(({ img, ...l }) => l));
    cart = []; form.notes = ""; changed(); $("h3", box)?.focus();
    job.then((ok) => { mine.kitchen = ok; if (ok && sent === mine) { const k = $(".kitchen", box); if (k) k.textContent = t("sent.kitchen"); } });
  }

  /* ---- Events ------------------------------------------------------------- */
  const open = () => { draw(); if (!dlg.open) dlg.showModal(); };
  dlg.addEventListener("click", (e) => {
    if (e.target === dlg || e.target.closest("[data-close]")) return dlg.close();
    const q = (s) => e.target.closest(s);
    let b;
    if ((b = q("[data-less]"))) { const i = +b.dataset.less; if (--cart[i].qty < 1) cart.splice(i, 1); changed(); $(`[data-less="${Math.min(i, cart.length - 1)}"]`, box)?.focus(); }
    else if ((b = q("[data-more]"))) { const i = +b.dataset.more; cart[i].qty++; changed(); $(`[data-more="${i}"]`, box)?.focus(); }
    else if ((b = q("[data-drink]"))) add({ id: b.dataset.drink });
    else if (q("[data-again]")) { cart = read(LAST, []).filter((l) => find(l.id)); changed(); }
    else if (q("[data-new]") || q("[data-browse]")) { sent = null; dlg.close(); location.hash = ""; location.hash = "lineup"; }
  });
  dlg.addEventListener("input", (e) => {
    const { name, value } = e.target; if (!name) return;
    form[name] = name === "when" && value !== "asap" ? +value : value;
    if (e.target.getAttribute("aria-invalid") === "true") { e.target.setAttribute("aria-invalid", "false"); e.target.nextElementSibling.textContent = ""; }
  });
  dlg.addEventListener("submit", (e) => { e.preventDefault(); submit(); });
  dlg.addEventListener("close", () => { sent = null; });
  document.addEventListener("click", (e) => { if (e.target.closest("[data-open-order]")) open(); });

  let tt; function toast(m) { const e = $("#toast"); e.textContent = m; e.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => e.classList.remove("on"), 2200); }

  return { slug, add, open, status, nights, time, dayName, money, find, esc, toast, digits, refresh: changed, EXTRAS };
})();
