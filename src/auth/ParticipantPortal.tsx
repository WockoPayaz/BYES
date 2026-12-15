import { useEffect, useState } from "react";
import { ArrowRight, ClipboardList } from "lucide-react";
import { client } from "./config";
import { ParticipantPayment } from "./Payment";
import { price, summit } from "../event";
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
    return ["#confirmation", "View admission pass"];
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
  const [paymentRefresh, setPaymentRefresh] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const app = data?.application;
  const [refreshing, setRefreshing] = useState(false);
  const [receipt, setReceipt] = useState("");
  const correcting = app?.state === "changes_required";
  const paymentFix = app?.state === "payment_changes_required";
  const request = data?.notices?.find((n) => n.code === app?.state);
  const unread = data?.notices?.filter((n) => !n.read).length ?? 0;
  useEffect(() => {
    if (editing || loading) return;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(timer);
      if (!document.hidden && !refreshing)
        timer = setTimeout(() => {
          setAttempt((n) => n + 1);
          setPaymentRefresh((n) => n + 1);
        }, 250);
    };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("pageshow", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, [editing, loading, refreshing]);
  useEffect(() => {
    if (editing || loading) return;
    let active = true;
    setRefreshing(true);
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
      })
      .finally(() => {
        if (active) setRefreshing(false);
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
  const [printing,setPrinting] = useState(false);
  async function confirmation(){
    if (!app || printing) return;
    setPrinting(true);
    setError("");
    try {
      const {downloadPass}=await import("./pass");
      await downloadPass(app.team);
    } catch {
      setError("Admission pass unavailable. Refresh status and check your payment confirmation before retrying.");
    } finally {setPrinting(false);}
  }
  async function start(restart = false) {
    setReceipt("");
    setLoading(true);
    setError("");
    try {
      const next = restart && app
        ? await registration("restart", undefined, { team: app.team })
        : await registration(app ? "read" : "start");
      setData(next);
      window.scrollTo(0, 0);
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
          if (correcting && next.application?.state === "submitted")
            setReceipt("Corrections resubmitted successfully.");
          setEditing(false);
          window.scrollTo(0, 0);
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
          <div className="portal-tools">
            <p className="identity">
              You are signed in. <strong>{data.email}</strong>
            </p>
            <button
              disabled={loading || refreshing}
              onClick={() => {
                setAttempt((n) => n + 1);
                setPaymentRefresh((n) => n + 1);
              }}
            >
              {refreshing ? "Refreshing…" : "Refresh status"}
            </button>
          </div>
          {receipt && app?.state === "submitted" && (
            <p role="status">{receipt}</p>
          )}
          <div className="portal-spread">
            <section id="application">
              <div className="sheet-heading">
                <p>BYES · {summit.eventDates}</p>
                <h2>{app?.name || "Team application"}</h2>
              </div>
              {app ? (
                <>
                  <p className="state-label">{states[app.state][0]}</p>
                  <div
                    className={
                      correcting || paymentFix
                        ? "next-action correction"
                        : "next-action"
                    }
                  >
                    <strong>
                      {correcting || paymentFix
                        ? "Action required"
                        : "Next step"}
                    </strong>
                    {correcting && !!data.corrections?.length && <ul>{data.corrections.map(c => <li key={c.id}><b>{c.member || "Participant"} · </b>{c.reason}</li>)}</ul>}
                    {(paymentFix || app.state === "rejected" || (correcting && !data.corrections?.length)) && request && (
                      <p>
                        {request.member && <b>{request.member} · </b>}
                        {request.reason}
                      </p>
                    )}
                    <p>{states[app.state][1]}</p>
                    {["cancelled", "rejected"].includes(app.state) && data.remaining !== undefined && (
                      <div>
                        <p><strong>{data.remaining} {data.remaining === 1 ? "attempt" : "attempts"} remaining</strong></p>
                        {data.remaining > 0 && <>
                          {!data.open && <p>Registration is closed.</p>}
                          {data.needsApproval && <p>Contact the registration team for authorization to register again.</p>}
                          <button className="primary" disabled={loading || !data.open || data.needsApproval} onClick={() => void start(true)}>
                            Register Again
                          </button>
                        </>}
                      </div>
                    )}
                    {correcting && data.open && (
                      <button
                        id="resume"
                        className="primary"
                        disabled={loading}
                        onClick={() => void start()}
                      >
                        Make Corrections
                      </button>
                    )}
                    {paymentStages.includes(app.state) && (
                      <a className="portal-action" href="#payment">
                        {paymentFix
                          ? "Correct payment"
                          : app.state === "awaiting_payment"
                            ? "View payment instructions"
                            : "View payment history"}
                      </a>
                    )}
                  </div>
                  {!!data.notices?.length && (
                    <a className="notice-link" href="#notifications">
                      View notifications ({unread} unread)
                    </a>
                  )}
                  {app.state === "confirmed" && import.meta.env.VITE_PROD_TRADEMANIA === "true" && (
                    <a className="primary" href="/trademania/?match=1">Open Trademania</a>
                  )}
                  {app.state === "confirmed" && (
                    <button
                      className="primary"
                      id="confirmation" disabled={printing}
                      onClick={() => void confirmation()}
                    >
                      {printing ? "Preparing pass…" : "Download admission pass (PDF)"}
                    </button>
                  )}
                  <details open={correcting}>
                    <summary>Participant verification</summary>
                    <ul>
                      {app.members.map((m, i) => (
                        <li
                          className={
                            data.verification?.[m.id] === "correction"
                              ? "needs-fix"
                              : ""
                          }
                          key={m.id || i}
                        >
                          {m.name || "Unnamed participant"} ·{" "}
                          {data.verification?.[m.id] === "correction"
                            ? "Correction required"
                            : data.verification?.[m.id] === "approved"
                              ? "Approved"
                              : data.verification?.[m.id] === "ineligible"
                                ? "Ineligible"
                                : [
                                      "awaiting_payment",
                                      "payment_submitted",
                                      "payment_changes_required",
                                      "confirmed",
                                    ].includes(app.state)
                                  ? "approved"
                                  : "pending verification"}
                        </li>
                      ))}
                    </ul>
                  </details>
                  <dl className="team-facts">
                    <div>
                      <dt>Registration ID</dt>
                      <dd>{app.code || "Issued on submission"}</dd>
                    </div>
                    <div>
                      <dt>Participants</dt>
                      <dd>{app.members.length}</dd>
                    </div>
                    {app.submitted && (
                      <div>
                        <dt>Submitted · PKT</dt>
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
                  Apply together with {data.min}–{data.max} participants. Only
                  the leader needs to sign in. You can save a draft and return
                  here to finish it.
                </p>
              )}
              {(!app || (editable(app) && !(correcting && data.open))) &&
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
                    refreshVersion={paymentRefresh}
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
                          <li className={n.read ? "" : "unread"} key={n.id}>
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
                              {formatDate(n.at)} · PKT
                            </time>
                            <a
                              href={noticeLink(n.code, app.state, data.open)[0]}
                            >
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
                  <ol className="timeline history">
                    {app.timeline.map((s, i) => (
                      <li key={i}>
                        <strong>{states[s.state][0]}</strong>
                        <time dateTime={s.at}>{formatDate(s.at)} · PKT</time>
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
