interface Summit {
  name: string;
  shortName: string;
  year: number;
  team: { min: number; max: number; leaderIncluded: boolean };
  maxAge: number;
  currency: string;
  fees: { early: number; regular: number };
  deadlines: { early: string; close: string };
  capacity: number;
  instagram: string;
  timeZone: string;
  venue: string | null;
  eventDates: string | null;
}

export const titleLines = [
  "Balochistan Youth",
  "Entrepreneurship Summit",
] as const;

export const summit: Summit = {
  name: titleLines.join(" "),
  shortName: "BYES",
  year: 2026,
  team: { min: 3, max: 5, leaderIncluded: true },
  maxAge: 19,
  currency: "PKR",
  fees: { early: 2500, regular: 3000 },
  deadlines: { early: "2026-12-15", close: "2026-12-17" },
  capacity: 250,
  instagram: "balochistanyes",
  timeZone: "Asia/Karachi",
  venue: null,
  eventDates: null,
};

export const teamSize = `${summit.team.min}–${summit.team.max}`;
export const price = (amount: number) =>
  `${summit.currency} ${amount.toLocaleString("en-GB")}`;
export function dateLabel(iso: string, year = true) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    ...(year && { year: "numeric" }),
    timeZone: summit.timeZone,
  }).format(new Date(iso + "T12:00:00Z"));
}
