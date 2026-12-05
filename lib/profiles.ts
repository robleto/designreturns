import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { ProfileSchema, isTodo, type Profile } from "./schema";
import { GRACE_DAYS, VERIFICATION_MONTHS } from "./taxonomy";

const DIR = path.join(process.cwd(), "content", "profiles");

let cache: Profile[] | null = null;

/**
 * Reads and validates every profile in content/profiles. Any invalid file
 * throws, which fails `next build` — a bad profile can never ship.
 */
export function loadAllProfiles(): Profile[] {
  // Cached for the build; re-read in dev so profile edits show without a restart.
  if (cache && process.env.NODE_ENV === "production") return cache;
  const files = fs.readdirSync(DIR).filter((f) => f.endsWith(".json")).sort();
  const errors: string[] = [];
  const profiles: Profile[] = [];

  for (const file of files) {
    const raw = fs.readFileSync(path.join(DIR, file), "utf8");
    let data: unknown;
    try {
      data = JSON.parse(raw);
    } catch (e) {
      errors.push(`${file}: invalid JSON (${(e as Error).message})`);
      continue;
    }
    const result = ProfileSchema.safeParse(data);
    if (!result.success) {
      errors.push(`${file}:\n${z.prettifyError(result.error)}`);
      continue;
    }
    const p = result.data;
    if (`${p.slug}.json` !== file) {
      errors.push(`${file}: file name must match slug ("${p.slug}.json")`);
      continue;
    }
    profiles.push(p);
  }

  const slugs = new Set<string>();
  for (const p of profiles) {
    if (slugs.has(p.slug)) errors.push(`Duplicate slug: ${p.slug}`);
    slugs.add(p.slug);
  }

  if (errors.length) {
    throw new Error(`Profile validation failed:\n\n${errors.join("\n\n")}`);
  }

  for (const p of profiles) {
    const todos = countTodos(p);
    if (todos) console.warn(`[profiles] ${p.slug}: ${todos} TODO placeholder(s) still to fill in`);
    if (p.status === "admitted" && isExpired(p)) {
      console.warn(`[profiles] ${p.slug}: verification expired (past ${VERIFICATION_MONTHS} months + ${GRACE_DAYS}-day grace) — hidden until re-verified`);
    }
  }

  cache = profiles;
  return profiles;
}

/** Past 12 months + 30-day grace since verifiedAt: treated as Lapsed. */
export function isExpired(p: Profile, now = new Date()): boolean {
  const lapse = new Date(`${p.verifiedAt}T00:00:00Z`);
  lapse.setUTCMonth(lapse.getUTCMonth() + VERIFICATION_MONTHS);
  lapse.setUTCDate(lapse.getUTCDate() + GRACE_DAYS);
  return now > lapse;
}

/** Only admitted, unexpired profiles render. Newest verification first. */
export function getListedProfiles(): Profile[] {
  return loadAllProfiles()
    .filter((p) => p.status === "admitted" && !isExpired(p))
    .sort((a, b) => b.verifiedAt.localeCompare(a.verifiedAt) || a.name.localeCompare(b.name));
}

export function getListedProfile(slug: string): Profile | undefined {
  return getListedProfiles().find((p) => p.slug === slug);
}

/** Counts every string field anywhere in the profile that starts with TODO. */
function countTodos(value: unknown): number {
  if (typeof value === "string") return isTodo(value) ? 1 : 0;
  if (Array.isArray(value)) return value.reduce((n: number, v) => n + countTodos(v), 0);
  if (value && typeof value === "object") {
    return Object.values(value).reduce((n: number, v) => n + countTodos(v), 0);
  }
  return 0;
}

export const hasFinanceEvidence = (p: Profile) => p.evidence.some((e) => e.finance);
