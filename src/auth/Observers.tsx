import { useEffect, useState } from "react";
import { observerUrl, price } from "../event";
import { client } from "./config";
import { DocumentPreview } from "./DocumentPreview";
import { date } from "./adminData";
import type { Json } from "./database.types";
import type { Pass } from "./pass";

type Observer = {
  id: string;
  code: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  fee_pkr: number;
  registered_at: string;
  verified_at: string | null;
  reference: string | null;
  sent_at: string | null;
};
type Page = { total: number; rows: Observer[] };

async function request<T>(operation: string, params: Json) {
  const { data, error } = await client!.rpc("observer_admin", { operation, params });
  if (error || !data) throw Error();
  return data as T;
}

function emailLink(row: Observer) {
  if (!row.email) return;
  const [name, domain] = row.email.split("@");
  const subject = "BYES 2026 · Observer " + (row.verified_at ? "pass" : "payment instructions") + " · " + row.code;
  return "mailto:" + encodeURIComponent(name) + "@" + domain + "?subject=" + encodeURIComponent(subject);
}

type Identity = { document_type: string; photo: string | null; birth_date: string; institution: string | null } | { completion_token: string };

function IdentityDetails({ id }: { id: string }) {
  const [details, setDetails] = useState<Identity | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!details) return;
    const hide = () => setDetails(null);
    const timer = window.setTimeout(hide, 60000);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [details]);

  async function toggle() {
    if (details) return setDetails(null);
    setBusy(true);
    setError("");
    try {
      const result = await client!.rpc("observer_identity", { observer_id: id });
      if (result.error || !result.data) throw Error();
      if (!document.hidden) setDetails(result.data as Identity);
    } catch {
      setError("Couldn’t load identity details. Check your access and retry.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button className="quiet" aria-expanded={!!details} disabled={busy} onClick={toggle}>
        {busy ? "Loading…" : details ? "Hide identity details" : "View identity details"}
      </button>
      {error && <p role="alert">{error}</p>}
      {details && ("completion_token" in details ? (
        <div>
          This observer registered before ID collection. Email this one-use link to the registered address.
          <input readOnly aria-label="Private completion link" onFocus={e => e.currentTarget.select()}
            value={location.origin + observerUrl + "#complete=" + details.completion_token} />
        </div>
      ) : (
        <dl>
          <dt>{details.document_type}</dt>
          <dd>{details.photo
            ? <DocumentPreview url={"data:image/jpeg;base64," + details.photo} alt={details.document_type + " photo"} />
            : "Photo removed"}</dd>
          <dt>Date of birth</dt>
          <dd>{date(details.birth_date)}</dd>
          {details.institution && <><dt>Institution</dt><dd>{details.institution}</dd></>}
        </dl>
      ))}
    </div>
  );
}

export function Observers({ organizer, finance }: { organizer: boolean; finance: boolean }) {
  const [search, setSearch] = useState("");
  const [stage, setStage] = useState("");
  const [page, setPage] = useState(0);
  const [results, setResults] = useState<Page | null>(null);
  const [attempt, reload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    setResults(null);
    setError("");
    const timer = setTimeout(async () => {
      try {
        const data = await request<Page>("list", { search, stage, page });
        if (!active) return;
        if (page > 0 && !data.rows.length) setPage(page - 1);
        else setResults(data);
      } catch {
        if (active) setError("Couldn’t load observers. Check your access and refresh.");
      }
    }, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [attempt, search, stage, page]);

  async function act(row: Observer, action: "verify" | "pass" | "sent", form?: FormData) {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (action === "pass") {
        const pass = await request<Pass>("pass", { id: row.id });
        const { savePass } = await import("./pass");
        await savePass(pass);
        setNotice("Attach " + row.code + "-admission.pdf to your email to " + row.email + ".");
        return;
      }
      await request(action, {
        id: row.id,
        ...(form && {
          reference: String(form.get("reference")),
          amount: Number(form.get("amount")),
          checked: form.has("checked"),
        }),
      });
      setNotice(row.code + (action === "verify" ? " payment verified." : " marked as emailed."));
      reload(n => n + 1);
    } catch {
      setError(action === "verify"
        ? "Couldn’t confirm the credit. Check the amount and unique bank reference, then refresh."
        : "Couldn’t complete this action. Refresh to check the current status.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <div className="case-heading">
        <h2>Solo observers</h2>
        <button className="quiet" disabled={busy} onClick={() => reload(n => n + 1)}>Refresh</button>
      </div>
      {organizer
        ? <p>Email payment instructions with the observer ID. Once finance verifies the transfer, download the pass, attach it to your email and mark it as sent.</p>
        : <p>Find the observer ID from the payment email and verify the credit against the bank records.</p>}
      <div className="action-strip observer-filters">
        <label>Search observers
          <input type="search" placeholder={organizer ? "Name, email, phone or ID" : "Observer ID"} maxLength={254}
            value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} />
        </label>
        <label>Status
          <select value={stage} onChange={e => { setStage(e.target.value); setPage(0); }}>
            <option value="">All observers</option>
            <option value="pending">Awaiting payment</option>
            <option value="paid">Ready to email</option>
            <option value="sent">Pass emailed</option>
          </select>
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      <p role="status">{busy ? "Working…" : notice}</p>
      {!results && !error && <p>Loading observers…</p>}
      {results && (
        <>
          <p>{results.total} {results.total === 1 ? "registration" : "registrations"}</p>
          {results.rows.map(row => (
            <article key={row.id} className="observer-record">
              <div>
                <h3>{row.full_name || row.code}</h3>
                <div>{organizer && row.code + " · "}{date(row.registered_at)}</div>
                {row.email && <a href={emailLink(row)}>{row.email}</a>}
                {row.phone && <div>{row.phone}</div>}
                {organizer && <IdentityDetails id={row.id} />}
              </div>
              <div>
                <strong>{price(row.fee_pkr)} · {row.verified_at ? "Verified" : "Awaiting payment"}</strong>
                {row.reference && <div>Bank reference {row.reference}</div>}
                {row.sent_at && <div>Pass emailed on {date(row.sent_at)}</div>}
                {!row.verified_at && finance && (
                  <details>
                    <summary>Verify payment</summary>
                    <form onSubmit={e => {
                      e.preventDefault();
                      void act(row, "verify", new FormData(e.currentTarget));
                    }}>
                      <label>Bank reference<input name="reference" maxLength={100} required /></label>
                      <label>Credit in PKR<input name="amount" type="number" inputMode="numeric"
                        min={row.fee_pkr} max={row.fee_pkr} required /></label>
                      <label><input type="checkbox" name="checked" required /> I verified this credit in the bank records.</label>
                      <button disabled={busy}>Confirm payment</button>
                    </form>
                  </details>
                )}
                {row.verified_at && organizer && (
                  <div className="action-strip">
                    <button disabled={busy} onClick={() => act(row, "pass")}>Download pass</button>
                    {!row.sent_at && <button className="quiet" disabled={busy} onClick={() => {
                      if (window.confirm("Have you emailed the pass to " + row.email + "?")) void act(row, "sent");
                    }}>Mark as emailed</button>}
                  </div>
                )}
              </div>
            </article>
          ))}
          {results.total > 20 && <div className="pagination">
            <button disabled={!page || busy} onClick={() => setPage(page - 1)}>Previous</button>
            <span>Page {page + 1} of {Math.ceil(results.total / 20)}</span>
            <button disabled={(page + 1) * 20 >= results.total || busy} onClick={() => setPage(page + 1)}>Next</button>
          </div>}
        </>
      )}
    </section>
  );
}
