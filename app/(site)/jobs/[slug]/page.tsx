import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { Tag } from "@/components/badges";
import { CompanyMark } from "@/components/explorer/panels";
import { Container } from "@/components/site-chrome";
import { buttonVariants } from "@/components/ui/button";
import { displayUrl, formatDay, initials } from "@/lib/format";
import { formatSalary, getListedJob, getListedJobs, type Job } from "@/lib/jobs";
import { JOB_LISTING_DAYS, SECTORS } from "@/lib/taxonomy";
import { US_STATES } from "@/lib/us-states";

export const dynamicParams = false;

// Static export refuses an empty list, so with no open jobs we emit one
// placeholder path that renders the 404 page.
const NO_JOBS = "none";

export function generateStaticParams() {
  const jobs = getListedJobs();
  return jobs.length ? jobs.map((j) => ({ slug: j.slug })) : [{ slug: NO_JOBS }];
}

export async function generateMetadata({ params }: PageProps<"/jobs/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const j = getListedJob(slug);
  if (!j) return {};
  return { title: `${j.title} at ${j.company}`, description: j.summary };
}

const EMPLOYMENT_TYPE: Record<Job["employment"], string> = {
  "Full-time": "FULL_TIME",
  Contract: "CONTRACTOR",
  "Part-time": "PART_TIME",
};

/** schema.org JobPosting, so search engines can list the role. */
function jobPostingLd(j: Job) {
  const until = new Date(`${j.postedAt}T00:00:00Z`);
  until.setUTCDate(until.getUTCDate() + JOB_LISTING_DAYS);
  const remote = j.workplace === "Remote (US)";
  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: j.title,
    description: [j.summary, j.complianceNote].filter(Boolean).join(" "),
    datePosted: j.postedAt,
    validThrough: until.toISOString(),
    employmentType: EMPLOYMENT_TYPE[j.employment],
    hiringOrganization: { "@type": "Organization", name: j.company, sameAs: j.companyUrl },
    ...(remote
      ? { jobLocationType: "TELECOMMUTE", applicantLocationRequirements: { "@type": "Country", name: "US" } }
      : {}),
    ...(j.state
      ? {
          jobLocation: {
            "@type": "Place",
            address: { "@type": "PostalAddress", addressLocality: j.location.split(",")[0], addressRegion: j.state, addressCountry: "US" },
          },
        }
      : {}),
    baseSalary: {
      "@type": "MonetaryAmount",
      currency: "USD",
      value: { "@type": "QuantitativeValue", minValue: j.salary.min, maxValue: j.salary.max, unitText: j.salary.period === "hour" ? "HOUR" : "YEAR" },
    },
    directApply: false,
  };
}

export default async function JobPage({ params }: PageProps<"/jobs/[slug]">) {
  const { slug } = await params;
  const j = getListedJob(slug);
  if (!j) notFound();
  const sector = SECTORS.find((s) => s.id === j.sector)!;

  const facts: [string, React.ReactNode][] = [
    ["Pay", <span key="pay" className="tabular">{formatSalary(j.salary)}{j.salary.period === "year" ? " a year" : ""}</span>],
    ["Location", <>{j.location}{j.state && !j.location.includes(j.state) ? `, ${US_STATES[j.state].name}` : ""}</>],
    ["Workplace", j.workplace],
    ["Type", j.employment],
    ["Posted", <time key="p" dateTime={j.postedAt}>{formatDay(j.postedAt)}</time>],
  ];

  return (
    <article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jobPostingLd(j)).replace(/</g, "\\u003c") }} />
      <header className="border-b">
        <Container className="pb-10 pt-10 sm:pt-14">
          <p className="text-small text-muted-foreground">
            <Link href="/jobs/" className="text-muted-foreground">
              Jobs
            </Link>{" "}
            <span aria-hidden="true">/</span>{" "}
            <span style={{ color: `var(--sector-${sector.id})` }}>{sector.label}</span>
          </p>
          <div className="mt-5 flex items-start gap-5">
            <CompanyMark name={j.company} initials={initials(j.company)} logo={j.logo} sectorId={j.sector} className="size-14 text-base" />
            <div>
              <h1 className="font-display text-h1">{j.title}</h1>
              <p className="mt-1 text-lg text-muted-foreground">
                <a href={j.companyUrl} rel="noopener" className="text-foreground">
                  {j.company}
                </a>{" "}
                · {displayUrl(j.companyUrl)}
              </p>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <a href={j.applyUrl} rel="noopener" className={buttonVariants({ size: "lg" })}>
              Apply at {j.company} <ArrowUpRight aria-hidden="true" />
            </a>
            <Link href={`/?view=jobs&sector=${j.sector}${j.state ? `&state=${j.state}` : ""}`} className={buttonVariants({ variant: "outline", size: "lg" })}>
              See on the map
            </Link>
          </div>
        </Container>
      </header>

      <Container className="grid gap-10 py-12 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-8">
          <section aria-labelledby="role">
            <h2 id="role" className="text-small text-muted-foreground">
              The role
            </h2>
            <p className="mt-2 text-lg leading-relaxed">{j.summary}</p>
          </section>
          {j.complianceNote && (
            <section aria-labelledby="review" className="rounded-xl bg-muted p-5">
              <h2 id="review" className="flex items-center gap-2 text-h3 font-semibold">
                <span className="size-2 rounded-full" style={{ background: `var(--sector-${sector.id})` }} aria-hidden="true" />
                What ships through review
              </h2>
              <p className="mt-1">{j.complianceNote}</p>
              <p className="mt-3 text-small text-muted-foreground">Regulators in {sector.label.toLowerCase()}: {sector.regulators.join(" · ")}</p>
            </section>
          )}
          <section aria-labelledby="skills">
            <h2 id="skills" className="text-small text-muted-foreground">
              Specialties
            </h2>
            <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
              {j.specialties.map((s) => (
                <li key={s}>
                  <Tag>{s}</Tag>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <aside className="lg:col-span-4">
          <dl className="divide-y rounded-xl border">
            {facts.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 px-4 py-3 text-sm">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="text-right font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-small text-muted-foreground">
            Listings come down {JOB_LISTING_DAYS} days after posting. Applications go straight to {j.company}; Design
            Returns never sees them.
          </p>
        </aside>
      </Container>
    </article>
  );
}
