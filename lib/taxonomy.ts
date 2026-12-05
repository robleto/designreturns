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
