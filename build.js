// Generates one HTML page per route into dist/, plus sitemap.xml and robots.txt.
// Vercel runs this automatically on every push (see vercel.json). Locally: node build.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = __dirname;
const OUT = path.join(ROOT, "dist");
const BASE = "https://www.rohanjindal.in";

const ctx = { window: {} };
vm.createContext(ctx);
for (const f of ["site", "posts", "photos", "book"]) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, "content", f + ".js"), "utf8"), ctx, { filename: f + ".js" });
}
const { SITE, POSTS, PHOTOS, BOOK } = ctx.window;

const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const inline = s => esc(s).replace(/\*(.+?)\*/g, "<em>$1</em>");
const plain = s => String(s).replace(/\*(.+?)\*/g, "$1");
const abs = s => (/^https?:/.test(s) ? s : BASE + "/" + s.replace(/^\//, ""));
const body = t => t.split(/\n\s*\n/).map(p => p.trim()).map(p => p.startsWith("## ") ? `<h2>${inline(p.slice(3))}</h2>` : `<p>${inline(p)}</p>`).join("\n");
const fmtDate = d => new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

const DEFAULT_DESC = "Rohan Jindal — writer and street photographer from Chandigarh. Travel diaries, life lessons, photography and the book It's Already Too Late.";
const template = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");

const pages = [];
const add = (route, o) => pages.push({ route, ...o });

add("/", {
  title: "Rohan Jindal — Writer & Street Photographer",
  desc: DEFAULT_DESC,
  image: SITE.hero,
  html: `<h1>${esc(SITE.name)}</h1><p>${esc(SITE.intro)}</p><h2>Recent writing</h2><ul>${POSTS.slice(0, 5).map(p => `<li><a href="/blog/${p.slug}">${esc(p.title)}</a></li>`).join("")}</ul>`
});
add("/blog", {
  title: "Writing — Rohan Jindal",
  desc: "Straight up from my diary: travel stories, life lessons and the small moments that stay, by Rohan Jindal.",
  image: SITE.hero,
  html: `<h1>Straight up from my diary</h1><ul>${POSTS.map(p => `<li><a href="/blog/${p.slug}">${esc(p.title)}</a> — ${esc(p.excerpt)}</li>`).join("")}</ul>`
});
for (const p of POSTS) {
  add("/blog/" + p.slug, {
    title: `${plain(p.title)} — Rohan Jindal`,
    desc: plain(p.excerpt),
    image: p.cover || SITE.hero,
    type: "article",
    date: p.date,
    headline: plain(p.title),
    html: `<article><h1>${esc(p.title)}</h1><p>${esc(p.series)} · ${fmtDate(p.date)} · by Rohan Jindal</p>${p.cover ? `<img src="/${p.cover.replace(/^\//, "")}" alt="${esc(p.title)}">` : ""}\n${body(p.body)}</article>`
  });
}
add("/photography", {
  title: "Photography — Rohan Jindal",
  desc: "Until color: street photography by Rohan Jindal.",
  image: PHOTOS[0] ? PHOTOS[0].src : SITE.hero,
  html: `<h1>Until color</h1><p>Street frames, light, and strangers passing through it.</p>${PHOTOS.slice(0, 24).map((ph, i) => `<img src="/${ph.src.replace(/^\//, "")}" alt="${esc(ph.title || "Street photograph by Rohan Jindal " + (i + 1))}" loading="lazy">`).join("")}`
});
add("/book", {
  title: `${BOOK.title} — a book by Rohan Jindal`,
  desc: plain(BOOK.blurb.join(" ")).slice(0, 160),
  image: SITE.hero,
  html: `<h1>${esc(BOOK.title)}</h1>${BOOK.blurb.map(b => `<p>${esc(b)}</p>`).join("")}`
});
(BOOK.chapters || []).forEach((c, i) => add("/book/" + i, {
  title: `${plain(c.title)} — ${BOOK.title}`,
  desc: plain(c.body).slice(0, 155) + "…",
  image: SITE.hero,
  html: `<article><h1>${esc(c.title)}</h1>${body(c.body)}</article>`
}));
add("/elsewhere", {
  title: "Elsewhere — Rohan Jindal",
  desc: "Find Rohan Jindal on Instagram, LinkedIn and Linktree.",
  image: SITE.hero,
  html: `<h1>Find me out there</h1><ul>${SITE.links.filter(l => l.url).map(l => `<li><a href="${esc(l.url)}">${esc(l.label)} — ${esc(l.handle)}</a></li>`).join("")}</ul>`
});

function headFor(pg) {
  const url = BASE + (pg.route === "/" ? "/" : pg.route);
  const img = abs(pg.image);
  const ld = pg.type === "article"
    ? { "@context": "https://schema.org", "@type": "BlogPosting", headline: pg.headline, description: pg.desc, image: img, datePublished: pg.date, author: { "@type": "Person", name: "Rohan Jindal", url: BASE + "/" }, mainEntityOfPage: url }
    : { "@context": "https://schema.org", "@type": "Person", name: "Rohan Jindal", url: BASE + "/", sameAs: SITE.links.filter(l => l.url).map(l => l.url) };
  return [
    `<title>${esc(pg.title)}</title>`,
    `<meta name="description" content="${esc(pg.desc)}">`,
    `<link rel="canonical" href="${url}">`,
    `<meta property="og:site_name" content="Rohan Jindal">`,
    `<meta property="og:type" content="${pg.type || "website"}">`,
    `<meta property="og:title" content="${esc(pg.headline || pg.title)}">`,
    `<meta property="og:description" content="${esc(pg.desc)}">`,
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:image" content="${img}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`
  ].join("\n");
}

function render(pg) {
  return template
    .replace(/<title>[\s\S]*?<\/title>\s*<meta name="description"[^>]*>/, headFor(pg))
    .replace(/<main id="view" tabindex="-1"><\/main>/, `<main id="view" tabindex="-1">\n${pg.html}\n</main>`);
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
for (const item of ["style.css", "app.js", "content", "images"]) {
  fs.cpSync(path.join(ROOT, item), path.join(OUT, item), { recursive: true });
}
for (const pg of pages) {
  const file = pg.route === "/" ? "index.html" : pg.route.slice(1) + ".html";
  fs.mkdirSync(path.dirname(path.join(OUT, file)), { recursive: true });
  fs.writeFileSync(path.join(OUT, file), render(pg));
}
fs.writeFileSync(path.join(OUT, "404.html"), render({ route: "/404", title: "Not found — Rohan Jindal", desc: DEFAULT_DESC, image: SITE.hero, html: "<h1>Nothing here.</h1>" }).replace(/<link rel="canonical"[^>]*>\n/, ""));

const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(OUT, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  pages.map(pg => `  <url><loc>${BASE}${pg.route === "/" ? "/" : pg.route}</loc><lastmod>${pg.date || today}</lastmod></url>`).join("\n") +
  `\n</urlset>\n`);
fs.writeFileSync(path.join(OUT, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${BASE}/sitemap.xml\n`);

console.log(`Built ${pages.length} pages into dist/`);
