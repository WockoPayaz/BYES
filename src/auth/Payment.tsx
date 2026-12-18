import { useEffect, useState, type FormEvent } from "react";
import { client } from "./config";
import { compress, proofRequest, states } from "./registration";
import { price } from "../event";
import type { Json } from "./database.types";
import type { State } from "./adminData";

export type Bank = {
  id: string;
  bank: string;
  holder: string;
  iban: string;
  account: string | null;
  instructions: string;
};
export type Transfer = {
  id: string;
  reference: string;
  amount: number | null;
  paid_on: string;
  method: string;
  at: string;
  outcome: State | null;
  reason: string | null;
  reviewed: string | null;
  verified_reference: string | null;
  reviewer: string | null;
  verified: number | null;
  refund: number | null;
  duplicate: boolean;
  bank: Bank | null;
};
export type PaymentDetail = {
  net?: number | null;
  bank: Bank | null;
  unit: number;
  total: number;
  version: string;
  state: State;
  history: Transfer[];
};
export async function finance<T>(operation: string, params: Json = {}) {
  const { data, error } = await client!.rpc("finance_action", {
    operation,
    params,
  });
  if (error) {
    if (operation === "approve" && error.code === "23505" && error.message.includes("verified_reference_once"))
      throw Error("This bank transaction reference has already been verified. Check the reference against the bank statement before approving this transfer.");
    const messages: Record<string, string> = {
      "Review changed": "Another reviewer updated this transfer. Refresh the record before continuing.",
      "Already reviewed": "This transfer already has a decision. Refresh to see the latest review.",
      "Verify bank credit against locked team fee": "Check the credited amount and reference against the locked team fee, then confirm the bank credit.",
      "Refresh payment instructions": "Payment details have changed. Refresh the instructions before submitting.",
      "Bank settings changed": "Bank instructions have changed. Reload them before saving.",
      "Check transfer fields": "Check the amount, payment date, method and transaction reference.",
      "Independent finance review required": "A different authorized finance reviewer must review this transfer.",
    };
    throw Error(messages[error.message] ?? "Could not complete the payment request. Refresh the record and try again.");
  }
  return data as T;
}
function PrivateImage({ blob }: { blob: Blob }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return (
    url && (
      <img
        className="proof-preview"
        src={url}
        alt="Transfer receipt for readability check"
      />
    )
  );
}
export function TransferHistory({
  detail,
  team,
  staff = false,
}: {
  detail: PaymentDetail;
  team: string;
  staff?: boolean;
}) {
  const [preview, setPreview] = useState<{ id: string; blob: Blob } | null>(
    null,
  );
  const [error, setError] = useState("");
  return (
    <>
      {detail.state === "confirmed" && detail.net != null && <>
        <p>Net paid including manual adjustments · {price(detail.net)}</p>
        {detail.total > detail.net && <p role="status">Extra payment due · {price(detail.total - detail.net)}. Contact BYES to settle. Added seats appear on the admission pass after settlement.</p>}
        {detail.total < detail.net && <p role="status">Team credit · {price(detail.net - detail.total)}. Contact BYES for manual settlement.</p>}
      </>}
      {detail.history.map((p) => (
        <section key={p.id} className="proof">
          <h4>
            {p.method || "Transfer"} ·{" "}
            {p.amount === null ? "Amount unavailable" : price(p.amount)}
          </h4>
          <p>
            {p.paid_on} · Reference {p.reference}
          </p>
          {p.verified == null && p.amount !== detail.total && (
            <p>Reported amount differs from the locked team fee.</p>
          )}
          {p.duplicate && (
            <p>This reference also appears on another team’s submission.</p>
          )}
          {p.outcome && (
            <p>
              {states[p.outcome][0]} · {p.reason}
            </p>
          )}
          {staff && p.reviewed && (
            <p>
              Reviewed{" "}
              {new Date(p.reviewed).toLocaleString("en-GB", {
                timeZone: "Asia/Karachi",
              })}{" "}
              · PKT · Officer {p.reviewer}
            </p>
          )}
          {p.verified !== null && (
            <p>
              Verified bank credit {price(p.verified)} · {p.verified_reference}
            </p>
          )}
          {p.refund && <p>Exceptional refund recorded · {price(p.refund)}</p>}
          {staff && p.bank && (
            <details>
              <summary>Instructions at submission</summary>
              <p>
                {p.bank.bank} · {p.bank.holder} · {p.bank.iban} {p.bank.account}
              </p>
              <p>{p.bank.instructions}</p>
            </details>
          )}
          <button
            className="quiet"
            onClick={async () => {
              if (preview?.id === p.id) {
                setPreview(null);
                return;
              }
              try {
                setError("");
                const blob = await proofRequest(
                  "receipt-preview",
                  team,
                  0,
                  undefined,
                  undefined,
                  undefined,
                  { "x-payment": p.id },
                );
                if (blob instanceof Blob) setPreview({ id: p.id, blob });
              } catch {
                setError("Receipt unavailable. Refresh and retry.");
              }
            }}
          >
            {preview?.id === p.id ? "Hide receipt" : "Preview receipt"}
          </button>
          {preview?.id === p.id && <PrivateImage blob={preview.blob} />}
        </section>
      ))}
      {error && <p role="alert">{error}</p>}
    </>
  );
}
export function ParticipantPayment({
  team,
  state,
  refresh,
  refreshVersion,
}: {
  team: string;
  state: State;
  refresh: () => void;
  refreshVersion: number;
}) {
  const [detail, setDetail] = useState<PaymentDetail | null>(null),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [attempt, reload] = useState(0);
  const [file, setFile] = useState<Blob | null>(null),
    [busy, setBusy] = useState(false),
    [progress, setProgress] = useState(0);
  useEffect(() => {
    let active = true;
    finance<PaymentDetail>("detail", { team })
      .then((d) => {
        if (active) setDetail(d);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [team, state, attempt, refreshVersion]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail?.bank || !file) return;
    const values = Object.fromEntries(
      new FormData(event.currentTarget),
    ) as Record<string, string>;
    setBusy(true);
    setError("");
    setProgress(0);
    setMessage("Uploading receipt");
    try {
      const receipt = await proofRequest(
        "receipt-upload",
        team,
        0,
        undefined,
        file,
        setProgress,
        {
          "x-bank-version": detail.bank.id,
          "x-application-version": detail.version,
        },
      );
      if (typeof receipt !== "string")
        throw Error("Receipt upload interrupted. Retry your transfer.");
      await finance("submit", {
        ...values,
        team,
        bank: detail.bank.id,
        version: detail.version,
        receipt,
      });
      setFile(null);
      setMessage("Transfer submitted for finance review.");
      refresh();
    } catch (e) {
      setMessage("");
      reload((n) => n + 1);
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const bank = detail?.bank;
  return (
    <section id="payment">
      <h3>
        {state === "confirmed" || state === "payment_submitted"
          ? "Payment history"
          : "Combined payment instructions"}
      </h3>
      {!detail && !error && <p role="status">Loading payment details…</p>}
      {error && (
        <p role="alert">
          {error}{" "}
          <button
            className="quiet"
            onClick={() => {
              setError("");
              reload((n) => n + 1);
            }}
          >
            Refresh
          </button>
        </p>
      )}
      {detail && (
        <>
          <p>
            {price(detail.unit)} per participant · {price(detail.total)} for
            your team
          </p>
          {!bank ? (
            <p>The organizer will provide bank instructions here.</p>
          ) : (
            <>
              <details
                open={
                  state === "awaiting_payment" ||
                  state === "payment_changes_required"
                }
              >
                <summary>Bank transfer details</summary>
                <dl className="team-facts">
                  {Object.entries({
                    Bank: bank.bank,
                    "Account holder": bank.holder,
                    IBAN: bank.iban,
                    "Account number": bank.account,
                  })
                    .filter(([, v]) => v)
                    .map(([k, v]) => (
                      <div key={k}>
                        <dt>{k}</dt>
                        <dd>{v}</dd>
                      </div>
                    ))}
                </dl>
                <button
                  className="quiet"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(bank.iban);
                      setMessage("IBAN copied.");
                    } catch {
                      setError("Select the IBAN above to copy it manually.");
                    }
                  }}
                >
                  Copy IBAN
                </button>
                <button
                  className="quiet"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        [bank.bank, bank.holder, bank.iban, bank.account]
                          .filter(Boolean)
                          .join("\n"),
                      );
                      setMessage("Bank details copied.");
                    } catch {
                      setError(
                        "Select the bank details above to copy them manually.",
                      );
                    }
                  }}
                >
                  Copy bank details
                </button>
                <p className="bank">{bank.instructions}</p>
              </details>
              {state === detail.state &&
                ["awaiting_payment", "payment_changes_required"].includes(
                  detail.state,
                ) && (
                  <form onSubmit={submit}>
                    <fieldset disabled={busy} className="proof">
                      <legend>Submit one team transfer</legend>
                      <label>
                        Payment method
                        <select name="method">
                          <option>Bank transfer</option>
                          <option>JazzCash</option>
                          <option>Easypaisa</option>
                        </select>
                      </label>
                      <label>
                        Transaction reference
                        <input name="reference" required maxLength={100} />
                      </label>
                      <label>
                        Transferred amount (PKR)
                        <input
                          name="amount"
                          type="number"
                          min="0.01"
                          step="0.01"
                          required
                        />
                      </label>
                      <label>
                        Transaction date
                        <input name="date" type="date" required />
                      </label>
                      <label>
                        {file ? "Replace receipt image" : "Receipt image"}
                        <input
                          type="file"
                          accept="image/png,image/jpeg"
                          onChange={async (e) => {
                            const chosen = e.target.files?.[0];
                            if (!chosen) return;
                            setError("");
                            setFile(null);
                            setBusy(true);
                            try {
                              setFile(await compress(chosen));
                            } catch (e) {
                              setError((e as Error).message);
                            } finally {
                              setBusy(false);
                            }
                          }}
                        />
                      </label>
                      {file && <PrivateImage blob={file} />}
                      <button disabled={!file}>
                        {error ? "Retry submission" : "Submit transfer"}
                      </button>
                    </fieldset>
                  </form>
                )}
            </>
          )}
          <TransferHistory detail={detail} team={team} />
        </>
      )}
      {message && (
        <p role="status">
          {message}
          {busy ? " · " + progress + "%" : ""}
        </p>
      )}
    </section>
  );
}
