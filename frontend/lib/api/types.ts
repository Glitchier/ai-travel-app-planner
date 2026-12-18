// Mirrors backend Pydantic schemas.
export type TravelStyle = "budget" | "balanced" | "comfort" | "luxury";
export type Pace = "relaxed" | "moderate" | "packed";
export type TripStatus = "draft" | "generating" | "ready" | "failed";
export type ItemKind = "attraction" | "restaurant" | "activity" | "transport" | "lodging" | "note";

export type Page<T> = { items: T[]; total: number };

export type Preferences = {
  travel_style?: TravelStyle;
  pace?: Pace;
  dietary?: string[];
  accessibility?: string;
  home_city?: string;
  currency?: string;
};

export type Profile = {
  id: string;
  email: string | null;
  display_name: string | null;
  avatar_url: string | null;
  preferences: Preferences;
  onboarded: boolean;
  created_at: string;
  is_demo: boolean; // shared demo login: account deletion is hidden (and refused by the API)
};

export type TripCreate = {
  destination: string;
  origin?: string | null;
  start_date: string;
  end_date: string;
  travelers: number;
  budget_amount?: number | null;
  currency: string;
  travel_style: TravelStyle;
  pace: Pace;
  accommodation?: string | null;
  transport?: string | null;
  special_requirements?: string | null;
  round_trip?: boolean;
};

export type RoadmapLeg = {
  from_place: string;
  to_place: string;
  mode: string;
  duration: string;
  est_cost: number | null;
  notes: string | null;
};
export type RoadmapDay = { day_number: number; title: string; base: string; highlights: string[] };
export type Roadmap = { summary: string; outbound: RoadmapLeg | null; days: RoadmapDay[]; return_leg: RoadmapLeg | null };

export type TripSummary = {
  id: string;
  title: string;
  destination: string;
  start_date: string;
  end_date: string;
  travelers: number;
  status: TripStatus;
  cover_image: string | null;
  created_at: string;
};

export type Item = {
  id: string;
  position: number;
  kind: ItemKind;
  title: string;
  description: string | null;
  start_time: string | null;
  end_time: string | null;
  location_name: string | null;
  lat: number | null;
  lng: number | null;
  est_cost: number | null;
  notes: string | null;
};

export type ItemInput = Pick<Item, "kind" | "title"> &
  Partial<Pick<Item, "description" | "start_time" | "end_time" | "location_name" | "est_cost" | "notes">>;

export type Day = { id: string; day_number: number; date: string; title: string; summary: string | null; items: Item[] };

export type PackingBag = "carry_on" | "checked" | "wear";
// Optional fields are missing on lists generated before they existed.
export type PackingItem = {
  name: string;
  quantity: number;
  unit?: string | null;
  per_person?: boolean | null;
  essential?: boolean | null;
  bag?: PackingBag | null;
  note?: string | null;
};
export type PackingGroup = { category: string; items: (PackingItem | string)[] }; // string items: before quantities

export type Budget = {
  accommodation: number;
  transport: number;
  food: number;
  activities: number;
  other: number;
  total: number;
  currency: string;
  notes?: string | null;
};

export type Trip = TripSummary &
  TripCreate & {
    summary: string | null;
    budget_breakdown: Budget | null;
    tips: string[] | null;
    packing_list: PackingGroup[] | string[] | null; // string[] on trips generated before categories
    dest_lat: number | null;
    dest_lng: number | null;
    share_token: string | null;
    error_code: string | null;
    round_trip: boolean;
    roadmap: Roadmap | null;
    days: Day[];
  };

export type Conversation = { id: string; title: string; updated_at: string };
export type Message = { id: string; role: "user" | "assistant"; content: string; created_at: string };

export type Highlight = { name: string; kind: string; description: string };
export type Destination = {
  slug: string;
  name: string;
  country: string;
  region: string;
  tagline: string;
  image: string;
  image_credit: { author: string; license: string; source: string; caption: string };
  best_months: number[];
  tags: string[];
  lat: number;
  lng: number;
};
export type DestinationDetail = Destination & {
  description: string;
  highlights: Highlight[];
  tips: string[];
  typical_daily_cost: { budget: number; mid: number; luxury: number; currency: string };
};

export type Weather = {
  available: boolean;
  reason?: string;
  days?: { date: string; t_min: number; t_max: number; precip_mm: number; code: number }[];
};
