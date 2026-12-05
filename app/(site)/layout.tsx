import { SiteFooter, SiteHeader } from "@/components/site-chrome";

// Inner pages (profiles, rubric, apply): light shadcn surface with the shared
// header. The homepage brings its own full-bleed stage instead.
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
