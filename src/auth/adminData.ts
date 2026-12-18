import { client } from "./config";
import type { Enums, Json } from "./database.types";
import type { states } from "./registration";

export type Role = Enums<"staff_role">;
export type State = keyof typeof states;
export type CaseRow = {
  id: string;
  code: string | null;
  attempt_number?: number;
  historical?: boolean;
  name: string;
  leader: string | null;
  state: State;
  size: number;
  submitted_at: string | null;
  pricing: string | null;
};
export type Summary = {
  applications: number;
  participants: number;
  confirmed: number;
  reserved: number;
  available: number;
  pending: number;
  early: number;
  regular: number;
  statuses: Partial<Record<State, number>> | null;
};
export type Page = { total: number; rows: CaseRow[] };
export type Review = {
  round: number;
  decision: string;
  reason: string;
  decided_at: string;
  reviewer: string;
};
export type Person = {
  id: string;
  name: string | null;
  leader: boolean;
  dob: string | null;
  age: number | null;
  kind: string | null;
  institution: string | null;
  grade: string | null;
  enrollment: string | null;
  contact: string | null;
  history: Review[];
};
export type Detail = CaseRow & {
  min_team: number;
  max_team: number;
  rate: number;
  net: number | null;
  version: string;
  leader_email?: string | null;
  leader_phone?: string | null;
  independent: boolean;
  needs_approval?: boolean;
  waitlist: boolean;
  round: number;
  total_pkr: number | null;
  reserved: number;
  members: Person[];
};
export const roles: Record<Role, string> = {
  super_admin: "Super Admin",
  registration_officer: "Registration Officer",
  finance_officer: "Finance Officer",
  academics_manager: "Academics Manager",
  content_manager: "Content Manager",
  check_in_officer: "Check-in Officer",
  event_staff: "Event Staff",
};
export const date = (v: string | null) =>
  v
    ? new Intl.DateTimeFormat("en-GB", {
        dateStyle: "medium",
        timeZone: "Asia/Karachi",
      }).format(new Date(v))
    : "—";
export async function read<T>(
  operation: string,
  params: Json = {},
): Promise<T> {
  const { data, error } = await client!.rpc("admin_read", {
    operation,
    params,
  });
  if (error)
    throw Error(
      "Access or connection changed. Refresh to load the current records.",
    );
  return data as T;
}
export type ExportRow = Pick<
  CaseRow,
  "code" | "name" | "state" | "size" | "submitted_at" | "pricing"
>;
export function downloadCsv(rows: ExportRow[]) {
  const lines = [
    [
      "Application ID",
      "Team",
      "Status",
      "Participants",
      "Submitted",
      "Pricing",
    ],
    ...rows.map((r) => [
      r.code,
      r.name,
      r.state,
      r.size,
      r.submitted_at,
      r.pricing,
    ]),
  ];
  saveCsv(lines,"byes-applications.csv");
}
export function saveCsv(lines: unknown[][], filename: string) {
  const cell = (v: unknown) => {
    const text = String(v ?? "");
    return (
      '"' +
      (/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/u.test(text) ? "'" : "") +
      text.replaceAll('"', '""') +
      '"'
    );
  };
  const url = URL.createObjectURL(
    new Blob(
      ["\uFEFF" + lines.map((r) => r.map(cell).join(",")).join("\r\n")],
      { type: "text/csv;charset=utf-8" },
    ),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
