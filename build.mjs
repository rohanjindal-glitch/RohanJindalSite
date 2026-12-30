// Builds the site into dist/. Vercel runs this on every push (npm run build).
// - one Markdown file per post in content/posts/ -> a page per post
// - every photo in images/gallery/ appears in the gallery (order/captions from content/gallery.yml)
// - all images are resized and compressed
// - an Instagram story image per post at /stories/<slug>.jpg
// - sitemap.xml, robots.txt
// If something is wrong with the content, the build stops with a clear message and the live site is left untouched.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import YAML from "yaml";
import { marked } from "marked";
import sharp from "sharp";
import satori from "satori";
import { Resvg } from "@resvg/resvg-js";

const require = createRequire(import.meta.url);
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(ROOT, "dist");
const BASE = "https://www.rohanjindal.in";
const IMAGE_EXT = /\.(jpe?g|png|webp|gif|avif)$/i;
const MAX_WIDTH = 2000;

const errors = [];
const fail = msg => errors.push(msg);
const rel = p => path.join(ROOT, p.replace(/^\//, ""));
const webPath = p => "/" + p.replace(/^\//, "");

/* ---------- content ---------- */
const ctx = { window: {} };
vm.createContext(ctx);
for (const f of ["site", "book"]) vm.runInContext(fs.readFileSync(path.join(ROOT, "content", f + ".js"), "utf8"), ctx, { filename: f + ".js" });
const { SITE, BOOK } = ctx.window;
SITE.hero = webPath(SITE.hero);

function toDate(v) {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  const s = String(v ?? "").trim().slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s)) ? s : null;
}

const POSTS = [];
for (const file of fs.readdirSync(path.join(ROOT, "content/posts")).filter(f => f.endsWith(".md"))) {
  const slug = file.replace(/\.md$/, "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const src = fs.readFileSync(path.join(ROOT, "content/posts", file), "utf8").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  const m = src.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) { fail(`${file}: missing the --- header block at the top`); continue; }
  let fm;
  try { fm = YAML.parse(m[1]) || {}; } catch (e) { fail(`${file}: header is not valid (${e.message.split("\n")[0]})`); continue; }
  if (fm.draft) continue;
  if (!slug) fail(`${file}: file name needs at least one letter or number`);
  if (POSTS.some(p => p.slug === slug)) fail(`${file}: another post already uses the address /blog/${slug}`);
  if (!fm.title) fail(`${file}: missing title`);
  const date = toDate(fm.date);
  if (!date) fail(`${file}: date must look like 2026-12-11`);
  const body = m[2].trim();
  if (!body) fail(`${file}: the post has no text`);
  const cover = fm.cover ? webPath(String(fm.cover)) : "";
  if (cover && !fs.existsSync(rel(cover))) fail(`${file}: cover image not found: ${cover}`);
  const words = body.split(/\s+/).length;
  const firstPara = body.split(/\n\s*\n/).find(p => !p.startsWith("#")) || "";
  const series = String(fm.series || "").trim();
  const part = fm.part === undefined || fm.part === null || fm.part === "" ? null : Number(fm.part);
  if (part !== null && !(Number.isInteger(part) && part > 0)) fail(`${file}: part must be a whole number like 1, 2, 3`);
  if (part !== null && !series) fail(`${file}: has a part number but no series name`);
  const soundtrack = (Array.isArray(fm.soundtrack) ? fm.soundtrack : fm.soundtrack ? [fm.soundtrack] : []).map((t, n) => {
    const s = typeof t === "string" ? { url: t } : t || {};
    const mm = String(s.url || "").match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?(track|album|playlist|episode)\/([A-Za-z0-9]{22})/);
    if (!mm) fail(`${file}: soundtrack ${n + 1} needs a Spotify link like https://open.spotify.com/track/...`);
    return { kind: mm[1], id: mm[2], title: String(s.title || "").trim(), artist: String(s.artist || "").trim(), note: String(s.note || "").trim() };
  });
  POSTS.push({
    file,
    soundtrack,
    slug,
    title: String(fm.title || ""),
    date,
    series,
    highlight: String(fm.highlight || "").trim(),
    focus: ["left", "right", "top", "bottom", "center"].includes(String(fm.cover_focus || "").toLowerCase()) ? String(fm.cover_focus).toLowerCase() : "attention",
    seriesSlug: series ? series.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") : "",
    part,
    cover,
    excerpt: String(fm.excerpt || firstPara.replace(/[*_#>`]/g, "").slice(0, 160)),
    minutes: Math.max(1, Math.round(words / 200)),
    html: marked.parse(body)
  });
}
POSTS.sort((a, b) => (b.date || "").localeCompare(a.date || "") || b.slug.localeCompare(a.slug));
if (!POSTS.length) fail("no published posts found in content/posts");

// Series: posts sharing a series name, read in part order (then oldest first)
const SERIES = [];
for (const p of POSTS) {
  if (!p.series) continue;
  let s = SERIES.find(x => x.slug === p.seriesSlug);
  if (!s) SERIES.push(s = { slug: p.seriesSlug, name: p.series, posts: [] });
  else if (s.name !== p.series) fail(`${p.file}: series is written "${p.series}" but another part writes it "${s.name}" — use the same spelling`);
  s.posts.push(p);
}
for (const s of SERIES) {
  s.posts.sort((a, b) => (a.part ?? 1e9) - (b.part ?? 1e9) || a.date.localeCompare(b.date) || a.slug.localeCompare(b.slug));
  const seen = new Map();
  for (const p of s.posts) {
    if (p.part !== null && seen.has(p.part)) fail(`${p.file}: "${s.name}" already has a part ${p.part} (${seen.get(p.part)})`);
    if (p.part !== null) seen.set(p.part, p.file);
  }
  s.posts.forEach((p, i) => { p.part = i + 1; p.of = s.posts.length; });
  s.latest = s.posts.reduce((m, p) => (p.date > m ? p.date : m), "");
  s.cover = (s.posts.find(p => p.cover) || {}).cover || "";
  s.excerpt = s.posts[0].excerpt;
}
const fullTitle = p => (p.series ? `${p.series}: ${p.title}` : p.title);

// About page: content/about.md
let ABOUT = null;
{
  const f = path.join(ROOT, "content/about.md");
  if (fs.existsSync(f)) {
    const src = fs.readFileSync(f, "utf8").replace(/^﻿/, "").replace(/\r\n/g, "\n");
    const m = src.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
    let fm = {};
    if (!m) fail("about.md: missing the --- header block at the top");
    else try { fm = YAML.parse(m[1]) || {}; } catch (e) { fail(`about.md: header is not valid (${e.message.split("\n")[0]})`); }
    const photo = fm.photo ? webPath(String(fm.photo)) : "";
    if (photo && !fs.existsSync(rel(photo))) fail(`about.md: photo not found: ${photo}`);
    ABOUT = {
      title: String(fm.title || "About"),
      intro: String(fm.intro || ""),
      photo,
      quote: String(fm.quote || ""),
      facts: (Array.isArray(fm.facts) ? fm.facts : []).filter(x => x && x.label && x.value).map(x => ({ label: String(x.label), value: String(x.value) })),
      html: m ? marked.parse(m[2].trim()) : ""
    };
  }
}

// Work page: content/work.yml
let WORK = null;
{
  const f = path.join(ROOT, "content/work.yml");
  if (fs.existsSync(f)) {
    try { WORK = YAML.parse(fs.readFileSync(f, "utf8")) || null; }
    catch (e) { fail(`content/work.yml is not valid (${e.message.split("\n")[0]})`); }
    if (WORK) {
      const list = k => (Array.isArray(WORK[k]) ? WORK[k].filter(Boolean) : []);
      WORK = {
        title: String(WORK.title || "Work"), intro: String(WORK.intro || ""), linkedin: String(WORK.linkedin || ""),
        stats: list("stats").filter(s => s.value && s.label).map(s => ({ value: String(s.value), label: String(s.label) })),
        highlight: WORK.highlight && WORK.highlight.title ? { eyebrow: String(WORK.highlight.eyebrow || ""), title: String(WORK.highlight.title), text: String(WORK.highlight.text || ""), tags: (WORK.highlight.tags || []).map(String) } : null,
        education: list("education").map(e => ({ school: String(e.school || ""), degree: String(e.degree || ""), dates: String(e.dates || "") })),
        experience: list("experience").map(e => ({ role: String(e.role || ""), org: String(e.org || ""), type: String(e.type || ""), dates: String(e.dates || ""), place: String(e.place || ""), text: String(e.text || "") })),
        certifications: list("certifications").filter(c => c.name).map(c => ({ name: String(c.name), issuer: String(c.issuer || ""), date: String(c.date || ""), kind: ["tech", "creative"].includes(c.kind) ? c.kind : "more", url: String(c.url || "") })),
        skills: list("skills").filter(s => s.group).map(s => ({ group: String(s.group), items: (s.items || []).map(String) })),
        posts: list("posts").filter(p => p.title).map(p => ({ date: String(p.date || ""), title: String(p.title), text: String(p.text || "") }))
      };
    }
  }
}

const galleryDir = path.join(ROOT, "images/gallery");
const galleryFiles = fs.readdirSync(galleryDir).filter(f => IMAGE_EXT.test(f));
let galleryCfg = { photos: [] };
try { galleryCfg = YAML.parse(fs.readFileSync(path.join(ROOT, "content/gallery.yml"), "utf8")) || { photos: [] }; }
catch (e) { fail(`content/gallery.yml is not valid (${e.message.split("\n")[0]})`); }
const GENRES = [
  { slug: "street", name: "Street", blurb: "Life as it passes: streets, stations and strangers." },
  { slug: "portrait", name: "Portrait", blurb: "Faces, and the stories they carry." },
  { slug: "concerts", name: "Concerts", label: "Concert", blurb: "Stage light, smoke and the moment the crowd sings back." },
  { slug: "events", name: "Events", blurb: "Gatherings, guests and exhibitions." },
  { slug: "architecture", name: "Architecture", blurb: "Arches, stone, brick and the light that moves through them." },
  { slug: "landscape", name: "Landscape", blurb: "Water, sky and the quiet hour of sunset." },
  { slug: "abstract", name: "Abstract & Minimal", blurb: "Lines, shadows and empty space." }
];
const genreSlugs = new Set(GENRES.map(g => g.slug));
const PHOTOS = [];
const listed = new Set();
for (const ph of galleryCfg.photos || []) {
  if (!ph || !ph.image) continue;
  const src = webPath(String(ph.image));
  if (!fs.existsSync(rel(src))) { console.warn(`gallery.yml: skipping missing photo ${src}`); continue; }
  let genre = String(ph.genre || "").toLowerCase().trim();
  if (genre && !genreSlugs.has(genre)) { console.warn(`gallery.yml: unknown genre "${genre}" for ${src}, showing it under All only`); genre = ""; }
  listed.add(path.basename(src));
  PHOTOS.push({ src, title: String(ph.caption || ""), genre });
}
const natural = (a, b) => a.localeCompare(b, undefined, { numeric: true });
for (const f of galleryFiles.filter(f => !listed.has(f)).sort(natural)) PHOTOS.push({ src: `/images/gallery/${f}`, title: "", genre: "" });
const USED_GENRES = GENRES.map(g => ({ ...g, count: PHOTOS.filter(p => p.genre === g.slug).length })).filter(g => g.count);

if (errors.length) {
  console.error("\nBuild stopped. Fix these and push again:\n" + errors.map(e => "  - " + e).join("\n") + "\n");
  process.exit(1);
}

/* ---------- helpers ---------- */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const inline = s => esc(s).replace(/\*(.+?)\*/g, "<em>$1</em>");
const plain = s => String(s).replace(/\*(.+?)\*/g, "$1");
const abs = s => (/^https?:/.test(s) ? s : BASE + webPath(s));
const mdBody = t => t.split(/\n\s*\n/).map(p => p.trim()).map(p => p.startsWith("## ") ? `<h2>${inline(p.slice(3))}</h2>` : `<p>${inline(p)}</p>`).join("\n");
const fmtDate = d => new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/* ---------- output: static files ---------- */
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, "content"), { recursive: true });
for (const f of ["style.css", "app.js"]) fs.copyFileSync(path.join(ROOT, f), path.join(OUT, f));
// Atlas: content/atlas.yml (places travelled and the journeys between them)
let ATLAS = null;
{
  const f = path.join(ROOT, "content/atlas.yml");
  if (fs.existsSync(f)) {
    let raw;
    try { raw = YAML.parse(fs.readFileSync(f, "utf8")) || {}; }
    catch (e) { fail(`content/atlas.yml is not valid (${e.message.split("\n")[0]})`); raw = {}; }
    const pidOf = s => s.split("/").pop().replace(/\.\w+$/, "");
    const places = (raw.places || []).filter(p => p && p.name).map(p => {
      const lat = Number(p.lat), lon = Number(p.lon);
      if (!isFinite(lat) || !isFinite(lon)) fail(`content/atlas.yml: ${p.name} needs lat and lon numbers`);
      const stories = (p.stories || []).map(String).filter(s => { const ok = POSTS.some(x => x.slug === s); if (!ok) fail(`content/atlas.yml: ${p.name} lists a story that doesn't exist: ${s}`); return ok; });
      let photos = (p.photos || []).map(String);
      if (!photos.length) for (const s of stories) for (const m of (POSTS.find(x => x.slug === s).html.match(/\/images\/gallery\/p\d+/g) || [])) photos.push(pidOf(m));
      photos = [...new Set(photos)].filter(id => PHOTOS.some(ph => pidOf(ph.src) === id));
      return { name: String(p.name), state: String(p.state || ""), lat, lon, home: !!p.home, label: ["left", "above", "below"].includes(String(p.label || "").toLowerCase()) ? String(p.label).toLowerCase() : "right", years: String(p.years || ""), note: String(p.note || ""), stories, photos };
    });
    const journeys = (raw.journeys || []).filter(j => j && j.name).map(j => {
      const route = (j.route || []).map(String);
      for (const r of route) if (!places.some(p => p.name === r)) fail(`content/atlas.yml: journey "${j.name}" goes through "${r}", which isn't in places`);
      return { name: String(j.name), year: String(j.year || ""), route };
    });
    if (places.length) ATLAS = { title: String(raw.title || "Atlas"), intro: String(raw.intro || ""), places, journeys };
  }
}

fs.writeFileSync(path.join(OUT, "content/site.js"), `window.SITE = ${JSON.stringify(SITE)};\nwindow.ABOUT = ${JSON.stringify(ABOUT)};\nwindow.WORK = ${JSON.stringify(WORK)};\nwindow.ATLAS = ${JSON.stringify(ATLAS)};\n`);
fs.copyFileSync(path.join(ROOT, "content/book.js"), path.join(OUT, "content/book.js"));
fs.writeFileSync(path.join(OUT, "content/posts.js"),
  `window.POSTS = ${JSON.stringify(POSTS.map(({ file, ...p }) => p))};\n` +
  `window.SERIES = ${JSON.stringify(SERIES.map(s => ({ ...s, posts: s.posts.map(p => p.slug) })))};\n`);
fs.writeFileSync(path.join(OUT, "content/photos.js"), `window.PHOTOS = ${JSON.stringify(PHOTOS)};\nwindow.GENRES = ${JSON.stringify(USED_GENRES)};\n`);
if (fs.existsSync(path.join(ROOT, "admin"))) fs.cpSync(path.join(ROOT, "admin"), path.join(OUT, "admin"), { recursive: true });

/* ---------- images: resize + compress ---------- */
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(d => d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]);
}
let before = 0, after = 0;
const imageFiles = walk(path.join(ROOT, "images"));
async function compress(file) {
  const out = path.join(OUT, path.relative(ROOT, file));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const orig = fs.statSync(file).size;
  before += orig;
  if (!/\.(jpe?g|png|webp)$/i.test(file)) { fs.copyFileSync(file, out); after += orig; return; }
  try {
    let img = sharp(file).rotate().resize({ width: MAX_WIDTH, withoutEnlargement: true }).keepIccProfile();
    if (/\.jpe?g$/i.test(file)) img = img.jpeg({ quality: 88, mozjpeg: true });
    else if (/\.png$/i.test(file)) img = img.png({ compressionLevel: 9, palette: true });
    else img = img.webp({ quality: 80 });
    const buf = await img.toBuffer();
    const use = buf.length < orig ? buf : fs.readFileSync(file);
    fs.writeFileSync(out, use);
    after += use.length;
  } catch (e) {
    console.warn(`could not compress ${path.relative(ROOT, file)}: ${e.message}`);
    fs.copyFileSync(file, out); after += orig;
  }
}
for (let i = 0; i < imageFiles.length; i += 8) await Promise.all(imageFiles.slice(i, i + 8).map(compress));

