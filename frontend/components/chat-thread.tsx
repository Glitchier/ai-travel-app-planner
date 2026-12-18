"use client";

import { useEffect, useRef, useState } from "react";
import {
  IconArrowUp,
  IconCornerDownRight,
  IconSparkles,
} from "@tabler/icons-react";
import { Markdown } from "@/components/markdown";
import { ErrorState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useChat } from "@/hooks/use-chat";
import { splitFollowUps } from "@/lib/follow-ups";
import { cn } from "@/lib/utils";

function Avatar({ busy }: { busy?: boolean }) {
  return (
    <span
      className="relative grid size-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"
      aria-hidden
    >
      {busy && (
        <span className="absolute inset-0 rounded-full bg-primary/40 motion-safe:animate-ping" />
      )}
      <IconSparkles
        className={cn(
          "size-4",
          busy && "motion-safe:animate-spin [animation-duration:3s]",
        )}
      />
    </span>
  );
}

/** Shown while waiting for a reply: pulsing avatar, bouncing dots and a placeholder answer taking shape. */
function Thinking() {
  return (
    <div
      className="flex gap-3 motion-safe:animate-in motion-safe:fade-in"
      role="status"
      aria-label="Assistant is thinking"
    >
      <Avatar busy />
      <div className="min-w-0 flex-1 space-y-2.5 pt-1.5">
        <p className="flex items-center gap-1 text-sm text-muted-foreground">
          Thinking
          {[0, 150, 300].map((d) => (
            <span
              key={d}
              className="size-1 rounded-full bg-muted-foreground motion-safe:animate-bounce"
              style={{ animationDelay: `${d}ms` }}
            />
          ))}
        </p>
        <Skeleton className="h-3 w-11/12 bg-foreground/10" />
        <Skeleton className="h-3 w-4/5 bg-foreground/10 [animation-delay:200ms]" />
        <Skeleton className="h-3 w-3/5 bg-foreground/10 [animation-delay:400ms]" />
      </div>
    </div>
  );
}

