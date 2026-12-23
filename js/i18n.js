/* ============================================================================
   KITOZ BURGER — Words on the page, in English and Spanish
   ----------------------------------------------------------------------------
   i18n.get() / i18n.set("es")   current language (remembered)
   i18n.t("key", { name: "x" })  a string from the list below, with {name} filled
   i18n.L({ en, es })            picks the right side of a bilingual menu value
   ========================================================================== */
window.i18n = (function () {
  const KEY = "kitoz_lang_v1";
  let lang;
  try { lang = localStorage.getItem(KEY); } catch (e) {}
  if (lang !== "en" && lang !== "es") lang = (navigator.language || "").toLowerCase().startsWith("es") ? "es" : "en";

  const W = {
    "skip":          ["Skip to the menu", "Ir al menú"],
    "nav.label":     ["Main", "Principal"],
    "nav.lang":      ["Language", "Idioma"],
    "nav.burgers":   ["Burgers", "Hamburguesas"],
    "nav.sides":     ["Sides and drinks", "Entradas y bebidas"],
    "nav.hours":     ["Hours", "Horario"],
    "nav.order":     ["Your order", "Tu orden"],

    "hero.line":     ["Smash burgers, Friday and Saturday nights.", "Viernes y sábado en la noche, toca smash."],
    "hero.cta":      ["Pick your burger", "Escoge tu burger"],

    "layers.title":  ["Mama Luchona, layer by layer", "La Mama Luchona, capa por capa"],
    "layers.text":   ["Two patties smashed thin so the edges go crisp, then everything else we could fit under a bun.", "Dos carnes bien aplastadas para que la orilla quede crujiente, y encima todo lo que cupo en el pan."],
    "layers.cta":    ["Order this one", "Quiero esta"],

    "lineup.title":  ["The K-Burgers", "Las K-Burgers"],
    "lineup.note":   ["Every one comes with fries.", "Todas vienen con papas."],
    "lineup.hint":   ["Drag to turn it. Tap to smash it.", "Arrastra para girarla. Toca para aplastarla."],
    "build.out":     ["Tap anything you want left out", "Toca lo que no quieras"],
    "build.extra":   ["Add extra", "Ponle extra"],
    "build.flavor":  ["Pick a flavor", "Elige un sabor"],
    "build.add":     ["Add to order", "Agregar"],
    "build.left":    ["{x}, left out", "{x}, sin esto"],
    "qty.less":      ["One less {x}", "Uno menos de {x}"],
    "qty.more":      ["One more {x}", "Uno más de {x}"],

    "sides.title":   ["On the side", "Para acompañar"],
    "drinks.title":  ["Drinks", "Bebidas"],

    "status.open":   ["Open now, until {t}", "Abierto ahora, hasta las {t}"],
    "status.today":  ["Opens today at {t}", "Hoy abrimos a las {t}"],
    "status.next":   ["Closed now. Opens {d} at {t}", "Cerrado. Abrimos el {d} a las {t}"],
    "when.time":     ["{a} to {b}", "de {a} a {b}"],
    "how.1":         ["Build your order here. Leave out what you don't like.", "Arma tu orden aquí. Quítale lo que no te guste."],
    "how.2":         ["Send it to us on WhatsApp.", "Mándala por WhatsApp."],
    "how.3":         ["We confirm, you pick it up and pay.", "Te confirmamos, pasas por ella y pagas."],
    "contact.wa":    ["WhatsApp {n}", "WhatsApp {n}"],
    "foot.allergen": ["Our kitchen handles milk, nuts, eggs, wheat, soy, fish and shellfish. Tell us about any allergy when you order.", "En nuestra cocina usamos leche, nueces, huevo, trigo, soya, pescado y mariscos. Avísanos de cualquier alergia al ordenar."],

    "tray.view":     ["View your order", "Ver tu orden"],
    "toast.added":   ["{x} added to your order", "{x}: ya está en tu orden"],
    "toast.flavor":  ["Pick a flavor first", "Primero elige un sabor"],

    "order.title":   ["Your order", "Tu orden"],
    "order.close":   ["Close", "Cerrar"],
    "order.empty":   ["Nothing here yet. Pick a burger and it shows up here.", "Todavía no hay nada. Escoge una burger y aparece aquí."],
    "order.browse":  ["See the burgers", "Ver las burgers"],
    "order.again":   ["Order the same as last time", "Pedir lo mismo que la última vez"],
    "order.thirsty": ["Something to drink?", "¿Algo de tomar?"],
    "order.when":    ["When do you want to pick it up?", "¿Cuándo pasas por ella?"],
    "order.asap":    ["As soon as it's ready", "En cuanto esté lista"],
    "order.name":    ["Name", "Nombre"],
    "order.phone":   ["Phone number", "Teléfono"],
    "order.notes":   ["Anything we should know? (optional)", "¿Algo que debamos saber? (opcional)"],
    "order.notesPh": ["Allergies, sauce on the side…", "Alergias, salsa aparte…"],
    "order.total":   ["Total", "Total"],
    "order.fine":    ["We confirm the price and pickup time on WhatsApp. You pay when you pick up.", "Confirmamos precio y hora por WhatsApp. Pagas al recoger."],
    "order.send":    ["Send order on WhatsApp", "Mandar orden por WhatsApp"],
    "order.sendSms": ["Send order by text", "Mandar orden por mensaje"],
    "order.noName":  ["Enter a name so we know who to call.", "Escribe un nombre para saber a quién llamar."],
    "order.noPhone": ["Enter a 10-digit phone number, with area code.", "Escribe un teléfono de 10 dígitos, con código de área."],

    "sent.title":    ["Now press send in WhatsApp", "Ahora presiona enviar en WhatsApp"],
    "sent.text":     ["Your order is written out for you in WhatsApp. We only get the message once you send it.", "Tu orden ya está escrita en WhatsApp. El mensaje nos llega hasta que lo mandes."],
    "sent.kitchen":  ["Your order is saved. Please still send the WhatsApp message so we can confirm it.", "Tu orden está guardada. De todos modos manda el mensaje de WhatsApp para que la confirmemos."],
    "sent.open":     ["Open WhatsApp", "Abrir WhatsApp"],
    "sent.done":     ["Start another order", "Hacer otra orden"],
    "sent.pickup":   ["Pickup: {x}", "Recoger: {x}"],

    // The message itself
    "msg.title":     ["New Kitoz Burger order", "Nueva orden de Kitoz Burger"],
    "msg.name":      ["Name", "Nombre"],
    "msg.phone":     ["Phone", "Teléfono"],
    "msg.pickup":    ["Pickup", "Recoger"],
    "msg.total":     ["Estimated total", "Total estimado"],
    "msg.notes":     ["Notes", "Notas"],
    "mod.no":        ["No ", "Sin "],
    "mod.add":       ["Add ", "Extra: "]
  };

  return {
    get: () => lang,
    set(l) { lang = l === "es" ? "es" : "en"; try { localStorage.setItem(KEY, lang); } catch (e) {} },
    t(k, v) {
      let s = W[k] ? W[k][lang === "es" ? 1 : 0] : k;
      if (v) for (const n in v) s = s.replace("{" + n + "}", v[n]);
      return s;
    },
    L: (v) => (v && typeof v === "object" ? v[lang] || v.en || "" : v == null ? "" : v)
  };
})();
