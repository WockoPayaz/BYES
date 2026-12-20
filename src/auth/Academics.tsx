import { sessionType } from "../academics";
import { useEffect, useState, type FormEvent } from "react";
import { client } from "./config";
import {
  categories,
  competitions,
  displayCompetition,
  pdfBucket,
  savePdf,
  type Resource,
  type Session,
} from "../academics";

type Item = Resource | Session;
const db = client!;
const bucket = () => db.storage.from(pdfBucket);
function message(e: unknown) {
  return e && typeof e === "object" && "message" in e
    ? String(e.message)
    : "The request failed. Please retry.";
}
export function Academics({ itinerary }: { itinerary: boolean }) {
  const [rows, setRows] = useState<Item[]>([]);
  const [editing, setEditing] = useState<Item | null>(null);
  const [source, setSource] = useState("link");
  const [version, refresh] = useState(0);
  const [formKey, resetForm] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const table = itinerary ? "itinerary_sessions" : "study_resources";
  useEffect(() => {
    let active = true;
    const query = itinerary
      ? db
          .from("itinerary_sessions")
          .select()
          .order("session_date")
          .order("start_time")
          .order("id")
      : db
          .from("study_resources")
          .select()
          .order("competition")
          .order("title")
          .order("id");
    Promise.resolve(query).then(({ data, error }) => {
      if (!active) return;
      if (error) setError(error.message);
      else setRows(data);
    });
    return () => {
      active = false;
    };
  }, [itinerary, version]);
  function open(row: Item | null) {
    setEditing(row);
    setSource(row && "pdf_path" in row && row.pdf_path ? "pdf" : "link");
    resetForm((n) => n + 1);
  }
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
      refresh((n) => n + 1);
    }
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const field = (name: string) => String(fields.get(name) || "").trim();
    await run(async () => {
      const title = field("title");
      if (itinerary) {
        if (field("end") && field("end") <= field("time")) throw Error("End time must follow start time.");
        const values = {
          title,
          session_date: field("date"),
          start_time: field("time"),
          kind: field("kind") + (field("end") ? " · until " + field("end") : ""),
          published: false,
        };
        const query = editing
          ? db
              .from("itinerary_sessions")
              .update(values)
              .eq("id", editing.id)
              .eq("revision", editing.revision)
          : db.from("itinerary_sessions").insert(values);
        await query.select("id").single().throwOnError();
      } else {
        const file = fields.get("pdf");
        const upload =
          source === "pdf" && file instanceof File && file.size > 0
            ? file
            : null;
        const previous =
          editing && "pdf_path" in editing ? editing.pdf_path : null;
        const path =
          source === "pdf"
            ? upload
              ? crypto.randomUUID() + ".pdf"
              : previous
            : null;
        if (source === "pdf" && !path) throw Error("Choose a PDF.");
        if (
          upload &&
          (upload.size > 5242880 ||
            (await upload.slice(0, 5).text()) !== "%PDF-")
        )
          throw Error("Choose a PDF of up to 5 MiB.");
        const values = {
          title,
          description: field("description"),
          category: field("category"),
          competition: field("competition"),
          url: source === "link" ? field("url") : null,
          pdf_path: path,
          published: false,
        };
        const query = editing
          ? db
              .from("study_resources")
              .update(values)
              .eq("id", editing.id)
              .eq("revision", editing.revision)
          : db.from("study_resources").insert(values);
        const { data: draft } = await query.select().single().throwOnError();
        if (upload && path) {
          open(draft);
          const { error } = await bucket().upload(path, upload, {
            contentType: "application/pdf",
            cacheControl: "0",
          });
          if (error)
            throw Error(
              "Draft saved. Select the PDF again and retry the upload. " +
                error.message,
            );
        }
      }
      open(null);
      setNotice("Draft saved.");
    });
  }
  const res = editing && "category" in editing ? editing : null;
  const session = editing && "session_date" in editing ? editing : null;
  return (
    <section className="academic-panel">
      <h2>{itinerary ? "Itinerary management" : "Study resources"}</h2>
      {error && (
        <p role="alert">
          {error}{" "}
          <button
            onClick={() => {
              setError("");
              refresh((n) => n + 1);
            }}
          >
            Refresh list
          </button>
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      <form key={formKey} onSubmit={save}>
        <fieldset disabled={busy}>
          <legend>
            {editing ? "Edit" : "New"} {itinerary ? "session" : "resource"}
          </legend>
          <label>
            Title
            <input
              name="title"
              required
              maxLength={160}
              defaultValue={editing?.title}
            />
          </label>
          {itinerary ? (
            <>
              <label>
                Date
                <input
                  name="date"
                  type="date"
                  required
                  defaultValue={session?.session_date}
                />
              </label>
              <label>
                Start time (PKT)
                <input
                  name="time"
                  type="time"
                  required
                  defaultValue={session?.start_time.slice(0, 5)}
                />
              </label>
              <label>
                End time (PKT, optional)
                <input name="end" type="time" defaultValue={sessionType(session?.kind ?? "").end} />
              </label>
              <label>
                Session type
                <input
                  name="kind"
                  required
                  maxLength={80}
                  defaultValue={sessionType(session?.kind ?? "").kind}
                />
              </label>
            </>
          ) : (
            <>
              <label>
                Competition
                <select
                  aria-label="Competition"
                  required
                  name="competition"
                  defaultValue={res?.competition || ""}
                >
                  <option value="">Choose competition</option>
                  {competitions.map((c) => (
                    <option key={c} value={c}>{displayCompetition(c)}</option>
                  ))}
                </select>
              </label>
              <label>
                Resource type
                <select
                  aria-label="Resource type"
                  name="category"
                  defaultValue={res?.category}
                >
                  {Object.entries(categories).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Description
                <textarea
                  name="description"
                  maxLength={1000}
                  defaultValue={res?.description}
                />
              </label>
              <label>
                Source
                <select
                  aria-label="Source"
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                >
                  <option value="link">HTTPS link</option>
                  <option value="pdf">PDF upload</option>
                </select>
              </label>
              {source === "link" ? (
                <label>
                  HTTPS URL
                  <input
                    name="url"
                    type="url"
                    pattern="https://.+"
                    required
                    defaultValue={res?.url || ""}
                  />
                </label>
              ) : (
                <label>
                  {res?.pdf_path ? "Replacement PDF (optional)" : "PDF"} · up to
                  5 MiB
                  <input
                    name="pdf"
                    type="file"
                    accept=".pdf,application/pdf"
                    required={!res?.pdf_path}
                  />
                </label>
              )}
            </>
          )}
          {editing?.published && <p>Saving edits will unpublish this entry.</p>}
          <div className="action-strip">
            <button>Save draft</button>
            {editing && (
              <button type="button" onClick={() => open(null)}>
                Cancel edit
              </button>
            )}
          </div>
        </fieldset>
      </form>
      <h3>{itinerary ? "Sessions" : "Resource library"}</h3>
      {!rows.length && <p>No entries to display.</p>}
      {rows.map((row) => (
        <article key={row.id}>
          <h4>{displayCompetition(row.title)}</h4>
          <p>
            {"competition" in row
              ? [displayCompetition(row.competition || ""), categories[row.category]]
                  .filter(Boolean)
                  .join(" · ")
              : row.session_date +
                " · " +
                row.start_time.slice(0, 5) +
                " PKT · " +
                row.kind}{" "}
            · {row.published ? "Published" : "Draft"}
          </p>
          <div className="action-strip">
            <button
              disabled={busy}
              onClick={() => {
                open(row);
                document.querySelector(".academic-panel")?.scrollIntoView();
              }}
            >
              Edit
            </button>
            {"url" in row && row.url && (
              <a href={row.url} target="_blank" rel="noreferrer">
                Review link
              </a>
            )}
            {"pdf_path" in row && row.pdf_path && (
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    const { data, error } = await bucket().download(
                      row.pdf_path!,
                    );
                    if (error) throw error;
                    savePdf(data, displayCompetition(row.title));
                  })
                }
              >
                Download PDF
              </button>
            )}
            <button
              disabled={busy || editing?.id === row.id}
              onClick={() =>
                run(async () => {
                  await db
                    .from(table)
                    .update({ published: !row.published })
                    .eq("id", row.id)
                    .eq("revision", row.revision)
                    .select("id")
                    .single()
                    .throwOnError();
                  setNotice(
                    row.published ? "Entry unpublished." : "Entry published.",
                  );
                })
              }
            >
              {row.published ? "Unpublish" : "Publish approved entry"}
            </button>
          </div>
        </article>
      ))}
    </section>
  );
}
