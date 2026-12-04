---
name: deploy-website
description: >-
  Builds, verifies, and deploys yukunhuang.com using ./bin/deploy.
  Use whenever the user asks to deploy, publish, or push website updates live.
---

# Deploy yukunhuang.com

`./bin/deploy` builds the Jekyll site from `master` and force-pushes static output to `origin/gh-pages`.

## Deployment Steps

1. **Verify branch and local Jekyll build**:
   - Confirm current branch is `master` (`git branch --show-current`).
   - Run `bundle exec jekyll build` to catch any Liquid, YAML, or BibTeX errors before committing.

2. **Commit changes to `master` and verify a clean working tree**:
   - `./bin/deploy` aborts if `git diff-index --quiet HEAD --` fails or if `git ls-files --exclude-standard --others` is non-empty.
   - Stage and commit all intended source changes on `master` (`git add` / `git commit` write to `.git/` and require `BypassSandbox: true`; run each command separately rather than chaining with `&&`).
   - Verify `git status --porcelain` is completely empty.

3. **Push `master` and run `./bin/deploy`**:
   - Push source commits so `origin/master` stays in sync (`BypassSandbox: true`):
     `git push origin master`
   - Run the deploy script non-interactively (`BypassSandbox: true`, as it switches branches, commits to `gh-pages`, and pushes):
     `yes | ./bin/deploy`
   - Note: For a local dry run without pushing `gh-pages`, pass `--no-push` (`yes | ./bin/deploy --no-push`).

4. **Post-deploy verification**:
   - Confirm `./bin/deploy` printed `Deployed successfully!` and returned to `master` (`git status -sb`).
