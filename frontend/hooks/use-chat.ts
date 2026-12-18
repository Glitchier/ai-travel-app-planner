"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { assistantApi, tripsApi } from "@/lib/api/endpoints";
import type { Conversation, Message } from "@/lib/api/types";
import { qk } from "@/lib/query-keys";

/**
 * Chat for one trip (tripId), or a general-assistant conversation (conversationId; undefined = a new chat).
 * A new chat's first reply creates the conversation; onCreated gets its id.
 */
export function useChat(tripId?: string, conversationId?: string, onCreated?: (id: string) => void) {
  const qc = useQueryClient();
  const key = tripId ? qk.tripMessages(tripId) : qk.conversation(conversationId);
  const messages = useQuery({
    queryKey: key,
    queryFn: () =>
      tripId ? tripsApi.messages(tripId) : conversationId ? assistantApi.messages(conversationId) : Promise.resolve([]),
    staleTime: tripId || conversationId ? undefined : Infinity, // a new chat only lives in the cache
  });
  const send = useMutation({
    mutationFn: async (content: string) =>
      tripId ? { ...(await tripsApi.sendMessage(tripId, content)), conversation: null } : assistantApi.send(content, conversationId),
    onMutate: async (content) => {
      await qc.cancelQueries({ queryKey: key });
      const pending: Message = { id: "pending", role: "user", content, created_at: new Date().toISOString() };
      qc.setQueryData<Message[]>(key, (m = []) => [...m, pending]);
    },
    onSuccess: ({ user, assistant, conversation }) => {
      const done = (m: Message[] = []) => [...m.filter((x) => x.id !== "pending"), user, assistant];
      if (!conversation) return qc.setQueryData<Message[]>(key, done);
      // Prime the conversation's cache (moving a new chat's messages over), then refresh the history list.
      qc.setQueryData<Message[]>(qk.conversation(conversation.id), done(qc.getQueryData<Message[]>(key)));
      qc.setQueryData<Conversation[]>(qk.conversations, (list = []) => [conversation, ...list.filter((c) => c.id !== conversation.id)]);
      if (!conversationId) {
        qc.setQueryData(key, []);
        onCreated?.(conversation.id);
      }
    },
    onError: () => qc.setQueryData<Message[]>(key, (m = []) => m.filter((x) => x.id !== "pending")),
  });
  return { messages, send };
}

export const useConversations = () => useQuery({ queryKey: qk.conversations, queryFn: assistantApi.conversations });

export function useDeleteConversation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: assistantApi.remove,
    onSuccess: (_, id) => {
      qc.setQueryData<Conversation[]>(qk.conversations, (list = []) => list.filter((c) => c.id !== id));
      qc.removeQueries({ queryKey: qk.conversation(id) });
    },
  });
}
