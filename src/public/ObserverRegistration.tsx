import { useEffect, useRef, useState, type FormEvent } from "react";
import { accountsEnabled, project, publishableKey } from "../accountConfig";
import { compress } from "../compress";
import { dateLabel, observerFee, price, summit } from "../event";
import "./observer.css";

const contact = <a href="mailto:contact@balochistanyes.site">contact the organizers</a>;
const completionToken = new URLSearchParams(location.hash.slice(1)).get("complete");
const today = new Intl.DateTimeFormat("sv-SE", { timeZone: summit.timeZone }).format(new Date());

async function preparePhoto(file: File) {
  const blob = await compress(file);
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Couldn’t read this photo. Choose another one."));
    reader.readAsDataURL(blob);
  });
}

function ObserverForm({ open }: { open: boolean }) {
  const [busy, setBusy] = useState(false);
  const [closed, setClosed] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [photo, setPhoto] = useState("");
  const [preparing, setPreparing] = useState(false);
  const receipt = useRef<HTMLHeadingElement>(null);

  async function selectPhoto(input: HTMLInputElement) {
    const file = input.files?.[0];
    setPhoto("");
    setError("");
    if (!file) return;
    setPreparing(true);
    try {
      setPhoto(await preparePhoto(file));
    } catch (err) {
      input.value = "";
      setError(err instanceof Error ? err.message : "Choose another photo.");
    } finally {
      setPreparing(false);
    }
  }

  useEffect(() => {
    if (submitted) {
      receipt.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }, [submitted]);

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || preparing || !open || closed) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const field = (key: string) => String(values.get(key) ?? "").trim();
    const name = field("name");
    const email = field("email");
    const phone = field("phone").replace(/[ ().-]/g, "");
    if (!completionToken && name.length < 2) {
      form.querySelector("input")?.focus();
      return setError("Enter the full name you want on your pass.");
    }
    if (!completionToken && !/^\+?[0-9]{7,15}$/.test(phone)) {
      form.querySelector<HTMLInputElement>("[name=phone]")?.focus();
      return setError("Enter a phone number with 7 to 15 digits, including the area or mobile code.");
    }
    if (!photo) return setError("Choose a clear photo of your ID.");
    setError("");
    setBusy(true);
    try {
      const response = await fetch(project + "/functions/v1/observer-registration", {
        method: "POST",
        headers: { apikey: publishableKey, "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: name, email, phone, birth_date: field("birth_date"),
          document_type: field("document_type"), photo: photo.split(",")[1],
          institution: field("institution") || null, completion_token: completionToken,
        }),
        signal: AbortSignal.timeout(60000),
      });
      if (response.status === 429) return setError("Please wait a moment and try again.");
      if (!response.ok) throw Error();
      const result = await response.json();
      if (result === "closed") setClosed(true);
      else if (result === "invalid") setError("Check your contact details, document type and date of birth.");
      else if (result === "invalid_photo") setError("We couldn’t read your ID photo. Try a clearer, more closely cropped photo.");
      else if (result === "link_invalid") setError("Check your original email address. This link may already have been used.");
      else if (result === "received") {
        form.reset();
        setPhoto("");
        if (completionToken) history.replaceState(null, "", location.pathname + location.search);
        setSubmitted(email);
      }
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
        <h2 ref={receipt} tabIndex={-1}>{completionToken ? "Details saved" : "Registration received"}</h2>
        {completionToken
          ? <p>We added your ID photo and details to your original registration. Your payment status is unchanged.</p>
          : <p>We’ll email payment instructions to <strong>{submitted}</strong>. Once we verify your {price(observerFee)} payment, we’ll send your observer pass to the same address.</p>}
        <p>We keep one registration per email. To correct your details, {contact}.</p>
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
      <h2>{completionToken ? "Complete your details" : "Your details"}</h2>
      <p>{completionToken ? "Use the email address from your original registration to add your missing details." : "We’ll email payment instructions and send your pass by email after verification."}</p>
      <fieldset disabled={busy}>
        {!completionToken && <label>
          Full name <span>as shown on your ID</span>
          <input name="name" required autoComplete="name" minLength={2} maxLength={120} />
        </label>}
        <label>
          Email address
          <input name="email" type="email" autoComplete="email" required maxLength={254}
            pattern=".+@.+\..+" title="Enter an email address such as name@example.com" />
        </label>
        {!completionToken && <label>
          Phone number
          <input name="phone" type="tel" autoComplete="tel" required maxLength={32}
            placeholder="03XX XXXXXXX" />
        </label>}
        <div className="observer-id-fields">
          <label>
            Date of birth
            <input name="birth_date" type="date" autoComplete="bday" required min="1900-01-01" max={today} />
          </label>
          <label>
            Document type
            <select name="document_type" required>
              <option>CNIC</option>
              <option>Passport</option>
              <option>B-form</option>
            </select>
          </label>
        </div>
        <label htmlFor="observer-photo">Upload ID photo</label>
        <p className="photo-hint" id="photo-hint">Use one clear photo of your CNIC, passport or B-form. JPG or PNG, up to 20 MB.</p>
        <input id="observer-photo" type="file" required accept="image/jpeg,image/png"
          aria-describedby="photo-hint" disabled={preparing} onChange={e => selectPhoto(e.currentTarget)} />
        {preparing && <p role="status">Preparing photo…</p>}
        {photo && <img className="photo-preview" src={photo} alt="Selected ID photo" />}
        <label>
          Institution <span>(optional)</span>
          <input name="institution" autoComplete="organization" maxLength={160} />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="cta" type="submit" disabled={preparing}>{busy ? "Uploading…" : completionToken ? "Save details" : "Register as an observer"}</button>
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