/* ---------- Instagram story images ---------- */
const font = f => fs.readFileSync(require.resolve(f));
const FONTS = [
  { name: "Cormorant", data: font("@fontsource/cormorant-garamond/files/cormorant-garamond-latin-300-normal.woff"), weight: 300, style: "normal" },
  { name: "Cormorant", data: font("@fontsource/cormorant-garamond/files/cormorant-garamond-latin-300-italic.woff"), weight: 300, style: "italic" },
  { name: "Inter", data: font("@fontsource/inter/files/inter-latin-400-normal.woff"), weight: 400, style: "normal" }
];
const h = (type, style, children) => ({ type, props: { style, children } });
const clip = (s, n) => (s.length > n ? s.slice(0, s.lastIndexOf(" ", n)).replace(/[,;:]$/, "") + "…" : s);

async function storyImage(post) {
  const coverFile = rel(post.cover || SITE.hero);
  const meta = await sharp(coverFile).rotate().metadata();
  const wide = (meta.autoOrient?.width || meta.width) > (meta.autoOrient?.height || meta.height) * 1.2;
  const [pw, ph] = wide ? [860, 484] : [360, 450];
  const photo = await sharp(coverFile).rotate().resize(pw * 2, ph * 2, { fit: "cover", position: post.focus || "attention" }).grayscale().jpeg({ quality: 85 }).toBuffer();
  const title = plain(post.title);
  const size = title.length <= 34 ? 112 : title.length <= 56 ? 96 : 82;
  const eyebrow = post.series ? `${post.series.toUpperCase()}  ·  PART ${post.part}` : "NEW ON THE BLOG";
  const label = { fontFamily: "Inter", fontSize: 24, letterSpacing: 7 };
  const tree = h("div", { width: 1080, height: 1920, display: "flex", flexDirection: "column", position: "relative", background: "#fafafa", color: "#0b0b0b" }, [
    h("div", { position: "absolute", top: 180, left: 110, right: 110, display: "flex", justifyContent: "space-between", ...label }, [
      h("div", { display: "flex" }, [h("span", {}, "ROHAN JINDAL"), h("span", { color: "#ff4d1a" }, ".")]),
      h("span", { color: "#6b6b6b" }, "DIARY")
    ]),
    { type: "img", props: { src: `data:image/jpeg;base64,${photo.toString("base64")}`, width: pw, height: ph, style: { position: "absolute", top: 300, left: 110, width: pw, height: ph } } },
    h("div", { position: "absolute", top: 850, left: 110, width: 860, display: "flex", flexDirection: "column" }, [
      h("div", { ...label, color: "#ff4d1a", marginBottom: 36 }, eyebrow),
      h("div", { fontFamily: "Cormorant", fontWeight: 300, fontSize: size, lineHeight: 1.02, marginBottom: 44 }, title),
      h("div", { fontFamily: "Cormorant", fontStyle: "italic", fontWeight: 300, fontSize: 40, lineHeight: 1.4, color: "#6b6b6b", width: 760 }, clip(plain(post.excerpt), 130))
    ]),
    h("div", { position: "absolute", left: 110, right: 110, bottom: 330, height: 1, background: "#e6e6e6" }, []),
    h("div", { position: "absolute", left: 110, bottom: 262, ...label, color: "#6b6b6b" }, "ROHANJINDAL.IN  ·  READ BELOW ↓")
  ]);
  const svg = await satori(tree, { width: 1080, height: 1920, fonts: FONTS });
  const png = new Resvg(svg, { fitTo: { mode: "width", value: 1080 } }).render().asPng();
  return sharp(png).jpeg({ quality: 90 }).toBuffer();
}
fs.mkdirSync(path.join(OUT, "stories"), { recursive: true });
for (const p of POSTS) fs.writeFileSync(path.join(OUT, "stories", p.slug + ".jpg"), await storyImage(p));

