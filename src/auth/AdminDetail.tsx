import { useEffect, useState } from "react";
import { client } from "./config";
import { proofRequest, states } from "./registration";
import { date, read, type Detail } from "./adminData";
import { price } from "../event";
import { TeamClaimDetail } from "./TeamClaims";
import { PurgeTestRegistration } from "./TestPurge";

type Action = { op: string; label: string; member?: string; name?: string };
const outcomes: Record<string, string> = {
  approved: "Approved",
  correction: "Correction requested",
  ineligible: "Ineligible",
};

function Preview({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [angle, rotate] = useState(0);
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    if (!open) return;
    let active = true,
      object = "";
    const close = () => setOpen(false);
    const timer = window.setTimeout(close, 60_000);
    const hide = () => {
      if (document.hidden) close();
    };
    document.addEventListener("visibilitychange", hide);
    proofRequest("review-preview", id, 0)
      .then((blob) => {
        if (active) {
          object = URL.createObjectURL(blob as Blob);
          setUrl(object);
        }
      })
      .catch(() => {
        if (active) {
          setError("Preview unavailable. Refresh your session and try again.");
          close();
        }
      });
    return () => {
      active = false;
      URL.revokeObjectURL(object);
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", hide);
      setUrl("");
    };
  }, [open, id]);
  return (
    <div>
      <button
        className="primary"
        onClick={() => {
          setError("");
          rotate(0);
          setZoom(1);
          setOpen(!open);
        }}
      >
        {open ? "Close preview" : "Preview document"}
      </button>
      {error && <p role="alert">{error}</p>}
      {open &&
        (url ? (
          <>
            <div className="preview-tools">
              <button
                onClick={() => setZoom(Math.max(1, zoom - 0.5))}
                disabled={zoom <= 1}
              >
                Zoom out
              </button>
              <span>{Math.round(zoom * 100)}%</span>
              <button
                onClick={() => setZoom(Math.min(3, zoom + 0.5))}
                disabled={zoom >= 3}
              >
                Zoom in
              </button>
              <button onClick={() => rotate((angle + 90) % 360)}>
                Rotate 90°
              </button>
            </div>
            <div
              className="review-image"
              tabIndex={0}
              aria-label="Scrollable identity document"
            >
              <div
                style={{
                  width: zoom * 100 + "%",
                  aspectRatio: "1",
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <img
                  src={url}
                  alt="Private eligibility evidence"
                  style={{ transform: "rotate(" + angle + "deg)" }}
                />
              </div>
            </div>
          </>
        ) : (
          <p role="status">Opening private document…</p>
        ))}
    </div>
  );
}

export function AdminDetail({
  id,
  superAdmin,
  canReview,
  userId,
  back,
  finished,
}: {
  id: string;
  superAdmin: boolean;
  canReview: boolean;
  userId: string;
  back: () => void;
  finished: (s: string) => void;
}) {
  const [feedback, setFeedback] = useState("");
  const [item, setItem] = useState<Detail | null>(null);
  const [attempt, reload] = useState(0);
  const [error, setError] = useState("");
  const [action, choose] = useState<Action | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    setItem(null);
    choose(null);
    setError("");
    read<Detail>("detail", { team: id })
      .then((i) => {
        if (active) setItem(i);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [id, attempt]);
  const start = (a: Action) => {
    setFeedback("");
    choose(a);
    setReason(a.op === "send_corrections" ? "Review the requested participant corrections." : "");
    setError("");
  };
  async function decide() {
    if (!item || !action || !reason.trim() || busy) return;
    setBusy(true);
    const { error } = await client!.rpc("admin_decide", {
      operation: action.op,
      params: {
        team: id,
        version: item.version,
        member: action.member,
        reason: reason.trim(),
        confirm: true,
      },
    });
    setBusy(false);
    choose(null);
    if (error) {
      setError(
        error.message === "Oldest whole team must fit"
          ? "Promotion requires enough seats for the oldest waiting team."
          : "Decision could not be verified. Reload the application before deciding again.",
      );
      return;
    }
    if (action.op === "approved" || action.op === "correction") {
      setFeedback((action.name || "Participant") + (action.op === "approved" ? " approved." : item.state === "changes_required" ? " — correction sent." : " — correction recorded. Send all corrections when ready."));
      reload((n) => n + 1);
    } else finished(action.op === "ineligible" && item.state === "draft" ? "Draft rejected. The team leader has received a portal notification." : "Decision recorded.");
  }
  const approved =
    item?.members.filter((p) =>
      p.history.some(
        (h) => h.round === item.round && h.decision === "approved",
      ),
    ).length ?? 0;
  const correctionCount = item?.members.filter(p => p.history.some(h => h.round === item.round && h.decision === "correction")).length ?? 0;
  const reviewing =
    canReview && item?.independent && ["submitted", "under_review"].includes(item.state);
  return (
    <section>
      {feedback && <p role="status">{feedback}</p>}
      <button className="quiet" disabled={busy} onClick={back}>
        ← Applications
      </button>
      {error && (
        <p role="alert">
          {error}{" "}
          <button onClick={() => reload((n) => n + 1)}>
            Reload application
          </button>
        </p>
      )}
      {!item && !error && <p role="status">Loading application…</p>}
      {item && (
        <>
          <div className="case-heading">
            <div>
              <small>{item.code || "Draft application"}{item.attempt_number && " · " + (item.historical ? "Previous" : "Current") + " application · Attempt " + item.attempt_number}</small>
              <h2>{item.name || "Unnamed team"}</h2>
            </div>
            <span className="state-label">{states[item.state][0]}</span>
          </div>
          {!item.independent && (
            <p role="alert">
              You cannot review your own application. Another authorized
              Registration Officer must review it.
            </p>
          )}
          {item.needs_approval && !item.historical && (item.attempt_number ?? 4) < 4 && canReview && item.independent && (
            <button disabled={busy} onClick={() => start({ op: "authorize_retry", label: "Authorize re-registration" })}>
              Authorize re-registration
            </button>
          )}
          <TeamClaimDetail team={id} userId={userId} admin={superAdmin} />
          <dl className="case-facts">
            {Object.entries({
              "Submitted · PKT": date(item.submitted_at),
              "Team size": item.size,
              "Leader email": item.leader_email || "—",
              "Leader contact": item.leader_phone || "—",
              "Locked fee":
                item.total_pkr === null ? "—" : price(item.total_pkr),
              "Seats held": item.reserved,
            }).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {item.members.length > 0 && <h3>Participant verification</h3>}
          {canReview && item.independent && item.state === "draft" && <p>Early eligibility review: if a saved identity document establishes that a participant is ineligible, you may reject the entire draft now. Do not reject incomplete information or an unreadable document alone.</p>}
          {!!item.members.length && (
            <p className="review-count">
              {approved} of {item.members.length} participants approved
            </p>
          )}
          {item.members.map((p, index) => {
            const current = p.history.find((h) => h.round === item.round);
            return (
              <article className="member-review" key={p.id}>
                <header>
                  <div>
                    <small>
                      {p.leader ? "Team leader" : "Participant " + (index + 1)}
                    </small>
                    <h3>{p.name || "Name pending"}</h3>
                  </div>
                  <strong>
                    {current ? outcomes[current.decision] : "Pending review"}
                  </strong>
                </header>
                <dl className="member-facts">
                  {Object.entries({
                    [item.submitted_at ? "Age at submission" : "Current age"]: p.age,
                    "Date of birth": p.dob,
                    Document: p.kind,
                    Institution: p.institution,
                    Education: p.enrollment?.replaceAll("_", " "),
                    Grade: p.grade,
                    Contact: p.contact,
                  })
                    .filter(([, v]) => v != null)
                    .map(([k, v]) => (
                      <div key={k}>
                        <dt>{k}</dt>
                        <dd>{v}</dd>
                      </div>
                    ))}
                </dl>
                {p.kind && item.independent && <Preview id={p.id} />}
                {!!p.history.length && (
                  <details>
                    <summary>Review history ({p.history.length})</summary>
                    <ul>
                      {p.history.map((h) => (
                        <li key={h.round}>
                          <strong>{outcomes[h.decision]}</strong> ·{" "}
                          {date(h.decided_at)} · Round {h.round}
                          <p>{h.reason}</p>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
                {canReview && item.independent && item.state === "draft" && !current && p.kind && p.name?.trim() && <div className="action-strip"><button className="danger-action" disabled={!!action || !!error || busy} onClick={()=>start({op:"ineligible",label:"Mark ineligible — reject draft",member:p.id,name:p.name || "Participant"})}>Mark ineligible — reject draft</button></div>}
                {(reviewing || (canReview && item.independent && item.state === "changes_required")) && !current && (
                  <div className="action-strip">
                    {[
                      ["approved", "Approve participant"],
                      ["correction", "Request correction"],
                      ["ineligible", "Reject as ineligible"],
                    ].filter(([op]) => reviewing || op === "correction").map(([op, label]) => (
                      <button
                        className={op === "approved" ? "primary" : ""}
                        key={op}
                        disabled={
                          !!action || !!error || (op === "approved" && !p.kind)
                        }
                        onClick={() =>
                          start({
                            op,
                            label,
                            member: p.id,
                            name: p.name || "Participant",
                          })
                        }
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
          <div className="action-strip">
            {reviewing && correctionCount > 0 && <button className="primary" disabled={!!action || !!error} onClick={() => start({op:"send_corrections", label:"Send all corrections"})}>Send all {correctionCount} correction{correctionCount === 1 ? "" : "s"}</button>}
            {reviewing && (
              <>
                <button
                  className="primary"
                  disabled={
                    !item.members.length ||
                    !item.members.every((p) =>
                      p.history.some(
                        (h) =>
                          h.round === item.round && h.decision === "approved",
                      ),
                    ) ||
                    !!action ||
                    !!error
                  }
                  onClick={() =>
                    start({ op: "approve_team", label: "Approve team" })
                  }
                >
                  Approve team
                </button>
                {(!item.members.length ||
                  approved !== item.members.length ||
                  action ||
                  error) && (
                  <p>
                    {error
                      ? "Reload before approving this team."
                      : action
                        ? "Finish the current decision first."
                        : "Approve every participant in this review round to enable team approval."}
                  </p>
                )}
                <button
                  disabled={!!action || !!error}
                  onClick={() =>
                    start({ op: "reject", label: "Reject application" })
                  }
                >
                  Reject application
                </button>
              </>
            )}
            {canReview && item.independent &&
              item.waitlist &&
              item.state === "waitlisted" && (
                <button
                  disabled={!!action || !!error}
                  onClick={() =>
                    start({ op: "promote", label: "Promote from waitlist" })
                  }
                >
                  Promote from waitlist
                </button>
              )}
            {item.independent &&
              superAdmin &&
              !["cancelled", "confirmed", "rejected"].includes(item.state) && (
                <button
                  disabled={!!action || !!error}
                  onClick={() =>
                    start({ op: "cancel", label: "Cancel application" })
                  }
                >
                  Cancel application
                </button>
              )}
          </div>
          {superAdmin && !action && <PurgeTestRegistration key={item.version} item={item} finished={finished} />}
          {action && (
            <dialog
              ref={(el) => {
                if (el && !el.open) el.showModal();
              }}
              onCancel={(e) => {
                e.preventDefault();
                if (!busy) choose(null);
              }}
              aria-labelledby="decision-title"
            >
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void decide();
                }}
              >
                <h3 id="decision-title">{action.label}</h3>
                <p>
                  {action.name || item.name} · {item.code || "Draft"}
                </p>
                <p>
                  {
                    (
                      {
                        authorize_retry: "Allow this leader to start one fresh application under the current registration rules.",
                        approved:
                          "This records the participant’s verification.",
                        correction:
                          item.state === "changes_required" ? "This adds another named correction to the existing request." : "Records this participant’s correction. Continue reviewing other participants, then send all corrections together.",
                        send_corrections: "Send all recorded corrections to the team leader and unlock their application for resubmission.",
                        ineligible:
                          item.state === "draft" ? "Confirm only after checking the saved identity document. This rejects the entire draft, locks further editing and submission, and shows the named reason to the team leader. It does not delete their record." : "This rejects the entire application and releases its seats.",
                        reject:
                          "This closes the application and releases its seats.",
                        cancel:
                          "This closes the application and releases its seats.",
                        approve_team:
                          "The leader will gain access to payment instructions.",
                        promote:
                          "This reserves seats for the oldest waiting team.",
                      } as Record<string, string>
                    )[action.op]
                  }
                </p>
                <label>
                  Reason {!["approved", "authorize_retry"].includes(action.op) && "(shown to leader)"}
                  <textarea
                    required
                    maxLength={500}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </label>
                <p>
                  Leave identity numbers and document details out of the reason.
                </p>
                <div className="action-strip">
                  <button disabled={busy || !reason.trim()}>
                    Confirm decision
                  </button>
                  <button
                    type="button"
                    className="quiet"
                    disabled={busy}
                    onClick={() => choose(null)}
                  >
                    Go back
                  </button>
                </div>
              </form>
            </dialog>
          )}
        </>
      )}
    </section>
  );
}
