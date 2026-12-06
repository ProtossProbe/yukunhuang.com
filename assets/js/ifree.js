/* =============================================================================
   Free-inclination lookup — fast client-side search / sort / plot over the
   published CSV (download/ifree/ifree_release.csv). No dependencies.
   ============================================================================= */
(function () {
  "use strict";

  var tool = document.getElementById("ifree-tool");
  if (!tool) return;

  var COLUMNS = [
    { key: "Name", title: "Full Name", type: "name" },
    { key: "RESO", title: "RESO", type: "reso", num: true },
    { key: "Ifree", title: "Free Inclination (deg)", num: true, hl: true },
    { key: "IfreeRange", title: "Free Inclination Range (deg)", num: true },
    { key: "a", title: "a (au)", num: true },
    { key: "e", title: "e", num: true },
    { key: "inc", title: "Inclination (deg)", num: true },
    { key: "Omega", title: "Omega (deg)", num: true },
    { key: "omega", title: "omega (deg)", num: true },
    { key: "M", title: "M (deg)", num: true },
    { key: "dist", title: "Distance (au)", num: true },
    { key: "H", title: "H (mag)", num: true },
    { key: "qForced", title: "Forced q (deg)", num: true },
    { key: "pForced", title: "Forced p (deg)", num: true },
    { key: "OSSOS", title: "OSSOS++" },
    { key: "DES", title: "DES" },
    { key: "ID", title: "ID" }
  ];

  var $ = function (sel) { return tool.querySelector(sel); };
  var input = $("#ifree-q");
  var table = $("#ifree-table");
  var thead = table.querySelector("thead");
  var tbody = table.querySelector("tbody");
  var countEl = $("#ifree-count");
  var pager = $("#ifree-pager");
  var perPageEl = $("#ifree-per-page");
  var classBtns = tool.querySelectorAll("[data-class]");
  var canvas = $("#ifree-plot");
  var tip = $("#ifree-tip");

  var rows = [];
  var filtered = [];
  var state = { q: "", cls: "all", sortKey: null, sortDir: 1, page: 0, perPage: 25 };

  var nf = new Intl.NumberFormat("en-US");

  /* ---------- helpers ---------- */
  function resoLabel(v) {
    var n = Number(v);
    if (n === -1) return { text: "scattering", cls: "scat" };
    if (n === 0) return { text: "classical", cls: "cls" };
    var s = String(Math.abs(n));
    // split "74" -> 7:4, "1910" -> 19:10 ; pick p > q, ratio in (1, 3]
    for (var i = 1; i < s.length; i++) {
      var p = s.slice(0, i), q = s.slice(i);
      if (q[0] === "0") continue;
      var r = Number(p) / Number(q);
      if (r > 1 && r <= 3) return { text: p + ":" + q, cls: "res" };
    }
    return { text: s, cls: "res" };
  }

  function classOf(r) {
    return r.RESO === -1 ? "scattering" : r.RESO === 0 ? "classical" : "resonant";
  }

  function compact(s) { return s.toLowerCase().replace(/[\s()_-]+/g, ""); }

  function escapeHTML(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  }

  /* ---------- data ---------- */
  function parseCSV(text) {
    var lines = text.replace(/\r/g, "").split("\n").filter(Boolean);
    var head = lines.shift().split(",");
    return lines.map(function (line, idx) {
      var cells = line.split(",");
      var o = { _i: idx };
      head.forEach(function (h, j) { o[h] = cells[j]; });
      o.RESO = Number(o.RESO);
      o._a = Number(o.a);
      o._I = Number(o.Ifree);
      o._name = o.Name.toLowerCase();
      o._compact = compact(o.Name) + " " + String(o.ID).toLowerCase();
      o._reso = resoLabel(o.RESO);
      o._class = classOf(o);
      return o;
    });
  }

  /* ---------- filtering / sorting ---------- */
  function applyFilter() {
    var q = state.q.trim().toLowerCase();
    var cq = compact(q);
    var resoQ = /^\d+\s*:\s*\d+$/.test(q) ? q.replace(/\s/g, "") : null;
    filtered = rows.filter(function (r) {
      if (state.cls !== "all" && r._class !== state.cls) return false;
      if (!q) return true;
      if (resoQ) return r._reso.text === resoQ;
      return r._name.indexOf(q) !== -1 || (cq && r._compact.indexOf(cq) !== -1);
    });
    if (state.sortKey) {
      var col = COLUMNS.filter(function (c) { return c.key === state.sortKey; })[0];
      var dir = state.sortDir;
      filtered.sort(function (a, b) {
        if (col.num) return (Number(a[col.key]) - Number(b[col.key])) * dir;
        return String(a[col.key]).localeCompare(String(b[col.key]), "en", { numeric: true }) * dir;
      });
    }
    var maxPage = Math.max(0, Math.ceil(filtered.length / state.perPage) - 1);
    if (state.page > maxPage) state.page = maxPage;
  }

  /* ---------- rendering ---------- */
  function renderHead() {
    thead.innerHTML = "<tr>" + COLUMNS.map(function (c) {
      var sorted = state.sortKey === c.key;
      var aria = sorted ? (state.sortDir > 0 ? "ascending" : "descending") : "none";
      return '<th scope="col" aria-sort="' + aria + '" class="' + (c.num ? "num" : "") + (c.hl ? " hl" : "") + (c.type === "name" ? " sticky" : "") + '">' +
        '<button type="button" data-sort="' + c.key + '">' + escapeHTML(c.title) +
        '<span class="sort-ind" aria-hidden="true">' + (sorted ? (state.sortDir > 0 ? "↑" : "↓") : "↕") + "</span></button></th>";
    }).join("") + "</tr>";
  }

  function renderBody() {
    var start = state.page * state.perPage;
    var slice = filtered.slice(start, start + state.perPage);
    if (!slice.length) {
      tbody.innerHTML = '<tr class="empty"><td colspan="' + COLUMNS.length + '">No TNOs match “' + escapeHTML(state.q) + "”. Try a number (486958), a name (Arrokoth) or a designation (2014 MU69).</td></tr>";
      return;
    }
    var html = "";
    for (var i = 0; i < slice.length; i++) {
      var r = slice[i];
      html += "<tr>";
      for (var j = 0; j < COLUMNS.length; j++) {
        var c = COLUMNS[j];
        var v = r[c.key];
        if (c.type === "name") {
          html += '<td class="sticky name">' + escapeHTML(v) + "</td>";
        } else if (c.type === "reso") {
          html += '<td class="num"><span class="reso reso--' + r._reso.cls + '" title="RESO = ' + v + '">' + r._reso.text + "</span></td>";
        } else {
          html += '<td class="' + (c.num ? "num" : "") + (c.hl ? " hl" : "") + '">' + escapeHTML(v) + "</td>";
        }
      }
      html += "</tr>";
    }
    tbody.innerHTML = html;
  }

  function renderStatus() {
    var n = filtered.length;
    if (!n) { countEl.textContent = "No matches"; return; }
    var start = state.page * state.perPage + 1;
    var end = Math.min(n, start + state.perPage - 1);
    var total = rows.length;
    var txt = n === total
      ? "Showing " + nf.format(start) + "–" + nf.format(end) + " of " + nf.format(total) + " TNOs"
      : nf.format(n) + " match" + (n === 1 ? "" : "es") + " · showing " + nf.format(start) + "–" + nf.format(end);
    countEl.textContent = txt;
  }

  function renderPager() {
    var pages = Math.ceil(filtered.length / state.perPage);
    if (pages <= 1) { pager.innerHTML = ""; return; }
    var p = state.page;
    var items = [];
    var add = function (i) { items.push(i); };
    add(0);
    for (var i = Math.max(1, p - 1); i <= Math.min(pages - 2, p + 1); i++) add(i);
    add(pages - 1);
    items = items.filter(function (v, idx, arr) { return arr.indexOf(v) === idx; }).sort(function (a, b) { return a - b; });
    var html = '<button type="button" data-page="' + (p - 1) + '"' + (p === 0 ? " disabled" : "") + ' aria-label="Previous page">‹</button>';
    var prev = -1;
    items.forEach(function (i) {
      if (i - prev > 1) html += '<span class="gap">…</span>';
      html += '<button type="button" data-page="' + i + '"' + (i === p ? ' aria-current="page"' : "") + ">" + (i + 1) + "</button>";
      prev = i;
    });
    html += '<button type="button" data-page="' + (p + 1) + '"' + (p >= pages - 1 ? " disabled" : "") + ' aria-label="Next page">›</button>';
    pager.innerHTML = html;
  }

  /* ---------- a–I_free scatter plot ---------- */
  var plot = { W: 0, H: 0, pad: { l: 44, r: 14, t: 12, b: 30 }, aMin: 39, aMax: 48, iMin: 0, iMax: 50, pts: [] };
  var hover = null;

  function plotColors() {
    var cs = getComputedStyle(document.documentElement);
    var g = function (n) { return cs.getPropertyValue(n).trim(); };
    return { text: g("--text"), faint: g("--text-faint"), line: g("--line-strong"), c1: g("--c1"), c2: g("--c2"), c3: g("--c3"), muted: g("--text-muted") };
  }

  function sizePlot() {
    if (!canvas) return;
    var rect = canvas.getBoundingClientRect();
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    plot.W = rect.width;
    plot.H = rect.height;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    canvas.getContext("2d").setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function px(a) { var p = plot.pad; return p.l + (a - plot.aMin) / (plot.aMax - plot.aMin) * (plot.W - p.l - p.r); }
  function py(I) { var p = plot.pad; return plot.H - p.b - (Math.min(I, plot.iMax) - plot.iMin) / (plot.iMax - plot.iMin) * (plot.H - p.t - p.b); }

  function drawPlot() {
    if (!canvas || !plot.W) return;
    var ctx = canvas.getContext("2d");
    var C = plotColors();
    var p = plot.pad;
    ctx.clearRect(0, 0, plot.W, plot.H);
    ctx.font = "500 11px 'DM Mono', ui-monospace, monospace";
    ctx.lineWidth = 1;

    // grid + axes
    ctx.strokeStyle = C.line;
    ctx.fillStyle = C.faint;
    ctx.globalAlpha = 0.5;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (var I = 0; I <= plot.iMax; I += 10) {
      var y = Math.round(py(I)) + 0.5;
      ctx.beginPath(); ctx.moveTo(p.l, y); ctx.lineTo(plot.W - p.r, y); ctx.stroke();
      ctx.globalAlpha = 1; ctx.fillText(I + "°", p.l - 8, y); ctx.globalAlpha = 0.5;
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    var narrowPlot = plot.W < 560;
    for (var a = 40; a <= 47; a++) {
      if (narrowPlot && a === 47) continue; // leave room for the axis label
      var x = Math.round(px(a)) + 0.5;
      ctx.globalAlpha = 1;
      ctx.fillText(a, x, plot.H - p.b + 8);
    }
    // resonance locations
    var res = [{ a: 39.45, t: "3:2" }, { a: 42.3, t: "5:3" }, { a: 43.7, t: "7:4" }, { a: 47.7, t: "2:1" }];
    ctx.setLineDash([2, 4]);
    ctx.textBaseline = "top";
    res.forEach(function (r) {
      var x = Math.round(px(r.a)) + 0.5;
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = C.c2;
      ctx.beginPath(); ctx.moveTo(x, p.t); ctx.lineTo(x, plot.H - p.b); ctx.stroke();
      ctx.globalAlpha = 0.8;
      ctx.fillStyle = C.c2;
      ctx.fillText(r.t, x, p.t + 2);
    });
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    ctx.fillStyle = C.faint;
    ctx.textAlign = "right";
    ctx.fillText("a (au)", plot.W - p.r, plot.H - p.b + 8);

    // points: background (all), then highlighted subset
    var isAll = filtered.length === rows.length;
    var hl = {};
    if (!isAll) filtered.forEach(function (r) { hl[r._i] = true; });
    // COLORS order from the plot palette: classical, resonant, scattering
    var col = { classical: C.c1, resonant: C.c2, scattering: C.c3 };
    plot.pts = [];
    ["scattering", "classical", "resonant"].forEach(function (k) {
      ctx.fillStyle = col[k];
      ctx.globalAlpha = isAll ? 0.6 : 0.12;
      ctx.beginPath();
      rows.forEach(function (r) {
        if (r._class !== k) return;
        var x = px(r._a), y = py(r._I);
        plot.pts.push({ x: x, y: y, r: r });
        ctx.moveTo(x + 1.6, y);
        ctx.arc(x, y, 1.6, 0, Math.PI * 2);
      });
      ctx.fill();
    });
    if (!isAll && filtered.length) {
      var few = filtered.length <= 30;
      ["scattering", "classical", "resonant"].forEach(function (k) {
        ctx.fillStyle = col[k];
        ctx.globalAlpha = 0.95;
        ctx.beginPath();
        filtered.forEach(function (r) {
          if (r._class !== k) return;
          var x = px(r._a), y = py(r._I), rad = few ? 3.6 : 2;
          ctx.moveTo(x + rad, y);
          ctx.arc(x, y, rad, 0, Math.PI * 2);
        });
        ctx.fill();
      });
      if (few) {
        ctx.strokeStyle = C.text;
        ctx.globalAlpha = 0.7;
        filtered.forEach(function (r) {
          ctx.beginPath();
          ctx.arc(px(r._a), py(r._I), 7, 0, Math.PI * 2);
          ctx.stroke();
        });
      }
    }
    if (hover) {
      ctx.globalAlpha = 1;
      ctx.strokeStyle = C.text;
      ctx.beginPath();
      ctx.arc(hover.x, hover.y, 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function nearest(mx, my) {
    var best = null, bd = 100;
    for (var i = 0; i < plot.pts.length; i++) {
      var q = plot.pts[i];
      var d = (q.x - mx) * (q.x - mx) + (q.y - my) * (q.y - my);
      if (d < bd) { bd = d; best = q; }
    }
    return best;
  }

  if (canvas) {
    canvas.addEventListener("mousemove", function (e) {
      var rect = canvas.getBoundingClientRect();
      var h = nearest(e.clientX - rect.left, e.clientY - rect.top);
      if (h !== hover) {
        hover = h;
        drawPlot();
        if (h) {
          tip.innerHTML = "<strong>" + escapeHTML(h.r.Name) + "</strong><span>a = " + h.r.a + " au · I<sub>free</sub> = " + h.r.Ifree + "° · " + h.r._reso.text + "</span>";
          tip.hidden = false;
          var tx = Math.min(h.x + 12, plot.W - tip.offsetWidth - 4);
          var ty = h.y - tip.offsetHeight - 10;
          if (ty < 0) ty = h.y + 12;
          tip.style.transform = "translate(" + Math.max(4, tx) + "px," + ty + "px)";
        } else {
          tip.hidden = true;
        }
        canvas.style.cursor = h ? "pointer" : "default";
      }
    });
    canvas.addEventListener("mouseleave", function () { hover = null; tip.hidden = true; drawPlot(); });
    canvas.addEventListener("click", function () {
      if (!hover) return;
      var m = hover.r.Name.match(/\(([^)]+)\)/);
      input.value = m ? m[1] : hover.r.Name;
      state.q = input.value;
      state.page = 0;
      update(true);
    });
  }

  /* ---------- URL state ---------- */
  var urlTimer = 0;
  function syncURL() {
    clearTimeout(urlTimer);
    urlTimer = setTimeout(function () {
      var params = new URLSearchParams(location.search);
      if (state.q) params.set("q", state.q); else params.delete("q");
      if (state.cls !== "all") params.set("class", state.cls); else params.delete("class");
      var qs = params.toString();
      history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + location.hash);
    }, 300);
  }

  function update(resetScroll) {
    applyFilter();
    renderHead();
    renderBody();
    renderStatus();
    renderPager();
    drawPlot();
    syncURL();
    if (resetScroll) $(".tool-table-wrap").scrollTop = 0;
  }

  /* ---------- events ---------- */
  var inputTimer = 0;
  input.addEventListener("input", function () {
    clearTimeout(inputTimer);
    inputTimer = setTimeout(function () {
      state.q = input.value;
      state.page = 0;
      update(true);
    }, 80);
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "/" && document.activeElement !== input && !/input|textarea|select/i.test(document.activeElement.tagName)) {
      e.preventDefault();
      input.focus();
      input.select();
    } else if (e.key === "Escape" && document.activeElement === input && input.value) {
      input.value = "";
      state.q = "";
      update(true);
    }
  });

  Array.prototype.forEach.call(classBtns, function (btn) {
    btn.addEventListener("click", function () {
      state.cls = btn.getAttribute("data-class");
      state.page = 0;
      Array.prototype.forEach.call(classBtns, function (b) { b.setAttribute("aria-pressed", String(b === btn)); });
      update(true);
    });
  });

  thead.addEventListener("click", function (e) {
    var b = e.target.closest("[data-sort]");
    if (!b) return;
    var k = b.getAttribute("data-sort");
    if (state.sortKey !== k) { state.sortKey = k; state.sortDir = 1; }
    else if (state.sortDir === 1) state.sortDir = -1;
    else { state.sortKey = null; state.sortDir = 1; }
    state.page = 0;
    update(true);
  });

  pager.addEventListener("click", function (e) {
    var b = e.target.closest("[data-page]");
    if (!b || b.disabled) return;
    state.page = Number(b.getAttribute("data-page"));
    update(true);
  });

  perPageEl.addEventListener("change", function () {
    state.perPage = Number(perPageEl.value) || 1e9;
    state.page = 0;
    update(true);
  });

  if ("ResizeObserver" in window && canvas) {
    new ResizeObserver(function () { sizePlot(); drawPlot(); }).observe(canvas);
  }
  new MutationObserver(drawPlot).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  /* ---------- boot ---------- */
  var params = new URLSearchParams(location.search);
  state.q = params.get("q") || "";
  input.value = state.q;
  var c0 = params.get("class");
  if (c0 && /^(classical|resonant|scattering)$/.test(c0)) {
    state.cls = c0;
    Array.prototype.forEach.call(classBtns, function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-class") === c0)); });
  }

  fetch(tool.getAttribute("data-src"))
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
    .then(function (text) {
      rows = parseCSV(text);
      tool.classList.add("is-loaded");
      sizePlot();
      update(false);
    })
    .catch(function () {
      countEl.innerHTML = 'Could not load the table. <a href="' + tool.getAttribute("data-src") + '">Download the CSV</a> instead.';
    });
})();
