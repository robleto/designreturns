import { formatVerified } from "@/lib/format";
import { CLEARED_BLURB, CLEARED_LABEL, EVIDENCE_KINDS, type EvidenceKind } from "@/lib/taxonomy";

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

/** Cleared review: work that passed compliance or legal review in a regulated org and shipped. */
export function ClearedBadge({ label = CLEARED_LABEL }: { label?: string }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 border border-navy px-1.5 py-px text-small text-navy"
      title={CLEARED_BLURB}
    >
      <svg aria-hidden="true" viewBox="0 0 12 12" className="size-3">
        <path d="M6 1 10.5 2.6v3.2c0 2.6-1.9 4.4-4.5 5.2C3.4 10.2 1.5 8.4 1.5 5.8V2.6Z" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
        <path d="M4 6.1 5.4 7.5 8.1 4.7" fill="none" stroke="currentColor" strokeWidth="1.3" />
      </svg>
      <span>{label}</span>
    </span>
  );
}

/** A small glyph per evidence kind. Shapes, not letters, so nothing reads as a grade. */
export function KindGlyph({ kind, className = "size-3.5" }: { kind: EvidenceKind; className?: string }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.4 } as const;
  return (
    <svg aria-hidden="true" viewBox="0 0 14 14" className={className}>
      {kind === "product" && (
        <>
          <circle cx="7" cy="7" r="5.5" {...common} />
          <circle cx="7" cy="7" r="2" fill="currentColor" />
        </>
      )}
      {kind === "system" && (
        <>
          <rect x="1.5" y="1.5" width="4.5" height="4.5" {...common} />
          <rect x="8" y="1.5" width="4.5" height="4.5" {...common} />
          <rect x="1.5" y="8" width="4.5" height="4.5" {...common} />
          <rect x="8" y="8" width="4.5" height="4.5" {...common} />
        </>
      )}
      {kind === "shipped" && (
        <>
          <path d="M12.5 8v4.5h-11v-11H6" {...common} />
          <path d="M8.5 1.5h4v4M12.5 1.5 6.5 7.5" {...common} />
        </>
      )}
    </svg>
  );
}

/** The kind of an evidence link, as a labelled chip. */
export function KindMark({ kind }: { kind: EvidenceKind }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap border border-border px-2 py-0.5 text-small">
      <KindGlyph kind={kind} />
      {EVIDENCE_KINDS[kind].label}
    </span>
  );
}

export function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-block border-b border-border pb-px text-xs text-muted-foreground">{children}</span>
  );
}
