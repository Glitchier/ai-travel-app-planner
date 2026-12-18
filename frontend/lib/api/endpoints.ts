import { api } from "./client";
import type {
  Conversation,
  Day, Destination, DestinationDetail, Item, ItemInput, Message, Page, Preferences,
  Profile, Trip, TripCreate, TripSummary, Weather,
} from "./types";

const qs = (p: Record<string, string | number | undefined>) => {
  const s = new URLSearchParams();
  Object.entries(p).forEach(([k, v]) => v !== undefined && v !== "" && s.set(k, String(v)));
  const str = s.toString();
  return str ? `?${str}` : "";
};

export type TripFilters = { when?: "upcoming" | "past"; status?: string; sort?: string; limit?: number; offset?: number };

export const meApi = {
  get: () => api<Profile>("/me"),
  update: (body: Partial<Pick<Profile, "display_name" | "avatar_url" | "onboarded">> & { preferences?: Preferences }) =>
    api<Profile>("/me", { method: "PATCH", body }),
  remove: () => api<void>("/me", { method: "DELETE" }),
};

export const tripsApi = {
  list: (f: TripFilters = {}) => api<Page<TripSummary>>(`/trips${qs(f)}`),
  get: (id: string) => api<Trip>(`/trips/${id}`),
  create: (body: TripCreate) => api<Trip>("/trips", { method: "POST", body }),
  update: (id: string, body: Partial<TripCreate> & { title?: string }) => api<Trip>(`/trips/${id}`, { method: "PATCH", body }),
  remove: (id: string) => api<void>(`/trips/${id}`, { method: "DELETE" }),
  generate: (id: string) => api<Trip>(`/trips/${id}/generate`, { method: "POST" }),
  roadmap: (id: string, instructions?: string) =>
    api<Trip>(`/trips/${id}/roadmap`, { method: "POST", body: { instructions } }),
  refreshPacking: (id: string) => api<Trip>(`/trips/${id}/packing`, { method: "POST" }),
  regenerateDay: (id: string, day: number, instructions?: string) =>
    api<Day>(`/trips/${id}/days/${day}/regenerate`, { method: "POST", body: { instructions } }),
  addItem: (id: string, day: number, body: ItemInput) => api<Item>(`/trips/${id}/days/${day}/items`, { method: "POST", body }),
  updateItem: (id: string, itemId: string, body: Partial<ItemInput>) =>
    api<Item>(`/trips/${id}/items/${itemId}`, { method: "PATCH", body }),
  removeItem: (id: string, itemId: string) => api<void>(`/trips/${id}/items/${itemId}`, { method: "DELETE" }),
  reorder: (id: string, day: number, itemIds: string[]) =>
    api<Day>(`/trips/${id}/days/${day}/order`, { method: "PUT", body: { item_ids: itemIds } }),
  share: (id: string) => api<{ share_token: string }>(`/trips/${id}/share`, { method: "POST" }),
  unshare: (id: string) => api<void>(`/trips/${id}/share`, { method: "DELETE" }),
  shared: (token: string) => api<Trip>(`/shared/${token}`, { auth: false, cache: "no-store" }),
  weather: (id: string) => api<Weather>(`/trips/${id}/weather`),
  messages: (id: string) => api<Message[]>(`/trips/${id}/messages`),
  sendMessage: (id: string, content: string) =>
    api<{ user: Message; assistant: Message }>(`/trips/${id}/messages`, { method: "POST", body: { content } }),
};

export const assistantApi = {
  conversations: () => api<Conversation[]>("/assistant/conversations"),
  messages: (conversationId: string) => api<Message[]>(`/assistant/conversations/${conversationId}/messages`),
  /** Omit conversationId to start a new conversation; the reply says which one it landed in. */
  send: (content: string, conversationId?: string) =>
    api<{ user: Message; assistant: Message; conversation: Conversation }>("/assistant/messages", {
      method: "POST",
      body: { content, conversation_id: conversationId },
    }),
  remove: (conversationId: string) => api<void>(`/assistant/conversations/${conversationId}`, { method: "DELETE" }),
};

export const destinationsApi = {
  // Public catalogue: cached for an hour when called from Server Components.
  list: (p: { q?: string; region?: string; limit?: number } = {}) =>
    api<Page<Destination>>(`/destinations${qs(p)}`, { auth: false, next: { revalidate: 3600 } }),
  get: (slug: string) => api<DestinationDetail>(`/destinations/${slug}`, { auth: false, next: { revalidate: 3600 } }),
  saved: () => api<Destination[]>("/me/saved-destinations"),
  save: (slug: string) => api<void>(`/me/saved-destinations/${slug}`, { method: "PUT" }),
  unsave: (slug: string) => api<void>(`/me/saved-destinations/${slug}`, { method: "DELETE" }),
};
