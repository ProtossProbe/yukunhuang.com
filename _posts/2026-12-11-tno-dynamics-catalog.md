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

<div class="tool" id="tno-dynamics-tool" data-src="{{ '/download/tno-dynamics/tno_dynamics_catalog.csv' | relative_url }}" data-names="{{ '/download/tno-dynamics/tno_dynamics_names.csv' | relative_url }}?v={{ site.time | date: '%s' }}" data-albedos="{{ '/download/tno-dynamics/tno_dynamics_albedos.json' | relative_url }}?v={{ site.time | date: '%s' }}">
  <div class="tool-bar">
    <label class="tool-search">
      <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg>
      <span class="sr-only">Search by designation, resonance, or class</span>
      <input type="search" id="tno-query" aria-describedby="tno-query-help tno-query-error" placeholder="Search e.g. 2026 ED138, 3:2, detached" autocomplete="off" spellcheck="false">
      <kbd>/</kbd>
    </label>
    <label class="tno-select">Class <select id="tno-class"><option value="">All classes</option></select></label>
    <label class="tno-select" id="tno-ratio-wrap" hidden>Resonance <select id="tno-ratio"><option value="">All ratios</option></select></label>

  </div>
  <p id="tno-query-help" class="tno-query-help">Search a name or exact ratio (<code>3:2</code>), or enter orbital cuts such as <code>a &gt; 200</code> and <code>100 &lt; a &lt; 200</code>. Combine conditions with commas: <code>50 &lt; a &lt; 80, 40 &lt; q &lt; 50, 50 &lt; i &lt; 60</code>. Use au for a and q, degrees for i. For JPL absolute magnitude try <code>H &lt; 3</code> or <code>1 &lt; H &lt; 5</code>.</p>
  <p id="tno-query-error" class="tno-query-error" aria-live="polite"></p>

  <div class="tool-status"><span id="tno-count" aria-live="polite">Loading catalog…</span></div>
  <figure class="tool-plot tno-figure">
    <div class="tno-plot-head">
      <div class="seg" role="group" aria-label="Plot axes">
        <button type="button" data-plot="q" aria-pressed="true">a–q</button>
        <button type="button" data-plot="i" aria-pressed="false">a–i</button>
        <button type="button" data-plot="qi" aria-pressed="false">q–i</button>
      </div>
      <span id="tno-plot-hint">Linear to 100 au; logarithmic thereafter.</span>
    </div>
    <div class="tno-chart-controls">
      <label class="tno-only"><input type="checkbox" id="tno-scale-h" aria-describedby="tno-size-note"> Scale by H</label>
      <div class="seg" role="group" aria-label="Plot zoom">
        <button type="button" data-zoom="in" aria-label="Zoom in">+</button>
        <button type="button" data-zoom="out" aria-label="Zoom out">−</button>
        <button type="button" data-zoom="reset">Reset Zoom</button>
      </div>
    </div>

    <p class="tno-size-note" id="tno-size-note" hidden>Shows objects with H ≤ 4.5. Circle radius scales with estimated diameter, without clipping; uses published albedo when available, or 10% otherwise.</p>
    <div class="tno-plot-wrap">
      <canvas id="tno-plot" role="img" aria-label="Scatter plot of nominal barycentric perihelion against semimajor axis"></canvas>
      <button type="button" class="tno-knee tno-knee-a" id="tno-knee-a" role="slider" aria-label="Semimajor-axis linear to logarithmic breakpoint" aria-orientation="horizontal" aria-valuemin="25" aria-valuemax="3000" aria-valuenow="100" title="Drag to move the semimajor-axis break" hidden></button>
      <button type="button" class="tno-knee tno-knee-i" id="tno-knee-i" role="slider" aria-label="Inclination compression breakpoint" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="180" aria-valuenow="60" title="Drag to move the inclination break" hidden></button>

      <div id="tno-guides" class="tno-guides" role="group" aria-label="Nominal Neptune resonance guides"></div>
      <div class="plot-tip" id="tno-tip" hidden></div>
    </div>
    <div id="tno-guide-status" class="tno-guide-status" aria-live="polite"></div>
    <div id="tno-legend" class="tno-legend" aria-label="Plot legend"></div>
  </figure>
  <div id="tno-selection" class="tno-selection" hidden></div>
  <noscript><p>The interactive view needs JavaScript. You can <a href="{{ '/download/tno-dynamics/tno_dynamics_catalog.csv' | relative_url }}">download the CSV</a> without it.</p></noscript>
