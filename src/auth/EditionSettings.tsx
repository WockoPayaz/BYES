import { useEffect, useState } from "react";
import { client } from "./config";
import { project } from "../accountConfig";
const numbers = {
  capacity: "Participant capacity",
  min_team: "Minimum team size",
  max_team: "Maximum team size",
  max_age: "Maximum age",
  early_pkr: "Early bird fee (PKR)",
  regular_pkr: "Regular fee (PKR)",
};
const dates = {
  opens_at: "Registration opens (optional)",
  early_until: "Regular pricing starts",
  closes_at: "Registration closes",
};
type Edition = Record<string, string | number | boolean | null>;
function local(value: Edition[string]) {
  if (!value) return "";
  const date = new Date(String(value));
  return new Date(date.getTime() + 18000000).toISOString().slice(0, 19);
}
export function EditionSettings() {
  const [data, set] = useState<Edition | null>(null),
    [confirmed, confirm] = useState(false),
    [busy, lock] = useState(false),
    [message, status] = useState("");
  async function load(payload: Edition = {}) {
    lock(true);
    const result = await client!.rpc("edition_controls", { payload });
    lock(false);
    confirm(false);
    if (result.error) {
      status(
        result.error.code === "P0001"
          ? result.error.message
          : "Unable to verify settings. Reload and check your inputs.",
      );
      return;
    }
    set(result.data as Edition);
    status(payload.confirmed ? "Settings saved." : "");
  }
  useEffect(() => {
    void load();
  }, []);
  return (
    <section>
      <h2>Edition settings</h2>
      <p role="status">{message}</p>
      {data && (
        <form
          key={String(data.version)}
          className="role-form"
          onChange={() => confirm(false)}
          onSubmit={(event) => {
            event.preventDefault();
            if (!confirmed || busy) return;
            const f = new FormData(event.currentTarget);
            const p: Edition = {
              version: data.version,
              reason: String(f.get("reason")).trim(),
              confirmed,
              waitlist: f.has("waitlist"),
            };
            for (const key of Object.keys(numbers)) p[key] = Number(f.get(key));
            for (const key of Object.keys(dates))
              p[key] = f.get(key) ? String(f.get(key)) + "+05:00" : null;
            void load(p);
          }}
        >
          <h3>
            {project === "https://rhmekfoitvdvsceffano.supabase.co"
              ? "Production"
              : "Development"}{" "}
            · Registration switch{" "}
            {data.registration_enabled ? "enabled" : "off"}
          </h3>
          <p>
            {data.reserved} seats reserved. Existing fees and reservations stay
            locked. Team and age rules lock after the first submission.
          </p>
          {Object.entries(numbers).map(([key, label]) => (
            <label key={key}>
              {label}
              <input
                name={key}
                type="number"
                min={1}
                required
                defaultValue={Number(data[key])}
              />
            </label>
          ))}
          <h3>Schedule · Asia/Karachi</h3>
          <p>
            Leave opening blank for immediate availability when enabled.
            Deadlines take effect at the exact time shown.
          </p>
          {Object.entries(dates).map(([key, label]) => (
            <label key={key}>
              {label}
              <input
                name={key}
                type="datetime-local"
                step="1"
                required={key !== "opens_at"}
                defaultValue={local(data[key])}
              />
            </label>
          ))}
          <label>
            <input
              type="checkbox"
              name="waitlist"
              defaultChecked={!!data.waitlist}
            />{" "}
            Allow waitlist
          </label>

          <label>
            Reason
            <textarea required name="reason" maxLength={500} />
          </label>
          <label>
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => {
                e.stopPropagation();
                confirm(e.target.checked);
              }}
            />{" "}
            I confirm the settings above. This does not change the registration
            switch.
          </label>
          <button disabled={!confirmed || busy}>Save edition settings</button>
        </form>
      )}
      {data && (
        <form
          className="role-form"
          key={"switch" + data.version}
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            const reason = String(
              new FormData(e.currentTarget).get("reason"),
            ).trim();
            if (
              !reason ||
              !window.confirm(
                data.registration_enabled
                  ? "Close public registration now?"
                  : "Enable public registration for the configured window?",
              )
            )
              return;
            lock(true);
            const result = await client!.rpc("admin_registration", {
              enabled: !data.registration_enabled,
              version: String(data.version),
              reason,
              confirmed: true,
            });
            await load();
            if (result.error)
              status(
                "Registration change refused. Check launch hold, MFA and current status.",
              );
          }}
        >
          <h3>Public registration access</h3>
          <label>
            Reason for access change
            <textarea name="reason" required maxLength={500} />
          </label>
          <button disabled={busy}>
            {data.registration_enabled
              ? "Close registration"
              : "Enable registration"}
          </button>
        </form>
      )}
      <button
        disabled={busy}
        onClick={() => {
          set(null);
          void load();
        }}
      >
        Reload settings
      </button>
    </section>
  );
}