// One story per series (2+ parts): all parts, in reading order
async function seriesStory(s) {
  // Instagram covers ~250px at the top (profile bar) and ~300px at the bottom (reply bar): keep content inside.
  const n = s.posts.length;
  const label = { fontFamily: "Inter", fontSize: 24, letterSpacing: 7 };
  const gray = async (file, w, h, focus = "attention") => "data:image/jpeg;base64," + (await sharp(rel(file || SITE.hero)).rotate().resize(w * 2, h * 2, { fit: "cover", position: focus }).grayscale().jpeg({ quality: 85 }).toBuffer()).toString("base64");
  const name = plain(s.name);
  const size = name.length <= 16 ? 120 : name.length <= 26 ? 104 : 90;
  const shown = s.posts.slice(0, 4);
  const gap = 28, w = Math.floor((860 - gap * (shown.length - 1)) / shown.length), hgt = shown.length <= 2 ? 400 : 300;
  const tiles = h("div", { display: "flex", gap }, await Promise.all(shown.map(async p => h("div", { display: "flex", flexDirection: "column", width: w }, [
    { type: "img", props: { src: await gray(p.cover, w, hgt, p.focus), width: w, height: hgt, style: { width: w, height: hgt } } },
    h("div", { ...label, fontSize: 20, color: "#ff4d1a", marginTop: 22 }, "PART " + String(p.part).padStart(2, "0")),
    h("div", { fontFamily: "Cormorant", fontWeight: 300, fontSize: shown.length <= 2 ? 44 : 34, lineHeight: 1.08, marginTop: 8 }, plain(p.title))
  ]))));
  const lines = s.posts.filter(p => p.highlight).slice(0, 3);
  const qSize = lines.length >= 3 ? 34 : 40;
  const quotes = h("div", { display: "flex", flexDirection: "column", gap: 26 }, lines.map(p => h("div", { display: "flex", flexDirection: "column", alignItems: "center" }, [
    h("div", { fontFamily: "Cormorant", fontStyle: "italic", fontWeight: 300, fontSize: qSize, lineHeight: 1.3, textAlign: "center", color: "#0b0b0b", width: 820, justifyContent: "center", display: "flex" }, "\u201C" + plain(p.highlight) + "\u201D"),
    h("div", { ...label, fontSize: 16, color: "#9a9a9a", marginTop: 8 }, "PART " + String(p.part).padStart(2, "0"))
  ])));
  const tree = h("div", { width: 1080, height: 1920, display: "flex", flexDirection: "column", position: "relative", background: "#fafafa", color: "#0b0b0b" }, [
    h("div", { position: "absolute", top: 260, left: 110, right: 110, display: "flex", justifyContent: "space-between", ...label }, [
      h("div", { display: "flex" }, [h("span", {}, "ROHAN JINDAL"), h("span", { color: "#ff4d1a" }, ".")]),
      h("span", { color: "#6b6b6b" }, "DIARY")
    ]),
    h("div", { position: "absolute", top: 350, left: 110, width: 860, display: "flex", flexDirection: "column" }, [
      h("div", { ...label, color: "#ff4d1a", marginBottom: 24 }, "A SERIES IN " + n + " PARTS"),
      h("div", { fontFamily: "Cormorant", fontWeight: 300, fontSize: size, lineHeight: 0.98, marginBottom: 50 }, name),
      tiles
    ]),
    // link sticker slot
    h("div", { position: "absolute", top: 1205, left: 0, right: 0, display: "flex", justifyContent: "center", ...label, fontSize: 20, color: "#ff4d1a" }, "\u2193   READ " + (n === 2 ? "BOTH" : "ALL " + n) + " PARTS   \u2193"),
    h("div", { position: "absolute", top: 1400, left: 490, width: 100, height: 2, background: "#ff4d1a" }, []),
    h("div", { position: "absolute", top: 1442, left: 130, right: 130, display: "flex", justifyContent: "center" }, [quotes])
  ]);
  const svg = await satori(tree, { width: 1080, height: 1920, fonts: FONTS });
  return sharp(new Resvg(svg, { fitTo: { mode: "width", value: 1080 } }).render().asPng()).jpeg({ quality: 90 }).toBuffer();
}
const STORY_SERIES = SERIES.filter(s => s.posts.length > 1);
for (const s of STORY_SERIES) fs.writeFileSync(path.join(OUT, "stories", "series-" + s.slug + ".jpg"), await seriesStory(s));
fs.writeFileSync(path.join(OUT, "stories/index.html"), `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Story images</title>
<style>body{font:15px/1.5 system-ui,sans-serif;margin:0;padding:24px 16px;background:#fafafa;color:#0b0b0b}h1{font-weight:500;font-size:20px}.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:20px}a{color:inherit}img{width:100%;display:block;border:1px solid #e6e6e6}p{margin:8px 0 2px}small{color:#6b6b6b;word-break:break-all}</style></head>
<body><h1>Instagram story images</h1><p>Open one on your phone, press and hold to save, then add a Link sticker with the post address shown under it.</p><div class="g">
${STORY_SERIES.map(s => `<div><a href="/stories/series-${s.slug}.jpg" download><img src="/stories/series-${s.slug}.jpg" alt="${esc(s.name)}" loading="lazy"></a><p>${esc(s.name)} (series)</p><small>${BASE}/series/${s.slug}</small></div>`).join("\n")}
${POSTS.map(p => `<div><a href="/stories/${p.slug}.jpg" download><img src="/stories/${p.slug}.jpg" alt="${esc(fullTitle(p))}" loading="lazy"></a><p>${esc(fullTitle(p))}</p><small>${BASE}/blog/${p.slug}</small></div>`).join("\n")}
</div></body></html>`);

