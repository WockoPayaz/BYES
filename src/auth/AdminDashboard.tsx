import { Academics } from "./Academics";
import { useEffect, useState } from "react";
import { CheckIn } from "./CheckIn";
import { Observers } from "./Observers";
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
  const academics = admin || assigned.includes("academics_manager");
  const [selected, setTab] = useState("applications");
  const [id, setId] = useState("");
  const [filters, setFilters] = useState(defaults);
  const [page, setPage] = useState<Page | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [attempt, reload] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [exporting, setExporting] = useState(false);
  const [cardsBusy, setCardsBusy] = useState(false);
  const [cardStatus, setCardStatus] = useState("");
  async function exportPeople(certificates: boolean) {
    setCardsBusy(true);
    setCardStatus("Loading all confirmed participants…");
    try {
      const { exportFronts } = await import("./cards.js");
      setCardStatus(await exportFronts(setCardStatus, certificates));
    } catch (err) {
      setCardStatus(err instanceof Error ? err.message : "Export failed. Please retry.");
    } finally {
      setCardsBusy(false);
    }
  }
  const [moreFilters, setMoreFilters] = useState(false);
  const activeFilters = [filters.size, filters.pricing, filters.from, filters.until].filter(Boolean).length;
  const tabs = [
    ...(academics ? [["academics","Study resources"],["itinerary","Itinerary"]] : []),
    ...(management ? [["applications", "Applications"], ["observers", "Observers"], ["claimed", "My claimed teams"]] : []),
    ...(canCheck ? [["check-in", "Check-in"]] : []),
    ...(admin || assigned.includes("finance_officer") ? [["finance", "Finance"]] : []),
    ...(review ? [["queue", "Review queue"]] : []),
    ...(admin ? [["staff", "Staff roles"], ["edition", "Edition settings"], ["bank", "Bank account"], ["communications", "Communications"]] : []),
  ];
  const tab = tabs.some(([key]) => key === selected) ? selected : tabs[0]?.[0];
  function openCase(team: string) { setId(team); window.scrollTo({top:0, behavior:"instant"}); }
  const claims = useTeamContacts(page?.rows.map(r => r.id) ?? [], false, management && (tab === "applications" || tab === "queue") && !id);
  useEffect(() => {
    if (
      !management || !["applications", "queue"].includes(tab) ||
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
      !management || !["applications", "queue"].includes(tab) ||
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
    setMoreFilters(false);
    window.scrollTo({top:0, behavior:"instant"});
  }
  if (!management && !canCheck && !academics)
    return (
      <p>
        Staff authorization verified. You are signed in as{" "}
        {assigned.map((r) => roles[r]).join(", ")}.
      </p>
    );
  return (
    <div className="admin-workspace">
      <div className="admin-mobile-nav">
        <label>Dashboard section
          <select value={tab} onChange={e=>navigate(e.target.value)}>
            {tabs.map(([key,label])=><option key={key} value={key}>{label}</option>)}
          </select>
        </label>
      </div>
      <nav aria-label="Administration">
        {tabs.map(([key, label]) => (
          <button key={key} aria-current={tab === key ? "page" : undefined} onClick={() => navigate(key)}>
            {label}
          </button>
        ))}
      </nav>
      {academics && (tab === "academics" || tab === "itinerary") ? <Academics key={tab} itinerary={tab === "itinerary"} /> : tab === "check-in" && canCheck ? <CheckIn /> : tab === "communications" ? (
        <Communications />
      ) : tab === "observers" && management ? (
        <Observers admin={admin} organizer={review} finance={admin || assigned.includes("finance_officer")} />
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
          canReview={review}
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
                  ["Applications"]:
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
              {admin && tab === "applications" && (
                <>
                  <button className="primary" disabled={cardsBusy} onClick={() => exportPeople(false)}>
                    Export all confirmed card fronts (PNG ZIP)
                  </button>
                  <button className="quiet" disabled={cardsBusy} onClick={() => exportPeople(true)}>
                    Export all confirmed participant certificates (PDF ZIP)
                  </button>
                </>
              )}
            </div>
          </div>
          {admin && tab === "applications" && cardStatus && <p role="status">{cardStatus}</p>}
          <div className="filter-grid application-filters">
            <label className="search">
              Search applications
              <input
                type="search"
                placeholder={
                  "Team, application ID or leader"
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
            <button type="button" className="mobile-filter-toggle" aria-expanded={moreFilters} aria-controls="advanced-application-filters" onClick={()=>setMoreFilters(v=>!v)}>{moreFilters ? "Fewer filters" : "More filters"}{activeFilters ? " ("+activeFilters+")" : ""}</button>
            <div id="advanced-application-filters" className={"advanced-filters"+(moreFilters?" is-open":"")}>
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
            </div>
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
              className="quiet clear-filters"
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
              <div className="table-scroll mobile-cases">
                <table role="table">
                  <caption>{page.total} matching applications</caption>
                  <thead role="rowgroup">
                    <tr role="row">
                      {[
                        "Team / ID",
                        "Status",
                        "Participants",
                        "Submitted · PKT",
                        "Pricing",
                        "Communication owner",
                      ].map((t) => (
                        <th scope="col" role="columnheader" key={t}>
                          {t}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody role="rowgroup">
                    {page.rows.map((r) => (
                      <tr key={r.id} role="row">
                        <th scope="row" role="rowheader">
                          <button
                            className="case-link"
                            onClick={() => openCase(r.id)}
                          >
                            {r.name || "Unnamed team"}
                          </button>
                          <button
                            className="queue-action"
                            onClick={() => openCase(r.id)}
                          >
                            View Application
                          </button>
                          <small>
                            {r.code || "Draft"}{r.attempt_number && " · " + (r.historical ? "Previous" : "Current") + " application · Attempt " + r.attempt_number}
                            {r.leader && " · " + r.leader}
                          </small>
                        </th>
                        <td role="cell" className="case-status"><span className="mobile-cell-label" aria-hidden="true">Status</span><span className="case-status-value">{states[r.state][0]}</span></td>
                        <td role="cell"><span className="mobile-cell-label" aria-hidden="true">Participants</span>{r.size}</td>
                        <td role="cell"><span className="mobile-cell-label" aria-hidden="true">Submitted · PKT</span>{date(r.submitted_at)}</td>
                        <td role="cell"><span className="mobile-cell-label" aria-hidden="true">Pricing</span>
                          {r.pricing === "early"
                            ? "Early bird"
                            : r.pricing === "regular"
                              ? "Regular"
                              : "—"}
                        </td>
                        <td role="cell" className="case-owner"><span className="mobile-cell-label" aria-hidden="true">Communication owner</span>{claims.rows.find(c=>c.team===r.id) ? <ClaimControl row={claims.rows.find(c=>c.team===r.id)!} userId={userId} admin={admin} onChange={claims.refresh}/> : claims.loading ? "Loading…" : "Unavailable"}</td>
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
