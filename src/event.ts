interface Summit {
  name: string;
  shortName: string;
  year: number;
  team: { min: number; max: number; leaderIncluded: boolean };
  maxAge: number;
  currency: string;
  fees: { early: number; regular: number };
  deadlines: { early: string; close: string };
  // An explicit ISO instant can supersede the inclusive local calendar date.
  cutoffOverrides: { early: string | null; close: string | null };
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
  maxAge: 25,
  currency: "PKR",
  fees: { early: 2500, regular: 3000 },
  deadlines: { early: "2026-12-13", close: "2026-12-18" },
  cutoffOverrides: { early: null, close: null },
  capacity: 200,
  instagram: "balochistanyes",
  timeZone: "Asia/Karachi",
  venue: null,
  eventDates: "22–23 December 2026",
};

const info = window.byesEdition;
export const available = info?.available ?? import.meta.env.DEV;
if (info) {
  const day = (instant: string) =>
    new Date(Date.parse(instant) + 18000000 - 1).toISOString().slice(0, 10);
  Object.assign(summit, {
    capacity: info.capacity,
    maxAge: info.age,
    team: { ...summit.team, min: info.min, max: info.max },
    fees: { early: info.early, regular: info.regular },
    deadlines: { early: day(info.earlyEnd), close: day(info.close) },
    cutoffOverrides: { early: info.earlyEnd, close: info.close },
  });
}
export const teamSize = `${summit.team.min}–${summit.team.max}`;
export const observerFee = 2000;
export const observerUrl = "/registration/?type=observer";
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

function endOfRegistrationDay(kind: keyof Summit["deadlines"]) {
  const override = summit.cutoffOverrides[kind];
  if (override) return Date.parse(override);
  const followingDay =
    Date.parse(summit.deadlines[kind] + "T00:00:00Z") + 86_400_000;
  const offset = new Intl.DateTimeFormat("en-GB", {
    timeZone: summit.timeZone,
    timeZoneName: "longOffset",
  })
    .formatToParts(followingDay)
    .find((part) => part.type === "timeZoneName")!.value;
  return Date.parse(
    new Date(followingDay).toISOString().slice(0, 10) +
      "T00:00:00" +
      (offset.slice(3) || "Z"),
  );
}
export const cutoffs = {
  early: endOfRegistrationDay("early"),
  close: endOfRegistrationDay("close"),
};
export function registrationPhase(now: number) {
  return now >= cutoffs.close
    ? "closed"
    : now >= cutoffs.early
      ? "regular"
      : "early";
}
