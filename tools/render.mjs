/* Re-makes every picture in img/ from the 3D models.
     node tools/render.mjs            all of them
     node tools/render.mjs wings      only names containing "wings"
   tools/share.html is the layout of the link preview (img/share.jpg).
   Needs Playwright with Chromium, and Python with Pillow to write WebP. */
import http from "http"; import fs from "fs"; import path from "path"; import { createRequire } from "module"; import { execFileSync } from "child_process"; import { fileURLToPath } from "url";
const { chromium } = createRequire(import.meta.url)("playwright"), ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
globalThis.window = {}; (0, eval)(fs.readFileSync(ROOT + "/js/data.js", "utf8"));
const only = process.argv.slice(2), jobs = [];
for (const b of window.MENU[0].items) {
  const l = b.light.map(encodeURIComponent), base = `la=${l[0]}&lb=${l[1]}`;
  jobs.push([b.id, 800, 660, `b=${b.build}&s=${b.side}&${base}&size=440&y=.49&t=.17`]);
  if (b.id === "mama-luchona") jobs.push([b.id + "-open", 800, 1000, `b=${b.build}&${base}&size=390&e=1&t=.24`]);
}
const pl = (n, p, x) => jobs.push([n, 720, 610, `plate=${p}&t=.52&${x}`]);
["mango-habanero", "buffalo", "sweet-chili", "bbq"].forEach((f) => pl("wings-6-" + f, "wings-" + f, "size=465&y=.42&x=.51&la=%23ff5a1f&lb=%23ffb347"));
pl("elote-ribs", "elote", "size=560&y=.38&la=%23ffb300&lb=%23ff7a18"); pl("kitoz-fries", "fries", "size=520&y=.5&la=%23ff8a1a&lb=%23ffb347");
for (const d of ["can-soda", "bottle-soda", "bottle-water", "sunny-d"]) jobs.push([d, 200, 280, `plate=${d}&t=.14&size=258&y=.81&la=%23ff2f7e&lb=%23ffb347`]);
const TY = { ".html": "text/html", ".js": "text/javascript", ".webp": "image/webp", ".woff2": "font/woff2" };
const srv = http.createServer((q, r) => { const p = q.url.split("?")[0]; fs.readFile(ROOT + p, (e, d) => { r.writeHead(e ? 404 : 200, { "content-type": TY[path.extname(p)] || "text/plain" }); r.end(e ? "" : d); }); }).listen(0);
const br = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), list = jobs.filter((j) => !only.length || only.some((o) => j[0].includes(o)));
const one = async ([n, w, h, q]) => {
  const k = 2, p = await br.newPage({ viewport: { width: w, height: h } }); p.on("pageerror", (e) => console.log(n, e.message));
  await p.goto(`http://localhost:${srv.address().port}/tools/render.html?w=${w * k}&h=${h * k}&${q.replace(/size=(\d+)/, (_, s) => "size=" + s * k)}`); await p.waitForFunction("window.done", null, { timeout: 90000 });
  const url = await p.evaluate(() => document.getElementById("c").toDataURL("image/png")); await p.close();   // drawn at double size, shrunk for clean edges
  const tmp = `${process.env.TMPDIR || "/tmp"}/${n}.png`; fs.writeFileSync(tmp, Buffer.from(url.split(",")[1], "base64"));
  execFileSync("python3", ["-c", "import sys;from PIL import Image;i=Image.open(sys.argv[1]).convert('RGBa').resize((int(sys.argv[3]),int(sys.argv[4])),Image.LANCZOS).convert('RGBA');i.save(sys.argv[2],quality=84,method=6)", tmp, `${ROOT}/img/${n}.webp`, w, h]); fs.unlinkSync(tmp); console.log(n);
};
await Promise.all([0, 1, 2, 3].map(async (i) => { for (let j = i; j < list.length; j += 4) await one(list[j]); })); 
if (!only.length || only.includes("share")) {   // the picture shown when the link is sent in WhatsApp or posted
  const p = await br.newPage({ viewport: { width: 1200, height: 630 } });
  await p.goto(`http://localhost:${srv.address().port}/tools/share.html`); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
  await p.screenshot({ path: ROOT + "/img/share.jpg", type: "jpeg", quality: 86 }); console.log("share");
}
await br.close(); srv.close();
