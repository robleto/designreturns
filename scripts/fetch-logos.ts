/**
 * npm run fetch-logos — save a logo for every employer with an open job, from
 * the brandmarks.dev API, into public/logos/<employer>.svg, and point that
 * employer's imported jobs at it.
 *
 *   BRANDMARKS_TOKEN=pk_... npm run fetch-logos
 *   npm run fetch-logos -- --refresh      re-download logos already saved
 *   npm run fetch-logos -- --dry-run
 *
 * The logos are committed, so the site stays static and the key never ships
 * to visitors. Companies brandmarks doesn't carry keep their initials.
 */
import fs from "node:fs";
import path from "node:path";
import { JobSchema, type Job } from "../lib/jobs";
import { LOGO_DIR, loadEmployers, type Employer } from "../lib/employers";

// img.brandmarks.dev only serves the public preview set; the keyed API is here.
const API = process.env.BRANDMARKS_API ?? "https://brandmarks-api.brandmarks-web.workers.dev";
const JOBS_DIR = path.join(process.cwd(), "content", "jobs");
const MAX_BYTES = 512 * 1024;

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const refresh = args.includes("--refresh");

/** What brandmarks should look the company up by: its id if we know it, else the domain. */
function symbolFor(e: Employer): string {
  return e.brandmark ?? new URL(e.companyUrl).hostname.replace(/^www\./, "");
}

async function fetchLogo(e: Employer, token: string): Promise<{ svg: string } | { missing: string } | { error: string }> {
  // variant=auto: the square mark, unless the company has none. The board
  // shows logos on a white tile, so the full-colour art is right.
  const url = `${API}/v1/logo/${encodeURIComponent(symbolFor(e))}?variant=auto&theme=color&format=svg`;
  try {
    const res = await fetch(url, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20_000) });
    if (res.status === 404) return { missing: `not in brandmarks (${symbolFor(e)})` };
    if (res.status === 401 || res.status === 403) throw new Error(`HTTP ${res.status}: check BRANDMARKS_TOKEN`);
    if (!res.ok) return { error: `HTTP ${res.status}` };
    const type = res.headers.get("content-type") ?? "";
    const body = await res.text();
    if (!/svg/.test(type) || !/<svg[\s>]/i.test(body.slice(0, 2000))) return { error: `not an SVG (${type})` };
    if (body.length > MAX_BYTES) return { error: `too large (${body.length} bytes)` };
    return { svg: body };
  } catch (err) {
    if (/BRANDMARKS_TOKEN/.test((err as Error).message)) throw err;
    return { error: (err as Error).message };
  }
}

function loadJobs(): { file: string; job: Job }[] {
  return fs
    .readdirSync(JOBS_DIR)
    .filter((f) => f.endsWith(".json") && !f.startsWith("_"))
    .map((file) => ({ file, job: JobSchema.parse(JSON.parse(fs.readFileSync(path.join(JOBS_DIR, file), "utf8"))) }));
}

async function main() {
  const token = process.env.BRANDMARKS_TOKEN?.trim();
  if (!token) {
    console.log("BRANDMARKS_TOKEN is not set; skipping logos.");
    return;
  }
  const jobs = loadJobs();
  const hiring = new Set(jobs.filter((j) => j.job.status === "open" && j.job.source).map((j) => j.job.source!.employer));
  const employers = loadEmployers().filter((e) => hiring.has(e.id));

  const saved: string[] = [];
  const kept: string[] = [];
  const missing: string[] = [];
  const failed: string[] = [];

  for (const e of employers) {
    const file = path.join(LOGO_DIR, `${e.id}.svg`);
    if (fs.existsSync(file) && !refresh) {
      kept.push(e.company);
      continue;
    }
    const r = await fetchLogo(e, token);
    if ("svg" in r) {
      if (!dryRun) {
        fs.mkdirSync(LOGO_DIR, { recursive: true });
        fs.writeFileSync(file, r.svg.trim() + "\n");
      }
      saved.push(e.company);
    } else if ("missing" in r) {
      missing.push(`${e.company}: ${r.missing}`);
    } else {
      failed.push(`${e.company}: ${r.error}`);
    }
  }

  // Point imported jobs at their employer's logo, where they have none yet.
  let linked = 0;
  for (const { file, job } of jobs) {
    const id = job.source?.employer;
    if (!id || job.logo || !fs.existsSync(path.join(LOGO_DIR, `${id}.svg`))) continue;
    linked++;
    if (!dryRun) fs.writeFileSync(path.join(JOBS_DIR, file), JSON.stringify({ ...job, logo: `/logos/${id}.svg` }, null, 2) + "\n");
  }

  console.log(
    `${employers.length} employer(s) hiring: ${saved.length} logo(s) saved, ${kept.length} already saved, ` +
      `${missing.length} not in brandmarks, ${failed.length} failed. ${linked} job(s) linked to a logo.`,
  );
  if (missing.length) console.log(`\nNo logo (initials shown):\n- ${missing.join("\n- ")}`);
  if (failed.length) console.log(`\nFailed:\n- ${failed.join("\n- ")}`);
  if (dryRun) console.log("\n(dry run — nothing written)");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
