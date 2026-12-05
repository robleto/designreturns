import Link from "next/link";

const NAV = [
  { href: "/", label: "Directory" },
  { href: "/rubric/", label: "Rubric" },
  { href: "/apply/", label: "Apply" },
];

export function Container({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-6xl px-5 sm:px-8 ${className}`}>{children}</div>;
}

export function SiteHeader() {
  return (
    <header className="border-b border-ink">
      <Container className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-3 py-5">
        <Link href="/" className="group flex items-baseline gap-3 no-underline">
          <span className="font-serif text-[1.65rem] leading-none tracking-tight text-ink">
            Design <em className="text-ledger">Returns</em>
          </span>
          <span className="hidden font-mono text-xs text-muted sm:inline">Register of design engineers · regulated industries</span>
        </Link>
        <nav aria-label="Primary">
          <ul className="flex gap-6 text-sm">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="text-ink no-underline hover:underline">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </Container>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-ink">
      <Container className="grid gap-6 py-10 text-sm text-muted sm:grid-cols-3">
        <p className="font-serif text-base text-ink">
          Design <em className="text-ledger">Returns</em>
        </p>
        <p>
          Listing is free, forever. Spotlight placement is editorial and never sold. No follower counts, anywhere.
        </p>
        <p className="sm:text-right">
          <Link href="/rubric/" className="text-ink">Read the rubric</Link>
          {" · "}
          <Link href="/apply/" className="text-ink">Apply</Link>
        </p>
      </Container>
    </footer>
  );
}
