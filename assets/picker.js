/* Vehicle picker on the home page: make -> model -> year, from data.json. No network calls but that file. */
"use strict";
(function () {
  const $ = id => document.getElementById(id);
  const mk = $("pick-make"), md = $("pick-model"), yr = $("pick-year"), out = $("pick-results");
  if (!mk) return;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
  const badge = r => r === "yes" ? '<span class="badge yes">Refunds past repairs</span>'
    : r === "no" ? '<span class="badge no">No refund for past repairs</span>' : '<span class="badge maybe">Refund: see the bulletin</span>';
  const opts = (sel, items, first) => { sel.innerHTML = `<option value="">${first}</option>` + items.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join(""); };
  fetch("data.json").then(r => r.json()).then(data => {
    opts(mk, Object.entries(data.makes).map(([k, m]) => [k, m.n]).sort((a, b) => a[1].localeCompare(b[1])), "Choose…");
    const show = () => {
      const m = data.makes[mk.value], mod = m && m.models[md.value];
      if (!mod) { out.innerHTML = m ? `<p><a href="m/${esc(m.s)}.html">All ${esc(m.n)} programs</a></p>` : ""; return; }
      const ids = new Set();
      Object.entries(mod.y).forEach(([y, list]) => { if (!yr.value || y === yr.value || y === "") list.forEach(i => ids.add(i)); });
      const rows = [...ids].map(i => [i, data.programs[i]]).filter(x => x[1]).sort((a, b) => b[1].d.localeCompare(a[1].d));
      out.innerHTML = rows.length ? `<p>${rows.length} program${rows.length > 1 ? "s" : ""} for the ${esc(yr.value)} ${esc(m.n)} ${esc(mod.n)}:</p>` +
        rows.map(([i, p]) => `<article class="card"><h3><a href="p/${esc(i)}.html">${esc(p.t)}</a></h3><p>${badge(p.r)} <span class="meta">filed ${esc(p.d)}</span></p></article>`).join("") +
        `<p><a href="m/${esc(m.s)}/${esc(mod.s)}.html">Every ${esc(m.n)} ${esc(mod.n)} program by year</a></p>`
        : `<p>No warranty extension filed for this year. <a href="m/${esc(m.s)}/${esc(mod.s)}.html">See other years</a>.</p>`;
    };
    mk.onchange = () => {
      const m = data.makes[mk.value];
      md.disabled = !m; yr.disabled = true; opts(yr, [], "Any year");
      opts(md, m ? Object.entries(m.models).map(([k, x]) => [k, x.n]).sort((a, b) => a[1].localeCompare(b[1])) : [], "Choose…");
      show();
    };
    md.onchange = () => {
      const m = data.makes[mk.value], mod = m && m.models[md.value];
      yr.disabled = !mod;
      opts(yr, mod ? Object.keys(mod.y).filter(Boolean).sort().reverse().map(y => [y, y]) : [], "Any year");
      show();
    };
    yr.onchange = show;
  }).catch(() => { out.textContent = "Could not load the vehicle list. Browse by make below."; });
})();
