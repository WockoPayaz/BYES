import { useCallback, useEffect, useRef, useState } from "react";
import { price, summit } from "../event";
import { Proof, DraftChanged } from "./Proof";
import {
  emptyMember,
  fields,
  registration,
  type Draft,
  type Member,
  type Snapshot,
} from "./registration";

const titles = ["Team", "Participants", "Documents", "Review"];
const phonePattern = "[+0-9\\(\\) .\\-]{7,40}";
const education: Record<string, string> = {
  enrolled: "Enrolled",
  private: "Private candidate",
  not_enrolled: "Not currently enrolled",
};
const message = (error: unknown) =>
  error instanceof Error
    ? error.message
    : "Please check your connection and retry.";

export function Wizard({
  initial,
  done,
  protect,
}: {
  initial: Snapshot;
  done: (s: Snapshot) => void;
  protect: (v: boolean) => void;
}) {
  const app = initial.application!;
  const [snapshot, setSnapshot] = useState(initial);
  const [draft, setDraft] = useState<Draft>(app);
  const latest = useRef<Draft>(app);
  const server = useRef(initial);
  const dirty = useRef(false);
  const saving = useRef<Promise<void> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [status, setStatus] = useState("Saved");
  const [error, setError] = useState("");
  const [step, setStep] = useState(() => {
    if (typeof app.resumeStep === "number" && app.resumeStep >= 0 && app.resumeStep <= 3) return app.resumeStep;
    if (app.state === "changes_required") return 1;
    if (!app.name.trim() || !app.phone.trim()) return 0;
    if (app.members.some((m,i) => !m.name || !m.dob || !m.enrollment || (m.enrollment !== "not_enrolled" && !m.grade) || (i > 0 && !m.contact))) return 1;
    return app.members.some(m => !m.kind) ? 2 : 3;
  });
  const [authority, setAuthority] = useState(false);
  const [staged, setStaged] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [validation, setValidation] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const mounted = useRef(true);
  const form = useRef<HTMLFormElement>(null);
  const localDay = new Intl.DateTimeFormat("en-CA", {
    timeZone: summit.timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(app.submitted ? new Date(app.submitted) : new Date());
  const youngestExcluded = new Date(localDay + "T00:00:00Z");
  youngestExcluded.setUTCFullYear(
    youngestExcluded.getUTCFullYear() - summit.maxAge - 1,
  );
  youngestExcluded.setUTCDate(youngestExcluded.getUTCDate() + 1);

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (saving.current) return saving.current;
    const write = async () => {
      while (dirty.current && mounted.current) {
        const target = latest.current;
        setStatus("Saving…");
        const base = server.current.application!;
        const payload = { ...fields(target), team: base.team };
        let next: Snapshot;
        try {
          next = await registration("save", base.revision, payload);
        } catch (e) {
          // Recover a committed autosave whose HTTP response never arrived.
          const actual = await registration("read").catch(() => null);
          const stored = actual?.application;
          const normalized = (value: Draft) =>
            JSON.stringify(fields(value), (_key, v) =>
              typeof v === "string" ? v.trim() : v,
            );
          if (
            !actual ||
            !stored ||
            stored.team !== base.team ||
            stored.revision !== base.revision + 1 ||
            normalized(stored) !== normalized(target)
          )
            throw e;
          next = actual;
        }
        if (!mounted.current) return;
        server.current = next;
        setSnapshot(next);
        if (target === latest.current) {
          dirty.current = false;
          // Preserve the text being typed. Slot identities and proof status belong to the server.
          const members = target.members.map((m, i) => ({
            ...m,
            id: next.application!.members[i].id,
            kind: next.application!.members[i].kind,
          }));
          latest.current = { ...target, members };
          setDraft(latest.current);
        }
        setStatus("Saved");
        setError("");
      }
    };
    saving.current = write()
      .catch((e) => {
        setStatus("Changes unsaved");
        setError(message(e));
        throw e;
      })
      .finally(() => {
        saving.current = null;
      });
    return saving.current;
  }, []);
  useEffect(() => {
    mounted.current = true;
    const retry = () => {
      if (dirty.current) void flush().catch(() => {});
    };
    const leave = (e: BeforeUnloadEvent) => {
      if (dirty.current || busy || staged.size) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("online", retry);
    window.addEventListener("beforeunload", leave);
    return () => {
      window.removeEventListener("online", retry);
      window.removeEventListener("beforeunload", leave);
    };
  }, [flush, busy, staged]);
  useEffect(
    () => () => {
      mounted.current = false;
      clearTimeout(timer.current);
    },
    [],
  );
  useEffect(() => {
    protect(busy || status !== "Saved" || staged.size > 0);
    return () => protect(false);
  }, [busy, status, staged, protect]);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [step]);
  function change(target: Draft) {
    latest.current = target;
    dirty.current = true;
    setDraft(target);
    setStatus("Changes unsaved");
    setValidation("");
    setError("");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush().catch(() => {}), 550);
  }
  function memberChange(i: number, update: Partial<Member>) {
    change({
      ...draft,
      members: draft.members.map((m, k) => (k === i ? { ...m, ...update } : m)),
    });
  }
  // All proofs share one optimistic revision. Read it only at the head of the queue.
  const writes = useRef(Promise.resolve());
  const uncertain = useRef(false);
  const generation = useRef(0);
  function enqueue(
    id: string,
    kind: string | null,
    write: (revision: number) => Promise<unknown>,
  ) {
    const queued = generation.current;
    const job = writes.current.then(async () => {
      if (!mounted.current) return;
      if (queued !== generation.current) throw new DraftChanged();
      if (uncertain.current) {
        const previous = server.current.application!.revision;
        await refresh();
        if (server.current.application!.revision !== previous) {
          generation.current++;
          throw new DraftChanged();
        }
      }
      const base = server.current.application!;
      if (!base.members.some((m) => m.id === id))
        throw Error("Reload the saved draft.");
      uncertain.current = true;
      try {
        const revision = await write(base.revision);
        if (revision !== base.revision + 1)
          throw Error("Could not confirm the saved version.");
        const application = {
          ...base,
          revision: base.revision + 1,
          members: base.members.map((m) => (m.id === id ? { ...m, kind } : m)),
        };
        server.current = { ...server.current, application };
        latest.current = application;
        setSnapshot(server.current);
        setDraft(application);
        uncertain.current = false;
      } catch (error) {
        await refresh().catch(() => {});
        if (server.current.application!.revision !== base.revision) {
          generation.current++;
          throw new DraftChanged();
        }
        throw error;
      }
    });
    writes.current = job.catch(() => {});
    return job;
  }
  async function refresh() {
    const next = await registration("read");
    if (
      !next.application ||
      !next.open ||
      !["draft", "changes_required"].includes(next.application.state)
    ) {
      done(next);
      throw Error("Application no longer editable.");
    }
    if (next.application.team !== app.team)
      throw Error("Reload the saved draft.");
    uncertain.current = false;
    server.current = next;
    setSnapshot(next);
    latest.current = next.application;
    setDraft(next.application);
    dirty.current = false;
    setStatus("Saved");
    setError("");
  }
  async function action(fn: () => Promise<void>) {
    setBusy(true);
    setValidation("");
    try {
      await fn();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  async function selectStep(n: number) {
    if (staged.size) {
      setValidation(
        "Finish or discard pending uploads before leaving this step.",
      );
      return;
    }
    await flush();
    const saved = await registration("step", server.current.application!.revision, {team: app.team, step: n});
    server.current = saved;
    setSnapshot(saved);
    setStep(n);
    setValidation("");
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  async function next() {
    if (!form.current?.reportValidity()) return;
    if (staged.size) {
      setValidation("Finish or discard pending uploads before continuing.");
      return;
    }
    await action(async () => {
      await flush();
      if (
        step === 2 &&
        !server.current.application!.members.every((m) => m.kind)
      ) {
        setValidation(
          "Save one document for each participant before continuing.",
        );
        return;
      }
      if (step === 3) {
        const submitted = await registration(
          "submit",
          server.current.application!.revision,
          { authority, team: app.team },
        );
        done(submitted);
      } else await selectStep(step + 1);
    });
  }
  const correction =
    app.state === "changes_required"
      ? initial.notices?.find((n) => n.code === "changes_required")
      : null;
  return (
    <section className="wizard">
      {app.state === "changes_required" && !!initial.corrections?.length && <aside aria-label="Requested corrections"><h3>Requested corrections</h3><ul>{initial.corrections.map(c => <li key={c.id}><b>{c.member || "Participant"} · </b>{c.reason}</li>)}</ul></aside>}
      {correction && !initial.corrections?.length && (
        <aside aria-label="Requested correction">
          <h3>
            Requested correction
            {correction.member ? " · " + correction.member : ""}
          </h3>
          <p>
            {correction.reason ||
              "Review your details and submit the corrected application."}
          </p>
        </aside>
      )}
      <nav aria-label="Application steps">
        <ol className="steps">
          {titles.map((t, i) => (
            <li key={t} aria-current={i === step ? "step" : undefined}>
              <button
                type="button"
                disabled={i >= step || busy}
                onClick={() =>
                  void action(async () => {
                    await flush();
                    await selectStep(i);
                  })
                }
              >
                <span>{String(i + 1).padStart(2, "0")}</span>
                {t}
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <div className="sheet-layout">
        <div className="sheet">
          <div className="sheet-heading">
            <h2 tabIndex={-1} ref={heading}>
              {
                [
                  "Team details",
                  "Your participants",
                  "Age verification",
                  "Review application",
                ][step]
              }
            </h2>
            <span role="status" className="save-state">
              {status}
            </span>
          </div>
          <form
            ref={form}
            onSubmit={(e) => {
              e.preventDefault();
              void next();
            }}
            onInvalid={(e) => {
              const input = e.target as HTMLInputElement;
              setValidation(
                (input.labels?.[0]?.textContent?.split(" (")[0] ||
                  "Required field") +
                  " — " +
                  input.validationMessage,
              );
            }}
          >
            <fieldset className="page-fields" disabled={busy}>
              {step === 0 && (
                <>
                  <label>
                    Team name
                    <input
                      required
                      maxLength={120}
                      value={draft.name}
                      onChange={(e) =>
                        change({ ...draft, name: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    Team size, including you
                    <select
                      value={draft.members.length}
                      disabled={!!app.submitted}
                      onChange={(e) => {
                        const n = Number(e.target.value);
                        if (
                          n < draft.members.length &&
                          draft.members
                            .slice(n)
                            .some(
                              (m) =>
                                m.name ||
                                m.kind ||
                                m.dob ||
                                m.contact ||
                                m.grade ||
                                m.institution ||
                                m.enrollment,
                            ) &&
                          !window.confirm(
                            "Remove the last participant slots and their saved details and documents?",
                          )
                        )
                          return;
                        change({
                          ...draft,
                          members: Array.from(
                            { length: n },
                            (_, i) => draft.members[i] || emptyMember(),
                          ),
                        });
                      }}
                    >
                      {Array.from(
                        { length: initial.max - initial.min + 1 },
                        (_, i) => (
                          <option key={i} value={i + initial.min}>
                            {i + initial.min} participants
                          </option>
                        ),
                      )}
                    </select>
                  </label>
                  <label>
                    Verified leader email
                    <input type="email" value={initial.email} readOnly />
                  </label>
                  <label>
                    Leader contact / WhatsApp
                    <input
                      type="tel"
                      autoComplete="tel"
                      required
                      maxLength={40}
                      pattern={phonePattern}
                      value={draft.phone}
                      onChange={(e) =>
                        change({ ...draft, phone: e.target.value })
                      }
                    />
                  </label>
                </>
              )}
              {step === 1 &&
                draft.members.map((m, i) => (
                  <fieldset className="member" key={i}>
                    <legend>
                      {i === 0 ? "1. Team leader" : i + 1 + ". Participant"}
                      {initial.verification?.[m.id] === "correction" &&
                        " · Correction required"}
                    </legend>
                    <div className="field-grid">
                      <label>
                        Full legal name
                        <input
                          required
                          maxLength={160}
                          value={m.name}
                          onChange={(e) =>
                            memberChange(i, { name: e.target.value })
                          }
                        />
                      </label>
                      <label>
                        Date of birth
                        <input
                          required
                          type="date"
                          min={youngestExcluded.toISOString().slice(0, 10)}
                          max={localDay}
                          value={m.dob}
                          onChange={(e) =>
                            memberChange(i, { dob: e.target.value })
                          }
                        />
                      </label>
                      <label>
                        Education status
                        <select
                          required
                          value={m.enrollment}
                          onChange={(e) =>
                            memberChange(i, { enrollment: e.target.value })
                          }
                        >
                          <option value="">Select status</option>
                          {Object.entries(education).map(([key, label]) => (
                            <option key={key} value={key}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Institution (optional)
                        <input
                          maxLength={160}
                          value={m.institution}
                          onChange={(e) =>
                            memberChange(i, { institution: e.target.value })
                          }
                        />
                      </label>
                      <label>
                        Grade / year
                        {m.enrollment === "not_enrolled" ? " (optional)" : ""}
                        <input
                          required={m.enrollment !== "not_enrolled"}
                          maxLength={80}
                          value={m.grade}
                          onChange={(e) =>
                            memberChange(i, { grade: e.target.value })
                          }
                        />
                      </label>
                      <label>
                        Contact / WhatsApp
                        <input
                          required
                          type="tel"
                          maxLength={40}
                          pattern={phonePattern}
                          value={i === 0 ? draft.phone : m.contact}
                          readOnly={i === 0}
                          onChange={(e) =>
                            memberChange(i, { contact: e.target.value })
                          }
                        />
                      </label>
                    </div>
                  </fieldset>
                ))}
              {step === 2 && (
                <>
                  <p className="intro">
                    Choose a CNIC, B-form or passport photo for each person. You
                    can cover identity numbers, addresses and unrelated details
                    before uploading. Keep the full name and date of birth
                    visible. Choose the document type first. Photos upload
                    automatically.
                  </p>
                  {draft.members.map((m, i) => (
                    <Proof
                      key={m.id}
                      member={m}
                      index={i}
                      revision={snapshot.application!.revision}
                      locked={busy}
                      enqueue={enqueue}
                      stagePhoto={(active) =>
                        setStaged((old) => {
                          const next = new Set(old);
                          if (active) next.add(m.id);
                          else next.delete(m.id);
                          return next;
                        })
                      }
                    />
                  ))}
                </>
              )}
              {step === 3 && (
                <>
                  <h3>{draft.name}</h3>
                  <p>
                    {initial.email}
                    <br />
                    {draft.phone}
                  </p>
                  <button
                    className="quiet"
                    type="button"
                    onClick={() => void action(() => selectStep(0))}
                  >
                    Edit team
                  </button>
                  <ol className="review-roster">
                    {draft.members.map((m, i) => (
                      <li key={m.id}>
                        <strong>
                          {m.name}
                          {i === 0 ? " · Leader" : ""}
                        </strong>
                        <span>
                          Born {m.dob} · {education[m.enrollment]}
                        </span>
                        <span>
                          {[
                            m.institution,
                            m.grade,
                            i === 0 ? draft.phone : m.contact,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                        <span>{m.kind} uploaded</span>
                      </li>
                    ))}
                  </ol>
                  <div className="file-actions">
                    <button
                      className="quiet"
                      type="button"
                      onClick={() => void action(() => selectStep(1))}
                    >
                      Edit participants
                    </button>
                    <button
                      className="quiet"
                      type="button"
                      onClick={() => void action(() => selectStep(2))}
                    >
                      Edit documents
                    </button>
                  </div>
                  <p className="review-total">
                    <strong>
                      Team total at the current rate:{" "}
                      {price(snapshot.unit * draft.members.length)}
                    </strong>
                  </p>
                  <h3>Privacy and submission</h3>
                  <p>
                    BYES uses these details to manage your application and
                    verify age eligibility. Authorized eligibility reviewers can
                    view the private documents.
                  </p>
                  <p>
                    Submission sends your application for review. Registration
                    is confirmed after eligibility approval and verification of
                    one combined team payment. Your submission date locks the
                    fee.
                  </p>
                  <label className="check">
                    <input
                      required
                      type="checkbox"
                      checked={authority}
                      onChange={(e) => setAuthority(e.target.checked)}
                    />
                    I acknowledge the{" "}
                    <a href="/privacy/" target="_blank" rel="noreferrer">
                      privacy notice
                    </a>
                    . I confirm the details are correct and I have authority to
                    submit each member’s information and document.
                  </label>
                </>
              )}
            </fieldset>
            {validation && <p role="alert">{validation}</p>}
            {error && (
              <div role="alert">
                <p>{error}</p>
                <div className="file-actions">
                  {dirty.current && (
                    <button
                      type="button"
                      disabled={busy}
                      className="quiet"
                      onClick={() => void action(flush)}
                    >
                      Retry save
                    </button>
                  )}
                  <button
                    type="button"
                    className="quiet"
                    disabled={busy}
                    onClick={() => {
                      if (
                        !dirty.current ||
                        window.confirm(
                          "Replace unsaved edits with your last saved draft?",
                        )
                      )
                        void action(refresh);
                    }}
                  >
                    Reload saved draft
                  </button>
                </div>
              </div>
            )}
            <div className="form-actions">
              <button
                className="primary"
                disabled={
                  busy ||
                  staged.size > 0 ||
                  (step === 2 && draft.members.some((m) => !m.kind))
                }
              >
                {step === 3
                  ? correction
                    ? "Resubmit application"
                    : "Submit application"
                  : "Save and continue"}
              </button>
              <button
                className="quiet"
                disabled={busy || staged.size > 0}
                type="button"
                onClick={() =>
                  void action(async () => {
                    await flush();
                    const saved = await registration("step", server.current.application!.revision, {team: app.team, step});
                    done(saved);
                  })
                }
              >
                Save and exit
              </button>
            </div>
          </form>
        </div>
        <aside className={step === 3 ? "fee-note review-fee" : "fee-note"}>
          <span>Team fee estimate</span>
          <strong>{price(snapshot.unit * draft.members.length)}</strong>
          <p>
            {draft.members.length} participants × {price(snapshot.unit)}
          </p>
          <hr />
          <p>Pay together after eligibility approval.</p>
        </aside>
      </div>
    </section>
  );
}
