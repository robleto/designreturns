import type { Tier } from "./taxonomy";

/** The minimum an evidence item needs for the link-count rule. */
export type EvidenceLike = { tier: Tier; isLive: boolean };

/**
 * The admission link-count rule, shared by the build-time schema check and the
 * client-side check on /apply.
 *
 * - 2+ links, at least one live, at least one tier A or B; or
 * - if every link is tier C: 3+ links, at least one live.
 *
 * Returns a list of problems; an empty list means the rule is met.
 */
export function linkRuleProblems(evidence: EvidenceLike[]): string[] {
  const problems: string[] = [];
  const count = evidence.length;
  const live = evidence.some((e) => e.isLive);
  const hasAorB = evidence.some((e) => e.tier === "A" || e.tier === "B");

  if (count < 2) problems.push("Add at least 2 evidence links.");
  if (count > 5) problems.push("Use at most 5 evidence links.");
  if (!live) problems.push("At least one link must be live (publicly reachable today).");
  if (count >= 2 && !hasAorB && count < 3) {
    problems.push(
      "If every link is tier C (shipped employer or client work), add a third link.",
    );
  }
  return problems;
}
