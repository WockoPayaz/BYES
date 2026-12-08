import { useState } from "react";
import { client } from "./config";
import type { Detail } from "./adminData";

type Result = { deleted?: boolean; pending?: number | null; error?: string };
async function request(body: Record<string, unknown>): Promise<Result> {
  const { data, error } = await client!.functions.invoke<Result>("admin-registration-delete", { body });
  if (error) throw Error("Request outcome uncertain. Refresh applications and retry file cleanup before repeating a deletion.");
  if (!data || data.error) throw Error(data?.error || "No response received.");
  return data;
}

export function PurgeTestRegistration({ item, finished }: { item: Detail; finished: (message: string) => void }) {
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [reason, setReason] = useState("");
  const [testOnly, setTestOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const code = item.code || item.id;
  const ready = confirmation === code && !!reason.trim() && testOnly && !busy;
  async function remove() {
    if (!ready) return;
    setBusy(true);
    setError("");
    try {
      const result = await request({ operation: "delete", team: item.id, version: item.version, confirmation, reason: reason.trim(), test_only: testOnly });
      if (!result.deleted) throw Error("Deletion was not verified. Reload the application.");
      finished(result.pending === 0 ? "Test registration permanently deleted. Seats released and private files removed." : "Registration deleted and seats released. Private file cleanup is still pending; use Retry deleted-file cleanup in Applications.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="test-purge">
      <h3>Test registration cleanup</h3>
      <p>Super Admin only. Permanently remove a test registration, including its roster, payment records and admission pass. This does not refund money or delete the leader’s Google account.</p>
      <button type="button" className="danger-action" onClick={() => { setConfirmation(""); setReason(""); setTestOnly(false); setError(""); setOpen(true); }}>Delete test registration</button>
      {open && <dialog aria-labelledby="purge-title" ref={el => { if (el && !el.open) el.showModal(); }} onCancel={e => { e.preventDefault(); if (!busy) setOpen(false); }}>
        <form onSubmit={e => { e.preventDefault(); void remove(); }}>
          <h3 id="purge-title">Permanently delete test registration?</h3>
          <p><strong>{item.name || "Unnamed team"}</strong> · {code}</p>
          <p>This cannot be undone. It releases {item.reserved} held seats, removes participants, receipts, payment references, notices, passes and attendance, and retains security audit records. Do not use it for a genuine paid registration.</p>
          <label>Type this exact ID to confirm: <strong>{code}</strong><input value={confirmation} onChange={e => setConfirmation(e.target.value)} autoComplete="off" required disabled={busy} /></label>
          <label>Reason for deletion<textarea value={reason} onChange={e => setReason(e.target.value)} maxLength={500} required disabled={busy} /></label>
          <label><input type="checkbox" checked={testOnly} onChange={e => setTestOnly(e.target.checked)} required disabled={busy} /> I confirm this is a test registration with no genuine payment requiring reconciliation or refund.</label>
          {error && <p role="alert">{error}</p>}
          <div className="action-strip">
            <button className="danger-action" type="submit" disabled={!ready}>{busy ? "Deleting…" : "Permanently delete"}</button>
            <button type="button" className="quiet" disabled={busy} onClick={() => setOpen(false)}>Go back</button>
          </div>
        </form>
      </dialog>}
    </section>
  );
}

export function RetryPurgeFiles() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function retry() {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      const result = await request({ operation: "cleanup" });
      setMessage(result.pending === 0 ? "No deleted-registration files pending cleanup." : result.pending == null ? "Cleanup status unavailable; retry later." : result.pending + " private files remain pending; retry cleanup.");
    } catch(e) {
      setMessage((e as Error).message);
    } finally { setBusy(false); }
  }
  return <div className="test-purge-cleanup"><button type="button" className="quiet" disabled={busy} onClick={() => void retry()}>{busy ? "Cleaning files…" : "Retry deleted-file cleanup"}</button>{message && <p role="status">{message}</p>}</div>;
}
