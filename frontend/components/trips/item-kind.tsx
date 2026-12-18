import {
  IconBed, IconBuildingMonument, IconBus, IconNote, IconTicket, IconToolsKitchen2, type Icon,
} from "@tabler/icons-react";
import type { ItemKind } from "@/lib/api/types";

export const KIND: Record<ItemKind, { label: string; icon: Icon }> = {
  attraction: { label: "Sight", icon: IconBuildingMonument },
  restaurant: { label: "Food", icon: IconToolsKitchen2 },
  activity: { label: "Activity", icon: IconTicket },
  transport: { label: "Transport", icon: IconBus },
  lodging: { label: "Stay", icon: IconBed },
  note: { label: "Note", icon: IconNote },
};
