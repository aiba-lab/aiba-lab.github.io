// サイト内検索：search-index.json を読み込んで、ブラウザの中で探す（外には何も送らない）
(() => {
  const q = document.getElementById("q");
  const list = document.getElementById("results");
  const count = document.getElementById("count");
  const norm = (s) => String(s || "").normalize("NFKC").toLowerCase();
  const escHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  let data = [];

  function mark(text, terms) {
    let out = escHtml(text);
    for (const t of terms) {
      if (!t) continue;
      const re = new RegExp(escHtml(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
      out = out.replace(re, (m) => `<mark>${m}</mark>`);
    }
    return out;
  }

  function snippet(body, terms) {
    const nb = norm(body);
    let at = -1;
    for (const t of terms) { const i = nb.indexOf(t); if (i >= 0 && (at < 0 || i < at)) at = i; }
    if (at < 0) return body.slice(0, 90) + (body.length > 90 ? "…" : "");
    const from = Math.max(0, at - 40);
    return (from > 0 ? "…" : "") + body.slice(from, from + 120) + (from + 120 < body.length ? "…" : "");
  }

  function run() {
    const raw = q.value.trim();
    const terms = norm(raw).split(/\s+/).filter(Boolean);
    history.replaceState(null, "", raw ? `?q=${encodeURIComponent(raw)}` : location.pathname);
    if (!terms.length) { list.innerHTML = ""; count.textContent = `${data.length} 件のページから探せます`; return; }
    const hits = data
      .map((p) => {
        const hay = norm([p.t, p.s, p.g.join(" "), p.d, p.k, p.b].join(" "));
        if (!terms.every((t) => hay.includes(t))) return null;
        const score = terms.reduce((n, t) => n + (norm(p.t).includes(t) ? 5 : 0) + (norm(p.g.join(" ")).includes(t) ? 3 : 0) + hay.split(t).length - 1, 0);
        return { p, score };
      })
      .filter(Boolean)
      .sort((a, b) => b.score - a.score || (a.p.d < b.p.d ? 1 : -1));
    count.textContent = hits.length ? `${hits.length} 件見つかりました` : "見つかりませんでした。別の言葉で試してみてください";
    list.innerHTML = hits.map(({ p }) => `<li><a href="${p.u}"><span class="kind">${escHtml(p.k)}</span><time>${escHtml(p.d)}</time><strong>${mark(p.t, terms)}</strong><span class="snip">${mark(snippet(p.b, terms), terms)}</span></a></li>`).join("");
  }

  document.querySelectorAll(".chips button").forEach((b) => b.addEventListener("click", () => { q.value = b.textContent; run(); q.focus(); }));
  q.addEventListener("input", run);
  fetch("search-index.json").then((r) => r.json()).then((d) => {
    data = d;
    const init = new URLSearchParams(location.search).get("q");
    if (init) q.value = init;
    run();
  }).catch(() => { count.textContent = "検索の準備に失敗しました（ページを読み込み直してください）"; });
})();
