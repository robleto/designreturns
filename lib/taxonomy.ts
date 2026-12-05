// Fixed vocabularies shared by the profile schema, the profile pages and the
// application form. Change them here and everything follows.

export const SPECIALTIES = [
  "Design systems",
  "Brand",
  "Marketing sites",
  "Data viz",
  "Product UI",
  "Front-end",
  "Accessibility",
  "Content design",
] as const;

export const INDUSTRIES = [
  "Asset management",
  "Banking",
  "Fintech",
  "Insurance",
  "Health",
  "Government",
] as const;

export const AVAILABILITY = [
  "Open to work",
  "Open to freelance",
  "Not looking",
] as const;

export const TIERS = {
  A: "Live product with real users",
  B: "Production design system, component library or open source in use",
  C: "Shipped employer or client work with case evidence",
} as const;

export type Tier = keyof typeof TIERS;

/** Months a verification lasts, and the grace period after it, in days. */
export const VERIFICATION_MONTHS = 12;
export const GRACE_DAYS = 30;

/**
 * The four tiers of the homepage explorer. US-first, because the hoops are US
 * regulators. Each industry above maps into at most one sector.
 */
export const SECTORS = [
  {
    id: "banking",
    label: "Banking",
    blurb: "Deposits, cards and lending inside chartered banks.",
    regulators: ["OCC", "FDIC", "Federal Reserve", "CFPB", "State banking departments"],
    industries: ["Banking"],
  },
  {
    id: "investing",
    label: "Investing",
    blurb: "Funds, advice and brokerage — every word reviewed.",
    regulators: ["SEC", "FINRA", "State securities regulators"],
    industries: ["Asset management"],
  },
  {
    id: "insurance",
    label: "Insurance",
    blurb: "Policies and claims, filed state by state.",
    regulators: ["State insurance departments", "NAIC"],
    industries: ["Insurance"],
  },
  {
    id: "finance",
    label: "Finance",
    blurb: "Fintech, payments and consumer lending.",
    regulators: ["CFPB", "FTC", "State money-transmitter and lending licensing"],
    industries: ["Fintech"],
  },
] as const satisfies readonly {
  id: string;
  label: string;
  blurb: string;
  regulators: readonly string[];
  industries: readonly (typeof INDUSTRIES)[number][];
}[];

export type SectorId = (typeof SECTORS)[number]["id"];

export function sectorsFor(industries: readonly string[]): SectorId[] {
  return SECTORS.filter((s) => s.industries.some((i) => industries.includes(i))).map((s) => s.id);
}

/** Job board vocabularies. */
export const WORKPLACE = ["On-site", "Hybrid", "Remote (US)"] as const;
export const EMPLOYMENT = ["Full-time", "Contract", "Part-time"] as const;

/** Days a job stays listed after `postedAt` unless re-posted. */
export const JOB_LISTING_DAYS = 60;
