import { useEffect, useRef, useState, type FormEvent } from "react";
import { accountsEnabled, project, publishableKey } from "../accountConfig";
import { dateLabel, observerFee, price, summit } from "../event";
import "./observer.css";

const contact = <a href="mailto:contact@balochistanyes.site">contact the organizers</a>;

function ObserverForm({ open }: { open: boolean }) {
  const [busy, setBusy] = useState(false);
  const [closed, setClosed] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState("");
  const receipt = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (submitted) {
      receipt.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }, [submitted]);

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !open || closed) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const field = (key: string) => String(values.get(key) ?? "").trim();
    const name = field("name");
    const email = field("email");
    const phone = field("phone").replace(/[ ().-]/g, "");
    if (name.length < 2) {
      form.querySelector("input")?.focus();
      return setError("Enter the full name you want on your pass.");
    }
    if (!/^\+?[0-9]{7,15}$/.test(phone)) {
      form.querySelector<HTMLInputElement>("[name=phone]")?.focus();
      return setError("Enter a phone number with 7 to 15 digits, including the area or mobile code.");
    }
    setError("");
    setBusy(true);
    try {
      const response = await fetch(project + "/rest/v1/rpc/register_observer", {
        method: "POST",
        headers: { apikey: publishableKey, "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: name, email, phone }),
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw Error();
      const result = await response.json();
      if (result === "closed") setClosed(true);
      else if (result === "invalid") setError("Check your full name, email address and phone number.");
      else if (result === "received") setSubmitted(email);
      else throw Error();
    } catch {
      setError("We couldn’t confirm your registration. Check your connection and try again with the same email.");
    } finally {
      setBusy(false);
    }
  }

  if (submitted)
    return (
      <div className="observer-receipt">
        <h2 ref={receipt} tabIndex={-1}>Registration received</h2>
        <p>We’ll email payment instructions to <strong>{submitted}</strong>. Once we verify your {price(observerFee)} payment, we’ll send your observer pass to the same address.</p>
        <p>Already registered? We keep one registration per email. To correct your details, {contact}.</p>
        <a className="back-link" href="/">Back to the summit</a>
      </div>
    );

  if (!open || closed || !accountsEnabled)
    return (
      <div>
        <h2>{!open || closed ? "Registration is closed" : "Registration is unavailable here"}</h2>
        <p>Already registered? Check your email for updates or {contact}.</p>
      </div>
    );

  return (
    <form onSubmit={register} method="post">
      <h2>Your details</h2>
      <p>We’ll email payment instructions and send your pass by email after verification.</p>
      <fieldset disabled={busy}>
        <label>
          Full name <span>as it should appear on your pass</span>
          <input name="name" required autoComplete="name" minLength={2} maxLength={120} />
        </label>
        <label>
          Email address
          <input name="email" type="email" autoComplete="email" required maxLength={254}
            pattern=".+@.+\..+" title="Enter an email address such as name@example.com" />
        </label>
        <label>
          Phone number
          <input name="phone" type="tel" autoComplete="tel" required maxLength={32}
            placeholder="03XX XXXXXXX" />
        </label>
        <p className="observer-privacy">
          Under 18? Please {contact} before sharing your details.{" "}
          <a href="/privacy/" target="_blank" rel="noreferrer">Privacy and safeguarding</a>
        </p>
        {error && <p role="alert">{error}</p>}
        <button className="cta" type="submit">{busy ? "Registering…" : "Register as an observer"}</button>
      </fieldset>
    </form>
  );
}

export function ObserverRegistration({ open }: { open: boolean }) {
  return (
    <section className="wrap observer-entry" aria-labelledby="observer-title">
      <div>
        <div className="observer-ticket">
          <img src="/brand/origami-tie.webp" width="452" height="1400" alt="" />
          <p className="mono">BYES · Quetta</p>
          <h1 id="observer-title">Solo observer</h1>
          <p>{summit.eventDates}</p>
          <strong>{price(observerFee)}</strong>
        </div>
        <p>No team or account needed.</p>
        {open && <p className="observer-deadline">Register by {dateLabel(summit.deadlines.close)} (PKT).</p>}
      </div>
      <div className="observer-details">
        <ObserverForm open={open} />
      </div>
    </section>
  );
}
