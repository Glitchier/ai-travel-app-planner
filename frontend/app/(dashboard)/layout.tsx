import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AppSidebar } from "@/components/app-sidebar";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { getSessionUser } from "@/lib/supabase/server";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // proxy.ts already gates these routes; this is the server-side guarantee.
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const defaultOpen = (await cookies()).get("sidebar_state")?.value !== "false";

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <AppSidebar user={user} />
      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-30 flex h-20 items-center gap-2 bg-card/85 px-4 backdrop-blur md:rounded-t-3xl sm:px-6">
          <SidebarTrigger className="rounded-full" />
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </header>
        <main className="min-w-0 flex-1 px-4 pb-6 sm:px-6 lg:px-10 lg:pb-10">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