</div>

<h2 id="classification-notes">Classification notes</h2>

- **Epoch and sample.** The catalog includes 3,707 JPL SBDB entries plus one separately integrated nominal Pluto–Charon barycenter. The plotted values are the nominal barycentric elements at the fixed analysis epoch, 2036-12-11 00:00 UTC. These are propagated values, not JPL observed orbits as of 2036. The CSV preserves the JPL orbit-solution date and reported formal uncertainties with their own epoch. The sample depends on catalog selection and fit availability; it is not an observationally complete census.
- **Dynamical classes.** The classification uses the broad [Gladman et al. (2008) framework](https://web.gps.caltech.edu/~mbrown/out/kbbook/Chapters/Gladman_Nomenclature.pdf). The provisional resonance label requires **more than 50%** of the 960 pooled clone-windows to have a 500 kyr running mean semimajor axis within ±0.02 au of the same nominal Neptune resonance. This pools 96 windows for each of ten clones, equally; the nominal orbit is assessed separately and does not count toward the threshold. The grid tests 237 reduced ratios with p ≤ 60, q ≤ 12, and |p−q| ≤ 25 (p:q is orbital period ratio; this q is not perihelion). It flags 1,343 objects. Separately, Pluto is classified 3:2 by direct libration of its resonant angle over the 10 Myr nominal DE440 integration; it has no SBDB covariance-clone or 960-window statistic. Plot guides show nominal locations at Neptune a = 30.07 au for ratios represented by an object in the current view; the screen uses time-dependent Neptune locations. The windows overlap: the fraction is a screening statistic, not a probability. This screen does **not** confirm resonant-angle libration. A nearly constant a can pass near a high-order commensurability without libration; the screen can also miss known or intermittent resonators. A different class in this catalog does not rule out libration. The plot groups Main and Inner Classical as Classical; the CSV preserves the original subclasses and gives the basis of each label. In 22 cases in neither the Comet nor the Centaur class, a verified nominal escape is the explicit fallback for a Scattering label.
- **Sednoids.** Gold diamonds mark the independently flagged sednoids in the standard view; their dynamical class remains listed.
- **Strict instability.** A marker is flagged only if the nominal orbit and all 10 clones give valid unbound outcomes during the 10 Myr integration. Partial unbinding or missing/invalid cases do not meet this strict flag. The CSV lists these separately; the strict clone-based flag is not evaluated for Pluto.
- **Photometry.** Except for Pluto, the column <em>H</em> is the [JPL SBDB](https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html) catalog magnitude as returned, not a red-band conversion. Pluto uses a published V-band H and matching albedo for Pluto alone, not the combined Pluto–Charon light. Missing magnitudes are not estimated. When Scale by H is on, the diameter proxy is D = 1329 km × 10<sup>−H/5</sup> / √p<sub>V</sub>. It uses curated published optical geometric albedos where available, or 0.10 otherwise. These are photometric estimates, not measured diameters. Select an object to see the adopted albedo and its source. The <a href="{{ '/download/tno-dynamics/tno_dynamics_albedos.json' | relative_url }}">albedo references</a> are separate from the unchanged JPL CSV. The largest estimated diameter in the full catalog maps to a 28-pixel radius. All radii are directly proportional to estimated diameter, with no lower or upper clipping. The shared scale stays fixed when filtering or zooming. The size view shows objects with catalog H ≤ 4.5; objects with missing H stay in the standard view but are not size-ranked. Labels favor the largest visible objects when there is space.
