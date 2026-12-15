import type { Metadata } from "next";
import Link from "next/link";
import { ClearedBadge, KindGlyph } from "@/components/badges";
import { Container } from "@/components/site-chrome";
import { EVIDENCE_KINDS, type EvidenceKind } from "@/lib/taxonomy";

export const metadata: Metadata = {
  title: "Admission rubric",
  description:
    "The public rubric every Design Returns listing meets: kinds of evidence, the link rule, what doesn’t count, decisions and re-verification.",
};

/**
 * Rubric lines carry stable ids (R1, R2…) so every decision email can cite
 * the exact line it rests on. Don’t renumber — add new lines at the end.
 */
function Section({
  id,
  n,
  title,
  children,
}: {
  id: string;
  n: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="grid gap-4 border-t border-border py-10 lg:grid-cols-12">
      <p className="text-small tabular text-muted-foreground lg:col-span-2">§ {n}</p>
      <div className="lg:col-span-10">
        <h2 id={`${id}-h`} className="font-display text-3xl tracking-tight">
          {title}
        </h2>
        <div className="mt-5 max-w-3xl space-y-4 leading-relaxed">{children}</div>
      </div>
    </section>
  );
}

function Line({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <li id={id.toLowerCase()} className="grid grid-cols-[3.25rem_1fr] gap-2 border-b border-border py-3 last:border-b-0">
      <a href={`#${id.toLowerCase()}`} className="text-small tabular text-muted-foreground no-underline hover:underline">
        {id}
      </a>
      <div>{children}</div>
    </li>
  );
}

export default function RubricPage() {
  return (
    <Container className="pt-10 sm:pt-14">
      <header className="pb-10">
        <p className="text-small text-muted-foreground">Public admission rubric · v1</p>
        <h1 className="mt-4 max-w-4xl font-display text-5xl leading-[1.02] tracking-[-0.02em] sm:text-6xl">
          Admission by evidence, <em className="text-ledger">not taste.</em>
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground">
          Everyone listed — the founder included — met the same rules, written here in full. Every decision cites
          the line it rests on.
        </p>
      </header>

      <Section id="evidence" n="1" title="Kinds of evidence">
        <p>
          Each evidence link is one of three kinds. They are categories, not a ranking: each proves something
          different, and any of them can carry you in.
        </p>
        <dl className="divide-y divide-border border-y border-border">
          {(Object.keys(EVIDENCE_KINDS) as EvidenceKind[]).map((k) => (
            <div key={k} className="grid gap-1 py-4 sm:grid-cols-[14rem_1fr]">
              <dt className="flex items-center gap-2 font-medium">
                <KindGlyph kind={k} className="size-4" />
                {EVIDENCE_KINDS[k].label}
              </dt>
              <dd>{EVIDENCE_KINDS[k].blurb}</dd>
            </div>
          ))}
        </dl>
        <p>
          Any link, of any kind, can also carry the <ClearedBadge /> marker when the work passed compliance or
          legal review in a regulated organization and still shipped —
          brand systems in regulated orgs, campaigns carrying disclosures, design systems under governance. It
          describes the conditions the work shipped under; it is not a fourth kind and not a higher level.
        </p>
      </Section>

      <Section id="links" n="2" title="The link rule">
        <ul>
          <Line id="R1">
            At least <strong>2 evidence links</strong> (up to 5), each with a one-line note naming your role.
          </Line>
          <Line id="R2">
            At least <strong>one link is live</strong> — publicly reachable on the day it’s checked.
          </Line>
          <Line id="R3">
            At least <strong>one link is a live product or a system in use</strong> — something we can open and
            use, not only read about.
          </Line>
          <Line id="R4">
            If every link is shipped work, you need <strong>3 links</strong>, still with at least one live.
          </Line>
        </ul>
      </Section>

      <Section id="excluded" n="3" title="What doesn’t count">
        <ul>
          <Line id="X1">Follower counts, likes, views or any audience metric.</Line>
          <Line id="X2">Awards and award shortlists.</Line>
          <Line id="X3">Mockups, concepts, redesigns nobody asked for, and portfolio-only work.</Line>
          <Line id="X4">NDA work with no public trace.</Line>
          <Line id="X5">Credits where your role can’t be identified.</Line>
        </ul>
      </Section>

      <Section id="decisions" n="4" title="Decisions">
        <p>
          Every application gets a decision within <strong className="tabular">14 days</strong>. There are three
          outcomes, and each cites the rubric line it rests on (for example, “R3” or “X3”).
        </p>
        <dl className="divide-y divide-border border-y border-border">
          <div className="grid gap-1 py-3 sm:grid-cols-[14rem_1fr]">
            <dt className="font-medium text-ledger">Admitted</dt>
            <dd>The evidence meets the rubric. Your profile is published with a “Verified” date.</dd>
          </div>
          <div className="grid gap-1 py-3 sm:grid-cols-[14rem_1fr]">
            <dt className="font-medium">Needs more evidence</dt>
            <dd>Close, but a specific line isn’t met yet. Reply with the missing evidence — no need to start over.</dd>
          </div>
          <div className="grid gap-1 py-3 sm:grid-cols-[14rem_1fr]">
            <dt className="font-medium text-alert">Declined</dt>
            <dd>The work falls outside the rubric. You’re welcome to apply again with new evidence.</dd>
          </div>
        </dl>
      </Section>

      <Section id="reverification" n="5" title="Re-verification">
        <ul>
          <Line id="V1">
            Every profile is re-verified <strong>every 12 months</strong> from its Verified date.
          </Line>
          <Line id="V2">
            Evidence links are checked monthly. A dead link is flagged to you, not silently removed.
          </Line>
          <Line id="V3">
            After the 12 months there is a <strong>30-day grace period</strong> to refresh your evidence. After
            that the profile is marked <strong>Lapsed</strong> and hidden until it is re-verified.
          </Line>
        </ul>
      </Section>

      <section className="border-t border-border py-12">
        <p className="font-display text-2xl">Your work shipped through review. Show us.</p>
        <Link
          href="/apply/"
          className="mt-5 inline-flex items-center gap-2 bg-primary px-5 py-3 text-sm font-medium text-primary-foreground no-underline hover:bg-ledger"
        >
          Apply with evidence <span aria-hidden="true">→</span>
        </Link>
      </section>
    </Container>
  );
}
