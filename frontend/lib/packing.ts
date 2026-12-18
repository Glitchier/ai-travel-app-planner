import type { PackingGroup, PackingItem } from "./api/types.ts";

export type PackItem = Partial<PackingItem> & { name: string };
export type PackGroup = { category: string; items: PackItem[] };

// Keyword buckets for lists generated before the AI returned categories; first match wins.
const BUCKETS: [string, RegExp][] = [
  ["Electronics", /\b(power ?banks?|charger|batter(y|ies)|headlamp|torch|flashlight|camera|adapter|phone|cable|e-?reader)\b/i],
  ["Health & medical", /\b(medic\w*|first[- ]aid|diamox|pills?|tablets?|bandage|sanitizer|masks?|insect|repellent|prescription)\b/i],
  ["Toiletries & skincare", /\b(sunscreen|spf|lip ?balm|moisturi[sz]er|toothbrush|toothpaste|soap|towel|lotion|toiletr\w*|wet wipes)\b/i],
  ["Documents & money", /\b(passport|permits?|id|tickets?|cash|cards?|insurance|visa|documents?|wallet)\b/i],
  ["Clothing & footwear", /\b(jacket|coat|socks?|gloves?|thermals?|innerwear|shirts?|t-shirts?|trousers|pants|boots|shoes|sandals|hats?|caps?|scarf|fleece|woolen|woollen|beanie|sweater|layers?|raincoat|poncho)\b/i],
];
const bucket = (item: string) => BUCKETS.find(([, re]) => re.test(item))?.[0] ?? "Gear & accessories";

/** Normalise any stored packing list into categories of {name, quantity?}; empty groups are dropped. */
export function packingGroups(list: PackingGroup[] | string[] | null | undefined): PackGroup[] {
  if (!list?.length) return [];
  if (typeof list[0] === "string") {
    const groups = new Map<string, PackItem[]>();
    for (const name of list as string[]) groups.set(bucket(name), [...(groups.get(bucket(name)) ?? []), { name }]);
    // Keep a stable, sensible category order.
    const order = [...BUCKETS.map(([c]) => c).reverse(), "Gear & accessories"];
    return [...groups].sort(([a], [b]) => order.indexOf(a) - order.indexOf(b)).map(([category, items]) => ({ category, items }));
  }
  return (list as PackingGroup[])
    .map((g) => ({ category: g.category, items: g.items.map((i) => (typeof i === "string" ? { name: i } : i)) }))
    .filter((g) => g.items.length);
}

/** "1 piece", "4 pairs", "2 boxes"; null when the list predates quantities. */
export function fmtQuantity({ quantity, unit }: PackItem): string | null {
  if (quantity == null) return null;
  if (!unit) return String(quantity);
  const plural = quantity === 1 || /s$/i.test(unit) ? unit : /(x|ch|sh)$/i.test(unit) ? `${unit}es` : `${unit}s`;
  return `${quantity} ${plural}`;
}
