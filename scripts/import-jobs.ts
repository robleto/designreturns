/**
 * npm run import-jobs — pull design roles from employers' public job boards
 * (Greenhouse and Ashby) into content/jobs as one JSON file per role.
 *
 *   npm run import-jobs                 sync every employer in content/employers.json
 *   npm run import-jobs -- --dry-run    print what would change, write nothing
 *   npm run import-jobs -- --only=ramp,brex
 *   npm run import-jobs -- --daily     # skip employers with "cadence": "weekly"
 *   npm run import-jobs -- --report=sync-report.md   also write a Markdown summary
 *
 * Rules, in the board's terms:
 *  - Design roles only, by title. Recruiters, engineers and interns are out.
 *  - US only. A role needs a state, or must be remote in the US.
 *  - No pay range, no listing: structured pay first, then the posting's text.
 *  - One listing per role: the same title posted in several cities is merged.
 *  - Only jobs this script created are touched. On re-sync it refreshes the
 *    facts (title, location, pay, apply link) and keeps what a reviewer wrote
 *    (summary, complianceNote, specialties, sector, logo).
 *  - A role that leaves the employer's board is closed. If an employer's
 *    board can't be fetched, its jobs are left alone.
 */
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { JobSchema, type Job } from "../lib/jobs";
import { loadEmployers, logoFor, WORKDAY_BOARD, type Employer } from "../lib/employers";
import { EMPLOYMENT, SPECIALTIES, WORKPLACE } from "../lib/taxonomy";
import { US_STATES, type StateCode } from "../lib/us-states";

const ROOT = process.cwd();
const JOBS_DIR = path.join(ROOT, "content", "jobs");

// ---------------------------------------------------------------- normalized posting

type Workplace = (typeof WORKPLACE)[number];
type Employment = (typeof EMPLOYMENT)[number];
type Specialty = (typeof SPECIALTIES)[number];

/** One ATS posting, reduced to what the board needs. */
interface Posting {
  id: string;
  title: string;
  /** Raw location text, e.g. "New York, New York, United States". */
  locations: string[];
  /** States we could resolve; empty if none. */
  states: StateCode[];
  /** True when every location is in the US (or US-remote). */
  us: boolean;
  workplace: Workplace;
  employment: Employment | "Intern" | "Other";
  salary: Job["salary"] | null;
  text: string;
  applyUrl: string;
  postedAt: string;
}

// ---------------------------------------------------------------- title rules

const DESIGN_TITLE =
  /\b(designers?|ux|ui|design (lead|manager|director|engineer|technologist|systems?|operations|ops|infrastructure)|(head|director|vp|vice president|manager|lead)\b[^,]*\bdesign)\b/i;
const NOT_DESIGN =
  /\b(recruit\w*|sourc\w*|talent|backend|back-end|compensation|sales|instructional|interior|hardware|circuit|asic|chip|mechanical|learning|curriculum|game|solutions? design\w*|software design|engineering manager|software engineer|intern(ship)?|co-?op|apprentice)\b/i;

export function isDesignRole(title: string): boolean {
  return DESIGN_TITLE.test(title) && !NOT_DESIGN.test(title);
}

const SPECIALTY_RULES: [RegExp, Specialty][] = [
  [/content design|ux writ|content strateg|copy/i, "Content design"],
  [/design system|design infra|design ops/i, "Design systems"],
  [/design engineer|design technolog|front.?end|prototyp/i, "Front-end"],
  [/data vis|visuali[sz]ation/i, "Data viz"],
  [/accessib/i, "Accessibility"],
  [/brand|creative|motion|illustrat|visual|graphic|3d/i, "Brand"],
  [/marketing|website|web presence|\bweb\b/i, "Marketing sites"],
  [/product design|\bux\b|\bui\b|interaction|experience|product/i, "Product UI"],
];

/** A first guess from the title; reviewers correct it in the PR. */
export function specialtiesFor(title: string): Specialty[] {
  const out = SPECIALTY_RULES.filter(([re]) => re.test(title)).map(([, s]) => s);
  return (out.length ? out : (["Product UI"] as Specialty[])).slice(0, 4);
}

