import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FinanceBadge, Tag, TierMark, VerifiedBadge } from "@/components/badges";
import { HighlightMedia, Pending, Text } from "@/components/profile-parts";
import { Container } from "@/components/site-chrome";
import { displayUrl, formatDay, isTodo } from "@/lib/format";
import { getListedProfile, getListedProfiles } from "@/lib/profiles";
import { TIERS } from "@/lib/taxonomy";

// Static export: only admitted profiles get a page; anything else is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return getListedProfiles().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/p/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const p = getListedProfile(slug);
  if (!p) return {};
  return { title: p.name, description: p.headline };
}

function OutLink({ url, children }: { url: string; children?: React.ReactNode }) {
  if (isTodo(url)) return <Pending text={url} />;
  return (
    <a href={url} rel="noopener" className="break-words text-foreground">
      {children ?? displayUrl(url)}
    </a>
  );
}

export default async function ProfilePage({ params }: PageProps<"/p/[slug]">) {
  const { slug } = await params;
  const p = getListedProfile(slug);
  if (!p) notFound();

  const finance = p.evidence.some((e) => e.finance);

  return (
    <article>
      <header className="border-b border-border">
        <Container className="pb-10 pt-10 sm:pt-14">
          <p className="text-small text-muted-foreground">
            <Link href="/" className="text-muted-foreground">
              Directory
            </Link>{" "}
            <span aria-hidden="true">/</span> Profile
          </p>
          <div className="mt-4 flex items-center gap-5">
            {p.photo && !isTodo(p.photo) && (
              // eslint-disable-next-line @next/next/no-img-element -- static export
              <img src={p.photo} alt="" className="size-16 rounded-full border object-cover sm:size-20" />
            )}
            <h1 className="font-display text-5xl leading-none tracking-[-0.02em] sm:text-6xl">{p.name}</h1>
          </div>
          <p className="mt-4 max-w-3xl text-xl leading-snug text-muted-foreground">{p.headline}</p>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <VerifiedBadge date={p.verifiedAt} />
            {finance && <FinanceBadge label="Finance / regulated" />}
            {p.linkedin &&
              (isTodo(p.linkedin) ? (
                <Pending text={p.linkedin} />
              ) : (
                <a href={p.linkedin} rel="noopener" className="text-small text-foreground">
                  LinkedIn ↗
                </a>
              ))}
          </div>
        </Container>
      </header>

      {/* Shipped-work highlight comes first. */}
      <section aria-labelledby="highlight" className="border-b border-border">
        <Container className="grid gap-8 py-12 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <HighlightMedia profile={p} size="feature" />
          </div>
          <div className="lg:col-span-4">
            <h2 id="highlight" className="text-small text-muted-foreground">
              Shipped-work highlight
            </h2>
            <p className="mt-3 font-display text-3xl leading-tight tracking-tight">{p.highlight.title}</p>
            <p className="mt-4 leading-relaxed">
              <Text value={p.highlight.outcome} />
            </p>
            <p className="mt-5 text-sm">
              <OutLink url={p.highlight.url}>See the work ↗</OutLink>
            </p>
          </div>
        </Container>
      </section>

      <section aria-labelledby="evidence" className="border-b border-border">
        <Container className="py-12">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <h2 id="evidence" className="font-display text-3xl tracking-tight">
              Evidence
            </h2>
            <Link href="/rubric/" className="text-small text-foreground">
              What the tiers mean
            </Link>
          </div>
          <ol className="mt-6 border-t border-border">
            {p.evidence.map((e, i) => (
              <li
                key={i}
                className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 border-b border-border py-5 sm:grid-cols-[auto_1fr_auto]"
              >
                <TierMark tier={e.tier} />
                <div className="min-w-0">
                  <p className="leading-snug">
                    <Text value={e.roleNote} />
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Tier {e.tier}: {TIERS[e.tier]}
                  </p>
                  <p className="mt-2 text-sm">
                    <OutLink url={e.url} />
                  </p>
                </div>
                <div className="col-start-2 flex flex-wrap items-start gap-3 sm:col-start-3 sm:flex-col sm:items-end">
                  {e.finance && <FinanceBadge label="Passed review" />}
                  <p className="text-small text-muted-foreground tabular">
                    {e.lastChecked ? (
                      <>
                        {e.isLive ? "Live" : "Not live"} · checked{" "}
                        <time dateTime={e.lastChecked}>{formatDay(e.lastChecked)}</time>
                      </>
                    ) : (
                      "Not yet checked"
                    )}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <section aria-label="Details">
        <Container className="py-12">
          <dl className="grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-small text-muted-foreground">Specialties</dt>
              <dd className="mt-2">
                <ul className="flex flex-wrap gap-x-3 gap-y-1">
                  {p.specialties.map((s) => (
                    <li key={s}>
                      <Tag>{s}</Tag>
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
            <div>
              <dt className="text-small text-muted-foreground">Industries</dt>
              <dd className="mt-2">
                <ul className="flex flex-wrap gap-x-3 gap-y-1">
                  {p.industries.map((s) => (
                    <li key={s}>
                      <Tag>{s}</Tag>
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
            <div>
              <dt className="text-small text-muted-foreground">Availability</dt>
              <dd className="mt-2">{p.availability}</dd>
            </div>
            <div>
              <dt className="text-small text-muted-foreground">Location</dt>
              <dd className="mt-2">
                <Text value={p.location} />
                {p.remote && <span className="text-muted-foreground"> · open to remote</span>}
              </dd>
            </div>
            {p.links.length > 0 && (
              <div className="sm:col-span-2 lg:col-span-4">
                <dt className="text-small text-muted-foreground">Links</dt>
                <dd className="mt-2">
                  <ul className="flex flex-wrap gap-x-6 gap-y-2">
                    {p.links.map((l) => (
                      <li key={l.label}>
                        {isTodo(l.url) ? (
                          <>
                            {l.label} <Pending text={l.url} />
                          </>
                        ) : (
                          <OutLink url={l.url}>{l.label} ↗</OutLink>
                        )}
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
            )}
          </dl>
        </Container>
      </section>
    </article>
  );
}
