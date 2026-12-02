import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { callbackUrl, client, destination } from "./config";
import "./portal.css";

const path = location.pathname.replace(/\/?$/, "/");
const callback = path === "/auth/callback/";
const params = new URLSearchParams(location.search);
const code = callback ? params.get("code") : null;
if (callback) history.replaceState(null, "", path);
const login = path === "/login/";
const admin = path === "/admin/";
const embedded = /Instagram|FBAN|FBAV|; wv\)/i.test(navigator.userAgent);

function Account() {
  const [state, setState] = useState("loading");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [factor, setFactor] = useState("");
  const [qr, setQr] = useState("");
  const [otp, setOtp] = useState("");
  useEffect(() => {
    if (!client) return;
    const db = client;
    let active = true,
      generation = 0;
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
        setState("admin");
        return;
      }
      const assignment = await db.rpc("has_staff_assignment");
      if (active && attempt === generation)
        setState(assignment.data ? "mfa" : "denied");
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
    } = db.auth.onAuthStateChange((event) => {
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
  function signIn(method: "email" | "google") {
    void act(async () => {
      sessionStorage.setItem("byes-return", destination(params.get("next")));
      if (method === "email") {
        const { error } = await client!.auth.signInWithOtp({
          email,
          options: { emailRedirectTo: callbackUrl },
        });
        if (error) throw error;
        setNotice(
          "Check your email and open the sign-in link in this browser.",
        );
      } else {
        const { error } = await client!.auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo: callbackUrl },
        });
        if (error) throw error;
      }
    });
  }
  const logout = () =>
    act(async () => {
      const { error } = await client!.auth.signOut({ scope: "local" });
      if (error) throw error;
      location.replace("/login/");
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
  }
  return (
    <main>
      <a href="/">BYES 2026</a>
      <h1>
        {admin
          ? "Administration"
          : login
            ? "Team leader sign-in"
            : callback
              ? "Sign-in callback"
              : "Participant portal"}
      </h1>
      {!client ? (
        <p>
          Account access is available only in the configured development
          preview.
        </p>
      ) : state === "loading" ? (
        <p role="status">Checking your session…</p>
      ) : state === "login" ? (
        <>
          <p>Only the team leader needs an account.</p>
          {embedded ? (
            <p>
              Open the browser menu and select Open in Chrome or Open in Safari,
              then sign in here.
            </p>
          ) : (
            <button disabled={busy} onClick={() => signIn("google")}>
              Continue with Google
            </button>
          )}
          {import.meta.env.VITE_EMAIL_LOGIN === "true" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                signIn("email");
              }}
            >
              <label>
                Email address
                <input
                  required
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <button disabled={busy}>Email a sign-in link</button>
            </form>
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
              <p>Verify your authenticator to continue.</p>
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
          ) : (
            <p>
              {state === "portal"
                ? "You are signed in. Team applications are closed."
                : state === "admin"
                  ? "Staff authorization verified. Administrative workflows are in development."
                  : state === "denied"
                    ? "This account has no staff assignment."
                    : "Account access could not be verified."}
            </p>
          )}
          <button disabled={busy} onClick={logout}>
            Sign out
          </button>
        </>
      )}
      <p role="status">{notice}</p>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Account />);
