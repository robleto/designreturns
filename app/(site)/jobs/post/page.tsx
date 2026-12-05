import type { Metadata } from "next";
import { PostJobForm } from "@/components/post-job-form";
import { Container } from "@/components/site-chrome";

export const metadata: Metadata = {
  title: "Post a job",
  description: "List a design engineering role at a US bank, investment firm, insurer or fintech. Pay range required.",
};

export default function PostJobPage() {
  return (
    <Container className="pt-10 sm:pt-14">
      <header className="grid gap-8 pb-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <p className="text-small text-muted-foreground">Post a job</p>
          <h1 className="mt-3 font-display text-h1">Hire someone who has shipped through review.</h1>
          <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
            Free while the board is new. Every listing shows a pay range, runs for 60 days and is pinned to the
            map in the state it hires in.
          </p>
        </div>
        <aside className="self-end rounded-xl border p-5 text-sm lg:col-span-4">
          <p className="font-medium">What we list</p>
          <p className="mt-1 text-muted-foreground">
            Design engineering, design systems, brand and front-end roles at US teams under financial regulation.
            Recruiters welcome when the employer is named.
          </p>
        </aside>
      </header>
      <PostJobForm />
    </Container>
  );
}
