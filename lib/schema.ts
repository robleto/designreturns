import { z } from "zod";
import { AVAILABILITY, EVIDENCE_KIND_KEYS, INDUSTRIES } from "./taxonomy";
import { linkRuleProblems } from "./rubric";
import { STATE_CODES } from "./us-states";

/**
 * A placeholder that marks a value Greg still has to fill in. It must start
 * with "TODO" so it is easy to grep for. TODO values pass validation (so the
 * seed builds) but are reported as warnings at build time, never rendered as
 * links, and skipped by `npm run check-links`.
 */
const todo = z.string().regex(/^TODO\b/, "Placeholders must start with TODO");

export const isTodo = (v: string | undefined): boolean => !!v && /^TODO\b/.test(v);

const httpUrl = z.url({ protocol: /^https?$/ });
const urlOrTodo = z.union([httpUrl, todo]);

/** Highlight images live in /public; reference them by absolute path. */
const imagePath = z.union([
  z.string().regex(/^\/[\w\-./]+\.(png|jpe?g|webp|avif|svg)$/i, "Use a /public path like /profiles/slug/highlight.jpg"),
  z.literal(""),
  todo,
]);

const isoDate = z.iso.date(); // YYYY-MM-DD

export const EvidenceSchema = z.object({
  url: urlOrTodo,
  kind: z.enum(EVIDENCE_KIND_KEYS),
  /** Cleared review: the work passed compliance/legal review in a regulated org and still shipped. */
  cleared: z.boolean(),
  roleNote: z.string().min(1).max(200),
  lastChecked: z.union([isoDate, z.literal("")]),
  isLive: z.boolean(),
});

export const ProfileSchema = z
  .object({
    name: z.string().min(1),
    slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "lowercase-with-dashes"),
    headline: z.string().min(1).max(140),
    highlight: z.object({
      title: z.string().min(1),
      url: urlOrTodo,
      outcome: z.string().min(1).max(280),
      image: imagePath,
      imageAlt: z.string().optional(),
    }),
    specialties: z.array(z.string().min(1)).min(1).max(6),
    industries: z.array(z.enum(INDUSTRIES)).min(1),
    availability: z.enum(AVAILABILITY),
    location: z.string().min(1),
    /** US state (postal code) that places the person on the explorer map. Optional: unplaced people still list. */
    state: z.enum(STATE_CODES).optional(),
    /** Public LinkedIn profile. Shown on the map panel and profile page. */
    linkedin: z.union([z.url({ hostname: /^(www\.)?linkedin\.com$/ }).regex(/linkedin\.com\/in\//, "Use a linkedin.com/in/… profile URL"), todo]).optional(),
    /** Headshot in /public, e.g. /profiles/slug/photo.jpg (saved from LinkedIn with the person's OK). */
    photo: imagePath.optional(),
    remote: z.boolean(),
    links: z.array(z.object({ label: z.string().min(1), url: urlOrTodo })),
    verifiedAt: isoDate,
    status: z.enum(["admitted", "lapsed"]),
    evidence: z.array(EvidenceSchema).min(2).max(5),
  })
  .superRefine((p, ctx) => {
    // Admitted profiles must meet the public link-count rule. Profiles still
    // carrying TODO evidence are exempt until the real links are in; the
    // build prints a warning for them instead.
    if (p.status !== "admitted") return;
    if (p.evidence.some((e) => isTodo(e.url))) return;
    for (const problem of linkRuleProblems(p.evidence)) {
      ctx.addIssue({ code: "custom", path: ["evidence"], message: problem });
    }
  });

export type Profile = z.infer<typeof ProfileSchema>;
export type Evidence = z.infer<typeof EvidenceSchema>;