// ---------------------------------------------------------------- text helpers

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** HTML (possibly entity-escaped, as Greenhouse sends it) to plain text with paragraph breaks. */
export function htmlToText(html: string): string {
  let s = html;
  if (/&lt;\w/.test(s)) s = decodeEntities(s);
  s = s
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\/?(p|div|li|ul|ol|h[1-6]|section|tr)\b[^>]*>/gi, "\n\n")
    .replace(/<[^>]+>/g, "");
  return decodeEntities(s)
    .replace(/[ \t ]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function slugify(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Title as a merge key: case, punctuation and trailing whitespace don't split a role. */
const titleKey = (t: string) => slugify(t);

const SUMMARY_HEADINGS =
  /^(about the (role|team|job|position|opportunity)|the role|the opportunity|role overview|overview|what you'?ll do|what you will do|in this role|your role|the team|about this role)\s*:?\s*$/i;

/**
 * A draft summary (≤ 280 chars) from the posting. Each prose paragraph is
 * scored: talking about the role ("we're hiring a", "you'll", the title's own
 * words) and sitting under an "About the role" heading count for it; mission
 * statements, quotes and requirements count against. Best score wins, earliest
 * on a tie. Reviewers rewrite it in the PR.
 */
export function draftSummary(text: string, company: string, title: string): string {
  const paras = text
    .split(/\n+/)
    .map((p) => p.replace(/(\S+)\s+https?:\/\/\1\/?(?=\s|$|[.,])/g, "$1").replace(/\s+https?:\/\/\S+/g, "").trim())
    .filter(Boolean);
  const isProse = (p: string) => p.length >= 60 && /[.!]/.test(p) && !/^[-•*·]/.test(p);
  const titleWords = slugify(title).split("-").filter((w) => w.length > 3 && !/^(senior|staff|principal|lead|manager)$/.test(w));
  const co = company.split(/\s+/)[0].replace(/\W/g, "");
  let underRole = false;
  let best: { p: string; score: number } | undefined;
  for (const p of paras) {
    if (SUMMARY_HEADINGS.test(p)) { underRole = true; continue; }
    if (!isProse(p)) {
      // Another heading ends the "About the role" section.
      if (p.length < 60 && !/[.!]$/.test(p)) underRole = false;
      continue;
    }
    let score = 0;
    if (underRole) score += 3;
    if (/\b(looking for|hiring|this role|in this role|you['’]ll|you will|as (a|an|the) )/i.test(p)) score += 3;
    score += Math.min(2, titleWords.filter((w) => new RegExp(`\\b${w}`, "i").test(p)).length);
    if (/\b(our mission|we believe|mission is|founded in|backed by|valuation|customers worldwide|equal opportunity)\b/i.test(p)) score -= 4;
    if (new RegExp(`^(at |about |why )?${co}\\b.{0,40}\\b(is|was|builds|helps|serves)\\b`, "i").test(p)) score -= 3;
    if (/^["“]/.test(p)) score -= 4;
    if (/\b(years of experience|portfolio that|you have|requirements?|qualifications?)\b/i.test(p)) score -= 2;
    if (!best || score > best.score) best = { p, score };
  }
  if (!best) return `${title} at ${company}.`;
  return clip(unshout(best.p, company), 280);
}

/** "AS A STAFF DESIGNER, YOU'LL…" → "As a staff designer, you'll…", keeping the company name. */
function unshout(p: string, company: string): string {
  const letters = p.replace(/[^A-Za-z]/g, "");
  if (!letters || letters.replace(/[^A-Z]/g, "").length / letters.length < 0.8) return p;
  const lower = p.toLowerCase().replace(/(^|[.!?]\s+)([a-z])/g, (_, pre: string, c: string) => pre + c.toUpperCase());
  return lower.replace(new RegExp(`\\b${company.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gi"), company);
}

function clip(s: string, max: number): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const sentence = cut.lastIndexOf(". ");
  if (sentence > max * 0.5) return cut.slice(0, sentence + 1);
  return cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:\s]+$/, "") + "…";
}

// ---------------------------------------------------------------- pay

/** Sane bounds for a US design salary; anything outside is a parse error, not a listing. */
function plausible(s: Job["salary"]): boolean {
  if (s.min <= 0 || s.max < s.min) return false;
  return s.period === "hour" ? s.min >= 15 && s.max <= 500 : s.min >= 30_000 && s.max <= 1_500_000;
}

const MONEY = String.raw`\$\s?(\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?\s*([kK])?`;
const RANGE = new RegExp(`${MONEY}\\s*(?:USD)?\\s*(?:-|–|—|to)\\s*(?:USD\\s*)?${MONEY}`);

/** "$147,000 - $187,000", "$188K – $440K", "$45 to $60 per hour" → a salary, from free text. */
export function salaryFromText(text: string): Job["salary"] | null {
  const m = RANGE.exec(text);
  if (!m) return null;
  const num = (n: string, k?: string) => Math.round(Number(n.replace(/,/g, "")) * (k ? 1000 : 1));
  const min = num(m[1], m[2]);
  const max = num(m[3], m[4] ?? m[2]);
  const after = text.slice(m.index, m.index + m[0].length + 40);
  const period = /per hour|\/\s?h(ou)?r|hourly/i.test(after) || max < 1000 ? "hour" : "year";
  const s = { min, max, period } as const;
  return plausible(s) ? s : null;
}

// ---------------------------------------------------------------- location

const STATE_BY_NAME = new Map<string, StateCode>(
  (Object.entries(US_STATES) as [StateCode, { name: string }][]).map(([code, s]) => [s.name.toLowerCase(), code]),
);
const STATE_CODE_SET = new Set(Object.keys(US_STATES));
const CITY_STATE: Record<string, StateCode> = {
  nyc: "NY", "new york city": "NY", "new york": "NY", sf: "CA", "san francisco": "CA", "bay area": "CA",
  "los angeles": "CA", "menlo park": "CA", "palo alto": "CA", seattle: "WA", bellevue: "WA", boston: "MA",
  chicago: "IL", denver: "CO", austin: "TX", dallas: "TX", charlotte: "NC", atlanta: "GA", miami: "FL",
  "salt lake city": "UT", "lehi": "UT", phoenix: "AZ", columbus: "OH", "washington, dc": "DC", "washington dc": "DC",
};
const NON_US =
  /\b(canada|toronto|vancouver|montreal|mexico|brazil|s[aã]o paulo|uk|united kingdom|london|ireland|dublin|spain|barcelona|madrid|portugal|lisbon|france|paris|germany|berlin|netherlands|amsterdam|poland|warsaw|india|bangalore|bengaluru|singapore|japan|tokyo|australia|sydney|israel|tel aviv|philippines|colombia|argentina|emea|apac|latam|europe)\b/i;
const US_MARK = /\b(us|usa|u\.s\.|united states|america)\b/i;

/** Resolve one location string to a state, if it names one. */
export function stateOf(loc: string): StateCode | undefined {
  const parts = loc.split(/[,;/|()\-–]/).map((p) => p.trim()).filter(Boolean);
  for (const p of parts) {
    if (p.length === 2 && STATE_CODE_SET.has(p.toUpperCase()) && p === p.toUpperCase()) return p as StateCode;
    const byName = STATE_BY_NAME.get(p.toLowerCase());
    if (byName) return byName;
  }
  const l = loc.toLowerCase();
  for (const [city, code] of Object.entries(CITY_STATE)) {
    if (new RegExp(`\\b${city.replace(/[.,]/g, "\\$&")}\\b`).test(l)) return code;
  }
  return undefined;
}

/** Every state a free-text location names: "San Francisco, CA, New York, NY, or Remote" → CA, NY. */
export function statesIn(loc: string): StateCode[] {
  const codes = [...loc.matchAll(/\b([A-Z]{2})\b/g)].map((m) => m[1]).filter((c) => STATE_CODE_SET.has(c)) as StateCode[];
  const one = stateOf(loc);
  return uniq(one ? [one, ...codes] : codes);
}

/** Is this location in the US (or US-remote)? */
function isUsLocation(loc: string): boolean {
  if (stateOf(loc)) return !NON_US.test(loc) || US_MARK.test(loc);
  // A bare "Remote" on a US employer's board means US-remote.
  return US_MARK.test(loc) || /^\s*remote\s*$/i.test(loc);
}

// ---------------------------------------------------------------- fetch

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** GET, or POST when `body` is given. Retries network errors and 5xx; waits out 429s. */
async function getJson(url: string, body?: unknown, opts: { attempts?: number; maxWaitMs?: number } = {}): Promise<unknown> {
  const attempts = opts.attempts ?? 4;
  const maxWait = opts.maxWaitMs ?? 120_000;
  for (let attempt = 1; ; attempt++) {
    let retryAfter = 0;
    try {
      const res = await fetch(url, {
        method: body === undefined ? "GET" : "POST",
        signal: AbortSignal.timeout(30_000),
        headers: { accept: "application/json", ...(body === undefined ? {} : { "content-type": "application/json" }) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      if (res.status === 429) {
        retryAfter = Math.min(maxWait, (Number(res.headers.get("retry-after")) || 20 * attempt) * 1000);
        throw new Error("HTTP 429 (rate limited)");
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      if (attempt >= attempts) throw new Error(`${url}: ${(e as Error).message}`);
      await sleep(retryAfter || 1000 * attempt);
    }
  }
}

const isoDay = (s: string) => new Date(s).toISOString().slice(0, 10);

// Greenhouse: https://developers.greenhouse.io/job-board.html
const GhJobs = z.object({
  jobs: z.array(
    z.object({
      id: z.number(),
      title: z.string(),
      absolute_url: z.string(),
      first_published: z.string().nullish(),
      updated_at: z.string(),
      content: z.string().nullish(),
      location: z.object({ name: z.string().nullish() }).nullish(),
      offices: z.array(z.object({ name: z.string().nullish(), location: z.string().nullish() })).nullish(),
      pay_input_ranges: z
        .array(z.object({ min_cents: z.number(), max_cents: z.number(), currency_type: z.string(), title: z.string().nullish() }))
        .nullish(),
    }),
  ),
});

async function fetchGreenhouse(board: string): Promise<Posting[]> {
  const data = GhJobs.parse(
    await getJson(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(board)}/jobs?content=true&pay_transparency=true`),
  );
  return data.jobs.map((j) => {
    const loc = j.location?.name?.trim() || j.offices?.map((o) => o.location || o.name).filter(Boolean).join("; ") || "";
    const locations = loc.split(/\s*;\s*/).filter(Boolean);
    const text = htmlToText(j.content ?? "");
    // Office records often carry the full "City, State, Country" when the label doesn't ("Mountain View, US").
    const officeLocs = (j.offices ?? []).map((o) => o.location).filter((l): l is string => !!l && isUsLocation(l));
    const states = uniq([...locations, ...officeLocs].flatMap(statesIn));
    const remote = /remote/i.test(loc);
    const workplace: Workplace = remote ? "Remote (US)" : /\bhybrid\b/i.test(text) ? "Hybrid" : "On-site";
    // Structured pay zones: prefer the zone naming this job's state, else the first USD zone.
    const zones = (j.pay_input_ranges ?? []).filter((z) => z.currency_type === "USD");
    const zone =
      zones.find((z) => states.some((s) => z.title && (z.title.includes(`, ${s}`) || z.title.includes(US_STATES[s].name)))) ?? zones[0];
    let salary: Job["salary"] | null = null;
    if (zone) {
      const min = Math.round(zone.min_cents / 100);
      const max = Math.round(zone.max_cents / 100);
      const s = { min, max, period: max < 1000 ? "hour" : "year" } as const;
      salary = plausible(s) ? s : null;
    }
    salary ??= salaryFromText(text);
    return {
      id: String(j.id),
      title: j.title.trim(),
      locations,
      states,
      us: locations.length > 0 && locations.every(isUsLocation),
      workplace,
      employment: /\bcontract(or)?\b/i.test(j.title) ? "Contract" : /\bpart[- ]time\b/i.test(j.title) ? "Part-time" : "Full-time",
      salary,
      text,
      applyUrl: j.absolute_url,
      postedAt: isoDay(j.first_published ?? j.updated_at),
    } satisfies Posting;
  });
}

// Ashby: https://developers.ashbyhq.com/docs/public-job-posting-api
const AshbyAddress = z
  .object({ postalAddress: z.object({ addressRegion: z.string().nullish(), addressCountry: z.string().nullish() }).nullish() })
  .nullish();
const AshbyJobs = z.object({
  jobs: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      location: z.string().nullish(),
      secondaryLocations: z.array(z.object({ location: z.string().nullish(), address: AshbyAddress })).nullish(),
      address: AshbyAddress,
      employmentType: z.string().nullish(),
      workplaceType: z.string().nullish(),
      isRemote: z.boolean().nullish(),
      isListed: z.boolean().nullish(),
      publishedAt: z.string(),
      jobUrl: z.string(),
      applyUrl: z.string().nullish(),
      descriptionPlain: z.string().nullish(),
      descriptionHtml: z.string().nullish(),
      compensation: z
        .object({
          summaryComponents: z
            .array(
              z.object({
                compensationType: z.string(),
                interval: z.string().nullish(),
                currencyCode: z.string().nullish(),
                minValue: z.number().nullish(),
                maxValue: z.number().nullish(),
              }),
            )
            .nullish(),
        })
        .nullish(),
    }),
  ),
});

const US_COUNTRY = /^(us|usa|united states( of america)?)$/i;

async function fetchAshby(board: string): Promise<Posting[]> {
  const data = AshbyJobs.parse(
    await getJson(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(board)}?includeCompensation=true`),
  );
  return data.jobs
    .filter((j) => j.isListed !== false)
    .map((j) => {
      const places = [
        { location: j.location ?? "", address: j.address },
        ...(j.secondaryLocations ?? []).map((s) => ({ location: s.location ?? "", address: s.address })),
      ];
      const states = uniq(
        places
          .map((p) => {
            const r = p.address?.postalAddress?.addressRegion?.trim();
            if (r) return STATE_CODE_SET.has(r.toUpperCase()) ? (r.toUpperCase() as StateCode) : STATE_BY_NAME.get(r.toLowerCase());
            return stateOf(p.location);
          })
          .filter((s): s is StateCode => !!s),
      );
      const us = places.every((p) => {
        const c = p.address?.postalAddress?.addressCountry?.trim();
        return c ? US_COUNTRY.test(c) : isUsLocation(p.location);
      });
      const wt = (j.workplaceType ?? "").toLowerCase();
      const workplace: Workplace = wt === "remote" ? "Remote (US)" : wt === "hybrid" ? "Hybrid" : wt === "onsite" ? "On-site" : j.isRemote ? "Remote (US)" : "On-site";
      const et = (j.employmentType ?? "FullTime").toLowerCase();
      const employment: Posting["employment"] =
        et === "fulltime" ? "Full-time" : et === "parttime" ? "Part-time" : et === "contract" ? "Contract" : et === "intern" ? "Intern" : "Other";
      const text = j.descriptionPlain?.trim() || htmlToText(j.descriptionHtml ?? "");
      const comp = (j.compensation?.summaryComponents ?? []).find(
        (c) => c.compensationType === "Salary" && (c.currencyCode ?? "USD") === "USD" && c.minValue && c.maxValue,
      );
      let salary: Job["salary"] | null = null;
      if (comp) {
        const s = { min: Math.round(comp.minValue!), max: Math.round(comp.maxValue!), period: /hour/i.test(comp.interval ?? "") ? "hour" : "year" } as const;
        salary = plausible(s) ? s : null;
      }
      salary ??= salaryFromText(text);
      return {
        id: j.id,
        title: j.title.trim(),
        locations: places.map((p) => p.location).filter(Boolean),
        states,
        us,
        workplace,
        employment,
        salary,
        text,
        applyUrl: j.jobUrl,
        postedAt: isoDay(j.publishedAt),
      } satisfies Posting;
    });
}

// Workday: no published API. Its career sites run on a JSON board API
// (/wday/cxs/<tenant>/<site>/jobs to search, /wday/cxs/<tenant>/<site><path>
// for a posting), which rate-limits. So: search for design titles only, fetch
// details only for titles that pass, and keep requests spaced out.
const WD_GAP_MS = 1500;
const WD_SEARCHES = ["designer", "design"];
const WD_PAGE = 20;
const WD_MAX_PAGES = 5;
/** Per employer: past this, give up on its board for this run rather than wait out a rate limit. */
const WD_BUDGET_MS = 90_000;
let wdLast = 0;
let wdDeadline = Infinity;
async function wdJson(url: string, body?: unknown): Promise<unknown> {
  const wait = wdLast + WD_GAP_MS - Date.now();
  if (wait > 0) await sleep(wait);
  if (Date.now() > wdDeadline) throw new Error(`gave up after ${WD_BUDGET_MS / 1000}s (rate limited)`);
  try {
    return await getJson(url, body, { attempts: 3, maxWaitMs: 30_000 });
  } finally {
    wdLast = Date.now();
  }
}

const WdSearch = z.object({
  total: z.number().nullish(),
  jobPostings: z.array(z.object({ title: z.string(), externalPath: z.string() })).nullish(),
});
const WdDetail = z.object({
  jobPostingInfo: z.object({
    id: z.string().nullish(),
    jobReqId: z.string().nullish(),
    title: z.string(),
    jobDescription: z.string().nullish(),
    location: z.string().nullish(),
    additionalLocations: z.array(z.string()).nullish(),
    startDate: z.string().nullish(),
    timeType: z.string().nullish(),
    externalUrl: z.string(),
    country: z.object({ descriptor: z.string().nullish() }).nullish(),
  }),
});

async function fetchWorkday(board: string): Promise<Posting[]> {
  const [, tenant, wd, site] = WORKDAY_BOARD.exec(board)!;
  const base = `https://${tenant}.${wd}.myworkdayjobs.com/wday/cxs/${tenant}/${site}`;
  wdDeadline = Date.now() + WD_BUDGET_MS;

  // Search is ranked by relevance: page until a page has no design titles.
  const paths = new Map<string, string>();
  for (const searchText of WD_SEARCHES) {
    for (let page = 0; page < WD_MAX_PAGES; page++) {
      const res = WdSearch.parse(
        await wdJson(`${base}/jobs`, { appliedFacets: {}, limit: WD_PAGE, offset: page * WD_PAGE, searchText }),
      );
      const jobs = res.jobPostings ?? [];
      const hits = jobs.filter((j) => isDesignRole(j.title));
      for (const j of hits) paths.set(j.externalPath, j.title);
      if (!hits.length || jobs.length < WD_PAGE || (page + 1) * WD_PAGE >= (res.total ?? 0)) break;
    }
  }

  const postings: Posting[] = [];
  for (const externalPath of paths.keys()) {
    const { jobPostingInfo: j } = WdDetail.parse(await wdJson(`${base}${externalPath}`));
    const locations = [j.location, ...(j.additionalLocations ?? [])].filter((l): l is string => !!l?.trim());
    const text = htmlToText(j.jobDescription ?? "");
    const states = uniq(locations.flatMap(statesIn));
    const country = j.country?.descriptor?.trim();
    const remote = locations.some((l) => /remote/i.test(l));
    postings.push({
      id: j.jobReqId || j.id || externalPath,
      title: j.title.trim(),
      locations,
      states,
      us: country ? US_COUNTRY.test(country) && locations.every((l) => !NON_US.test(l)) : locations.every(isUsLocation),
      workplace: remote ? "Remote (US)" : /\bhybrid\b/i.test(text) ? "Hybrid" : "On-site",
      employment: /part/i.test(j.timeType ?? "") ? "Part-time" : /\b(contract|temporary)\b/i.test(j.title) ? "Contract" : /\bintern/i.test(j.title) ? "Intern" : "Full-time",
      salary: salaryFromText(text),
      text,
      applyUrl: j.externalUrl,
      postedAt: j.startDate ? isoDay(j.startDate) : new Date().toISOString().slice(0, 10),
    });
  }
  return postings;
}

// ---------------------------------------------------------------- build listings

type Skip = "intern" | "non-US" | "no pay range" | "no state" | "invalid";

interface Listing {
  key: string;
  ids: string[];
  title: string;
  location: string;
  state?: StateCode;
  workplace: Workplace;
  employment: Employment;
  salary: Job["salary"];
  text: string;
  applyUrl: string;
  /** When the employer first published it (earliest across merged postings). */
  publishedAt: string;
}

/** Merge per-city postings of one role and apply the board's rules. */
function toListings(postings: Posting[]): { listings: Listing[]; skipped: { title: string; why: Skip }[] } {
  const groups = new Map<string, Posting[]>();
  for (const p of postings) {
    if (!isDesignRole(p.title)) continue;
    const k = titleKey(p.title);
    groups.set(k, [...(groups.get(k) ?? []), p]);
  }
  const listings: Listing[] = [];
  const skipped: { title: string; why: Skip }[] = [];

  for (const [key, unsorted] of groups) {
    // ATS feeds don't keep a stable order; sort so the lead posting (and the
    // listed location, state and pay) doesn't flip between runs.
    const all = [...unsorted].sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }));
    const title = all[0].title;
    const skip = (why: Skip) => skipped.push({ title, why });
    if (all.some((p) => p.employment === "Intern")) { skip("intern"); continue; }
    const group = all.filter((p) => p.us);
    if (!group.length) { skip("non-US"); continue; }
    const withPay = group.filter((p) => p.salary);
    if (!withPay.length) { skip("no pay range"); continue; }
    const states = uniq(group.flatMap((p) => p.states));
    const remote = group.some((p) => p.workplace === "Remote (US)");
    const workplace: Workplace = remote ? "Remote (US)" : group.some((p) => p.workplace === "Hybrid") ? "Hybrid" : "On-site";
    if (!states.length && workplace !== "Remote (US)") { skip("no state"); continue; }
    const publishedAt = group.map((p) => p.postedAt).sort()[0];
    const employment = group[0].employment;
    if (employment === "Intern" || employment === "Other") { skip("intern"); continue; }
    // The first posting with pay: per-city postings of one role share a range in practice.
    const lead = withPay[0];
    listings.push({
      key,
      ids: group.map((p) => p.id).sort(),
      title,
      location: formatLocations(group.flatMap((p) => p.locations), states, workplace),
      state: states[0],
      workplace,
      employment,
      salary: lead.salary!,
      text: lead.text,
      applyUrl: lead.applyUrl,
      publishedAt,
    });
  }
  return { listings, skipped };
}

/** "New York, NY · San Francisco, CA" — short, readable, capped at three places. */
function formatLocations(raw: string[], states: StateCode[], workplace: Workplace): string {
  const tidy = uniq(
    raw.map((l) =>
      l
        .replace(/^\s*(United States( of America)?|USA?)\s*[|,\-–]\s*/i, "")
        .replace(/[\s,|\-–]*(United States( of America)?|USA?)\s*$/i, "")
        .replace(/\s*\(HQ\)\s*/i, "")
        .replace(/,\s*([A-Za-z ]+)$/, (m, st: string) => {
          const code = STATE_BY_NAME.get(st.trim().toLowerCase());
          return code ? `, ${code}` : m;
        })
        .trim(),
    ),
  )
    .map((l) => (/^remote$/i.test(l) ? "Remote, US" : l))
    // "Mountain View" alone, when the office record told us the state.
    .map((l) => (states.length === 1 && !/remote/i.test(l) && !stateOf(l) ? `${l}, ${states[0]}` : l))
    .filter(Boolean);
  // One sprawling free-text location ("SF, NY, Portland, or Remote within…"): say it with states instead.
  if (tidy.some((l) => l.length > 60) && states.length) {
    return [...states.map((s) => US_STATES[s].name), ...(workplace === "Remote (US)" ? ["Remote"] : [])].join(" · ");
  }
  const text = tidy.length > 3 ? `${tidy.slice(0, 3).join(" · ")} +${tidy.length - 3}` : tidy.join(" · ");
  if (text) return text.length > 120 ? text.slice(0, 119) + "…" : text;
  return workplace === "Remote (US)" ? "Remote, US" : states.map((s) => US_STATES[s].name).join(" · ");
}

// ---------------------------------------------------------------- sync

interface Existing {
  file: string;
  job: Job;
}

function loadExisting(): Existing[] {
  if (!fs.existsSync(JOBS_DIR)) return [];
  return fs
    .readdirSync(JOBS_DIR)
    .filter((f) => f.endsWith(".json") && !f.startsWith("_"))
    .map((file) => ({ file, job: JobSchema.parse(JSON.parse(fs.readFileSync(path.join(JOBS_DIR, file), "utf8"))) }));
}

function uniqueSlug(base: string, taken: Set<string>): string {
  let slug = base.slice(0, 80).replace(/-+$/, "");
  for (let n = 2; taken.has(slug); n++) slug = `${base.slice(0, 76)}-${n}`;
  taken.add(slug);
  return slug;
}

function uniq<T>(xs: T[]): T[] {
  return [...new Set(xs)];
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (i < items.length) {
        const n = i++;
        out[n] = await fn(items[n]);
      }
    }),
  );
  return out;
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const only = args.find((a) => a.startsWith("--only="))?.slice(7).split(",").filter(Boolean);
  const reportPath = args.find((a) => a.startsWith("--report="))?.slice(9);
  const dailyOnly = args.includes("--daily");

  const employers = loadEmployers();
  const targets = only ? employers.filter((e) => only.includes(e.id))
    : dailyOnly ? employers.filter((e) => e.cadence === "daily")
    : employers;
  if (only && targets.length !== only.length) {
    throw new Error(`Unknown employer id(s): ${only.filter((id) => !employers.some((e) => e.id === id)).join(", ")}`);
  }

  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const existing = loadExisting();
  const taken = new Set(existing.map((e) => e.job.slug));
  const byKey = new Map(
    existing.filter((e) => e.job.source).map((e) => [`${e.job.source!.employer}:${e.job.source!.key}`, e]),
  );

  const writes: { file: string; job: Job; action: "added" | "updated" | "closed" | "reopened" }[] = [];
  const report: string[] = [];
  const failures: string[] = [];
  const skippedAll: { employer: string; title: string; why: Skip }[] = [];

  const fetchOne = async (emp: Employer) => {
    const t0 = Date.now();
    const done = (what: string) => console.error(`[import] ${emp.id} (${emp.ats}): ${what} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    try {
      const postings =
        emp.ats === "greenhouse" ? await fetchGreenhouse(emp.board)
        : emp.ats === "ashby" ? await fetchAshby(emp.board)
        : await fetchWorkday(emp.board);
      done(`${postings.length} postings`);
      return { emp, postings };
    } catch (e) {
      done(`failed: ${(e as Error).message}`);
      return { emp, error: (e as Error).message };
    }
  };
  // Greenhouse and Ashby publish APIs for this; Workday's board API is the one
  // its own career sites use and it rate-limits, so Workday goes one at a time.
  const [apiResults, workdayResults] = await Promise.all([
    mapLimit(targets.filter((e) => e.ats !== "workday"), 6, fetchOne),
    mapLimit(targets.filter((e) => e.ats === "workday"), 1, fetchOne),
  ]);
  const results = [...apiResults, ...workdayResults];

  for (const r of results) {
    const emp: Employer = r.emp;
    if ("error" in r) {
      failures.push(`${emp.id}: ${r.error}`);
      continue;
    }
    const { listings, skipped } = toListings(r.postings);
    skippedAll.push(...skipped.map((s) => ({ employer: emp.company, ...s })));
    const seen = new Set<string>();

    for (const l of listings) {
      const k = `${emp.id}:${l.key}`;
      seen.add(k);
      const prev = byKey.get(k);
      const facts = {
        title: clip(l.title, 90),
        company: emp.company,
        state: l.state,
        location: l.location,
        workplace: l.workplace,
        employment: l.employment,
        salary: l.salary,
        applyUrl: l.applyUrl,
      };
      let job: Job;
      let action: (typeof writes)[number]["action"];
      if (prev) {
        const p = prev.job;
        const reopen = p.status === "closed" && !!p.source?.removedAt;
        // A human closed it (no removedAt): leave it closed.
        const status = p.status === "closed" && !reopen ? "closed" : "open";
        job = {
          ...p,
          ...facts,
          logo: p.logo ?? logoFor(emp),
          status,
          source: { ats: emp.ats, employer: emp.id, key: l.key, ids: l.ids, publishedAt: l.publishedAt, syncedAt: today },
        };
        if (sameJob(p, job)) continue;
        action = reopen ? "reopened" : "updated";
      } else {
        job = {
          slug: uniqueSlug(slugify(`${emp.id}-${l.title}`), taken),
          ...facts,
          companyUrl: emp.companyUrl,
          logo: logoFor(emp),
          sector: emp.sector,
          summary: draftSummary(l.text, emp.company, l.title),
          specialties: specialtiesFor(l.title),
          // The board's 60 days run from when we first list it, not from the
          // employer's original post: long-open roles are still open roles.
          postedAt: today,
          status: "open",
          source: { ats: emp.ats, employer: emp.id, key: l.key, ids: l.ids, publishedAt: l.publishedAt, syncedAt: today },
        };
        action = "added";
      }
      const parsed = JobSchema.safeParse(job);
      if (!parsed.success) {
        skippedAll.push({ employer: emp.company, title: l.title, why: "invalid" });
        console.warn(`[import] ${emp.id}: "${l.title}" failed validation:\n${z.prettifyError(parsed.error)}`);
        continue;
      }
      writes.push({ file: prev?.file ?? `${job.slug}.json`, job: parsed.data, action });
    }

    // Close this employer's imported jobs that left its board.
    for (const e of existing) {
      const s = e.job.source;
      if (!s || s.employer !== emp.id || seen.has(`${emp.id}:${s.key}`) || e.job.status === "closed") continue;
      writes.push({ file: e.file, job: { ...e.job, status: "closed", source: { ...s, syncedAt: today, removedAt: today } }, action: "closed" });
    }
  }

  // Note employers dropped from employers.json; their jobs are left for a human.
  const orphaned = existing.filter((e) => e.job.source && !employers.some((emp) => emp.id === e.job.source!.employer));

  if (!dryRun) {
    fs.mkdirSync(JOBS_DIR, { recursive: true });
    for (const w of writes) fs.writeFileSync(path.join(JOBS_DIR, w.file), JSON.stringify(stripUndefined(w.job), null, 2) + "\n");
  }

  // ---- report
  const count = (a: string) => writes.filter((w) => w.action === a).length;
  report.push(
    `## Job sync — ${today}`,
    "",
    `${targets.length - failures.length}/${targets.length} employer boards read. ` +
      `${count("added")} added, ${count("updated")} updated, ${count("reopened")} reopened, ${count("closed")} closed.`,
    "",
  );
  for (const action of ["added", "reopened", "updated", "closed"] as const) {
    const ws = writes.filter((w) => w.action === action);
    if (!ws.length) continue;
    report.push(`### ${action[0].toUpperCase() + action.slice(1)}`, "");
    for (const w of ws) report.push(`- **${w.job.company}** — ${w.job.title} (${w.job.location}) · \`${w.file}\``);
    report.push("");
  }
  if (count("added")) {
    report.push(
      "**Review before merging:** each added job has a drafted `summary` and guessed `specialties`, and no `complianceNote`. Edit them in this PR — re-syncs won't overwrite them.",
      "",
    );
  }
  if (skippedAll.length) {
    report.push("<details><summary>Design roles skipped (" + skippedAll.length + ")</summary>", "");
    for (const s of skippedAll.sort((a, b) => a.why.localeCompare(b.why) || a.employer.localeCompare(b.employer))) {
      report.push(`- ${s.why} — ${s.employer}: ${s.title}`);
    }
    report.push("", "</details>", "");
  }
  if (failures.length) report.push("### Boards that failed (their jobs were left as they were)", "", ...failures.map((f) => `- ${f}`), "");
  if (orphaned.length) {
    report.push("### Imported jobs whose employer is no longer in employers.json", "", ...orphaned.map((o) => `- \`${o.file}\``), "");
  }

  const md = report.join("\n");
  console.log(md);
  if (dryRun) console.log("\n(dry run — nothing written)");
  if (reportPath) fs.writeFileSync(reportPath, md + "\n");
  // Every board failing means something is wrong with us, not them.
  if (failures.length === targets.length && targets.length) process.exit(1);
}

/** Compare ignoring syncedAt, so an unchanged role isn't rewritten every day. */
function sameJob(a: Job, b: Job): boolean {
  const norm = (j: Job) => JSON.stringify(stripUndefined({ ...j, source: j.source && { ...j.source, syncedAt: "" } }));
  return norm(a) === norm(b);
}

function stripUndefined<T>(v: T): T {
  return JSON.parse(JSON.stringify(v));
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
