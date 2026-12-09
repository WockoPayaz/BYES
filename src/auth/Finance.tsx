import { useEffect, useState, type FormEvent } from "react";
import {
  finance,
  TransferHistory,
  type Bank,
  type PaymentDetail,
} from "./Payment";
import { client } from "./config";
import { saveCsv, type State } from "./adminData";
import { states } from "./registration";
import { price } from "../event";
import { ClaimControl, TeamClaimDetail, useTeamContacts } from "./TeamClaims";

export function BankSettings() {
  const [bank, setBank] = useState<Bank | null>(null),
    [ready, setReady] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    finance<Bank | null>("bank")
      .then((b) => {
        if (active) {
          setBank(b);
          setReady(true);
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, []);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget)) as Record<
      string,
      string
    >;
    setError("");
    setMessage("");
    try {
      setBank(
        await finance<Bank>("set_bank", {
          ...values,
          iban: values.iban.replace(/\s/g, "").toUpperCase(),
          version: bank?.id ?? null,
        }),
      );
      setMessage("Bank instructions saved.");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <section>
      <h2>Bank account</h2>
      {ready && (
        <form onSubmit={save}>
          <fieldset className="proof">
            <legend>
              {bank ? "Current transfer details" : "Configure transfer details"}
            </legend>
            {(
              [
                ["bank", "Bank name"],
                ["holder", "Account holder"],
                ["iban", "IBAN"],
                ["account", "Account number (optional)"],
              ] as const
            ).map(([k, label]) => (
              <label key={k}>
                {label}
                <input
                  name={k}
                  defaultValue={bank?.[k] ?? ""}
                  required={k !== "account"}
                />
              </label>
            ))}
            <label>
              Payment instructions
              <textarea
                name="instructions"
                maxLength={2000}
                required
                defaultValue={bank?.instructions}
              />
            </label>
            <button>Save instructions</button>
          </fieldset>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
type Row = {
  id: string;
  code: string;
  name: string;
  state: State;
  due: number;
  amount: number | null;
  verified: number | null;
  refunded: number | null;
  reference: string | null;
  duplicate: boolean;
  pricing: string;
  size: number;
};
type Report = { metrics: Record<string, number>; total: number; rows: Row[] };
async function report(params: Record<string, string | boolean | number>) {
  const { data, error } = await client!.rpc("finance_report", { params });
  if (error) throw Error("Could not load the finance report.");
  return data as unknown as Report;
}
function FinanceCase({
  row,
  admin,
  userId,
  back,
}: {
  row: Row;
  admin: boolean;
  userId: string;
  back: (saved?: boolean) => void;
}) {
  const [detail, setDetail] = useState<PaymentDetail | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [decision, setDecision] = useState("approve");
  useEffect(() => {
    let active = true;
    finance<PaymentDetail>("detail", { team: row.id })
      .then((d) => {
        if (active) setDetail(d);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [row.id]);
  async function review(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!detail) return;
    setError("");
    setBusy(true);
    const values = Object.fromEntries(new FormData(e.currentTarget)) as Record<
      string,
      string
    >;
    try {
      await finance(detail.state === "confirmed" ? "refund" : decision, {
        ...values,
        team: row.id,
        payment: detail.history[0].id,
        version: detail.version,
        checked: values.checked === "on",
      });
      back(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <button className="quiet" disabled={busy} onClick={() => back()}>
        Back to finance
      </button>
      <h2>
        {row.name} · {row.code}
      </h2>
      <TeamClaimDetail team={row.id} userId={userId} admin={admin} />
      {detail && (
        <>
          <p>
            {states[detail.state][0]} · Locked team fee {price(detail.total)}
          </p>
          <TransferHistory team={row.id} detail={detail} staff />
          {(detail.state === "payment_submitted" ||
            (admin &&
              detail.state === "confirmed" &&
              detail.history[0]?.verified &&
              !detail.history[0].refund)) && (
            <form onSubmit={review}>
              <fieldset className="proof" disabled={busy}>
                <legend>
                  {detail.state === "confirmed"
                    ? "Record an approved exceptional refund"
                    : "Finance review"}
                </legend>
                {detail.state !== "confirmed" && (
                  <label>
                    Decision
                    <select
                      value={decision}
                      onChange={(e) => setDecision(e.target.value)}
                    >
                      <option value="approve">Confirm bank credit</option>
                      <option value="correct">Request correction</option>
                      <option value="reject">Reject invalid submission</option>
                    </select>
                  </label>
                )}
                {(detail.state === "confirmed" || decision === "approve") && (
                  <label>
                    {detail.state === "confirmed"
                      ? "Refund recorded (PKR)"
                      : "Credit shown in bank records (PKR)"}
                    <input
                      type="number"
                      name="amount"
                      step="0.01"
                      min="0.01"
                      required
                    />
                  </label>
                )}
                {detail.state !== "confirmed" && decision === "approve" && (
                  <>
                    <label>
                      Reference shown in bank records
                      <input name="reference" maxLength={100} required />
                    </label>
                    <label>
                      <input type="checkbox" name="checked" required /> I
                      verified the credit against the bank records.
                    </label>
                  </>
                )}
                <label>
                  Reason
                  <textarea name="reason" required maxLength={1000} />
                </label>
                <button>
                  {detail.state === "confirmed"
                    ? "Record refund"
                    : "Save review"}
                </button>
              </fieldset>
            </form>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
export function FinanceWorkspace({ admin, userId }: { admin: boolean; userId: string }) {
  const [q, search] = useState(""),
    [state, filter] = useState("payment_submitted"),
    [sort, order] = useState("newest"),
    [page, paginate] = useState(0);
  const [data, setData] = useState<Report | null>(null),
    [row, open] = useState<Row | null>(null),
    [error, setError] = useState(""),
    [revision, reload] = useState(0);
  useEffect(() => {
    let active = true;
    setData(null);
    setError("");
    const timer = setTimeout(
      () =>
        report({ q, state, sort, page })
          .then((r) => {
            if (active) setData(r);
          })
          .catch((e) => {
            if (active) setError(e.message);
          }),
      100,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [q, state, sort, page, revision]);
  const [saved, setSaved] = useState(false);
  function openPayment(item: Row) { open(item); window.scrollTo({top:0, behavior:"instant"}); }
  const claims = useTeamContacts(data?.rows.map(r=>r.id) ?? [], false, !row);
  if (row)
    return (
      <FinanceCase
        row={row}
        admin={admin}
        userId={userId}
        back={(success) => {
          setSaved(!!success);
          open(null);
          reload((n) => n + 1);
        }}
      />
    );
  return (
    <section>
      <h2>Finance</h2>
      {saved && <p role="status">Finance decision recorded.</p>}
      {data && (
        <div className="metrics finance-metrics">
          {[
            "Verified revenue",
            "Outstanding PKR",
            "Pending reviews",
            "Confirmed teams",
            "Confirmed participants",
            "Early bird PKR",
            "Regular PKR",
            "Recorded refunds PKR",
          ].map((label) => (
            <div key={label}>
              <span>{label}</span>
              <strong>
                {label === "Verified revenue"
                  ? price(data.metrics[label])
                  : data.metrics[label].toLocaleString()}
              </strong>
            </div>
          ))}
        </div>
      )}
      <div className="filter-grid">
        <label className="search">
          Search payments
          <input
            type="search"
            value={q}
            onChange={(e) => {
              search(e.target.value);
              paginate(0);
            }}
            placeholder="Team, ID or reference"
          />
        </label>
        <label>
          Payment status
          <select
            value={state}
            onChange={(e) => {
              filter(e.target.value);
              paginate(0);
            }}
          >
            <option value="">All payments</option>
            {(
              [
                "payment_submitted",
                "awaiting_payment",
                "payment_changes_required",
                "confirmed",
                "rejected",
              ] as State[]
            ).map((s) => (
              <option key={s} value={s}>
                {states[s][0]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Sort by
          <select
            value={sort}
            onChange={(e) => {
              order(e.target.value);
              paginate(0);
            }}
          >
            <option value="oldest">Oldest receipt first</option>
            <option value="newest">Newest receipt first</option>
            <option value="name">Team name</option>
          </select>
        </label>
      </div>
      <button className="quiet" onClick={() => { reload((n) => n + 1); claims.refresh(); }}>
        Refresh
      </button>{" "}
      <button
        className="quiet"
        disabled={!data?.total}
        onClick={async () => {
          try {
            const { rows } = await report({ q, state, sort, export: true });
            saveCsv(
              [
                [
                  "Application ID",
                  "Team",
                  "Status",
                  "Participants",
                  "Pricing",
                  "Locked PKR",
                  "Reported PKR",
                  "Verified PKR",
                  "Refund PKR",
                  "Reference",
                ],
                ...rows.map((r) => [
                  r.code,
                  r.name,
                  r.state,
                  r.size,
                  r.pricing,
                  r.due,
                  r.amount,
                  r.verified,
                  r.refunded,
                  r.reference,
                ]),
              ],
              "byes-finance.csv",
            );
          } catch (e) {
            setError((e as Error).message);
          }
        }}
      >
        Export financial CSV
      </button>
      {error && <p role="alert">{error}</p>}
      {data && (
        <>
          {claims.error && <p role="alert">{claims.error} <button className="quiet" onClick={claims.refresh}>Refresh assignments</button></p>}
          <div className="table-scroll mobile-cases">
            <table role="table">
              <caption>
                {data.total} matching{" "}
                {data.total === 1 ? "payment" : "payments"}
              </caption>
              <thead role="rowgroup">
                <tr role="row">
                  <th scope="col" role="columnheader">Team</th>
                  <th scope="col" role="columnheader">Status</th>
                  <th scope="col" role="columnheader">Team fee</th>
                  <th scope="col" role="columnheader">Transfer reference</th>
                  <th scope="col" role="columnheader">Communication owner</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {data.rows.map((r) => (
                  <tr key={r.id} role="row">
                    <th scope="row" role="rowheader">
                      <button className="case-link" onClick={() => openPayment(r)}>
                        {r.name || r.code}
                      </button>
                      <button className="queue-action" onClick={() => openPayment(r)}>
                        View payment
                      </button>
                      <small>{r.code}</small>
                    </th>
                    <td role="cell" className="case-status"><span className="mobile-cell-label" aria-hidden="true">Status</span><span className="case-status-value">{states[r.state][0]}</span></td>
                    <td role="cell"><span className="mobile-cell-label" aria-hidden="true">Team fee</span>
                      {price(r.due)}
                      {r.amount !== null && r.amount !== r.due && (
                        <small>Amount mismatch</small>
                      )}
                    </td>
                    <td role="cell"><span className="mobile-cell-label" aria-hidden="true">Transfer reference</span>
                      {r.reference || "—"}
                      {r.duplicate && <small>Duplicate reference</small>}
                    </td>
                    <td role="cell" className="case-owner"><span className="mobile-cell-label" aria-hidden="true">Communication owner</span>{claims.rows.find(c=>c.team===r.id) ? <ClaimControl row={claims.rows.find(c=>c.team===r.id)!} userId={userId} admin={admin} onChange={claims.refresh}/> : claims.loading ? "Loading…" : "Unavailable"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pagination">
            <button disabled={!page} onClick={() => paginate(page - 1)}>
              Previous
            </button>
            <span>
              Page {page + 1} of {Math.max(1, Math.ceil(data.total / 20))}
            </span>
            <button
              disabled={(page + 1) * 20 >= data.total}
              onClick={() => paginate(page + 1)}
            >
              Next
            </button>
          </div>
        </>
      )}
    </section>
  );
}
