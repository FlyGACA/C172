# CLAUDE.md — C172

Guidance for Claude Code in the `FlyGACA/C172` repository.

The shared agent rules in `AGENTS.md` are imported here, so Claude Code loads them with this file:

@AGENTS.md

## What this is

The canonical repository for the FlyGACA **Cessna 172N educational 3D project** (it replaces `n172`): a Blender-built
airframe, cockpit and engine, browser viewers for each phase, the book figures (`09_book_figures/`) and the training
handbook (`11_training_handbook/`). The reference aircraft is a 1979 Cessna 172N as a factory-standard educational
baseline; the configuration of a specific serial number is not verified, so never present it as one. The repository is
public, and its root is the folder served at `c172.flygaca.com`. Other FlyGACA repositories copy finished files from
here, so treat committed outputs as published.
`AGENTS.md` holds the content policies for Markdown.

## Commands

| Task | Command |
| --- | --- |
| Preview the site | `python3 -m http.server 8000`, then open `/08_realistic_digital_twin/` |
| Install | `npm ci` |
| Unit tests | `npm test` |
| Site check | `npm run check:site` |
| Archived packages | `npm run verify:checksums` (when an archived phase package changes) |
| Browser tests | `npm run test:e2e` (after `npx playwright install chromium`) |

The model, figure, plate and handbook builds need Python 3 and, for some, Blender; the full table is under
"Development" in `README.md`. They are not pull-request gates.

## Git & GitHub workflow (all Wakers and agents)

Enforced by branch protection on main; a brief never overrides these rules.

1. **Branching:** never commit/push to `main`, never force-push. Every task: `git fetch origin` then branch from `origin/main` (not a local branch). Name: `<type>/<topic>-<YYYYMMDD>`, type in `fix|feat|docs|ci|eval|chore`. One task = one branch = one PR. Use `git worktree`; remove worktree and local branch after the PR is opened.

2. **Pull requests:** always Draft; only Adel marks ready and merges; agents never merge/approve/dismiss. Title `"<type>: <what changed>"`. Body sections in order: **What changed**; **Verified** (exact commands + results, no unverified claims); **Not verified / residual risk**; **Reviewer requested** (مدقق الأنظمة for any GACAR/SANS/AIP/regulatory wording, مختبر الجودة for UI/flow). Keep PRs small; split unrelated changes.

3. **Gates before PR:** `npm ci`, `npm test` and `npm run check:site`; `npm run verify:checksums` when archived packages change. *(Script names reflect this repo's `package.json`; Blender build/render scripts are not PR gates.)*

4. **Red lines:** no secrets/tokens/keys anywhere (code, briefs, PR text, logs, memory, knowledge); never add repo secrets — report missing and stop. No production changes (deploys, Vercel/Cloudflare/HF settings, DNS, billing); if a fix is config-only, write exact steps and stop. No external communication from a repo task. Regulatory text: no new numbers without a cited GACAR/AIP source; uncertain items marked «يحتاج تحقق» and routed to مدقق الأنظمة.

5. **Ownership:** one primary writer per repo — **مهندس البرمجيات (Software Engineer)** writes the code; **مهندس العمليات (Operations Engineer)** owns `.github/`, infrastructure and deploy configuration; **مطوّر الواجهات (Frontend Developer)** owns the UI layer of the flygaca websites; **دعم شرّفونا (Sharrafona support)** delivers drafts only, in the Sharrafona repository, and does not write to other repositories. Writers/advisors/analysts deliver drafts under `docs/audits/` or `docs/drafts/` on their own branch and do not edit `src/`, `evals/` or `landing/` unless a brief explicitly assigns the file set. Reviewers comment on PRs, never push to the author's branch. Scheduled automations are report-only: no branches, commits or PRs.

6. **Reporting:** only verified facts with command, commit SHA and PR URL. If a finding contradicts an earlier report (e.g. already fixed on main), say so and name the commit. Max 3–5 agent sessions per repo at once; if the daemon/runner is saturated, wait, don't loop.
