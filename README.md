# Design Returns

**designreturns.com** — an evidence-based directory of design engineers and brand/marketing builders in finance and other regulated industries. Admission by evidence, not taste. Free to be listed, forever. Spotlight is editorial, never sold.

Static Next.js (App Router, TypeScript, Tailwind v4), styled on shadcn/ui tokens with the ohm type system (Coconat display, Helvetica Neue everywhere else). No database, no paid services: profiles are JSON files in this repo, validated with zod at build time; applications arrive through Netlify Forms.

## Run locally

```bash
npm install
npm run dev          # http://localhost:3000
```

Other scripts:

| Script | What it does |
| --- | --- |
| `npm run build` | Validates every profile, then builds the static site into `out/`. Fails on any invalid profile. |
| `npm run validate` | Validates profiles only (fast). Prints how many TODO placeholders remain. |
| `npm run check-links` | Requests every evidence, highlight and profile URL and prints the dead ones. Exits 1 if any are dead. Add `-- --write` to stamp `isLive` and `lastChecked` into the profile files. |
| `npm run typecheck` | `tsc --noEmit` (run `npm run build` once first so Next generates route types). |

To preview the production build: `npx serve out` (or any static file server pointed at `out/`).

## Add a profile (admission = a commit)

1. Read the application in Netlify → Forms → `apply`, and check it against `/rubric`.
2. Create `content/profiles/<slug>.json`. The file name must equal the `slug`. Copy `greg-robleto.json` as a template.
3. Fill every field:
   - `highlight` — `{ title, url, outcome, image, imageAlt }`. Put the image in `public/profiles/<slug>/` and reference it as `/profiles/<slug>/highlight.jpg`; leave `image` as `""` to get the typographic plate instead.
   - `linkedin` — the person's `linkedin.com/in/…` URL (asked for on /apply). `photo` (optional) — a headshot in `public/profiles/<slug>/`, e.g. saved from LinkedIn with their OK; shown on the map and in lists, initials otherwise.
   - `state` (optional, US postal code like `"VA"`) — places the person on the homepage map. Without it they still list, under "Location not yet on the map".
   - `specialties`, `industries` (fixed list in `lib/taxonomy.ts`; each maps to a homepage tier: Banking, Investing (asset management), Insurance, Finance (fintech)), `availability` (`Open to work` / `Open to freelance` / `Not looking`), `location`, `remote`, `links`.
   - `evidence` — 2–5 items of `{ url, kind: "product"|"system"|"shipped", cleared, roleNote, lastChecked: "YYYY-MM-DD" or "", isLive }`. `kind` is Live product / System in use / Shipped work (labels in `lib/taxonomy.ts`); `cleared: true` marks work that passed compliance or legal review and shipped. These are categories, not grades.
   - `verifiedAt` — the decision date, `YYYY-MM-DD`.
   - `status` — `"admitted"` to list, `"lapsed"` to hide.
4. `npm run check-links -- --write` to stamp live status, then `npm run build`. The build enforces the link rule for admitted profiles (2+ links, one live, one live product or system in use; or 3 links if all are shipped work).
5. Commit and push. Netlify redeploys.

**Ordering and lapsing.** The directory lists admitted profiles newest `verifiedAt` first. A profile whose `verifiedAt` is more than 12 months + 30 days old is hidden automatically at the next build (and the build prints a warning) — set a new `verifiedAt` after re-verification, or set `status: "lapsed"`.

**TODO placeholders.** Any string starting with `TODO` is a placeholder: it validates, renders as a red dashed TODO marker, is never linked, and is skipped by `check-links`. Admitted profiles with TODO evidence are exempt from the link rule until filled in — don't deploy publicly until `npm run validate` reports none.

## Homepage explorer

The homepage is a dark stage: a dot-matrix US map (`components/explorer/us-dot-map.tsx`) lit by the states where admitted people are based, and beside it a people panel (`panels.tsx`) with sector pills — All, Banking, Investing, Insurance, Finance. Picking a sector shows its header (blurb and US regulators), filters the list and lights only that sector on the map; clicking a state narrows the list to that state. The People / Jobs toggle is in place; Jobs is a placeholder until the job board lands. Filters live in the URL (`/?sector=banking&state=VA&view=jobs`).

Sectors, their blurbs and their US regulators live in `SECTORS` in `lib/taxonomy.ts`. The map grid is generated once from `us-atlas` by `npm run build:map` into `lib/us-dots.json` (committed).

**Display font.** Coconat (by Collletttivo, free) is self-hosted: put `Coconat-Regular.woff2` in `public/fonts/`. Until it's there, display titles fall back to Georgia.

## Job board

Same model as profiles: one JSON file per job in `content/jobs/`, validated with zod at build time, listed by commit.

1. Read the submission in Netlify → Forms → `post-job` (from `/jobs/post/`).
2. Copy `content/jobs/_template.json` to `content/jobs/<slug>.json` (file name = `slug`; files starting with `_` never load). Fill in:
   - `sector` (`banking` / `investing` / `insurance` / `finance`), `state` (required unless `workplace` is `Remote (US)`), `location`, `workplace`, `employment`.
   - `salary` — `{ min, max, period: "year" | "hour" }`. Required: no pay range, no listing.
   - `summary` (≤ 280 chars), optional `complianceNote` (what ships through review), `specialties`, `applyUrl`, optional `logo` (`/jobs/<slug>/logo.png` in `public/`).
   - `postedAt` (`YYYY-MM-DD`) and `status` (`open` / `closed`).
