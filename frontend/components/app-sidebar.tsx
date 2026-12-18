"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  IconAdjustments,
  IconDotsVertical,
  IconHeart,
  IconLayoutDashboard,
  IconLogout,
  IconMap2,
  IconMessageChatbot,
  IconPlus,
  IconSettings,
  IconUser,
} from "@tabler/icons-react";
import { Logo } from "@/components/logo";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { useSignOut } from "@/hooks/use-sign-out";
import type { SessionUser } from "@/lib/supabase/server";

const MAIN = [
  { href: "/dashboard", label: "Dashboard", icon: IconLayoutDashboard },
  { href: "/trips", label: "My trips", icon: IconMap2 },
  { href: "/saved", label: "Saved places", icon: IconHeart },
  { href: "/assistant", label: "AI assistant", icon: IconMessageChatbot },
];
const SETTINGS = [
  {
    href: "/settings/preferences",
    label: "Travel preferences",
    icon: IconAdjustments,
  },
  { href: "/settings/profile", label: "Profile", icon: IconUser },
  { href: "/settings/account", label: "Account", icon: IconSettings },
];

export const initials = (s?: string) =>
  (s ?? "?")
    .split(/[\s@]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

export function AppSidebar({ user }: { user: SessionUser }) {
  const pathname = usePathname();
  const signOut = useSignOut();
  const active = (href: string) =>
    href === "/trips"
      ? pathname === "/trips" ||
        (pathname.startsWith("/trips/") && pathname !== "/trips/new")
      : pathname.startsWith(href);

  const menu = (items: typeof MAIN) => (
    <SidebarMenu>
      {items.map((i) => (
        <SidebarMenuItem key={i.href}>
          <SidebarMenuButton
            asChild
            isActive={active(i.href)}
            tooltip={i.label}
          >
            <Link href={i.href}>
              <i.icon />
              <span>{i.label}</span>
            </Link>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );

  return (
    <Sidebar variant="inset" collapsible="icon">
      <SidebarHeader className="px-2 pb-4 pt-6">
        <Logo
          href="/dashboard"
          className="group-data-[collapsible=icon]:[&>span:last-child]:hidden"
        />
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                tooltip="New trip"
                isActive={pathname === "/trips/new"}
                className="bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground data-[active=true]:bg-primary data-[active=true]:text-primary-foreground"
              >
                <Link href="/trips/new">
                  <IconPlus />
                  <span>New trip</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupContent>{menu(MAIN)}</SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Settings</SidebarGroupLabel>
          <SidebarGroupContent>{menu(SETTINGS)}</SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton size="lg" aria-label="Account menu">
                  <Avatar className="size-8">
                    {user.avatarUrl && (
                      <AvatarImage src={user.avatarUrl} alt="" />
                    )}
                    <AvatarFallback>
                      {initials(user.name ?? user.email)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="min-w-0 flex-1 text-left leading-tight">
                    <span className="block truncate text-sm font-medium">
                      {user.name ?? "Traveller"}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {user.email}
                    </span>
                  </span>
                  <IconDotsVertical className="ml-auto" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="start" className="w-56">
                <DropdownMenuLabel className="truncate">
                  {user.email}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/settings/profile">
                    <IconUser /> Profile
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={signOut}>
                  <IconLogout /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
