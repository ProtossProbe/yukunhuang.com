---
layout: page
permalink: /publications/
title: Refereed Publications
navititle: publications
nav_order: 1
width: mid
description:
years: [2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018]
nav: true
---
<!-- _pages/publications.md -->
<nav class="year-index" aria-label="Jump to year">
{%- for y in page.years %}
  <a href="#y{{ y }}">{{ y }}</a>
{%- endfor %}
</nav>

<div class="publications">
{%- for y in page.years %}
  <section class="pub-year" id="y{{ y }}">
    <h2 class="pub-year-label">{{ y }}</h2>
    <div class="pub-year-list">
      {% bibliography -f papers -q @*[year={{y}}]* %}
    </div>
  </section>
{%- endfor %}
</div>
