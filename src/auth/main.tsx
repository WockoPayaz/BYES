import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { callbackUrl, client, destination } from "./config";
import { observerUrl } from "../event";
import { ParticipantPortal } from "./ParticipantPortal";
import { AdminDashboard } from "./AdminDashboard";
import type { Role } from "./adminData";
import "./portal.css";

const path = location.pathname.replace(/\/?$/, "/");
const callback = path === "/auth/callback/";
const params = new URLSearchParams(location.search);
const code = callback ? params.get("code") : null;
if (callback) history.replaceState(null, "", path);
const login = path === "/login/";
const admin = path === "/admin/";
const staffLogin = login && destination(params.get("next")) === "/admin/";
const embedded = /Instagram|FBAN|FBAV|; wv\)/i.test(navigator.userAgent);

function Account() {
  const [state, setState] = useState("loading");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [factor, setFactor] = useState("");
  const [qr, setQr] = useState("");
  const [setupKey, setSetupKey] = useState("");
  const [otp, setOtp] = useState("");
  const [accountId, setAccountId] = useState("");
  const [roles, setRoles] = useState<Role[]>([]);
  const [protectDraft, setProtectDraft] = useState(false);
  useEffect(() => {
    if (!client) return;
    const db = client;
    let active = true,
      generation = 0;
    let sessionUser: string | undefined;
    const redirectLogin = () =>
      location.replace(
        "/login/?next=" + encodeURIComponent(admin ? "/admin/" : "/portal/"),
      );
    async function check() {
      const attempt = ++generation;
      const {
        data: { user },
        error,
      } = await db.auth.getUser();
      if (!active || attempt !== generation) return;
      if (error || !user) {
        if (login) setState("login");
        else redirectLogin();
        return;
      }
      if (login) {
        location.replace(destination(params.get("next")));
        return;
      }
      if (!admin) {
        setAccountId(user.id);
        setState("portal");
        return;
      }
      const result = await db.rpc("my_staff_roles");
      if (!active || attempt !== generation) return;
      if (result.error) {
        setState("unavailable");
        return;
      }
      if (result.data.length) {
        setAccountId(user.id);
        setRoles(result.data);
        setState("admin");
        return;
      }
      const assignment = await db.rpc("has_staff_assignment");
      if (active && attempt === generation)
        setState(
          assignment.error ? "unavailable" : assignment.data ? "mfa" : "denied",
        );
    }
    if (callback) {
      (async () => {
        if (!code) {
          setState("failed");
          return;
        }
        const { error } = await db.auth.exchangeCodeForSession(code);
        if (!active) return;
        if (error) {
          setState("failed");
          return;
        }
        const next = destination(sessionStorage.getItem("byes-return"));
        sessionStorage.removeItem("byes-return");
        location.replace(next);
      })().catch(() => setState("failed"));
      return () => {
        active = false;
      };
    }
    const refresh = () => {
      void check().catch(() => {
        if (active) setState("unavailable");
      });
    };
    const {
      data: { subscription },
    } = db.auth.onAuthStateChange((event, session) => {
      if (sessionUser !== session?.user.id) {
        sessionUser = session?.user.id;
        ++generation;
        setState("loading");
        setFactor("");
        setQr("");
        setSetupKey("");
        setOtp("");
      }
      if (event === "SIGNED_OUT") {
        ++generation;
        setState("login");
        if (!login) redirectLogin();
      } else if (
        event === "INITIAL_SESSION" ||
        event === "SIGNED_IN" ||
        event === "TOKEN_REFRESHED" ||
        event === "MFA_CHALLENGE_VERIFIED"
      )
        setTimeout(() => {
          if (active) refresh();
        }, 0);
    });
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      subscription.unsubscribe();
      window.removeEventListener("focus", refresh);
    };
  }, []);
  async function act(action: () => Promise<void>) {
    setBusy(true);
    setNotice("");
    try {
      await action();
    } catch {
      setNotice("The request could not be completed. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  function signIn() {
    void act(async () => {
      sessionStorage.setItem("byes-return", destination(params.get("next")));
      const { error } = await client!.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: callbackUrl },
      });
      if (error) throw error;
    });
  }
  const logout = () =>
    act(async () => {
      const { error } = await client!.auth.signOut({ scope: "local" });
      if (error) throw error;
    });
  async function startMfa() {
    const { data, error } = await client!.auth.mfa.listFactors();
    if (error) throw error;
    if (data.totp.length) {
      setFactor(data.totp[0].id);
      return;
    }
    // A previous interrupted enrollment is replaced before issuing a fresh QR.
    for (const f of data.all.filter(
      (f) => f.factor_type === "totp" && f.status === "unverified",
    )) {
      const removal = await client!.auth.mfa.unenroll({ factorId: f.id });
      if (removal.error) throw removal.error;
    }
    const enrollment = await client!.auth.mfa.enroll({ factorType: "totp" });
    if (enrollment.error) throw enrollment.error;
    setFactor(enrollment.data.id);
    setQr(enrollment.data.totp.qr_code);
    setSetupKey(enrollment.data.totp.secret);
  }
  return (
    <main
      className={
        ["portal", "admin"].includes(state) ? "account portal" : "account"
      }
    >
      <header className="account-head">
        <a href="/" aria-label="BYES 2026 home">
          <img src="/brand/byes-ink.png" alt="BYES" />
        </a>
        <span>Balochistan Youth Entrepreneurship Summit</span>
      </header>
      <h1>
        {admin
          ? "Administration"
          : login
            ? staffLogin
              ? "Staff sign-in"
              : "Team leader sign-in"
            : callback
              ? "Sign-in callback"
              : "Participant portal"}
      </h1>
      {!client ? (
        <p>
          Account access is currently unavailable on this site.
        </p>
      ) : state === "loading" ? (
        <p role="status">Checking your session…</p>
      ) : state === "login" ? (
        <>
          <p>
            {staffLogin
              ? "Sign in with the Google account assigned to your staff role."
              : "Only the team leader signs in with Google. Use the same Google account to start or resume your team’s application."}
          </p>
          {embedded ? (
            <p>
              Open the browser menu and select Open in Chrome or Open in Safari,
              then sign in here.
            </p>
          ) : (
            <button disabled={busy} onClick={signIn}>
              {busy ? "Connecting to Google…" : "Continue with Google"}
            </button>
          )}
          {!staffLogin && (
            <p>Attending on your own? <a href={observerUrl}>Register as a solo observer without signing in</a>.</p>
          )}
        </>
      ) : state === "failed" ? (
        <p>
          The sign-in link is invalid or expired.{" "}
          <a href="/login/">Return to sign-in</a>
        </p>
      ) : (
        <>
          {state === "mfa" ? (
            <>
              <p>
                Use an authenticator app to verify your staff account. For
                first-time setup, add a new account in your app, scan the QR
                code here and enter its six-digit code.
              </p>
              {!factor ? (
                <button disabled={busy} onClick={() => act(startMfa)}>
                  Set up or verify authenticator
                </button>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void act(async () => {
                      const { error } =
                        await client!.auth.mfa.challengeAndVerify({
                          factorId: factor,
                          code: otp,
                        });
                      if (error) throw error;
                      location.reload();
                    });
                  }}
                >
                  {qr && (
                    <img
                      src={qr}
                      alt="Scan with your authenticator app"
                      width="180"
                      height="180"
                    />
                  )}
                  {setupKey && (
                    <details>
                      <summary>Enter the setup key manually</summary>
                      <code>{setupKey}</code>
                    </details>
                  )}
                  <label>
                    Six-digit code
                    <input
                      required
                      pattern="[0-9]{6}"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                    />
                  </label>
                  <button disabled={busy}>Verify</button>
                </form>
              )}
            </>
          ) : state === "portal" ? (
            <ParticipantPortal key={accountId} protect={setProtectDraft} />
          ) : state === "admin" ? (
            <AdminDashboard
              key={accountId + roles.join(",")}
              assigned={roles}
              userId={accountId}
            />
          ) : (
            <p>
              {state === "denied"
                ? "This account has no staff assignment."
                : "Account access could not be verified."}
            </p>
          )}
          <button
            className="quiet logout"
            disabled={busy || protectDraft}
            onClick={logout}
          >
            Sign out
          </button>
        </>
      )}
      <p role="status">{notice}</p>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Account />);
