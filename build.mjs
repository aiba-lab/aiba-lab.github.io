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
fs.mkdirSync(path.join(ROOT, "content/logs"), { recursive: true });
const logs = readDir("logs").sort((a, b) => (a.slug < b.slug ? 1 : -1));
for (const l of logs) { l.date = l.date || l.slug; l.title = l.title || `${l.slug.replaceAll("-", ".")} のあいばログ`; }

// ---- 個人情報チェック ----
// 公開しない言葉の一覧はリポジトリの外（~/.config/aiba-portfolio/private-words.txt、1行1語）に置く。
// 一覧そのものを公開しないため。メールアドレス・電話番号の形は一覧が無くても止める。
const PRIVATE_FILE = path.join(process.env.HOME || "", ".config/aiba-portfolio/private-words.txt");
const privateWords = fs.existsSync(PRIVATE_FILE)
  ? fs.readFileSync(PRIVATE_FILE, "utf8").split("\n").map((w) => w.trim()).filter((w) => w && !w.startsWith("#"))
  : [];
const PATTERNS = [
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "メールアドレス"],
  [/0\d{1,4}-\d{1,4}-\d{3,4}/g, "電話番号"],
];
const ALLOW = [/users\.noreply\.github\.com/, /^noreply@/];
function privacyCheck() {
  const problems = [];
  const files = ["site.json", ...["works", "notes", "logs"].flatMap((k) => fs.readdirSync(path.join(ROOT, "content", k)).filter((f) => f.endsWith(".md")).map((f) => `${k}/${f}`))];
  for (const f of files) {
    const text = fs.readFileSync(path.join(ROOT, "content", f), "utf8");
    const lower = text.toLowerCase();
    for (const w of privateWords) if (lower.includes(w.toLowerCase())) problems.push(`${f}：公開しない言葉が入っています（一覧の「${w.slice(0, 2)}…」）`);
    for (const [re, label] of PATTERNS) for (const m of text.match(re) || []) if (!ALLOW.some((a) => a.test(m))) problems.push(`${f}：${label}らしきもの「${m}」`);
  }
  if (!privateWords.length) console.warn(`注意：${PRIVATE_FILE} が無いので、名前などのチェックはしていません`);
  if (problems.length) {
    console.error("個人情報のチェックで止めました。直してからもう一度書き出してください：\n- " + problems.join("\n- "));
    process.exit(1);
  }
}
privacyCheck();
const plain = (html) => html.replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim();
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
<nav><a href="${up}index.html#works">作品</a><a href="${up}notes/index.html">AI 活用術</a><a href="${up}logs/index.html">ログ</a><a class="sbtn" href="${up}search.html" aria-label="検索">🔍</a><a class="xbtn" href="${esc(site.links[0].url)}">X</a></nav></header>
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
  return `<li><a href="${up}${n.kind}/${n.slug}.html"><time>${fmt(n.date)}</time><strong>${esc(n.title)}</strong><span>${esc(n.summary)}</span></a></li>`;
}

// 書き出し
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, "works"), { recursive: true });
fs.mkdirSync(path.join(OUT, "notes"), { recursive: true });
fs.mkdirSync(path.join(OUT, "logs"), { recursive: true });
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
<p class="more"><a href="notes/index.html">記事をすべて見る →</a></p></section>
<section id="logs"><h2>あいばログ</h2><p class="lead">その日 AI と何をしたかの、かんたんな日報です。<a href="search.html">検索</a>で「釣り」「Gemini」などを探せます。</p><ul class="notes">${logs.slice(0, 3).map((n) => noteRow(n)).join("")}</ul>
<p class="more"><a href="logs/index.html">ログをすべて見る →</a></p></section>`;
fs.writeFileSync(path.join(OUT, "index.html"), page({ desc: site.bio, body: home }));

fs.writeFileSync(path.join(OUT, "notes/index.html"), page({
  title: "AI 活用術", desc: "Claude・Gemini・Antigravity を使った、AI の使い方の記録。", depth: 1,
  body: `<section><h1 class="page-title">AI 活用術</h1><p class="lead">AI をチームで回して、ゲームや 3D 作品を作るときの使い方を書いていきます。</p><ul class="notes">${notes.map((n) => noteRow(n, "../")).join("")}</ul></section>`,
}));

fs.writeFileSync(path.join(OUT, "logs/index.html"), page({
  title: "あいばログ", desc: "その日 AI と何をしたかの、かんたんな日報。", depth: 1,
  body: `<section><h1 class="page-title">あいばログ</h1><p class="lead">その日 AI と何をしたかの、かんたんな日報です。X の #あいばログ の、ちょっと長い版。</p><ul class="notes">${logs.map((n) => noteRow(n, "../")).join("")}</ul></section>`,
}));

// 検索：全ページの本文を1つの JSON にまとめ、search.html がブラウザの中で探す
const KIND_NAME = { works: "作品", notes: "AI 活用術", logs: "あいばログ" };
const index = [...works, ...notes, ...logs].map((i) => ({
  k: KIND_NAME[i.kind], t: i.title, d: fmt(i.date), u: `${i.kind}/${i.slug}.html`, s: i.summary || "", g: i.tags, b: plain(i.html),
}));
fs.writeFileSync(path.join(OUT, "search-index.json"), JSON.stringify(index));
fs.writeFileSync(path.join(OUT, "search.html"), page({
  title: "検索", desc: "作品・AI 活用術・あいばログをまとめて検索。",
  body: `<section class="search"><h1 class="page-title">検索</h1>
<p class="lead">作品・AI 活用術・あいばログの中身を、全部まとめて探せます。言葉をスペースで区切ると、全部を含むものだけ出ます。</p>
<input id="q" type="search" placeholder="例：Gemini　釣り　12.07" autocomplete="off" autofocus>
<p class="chips">${["Gemini", "Claude", "ソレイア諸島", "釣り", "3Dプリント", "T3 Code"].map((w) => `<button type="button">${esc(w)}</button>`).join("")}</p>
<p id="count" class="meta"></p><ul id="results" class="results"></ul></section>
<script src="assets/search.js" defer></script>`,
}));

for (const item of [...works, ...notes, ...logs]) {
  const isWork = item.kind === "works";
  const back = isWork ? `<a href="../index.html#works">← 作品の一覧</a>` : item.kind === "logs" ? `<a href="index.html">← ログの一覧</a>` : `<a href="index.html">← 記事の一覧</a>`;
  const body = `<article class="post">
  <p class="crumb">${back}</p>
  <h1>${esc(item.title)}</h1>
  <p class="meta"><time>${fmt(item.date)}</time></p>${tagList(item.tags)}
  ${item.summary ? `<p class="lead">${esc(item.summary)}</p>` : ""}
  <div class="prose">${item.html}</div>
  <p class="crumb end">${back}</p>
</article>`;
  fs.writeFileSync(path.join(OUT, item.kind, `${item.slug}.html`), page({ title: item.title, desc: item.summary, body, depth: 1, image: item.cover || "og.jpg" }));
}
console.log(`作品 ${works.length} 件、記事 ${notes.length} 件、ログ ${logs.length} 件を docs/ に書き出しました（個人情報チェック：OK）`);
