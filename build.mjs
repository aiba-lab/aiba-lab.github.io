// content/ の Markdown から docs/ に静的なサイトを書き出す。
// 使い方：node build.mjs   （作品は content/works、記事は content/notes に .md を足すだけ）
import fs from "node:fs";
import path from "node:path";
import { marked } from "marked";

const ROOT = path.dirname(new URL(import.meta.url).pathname);
const OUT = path.join(ROOT, "docs");
const site = JSON.parse(fs.readFileSync(path.join(ROOT, "content/site.json"), "utf8"));

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function readDir(kind) {
  const dir = path.join(ROOT, "content", kind);
  return fs.readdirSync(dir).filter((f) => f.endsWith(".md")).map((f) => {
    const raw = fs.readFileSync(path.join(dir, f), "utf8");
    const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    const meta = {};
    for (const line of (m ? m[1] : "").split("\n")) {
      const i = line.indexOf(":");
      if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^"(.*)"$/, "$1");
    }
    meta.tags = (meta.tags || "").split(",").map((t) => t.trim()).filter(Boolean);
    meta.slug = f.replace(/\.md$/, "");
    meta.kind = kind;
    meta.html = marked.parse(m ? m[2] : raw);
    return meta;
  });
}

const works = readDir("works").sort((a, b) => Number(a.order || 99) - Number(b.order || 99));
const notes = readDir("notes").sort((a, b) => (a.date < b.date ? 1 : -1));
const fmt = (d) => (d || "").replaceAll("-", ".");

function page({ title, desc, body, depth = 0, image = "og.jpg" }) {
  const up = depth ? "../" : "";
  const full = title ? `${title} ｜ ${site.name}` : `${site.name} ｜ ${site.tagline}`;
  return `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(full)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:title" content="${esc(full)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(site.url + "assets/img/" + image)}">
<meta property="og:type" content="website">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="${esc(site.handle)}">
<link rel="icon" href="${up}assets/img/avatar.jpg">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Zen+Maru+Gothic:wght@500;700;900&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${up}assets/style.css">
</head>
<body>
<header class="bar"><a class="brand" href="${up}index.html"><img src="${up}assets/img/avatar.jpg" alt="">${esc(site.name)}</a>
<nav><a href="${up}index.html#works">作品</a><a href="${up}notes/index.html">AI 活用術</a><a class="xbtn" href="${esc(site.links[0].url)}">X</a></nav></header>
<main>${body}</main>
<footer><p>連絡は <a href="${esc(site.links[0].url)}">X（${esc(site.handle)}）</a> の DM へどうぞ。</p><p class="small">© ${new Date().getFullYear()} ${esc(site.name)}</p></footer>
</body>
</html>
`;
}

const tagList = (tags) => (tags.length ? `<ul class="tags">${tags.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : "");

function workCard(w) {
  const cover = w.cover
    ? `<img src="assets/img/${esc(w.cover)}" alt="" loading="lazy">`
    : `<div class="nocover" aria-hidden="true">${esc(w.icon || w.title.slice(0, 1))}</div>`;
  return `<a class="card" href="works/${w.slug}.html">${cover}<div class="card-body"><h3>${esc(w.title)}</h3><p>${esc(w.summary)}</p>${tagList(w.tags)}</div></a>`;
}

function noteRow(n, up = "") {
  return `<li><a href="${up}notes/${n.slug}.html"><time>${fmt(n.date)}</time><strong>${esc(n.title)}</strong><span>${esc(n.summary)}</span></a></li>`;
}

// 書き出し
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, "works"), { recursive: true });
fs.mkdirSync(path.join(OUT, "notes"), { recursive: true });
fs.cpSync(path.join(ROOT, "assets"), path.join(OUT, "assets"), { recursive: true });
fs.writeFileSync(path.join(OUT, ".nojekyll"), "");

const links = site.links.map((l) => `<a class="link${l.main ? " main" : ""}" href="${esc(l.url)}"><b>${esc(l.label)}</b><span>${esc(l.sub)}</span></a>`).join("");
const home = `
<section class="hero">
  <img class="avatar" src="assets/img/avatar.jpg" alt="${esc(site.name)}">
  <h1>${esc(site.name)}</h1>
  <p class="tagline">${esc(site.tagline)}</p>
  <p class="bio">${esc(site.bio)}</p>
  <div class="links">${links}</div>
</section>
<section id="works"><h2>作品</h2><div class="grid">${works.map(workCard).join("")}</div></section>
<section id="notes"><h2>AI 活用術</h2><ul class="notes">${notes.slice(0, 5).map((n) => noteRow(n)).join("")}</ul>
<p class="more"><a href="notes/index.html">記事をすべて見る →</a></p></section>`;
fs.writeFileSync(path.join(OUT, "index.html"), page({ desc: site.bio, body: home }));

fs.writeFileSync(path.join(OUT, "notes/index.html"), page({
  title: "AI 活用術", desc: "Claude・Gemini・Antigravity を使った、AI の使い方の記録。", depth: 1,
  body: `<section><h1 class="page-title">AI 活用術</h1><p class="lead">AI をチームで回して、ゲームや 3D 作品を作るときの使い方を書いていきます。</p><ul class="notes">${notes.map((n) => noteRow(n, "../")).join("")}</ul></section>`,
}));

for (const item of [...works, ...notes]) {
  const isWork = item.kind === "works";
  const back = isWork ? `<a href="../index.html#works">← 作品の一覧</a>` : `<a href="index.html">← 記事の一覧</a>`;
  const body = `<article class="post">
  <p class="crumb">${back}</p>
  <h1>${esc(item.title)}</h1>
  <p class="meta"><time>${fmt(item.date)}</time></p>${tagList(item.tags)}
  <p class="lead">${esc(item.summary)}</p>
  <div class="prose">${item.html}</div>
  <p class="crumb end">${back}</p>
</article>`;
  fs.writeFileSync(path.join(OUT, item.kind, `${item.slug}.html`), page({ title: item.title, desc: item.summary, body, depth: 1, image: item.cover || "og.jpg" }));
}
console.log(`作品 ${works.length} 件、記事 ${notes.length} 件を docs/ に書き出しました`);
