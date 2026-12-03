import { useEffect, useState } from "react";
import { ArrowRight, ClipboardList } from "lucide-react";
import { client } from "./config";
import { price } from "../event";
import { editable, registration, states, type Snapshot } from "./registration";
import { Wizard } from "./Wizard";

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
  const [bank, setBank] = useState("");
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
  useEffect(() => {
    let active = true;
    if (
      app &&
      [
        "awaiting_payment",
        "payment_changes_required",
        "payment_submitted",
        "confirmed",
      ].includes(app.state)
    ) {
      client!
        .rpc("team_payment_instructions", { team: app.team })
        .then(({ data, error }) => {
          if (active)
            setBank(
              error
                ? "Payment instructions could not be loaded. Refresh to retry."
                : data || "The organizer will provide bank instructions here.",
            );
        });
    } else setBank("");
    return () => {
      active = false;
    };
  }, [app]);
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
            <section>
              <div className="sheet-heading">
                <h2>{app?.name || "Team application"}</h2>
              </div>
              {app ? (
                <>
                  <p className="state-label">{states[app.state][0]}</p>
                  <p>{states[app.state][1]}</p>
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
                  Apply together with 3–5 participants. Only the leader needs to
                  sign in. You can save a draft and return here to finish it.
                </p>
              )}
              {(!app || editable(app)) &&
                (data.open ? (
                  <button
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
              {bank && (
                <section>
                  <h3>Combined payment instructions</h3>
                  <p className="bank">{bank}</p>
                </section>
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
                  {!!data.notices?.length && (
                    <section aria-label="Notifications">
                      <h3>Notifications</h3>
                      <ol className="timeline">
                        {data.notices.map((n) => (
                          <li key={n.id}>
                            <strong>
                              {n.code === "promoted"
                                ? "Promoted from waitlist"
                                : states[n.code as keyof typeof states]?.[0] ||
                                  "Application update"}
                            </strong>
                            {n.member && <span>{n.member}</span>}
                            {n.reason && <p>{n.reason}</p>}
                            <time dateTime={n.at}>
                              {formatDate(n.at)} · Karachi
                            </time>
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
