import { useState } from "react";
import { client } from "./config";
import type { Detail } from "./adminData";
import { price } from "../event";

type Mode = "add" | "remove" | "settle";
const errors = ["No seats available", "Invalid team size", "Payment or application locked",
  "Check eligibility, contact and education", "Member already checked in", "Enter a member name"];

export function Roster({ item, saved }: { item: Detail; saved: (message: string) => void }) {
  const [mode, setMode] = useState<Mode | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [enrollment, setEnrollment] = useState("enrolled");
  const paid = item.state === "confirmed";
  if (!["draft", "submitted", "under_review", "changes_required", "awaiting_payment", "waitlisted", "confirmed"].includes(item.state))
    return item.state.startsWith("payment_") ? <p>Resolve the receipt review before changing members.</p> : null;
  if (paid && item.net == null) return <p>Roster locked. Check the verified payment or refund.</p>;
  const count = item.size + (mode === "add" ? 1 : mode === "remove" ? -1 : 0);
  const total = count * item.rate;
  const balance = total - (item.net ?? 0);
  const difference = (value: number) => value > 0 ? price(value) + " to collect" : value < 0 ? price(-value) + " credit" : "Settled";
  const open = (value: Mode) => { setError(""); setEnrollment("enrolled"); setMode(value); };
  async function submit(form: HTMLFormElement) {
    if (!mode || busy) return;
    const fields = new FormData(form);
    const get = (key: string) => String(fields.get(key) ?? "").trim();
    if (!get("reason") || (mode === "add" && !get("name"))) { setError("Complete the required fields."); return; }
    setBusy(true);
    try {
      const result = await client!.rpc("edit_roster", { params: {
        team: item.id, version: item.version, operation: mode, reason: get("reason"),
        member: get("member"), name: get("name"), dob: get("dob"), phone: get("phone"),
        enrollment, grade: get("grade"), institution: get("institution"),
        checked: fields.has("checked"), amount: balance,
      }});
      if (result.error) {
        setError(errors.includes(result.error.message) ? result.error.message : "Could not confirm the change. Reload the application and check the roster.");
        return;
      }
      setMode(null);
      saved(mode === "settle" ? "Manual settlement recorded." : "Roster updated. " + count + " members · " + price(total));
    } catch { setError("Connection interrupted. Reload to verify the change."); }
    finally { setBusy(false); }
  }
  return <section className="member-review">
    <h3>Manage team</h3>
    <p>{item.size} of {item.max_team} members · {price(item.rate)} each{item.state === "draft" && " (estimated)"}</p>
    {paid && <p>Net paid {price(item.net!)} · <strong>{difference(item.size * item.rate - item.net!)}</strong></p>}
    <div className="action-strip">
      <button className="primary" disabled={item.size >= item.max_team} onClick={() => open("add")}>Add member</button>
      <button disabled={item.size <= item.min_team} onClick={() => open("remove")}>Remove member</button>
      {paid && item.total_pkr !== item.net && <button onClick={() => open("settle")}>Record settlement</button>}
    </div>
    {mode && <dialog aria-labelledby="roster-title" ref={d => { if (d && !d.open) d.showModal(); }}
      onCancel={e => { e.preventDefault(); if (!busy) setMode(null); }}>
      <form onSubmit={e => { e.preventDefault(); void submit(e.currentTarget); }}>
        <h3 id="roster-title">{{add:"Add member",remove:"Remove member",settle:"Record manual settlement"}[mode]}</h3>
        <p>{item.name} · {item.size} → {count} members</p>
        {mode === "add" && <>
          <label>Full name<input required name="name" maxLength={160}/></label>
          {paid ? <>
            <label>Date of birth<input required type="date" name="dob"/></label>
            <label>Phone<input required type="tel" name="phone" maxLength={40}/></label>
            <label>Education<select value={enrollment} onChange={e => setEnrollment(e.target.value)}>
              <option value="enrolled">Enrolled</option><option value="private">Private candidate</option><option value="not_enrolled">Not enrolled</option>
            </select></label>
            {enrollment !== "not_enrolled" && <>
              <label>Institution<input name="institution" maxLength={160}/></label>
              <label>Grade or year<input required name="grade" maxLength={80}/></label>
            </>}
            <label><input type="checkbox" name="checked" required/> I checked this member’s age proof and eligibility in person.</label>
            <p>The added seat becomes available for check-in after payment is recorded.</p>
          </> : <p>{item.state === "draft" ? "The leader completes this member’s details in the draft." : "The leader must complete this member’s details and upload proof. Payment pauses until the team passes review again."}</p>}
        </>}
        {mode === "remove" && <>
          <label>Member<select required name="member" defaultValue="">
            <option disabled value="">Select a member</option>
            {item.members.map((p,i) => !p.leader && <option key={p.id} value={p.id}>{i+1} · {p.name || "Unnamed member"}</option>)}
          </select></label>
          <p>This removes the selected member and queues their proof for deletion. The leader stays on the team.</p>
        </>}
        <p>{item.state === "draft" ? "Estimate" : "Team fee"} · {price(item.size * item.rate)} → <strong>{price(total)}</strong></p>
        {paid && <p>{difference(balance)}. No money moves automatically.</p>}
        {mode === "settle" && <label><input type="checkbox" required name="checked"/> I verified the full {balance > 0 ? "extra payment" : "credit repayment"} of {price(Math.abs(balance))}.</label>}
        <label>{mode === "settle" ? "Settlement reference" : "Reason for change"}<textarea name="reason" required maxLength={300}/></label>
        {error && <p role="alert">{error}</p>}
        <div className="action-strip">
          <button className="primary" disabled={busy}>{busy ? "Saving…" : mode === "settle" ? "Record settlement" : "Confirm change"}</button>
          <button type="button" disabled={busy} onClick={() => setMode(null)}>Cancel</button>
        </div>
      </form>
    </dialog>}
  </section>;
}