/* ---------- pages ---------- */
const DEFAULT_DESC = "Rohan Jindal — writer and street photographer from Chandigarh. Travel diaries, life lessons, photography and the book It's Already Too Late.";
const template = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const pages = [];
const add = (route, o) => pages.push({ route, ...o });

add("/", {
  title: "Rohan Jindal — Writer & Street Photographer", desc: DEFAULT_DESC, image: SITE.hero,
  html: `<h1>${esc(SITE.name)}</h1><p>${esc(SITE.intro)}</p><h2>Recent writing</h2><ul>${POSTS.slice(0, 5).map(p => `<li><a href="/blog/${p.slug}">${esc(fullTitle(p))}</a></li>`).join("")}</ul>`
});
add("/blog", {
  title: "Writing — Rohan Jindal",
  desc: "Straight up from my diary: travel stories, life lessons and the small moments that stay, by Rohan Jindal.", image: SITE.hero,
  html: `<h1>Straight up from my diary</h1>${SERIES.filter(s => s.posts.length > 1).map(s => `<h2><a href="/series/${s.slug}">${esc(s.name)}</a> — a series in ${s.posts.length} parts</h2>`).join("")}<ul>${POSTS.map(p => `<li><a href="/blog/${p.slug}">${esc(fullTitle(p))}</a> — ${esc(p.excerpt)}</li>`).join("")}</ul>`
});
for (const s of SERIES) add("/series/" + s.slug, {
  title: `${s.name} — a series by Rohan Jindal`, desc: `${s.name}, a series in ${s.posts.length} part${s.posts.length > 1 ? "s" : ""}. ${plain(s.excerpt)}`.slice(0, 200), image: s.cover || SITE.hero, date: s.latest,
  html: `<h1>${esc(s.name)}</h1><p>A series in ${s.posts.length} part${s.posts.length > 1 ? "s" : ""}, by Rohan Jindal.</p><ol>${s.posts.map(p => `<li><a href="/blog/${p.slug}">${esc(p.title)}</a> — ${esc(p.excerpt)}</li>`).join("")}</ol>`
});
for (const p of POSTS) add("/blog/" + p.slug, {
  title: `${plain(fullTitle(p))} — Rohan Jindal`, desc: plain(p.excerpt), image: p.cover || SITE.hero,
  type: "article", date: p.date, headline: plain(fullTitle(p)),
  html: `<article><h1>${esc(p.title)}</h1><p>${p.series ? `<a href="/series/${p.seriesSlug}">${esc(p.series)}</a>, part ${p.part} of ${p.of}` : "Straight Up From My Diary"} · ${fmtDate(p.date)} · by Rohan Jindal</p>${p.cover ? `<img src="${p.cover}" alt="${esc(p.title)}">` : ""}\n${p.html}</article>`
});
add("/photography", {
  title: "Photography — Rohan Jindal", desc: "Until color: street photography by Rohan Jindal.", image: PHOTOS[0] ? PHOTOS[0].src : SITE.hero,
  html: `<h1>Until color</h1><p>Street frames, light, and strangers passing through it.</p><ul>${USED_GENRES.map(g => `<li><a href="/photography/${g.slug}">${esc(g.name)}</a></li>`).join("")}</ul>${PHOTOS.slice(0, 24).map((ph, i) => `<img src="${ph.src}" alt="${esc(ph.title || "Photograph by Rohan Jindal " + (i + 1))}" loading="lazy">`).join("")}`
});
for (const g of USED_GENRES) {
  const set = PHOTOS.filter(p => p.genre === g.slug);
  add("/photography/" + g.slug, {
    title: `${g.label || g.name} photography — Rohan Jindal`, desc: `${g.blurb} ${g.label || g.name} photography by Rohan Jindal.`, image: set[0].src,
    html: `<h1>${esc(g.name)}</h1><p>${esc(g.blurb)}</p>${set.map((ph, i) => `<img src="${ph.src}" alt="${esc(ph.title || `${g.name} photograph by Rohan Jindal ${i + 1}`)}" loading="lazy">`).join("")}`
  });
}
add("/book", {
  title: `${BOOK.title} — a book by Rohan Jindal${BOOK.edition ? ` (${[BOOK.edition, (BOOK.status || "").toLowerCase()].filter(Boolean).join(", ")})` : ""}`, desc: plain((BOOK.tagline ? BOOK.tagline + " " : "") + BOOK.blurb.join(" ")).slice(0, 160), image: BOOK.cover || SITE.hero,
  html: `<h1>${esc(BOOK.title)}</h1>${BOOK.blurb.map(b => `<p>${esc(b)}</p>`).join("")}`
});
(BOOK.chapters || []).forEach((c, i) => add("/book/" + i, {
  title: `${plain(c.title)} — ${BOOK.title}`, desc: plain(c.body).slice(0, 155) + "…", image: SITE.hero,
  html: `<article><h1>${esc(c.title)}</h1>${mdBody(c.body)}</article>`
}));
if (ABOUT) add("/about", {
  title: "About Rohan Jindal — writer, photographer and explorer",
  desc: "Rohan Jindal is a writer and photographer from Chandigarh who wrote his first novel, It's Already Too Late, at sixteen. " + ABOUT.intro,
  image: ABOUT.photo || SITE.hero,
  html: `<h1>${esc(ABOUT.title)}</h1><p>${esc(ABOUT.intro)}</p><ul>${ABOUT.facts.map(x => `<li>${esc(x.label)}: ${esc(x.value)}</li>`).join("")}</ul>${ABOUT.html}${ABOUT.quote ? `<blockquote>${esc(ABOUT.quote)}</blockquote>` : ""}`
});
if (WORK) add("/work", {
  title: "Work — Rohan Jindal: studies, experience and certifications",
  desc: ("Rohan Jindal, Computer Science student at Chandigarh University, camera operator and AI hackathon winner. " + WORK.intro).slice(0, 200),
  image: SITE.hero,
  html: `<h1>${esc(WORK.title)}</h1><p>${esc(WORK.intro)}</p>${WORK.highlight ? `<h2>${esc(WORK.highlight.eyebrow)}</h2><p>${esc(WORK.highlight.text)}</p>` : ""}<h2>Education</h2><ul>${WORK.education.map(e => `<li>${esc(e.degree)}, ${esc(e.school)} (${esc(e.dates)})</li>`).join("")}</ul><h2>Experience</h2><ul>${WORK.experience.map(e => `<li>${esc(e.role)}, ${esc(e.org)} (${esc(e.dates)})</li>`).join("")}</ul><h2>Certifications</h2><ul>${WORK.certifications.map(c => `<li>${esc(c.name)} — ${esc(c.issuer)}</li>`).join("")}</ul><h2>Skills</h2><p>${esc(WORK.skills.flatMap(s => s.items).join(", "))}</p>`
});
if (ATLAS) add("/atlas", {
  title: "Atlas — the places Rohan Jindal has travelled", desc: (ATLAS.intro + " " + ATLAS.places.map(p => p.name).join(", ") + ".").slice(0, 200), image: SITE.hero,
  html: `<h1>${esc(ATLAS.title)}</h1><p>${esc(ATLAS.intro)}</p><ul>${ATLAS.places.map(p => `<li>${esc(p.name)}${p.state ? ", " + esc(p.state) : ""}: ${esc(p.note)}</li>`).join("")}</ul>`
});
add("/elsewhere", {
  title: "Elsewhere — Rohan Jindal", desc: "Find Rohan Jindal on Instagram, LinkedIn and Linktree.", image: SITE.hero,
  html: `<h1>Find me out there</h1><ul>${SITE.links.filter(l => l.url).map(l => `<li><a href="${esc(l.url)}">${esc(l.label)} — ${esc(l.handle)}</a></li>`).join("")}</ul>`
});

