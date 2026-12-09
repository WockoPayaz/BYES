import { useEffect, useState } from "react";
import { CheckIn } from "./CheckIn";
import { Communications } from "./Communications";
import { AdminDetail } from "./AdminDetail";
import { RetryPurgeFiles } from "./TestPurge";
import { ClaimControl, MyClaimedTeams, useTeamContacts } from "./TeamClaims";
import { FinanceWorkspace, BankSettings } from "./Finance";
import { StaffRoles } from "./StaffRoles";
import { EditionSettings } from "./EditionSettings";
import {
  date,
  downloadCsv,
  read,
  roles,
  type Page,
  type Role,
  type State,
  type Summary,
  type ExportRow,
} from "./adminData";
import { states } from "./registration";
import "./admin.css";

const defaults = {
  q: "",
  state: "",
  size: "",
  pricing: "",
  from: "",
  until: "",
  sort: "newest",
  page: 0,
  queue: false,
};
export function AdminDashboard({
  assigned,
  userId,
}: {
  assigned: Role[];
  userId: string;
}) {
  const admin = assigned.includes("super_admin"),
    review = admin || assigned.includes("registration_officer");
  const management = review || assigned.includes("finance_officer");
  const canCheck = assigned.includes("check_in_officer");
  const [selected, setTab] = useState("applications");
  const tab = !management && canCheck ? "check-in" : selected === "check-in" && !canCheck ? "applications" : selected;
  const [id, setId] = useState("");
  const [filters, setFilters] = useState(defaults);
  const [page, setPage] = useState<Page | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [attempt, reload] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [exporting, setExporting] = useState(false);
  const claims = useTeamContacts(page?.rows.map(r => r.id) ?? [], false, management && (tab === "applications" || tab === "queue") && !id);
  useEffect(() => {
    if (
      !management || tab === "check-in" || tab === "claimed" ||
      tab === "staff" ||
      tab === "edition" ||
      tab === "communications" ||
      tab === "bank" ||
      tab === "finance" ||
      id
    )
      return;
    let active = true;
    setSummary(null);
    read<Summary>("summary")
      .then((s) => {
        if (active) setSummary(s);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [management, tab, id, attempt]);
  useEffect(() => {
    if (
      !management || tab === "check-in" || tab === "claimed" ||
      tab === "staff" ||
      tab === "edition" ||
      tab === "communications" ||
      tab === "bank" ||
      tab === "finance" ||
      id
    )
      return;
    let active = true;
    setPage(null);
    setError("");
    const timer = setTimeout(() => {
      read<Page>("list", filters)
        .then((p) => {
          if (active) setPage(p);
        })
        .catch((e) => {
          if (active) setError(e.message);
        });
    }, 120);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [management, tab, id, filters, attempt]);
  function filter(k: keyof typeof defaults, v: string) {
    setFilters((f) => ({ ...f, [k]: v, page: 0 }));
  }
  function navigate(next: string) {
    setId("");
    setTab(next);
    setError("");
    setNotice("");
    setFilters({ ...defaults, queue: next === "queue" });
  }
  if (!management && !canCheck)
    return (
      <p>
        Staff authorization verified. You are signed in as{" "}
        {assigned.map((r) => roles[r]).join(", ")}.
      </p>
    );
  return (
    <div className="admin-workspace">
      <nav aria-label="Administration">
        {[
          ...(management ? [["applications", "Applications"], ["claimed", "My claimed teams"]] : []),
          ...(canCheck ? [["check-in","Check-in"]] : []),
          ...(admin || assigned.includes("finance_officer")
            ? [["finance", "Finance"]]
            : []),
          ...(review ? [["queue", "Review queue"]] : []),
          ...(admin
            ? [
                ["staff", "Staff roles"],
                ["edition", "Edition settings"],
                ["bank", "Bank account"],
                ["communications", "Communications"],
              ]
            : []),
        ].map(([key, label]) => (
          <button
            key={key}
            aria-current={tab === key ? "page" : undefined}
            onClick={() => navigate(key)}
          >
            {label}
          </button>
        ))}
      </nav>
      {tab === "check-in" && canCheck ? <CheckIn /> : tab === "communications" ? (
        <Communications />
      ) : tab === "claimed" ? (
        <MyClaimedTeams userId={userId} admin={admin} />
      ) : tab === "finance" ? (
        <FinanceWorkspace admin={admin} userId={userId} />
      ) : tab === "bank" ? (
        <BankSettings />
      ) : tab === "edition" ? (
        <EditionSettings />
      ) : tab === "staff" ? (
        <StaffRoles userId={userId} />
      ) : id ? (
        <AdminDetail
          key={id}
          id={id}
          superAdmin={admin}
          userId={userId}
          back={() => setId("")}
          finished={(s) => {
            setId("");
            setNotice(s);
          }}
        />
      ) : (
        <>
          {notice && <p role="status">{notice}</p>}
          {admin && tab === "applications" && <RetryPurgeFiles />}
          {error && (
            <p role="alert">
              {error}{" "}
              <button onClick={() => { reload((n) => n + 1); claims.refresh(); }}>
                Refresh dashboard
              </button>
            </p>
          )}
          {summary && (
            <section aria-label="Edition overview" className="admin-overview">
              <div className="metrics">
                {Object.entries({
                  [review ? "Applications" : "Finance-stage applications"]:
                    summary.applications,
                  Participants: summary.participants,
                  ...(review
                    ? { "Pending reviews": summary.pending }
                    : {
                        "Awaiting payment":
                          summary.statuses?.awaiting_payment || 0,
                      }),
                  "Confirmed seats": summary.confirmed,
                  "Reserved seats": summary.reserved,
                  "Available seats": summary.available,
                }).map(([k, v]) => (
                  <div key={k}>
                    <span>{k}</span>
                    <strong>{v}</strong>
                  </div>
                ))}
              </div>
              <details>
                <summary>Status and pricing breakdown</summary>
                <div className="breakdown">
                  {Object.entries(states).map(([key, [label]]) => (
                    <span key={key}>
                      {label} <b>{summary.statuses?.[key as State] || 0}</b>
                    </span>
                  ))}
                  <span>
                    Early bird <b>{summary.early}</b>
                  </span>
                  <span>
                    Regular <b>{summary.regular}</b>
                  </span>
                </div>
              </details>
            </section>
          )}
          <div className="case-heading">
            <h2>
              {tab === "queue" ? "Eligibility review queue" : "Applications"}
            </h2>
            <div className="action-strip">
              <button className="quiet" onClick={() => reload((n) => n + 1)}>
                Refresh
              </button>
              <button
                className="quiet"
                disabled={!page?.total || exporting}
                onClick={async () => {
                  setExporting(true);
                  try {
                    downloadCsv(
                      (await read<{ rows: ExportRow[] }>("export", filters))
                        .rows,
                    );
                  } catch {
                    setError(
                      "Could not export this selection. Refresh to retry.",
                    );
                  } finally {
                    setExporting(false);
                  }
                }}
              >
                Export CSV
              </button>
            </div>
          </div>
          <div className="filter-grid">
            <label className="search">
              Search applications
              <input
                type="search"
                placeholder={
                  review
                    ? "Team, application ID or leader"
                    : "Team or application ID"
                }
                value={filters.q}
                onChange={(e) => filter("q", e.target.value)}
              />
            </label>
            <label>
              Status
              <select
                value={filters.state}
                onChange={(e) => filter("state", e.target.value)}
              >
                <option value="">All statuses</option>
                {Object.entries(states)
                  .filter(
                    ([s]) =>
                      tab !== "queue" ||
                      ["submitted", "under_review"].includes(s),
                  )
                  .map(([s, [label]]) => (
                    <option key={s} value={s}>
                      {label}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Team size
              <select
                value={filters.size}
                onChange={(e) => filter("size", e.target.value)}
              >
                <option value="">All sizes</option>
                {[3, 4, 5].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <label>
              Pricing
              <select
                value={filters.pricing}
                onChange={(e) => filter("pricing", e.target.value)}
              >
                <option value="">All prices</option>
                <option value="early">Early bird</option>
                <option value="regular">Regular</option>
              </select>
            </label>
            <label>
              Submitted from
              <input
                type="date"
                max={filters.until}
                value={filters.from}
                onChange={(e) => filter("from", e.target.value)}
              />
            </label>
            <label>
              Submitted through
              <input
                type="date"
                min={filters.from}
                value={filters.until}
                onChange={(e) => filter("until", e.target.value)}
              />
            </label>
            <label>
              Sort
              <select
                value={filters.sort}
                disabled={tab === "queue"}
                onChange={(e) => filter("sort", e.target.value)}
              >
                <option value="oldest">Oldest first</option>
                <option value="newest">Newest first</option>
                <option value="name">Team name</option>
              </select>
            </label>
            <button
              className="quiet"
              onClick={() =>
                setFilters({ ...defaults, queue: tab === "queue" })
              }
            >
              Clear filters
            </button>
          </div>
          {!page ? (
            !error && <p role="status">Loading applications…</p>
          ) : (
            <>
              {claims.error && <p role="alert">{claims.error} <button className="quiet" onClick={claims.refresh}>Refresh assignments</button></p>}
              <div className="table-scroll">
                <table>
                  <caption>{page.total} matching applications</caption>
                  <thead>
                    <tr>
                      {[
                        "Team / ID",
                        "Status",
                        "Participants",
                        "Submitted · PKT",
                        "Pricing",
                        "Communication owner",
                      ].map((t) => (
                        <th scope="col" key={t}>
                          {t}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {page.rows.map((r) => (
                      <tr key={r.id}>
                        <th scope="row">
                          <button
                            className="case-link"
                            onClick={() => setId(r.id)}
                          >
                            {r.name || "Unnamed team"}
                          </button>
                          <button
                            className="queue-action"
                            onClick={() => setId(r.id)}
                          >
                            View Application
                          </button>
                          <small>
                            {r.code || "Draft"}
                            {r.leader && " · " + r.leader}
                          </small>
                        </th>
                        <td>{states[r.state][0]}</td>
                        <td>{r.size}</td>
                        <td>{date(r.submitted_at)}</td>
                        <td>
                          {r.pricing === "early"
                            ? "Early bird"
                            : r.pricing === "regular"
                              ? "Regular"
                              : "—"}
                        </td>
                        <td>{claims.rows.find(c=>c.team===r.id) ? <ClaimControl row={claims.rows.find(c=>c.team===r.id)!} userId={userId} admin={admin} onChange={claims.refresh}/> : claims.loading ? "Loading…" : "Unavailable"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!page.rows.length && (
                <p>No applications match this selection.</p>
              )}
              <div className="pagination">
                <button
                  disabled={filters.page === 0}
                  onClick={() =>
                    setFilters((f) => ({ ...f, page: f.page - 1 }))
                  }
                >
                  Previous
                </button>
                <span>
                  Page {filters.page + 1} of{" "}
                  {Math.max(1, Math.ceil(page.total / 20))}
                </span>
                <button
                  disabled={(filters.page + 1) * 20 >= page.total}
                  onClick={() =>
                    setFilters((f) => ({ ...f, page: f.page + 1 }))
                  }
                >
                  Next
                </button>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
