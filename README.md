# Kitoz Burger website

The customer site: a 3D burger that builds itself, the full menu in English and
Spanish, and ordering through WhatsApp with a copy to the kitchen dashboard
(`kitoz-kitchen`). It is a static site with no build step.

Live at https://jcchavez650.github.io/Kitoz_Burger/

## Change the menu, prices or hours

Everything is in **`js/data.js`**:

| To change | Edit |
| --- | --- |
| Prices, names, descriptions | `MENU` |
| What a burger looks like in 3D | its `build` list, bottom to top |
| Extras and their prices | `BURGER_EXTRAS` |
| Opening hours | `hours` (day 0 is Sunday, 5 is Friday; 24-hour times) |
| A day you will be closed | `closedDates`, for example `["2026-12-25"]` |
| Pickup address | `address` (shown with a map link once filled in) |
| WhatsApp number, Instagram, kitchen address | the top of the file |

The wording of buttons and headings is in `js/i18n.js`, each line as
`[English, Spanish]`.

## After any change

Raise the number after `?v=` in `index.html` and in `sw.js` (keep them the
same). If you replace a file in `fonts/` or `vendor/`, also change `CACHE` in
`sw.js`.

## What is where

```
index.html            the page
css/kitoz.css         all styles
js/data.js            menu, prices, hours, contact
js/i18n.js            wording in both languages
js/order.js           cart, order form, WhatsApp message, kitchen copy, opening hours
js/main.js            scrolling, burger builder, lettering
js/3d/                the burger: material.js (surfaces), ingredients.js (shapes), stage.js (camera, light, physics)
img/                  pictures made from the 3D models, used for the sides, on phones without 3D, and for link previews
tools/                makes img/ again: node tools/render.mjs
vendor/three.js       Three.js r169, only the parts used here (built with esbuild)
sw.js                 offline copy and "Add to Home Screen"
```

## Publishing

Every push to `main` goes live through `.github/workflows/deploy-pages.yml`.
