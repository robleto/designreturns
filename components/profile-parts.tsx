import Link from "next/link";
import type { Profile } from "@/lib/schema";
import { isTodo } from "@/lib/format";
import { FinanceBadge, Tag, VerifiedBadge } from "./badges";

/**
 * Renders a TODO placeholder so it is impossible to miss locally, and
 * impossible to mistake for real content. Disappears once the value is filled.
 */
export function Pending({ text }: { text: string }) {
  return (
    <span className="inline-flex items-baseline gap-2 border border-dashed border-alert px-1.5 py-0.5 text-sm text-alert">
      <span className="text-small font-medium">TODO</span>
      <span>{text.replace(/^TODO\b[:\s—-]*/, "")}</span>
    </span>
  );
}

/** Plain text, or a Pending marker when the value is a TODO placeholder. */
export function Text({ value }: { value: string }) {
  return isTodo(value) ? <Pending text={value} /> : <>{value}</>;
}

export const hasHighlightImage = (p: Profile) =>
  p.highlight.image !== "" && !isTodo(p.highlight.image);

export function HighlightMedia({
  profile,
  size = "card",
}: {
  profile: Profile;
  size?: "card" | "feature";
}) {
  const { image, imageAlt, title } = profile.highlight;
  const hasImage = hasHighlightImage(profile);
  const aspect = size === "feature" ? "aspect-[16/9]" : "aspect-[16/10]";

  if (hasImage) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- static export, images are pre-sized in /public
      <img
        src={image}
        alt={imageAlt && !isTodo(imageAlt) ? imageAlt : ""}
        className={`${aspect} w-full rounded-xl border object-cover`}
        loading={size === "card" ? "lazy" : "eager"}
      />
    );
  }

  // No image yet: a typographic plate on ledger paper, not a broken box.
  return (
    <div
      className={`${aspect} ledger-ruling relative flex w-full items-end overflow-hidden rounded-xl border`}
      aria-hidden="true"
    >
      <p
        className={`relative pb-5 pl-[3.6rem] pr-6 font-display leading-[1.05] tracking-tight text-foreground ${
          size === "feature" ? "text-3xl sm:text-5xl" : "text-2xl"
        }`}
      >
        {title}
      </p>
    </div>
  );
}

export function ProfileCard({ profile }: { profile: Profile }) {
  const finance = profile.evidence.some((e) => e.finance);
  return (
    <article className="group relative flex w-full flex-col">
      <HighlightMedia profile={profile} />
      <div className="mt-4 flex flex-1 flex-col">
        <h3 className="font-display text-2xl leading-tight tracking-tight">
          <Link
            href={`/p/${profile.slug}/`}
            className="no-underline after:absolute after:inset-0 group-hover:underline"
          >
            {profile.name}
          </Link>
        </h3>
        <p className="mt-1.5 text-[0.95rem] leading-snug text-muted-foreground">{profile.headline}</p>
        {/* The plate already shows the title when there is no image. */}
        <p className={hasHighlightImage(profile) ? "mt-3 text-sm" : "sr-only"}>
          <span className="sr-only">Shipped-work highlight: </span>
          <span className="italic">{profile.highlight.title}</span>
        </p>
        <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1" aria-label="Specialties">
          {profile.specialties.map((s) => (
            <li key={s}>
              <Tag>{s}</Tag>
            </li>
          ))}
        </ul>
        <div className="mt-auto pt-4">
          <div className="flex flex-wrap items-center gap-3 border-t border-border pt-3">
            <VerifiedBadge date={profile.verifiedAt} />
            {finance && <FinanceBadge />}
          </div>
        </div>
      </div>
    </article>
  );
}
