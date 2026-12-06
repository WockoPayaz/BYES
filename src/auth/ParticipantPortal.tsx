import { useEffect, useState } from "react";
import { ArrowRight, ClipboardList } from "lucide-react";
import { client } from "./config";
import { ParticipantPayment } from "./Payment";
import { price } from "../event";
import { editable, registration, states, type Snapshot } from "./registration";
import { Wizard } from "./Wizard";

const paymentStages = [
  "awaiting_payment",
  "payment_submitted",
  "payment_changes_required",
  "confirmed",
];
function noticeLink(code: string, state: string, open: boolean) {
  if (code === "confirmed" && state === "confirmed")
    return ["#confirmation", "Download confirmation"];
  if (code === "changes_required" && state === "changes_required" && open)
    return ["#resume", "Review corrections"];
  if (
    paymentStages.includes(state) &&
    (paymentStages.includes(code) || code === "refund")
  )
    return ["#payment", "View payment"];
  return ["#application", "View application"];
}
const formatDate = (date: string) =>
  new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Karachi",
  }).format(new Date(date));
export function ParticipantPortal({
  protect,
}: {
  protect: (v: boolean) => void;
}) {
  const [data, setData] = useState<Snapshot | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const app = data?.application;
  useEffect(() => {
    if (editing || loading) return;
    const refresh = () => setAttempt((n) => n + 1);
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [editing, loading]);
  useEffect(() => {
    if (editing || loading) return;
    let active = true;
    registration("read")
      .then((result) => {
        if (active) {
          setData(result);
          setError("");
        }
      })
      .catch(() => {
        if (active)
          setError(
            "Your application could not be loaded. Check your connection and retry.",
          );
      });
    return () => {
      active = false;
    };
  }, [attempt, editing, loading]);
  async function notice(operation: string, id?: string) {
    if (!app) return;
    const result = await client!.rpc("portal_action", {
      operation,
      args: { team: app.team, id },
    });
    if (result.error) setError("Could not update notifications. Please retry.");
    else setAttempt((n) => n + 1);
  }
  async function confirmation() {
    if (!app) return;
    const { data, error } = await client!.rpc("portal_action", {
      operation: "confirmation",
      args: { team: app.team },
    });
    if (error || !data) {
      setError("Confirmation unavailable. Refresh and retry.");
      return;
    }
    const d = data as Record<string, string>;
    const content = [
      d.event + " · " + d.edition,
      "REGISTRATION CONFIRMATION",
      "",
      d.team,
      "Registration ID: " + d.registration,
      "Participants: " + d.participants,
      "Verified team fee: PKR " + d.fee,
      "Confirmed: " + formatDate(d.confirmed) + " · Karachi",
    ].join("\r\n");
    const url = URL.createObjectURL(
      new Blob([content], { type: "text/plain;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = d.registration + "-confirmation.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function start() {
    setLoading(true);
    setError("");
    try {
      const next = await registration(app ? "read" : "start");
      setData(next);
      setEditing(!!next.application && next.open && editable(next.application));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please retry.");
    } finally {
      setLoading(false);
    }
  }
  if (editing && data?.application)
    return (
      <Wizard
        initial={data}
        protect={protect}
        done={(next) => {
          setData(next);
          setEditing(false);
        }}
      />
    );
  return (
    <section className="portal-content">
      {error && (
        <div role="alert">
          {error}{" "}
          <button className="quiet" onClick={() => setAttempt((n) => n + 1)}>
            Retry
          </button>
        </div>
      )}
      {!data ? (
        !error && <p role="status">Loading your application…</p>
      ) : (
        <>
          <p className="identity">
            You are signed in. <strong>{data.email}</strong>
          </p>
          <div className="portal-spread">
            <section id="application">
              <div className="sheet-heading">
                <h2>{app?.name || "Team application"}</h2>
              </div>
              {app ? (
                <>
                  <p className="state-label">{states[app.state][0]}</p>
                  {!!data.notices?.length && (
                    <a href="#notifications">
                      Notifications (
                      {data.notices.filter((n) => !n.read).length} unread)
                    </a>
                  )}
                  <p>
                    <strong>Next step</strong> · {states[app.state][1]}
                  </p>
                  {app.state === "confirmed" && (
                    <button
                      id="confirmation"
                      onClick={() => void confirmation()}
                    >
                      Download registration confirmation
                    </button>
                  )}
                  <details>
                    <summary>Participant verification</summary>
                    <ul>
                      {app.members.map((m, i) => (
                        <li key={m.id || i}>
                          {m.name || "Unnamed participant"} ·{" "}
                          {data.verification?.[m.id] ||
                            ([
                              "awaiting_payment",
                              "payment_submitted",
                              "payment_changes_required",
                              "confirmed",
                            ].includes(app.state)
                              ? "approved"
                              : "pending verification")}
                        </li>
                      ))}
                    </ul>
                  </details>
                  <dl className="team-facts">
                    <div>
                      <dt>Team ID</dt>
                      <dd>{app.code || "Issued on submission"}</dd>
                    </div>
                    <div>
                      <dt>Participants</dt>
                      <dd>{app.members.length}</dd>
                    </div>
                    {app.submitted && (
                      <div>
                        <dt>Submitted · Karachi</dt>
                        <dd>{formatDate(app.submitted)}</dd>
                      </div>
                    )}
                    {app.total !== null && (
                      <div>
                        <dt>Locked team fee</dt>
                        <dd>{price(app.total)}</dd>
                      </div>
                    )}
                  </dl>
                </>
              ) : (
                <p>
                  Apply together with {data.min}–{data.max} participants. Only the leader needs to
                  sign in. You can save a draft and return here to finish it.
                </p>
              )}
              {(!app || editable(app)) &&
                (data.open ? (
                  <button
                    id="resume"
                    className="primary"
                    disabled={loading}
                    onClick={() => void start()}
                  >
                    {app ? "Resume application" : "Start application"}{" "}
                    <ArrowRight size={17} />
                  </button>
                ) : (
                  <p className="closure">Team applications are closed.</p>
                ))}
              {app &&
                [
                  "awaiting_payment",
                  "payment_submitted",
                  "payment_changes_required",
                  "confirmed",
                ].includes(app.state) && (
                  <ParticipantPayment
                    key={app.team}
                    team={app.team}
                    state={app.state}
                    refresh={() => setAttempt((n) => n + 1)}
                  />
                )}
              {app &&
                !["cancelled", "confirmed", "rejected"].includes(app.state) && (
                  <div>
                    <button
                      className="quiet"
                      disabled={loading}
                      onClick={async () => {
                        if (
                          !window.confirm(
                            "Cancel this application permanently? Any reserved places will be released.",
                          )
                        )
                          return;
                        setLoading(true);
                        try {
                          setData(
                            await registration("cancel", app.revision, {
                              team: app.team,
                              state: app.state,
                            }),
                          );
                          setError("");
                        } catch {
                          setError(
                            "Cancellation could not be verified. Refresh the portal before trying again.",
                          );
                        } finally {
                          setLoading(false);
                        }
                      }}
                    >
                      Cancel application
                    </button>
                  </div>
                )}
            </section>
            <aside className="portal-aside">
              {app ? (
                <>
                  {!data.notices?.length && (
                    <section>
                      <h3>Notifications</h3>
                      <p>
                        No updates yet. Decisions and organizer messages will
                        appear here.
                      </p>
                    </section>
                  )}
                  {!!data.notices?.length && (
                    <section id="notifications" aria-label="Notifications">
                      <h3>
                        Notifications ·{" "}
                        {data.notices.filter((n) => !n.read).length} unread
                      </h3>
                      <button
                        disabled={data.notices.every((n) => n.read)}
                        onClick={() => void notice("read_all")}
                      >
                        Mark all as read
                      </button>
                      <ol className="timeline">
                        {data.notices.map((n) => (
                          <li key={n.id}>
                            <strong>
                              {n.title ||
                                (n.code === "refund"
                                  ? "Exceptional refund update"
                                  : n.code === "promoted"
                                    ? "Promoted from waitlist"
                                    : states[
                                        n.code as keyof typeof states
                                      ]?.[0] || "Application update")}
                            </strong>
                            {!n.read && (
                              <small className="notice-marker">Unread</small>
                            )}
                            {n.member && (
                              <span className="notice-marker">{n.member}</span>
                            )}
                            {n.reason && <p>{n.reason}</p>}
                            <time dateTime={n.at}>
                              {formatDate(n.at)} · Karachi
                            </time>
                            <a href={noticeLink(n.code, app.state, data.open)[0]}>
                              {noticeLink(n.code, app.state, data.open)[1]}
                            </a>{" "}
                            <button
                              onClick={() =>
                                void notice(n.read ? "unread" : "read", n.id)
                              }
                            >
                              Mark {n.read ? "unread" : "read"}
                            </button>
                          </li>
                        ))}
                      </ol>
                    </section>
                  )}
                  <h3>Application timeline</h3>
                  <ol className="timeline">
                    {app.timeline.map((s, i) => (
                      <li key={i}>
                        <strong>{states[s.state][0]}</strong>
                        <time dateTime={s.at}>
                          {formatDate(s.at)} · Karachi
                        </time>
                      </li>
                    ))}
                  </ol>
                </>
              ) : (
                <>
                  <ClipboardList size={24} />
                  <h3>Before you begin</h3>
                  <p>
                    Gather each participant’s legal name, date of birth and one
                    readable age document.
                  </p>
                  <a href="/registration/">Registration guide</a>
                </>
              )}
            </aside>
          </div>
        </>
      )}
    </section>
  );
}
