import { differenceInCalendarDays, format, parseISO } from "date-fns";

export const fmtDate = (iso: string, pattern = "d MMM yyyy") => format(parseISO(iso), pattern);

export function fmtRange(start: string, end: string) {
  const s = parseISO(start);
  const e = parseISO(end);
  const sameYear = s.getFullYear() === e.getFullYear();
  return `${format(s, sameYear ? "d MMM" : "d MMM yyyy")} – ${format(e, "d MMM yyyy")}`;
}

export const tripLength = (start: string, end: string) => differenceInCalendarDays(parseISO(end), parseISO(start)) + 1;

export function fmtMoney(amount: number | null | undefined, currency = "USD") {
  if (amount == null) return "—";
  return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
}

export const fmtTime = (t: string | null) => (t ? t.slice(0, 5) : "");

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const monthNames = (ms: number[]) => [...ms].sort((a, b) => a - b).map((m) => MONTHS[m - 1]).join(", ");
