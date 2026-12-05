import Link from "next/link";
import { Container } from "@/components/site-chrome";
import { ProfileCard } from "@/components/profile-parts";
import { getListedProfiles } from "@/lib/profiles";

const TERMS = [
  {
    n: "01",
    title: "Admission by evidence, not taste.",
    body: "Every listing meets a public rubric: shipped work you can open, with your role named. Follower counts, awards and mockups don’t count.",
  },
  {
    n: "02",
    title: "Free to be listed. Forever.",
    body: "People never pay. Profiles are re-verified every twelve months so the register stays true.",
  },
  {
    n: "03",
    title: "Spotlight is editorial. Never sold.",
    body: "No placement, ranking or badge can be bought. The default order is simply who was verified most recently.",
  },
];

export default function Home() {
  const profiles = getListedProfiles();

  return (
    <>
      <section aria-labelledby="positioning" className="border-b border-rule">
        <Container className="grid gap-10 pb-14 pt-14 sm:pt-20 lg:grid-cols-12">
          <div className="lg:col-span-9">
            <h1
              id="positioning"
              className="font-serif text-[2.6rem] leading-[1.02] tracking-[-0.02em] text-ink sm:text-6xl lg:text-[4.75rem]"
            >
              Design engineers in regulated industries <span className="text-muted">—</span>{" "}
              <em className="text-ledger">finance first.</em>
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted">
              A register of individual designers and builders whose work shipped through compliance — in asset
              management, banking, fintech and insurance, and next in health and government.
            </p>
          </div>
          <div className="flex items-end lg:col-span-3 lg:justify-end">
            <Link
              href="/apply/"
              className="inline-flex items-center gap-2 bg-ink px-5 py-3 text-sm font-medium text-paper no-underline hover:bg-ledger"
            >
              Apply with evidence <span aria-hidden="true">→</span>
            </Link>
          </div>
        </Container>
      </section>

      <section aria-label="How the register works" className="border-b border-rule">
        <Container>
          <ol className="grid divide-y divide-rule md:grid-cols-3 md:divide-x md:divide-y-0">
            {TERMS.map((t) => (
              <li key={t.n} className="py-8 md:px-6 md:first:pl-0 md:last:pr-0">
                <p className="font-mono text-xs text-muted">{t.n}</p>
                <h2 className="mt-2 font-serif text-xl leading-snug">{t.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">{t.body}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <section aria-labelledby="register" className="pt-14">
        <Container>
          <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-ink pb-3">
            <h2 id="register" className="font-serif text-3xl tracking-tight">
              The register
            </h2>
            <p className="font-mono text-xs text-muted tabular">
              {profiles.length} admitted · most recently verified first ·{" "}
              <Link href="/rubric/" className="text-ink">
                how admission works
              </Link>
            </p>
          </div>

          {profiles.length === 0 ? (
            <p className="py-16 text-muted">No one is listed yet.</p>
          ) : (
            <ul className="grid gap-x-8 gap-y-14 pt-10 sm:grid-cols-2 lg:grid-cols-3">
              {profiles.map((p) => (
                <li key={p.slug} className="flex">
                  <ProfileCard profile={p} />
                </li>
              ))}
            </ul>
          )}
        </Container>
      </section>
    </>
  );
}
