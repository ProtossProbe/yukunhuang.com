---
layout: article
categories: downloads
title: Free inclinations for main-belt TNOs
date: 2022-02-17
description: download or search the tables from our 2022 ApJS paper
permalink: /ifree/
kind: interactive table
wide: true
ifree: true
math: true

authors:
    - name: Yukun Huang
      url: "https://yukunhuang.com"
      affiliations:
        name: PHAS, UBC
    - name: Brett Gladman
      url: "https://www.astro.ubc.ca/people/gladman/"
      affiliations:
        name: PHAS, UBC
    - name: Kat Volk
      url: "https://katvolk.com/wp/"
      affiliations:
        name: LPL, UA

toc:
    - name: Free Inclination Table
    - name: Table Descriptions
    - name: Pre-computed Forcing Poles and How to use it


---

<div class="tool-actions">
  <a class="btn btn--primary" href="{{ site.baseurl }}/download/ifree/ifree_release.csv" download>Table (.csv)</a>
  <a class="btn" href="{{ site.baseurl }}/download/ifree/ifree.tar.gz" download>Forcing-pole grid + script (.tar.gz)</a>
  <a class="btn" href="https://iopscience.iop.org/article/10.3847/1538-4365/ac559a">Paper: ApJS 259, 54 (2022)</a>
</div>

