"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { differenceInCalendarDays, parseISO } from "date-fns";
import { IconHistory, IconPlus, IconTrash } from "@tabler/icons-react";
import { ChatThread } from "@/components/chat-thread";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useConversations, useDeleteConversation } from "@/hooks/use-chat";
import type { Conversation } from "@/lib/api/types";
import { cn } from "@/lib/utils";

const SUGGESTIONS = [
  "Where's warm and affordable in February?",
  "Plan a 3-day food weekend in Europe",
  "What do I need for a Japan rail trip?",
  "Best places for a first solo trip?",
];

const bucket = (iso: string) => {
  const d = differenceInCalendarDays(new Date(), parseISO(iso));
  return d <= 0
    ? "Today"
    : d === 1
      ? "Yesterday"
      : d <= 7
        ? "Previous 7 days"
        : d <= 30
          ? "Previous 30 days"
          : "Older";
};

function History({
  activeId,
  onNavigate,
}: {
  activeId?: string;
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const convs = useConversations();
  const del = useDeleteConversation();
  const [confirm, setConfirm] = useState<Conversation | null>(null);

  // Group by recency, keeping the server's newest-first order.
  const groups = new Map<string, Conversation[]>();
  for (const c of convs.data ?? [])
    groups.set(bucket(c.updated_at), [
      ...(groups.get(bucket(c.updated_at)) ?? []),
      c,
    ]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <Button asChild variant="ghost" className="justify-start">
        <Link href="/assistant" onClick={onNavigate}>
          <IconPlus data-icon="inline-start" /> New chat
        </Link>
      </Button>
      <nav
        aria-label="Chat history"
        className="-mx-1 min-h-0 flex-1 space-y-4 overflow-y-auto px-1"
      >
        {convs.isPending ? (
          Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-9 rounded-xl" />
          ))
        ) : convs.isError ? (
          <p className="px-2 text-sm text-muted-foreground">
            Couldn&apos;t load your chats.{" "}
            <button
              type="button"
              className="underline"
              onClick={() => convs.refetch()}
            >
              Retry
            </button>
          </p>
        ) : !convs.data.length ? (
          <p className="px-2 text-sm text-muted-foreground">
            Your chats will show up here.
          </p>
        ) : (
          [...groups].map(([label, items]) => (
            <div key={label}>
              <p className="px-2 pb-1 text-xs font-medium text-muted-foreground">
                {label}
              </p>
              <ul className="space-y-0.5">
                {items.map((c) => (
                  <li key={c.id} className="group relative">
                    <Link
                      href={`/assistant?c=${c.id}`}
                      onClick={onNavigate}
                      aria-current={c.id === activeId ? "page" : undefined}
                      className={cn(
                        "block truncate rounded-xl py-2 pr-9 pl-3 text-sm transition-colors outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50",
                        c.id === activeId && "bg-accent font-medium",
                      )}
                    >
                      {c.title}
                    </Link>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Delete "${c.title}"`}
                      onClick={() => setConfirm(c)}
                      className="absolute top-1/2 right-1 -translate-y-1/2 opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                    >
                      <IconTrash />
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </nav>

      <Dialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this chat?</DialogTitle>
            <DialogDescription>
              &ldquo;{confirm?.title}&rdquo; and all its messages will be
              permanently removed.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button
              variant="destructive"
              disabled={del.isPending}
              onClick={() =>
                confirm &&
                del.mutate(confirm.id, {
                  onSuccess: () => {
                    if (confirm.id === activeId) router.replace("/assistant");
                    setConfirm(null);
                  },
                })
              }
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function AssistantChat({ conversationId }: { conversationId?: string }) {
  const router = useRouter();
  const [historyOpen, setHistoryOpen] = useState(false);
  const title = useConversations().data?.find(
    (c) => c.id === conversationId,
  )?.title;

  return (
    <div className="flex h-[calc(98dvh-7.5rem)] gap-4 lg:h-[calc(98dvh-8rem)]">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border pr-4 lg:flex">
        <History activeId={conversationId} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-10 items-center gap-2">
          <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden"
                aria-label="Chat history"
              >
                <IconHistory />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="flex flex-col p-4">
              <SheetHeader className="p-0">
                <SheetTitle>Chats</SheetTitle>
              </SheetHeader>
              <History
                activeId={conversationId}
                onNavigate={() => setHistoryOpen(false)}
              />
            </SheetContent>
          </Sheet>
          <h1 className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
            {conversationId ? (title ?? "Chat") : ""}
          </h1>
          {conversationId && (
            <Button
              asChild
              variant="ghost"
              size="icon"
              aria-label="New chat"
              className="lg:hidden"
            >
              <Link href="/assistant">
                <IconPlus />
              </Link>
            </Button>
          )}
        </div>
        <ChatThread
          page
          key={conversationId ?? "new"}
          conversationId={conversationId}
          onCreated={(id) => router.replace(`/assistant?c=${id}`)}
          suggestions={SUGGESTIONS}
          className="min-h-0 flex-1"
        />
        <p className="pt-1 text-center text-xs text-muted-foreground">
          AI answers can be wrong. Check visas and entry rules with official
          sources.
        </p>
      </div>
    </div>
  );
}
