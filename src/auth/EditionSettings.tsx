import { useEffect, useState } from "react";
import { client } from "./config";
import { read } from "./adminData";

export function EditionSettings() {
  const [edition, setEdition] = useState<{
    enabled: boolean;
    version: string;
  } | null>(null);
  const [attempt, refresh] = useState(0);
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setEdition(null);
    setConfirmed(false);
    read<{ enabled: boolean; version: string }>("edition")
      .then((r) => {
        if (active) setEdition(r);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  async function save() {
    if (!edition || !confirmed || busy) return;
    setBusy(true);
    setError("");
    const { error } = await client!.rpc("admin_registration", {
      enabled: !edition.enabled,
      version: edition.version,
      reason: reason.trim(),
      confirmed,
    });
    if (error)
      setError(
        "Could not verify the change. Check the current edition setting before retrying.",
      );
    else setReason("");
    setBusy(false);
    refresh((n) => n + 1);
  }
  return (
    <section>
      <h2>Edition settings</h2>
      {error && (
        <p role="alert">
          {error}{" "}
          <button onClick={() => refresh((n) => n + 1)}>Reload setting</button>
        </p>
      )}
      {edition ? (
        <form
          className="role-form"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <h3>
            Development registration is {edition.enabled ? "enabled" : "closed"}
          </h3>
          <p>
            This switch controls whether leaders can start, edit or submit
            applications during the edition’s registration window.
          </p>
          <label>
            Reason
            <textarea
              value={reason}
              required
              maxLength={500}
              onChange={(e) => {
                setReason(e.target.value);
                setConfirmed(false);
              }}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />{" "}
            Confirm {edition.enabled ? "closing" : "enabling"} development
            registration.
          </label>
          <button disabled={!confirmed || !reason.trim() || busy}>
            {edition.enabled ? "Close" : "Enable"} development registration
          </button>
        </form>
      ) : (
        !error && <p role="status">Loading edition settings…</p>
      )}
    </section>
  );
}
