import type { Metadata } from "next";
import { DashboardContent } from "@/components/dashboard-content";
import { PageHeader } from "@/components/page-header";
import { getSessionUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Dashboard" };

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default async function DashboardPage() {
  const user = await getSessionUser();
  const first = user?.name?.split(" ")[0];
  return (
    <div className="mx-auto max-w-7xl pt-2">
      <PageHeader
        eyebrow="Dashboard"
        title={<>{greeting()}{first ? <>, <span className="font-display tracking-normal">{first}</span></> : ""}</>}
        description="Here's what's coming up."
      />
      <DashboardContent />
    </div>
  );
}
