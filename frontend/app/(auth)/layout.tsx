import type { Metadata } from "next";
import Image from "next/image";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { PHOTOS } from "@/lib/photos";

export const metadata: Metadata = { robots: { index: false, follow: true } };

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const photo = PHOTOS.kyoto;
  return (
    <div className="grid min-h-svh gap-3 p-3 lg:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col rounded-4xl bg-card">
        <header className="flex items-center justify-between p-4 sm:p-6">
          <Logo />
          <ThemeToggle />
        </header>
        <main className="flex flex-1 items-center justify-center px-6 pb-16">
          <div className="w-full max-w-sm">{children}</div>
        </main>
      </div>

      {/* Photo panel: desktop only */}
      <div className="relative hidden overflow-hidden rounded-4xl lg:block">
        <Image src={photo.src} alt={photo.alt} fill priority sizes="55vw" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
        <div className="glass absolute inset-x-6 bottom-6 max-w-md rounded-3xl p-6">
          <p className="text-2xl leading-tight font-normal tracking-[-0.03em]">
            Plan the trip. <span className="font-display tracking-normal">Then actually take it.</span>
          </p>
          <p className="mt-3 text-xs text-muted-foreground">Photo: {photo.credit}</p>
        </div>
      </div>
    </div>
  );
}
