/* ============================================================================
   KITOZ BURGER — Site configuration & menu data
   ----------------------------------------------------------------------------
   👉 EDIT THIS FILE to update your business info, menu items and prices.
      Prices are plain numbers (no "$").
      Bilingual text uses { en: "...", es: "..." }. Plain strings (proper
      names like "Mama Luchona") show the same in both languages.
      Each item's `id` is a stable key — don't change it once orders rely on it.

      Burgers also have a recipe, which is what the 3D burger is built from:
        build: layers from the bottom bun up
        side:  what comes next to it
        light: the two stage-light colours behind it
      Layers you can use: patty, costra, cheese, mozzarella, ham, hotlinks,
      bacon, onions, redOnion, pineapple, lettuce, tomato, jalapeno, avocado,
      shrimp, houseSauce, mayo, mangoHabanero. (Sides: lettuce, tomato,
      jalapeno, fries.) A new burger without a recipe still works; it just
      shows a patty and cheese until you add one.
   ========================================================================== */

window.CONFIG = {
  brand: "Kitoz Burger",
  /* ------------------------------------------------------------------------
     ⚠️  REQUIRED: your WhatsApp / SMS order number (international format).
     ---------------------------------------------------------------------- */
  phone: "+16693007607",       // WhatsApp order number
  orderMethod: "whatsapp",     // "whatsapp" or "sms"

  /* Where orders are saved for the kitchen screen (Supabase). The key is the
     public one: it can only add orders. Leave ordersApi "" for WhatsApp only. */
  ordersApi: "https://jwjckgwfhpslrhxfrubw.supabase.co",
  ordersKey: "sb_publishable_q5r0XVTDTDj46IZsWKUAeQ_wljutxBf",

  currency: "$",

  /* When you're open. Days: 0 Sunday … 5 Friday, 6 Saturday. 24-hour times.
     The "Open now" line and the pickup times both come from this. */
  timezone: "America/Los_Angeles",
  hours: [
    { days: [5, 6], open: "16:00", close: "22:00" }
  ],
  /* Nights you're closed even though it's a Friday or Saturday.
     Example: ["2026-12-25", "2027-01-01"] */
  closedDates: [],

  /* Leave a link empty ("") to hide that social icon */
  social: {
    instagram: "https://instagram.com/kitoz__burger",
    facebook: "",   // add if you have one
    tiktok: ""      // add if you have one
  },

  address: ""       // Optional: add your address to show a location line
};

/* ============================================================================
   BURGER EXTRAS — add-ons offered when customizing any burger.
   ⚠️  TODO: confirm these add-on prices (they're editable estimates).
   ========================================================================== */
window.BURGER_EXTRAS = [
  { name: { en: "Extra patty",    es: "Carne extra" },   price: 3, layer: "patty" },
  { name: { en: "Extra cheese",   es: "Queso extra" },   price: 1.5, layer: "cheese" },
  { name: { en: "Bacon",          es: "Tocino" },        price: 2, layer: "bacon" },
  { name: { en: "Avocado",        es: "Aguacate" },      price: 2, layer: "avocado" },
  { name: { en: "Grilled onions", es: "Cebolla asada" }, price: 1, layer: "onions" },
  { name: { en: "Jalapeños",      es: "Jalapeños" },     price: 1, layer: "jalapeno" }
];

/* ============================================================================
   LAYER NAMES — used for the labels when the burger comes apart.
   ========================================================================== */
