"use client";

import Link from "next/link";
import { ArrowUpRight, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { SECTORS, type SectorId } from "@/lib/taxonomy";
import { US_STATES, type StateCode } from "@/lib/us-states";
import type { ExplorerPerson, View } from "./explorer";

/**
 * Right-hand panel: sector pills on top (All, Banking, Investing, Insurance,
 * Finance). "All" is one list of everyone; picking a sector shows its header
 * (name, count, US regulators) over just its people and lights it on the map.
 */
export function SectorPanel({
  view,
  people,
  sector,
  state,
  onSector,
  onClearState,
}: {
  view: View;
  people: ExplorerPerson[];
  sector: SectorId | null;
  state: StateCode | null;
  onSector: (id: SectorId | null) => void;
  onClearState: () => void;
}) {
  const here = state ? people.filter((p) => p.state === state) : people;
  const list = view === "jobs" ? [] : sector ? here.filter((p) => p.sectors.includes(sector)) : here;
  const current = SECTORS.find((s) => s.id === sector);
  const noun = view === "people" ? (list.length === 1 ? "person" : "people") : "open roles";

  return (
    <aside
      aria-label={view === "people" ? "People" : "Jobs"}
      className="flex min-h-0 flex-col self-start rounded-2xl border bg-card/70 shadow-2xl backdrop-blur-xl lg:sticky lg:top-6 lg:max-h-[calc(100svh-6rem)]"
    >
      <nav aria-label="Filter by sector" className="flex flex-wrap gap-1.5 border-b p-3">
        <Pill active={!sector} onClick={() => onSector(null)}>
          All
        </Pill>
        {SECTORS.map((s) => (
          <Pill key={s.id} active={sector === s.id} onClick={() => onSector(sector === s.id ? null : s.id)}>
            <span className="size-2 rounded-full" style={{ background: `var(--sector-${s.id})` }} aria-hidden="true" />
            {s.label}
          </Pill>
        ))}
      </nav>

      {current && (
        <div key={current.id} className="border-b px-4 pb-3 pt-4 animate-in fade-in slide-in-from-top-1 duration-300">
          <h2 className="font-display text-h2" style={{ color: `var(--sector-${current.id})` }}>
            {current.label}
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{current.blurb}</p>
          <ul aria-label="US regulators" className="mt-2.5 flex flex-wrap gap-1">
            {current.regulators.map((r) => (
              <li key={r} className="rounded-full border px-2 py-px text-small text-muted-foreground">
                {r}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex items-center justify-between gap-3 px-4 pb-1 pt-3">
        <p className="text-small text-muted-foreground tabular">
          {list.length} {noun}
          {state ? ` in ${US_STATES[state].name}` : " across the US"}
        </p>
        {state && (
          <button
            type="button"
            onClick={onClearState}
            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-small text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="size-3" aria-hidden="true" /> All states
          </button>
        )}
      </div>

      <div className="min-h-0 overflow-y-auto p-2 pt-0">
        {list.length > 0 ? (
          <ul className="space-y-0.5">
            {list.map((p) => (
              <PersonRow key={p.slug} p={p} sectorId={sector ?? p.sectors[0] ?? "finance"} />
            ))}
          </ul>
        ) : (
          <p className="px-2 pb-3 pt-1 text-sm text-muted-foreground">
            {view === "jobs" ? (
              "The job board opens soon: design engineering roles at US regulated-finance teams, pinned to the state they hire in."
            ) : (
              <>
                No one yet{current ? ` in ${current.label.toLowerCase()}` : ""}
                {state ? ` in ${US_STATES[state].name}` : ""}.{" "}
                <Link href="/apply/" className="text-foreground">
                  Apply with evidence
                </Link>
              </>
            )}
          </p>
        )}
      </div>
    </aside>
  );
}

function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-sm transition-colors",
        active ? "border-foreground/40 bg-foreground/10 text-foreground" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

export function Avatar({ p, sectorId, className }: { p: ExplorerPerson; sectorId: SectorId; className?: string }) {
  if (p.photo) {
    // eslint-disable-next-line @next/next/no-img-element -- static export
    return <img src={p.photo} alt="" className={cn("size-9 shrink-0 rounded-full object-cover", className)} />;
  }
  return (
    <span
      className={cn("grid size-9 shrink-0 place-items-center rounded-full text-xs font-semibold text-black/80", className)}
      style={{ background: `var(--sector-${sectorId})` }}
      aria-hidden="true"
    >
      {p.initials}
    </span>
  );
}

function PersonRow({ p, sectorId }: { p: ExplorerPerson; sectorId: SectorId }) {
  return (
    <li className="group relative flex items-start gap-3 rounded-xl p-3 transition-colors hover:bg-accent">
      <Avatar p={p} sectorId={sectorId} />
      <div className="min-w-0 flex-1">
        <Link href={`/p/${p.slug}/`} className="text-sm font-semibold no-underline after:absolute after:inset-0">
          {p.name}
        </Link>
        <p className="mt-0.5 line-clamp-2 text-small text-muted-foreground">{p.headline}</p>
        <p className="mt-1 text-small text-muted-foreground/80">
          {[p.state ? US_STATES[p.state].name : "Location pending", p.remote && "Remote", p.availability]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      <div className="relative z-10 flex shrink-0 items-center gap-1">
        {p.linkedin && <LinkedInLink href={p.linkedin} name={p.name} />}
        <ArrowUpRight
          className="size-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </div>
    </li>
  );
}

export function LinkedInLink({ href, name, className }: { href: string; name: string; className?: string }) {
  return (
    <a
      href={href}
      rel="noopener"
      target="_blank"
      aria-label={`${name} on LinkedIn`}
      className={cn(
        "grid size-6 place-items-center rounded-md border text-[0.625rem] font-bold leading-none text-muted-foreground no-underline hover:border-foreground/40 hover:text-foreground",
        className,
      )}
    >
      in
    </a>
  );
}
