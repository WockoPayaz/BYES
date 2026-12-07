import { useEffect, useState } from "react";
import { client } from "./config";
import { read, roles, type Role } from "./adminData";

type Staff = { id: string; email: string; roles: Role[] };
export function StaffRoles({ userId }: { userId: string }) {
  const [staff, setStaff] = useState<Staff[] | null>(null);
  const [target, setTarget] = useState("");
  const [role, setRole] = useState<Role>("registration_officer");
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [attempt, reload] = useState(0);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const person = staff?.find((s) => s.id === target);
  const enabled = !person?.roles.includes(role);
  useEffect(() => {
    let active = true;
    setStaff(null);
    read<Staff[]>("staff")
      .then((rows) => {
        if (active) setStaff(rows);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  async function apply() {
    if (!confirmed || !staff || target === userId || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    const result = await client!.rpc("admin_role", {
      target,
      assignment: role,
      enabled,
      expected: person?.roles || [],
      reason: reason.trim(),
      confirmed,
    });
    if (result.error)
      setError(
        "Role change could not be verified. Check the account ID and current assignments.",
      );
    else {
      setNotice("Staff assignment updated.");
      setReason("");
    }
    setConfirmed(false);
    setBusy(false);
    reload((n) => n + 1);
  }
  return (
    <section>
      <h2>Staff roles</h2>
      {error && (
        <p role="alert">
          {error}{" "}
          <button
            onClick={() => {
              setError("");
              reload((n) => n + 1);
            }}
          >
            Reload
          </button>
        </p>
      )}
      {staff ? (
        <>
          <ul className="staff-list">
            {staff.map((s) => (
              <li key={s.id}>
                <strong>{s.email}</strong>
                <span>{s.roles.map((r) => roles[r]).join(", ")}</span>
                {s.id !== userId && (
                  <button
                    className="quiet"
                    onClick={() => {
                      setTarget(s.id);
                      setConfirmed(false);
                    }}
                  >
                    Manage
                  </button>
                )}
              </li>
            ))}
          </ul>
          <form
            className="role-form"
            onSubmit={(e) => {
              e.preventDefault();
              void apply();
            }}
          >
            <h3>Change an assignment</h3>
            <label>
              Verified account UUID
              <input
                required
                pattern="[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"
                value={target}
                onChange={(e) => {
                  setTarget(e.target.value.trim().toLowerCase());
                  setConfirmed(false);
                }}
              />
            </label>
            <label>
              Role
              <select
                value={role}
                onChange={(e) => {
                  setRole(e.target.value as Role);
                  setConfirmed(false);
                }}
              >
                {Object.entries(roles).map(([r, label]) => (
                  <option key={r} value={r}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Reason
              <textarea
                required
                maxLength={500}
                value={reason}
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
              Confirm {enabled ? "granting" : "removing"} {roles[role]}{" "}
              {enabled ? "for" : "from"}{" "}
              {person?.email || target || "the selected account"}.
            </label>
            <button
              disabled={
                busy || !confirmed || !reason.trim() || target === userId
              }
            >
              {enabled ? "Grant role" : "Remove role"}
            </button>
          </form>
        </>
      ) : (
        !error && <p role="status">Loading staff assignments…</p>
      )}
      <p role="status">{notice}</p>
    </section>
  );
}
