---
layout: article
categories: downloads
title: TNO dynamics catalog
date: 2026-12-11
description: Interactive orbital maps and dynamical classes for outer Solar System objects
permalink: /tno-classification/
kind: interactive catalog
wide: true
---

<link rel="stylesheet" href="{{ '/assets/css/tno-dynamics.css' | relative_url }}?v={{ site.time | date: '%s' }}">
<script defer src="{{ '/assets/js/tno-dynamics.js' | relative_url }}?v={{ site.time | date: '%s' }}"></script>

<div class="tool-actions">
  <a class="btn btn--primary" href="{{ '/download/tno-dynamics/tno_dynamics_catalog.csv' | relative_url }}" download>Download catalog (.csv)</a>
  <a class="btn" href="#classification-notes">Classification notes</a>
  <a class="btn" href="{{ '/ifree/' | relative_url }}">Free inclination tool</a>
</div>

<div class="tool" id="tno-dynamics-tool" data-src="{{ '/download/tno-dynamics/tno_dynamics_catalog.csv' | relative_url }}" data-names="{{ '/download/tno-dynamics/tno_dynamics_names.csv' | relative_url }}?v={{ site.time | date: '%s' }}">
  <div class="tool-bar">
    <label class="tool-search">
      <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg>
      <span class="sr-only">Search by designation, resonance, or class</span>
      <input type="search" id="tno-query" placeholder="Search e.g. 2026 ED138, 3:2, detached" autocomplete="off" spellcheck="false">
      <kbd>/</kbd>
    </label>
    <label class="tno-select">Class <select id="tno-class"><option value="">All classes</option></select></label>
    <label class="tno-select" id="tno-ratio-wrap" hidden>Resonance <select id="tno-ratio"><option value="">All ratios</option></select></label>

    <label class="tno-only"><input type="checkbox" id="tno-unstable"> Strict instability only</label>
  </div>
  <figure class="tool-plot tno-figure">
    <div class="tno-plot-head">
      <div class="seg" role="group" aria-label="Plot axes">
        <button type="button" data-plot="q" aria-pressed="true">a–q</button>
        <button type="button" data-plot="i" aria-pressed="false">a–i</button>
      </div>
      <span id="tno-plot-hint">Linear to 100 AU; logarithmic thereafter.</span>
    </div>
    <div class="tno-chart-controls">
      <label class="tno-only tno-rings"><input type="checkbox" id="tno-rings" checked> Show strict-instability rings</label>
      <div class="seg" role="group" aria-label="Plot zoom">
        <button type="button" data-zoom="in" aria-label="Zoom in">+</button>
        <button type="button" data-zoom="out" aria-label="Zoom out">−</button>
        <button type="button" data-zoom="reset">Reset Zoom</button>
      </div>
    </div>

    <div class="tno-plot-wrap">
      <canvas id="tno-plot" role="img" aria-label="Scatter plot of nominal barycentric perihelion against semimajor axis"></canvas>
      <button type="button" class="tno-knee tno-knee-a" id="tno-knee-a" role="slider" aria-label="Semimajor-axis linear to logarithmic breakpoint" aria-orientation="horizontal" aria-valuemin="35" aria-valuemax="400" aria-valuenow="100" title="Drag to move the semimajor-axis break" hidden></button>
      <button type="button" class="tno-knee tno-knee-i" id="tno-knee-i" role="slider" aria-label="Inclination compression breakpoint" aria-orientation="vertical" aria-valuemin="20" aria-valuemax="150" aria-valuenow="60" title="Drag to move the inclination break" hidden></button>

      <div class="plot-tip" id="tno-tip" hidden></div>
    </div>
    <div id="tno-legend" class="tno-legend" aria-label="Plot legend"></div>
    <figcaption>Scroll or pinch to zoom, drag to pan, or use the zoom buttons. Drag either axis handle (arrow keys also work) to move its scale break. Class filters dim other classes on the plot; selecting a resonance ratio fits its members. Hover or tap a point to identify it.</figcaption>
  </figure>
  <div id="tno-selection" class="tno-selection" hidden></div>
  <div class="tool-status">
    <span id="tno-count" aria-live="polite">Loading catalog…</span>
    <label class="per-page">Rows <select id="tno-limit"><option>25</option><option>50</option><option>100</option></select></label>
  </div>
  <div class="tool-table-wrap tno-table-wrap" tabindex="0" aria-label="Scrollable orbital catalog table">
    <table class="tool-table" id="tno-table">
      <caption class="sr-only">TNO orbital elements and dynamical classes; use column buttons to change the sort order.</caption>
      <thead></thead><tbody></tbody>
    </table>
  </div>
  <nav class="tool-pager" id="tno-pager" aria-label="Catalog pages"></nav>
  <noscript><p>The interactive view needs JavaScript. You can <a href="{{ '/download/tno-dynamics/tno_dynamics_catalog.csv' | relative_url }}">download the CSV</a> without it.</p></noscript>
</div>

<h2 id="classification-notes">Classification notes</h2>

- **Epoch and sample.** The plotted values are the nominal barycentric elements at the fixed analysis epoch, 2036-12-11 00:00 UTC. These are propagated values, not JPL observed orbits as of 2036. The CSV preserves the JPL orbit-solution date and reported formal uncertainties with their own epoch. The sample depends on catalog selection and fit availability; it is not an observationally complete census.
- **Dynamical classes.** The classification uses the broad [Gladman et al. (2008) framework](https://web.gps.caltech.edu/~mbrown/out/kbbook/Chapters/Gladman_Nomenclature.pdf). The provisional resonance label requires **more than 50%** of the 960 pooled clone-windows to have a 500 kyr running mean semimajor axis within ±0.02 AU of the same nominal Neptune resonance. This pools 96 windows for each of ten clones, equally; the nominal orbit is assessed separately and does not count toward the threshold. The windows overlap: the fraction is a screening statistic, not a probability. This screen does **not** confirm resonant-angle libration and can miss known or intermittent resonators. A different class in this catalog does not rule out libration. The CSV gives the basis of each label. In 22 cases in neither the Comet nor the Centaur class, a verified nominal escape is the explicit fallback for a Scattering Disk label.
- **Sednoids.** Gold diamonds mark the independently flagged sednoids; their dynamical class remains listed.
- **Strict instability.** A marker is flagged only if the nominal orbit and all 10 clones give valid unbound outcomes during the 10 Myr integration. Partial unbinding or missing/invalid cases do not meet this strict flag. The CSV lists these separately.
- **Photometry.** The column <em>H</em> is the [JPL SBDB](https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html) catalog magnitude as returned, not a red-band conversion. Missing magnitudes are not estimated.
