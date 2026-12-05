import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Explore" },
  { href: "/#register", label: "Directory" },
  { href: "/jobs/", label: "Jobs" },
  { href: "/rubric/", label: "Rubric" },
];

export function Container({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-6xl px-5 sm:px-8", className)}>{children}</div>;
}

/** Stacked-tiers mark: four isometric slabs, one per sector. */
export function Mark({ className }: { className?: string }) {
  const slab = (y: number, fill: string) => (
    <path d={`M12 ${y} 22 ${y + 5} 12 ${y + 10} 2 ${y + 5}Z`} fill={fill} />
  );
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn("size-6", className)}>
      {slab(11, "var(--sector-finance, #1fc8e8)")}
      {slab(8, "var(--sector-insurance, #f5a04a)")}
      {slab(5, "var(--sector-investing, #7b5cf0)")}
      {slab(2, "var(--sector-banking, #f2557f)")}
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("flex items-center gap-2.5 no-underline", className)}>
      <Mark />
      <span className="font-display text-xl leading-none">Design Returns</span>
    </Link>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur supports-backdrop-filter:bg-background/70">
      <Container className="flex h-14 items-center justify-between gap-6">
        <Wordmark />
        <nav aria-label="Primary" className="flex items-center gap-1">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "hidden sm:inline-flex")}>
              {item.label}
            </Link>
          ))}
          <Link href="/apply/" className={buttonVariants({ size: "sm" })}>
            Apply
          </Link>
        </nav>
      </Container>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t">
      <Container className="grid gap-6 py-10 text-small text-muted-foreground sm:grid-cols-3">
        <div className="flex items-center gap-2.5 text-foreground">
          <Mark className="size-5" />
          <span className="font-display text-base">Design Returns</span>
        </div>
        <p>
          US-first: banking, investing, insurance and finance. Listing is free, forever. Spotlight is editorial
          and never sold.
        </p>
        <p className="sm:text-right">
          <Link href="/rubric/" className="text-foreground">
            Read the rubric
          </Link>
          {" · "}
          <Link href="/apply/" className="text-foreground">
            Apply
          </Link>
          {" · "}
          <Link href="/jobs/post/" className="text-foreground">
            Post a job
          </Link>
        </p>
      </Container>
    </footer>
  );
}
