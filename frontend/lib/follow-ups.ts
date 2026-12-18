/** Split the assistant's trailing "Follow-ups:" block (lines starting with "> ") off the answer. */
export function splitFollowUps(text: string): { body: string; followUps: string[] } {
  const m = text.match(/(?:^|\n)\s*\**follow-ups:?\**\s*\n((?:\s*>.*\n?)+)\s*$/i);
  if (!m) return { body: text, followUps: [] };
  const followUps = m[1]
    .split("\n")
    .map((l) => l.replace(/^\s*>\s?/, "").trim())
    .filter(Boolean)
    .slice(0, 3);
  return { body: text.slice(0, m.index).trimEnd(), followUps };
}
