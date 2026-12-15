import { Register, useRegistrationOpen } from "../components/Summit";
import { accountsEnabled, project, publishableKey } from "../accountConfig";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { ObserverRegistration } from "./ObserverRegistration";
import {
  available,
  cutoffs,
  dateLabel,
  observerFee,
  observerUrl,
  price,
  registrationPhase,
  summit as e,
  teamSize,
} from "../event";
import { ageDocumentsLabel, policies, registrationSteps } from "./content";

function useClock() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
function Countdown() {
  const now = useClock();
  const phase = registrationPhase(now);
  if (!available || phase === "closed")
    return (
      <div className="clock">
        <p className="mono">Registration closed</p>
        <p>Check the portal for existing applications.</p>
      </div>
    );
  const seconds = Math.max(
    0,
    Math.ceil(
      ((phase === "early" ? cutoffs.early : cutoffs.close) - now) / 1000,
    ),
  );
  const parts = [
    ["Days", Math.floor(seconds / 86400)],
    ["Hours", Math.floor(seconds / 3600) % 24],
    ["Mins", Math.floor(seconds / 60) % 60],
    ["Secs", seconds % 60],
  ] as const;
  return (
    <div className="clock">
      <p className="mono">
        {phase === "early"
          ? "Early bird deadline in"
          : "Registration deadline in"}
      </p>
      <div role="timer" aria-live="off" aria-label="Time remaining">
        <dl>
          {parts.map(([label, n]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                <span key={label === "Secs" ? label : n}>
                  {String(n).padStart(2, "0")}
                </span>
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <small>
        {dateLabel(phase === "early" ? e.deadlines.early : e.deadlines.close)} ·{" "}
        PKT
      </small>
    </div>
  );
}
function LedgerPrice({ amount }: { amount: number }) {
  return (
    <>
      <span className="currency">{e.currency}</span>{" "}
      {amount.toLocaleString("en-GB")}
    </>
  );
}
function registrationSeatCount(info: { capacity?: number; registeredSeats?: number } | undefined) {
  if (!info || typeof info.capacity !== "number" ||
      typeof info.registeredSeats !== "number" ||
      !Number.isInteger(info.capacity) || info.capacity <= 0 ||
      !Number.isInteger(info.registeredSeats) || info.registeredSeats < 0) return null;
  return { capacity: info.capacity, named: info.registeredSeats };
}

function RegistrationProgress() {
  const [seats, setSeats] = useState(() => registrationSeatCount(window.byesEdition));
  useEffect(() => {
    if (!accountsEnabled) return;
    let active = true;
    let pending: AbortController | undefined;
    async function refresh() {
      if (document.hidden || pending) return;
      const controller = new AbortController();
      pending = controller;
      const timeout = window.setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch(project + "/rest/v1/rpc/registration_info", {
          headers: { apikey: publishableKey }, cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) throw Error();
        const next = registrationSeatCount(await response.json());
        if (active) setSeats(next);
      } catch {
        if (active) setSeats(null);
      } finally {
        window.clearTimeout(timeout);
        pending = undefined;
      }
    }
    const timer = window.setInterval(() => void refresh(), 60000);
    function onVisible() { if (!document.hidden) void refresh(); }
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      pending?.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  return (
    <section className="seat-availability" aria-label="Registration progress" aria-live="polite">
      {seats ? (
        <>
          <div className="seat-count">
            <p><strong>{seats.named}</strong> of {seats.capacity} named participants</p>
            <span className="mono">{Math.round(seats.named / seats.capacity * 100)}%</span>
          </div>
          <progress max={seats.capacity} value={Math.min(seats.named, seats.capacity)} aria-label="Named participants including unfinished drafts" />
          <p className="seat-note">Counts people entered by name, including those in unfinished drafts. Seat reservations and payment confirmations are tracked separately.</p>
        </>
      ) : <p className="seat-note">Live participant count temporarily unavailable.</p>}
    </section>
  );
}

export function RegistrationStrip() {
  const open = useRegistrationOpen();
  return (
    <section id="entry" className="registration-strip" aria-labelledby="strip-title">
      <div className="wrap strip-grid">
        <div>
          <h2 id="strip-title">Team registration</h2>
          <p>
            {teamSize} participants, including the leader. Ages {e.maxAge} and
            under.
          </p>
          <a href="/registration/">Requirements and team calculator</a>
          <div className="entry-actions"><Register>Register Your Team</Register></div>
        </div>
        <dl className="strip-fees">
          <div>
            <dt>Early bird / person</dt>
            <dd>
              <LedgerPrice amount={e.fees.early} />
              <small>Through {dateLabel(e.deadlines.early)}</small>
            </dd>
          </div>
          <div>
            <dt>Regular / person</dt>
            <dd>
              <LedgerPrice amount={e.fees.regular} />
              <small>Closes {dateLabel(e.deadlines.close)}</small>
            </dd>
          </div>
        </dl>
        <Countdown />
        <RegistrationProgress />
      </div>
      <div className="wrap observer-strip">
        <div>
          <h2>Solo observer</h2>
          <p>Watch the summit without a team or an account. Get your pass by email.</p>
        </div>
        <strong>{price(observerFee)}</strong>
        <a href={observerUrl} className="cta">
          {open ? "Register as an observer" : "Observer details"} <ArrowUpRight size={18} />
        </a>
      </div>
    </section>
  );
}

function FeeCalculator() {
  const [size, setSize] = useState(e.team.min);
  const now = useClock();
  const phase = available ? registrationPhase(now) : "closed";
  return (
    <section
      className="calculator"
      aria-labelledby="calc-title"
      id="calculator"
    >
      <h2 id="calc-title">Team fee calculator</h2>
      <fieldset>
        <legend>Participants, including the team leader</legend>
        <div className="size-choices">
          {Array.from(
            { length: e.team.max - e.team.min + 1 },
            (_, i) => i + e.team.min,
          ).map((n) => (
            <label key={n}>
              <input
                type="radio"
                name="team-size"
                value={n}
                checked={n === size}
                onChange={() => setSize(n)}
              />
              <span>{n}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="totals" aria-live="polite">
        {(["early", "regular"] as const).map((rate) => (
          <div key={rate}>
            <p>{rate === "early" ? "Early bird" : "Regular"} team total</p>
            <strong>{price(e.fees[rate] * size)}</strong>
            <small>
              {size} × {price(e.fees[rate])} per participant
            </small>
          </div>
        ))}
      </div>
      <p className="calc-note">
        {phase === "closed"
          ? "Registration has closed. Totals show the published fees."
          : phase === "regular"
            ? "The early bird period has ended. The regular rate applies to new submissions."
            : `Early bird pricing applies through ${dateLabel(e.deadlines.early)}.`}{" "}
        {policies.feeBasis}
      </p>
    </section>
  );
}
export function RegistrationPage() {
  const observer = new URLSearchParams(location.search).get("type") === "observer";
  const open = useRegistrationOpen();
  return (
    <>
      <div className={observer ? "wrap entry-choice observer-choice" : "wrap entry-choice"}>
        <a href="/" className="back-link">
          <ArrowLeft size={16} /> Back to the summit
        </a>
        <nav aria-label="Registration type">
          <a href="/registration/" aria-current={!observer ? "page" : undefined}>Team entry</a>
          <a href={observerUrl} aria-current={observer ? "page" : undefined}>
            Solo observer <span>{price(observerFee)}</span>
          </a>
        </nav>
      </div>
      {observer ? <ObserverRegistration open={open} /> : <TeamRegistration open={open} />}
    </>
  );
}

function TeamRegistration({ open }: { open: boolean }) {
  return (
    <>
      <section className="reg-title wrap">
        <p className="mono">BYES / {e.eventDates}</p>
        <h1>
          Team <em>registration.</em>
        </h1>
        <p className="preview-note">
          {!open && <strong>Registration is closed. </strong>}
          <a href="/privacy/">Privacy and safeguarding</a>{" "}
          {!accountsEnabled && (
            <strong>Applications and payments are unavailable here. </strong>
          )}
          Eligibility approval comes before payment. Finance officers verify
          each transfer manually. Check the portal for official updates, even if
          you receive no email.
        </p>
        {accountsEnabled && <a className="return-link" href="/portal/">Sign in / Continue application</a>}
      </section>
      <div className="wrap reg-spread">
        <section className="requirements">
          <h2>Before you apply</h2>
          <ul>
            <li>Choose {teamSize} participants, including one leader.</li>
            <li>
              Each participant must be {e.maxAge} or younger on the application
              submission date.
            </li>
            <li>
              Prepare a {ageDocumentsLabel} for each participant’s age
              verification.
            </li>
            <li>{policies.eligibility}</li>
            <li>{policies.capacity} There is no screening assessment.</li>
            <li>
              Registration closes {dateLabel(e.deadlines.close)} (PKT).
            </li>
          </ul>
        </section>
        <FeeCalculator />
      </div>
      <Process />
      <section className="wrap apply-now">
        <h2>{open ? "Ready to apply?" : "Registration closed"}</h2>
        <p>Only the leader needs an account. Sign in with Google to start the whole team’s application or return with the same account to continue.</p>
        {accountsEnabled && open && <a className="cta" href="/portal/">Register Your Team</a>}
        {accountsEnabled && !open && <a href="/portal/">Continue application</a>}
      </section>
      <section className="wrap reg-terms">
        <h2>After confirmation</h2>
        <p>
          {policies.changes} {policies.refunds}
        </p>
        <a href="/#faqs">Read registration FAQs</a>
      </section>
    </>
  );
}

export function Process() {
  return (
      <section id="how-to-apply" className="reg-process">
        <div className="wrap process-grid">
          <div>
            <span className="mono">From team formation to check-in</span>
            <h2>How to Apply</h2>
          </div>
          <ol>
            {registrationSteps.map(([heading, copy]) => (
              <li key={heading}>
                <div>
                  <h3>{heading}</h3>
                  <p>{copy}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
  );
}