add("/postcard", {
  title: "Send a postcard — Rohan Jindal", desc: "Pick one of Rohan Jindal's street photographs, write a note, and send it to someone as a postcard.", image: PHOTOS[0] ? PHOTOS[0].src : SITE.hero,
  html: `<h1>Send a postcard</h1><p>Pick one of my photographs, write a few lines, and send it to someone as a link.</p>`
});
for (const ph of PHOTOS) add("/postcard/" + ph.src.split("/").pop().replace(/\.\w+$/, ""), {
  title: "A postcard for you — Rohan Jindal", desc: "Someone sent you a postcard: " + (ph.title || "a photograph by Rohan Jindal") + " Tap to read it.", image: ph.src, nosite: true,
  html: `<h1>A postcard for you</h1><img src="${ph.src}" alt="${esc(ph.title || "Photograph by Rohan Jindal")}">`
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
    ...(pg.nosite ? [`<meta name="robots" content="noindex">`] : []),
    `<meta name="twitter:card" content="summary_large_image">`,
    `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`
  ].join("\n");
}
const render = pg => template
  .replace(/<title>[\s\S]*?<\/title>\s*<meta name="description"[^>]*>/, headFor(pg))
  .replace(/<main id="view" tabindex="-1"><\/main>/, `<main id="view" tabindex="-1">\n${pg.html}\n</main>`);

for (const pg of pages) {
  const file = path.join(OUT, pg.route === "/" ? "index.html" : pg.route.slice(1) + ".html");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, render(pg));
}
fs.writeFileSync(path.join(OUT, "404.html"), render({ route: "/404", title: "Not found — Rohan Jindal", desc: DEFAULT_DESC, image: SITE.hero, html: "<h1>Nothing here.</h1>" }).replace(/<link rel="canonical"[^>]*>\n/, ""));

const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(OUT, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  pages.filter(pg => !pg.nosite).map(pg => `  <url><loc>${BASE}${pg.route === "/" ? "/" : pg.route}</loc><lastmod>${pg.date || today}</lastmod></url>`).join("\n") + `\n</urlset>\n`);
fs.writeFileSync(path.join(OUT, "robots.txt"), `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /stories\n\nSitemap: ${BASE}/sitemap.xml\n`);

const mb = n => (n / 1048576).toFixed(1) + " MB";
console.log(`Built ${pages.length} pages, ${POSTS.length} posts, ${PHOTOS.length} gallery photos, ${POSTS.length} story images.`);
console.log(`Images: ${mb(before)} -> ${mb(after)}`);