window.LAYER_NAMES = {
  patty:         { en: "Smashed beef patty",  es: "Carne aplastada" },
  costra:        { en: "Patty wrapped in mozzarella", es: "Carne envuelta en mozzarella" },
  cheese:        { en: "Melted cheese",       es: "Queso derretido" },
  mozzarella:    { en: "Mozzarella",          es: "Mozzarella" },
  ham:           { en: "Ham",                 es: "Jamón" },
  hotlinks:      { en: "Hot-links",           es: "Salchicha picante" },
  bacon:         { en: "Bacon",               es: "Tocino" },
  onions:        { en: "Grilled onions",      es: "Cebolla asada" },
  redOnion:      { en: "Red onions",          es: "Cebolla morada" },
  pineapple:     { en: "Grilled pineapple",   es: "Piña asada" },
  lettuce:       { en: "Lettuce",             es: "Lechuga" },
  tomato:        { en: "Tomato",              es: "Tomate" },
  jalapeno:      { en: "Jalapeño",            es: "Jalapeño" },
  avocado:       { en: "Avocado",             es: "Aguacate" },
  shrimp:        { en: "Shrimp",              es: "Camarón" },
  houseSauce:    { en: "House sauce",         es: "Salsa de la casa" },
  mayo:          { en: "Mayo",                es: "Mayonesa" },
  mangoHabanero: { en: "Mango habanero",      es: "Mango habanero" }
};

/* ============================================================================
   MENU
   ========================================================================== */
