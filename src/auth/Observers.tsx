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

function whatsappNumber(phone: string | null) {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "").replace(/^00/, "");
  if (/^03\d{9}$/.test(digits)) return "92" + digits.slice(1);
  if (/^3\d{9}$/.test(digits)) return "92" + digits;
  return /^[1-9]\d{7,14}$/.test(digits) ? digits : "";
}

function ObserverPass({ row, disabled }: { row: Observer; disabled: boolean }) {
  const [file, setFile] = useState<File | null>(null);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");
  const number = whatsappNumber(row.phone);
  const canShare = file && typeof navigator.share === "function" && navigator.canShare?.({ files: [file] });
  const download = (pdf: File) => {
    const link = document.createElement("a");
    const url = URL.createObjectURL(pdf);
    link.href = url;
    link.download = pdf.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };
  async function prepare(save: boolean) {
    if (!row.verified_at || working) return;
    setWorking(true);
    setMessage("");
    try {
      let pdf = file;
      if (!pdf) {
        const pass = await request<Pass>("pass", { id: row.id });
        if (!pass.observer || !pass.confirmed || !pass.token || pass.registration !== row.code) throw Error();
        const { renderPass } = await import("./pass");
        pdf = new File([await renderPass(pass)], row.code + "-admission.pdf", { type: "application/pdf" });
        setFile(pdf);
      }
      if (save) download(pdf);
    } catch {
      setMessage("Couldn’t generate the pass. Refresh and check payment status.");
    } finally {
      setWorking(false);
    }
  }
  async function share() {
    if (!file || working) return;
    setWorking(true);
    setMessage("");
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError"))
        setMessage("File sharing unavailable. Download the PDF and attach it in WhatsApp.");
    } finally {
      setWorking(false);
    }
  }
  return <>
    <div className="action-strip">
      {!file && <button className="primary" disabled={disabled || working} onClick={() => void prepare(false)}>Generate WhatsApp pass</button>}
      {canShare && <button className="primary" disabled={disabled || working} onClick={() => void share()}>Share PDF</button>}
      <button disabled={disabled || working} onClick={() => void prepare(true)}>Download pass</button>
    </div>
    {working && <p role="status">Preparing pass…</p>}
    {message && <p role="alert">{message}</p>}
    {file && <div className="proof">
      <strong>Receipt &amp; QR pass · {row.code}</strong>
      {canShare && <p>Tap Share PDF, choose WhatsApp and check the recipient against {row.phone || row.full_name}.</p>}
      <p>To send manually, download the PDF and attach it as a document in WhatsApp.</p>
      {number && <a target="_blank" rel="noopener noreferrer" href={"https://wa.me/" + number + "?text=" +
        encodeURIComponent("Your BYES observer payment is confirmed. Please show the QR pass at check-in. Keep it private.")}>
        Open WhatsApp chat · {row.phone}
      </a>}
    </div>}
  </>;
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

export function Observers({ admin, organizer, finance }: { admin: boolean; organizer: boolean; finance: boolean }) {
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

  const [cardStatus, setCardStatus] = useState("");
  const [exporting, setExporting] = useState(false);
  async function exportCards(certificates: boolean) {
    setExporting(true);
    setCardStatus("Loading all payment-verified observers…");
    try {
      const { exportObserverFronts } = await import("./cards.js");
      setCardStatus(await exportObserverFronts(setCardStatus, pageNumber =>
        request<Page>("list", {search: "", stage: "", page: pageNumber}), certificates
      ));
    } catch (err) {
      setCardStatus((err instanceof Error && err.message) || "Could not export observers. Refresh and retry.");
    } finally {
      setExporting(false);
    }
  }

  async function act(row: Observer, action: "verify" | "sent", form?: FormData) {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await request(action, {
        id: row.id,
        ...(form && {
          reference: String(form.get("reference")),
          amount: Number(form.get("amount")),
          checked: form.has("checked"),
        }),
      });
      setNotice(row.code + (action === "verify" ? " payment verified." : " marked as sent."));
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
        <div className="action-strip">
          <button className="quiet" disabled={busy} onClick={() => reload(n => n + 1)}>Refresh</button>
          {admin && <button className="primary" disabled={busy || exporting} onClick={() => exportCards(false)}>
            Export all verified observer fronts (PNG ZIP)
          </button>}
          {admin && <button className="quiet" disabled={busy || exporting} onClick={() => exportCards(true)}>
            Export all verified observer certificates (PDF ZIP)
          </button>}
        </div>
      </div>
      {admin && <p role="status">{cardStatus || "Card and certificate exports include all verified payments, whether the pass has been sent or not."}</p>}
      {organizer
        ? <p>Email payment instructions with the observer ID. After payment verification, share the receipt and QR pass by WhatsApp or email. Mark it as sent after delivery.</p>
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
            <option value="paid">Ready to send</option>
            <option value="sent">Pass sent</option>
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
                {row.sent_at && <div>Pass sent on {date(row.sent_at)}</div>}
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
                  <div>
                    <ObserverPass row={row} disabled={busy} />
                    {!row.sent_at && <button className="quiet" disabled={busy} onClick={() => {
                      if (window.confirm("Have you sent the pass to " + row.full_name + " (" + row.code + ") by WhatsApp or email?")) void act(row, "sent");
                    }}>Mark as sent</button>}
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