**Note.** Please read our [paper](https://iopscience.iop.org/article/10.3847/1538-4365/ac559a) before using the <a href="{{ site.baseurl }}/download/ifree/ifree_release.csv" target="_blank" rel="noopener noreferrer">table</a> and the <a href="{{ site.baseurl }}/download/ifree/ifree.tar.gz" target="_blank" rel="noopener noreferrer">script</a>.

## Free Inclination Table


The following interactive data table includes barycentric orbital elements and free inclinations for main-belt TNOs (39.4 < a < 47.7 au). You can search for any TNO by their name (e.g. Arrokoth), number (486958), or provisional designation (2014 MU69). You can also sort the table by clicking on the column title.

Check out the [Table Descriptions](#table-desciptions) for details on each column. Column orders are not identical to the published version.

Click **<a href="{{ site.baseurl }}/download/ifree/ifree_release.csv" target="_blank" rel="noopener noreferrer">here</a>** to download the table in `.csv` format. Make sure to cite our [2022 ApJS paper](https://iopscience.iop.org/article/10.3847/1538-4365/ac559a) instead of this website if you're using the table. An example of proper citation would look like:  `Y. Huang, B. Gladman, K. Volk. ApJS 259 54 (2022)`

<div class="tool" id="ifree-tool" data-src="{{ site.baseurl }}/download/ifree/ifree_release.csv">
<div class="tool-bar">
<label class="tool-search">
<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg>
<span class="sr-only">Search TNOs</span>
<input type="search" id="ifree-q" placeholder="Name, number or designation — e.g. Arrokoth, 486958, 3:2" autocomplete="off" spellcheck="false">
<kbd>/</kbd>
</label>
<div class="seg" role="group" aria-label="Dynamical class">
<button type="button" data-class="all" aria-pressed="true">All</button>
<button type="button" data-class="classical" aria-pressed="false">Classical</button>
<button type="button" data-class="resonant" aria-pressed="false">Resonant</button>
<button type="button" data-class="scattering" aria-pressed="false">Scattering</button>
</div>
</div>
<figure class="tool-plot">
<canvas id="ifree-plot" aria-label="Scatter plot of free inclination against semimajor axis" role="img"></canvas>
<div class="plot-tip" id="ifree-tip" hidden></div>
<figcaption><span><i class="dot dot--cold"></i>classical</span><span><i class="dot dot--plutino"></i>resonant</span><span><i class="dot dot--scat"></i>scattering</span><span class="plot-hint">free inclination vs. a · hover a point, click to look it up</span></figcaption>
</figure>
<div class="tool-status">
<span id="ifree-count" aria-live="polite">Loading table…</span>
<label class="per-page">Rows <select id="ifree-per-page"><option>25</option><option>50</option><option>100</option><option value="0">All</option></select></label>
</div>
<div class="tool-table-wrap">
<table class="tool-table" id="ifree-table"><thead></thead><tbody></tbody></table>
</div>
<nav class="tool-pager" id="ifree-pager" aria-label="Table pages"></nav>
<noscript><p>The interactive table needs JavaScript. You can <a href="{{ site.baseurl }}/download/ifree/ifree_release.csv">download the CSV</a> directly.</p></noscript>
</div>

## <a name="table-desciptions"></a>Table Descriptions

| Column names           | Units | Desciptions                                                                                                                                                                                                                                                                                                                                        |
| ---------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Full Name              |       | Full name of the TNO; designation in bracket                                                                                                                                                                                                                                                                                                       |
| RESO                   |       | Dynamics flag <d-footnote>-1 = scattering; 0 = non-resonant-classical; >0 = the exactly resonant ratio, e.g. `74` stands fro the 7/4 mean-motion resonance with Neptune</d-footnote>                                                                                                                                                               |
| Free Inclination       | deg   | Free inclination from double averaging                                                                                                                                                                                                                                                                                                             |
| Free Inclination Range | deg   | Free inclination range over 10 Myr integration time                                                                                                                                                                                                                                                                                                |
| a                      | au    | Semimajor axis of nominal orbit                                                                                                                                                                                                                                                                                                                    |
| e                      |       | Eccentricity                                                                                                                                                                                                                                                                                                                                       |
| Inclination            | deg   | Ecliptic inclination                                                                                                                                                                                                                                                                                                                               |
| Omega                  | deg   | Longitude of ascending node                                                                                                                                                                                                                                                                                                                        |
| omega                  | deg   | Argument of perihelion                                                                                                                                                                                                                                                                                                                             |
| M                      | deg   | Mean anomaly                                                                                                                                                                                                                                                                                                                                       |
| Distance               | au    | Barycentric distance                                                                                                                                                                                                                                                                                                                               |
| H                      | mag   | Absolute magnitude <d-footnote>retrived from JPL SBDB; these values are just approximate magnitudes and are not linked to a specific filter</d-footnote>                                                                                                                                                                                           |
| Forced q               | deg   | q component of the forcing pole <d-footnote>$q_\text{forced} = I_\text{forced} \cos{(\Omega_\text{forced})}$</d-footnote>                                                                                                                                                                                                                          |
| Forced p               | deg   | p component of the forcing pole <d-footnote>$p_\text{forced} = I_\text{forced} \sin{(\Omega_\text{forced})}$</d-footnote>                                                                                                                                                                                                                          |
| OSSOS                  |       | OSSOS++ internal designation                                                                                                                                                                                                                                                                                                                       |
| DES                    |       | DES Y6 data line number<d-footnote> provided by <a href="http://pbernardinelli.com/" target="_blank" rel="noopener noreferrer">Pedro Bernardinelli</a>; the DES Y6 table is available <strong><a href="https://iopscience.iop.org/article/10.3847/1538-4365/ac3914/meta" target="_blank" rel="noopener noreferrer">here</a></strong> </d-footnote> |
| ID                     |       | JPL Small-Body database identifier <d-footnote>for a numbered TNO, ID is "a" followed by its number; for an unnumbered TNO, ID is "b" followed by its compact provisional MPC designation</d-footnote>                                                                                                                                             |


**Note.** The six orbital elements (a, e, Inclination, Omega, omega, M) and the distance are barycentric and in the J2000 ecliptic reference frame, referring to epoch JD 2459400.5 (July 5 2021 UT). Both free inclination and free inclination range are independent of the choice of reference frame. The absolute magnitude H, ID and Full Name are directly retrieved from [JPL Small-Body Database](https://ssd.jpl.nasa.gov/tools/sbdb_query.html) on Oct. 5th, 2021; these values could change as the MPC receives additional observations. This table is also downloadable **<a href="{{ site.baseurl }}/download/ifree/ifree_release.csv" target="_blank" rel="noopener noreferrer">here</a>**.

***

## Pre-computed Forcing Poles and How to use it

To help the reader quickly estimate the corrent free inclinations for future TNOs, we provide a downloadable data file, in which the forcing pole components q and p are precomputed in a 4-dimensional (a, e, I, ω) grid, where I is the J2000 ecliptic inclination. We also provide a Python script to read the file and the find the closest data point for any given orbit, which the reader can then use to estimate the free inclination that would be given by the double average method.

Click **<a href="{{ site.baseurl }}/download/ifree/ifree.tar.gz" target="_blank" rel="noopener noreferrer">here</a>** to download both the data file and the Python script.

| Axis Names | Ranges          | Grid sizes | Dimensions |
| ---------- | --------------- | ---------- | ---------- |
| a          | (39.4, 47.7) au | 0.1 au     | 84         |
| e          | (0, 0.25)       | 0.01       | 26         |
| I          | (0, 40) deg     | 2 deg      | 21         |
| ω          | (0, 90) deg     | 10 deg     | 10         |
| Total size |                 |            | 458,640    |

**Note.** This simplified method can only be trusted if the TNO:
1. is a non-resonant and non-scattering object within the given orbital ranges,
2. stays away from secular resonances (in other words, the forcing pole is relatively small),
3. has an ecliptic inclination computed before the year 2100.

We have tested the file and confirmed that for TNOs that meet these three requirements, this script yields free inclination to a precision of ~0.1° compared to that computed by precise double averaging.