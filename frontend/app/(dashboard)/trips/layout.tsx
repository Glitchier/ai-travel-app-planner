import type { Metadata } from "next";

export const metadata: Metadata = { title: "My trips" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
