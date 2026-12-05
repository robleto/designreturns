"use client";

import { memo, useMemo } from "react";
import map from "@/lib/us-dots.json";
import { SECTORS, type SectorId } from "@/lib/taxonomy";
import { US_STATES, type StateCode } from "@/lib/us-states";
import type { MapItem } from "./explorer";

const STATES = map.states as StateCode[];
const DOTS = map.dots as [number, number, number][];
const ANCHORS = new Map(map.anchors.map((a) => [a.code as StateCode, a]));
const MARKER = "oklch(0.2 0.02 268)";

/** The 4k-dot grid; memoised so marker hovers and panel clicks don't redraw it. */
const Dots = memo(function Dots({
  colors,
  selected,
}: {
  colors: Map<StateCode, SectorId>;
  selected: StateCode | null;
}) {
  return (
    <g>
      {DOTS.map(([x, y, s], i) => {
        const code = STATES[s];
        const c = colors.get(code);
        const sel = code === selected;
        return (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={sel ? 3.1 : 2.6}
            data-state={code}
            fill={c ? `var(--sector-${c})` : "currentColor"}
            fillOpacity={sel ? 1 : c ? (selected ? 0.3 : 0.55) : 0.13}
          />
        );
      })}
    </g>
  );
});

/** Which sector colours a state: the filter if set, else the most common one there. */
function dominant(list: MapItem[], sector: SectorId | null): SectorId {
  if (sector) return sector;
  const tally = new Map<SectorId, number>();
  for (const p of list) for (const s of p.sectors) tally.set(s, (tally.get(s) ?? 0) + 1);
  return [...tally].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "finance";
}

/**
 * Digital display of the US: a dot grid in Albers USA (Alaska and Hawaii
 * inset), lit by state where admitted people (or open jobs) are. Click a state's dots
 * or its marker to narrow the panel to that state.
 */
export function UsDotMap({
  sector,
  items,
  noun,
  selected,
  onSelect,
  emptyLabel,
}: {
  sector: SectorId | null;
  items: MapItem[];
  /** [singular, plural] for labels, e.g. ["person", "people"] */
  noun: [string, string];
  selected: StateCode | null;
  onSelect: (s: StateCode | null) => void;
  emptyLabel: string;
}) {
  const byState = useMemo(() => {
    const m = new Map<StateCode, MapItem[]>();
    for (const p of items) if (p.state) m.set(p.state, [...(m.get(p.state) ?? []), p]);
    return m;
  }, [items]);
  const colors = useMemo(
    () => new Map([...byState].map(([code, list]) => [code, dominant(list, sector)] as const)),
    [byState, sector],
  );

  return (
    <figure className="relative w-full min-w-0">
      <svg
        viewBox={`0 0 ${map.width} ${map.height}`}
        className="w-full"
        role="img"
        aria-label={`Map of the United States. ${byState.size} state${byState.size === 1 ? "" : "s"} with ${noun[1]} listed.`}
        onClick={(e) => {
          const code = (e.target as Element).getAttribute("data-state") as StateCode | null;
          if (code && byState.has(code)) onSelect(code === selected ? null : code);
        }}
      >
        <defs>
          {SECTORS.map((s) => (
            <radialGradient key={s.id} id={`heat-${s.id}`}>
              <stop offset="0%" stopColor={`var(--sector-${s.id})`} stopOpacity="0.55" />
              <stop offset="100%" stopColor={`var(--sector-${s.id})`} stopOpacity="0" />
            </radialGradient>
          ))}
          <clipPath id="avatar-clip" clipPathUnits="objectBoundingBox">
            <circle cx="0.5" cy="0.5" r="0.5" />
          </clipPath>
        </defs>

        {/* Heat under each lit state, scaled by headcount */}
        {[...byState].map(([code, list]) => {
          const a = ANCHORS.get(code)!;
          return (
            <circle
              key={code}
              cx={a.x}
              cy={a.y}
              r={36 + 14 * Math.min(list.length, 6)}
              fill={`url(#heat-${colors.get(code)})`}
              opacity={selected && selected !== code ? 0.4 : 1}
            />
          );
        })}

        <Dots colors={colors} selected={selected} />

        {/* Markers: up to three avatars + a count, on a short stem */}
        {[...byState].map(([code, list]) => {
          const a = ANCHORS.get(code)!;
          const shown = list.slice(0, 3);
          const sel = code === selected;
          return (
            <g
              key={code}
              role="button"
              tabIndex={0}
              aria-pressed={sel}
              aria-label={`${US_STATES[code].name}: ${list.length} ${list.length === 1 ? noun[0] : noun[1]}`}
              transform={`translate(${a.x} ${a.y}) scale(1.7) translate(${-a.x} ${-a.y})`}
              className="cursor-pointer outline-none [&:focus-visible>rect]:stroke-white"
              onClick={(e) => {
                e.stopPropagation();
                onSelect(sel ? null : code);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect(sel ? null : code);
                }
              }}
            >
              <line x1={a.x} y1={a.y} x2={a.x} y2={a.y - 22} stroke="white" strokeOpacity="0.6" />
              <circle cx={a.x} cy={a.y} r="3.5" fill="white" />
              <rect
                x={a.x - 6 - shown.length * 9}
                y={a.y - 44}
                width={12 + shown.length * 18 + (list.length > 3 ? 18 : 0)}
                height="24"
                rx="12"
                fill={MARKER}
                stroke={sel ? "white" : "transparent"}
                strokeWidth="1.5"
              />
              {shown.map((p, i) => {
                const x = a.x - shown.length * 9 + 9 + i * 18;
                const color = `var(--sector-${sector ?? p.sectors[0] ?? "finance"})`;
                return (
                  <g key={p.key}>
                    <circle cx={x} cy={a.y - 32} r="10" fill={color} stroke={MARKER} strokeWidth="1.5" />
                    {p.photo ? (
                      <image
                        href={p.photo}
                        x={x - 9}
                        y={a.y - 41}
                        width="18"
                        height="18"
                        clipPath="url(#avatar-clip)"
                        preserveAspectRatio="xMidYMid slice"
                      />
                    ) : (
                      <text x={x} y={a.y - 28.5} textAnchor="middle" fontSize="9" fontWeight="600" fill="black" fillOpacity="0.8">
                        {p.initials}
                      </text>
                    )}
                  </g>
                );
              })}
              {list.length > 3 && (
                <text x={a.x + shown.length * 9 + 8} y={a.y - 28.5} textAnchor="middle" fontSize="10" fill="white" className="tabular">
                  +{list.length - 3}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {byState.size === 0 && (
        <figcaption className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-small text-muted-foreground">
          {emptyLabel}
        </figcaption>
      )}
    </figure>
  );
}
