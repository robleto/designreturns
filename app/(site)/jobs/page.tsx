import type { Metadata } from "next";
import Link from "next/link";
import { CompanyMark } from "@/components/explorer/panels";
import { Container } from "@/components/site-chrome";
import { buttonVariants } from "@/components/ui/button";
import { formatDay, initials } from "@/lib/format";
import { formatSalary, getListedJobs } from "@/lib/jobs";
import { SECTORS } from "@/lib/taxonomy";
import { US_STATES } from "@/lib/us-states";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Jobs",
  description:
    "Design engineering jobs at US banks, investment firms, insurers and fintechs. Every listing shows a pay range.",
};

export default function JobsPage() {
  const jobs = getListedJobs();

  return (
    <Container className="pt-10 sm:pt-14">
      <header className="flex flex-wrap items-end justify-between gap-6 border-b pb-8">
        <div className="max-w-2xl">
          <p className="text-small text-muted-foreground">Job board</p>
          <h1 className="mt-3 font-display text-h1">Design engineering jobs in US regulated finance.</h1>
          <p className="mt-3 text-muted-foreground">
            Roles where the work ships through review — at banks, investment firms, insurers and fintechs. Every
            listing shows a pay range and comes down after 60 days.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/?view=jobs" className={buttonVariants({ variant: "outline" })}>
            See them on the map
          </Link>
          <Link href="/jobs/post/" className={buttonVariants()}>
            Post a job
          </Link>
        </div>
      </header>

      {jobs.length === 0 ? (
        <div className="py-16">
          <p className="text-muted-foreground">No open roles right now.</p>
          <p className="mt-2 text-sm">
            Hiring a design engineer for a regulated team?{" "}
            <Link href="/jobs/post/" className="text-foreground">
              Post the role
            </Link>
            .
          </p>
        </div>
      ) : (
        SECTORS.map((s) => {
          const list = jobs.filter((j) => j.sector === s.id);
          if (list.length === 0) return null;
          return (
            <section key={s.id} aria-labelledby={`jobs-${s.id}`} className="border-b py-10">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h2 id={`jobs-${s.id}`} className="font-display text-h2" style={{ color: `var(--sector-${s.id})` }}>
                  {s.label}
                </h2>
                <p className="text-small text-muted-foreground">{s.regulators.join(" · ")}</p>
              </div>
              <ul className="mt-4 divide-y rounded-xl border">
                {list.map((j) => (
                  <li key={j.slug} className="group relative flex items-start gap-4 p-4 transition-colors hover:bg-accent/60">
                    <CompanyMark name={j.company} initials={initials(j.company)} logo={j.logo} sectorId={j.sector} className="size-10" />
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold">
                        <Link href={`/jobs/${j.slug}/`} className="no-underline after:absolute after:inset-0">
                          {j.title}
                        </Link>
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        {j.company} · {j.location}
                        {j.state && !j.location.includes(j.state) ? `, ${US_STATES[j.state].name}` : ""}
                      </p>
                      <p className="mt-2 line-clamp-2 max-w-2xl text-sm">{j.summary}</p>
                    </div>
                    <div className="hidden shrink-0 text-right sm:block">
                      <p className="text-sm font-medium tabular">{formatSalary(j.salary)}</p>
                      <p className="text-small text-muted-foreground">
                        {j.workplace} · {j.employment}
                      </p>
                      <p className="mt-1 text-small text-muted-foreground tabular">
                        Posted <time dateTime={j.postedAt}>{formatDay(j.postedAt)}</time>
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      )}

      <p className={cn("pt-10 text-sm text-muted-foreground")}>
        Looking instead? <Link href="/apply/" className="text-foreground">Get listed in the register</Link> — free,
        forever.
      </p>
    </Container>
  );
}
