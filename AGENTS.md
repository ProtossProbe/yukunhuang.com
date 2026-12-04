# yukunhuang.com — Agent Guidelines

You maintain Yukun Huang's academic homepage (`https://yukunhuang.com`), built with Jekyll (`al-folio` theme).

## Content Map & Formatting Invariants

- **Home / Bio**: `_pages/about.md`
- **Publications**: `_bibliography/papers.bib` (newest entries at the top) and `_pages/publications.md`:
  - Always format Yukun's author entry as `Huang, Yukun` so `jekyll/scholar` highlights it (`first_name: [Yukun]`, `last_name: Huang`), while co-authors use initials (e.g., `Gladman, B.`).
  - Wrap paper titles in double braces `{{...}}` to preserve capitalization.
  - When adding the first paper of a new calendar year, prepend that year to `years: [...]` in `_pages/publications.md` frontmatter or it will not render.
  - Set `selected = {true}` only for papers that should appear on the home page.
- **News**: `_news/YYYY-MM-DD-<slug>.md` (`layout: post`, `inline: true` for short one-line items; home page shows latest `news_limit` items).
- **Media Coverage**: `_pages/media.md` (grouped under `### YYYY` headings, newest first).
- **CV**: Stored in `download/cv/` and linked via `cv_path` in `_config.yml`.
- **Data Releases / Downloads**: Posts in `_posts/YYYY-MM-DD-<slug>.md` (permalink `/data/:year/:title/`), static files in `download/`, and optional navbar dropdown entries in `_pages/recent.md`.

## Build & Deployment Guardrails

- **Deploy exclusively with `./bin/deploy`**: Do **not** rely on `.github/workflows/deploy.yml` (legacy upstream workflow). Read and follow the `deploy-website` skill whenever deploying.
- **Ask before deploying**: Only run `./bin/deploy` or push to `origin` when the user asks to deploy/publish (or after confirming). You may run `bundle exec jekyll build` locally at any time to verify edits.
- **Clean working tree required**: `./bin/deploy` aborts if there are any uncommitted changes or untracked files on `master`.
- **Never store unversioned files only in `.gitignore`**: `./bin/deploy` switches to `gh-pages` and deletes all top-level files/folders except `_site`, `.git`, `CNAME`, and `.gitignore` before checking `master` back out. Anything not tracked in git on `master` will be wiped during deploy.