window.MENU = [
  {
    id: "specials",
    title:  { en: "K-Burgers", es: "K-Burgers" },
    kicker: { en: "The K-Burger Lineup", es: "La Línea K-Burger" },
    note:   { en: "All burgers are served with fries!", es: "¡Todas las hamburguesas se sirven con papas!" },
    accent: "hot",
    items: [
      { id: "la-bendi", name: "La Bendi", price: 10,
        build: ["mayo", "patty", "cheese"],
        side: ["fries"], light: ["#ffb300", "#ff5a1f"],
        customize: { removable: [ { en: "cheese", es: "queso", layer: "cheese" }, { en: "mayo", es: "mayonesa", layer: "mayo" } ] },
        desc: { en: "One patty, one slice of cheese, and mayo.",
                es: "Una carne, una rebanada de queso y mayonesa." } },
      { id: "double-cheese", name: "Double Cheese", price: 13,
        build: ["houseSauce", "patty", "cheese", "patty", "cheese", "onions"],
        side: ["lettuce", "tomato", "jalapeno", "fries"], light: ["#ff7a18", "#ffc53d"],
        customize: { removable: [
          { en: "grilled onions", es: "cebolla asada", layer: "onions" }, { en: "house sauce", es: "salsa de la casa", layer: "houseSauce" },
          { en: "lettuce", es: "lechuga", layer: "lettuce" }, { en: "tomato", es: "tomate", layer: "tomato" }, { en: "jalapeño", es: "jalapeño", layer: "jalapeno" } ] },
        desc: { en: "Two patties, two slices of cheese, grilled onions & house sauce — with lettuce, tomato and jalapeño on the side.",
                es: "Dos carnes, dos rebanadas de queso, cebolla asada y salsa de la casa — con lechuga, tomate y jalapeño aparte." } },
      { id: "bacon-special", name: "Bacon Special", price: 16,
        build: ["houseSauce", "patty", "cheese", "patty", "cheese", "bacon", "onions"],
        side: ["lettuce", "tomato", "jalapeno", "fries"], light: ["#ff3b2f", "#ff9a1f"],
        customize: { removable: [
          { en: "bacon", es: "tocino", layer: "bacon" }, { en: "grilled onions", es: "cebolla asada", layer: "onions" }, { en: "house sauce", es: "salsa de la casa", layer: "houseSauce" },
          { en: "lettuce", es: "lechuga", layer: "lettuce" }, { en: "tomato", es: "tomate", layer: "tomato" }, { en: "jalapeño", es: "jalapeño", layer: "jalapeno" } ] },
        desc: { en: "Two patties, two slices of cheese, two slices of bacon, grilled onions & house sauce — with lettuce, tomato and jalapeño on the side.",
                es: "Dos carnes, dos rebanadas de queso, dos de tocino, cebolla asada y salsa de la casa — con lechuga, tomate y jalapeño aparte." } },
      { id: "mama-luchona", name: "Mama Luchona", price: 20, tag: { en: "Signature", es: "De la Casa" },
        build: ["houseSauce", "patty", "cheese", "patty", "cheese", "ham", "ham", "hotlinks", "bacon", "onions", "pineapple"],
        side: ["lettuce", "tomato", "jalapeno", "fries"], light: ["#ff2f7e", "#ff7a18"],
        customize: { removable: [
          { en: "ham", es: "jamón", layer: "ham" }, { en: "hot-links", es: "salchicha picante", layer: "hotlinks" }, { en: "bacon", es: "tocino", layer: "bacon" },
          { en: "grilled onions", es: "cebolla asada", layer: "onions" }, { en: "grilled pineapple", es: "piña asada", layer: "pineapple" },
          { en: "house sauce", es: "salsa de la casa", layer: "houseSauce" }, { en: "lettuce", es: "lechuga", layer: "lettuce" },
          { en: "tomato", es: "tomate", layer: "tomato" }, { en: "jalapeño", es: "jalapeño", layer: "jalapeno" } ] },
        desc: { en: "Two patties, two cheese slices, two ham slices, hot-links, two slices of bacon, grilled onions, grilled pineapple & house sauce — with lettuce, tomato and jalapeño on the side.",
                es: "Dos carnes, dos rebanadas de queso, dos de jamón, salchicha picante, dos de tocino, cebolla asada, piña asada y salsa de la casa — con lechuga, tomate y jalapeño aparte." } },
      { id: "la-costa-happy", name: "La Costa Happy", price: 20, tag: { en: "Spicy", es: "Picante" },
        build: ["lettuce", "tomato", "mozzarella", "shrimp", "mangoHabanero", "redOnion", "avocado", "pineapple"],
        side: ["fries"], light: ["#00c2b8", "#ff9a1f"],
        customize: { removable: [
          { en: "lettuce", es: "lechuga", layer: "lettuce" }, { en: "tomato", es: "tomate", layer: "tomato" }, { en: "red onions", es: "cebolla morada", layer: "redOnion" },
          { en: "avocado", es: "aguacate", layer: "avocado" }, { en: "pineapple", es: "piña", layer: "pineapple" }, { en: "mango habanero sauce", es: "salsa de mango habanero", layer: "mangoHabanero" } ] },
        desc: { en: "Shrimp, lettuce, tomato, red onions, avocado, pineapple, mozzarella cheese & our mango habanero sauce.",
                es: "Camarón, lechuga, tomate, cebolla morada, aguacate, piña, queso mozzarella y nuestra salsa de mango habanero." } },
      { id: "surf-turf", name: "Surf & Turf", price: 25, tag: { en: "Spicy", es: "Picante" },
        build: ["lettuce", "tomato", "patty", "mozzarella", "shrimp", "mangoHabanero", "redOnion", "avocado", "pineapple"],
        side: ["fries"], light: ["#3f7dff", "#ff5a3c"],
        customize: { removable: [
          { en: "lettuce", es: "lechuga", layer: "lettuce" }, { en: "tomato", es: "tomate", layer: "tomato" }, { en: "red onions", es: "cebolla morada", layer: "redOnion" },
          { en: "avocado", es: "aguacate", layer: "avocado" }, { en: "pineapple", es: "piña", layer: "pineapple" }, { en: "mango habanero sauce", es: "salsa de mango habanero", layer: "mangoHabanero" } ] },
        desc: { en: "Shrimp, one meat patty, lettuce, tomato, red onions, avocado, pineapple, mozzarella cheese & our mango habanero sauce.",
                es: "Camarón, una carne, lechuga, tomate, cebolla morada, aguacate, piña, queso mozzarella y nuestra salsa de mango habanero." } },
      { id: "la-del-viejon", name: "La Del Viejón", price: 17, tag: { en: "New", es: "Nuevo" },
        build: ["houseSauce", "lettuce", "tomato", "redOnion", "costra", "bacon", "onions"],
        side: ["fries"], light: ["#86d62e", "#ffb300"],
        customize: { removable: [
          { en: "bacon", es: "tocino", layer: "bacon" }, { en: "grilled onions", es: "cebolla asada", layer: "onions" }, { en: "tomato", es: "tomate", layer: "tomato" },
          { en: "lettuce", es: "lechuga", layer: "lettuce" }, { en: "red onions", es: "cebolla morada", layer: "redOnion" }, { en: "house sauce", es: "salsa de la casa", layer: "houseSauce" } ] },
        desc: { en: "One patty wrapped in mozzarella cheese with bacon & grilled onions, plus tomato, lettuce, red onions and house sauce.",
                es: "Una carne envuelta en queso mozzarella con tocino y cebolla asada, más tomate, lechuga, cebolla morada y salsa de la casa." } }
    ]
  },
  {
    id: "appetizers",
    title:  { en: "Appetizers", es: "Entradas" },
    kicker: { en: "Start it right", es: "Para empezar" },
    items: [
      { id: "elote-ribs", name: "Elote Ribs", price: 10,
        customize: { removable: [
          { en: "sour cream", es: "crema" }, { en: "queso fresco", es: "queso fresco" },
          { en: "tajín", es: "tajín" }, { en: "cilantro", es: "cilantro" } ] },
        desc: { en: "Deep-fried sweet corn, garnished with our sour cream, queso fresco, tajín & cilantro.",
                es: "Elote frito, cubierto con nuestra crema, queso fresco, tajín y cilantro." } },
      { id: "kitoz-fries", name: "Kitoz Fries", price: 12, tag: { en: "Loaded", es: "Cargadas" },
        customize: { removable: [
          { en: "pineapple", es: "piña" }, { en: "grilled onions", es: "cebolla asada" },
          { en: "house sauce", es: "salsa de la casa" } ] },
        desc: { en: "Crispy french fries, one meat patty, pineapple, grilled onions & our house sauce.",
                es: "Papas fritas crujientes, una carne, piña, cebolla asada y nuestra salsa de la casa." } },
      { id: "wings-6", name: { en: "Wings", es: "Alitas" }, price: 12,
        options: { label: { en: "Flavor", es: "Sabor" }, choices: ["Mango Habanero", "Buffalo", "Sweet Chili", "BBQ"] },
        customize: { removable: [
          { en: "carrots", es: "zanahoria" }, { en: "celery", es: "apio" }, { en: "ranch", es: "ranch" } ] },
        desc: { en: "Six crispy chicken wings with carrots, celery & ranch. Pick a flavor: Mango Habanero, Buffalo, Sweet Chili or BBQ.",
                es: "Seis alitas de pollo crujientes con zanahoria, apio y ranch. Elige un sabor: Mango Habanero, Buffalo, Sweet Chili o BBQ." } }
    ]
  },
  {
    id: "drinks",
    title:  { en: "Drinks", es: "Bebidas" },
    kicker: { en: "Wash it down", es: "Para acompañar" },
    items: [
      { id: "can-soda",     name: { en: "Can Soda", es: "Refresco en Lata" }, price: 3,
        desc: { en: "Ice-cold canned soda.", es: "Refresco en lata bien frío." } },
      { id: "bottle-soda",  name: { en: "Bottle Soda", es: "Refresco en Botella" }, price: 4,
        desc: { en: "Bottled soda.", es: "Refresco en botella." } },
      { id: "bottle-water", name: { en: "Bottled Water", es: "Agua en Botella" }, price: 2,
        desc: { en: "Purified bottled water.", es: "Agua purificada en botella." } },
      { id: "sunny-d",      name: "Sunny D", price: 2,
        desc: { en: "Classic Sunny D.", es: "Sunny D clásico." } }
    ]
  }
];
