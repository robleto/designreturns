import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/site-chrome";

export const metadata: Metadata = {
  title: "Listing received",
  robots: { index: false },
};

export default function PostJobThanksPage() {
  return (
    <Container className="max-w-3xl pt-16 sm:pt-24">
      <p className="text-small text-ledger">Listing received</p>
      <h1 className="mt-3 font-display text-h1">Thanks — we’ll take a look.</h1>
      <ol className="mt-10 divide-y border-y">
        <li className="grid grid-cols-[3rem_1fr] py-4">
          <span className="text-small tabular text-muted-foreground">1</span>
          <span>We check the role, the pay range and the apply link, usually within two business days.</span>
        </li>
        <li className="grid grid-cols-[3rem_1fr] py-4">
          <span className="text-small tabular text-muted-foreground">2</span>
          <span>Once it’s live, it’s on the job board and pinned to the map, and we email you the link.</span>
        </li>
        <li className="grid grid-cols-[3rem_1fr] py-4">
          <span className="text-small tabular text-muted-foreground">3</span>
          <span>It comes down after 60 days. Reply to that email to close it early or re-post it.</span>
        </li>
      </ol>
      <p className="mt-10 flex gap-6 text-sm">
        <Link href="/jobs/" className="text-foreground">Back to jobs</Link>
        <Link href="/?view=jobs" className="text-foreground">See the map</Link>
      </p>
    </Container>
  );
}
