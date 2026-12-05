import { formatVerified } from "@/lib/format";

export function VerifiedBadge({ date }: { date: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-small text-ledger">
      <svg aria-hidden="true" viewBox="0 0 12 12" className="size-3">
        <circle cx="6" cy="6" r="5.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M3.6 6.2 5.3 7.8 8.5 4.4" fill="none" stroke="currentColor" strokeWidth="1.5" />
      </svg>
      Verified <time dateTime={date}>{formatVerified(date)}</time>
    </span>
  );
}

/** The F qualifier: work that passed compliance review in a regulated org and shipped. */
export function FinanceBadge({ label = "Finance" }: { label?: string }) {
  return (
    <span
      className="inline-flex items-center gap-1 border border-navy px-1.5 py-px text-small text-navy"
      title="Shipped work that passed compliance or legal review in a regulated organization"
    >
      <span aria-hidden="true" className="font-medium">F</span>
      <span>{label}</span>
    </span>
  );
}

export function TierMark({ tier }: { tier: "A" | "B" | "C" }) {
  return (
    <span
      className="inline-grid size-7 place-items-center border border-border font-mono text-sm font-medium"
      aria-label={`Tier ${tier}`}
    >
      {tier}
    </span>
  );
}

export function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-block border-b border-border pb-px text-xs text-muted-foreground">{children}</span>
  );
}
