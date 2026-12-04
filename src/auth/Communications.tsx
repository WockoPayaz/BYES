import { useEffect, useState } from "react";
import { client } from "./config";
import type { Json } from "./database.types";
const audiences = {
  all: "All submitted applicants",
  eligibility: "Awaiting eligibility review",
  payment: "Awaiting payment",
  confirmed: "Confirmed teams",
  team: "Individual team",
};
type Draft = {
  id: string;
  title: string;
  body: string;
  audience: keyof typeof audiences;
  published_at: string | null;
  recipients: number;
  delivery: Record<string, number> | null;
  history: { action: string; at: string; actor: string }[];
};
async function call<T>(operation: string, args: Json = {}) {
  const r = await client!.rpc("communications", { operation, args });
  if (r.error)
    throw Error(
      "Could not complete the request. Refresh the preview and retry.",
    );
  return r.data as T;
}
export function Communications() {
  const [rows, setRows] = useState<Draft[]>([]),
    [audience, setAudience] = useState("all"),
    [preview, setPreview] = useState<{ id: string; count: number } | null>(
      null,
    ),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [revision, reload] = useState(0);
  useEffect(() => {
    let active = true;
    call<Draft[]>("list")
      .then((x) => {
        if (active) setRows(x);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [revision]);
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await fn();
      reload((n) => n + 1);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <h2>Communications</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const values = Object.fromEntries(new FormData(form)) as Record<
            string,
            string
          >;
          void run(async () => {
            await call("draft", values);
            form.reset();
            setAudience("all");
          });
        }}
      >
        <fieldset disabled={busy}>
          <legend>Draft announcement</legend>
          <label>
            Audience
            <select
              name="audience"
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
            >
              {Object.entries(audiences).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          {audience === "team" && (
            <label>
              Registration ID
              <input name="code" required />
            </label>
          )}
          <label>
            Title
            <input name="title" maxLength={140} required />
          </label>
          <label>
            Message
            <textarea name="body" maxLength={3000} required />
          </label>
          <button>Save draft</button>
        </fieldset>
      </form>
      {error && <p role="alert">{error}</p>}
      <button
        className="quiet"
        disabled={busy}
        onClick={() => {
          setError("");
          reload((n) => n + 1);
        }}
      >
        Refresh announcements
      </button>
      {rows.map((r) => (
        <article className="proof" key={r.id}>
          <h3>{r.title}</h3>
          <p>
            {audiences[r.audience]} · {r.published_at ? "Published" : "Draft"}
          </p>
          <p style={{ whiteSpace: "pre-wrap" }}>{r.body}</p>
          {r.published_at ? (
            <p>
              {r.recipients} portal notifications · Email{" "}
              {Object.entries(r.delivery || {})
                .map(([s, n]) => n + " " + s)
                .join(", ")}
            </p>
          ) : preview?.id === r.id ? (
            <>
              <p>{preview.count} recipient teams</p>
              <button
                disabled={busy || !preview.count}
                onClick={() =>
                  void run(async () => {
                    await call("publish", { ...preview, confirm: true });
                    setPreview(null);
                  })
                }
              >
                Confirm publication to {preview.count} teams
              </button>
              <button onClick={() => setPreview(null)}>Cancel preview</button>
            </>
          ) : (
            <button
              disabled={busy}
              onClick={() =>
                void run(async () =>
                  setPreview({
                    id: r.id,
                    count: await call<number>("preview", { id: r.id }),
                  }),
                )
              }
            >
              Preview recipients
            </button>
          )}
          <details>
            <summary>Audit history</summary>
            {r.history.map((h) => (
              <p key={h.action}>
                {h.action} ·{" "}
                {new Date(h.at).toLocaleString("en-GB", {
                  timeZone: "Asia/Karachi",
                })}{" "}
                Karachi · {h.actor}
              </p>
            ))}
          </details>
        </article>
      ))}
    </section>
  );
}
