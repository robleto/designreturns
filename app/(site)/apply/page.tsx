import type { Metadata } from "next";
import Link from "next/link";
import { ApplyForm } from "@/components/apply-form";
import { Container } from "@/components/site-chrome";

export const metadata: Metadata = {
  title: "Apply",
  description: "Apply to Design Returns with 2–5 links to shipped work. Free to be listed, forever.",
};

export default function ApplyPage() {
  return (
    <Container className="pt-10 sm:pt-14">
      <header className="grid gap-8 pb-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <p className="text-small text-muted-foreground">Application</p>
          <h1 className="mt-4 font-display text-5xl leading-[1.02] tracking-[-0.02em] sm:text-6xl">
            Show the work that <em className="text-ledger">shipped.</em>
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground">
            Listing is free, forever. We read every application against the{" "}
            <Link href="/rubric/" className="text-foreground">
              public rubric
            </Link>{" "}
            and reply within 14 days.
          </p>
        </div>
        <aside className="self-end border-l-2 border-navy pl-5 text-sm leading-relaxed lg:col-span-4">
          <p className="font-medium text-navy">Work under NDA?</p>
          <p className="mt-1 text-muted-foreground">
            It counts only if there’s a public trace of it — a live site, a public library, a case study naming
            your role.
          </p>
        </aside>
      </header>
      <ApplyForm />
    </Container>
  );
}
