import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://designreturns.com"),
  title: {
    default: "Design Returns — Design engineers in US regulated finance",
    template: "%s · Design Returns",
  },
  description:
    "An evidence-based directory of design engineers who ship through US financial regulation — banking, investing, insurance and finance. Admission by evidence, not taste.",
};

// Fonts: Coconat (display) is self-hosted from /public/fonts; everything else
// is Helvetica Neue from the system, per the ohm type system.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
        >
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