/** Chat UI shared by the trip assistant and the general assistant. Replies render as Markdown (never raw HTML). */
export function ChatThread({
  tripId,
  conversationId,
  onCreated,
  suggestions,
  className,
  page,
}: {
  /** Full-page layout (the Assistant page): centred reading column, composer centred on a new chat. */
  page?: boolean;
  tripId?: string;
  conversationId?: string;
  onCreated?: (id: string) => void;
  suggestions: string[];
  className?: string;
}) {
  const { messages, send } = useChat(tripId, conversationId, onCreated);
  const [draft, setDraft] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const list = messages.data ?? [];
  const lastId = list.at(-1)?.id;

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [list.length, send.isPending]);

  const submit = (text: string) => {
    const content = text.trim();
    if (!content || send.isPending) return;
    setDraft("");
    send.mutate(content, { onError: () => setDraft(content) });
  };

  const empty = !messages.isPending && !messages.isError && list.length === 0;
  const composer = (
    <form
      className={cn(
        // Single line reads as a pill; the radius stays sane as the textarea grows.
        "flex items-end gap-2 rounded-[1.75rem] bg-card p-1.5 ring-1 ring-border focus-within:ring-ring/50",
        page ? "mx-auto w-full max-w-3xl p-2 shadow-lg" : "m-3",
      )}
      onSubmit={(e) => {
        e.preventDefault();
        submit(draft);
      }}
    >
      <label htmlFor={`chat-${tripId ?? "general"}`} className="sr-only">
        Message
      </label>
      <Textarea
        id={`chat-${tripId ?? "general"}`}
        value={draft}
        maxLength={2000}
        rows={1}
        autoFocus={page}
        placeholder={page ? "Ask anything about travel…" : "Ask a question…"}
        className={cn(
          // min-h matches the send button so one line of text sits centred beside it.
          "max-h-40 min-h-10 resize-none rounded-none border-0 bg-transparent py-2 leading-6 focus-visible:bg-transparent focus-visible:ring-0",
          page && "text-base",
        )}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            submit(draft);
          }
        }}
      />
      <Button
        type="submit"
        size="icon"
        aria-label="Send"
        disabled={!draft.trim() || send.isPending}
      >
        <IconArrowUp />
      </Button>
    </form>
  );

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div
        className={cn(
          "min-h-0 flex-1 overflow-y-auto",
          page ? "px-4 py-6" : "p-4 sm:p-5",
        )}
        aria-live="polite"
      >
        <div
          className={cn(
            "space-y-6",
            page && "mx-auto min-h-full max-w-3xl",
            page && empty && "flex flex-col",
          )}
        >
          {messages.isPending ? (
            <div className="space-y-4">
              <Skeleton className="ml-auto h-10 w-1/2 rounded-2xl" />
              <Skeleton className="h-24 w-3/4 rounded-2xl" />
            </div>
          ) : messages.isError ? (
            <ErrorState
              title="Couldn't load the conversation"
              error={messages.error}
              onRetry={() => messages.refetch()}
            />
          ) : list.length === 0 && page ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-8 pb-[10vh] text-center">
              <h2 className="text-3xl font-normal tracking-[-0.03em] sm:text-4xl">
                Where to{" "}
                <span className="font-display tracking-normal text-primary">
                  next?
                </span>
              </h2>
              {composer}
              <div className="flex max-w-3xl flex-wrap justify-center gap-2">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => submit(s)}
                    className="rounded-full px-4 py-2 text-sm text-muted-foreground ring-1 ring-border transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : list.length === 0 ? (
            <div className="flex min-h-full flex-col items-center justify-center py-6 text-center">
              <Avatar />
              <p className="mt-3 text-lg tracking-tight">
                Ask anything about {tripId ? "this trip" : "travel"}
              </p>
              <div
                className={cn(
                  "mt-5 grid w-full max-w-xl gap-2",
                  !tripId && "sm:grid-cols-2",
                )}
              >
                {suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => submit(s)}
                    className="rounded-2xl bg-card px-4 py-3 text-left text-sm ring-1 ring-border transition-colors outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            list.map((m) => {
              if (m.role === "user")
                return (
                  <div key={m.id} className="flex justify-end">
                    <p
                      className={cn(
                        "max-w-[85%] px-4 py-2.5 text-sm whitespace-pre-wrap",
                        page
                          ? "rounded-3xl bg-muted text-foreground sm:text-base"
                          : "rounded-2xl rounded-br-md bg-primary text-primary-foreground",
                        m.id === "pending" && "opacity-70",
                      )}
                    >
                      {m.content}
                    </p>
                  </div>
                );
              const { body, followUps } = splitFollowUps(m.content);
              return (
                <div
                  key={m.id}
                  className="flex gap-3 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2"
                >
                  {!page && <Avatar />}
                  <div className="min-w-0 flex-1 pt-1">
                    <Markdown>{body}</Markdown>
                    {m.id === lastId &&
                      !send.isPending &&
                      followUps.length > 0 && (
                        <div className="mt-4 flex flex-col items-start gap-1.5">
                          {followUps.map((f) => (
                            <button
                              key={f}
                              type="button"
                              onClick={() => submit(f)}
                              className="inline-flex items-center gap-2 rounded-full bg-card px-3 py-1.5 text-left text-sm ring-1 ring-border transition-colors outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
                            >
                              <IconCornerDownRight
                                className="size-4 shrink-0 text-primary"
                                aria-hidden
                              />{" "}
                              {f}
                            </button>
                          ))}
                        </div>
                      )}
                  </div>
                </div>
              );
            })
          )}
          {send.isPending && <Thinking />}
          {send.isError && (
            <p role="alert" className="text-sm text-destructive">
              {send.error.message}
            </p>
          )}
          <div ref={endRef} />
        </div>
      </div>
      {!(page && empty) && (
        <div className={cn(page && "px-4 pb-2")}>{composer}</div>
      )}
    </div>
  );
}
