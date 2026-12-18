import type { Metadata, Viewport } from "next";
import { Figtree, Lobster } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { Providers } from "@/components/providers";
import { OG_BASE, SITE } from "@/lib/site";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree" });
const lobster = Lobster({ subsets: ["latin"], weight: "400", variable: "--font-lobster" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: "Travelingo · AI travel planner", template: "%s · Travelingo" },
  description: SITE.description,
  applicationName: SITE.name,
  // No title/description here on purpose: Next fills og/twitter title and description from each page's own.
  openGraph: OG_BASE,
  twitter: { card: "summary_large_image" },
  formatDetection: { telephone: false, address: false, email: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f5f7" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1013" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning className={cn("h-full antialiased font-sans", figtree.variable, lobster.variable)}>
      <body className="min-h-full flex flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
