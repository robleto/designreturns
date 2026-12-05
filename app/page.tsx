import Link from "next/link";
import { Explorer, type ExplorerJob, type ExplorerPerson } from "@/components/explorer/explorer";
import { ProfileCard } from "@/components/profile-parts";
import { Container, SiteFooter } from "@/components/site-chrome";
import { buttonVariants } from "@/components/ui/button";
import { getListedProfiles } from "@/lib/profiles";
import { initials, isTodo } from "@/lib/format";
import { formatSalary, getListedJobs } from "@/lib/jobs";
import { sectorsFor } from "@/lib/taxonomy";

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

  // Only what the explorer needs crosses to the client.
  const people: ExplorerPerson[] = profiles.map((p) => ({
    key: p.slug,
    slug: p.slug,
    name: p.name,
    headline: p.headline,
    initials: initials(p.name),
    sectors: sectorsFor(p.industries),
    state: p.state,
    availability: p.availability,
    remote: p.remote,
    linkedin: p.linkedin && !isTodo(p.linkedin) ? p.linkedin : undefined,
    photo: p.photo && !isTodo(p.photo) ? p.photo : undefined,
  }));

  const jobs: ExplorerJob[] = getListedJobs().map((j) => ({
    key: j.slug,
    slug: j.slug,
    title: j.title,
    company: j.company,
    initials: initials(j.company),
    photo: j.logo,
    sectors: [j.sector],
    state: j.state,
    location: j.location,
    workplace: j.workplace,
    employment: j.employment,
    salary: formatSalary(j.salary),
  }));

  return (
    <>
      <main id="main" className="flex-1">
        <Explorer people={people} jobs={jobs} />

        <section aria-label="How the register works" className="border-b">
          <Container>
            <ol className="grid divide-y md:grid-cols-3 md:divide-x md:divide-y-0">
              {TERMS.map((t) => (
                <li key={t.n} className="py-10 md:px-6 md:first:pl-0 md:last:pr-0">
                  <p className="text-small tabular text-muted-foreground">{t.n}</p>
                  <h2 className="mt-2 text-h3 font-semibold">{t.title}</h2>
                  <p className="mt-2 text-sm text-muted-foreground">{t.body}</p>
                </li>
              ))}
            </ol>
          </Container>
        </section>

        <section id="register" aria-labelledby="register-h" className="scroll-mt-6 pt-16">
          <Container>
            <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-4">
              <div>
                <h2 id="register-h" className="font-display text-h1">
                  The register
                </h2>
                <p className="mt-1 text-small text-muted-foreground tabular">
                  {profiles.length} admitted · most recently verified first ·{" "}
                  <Link href="/rubric/" className="text-foreground">
                    how admission works
                  </Link>
                </p>
              </div>
              <Link href="/apply/" className={buttonVariants()}>
                Apply with evidence
              </Link>
            </div>

            {profiles.length === 0 ? (
              <p className="py-16 text-muted-foreground">No one is listed yet.</p>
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
      </main>
      <SiteFooter />
    </>
  );
}
