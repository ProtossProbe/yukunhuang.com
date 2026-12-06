/* =============================================================================
   Site behaviour — vanilla JS, no dependencies.
   ============================================================================= */
(function () {
  "use strict";

  var root = document.documentElement;
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

  function ready(fn) {
    // Deferred scripts run before DOMContentLoaded; wait for it so that other
    // deferred libraries (medium-zoom, MathJax) have been executed too.
    if (document.readyState === "complete") fn();
    else document.addEventListener("DOMContentLoaded", fn);
  }

  ready(function () {
    /* ---------- header shadow on scroll ---------- */
    var header = $("#site-header");
    if (header) {
      var onScroll = function () { header.classList.toggle("is-scrolled", window.scrollY > 8); };
      onScroll();
      window.addEventListener("scroll", onScroll, { passive: true });
    }

    /* ---------- mobile navigation ---------- */
    var navToggle = $(".nav-toggle");
    var nav = $("#site-nav");
    if (navToggle && nav) {
      navToggle.addEventListener("click", function () {
        var open = navToggle.getAttribute("aria-expanded") !== "true";
        navToggle.setAttribute("aria-expanded", String(open));
        navToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
        nav.classList.toggle("is-open", open);
      });
    }

    /* ---------- dropdowns ---------- */
    var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    $$(".nav-dropdown").forEach(function (dd) {
      var btn = $(".nav-link", dd);
      var closeTimer = 0;
      var hoverOpened = false;
      function set(open) {
        dd.classList.toggle("is-open", open);
        btn.setAttribute("aria-expanded", String(open));
      }
      btn.addEventListener("click", function (e) {
        e.stopPropagation();
        // If hover just opened it, a click should keep it open rather than toggle shut.
        if (hoverOpened) { hoverOpened = false; set(true); return; }
        set(!dd.classList.contains("is-open"));
      });
      if (finePointer && window.innerWidth > 760) {
        dd.addEventListener("mouseenter", function () {
          clearTimeout(closeTimer);
          if (!dd.classList.contains("is-open")) hoverOpened = true;
          set(true);
        });
        dd.addEventListener("mouseleave", function () {
          closeTimer = setTimeout(function () { hoverOpened = false; set(false); }, 220);
        });
      }
      document.addEventListener("click", function (e) { if (!dd.contains(e.target)) set(false); });
      document.addEventListener("keydown", function (e) { if (e.key === "Escape") set(false); });
    });

    /* ---------- theme toggle ---------- */
    var themeBtn = $("#theme-toggle");
    if (themeBtn) {
      themeBtn.addEventListener("click", function () {
        var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
        root.classList.add("theme-transition");
        root.setAttribute("data-theme", next);
        try { localStorage.setItem("theme", next); } catch (e) {}
        setTimeout(function () { root.classList.remove("theme-transition"); }, 450);
        if (window.medium_zoom) {
          window.medium_zoom.update({ background: getComputedStyle(root).getPropertyValue("--bg").trim() });
        }
      });
    }

    /* ---------- SMIL orbits respect reduced motion ---------- */
    if (reduceMotion) {
      $$("svg").forEach(function (svg) { if (svg.pauseAnimations) svg.pauseAnimations(); });
    }

    /* ---------- publications: abstract / bibtex panels, more authors ---------- */
    $$("[data-toggle-panel]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var pub = btn.closest(".pub");
        var panel = pub && $('[data-panel="' + btn.getAttribute("data-toggle-panel") + '"]', pub);
        if (!panel) return;
        var open = panel.hasAttribute("hidden");
        if (open) panel.removeAttribute("hidden"); else panel.setAttribute("hidden", "");
        btn.classList.toggle("is-open", open);
        btn.setAttribute("aria-expanded", String(open));
      });
    });

    $$(".more-authors").forEach(function (el) {
      var toggle = function () {
        var expanded = el.getAttribute("aria-expanded") === "true";
        el.textContent = expanded ? el.getAttribute("data-less") : el.getAttribute("data-more");
        el.setAttribute("aria-expanded", String(!expanded));
        el.setAttribute("title", expanded ? "Show all authors" : "Show fewer authors");
      };
      el.addEventListener("click", toggle);
      el.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
      });
    });

    /* ---------- publications: highlight current year in the index ---------- */
    var yearLinks = $$(".year-index a");
    if (yearLinks.length && "IntersectionObserver" in window) {
      var byId = {};
      yearLinks.forEach(function (a) { byId[a.getAttribute("href").slice(1)] = a; });
      var yio = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            yearLinks.forEach(function (a) { a.classList.remove("is-current"); });
            var a = byId[en.target.id];
            if (a) a.classList.add("is-current");
          }
        });
      }, { rootMargin: "-30% 0px -60% 0px" });
      $$(".pub-year").forEach(function (s) { yio.observe(s); });
    }

    /* ---------- wrap markdown tables so they scroll on small screens ---------- */
    $$(".prose table").forEach(function (table) {
      if (table.closest(".table-wrap, .tool")) return;
      var wrap = document.createElement("div");
      wrap.className = "table-wrap";
      table.parentNode.insertBefore(wrap, table);
      wrap.appendChild(table);
    });

    /* ---------- article: footnotes ---------- */
    var body = $("[data-footnotes]");
    if (body) {
      var fns = $$("d-footnote", body);
      var listBox = $("[data-footnote-list]");
      if (fns.length) {
        var pop = document.createElement("div");
        pop.className = "fn-popover";
        pop.setAttribute("role", "tooltip");
        pop.id = "fn-popover";
        document.body.appendChild(pop);
        var ol = listBox && $("ol", listBox);
        var hideTimer = 0;
        var current = null;

        var show = function (btn) {
          clearTimeout(hideTimer);
          if (current && current !== btn) current.setAttribute("aria-expanded", "false");
          current = btn;
          btn.setAttribute("aria-expanded", "true");
          pop.innerHTML = btn._fnHTML;
          pop.classList.add("is-visible");
          var r = btn.getBoundingClientRect();
          var pw = pop.offsetWidth, ph = pop.offsetHeight;
          var left = Math.min(Math.max(12, r.left + r.width / 2 - pw / 2), window.innerWidth - pw - 12);
          var top = r.top - ph - 10;
          if (top < 72) top = r.bottom + 10;
          pop.style.left = left + "px";
          pop.style.top = top + "px";
          if (window.MathJax && window.MathJax.typesetPromise) window.MathJax.typesetPromise([pop]).catch(function () {});
        };
        var hide = function () {
          hideTimer = setTimeout(function () {
            pop.classList.remove("is-visible");
            if (current) current.setAttribute("aria-expanded", "false");
            current = null;
          }, 120);
        };
        pop.addEventListener("mouseenter", function () { clearTimeout(hideTimer); });
        pop.addEventListener("mouseleave", hide);
        window.addEventListener("scroll", function () { if (current) { pop.classList.remove("is-visible"); current = null; } }, { passive: true });

        fns.forEach(function (fn, i) {
          var n = i + 1;
          var html = fn.innerHTML;
          var btn = document.createElement("button");
          btn.type = "button";
          btn.className = "fn-ref";
          btn.id = "fnref-" + n;
          btn.textContent = n;
          btn.setAttribute("aria-label", "Footnote " + n);
          btn.setAttribute("aria-expanded", "false");
          btn.setAttribute("aria-describedby", "fn-popover");
          btn._fnHTML = html;
          btn.addEventListener("mouseenter", function () { show(btn); });
          btn.addEventListener("mouseleave", hide);
          btn.addEventListener("focus", function () { show(btn); });
          btn.addEventListener("blur", hide);
          btn.addEventListener("click", function (e) {
            e.preventDefault();
            if (current === btn && pop.classList.contains("is-visible")) hide(); else show(btn);
          });
          fn.parentNode.replaceChild(btn, fn);
          if (ol) {
            var li = document.createElement("li");
            li.id = "fn-" + n;
            li.innerHTML = html + ' <a href="#fnref-' + n + '" aria-label="Back to text">↩</a>';
            ol.appendChild(li);
          }
        });
        if (listBox) listBox.removeAttribute("hidden");
      }

      /* ---------- article: heading anchors + table of contents ---------- */
      var heads = $$("h2[id], h3[id]", body).filter(function (h) { return !h.closest(".tool"); });
      heads.forEach(function (h) {
        var a = document.createElement("a");
        a.className = "heading-anchor";
        a.href = "#" + h.id;
        a.setAttribute("aria-label", "Link to this section");
        a.textContent = "#";
        h.insertBefore(a, h.firstChild);
      });

      var tocNav = $("[data-toc]");
      if (tocNav && heads.length) {
        var rootOl = document.createElement("ol");
        var lastLi = null, subOl = null;
        var links = [];
        heads.forEach(function (h) {
          var li = document.createElement("li");
          var a = document.createElement("a");
          a.href = "#" + h.id;
          a.textContent = h.textContent.replace(/^#/, "").trim();
          li.appendChild(a);
          links.push({ a: a, h: h });
          if (h.tagName === "H3" && lastLi) {
            if (!subOl) { subOl = document.createElement("ol"); lastLi.appendChild(subOl); }
            subOl.appendChild(li);
          } else {
            rootOl.appendChild(li);
            lastLi = li;
            subOl = null;
          }
        });
        tocNav.appendChild(rootOl);

        if (window.innerWidth < 1200) {
          var det = tocNav.closest("details");
          if (det) det.removeAttribute("open");
        }

        if ("IntersectionObserver" in window) {
          var setActive = function (h) {
            links.forEach(function (l) { l.a.classList.toggle("is-active", l.h === h); });
          };
          var tio = new IntersectionObserver(function (entries) {
            entries.forEach(function (en) { if (en.isIntersecting) setActive(en.target); });
          }, { rootMargin: "0px 0px -70% 0px" });
          heads.forEach(function (h) { tio.observe(h); });
        }
      }
    }

    /* ---------- Chinese nomenclature tables: filter + expand all ---------- */
    var znFilter = $("[data-zn-filter]");
    if (znFilter) {
      var rows = $$(".zn-row");
      rows.forEach(function (r) { r._text = r.textContent.toLowerCase(); });
      var tables = $$(".zn-table");
      znFilter.addEventListener("input", function () {
        var q = znFilter.value.trim().toLowerCase();
        rows.forEach(function (r) { r.classList.toggle("zn-hidden", !!q && r._text.indexOf(q) === -1); });
        tables.forEach(function (t) {
          var any = $$(".zn-row:not(.zn-hidden)", t).length > 0;
          t.classList.toggle("zn-hidden", !any);
          var prev = t.previousElementSibling;
          if (prev && prev.classList.contains("zn-group-title")) prev.classList.toggle("zn-hidden", !any);
        });
        $$(".zn-section").forEach(function (sec) {
          var anyRow = $$(".zn-row:not(.zn-hidden)", sec).length > 0;
          sec.classList.toggle("zn-hidden", !!q && !anyRow);
        });
      });
      var expandBtn = $("[data-zn-expand]");
      if (expandBtn) {
        expandBtn.addEventListener("click", function () {
          var open = expandBtn.getAttribute("aria-pressed") !== "true";
          rows.forEach(function (r) { r.open = open; });
          expandBtn.setAttribute("aria-pressed", String(open));
          expandBtn.classList.toggle("is-open", open);
          expandBtn.textContent = open ? "收起全部注释" : "展开全部注释";
        });
      }
      // open a row when linked directly (#arrokoth)
      if (location.hash) {
        var target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
        if (target && target.classList.contains("zn-row")) target.open = true;
      }
    }

    /* ---------- image zoom (media page etc.) ---------- */
    if (window.mediumZoom) {
      window.medium_zoom = window.mediumZoom(".prose img:not(.no-zoom), [data-zoomable]", {
        margin: 40,
        background: getComputedStyle(root).getPropertyValue("--bg").trim()
      });
    }
  });
})();
