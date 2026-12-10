import { useEffect, useState } from "react";
import { client } from "./config";
import { saveCsv } from "./adminData";

type SummaryTeam = {
  registration_id: string;
  team: string;
  members: number;
  present: number;
  cards: number;
};
type Summary = {
  members: number;
  present: number;
  cards: number;
  teams: SummaryTeam[];
};
function status(t: SummaryTeam) {
  return !t.present
    ? "Absent"
    : t.present === t.members
      ? "Checked in"
      : "Partially checked in";
}
export function EventDayOverview({
  open,
  busy,
  revision,
}: {
  open: (id: string) => void;
  busy: boolean;
  revision: number;
}) {
  const [term, setTerm] = useState(""),
    [filter, setFilter] = useState("All teams");
  const [summary, setSummary] = useState<Summary | null>(null),
    [failure, setFailure] = useState("");
  const [loading, setLoading] = useState(true),
    [attempt, retry] = useState(0);
  const [exporting, setExporting] = useState(""),
    [exportError, setExportError] = useState("");
  useEffect(() => {
    let alive = true;
    const abort = new AbortController();
    let timer: number;
    let pending = false;
    async function load() {
      if (document.hidden || pending) return;
      pending = true;
      const { data, error } = await client!
        .rpc("event_day", { operation: "overview", term })
        .abortSignal(abort.signal);
      pending = false;
      if (!alive) return;
      setLoading(false);
      if (error) {
        setFailure(
          error.message === "Check-in permission required"
            ? error.message
            : "Attendance could not be refreshed.",
        );
        setSummary(null);
      } else {
        setSummary(data as unknown as Summary);
        setFailure("");
      }
      timer = window.setTimeout(load, 15000);
    }
    setLoading(true);
    setFailure("");
    setSummary(null);
    function visibilityChanged() {
      window.clearTimeout(timer);
      if (!document.hidden) void load();
    }
    document.addEventListener("visibilitychange", visibilityChanged);
    timer = window.setTimeout(load, 180);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", visibilityChanged);
      abort.abort();
      window.clearTimeout(timer);
    };
  }, [term, attempt, revision]);
  async function download(op: string) {
    setExporting(op);
    setExportError("");
    try {
      const { data, error } = await client!.rpc("event_day", { operation: op });
      if (error) throw error;
      const attendance = op === "attendance_csv";
      const rows = data as unknown as [string, string, string, string | null][];
      saveCsv(
        [
          [
            "Registration ID",
            "Team",
            "Participant",
            attendance ? "Attendance" : "ID card",
            "Recorded at (UTC)",
          ],
          ...rows.map(([id, team, person, at]) => [
            id,
            team,
            person,
            attendance
              ? at
                ? "Checked in"
                : "Absent"
              : at
                ? "Collected"
                : "Not collected",
            at ? new Date(at).toISOString() : "",
          ]),
        ],
        attendance ? "byes-attendance.csv" : "byes-id-card-distribution.csv",
      );
    } catch {
      setExportError(
        "Export failed. Check your connection and staff access, then retry the export.",
      );
    } finally {
      setExporting("");
    }
  }
  const teams =
    summary?.teams.filter(
      (t) => filter === "All teams" || status(t) === filter,
    ) ?? [];
  return (
    <section aria-label="Attendance overview" className="attendance-overview">
      <h3>Attendance overview</h3>
      <label>
        Search teams or participants
        <input
          type="search"
          maxLength={160}
          value={term}
          onChange={(e) => setTerm(e.target.value)}
        />
      </label>
      <label>
        Team attendance
        <select
          aria-label="Team attendance"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          {["All teams", "Checked in", "Absent", "Partially checked in"].map(
            (f) => (
              <option key={f}>{f}</option>
            ),
          )}
        </select>
      </label>
      {loading && <p role="status">Loading attendance…</p>}
      {failure && (
        <p role="alert">
          {failure}{" "}
          <button onClick={() => retry((n) => n + 1)}>Retry overview</button>
        </p>
      )}
      {summary && (
        <>
          <p>All confirmed participants · Updates every 15 seconds</p>
          <dl className="attendance-counts">
            {[
              [summary.present, "Checked in"],
              [summary.members - summary.present, "Absent"],
              [summary.cards, "Cards issued"],
            ].map(([value, label]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          {teams.length === 0 && <p>No matching teams.</p>}
          <ul>
            {teams.map((t) => (
              <li key={t.registration_id}>
                <button disabled={busy} onClick={() => open(t.registration_id)}>
                  {t.team} · {t.registration_id}
                </button>
                <span>
                  {status(t)} · {t.present}/{t.members} present
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="action-strip">
        {[
          ["attendance_csv", "Attendance CSV"],
          ["cards_csv", "ID card distribution CSV"],
        ].map(([op, label]) => (
          <button key={op} disabled={!!exporting} onClick={() => download(op)}>
            {exporting === op ? "Preparing export…" : label}
          </button>
        ))}
      </div>
      {exportError && <p role="alert">{exportError}</p>}
    </section>
  );
}
