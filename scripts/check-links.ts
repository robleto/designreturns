/**
 * npm run check-links
 *
 * Checks every evidence URL (plus highlight and profile links) in
 * content/profiles and prints the ones that look dead. Exits 1 if any are
 * dead, so it can gate a scheduled job later. TODO placeholders are skipped.
 *
 * It does not edit profiles: update `isLive` / `lastChecked` by hand (or pass
 * --write to stamp lastChecked and isLive on evidence items).
 */
import fs from "node:fs";
import path from "node:path";
import { loadAllProfiles } from "../lib/profiles";
import { isTodo } from "../lib/schema";

const TIMEOUT_MS = 15_000;
const CONCURRENCY = 6;
const WRITE = process.argv.includes("--write");
const UA = "Mozilla/5.0 (compatible; DesignReturnsLinkCheck/1.0)";

type Target = { slug: string; where: string; url: string; evidenceIndex?: number };
type Result = Target & { ok: boolean; status: string };

async function probe(url: string): Promise<{ ok: boolean; status: string }> {
  for (const method of ["HEAD", "GET"] as const) {
    try {
      const res = await fetch(url, {
        method,
        redirect: "follow",
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { "user-agent": UA, accept: "text/html,*/*" },
      });
      // Many servers reject HEAD (405/403/404 on HEAD only) — retry with GET.
      if (method === "HEAD" && !res.ok) continue;
      return { ok: res.ok, status: String(res.status) };
    } catch (e) {
      if (method === "HEAD") continue;
      const err = e as Error & { cause?: { code?: string } };
      return { ok: false, status: err.name === "TimeoutError" ? "timeout" : err.cause?.code ?? err.message };
    }
  }
  return { ok: false, status: "unreachable" };
}

async function main() {
  const profiles = loadAllProfiles();
  const targets: Target[] = [];
  let skipped = 0;

  for (const p of profiles) {
    const add = (where: string, url: string, evidenceIndex?: number) =>
      isTodo(url) ? skipped++ : targets.push({ slug: p.slug, where, url, evidenceIndex });
    p.evidence.forEach((e, i) => add(`evidence[${i}] (tier ${e.tier})`, e.url, i));
    add("highlight", p.highlight.url);
    p.links.forEach((l) => add(`link "${l.label}"`, l.url));
  }

  console.log(`Checking ${targets.length} URL(s) across ${profiles.length} profile(s); ${skipped} TODO placeholder(s) skipped.\n`);

  const results: Result[] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (next < targets.length) {
        const t = targets[next++];
        results.push({ ...t, ...(await probe(t.url)) });
      }
    }),
  );

  const dead = results.filter((r) => !r.ok);
  for (const r of results.filter((r) => r.ok)) console.log(`  ok    ${r.status}  ${r.slug}  ${r.where}  ${r.url}`);
  if (dead.length) {
    console.log(`\nDEAD (${dead.length}):`);
    for (const r of dead) console.log(`  DEAD  ${r.status}  ${r.slug}  ${r.where}  ${r.url}`);
  } else {
    console.log("\nNo dead links.");
  }

  if (WRITE) {
    const today = new Date().toISOString().slice(0, 10);
    const bySlug = Map.groupBy(
      results.filter((r) => r.evidenceIndex !== undefined),
      (r) => r.slug,
    );
    for (const [slug, rs] of bySlug) {
      const file = path.join(process.cwd(), "content", "profiles", `${slug}.json`);
      const json = JSON.parse(fs.readFileSync(file, "utf8"));
      for (const r of rs) {
        json.evidence[r.evidenceIndex!].isLive = r.ok;
        json.evidence[r.evidenceIndex!].lastChecked = today;
      }
      fs.writeFileSync(file, JSON.stringify(json, null, 2) + "\n");
    }
    console.log(`\nWrote isLive/lastChecked for ${bySlug.size} profile file(s).`);
  }

  process.exit(dead.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(2);
});
