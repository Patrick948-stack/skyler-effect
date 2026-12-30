// More page: three short lists from window.SITE.more. Every URL comes from data/sources.json.
(() => {
  const root = document.getElementById("more");
  const M = window.SITE && window.SITE.more;
  if (!M) { root.insertAdjacentHTML("beforeend", `<p>data/site-data.js is missing. Run <code>python3 tools/build-data.py</code>.</p>`); return; }
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // The title is the link; one line says which claim on the site it supports.
  const item = (it) => `
    <li>
      <span class="tag">${esc(it.tag)}</span>
      <p class="item-title"><strong>${esc(it.who)}</strong>, <a class="item-title-link" href="${esc(it.url)}" target="_blank" rel="noopener">${it.plainTitle ? esc(it.title) : `<em>${esc(it.title)}</em>`}<span class="visually-hidden"> (opens in a new tab)</span> <span aria-hidden="true">↗</span></a></p>
      ${it.supports ? `<p class="item-line"><strong>Supports:</strong> ${esc(it.supports)}</p>` : it.line ? `<p class="item-line">${esc(it.line)}</p>` : ""}
      ${it.linkLabel || it.note ? `<p class="item-link item-note">${esc([it.linkLabel, it.note].filter(Boolean).join("; "))}</p>` : ""}
    </li>`;

  root.insertAdjacentHTML("beforeend", `<p class="lede">Further reading, grouped by how you might use it. For every source behind the site's claims and images, see the <a href="works-cited.html">Works Cited</a>.</p>`);
  root.insertAdjacentHTML("beforeend", M.lists.map((l) => `
    <h2 class="section-title">${esc(l.title)}</h2>
    <ul class="link-list">${l.items.map(item).join("")}</ul>`).join(""));
})();