3. `npm run build`, commit, push.

Listings hide themselves 60 days after `postedAt` (the build prints a warning); set a new `postedAt` to re-post, or `status: "closed"` to end one early. Jobs show on the homepage (People / Jobs toggle), at `/jobs/` grouped by sector, and at `/jobs/<slug>/` with schema.org JobPosting data for search engines. Posting is free for now.

### Imported jobs

`npm run import-jobs` pulls design roles from employers' public job boards on Greenhouse, Ashby and Workday (no keys). Employers live in `content/employers.json`: `id`, `company`, `companyUrl`, `sector`, `ats` (`greenhouse` | `ashby` | `workday`) and `board`: the token in `boards.greenhouse.io/<board>` or `jobs.ashbyhq.com/<board>`, or for Workday `<tenant>.wd<N>/<site>` from the career site's address `<tenant>.wd<N>.myworkdayjobs.com/<site>` (find it on the company's careers page).

Workday has no published API; the importer uses the JSON board API that Workday's own career sites use. It searches only for design titles, fetches only matching postings, goes one employer at a time with 1.5 s between requests, and backs off when Workday answers 429 (rate limited), giving up on a board after 90 s. A board that still refuses is listed under "Boards that failed" and its jobs are left as they were. Boards that refuse daily reads are marked `"cadence": "weekly"` in `content/employers.json`: the scheduled run reads them on Mondays only (manual runs read every board; `npm run import-jobs -- --daily` skips them). Workday pay ranges come from the posting text (often one range per city; the first is used).

- Design titles only (no recruiters, engineers, or interns), US only, and **no pay range, no listing**. Pay comes from the board's structured fields first, then the posting text. Stripe, for one, publishes ranges only on its own site, so its roles are skipped.
- The same role posted in several cities becomes one listing. A new listing's `postedAt` is the day it was first imported, so the 60 days run from first listed here; the employer's own publish date is kept in `source.publishedAt`.
- Imported jobs carry a `source` block. On re-sync the script refreshes title, location, pay and apply link, and **keeps** `summary`, `complianceNote`, `specialties`, `sector` and `logo`. Edit those freely. Roles that leave the employer's board are closed (and reopened if they come back). Hand-posted jobs are never touched.
- `--dry-run` writes nothing, `--only=ramp,brex` limits the run, and `--report=file.md` writes the summary.
- Logos: `npm run fetch-logos` (with `BRANDMARKS_TOKEN=pk_...` in `.env.local` or the environment) saves a logo from the brandmarks.dev API for each employer with an open imported job, as `public/logos/<employer>.svg` (colour mark, shown on a white tile), and sets `logo` on that employer's jobs. Logos are committed, so the site needs no key. `brandmark` in `employers.json` is the brandmarks company id (e.g. `citigroup`); without it the domain is tried. Companies brandmarks doesn't carry keep their initials. `--refresh` re-downloads.
- `.github/workflows/import-jobs.yml` runs both daily (add the `BRANDMARKS_TOKEN` repo secret for logos) and opens or updates one PR (`bot/job-sync`) for review: rewrite the drafted summaries, check specialties, add a `complianceNote`, then merge. Turn on Settings → Actions → General → "Allow GitHub Actions to create and approve pull requests" first.

## Deploy to Netlify (free tier)

`netlify.toml` already sets the build command (`npm run build`) and publish directory (`out`).

1. Push this repo to GitHub.
2. In Netlify: **Add new project → Import an existing project**, pick the repo. Settings come from `netlify.toml`.
3. **Forms:** in Project configuration → Forms, enable form detection, then redeploy. Netlify registers the `apply` and `post-job` forms from `public/__forms.html` (keep its field names in sync with `components/apply-form.tsx` and `components/post-job-form.tsx`). Spam: honeypot field `bot-field`; Netlify's Akismet filtering is on by default. Set up an email notification for new submissions under Forms → Form notifications.
4. **Domain:** Domain management → add `designreturns.com` and follow the DNS instructions.

The apply form posts to `/__forms.html` with JavaScript (after client-side validation of the link rule) and falls back to a plain POST to `/apply/thanks/` without JavaScript. Submissions only work on Netlify — locally the form shows a "didn't send" message, which is expected.

## Layout

```
app/                  / (explorer + register); (site)/ holds /p/[slug] , /rubric , /apply , /apply/thanks
components/explorer/  tier stack, US dot map, people/jobs panels
components/ui/        shadcn primitives (button, badge)
components/           site chrome, badges, profile card/highlight, apply form
content/profiles/     one JSON file per person — the whole database
content/jobs/         one JSON file per job (+ _template.json)
content/employers.json employer boards for npm run import-jobs
lib/schema.ts         zod profile schema (+ link rule for admitted profiles)
lib/rubric.ts         the link-count rule, shared by build and /apply
lib/taxonomy.ts       specialties, industries, availability, evidence kinds, SECTORS
lib/us-states.ts      state codes + FIPS; lib/us-dots.json is the generated map grid
lib/profiles.ts       load + validate + sort + lapse logic
lib/jobs.ts           job schema, loader, 60-day expiry, salary formatting
scripts/              validate.ts, check-links.ts, import-jobs.ts
public/__forms.html   Netlify Forms detection
```
