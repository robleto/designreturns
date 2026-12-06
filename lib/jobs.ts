import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { EMPLOYMENT, JOB_LISTING_DAYS, SECTORS, SPECIALTIES, WORKPLACE } from "./taxonomy";
import { STATE_CODES } from "./us-states";

/**
 * Job board. One JSON file per job in content/jobs, validated at build time,
 * listed by commit — the same model as profiles. Files starting with "_" are
 * templates and never load.
 */

const DIR = path.join(process.cwd(), "content", "jobs");
const SECTOR_IDS = SECTORS.map((s) => s.id) as [(typeof SECTORS)[number]["id"], ...(typeof SECTORS)[number]["id"][]];
const httpUrl = z.url({ protocol: /^https?$/ });

export const JobSchema = z
  .object({
    slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "lowercase-with-dashes"),
    title: z.string().min(1).max(90),
    company: z.string().min(1),
    companyUrl: httpUrl,
    /** Square logo in /public, e.g. /jobs/<slug>/logo.png. Initials otherwise. */
    logo: z
      .string()
      .regex(/^\/[\w\-./]+\.(png|jpe?g|webp|svg)$/i, "Use a /public path like /jobs/slug/logo.png")
      .optional(),
    sector: z.enum(SECTOR_IDS),
    /** Where the role sits. Required unless fully remote. */
    state: z.enum(STATE_CODES).optional(),
    location: z.string().min(1),
    workplace: z.enum(WORKPLACE),
    employment: z.enum(EMPLOYMENT),
    /** Pay range is required: no range, no listing. */
    salary: z.object({
      min: z.number().int().positive(),
      max: z.number().int().positive(),
      period: z.enum(["year", "hour"]),
    }),
    summary: z.string().min(1).max(280),
    /** What ships through review in this role — the board's point of view. */
    complianceNote: z.string().max(200).optional(),
    specialties: z.array(z.enum(SPECIALTIES)).min(1).max(4),
    applyUrl: httpUrl,
    postedAt: z.iso.date(),
    status: z.enum(["open", "closed"]),
    /**
     * Set by `npm run import-jobs` on jobs pulled from an employer's public
     * job board. Hand-posted jobs have none. The importer only ever touches
     * jobs that carry this, and never overwrites summary, complianceNote,
     * specialties, sector or logo, so edits made in review stick.
     */
    source: z
      .object({
        ats: z.enum(["greenhouse", "ashby", "workday"]),
        /** Employer id from content/employers.json. */
        employer: z.string().min(1),
        /** Normalized title: one listing per role, however many cities it's posted in. */
        key: z.string().min(1),
        /** The ATS posting ids merged into this listing. */
        ids: z.array(z.string().min(1)).min(1),
        /** When the employer first published the role. `postedAt` is when we first listed it. */
        publishedAt: z.iso.date().optional(),
        syncedAt: z.iso.date(),
        /** Set when the posting left the employer's board; the importer closed it. */
        removedAt: z.iso.date().optional(),
      })
      .optional(),
  })
  .superRefine((j, ctx) => {
    if (j.salary.max < j.salary.min) {
      ctx.addIssue({ code: "custom", path: ["salary", "max"], message: "max must be ≥ min" });
    }
    if (!j.state && j.workplace !== "Remote (US)") {
      ctx.addIssue({ code: "custom", path: ["state"], message: "On-site and hybrid roles need a state" });
    }
  });

export type Job = z.infer<typeof JobSchema>;

let cache: Job[] | null = null;

export function loadAllJobs(): Job[] {
  // Cached for the build; re-read in dev so edits show without a restart.
  if (cache && process.env.NODE_ENV === "production") return cache;
  if (!fs.existsSync(DIR)) return (cache = []);
  const files = fs
    .readdirSync(DIR)
    .filter((f) => f.endsWith(".json") && !f.startsWith("_"))
    .sort();
  const errors: string[] = [];
  const jobs: Job[] = [];

  for (const file of files) {
    let data: unknown;
    try {
      data = JSON.parse(fs.readFileSync(path.join(DIR, file), "utf8"));
    } catch (e) {
      errors.push(`${file}: invalid JSON (${(e as Error).message})`);
      continue;
    }
    const result = JobSchema.safeParse(data);
    if (!result.success) {
      errors.push(`${file}:\n${z.prettifyError(result.error)}`);
      continue;
    }
    if (`${result.data.slug}.json` !== file) {
      errors.push(`${file}: file name must match slug ("${result.data.slug}.json")`);
      continue;
    }
    jobs.push(result.data);
  }
  if (errors.length) throw new Error(`Job validation failed:\n\n${errors.join("\n\n")}`);

  for (const j of jobs) {
    if (j.status === "open" && isJobExpired(j)) {
      console.warn(`[jobs] ${j.slug}: older than ${JOB_LISTING_DAYS} days — hidden until re-posted (new postedAt) or closed`);
    }
  }
  cache = jobs;
  return jobs;
}

export function isJobExpired(j: Job, now = new Date()): boolean {
  const end = new Date(`${j.postedAt}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + JOB_LISTING_DAYS);
  return now > end;
}

/** Open, unexpired jobs, newest first. */
export function getListedJobs(): Job[] {
  return loadAllJobs()
    .filter((j) => j.status === "open" && !isJobExpired(j))
    .sort((a, b) => b.postedAt.localeCompare(a.postedAt) || a.company.localeCompare(b.company));
}

export function getListedJob(slug: string): Job | undefined {
  return getListedJobs().find((j) => j.slug === slug);
}

const usd = (n: number) =>
  n >= 1000 ? `$${Math.round(n / 1000)}k` : `$${n.toLocaleString("en-US")}`;

/** "$140k–$180k" or "$90–$120/hr" */
export function formatSalary(s: Job["salary"]): string {
  return s.period === "hour" ? `$${s.min}–$${s.max}/hr` : `${usd(s.min)}–${usd(s.max)}`;
}
