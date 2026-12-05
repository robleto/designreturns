import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/site-chrome";

export const metadata: Metadata = {
  title: "Application received",
  robots: { index: false },
};

export default function ThanksPage() {
  return (
    <Container className="max-w-3xl pt-16 sm:pt-24">
      <p className="text-small text-ledger">Application received</p>
      <h1 className="mt-4 font-display text-5xl leading-[1.02] tracking-[-0.02em]">Thank you. We’ll read it closely.</h1>
      <ol className="mt-10 divide-y divide-border border-y border-border">
        <li className="grid grid-cols-[3rem_1fr] py-4">
          <span className="text-small tabular text-muted-foreground">1</span>
          <span>We open every link and check it against the rubric.</span>
        </li>
        <li className="grid grid-cols-[3rem_1fr] py-4">
          <span className="text-small tabular text-muted-foreground">2</span>
          <span>
            Within 14 days you’ll hear one of three answers — Admitted, Needs more evidence, or Declined — with the
            rubric line it rests on.
          </span>
        </li>
        <li className="grid grid-cols-[3rem_1fr] py-4">
          <span className="text-small tabular text-muted-foreground">3</span>
          <span>If you’re admitted, your profile goes live with a Verified date, free, for good.</span>
        </li>
      </ol>
      <p className="mt-10 flex gap-6 text-sm">
        <Link href="/" className="text-foreground">
          Back to the directory
        </Link>
        <Link href="/rubric/" className="text-foreground">
          Re-read the rubric
        </Link>
      </p>
    </Container>
  );
}
