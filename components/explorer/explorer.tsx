"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Briefcase, Users } from "lucide-react";
import { Mark } from "@/components/site-chrome";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SECTORS, type SectorId } from "@/lib/taxonomy";
import { STATE_CODES, type StateCode } from "@/lib/us-states";
import { SectorPanel } from "./panels";
import { UsDotMap } from "./us-dot-map";

/** Anything the map can pin: a person or a job. */
export type MapItem = {
  key: string;
  state?: StateCode;
  sectors: SectorId[];
  initials: string;
  photo?: string;
};

export type ExplorerPerson = MapItem & {
  slug: string;
  name: string;
  headline: string;
  availability: string;
  remote: boolean;
  linkedin?: string;
};

export type ExplorerJob = MapItem & {
  slug: string;
  title: string;
  company: string;
  location: string;
  workplace: string;
  employment: string;
  salary: string;
};

export type View = "people" | "jobs";

const isSector = (v: string | null): v is SectorId => SECTORS.some((s) => s.id === v);
const isState = (v: string | null): v is StateCode => STATE_CODES.includes(v as StateCode);

/**
 * The homepage: a dot-matrix US map of everyone admitted, and beside it the
 * people grouped by sector (banking, investing, insurance, finance). Pick a
 * sector header to light only that sector; pick a state to narrow the lists.
 * Filters live in the URL (?sector=banking&state=VA&view=jobs).
 */
export function Explorer({ people, jobs }: { people: ExplorerPerson[]; jobs: ExplorerJob[] }) {
  const [view, setView] = useState<View>("people");
  const [sector, setSector] = useState<SectorId | null>(null);
  const [state, setState] = useState<StateCode | null>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const s = q.get("sector");
    const st = q.get("state");
    if (isSector(s)) setSector(s);
    if (isState(st)) setState(st);
    if (q.get("view") === "jobs") setView("jobs");
  }, []);

  useEffect(() => {
    const q = new URLSearchParams();
    if (sector) q.set("sector", sector);
    if (state) q.set("state", state);
    if (view === "jobs") q.set("view", "jobs");
    const qs = q.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }, [sector, state, view]);

  const onMap = useMemo<MapItem[]>(() => {
    const items: MapItem[] = view === "jobs" ? jobs : people;
    return sector ? items.filter((i) => i.sectors.includes(sector)) : items;
  }, [people, jobs, sector, view]);
  const jobStates = new Set(jobs.map((j) => j.state).filter(Boolean)).size;
  const placedStates = new Set(people.map((p) => p.state).filter(Boolean)).size;

  return (
    <section
      aria-label="Explore the register"
      className="dark relative isolate flex min-h-[100svh] flex-col text-foreground"
      style={{ background: "radial-gradient(120% 90% at 40% 45%, var(--stage) 0%, var(--stage-deep) 70%)" }}
    >
      <header className="relative z-20 flex items-center justify-between gap-6 px-5 pt-5 sm:px-8 sm:pt-6">
        <Link
          href="/"
          onClick={() => {
            setSector(null);
            setState(null);
          }}
          className="flex items-center gap-2.5 no-underline"
        >
          <Mark className="size-7" />
          <span className="font-display text-xl leading-none">Design Returns</span>
        </Link>
        <div className="flex items-center gap-2">
          <ViewToggle
            view={view}
            onChange={(v) => {
              setView(v);
              setState(null);
            }}
            peopleCount={people.length}
            jobCount={jobs.length}
          />
          <Link
            href="/apply/"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "hidden rounded-full sm:inline-flex")}
          >
            Apply
          </Link>
        </div>
      </header>

      <div className="relative z-10 grid flex-1 gap-6 px-5 pb-8 pt-6 sm:px-8 lg:grid-cols-[minmax(0,1fr)_24rem] lg:pb-6">
        <div className="flex min-w-0 flex-col">
          <h1 className="max-w-xl font-display text-h1">
            {view === "people"
              ? "Design engineers who ship through US financial regulation."
              : "Design engineering jobs in US regulated finance."}
          </h1>
          <p className="mt-2 text-small text-muted-foreground tabular">
            {view === "people"
              ? `${people.length} admitted · ${placedStates} ${placedStates === 1 ? "state" : "states"} · banking, investing, insurance and finance`
              : `${jobs.length} open ${jobs.length === 1 ? "role" : "roles"} · ${jobStates} ${jobStates === 1 ? "state" : "states"} · pay range on every listing`}
          </p>
          <div className="flex flex-1 items-center">
            <UsDotMap
              sector={sector}
              items={onMap}
              noun={view === "jobs" ? ["open role", "open roles"] : ["person", "people"]}
              selected={state}
              onSelect={setState}
              emptyLabel={view === "jobs" ? "No open roles on the map yet." : "No one placed on the map yet."}
            />
          </div>
        </div>

        <SectorPanel
          view={view}
          people={people}
          jobs={jobs}
          sector={sector}
          state={state}
          onSector={setSector}
          onClearState={() => setState(null)}
        />
      </div>
    </section>
  );
}

function ViewToggle({
  view,
  onChange,
  peopleCount,
  jobCount,
}: {
  view: View;
  onChange: (v: View) => void;
  peopleCount: number;
  jobCount: number;
}) {
  const items = [
    { id: "people" as const, label: "People", count: peopleCount, Icon: Users },
    { id: "jobs" as const, label: "Jobs", count: jobCount, Icon: Briefcase },
  ];
  return (
    <div role="tablist" aria-label="Show" className="flex rounded-full border bg-background/40 p-0.5 backdrop-blur">
      {items.map(({ id, label, count, Icon }) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={view === id}
          onClick={() => onChange(id)}
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors",
            view === id ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Icon className="size-3.5" aria-hidden="true" />
          {label}
          <span className="tabular text-small opacity-60">{count}</span>
        </button>
      ))}
    </div>
  );
}
