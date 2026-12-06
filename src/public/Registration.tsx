import { accountsEnabled } from "../accountConfig";
import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import {
  available,
  cutoffs,
  dateLabel,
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
        {e.timeZone}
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
export function RegistrationStrip() {
  return (
    <section className="registration-strip" aria-labelledby="strip-title">
      <div className="wrap strip-grid">
        <div>
          <h2 id="strip-title">Team registration</h2>
          <p>
            {teamSize} participants, including the leader. Ages {e.maxAge} and
            under.
          </p>
          <a href="/registration/">Requirements and team calculator</a>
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
      </div>
    </section>
  );
}

function FeeCalculator() {
  const [size, setSize] = useState(e.team.min);
  const phase = registrationPhase(useClock());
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
  return (
    <>
      <section className="reg-title wrap">
        <a href="/" className="back-link">
          <ArrowLeft size={16} /> Back to the summit
        </a>
        <p className="mono">BYES / {e.year}</p>
        <h1>
          Team <em>registration.</em>
        </h1>
        <p className="preview-note">
          {!available && <strong>Registration is closed. </strong>}
          <a href="/privacy/">Privacy and safeguarding</a>{" "}
          {!accountsEnabled && (
            <strong>Applications and payments are unavailable here. </strong>
          )}
          Eligibility approval comes before payment. Finance officers verify
          each transfer manually. Check the portal for official updates, even if
          you receive no email.
        </p>
        {accountsEnabled && <a href="/portal/">Open the team leader portal</a>}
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
              Registration closes {dateLabel(e.deadlines.close)} ({e.timeZone}).
            </li>
          </ul>
        </section>
        <FeeCalculator />
      </div>
      <section className="reg-process">
        <div className="wrap process-grid">
          <div>
            <span className="mono">Application to confirmation</span>
            <h2>How registration works.</h2>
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
