import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { SECTORS } from "./taxonomy";

/**
 * Employers whose public job boards `npm run import-jobs` reads, and whose
 * logos `npm run fetch-logos` saves. One entry per company in
 * content/employers.json.
 */

export const EMPLOYERS_FILE = path.join(process.cwd(), "content", "employers.json");
export const LOGO_DIR = path.join(process.cwd(), "public", "logos");

/** "<tenant>.wd<N>/<site>" from <tenant>.wd<N>.myworkdayjobs.com/<site>. */
export const WORKDAY_BOARD = /^([a-z0-9-]+)\.(wd\d+)\/([A-Za-z0-9_-]+)$/;

const SECTOR_IDS = SECTORS.map((s) => s.id) as [(typeof SECTORS)[number]["id"], ...(typeof SECTORS)[number]["id"][]];

export const EmployerSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
    company: z.string().min(1),
    companyUrl: z.url({ protocol: /^https?$/ }),
    sector: z.enum(SECTOR_IDS),
    ats: z.enum(["greenhouse", "ashby", "workday"]),
    /**
     * The company's board: the token in boards.greenhouse.io/<board> or
     * jobs.ashbyhq.com/<board>; for Workday, "<tenant>.wd<N>/<site>".
     */
    board: z.string().min(1),
    /** brandmarks.dev company id. Omit for companies it doesn't carry. */
    brandmark: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).optional(),
    /**
     * How often the scheduled import reads this board. "weekly" is for boards
     * that rate-limit daily reads (most Workday ones); their jobs are left
     * as they are on the other days.
     */
    cadence: z.enum(["daily", "weekly"]).default("daily"),
  })
  .superRefine((e, ctx) => {
    if (e.ats === "workday" && !WORKDAY_BOARD.test(e.board)) {
      ctx.addIssue({ code: "custom", path: ["board"], message: 'Workday boards look like "capitalone.wd12/Capital_One"' });
    }
  });

export type Employer = z.infer<typeof EmployerSchema>;

export function loadEmployers(): Employer[] {
  const employers = z.array(EmployerSchema).parse(JSON.parse(fs.readFileSync(EMPLOYERS_FILE, "utf8")));
  const dupes = employers.map((e) => e.id).filter((id, i, a) => a.indexOf(id) !== i);
  if (dupes.length) throw new Error(`content/employers.json: duplicate id(s) ${dupes.join(", ")}`);
  return employers;
}

/** "/logos/<employer>.svg" when `npm run fetch-logos` has saved one. */
export function logoFor(emp: { id: string }): string | undefined {
  return fs.existsSync(path.join(LOGO_DIR, `${emp.id}.svg`)) ? `/logos/${emp.id}.svg` : undefined;
}
