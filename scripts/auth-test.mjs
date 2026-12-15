import { checkAcademics } from "./academics-browser.mjs";
import AxeBuilder from "@axe-core/playwright";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { chromium } from "playwright";
import { createServer } from "vite";
import { registrationFixture, checkWizard } from "./registration-browser.mjs";
import { checkGuest, checkObserverStaff } from "./observer-browser.mjs";

// Owned loopback fixture. All Auth and Data API traffic is intercepted in the browser.
const api = "http://127.0.0.1:55439";
const server = await createServer({
  server: { port: 0, host: "127.0.0.1", strictPort: false },
  define: {
    "import.meta.env.VITE_DEV_AUTH": JSON.stringify("true"),
    "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(api),
    "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(
      "sb_publishable_fixture",
    ),
  },
});
await server.listen();
const origin = "http://127.0.0.1:" + server.httpServer.address().port;
const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
let browser;
try {
  browser = await chromium.launch({
    executablePath:
      process.env.BYES_BROWSER || (existsSync(chrome) ? chrome : undefined),
  });
  const context = await browser.newContext();
  const p = await context.newPage();
  const errors = [];
  p.on("pageerror", (err) => errors.push(err.message));
  const user = {
    id: randomUUID(),
    email: "fixture@example.invalid",
    aud: "authenticated",
    user_metadata: {},
    app_metadata: {},
    created_at: new Date().toISOString(),
  };
  const encode = (value) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const token = [
    encode({ alg: "HS256", typ: "JWT" }),
    encode({
      sub: user.id,
      role: "authenticated",
      exp: Math.floor(Date.now() / 1000) + 3600,
      aal: "aal1",
    }),
    "synthetic",
  ].join(".");
  let officer = false;
  let staff = false,
    needsEnrollment = false,
    expired = false,
    exchange = false;
  const wizardTest = process.argv.includes("--registration");
  const registration = registrationFixture(user.email);
  registration.data.open = wizardTest;
  await p.route(api + "/**", async (route) => {
    const req = route.request(),
      url = new URL(req.url());
    const json = (body, status = 200) => route.fulfill({ status, json: body });
    if (url.pathname.endsWith("/authorize"))
      return route.fulfill({ body: "Development OAuth provider fixture" });
    if (url.pathname.endsWith("/token")) {
      exchange = true;
      assert(req.postDataJSON().code_verifier);
      return json({
        access_token: token,
        refresh_token: randomUUID(),
        expires_in: 3600,
        token_type: "bearer",
        user,
      });
    }
    if (url.pathname.endsWith("/user"))
      return expired
        ? json({ message: "Expired", code: "session_not_found" }, 401)
        : json(user);
    if (url.pathname.endsWith("/logout")) return json({});
    if (url.pathname.endsWith("/my_staff_roles"))
      return json(officer ? ["registration_officer"] : staff ? ["event_staff"] : []);
    if (url.pathname.endsWith("/team_contact")) return json([]);
    if (/\/(study_resources|itinerary_sessions)$/.test(url.pathname)) return json([]);
    if (url.pathname.endsWith("/admin_read")) {
      if (req.postDataJSON().operation === "summary")
        return json({applications: 1, participants: 3, confirmed: 0, reserved: 0, available: 298, pending: 0, early: 0, regular: 0, statuses: {draft: 1}});
      return json({total: 1, rows: [{id: user.id, name: "Mobile fixture", state: "draft", size: 3, code: null, leader: null, submitted_at: null, pricing: null}]});
    }
    if (url.pathname.endsWith("/has_staff_assignment"))
      return json(needsEnrollment);
    if (url.pathname.endsWith("/factors") && req.method() === "POST")
      return json({
        id: randomUUID(),
        type: "totp",
        totp: {
          qr_code: "<svg xmlns='http://www.w3.org/2000/svg'/>",
          secret: "TESTONLY",
          uri: "otpauth://totp/test",
        },
      });
    if (url.pathname.endsWith("/finance_action")) {
      if (req.postDataJSON().operation === "approve")
        return json({ code: "23505", message: 'duplicate key value violates unique constraint "verified_reference_once"' }, 409);
      assert(
        [
          "awaiting_payment",
          "payment_submitted",
          "payment_changes_required",
          "confirmed",
        ].includes(registration.data.application.state),
      );
      return json({
        state: registration.data.application.state,
        unit: 2500,
        total: 7500,
        version: "fixture",
        history: [],
        bank: {
          id: "fixture",
          iban: "PK00TEST0000000000000000",
          bank: "Synthetic bank",
          holder: "Example",
          instructions: "Synthetic bank instructions",
        },
      });
    }
    if (
      url.pathname.endsWith("/registration") ||
      url.pathname.endsWith("/registration-proof")
    )
      return registration.handle(route);
    throw Error("Unexpected fixture endpoint " + url.pathname);
  });
  const observers = process.argv.includes("--observers");
  if (observers) await checkGuest(p, origin, api);
  await p.goto(origin + "/admin/");
  await p.waitForURL("**/login/?next=*");
  await p.goto(origin + "/login/?next=https://example.invalid/");
  await p.getByRole("button", { name: "Continue with Google" }).click();
  await p.waitForURL(api + "/auth/v1/authorize**");
  const authUrl = new URL(p.url());
  assert.equal(
    authUrl.searchParams.get("redirect_to"),
    origin + "/auth/callback/",
  );
  assert(authUrl.searchParams.get("code_challenge"));
  await p.goto(origin + "/auth/callback/?code=synthetic");
  await p.waitForURL(origin + "/portal/");
  await p.getByText("You are signed in.", { exact: false }).waitFor();
  assert(exchange);
  if (observers) {
    await checkObserverStaff(p, origin, api);
    await p.goto(origin + "/portal/");
  }
  if (wizardTest) {
    await checkWizard(p, registration, async () => {
      await p.getByRole("button", { name: "Sign out" }).click();
      await p.waitForURL("**/login/?next=*");
      await p.getByRole("button", { name: "Continue with Google" }).click();
      await p.waitForURL(api + "/auth/v1/authorize**");
      await p.goto(origin + "/auth/callback/?code=synthetic");
      await p.waitForURL(origin + "/portal/");
    });
    for (const [state, label] of Object.entries({
      under_review: "Under eligibility review",
      changes_required: "Corrections requested",
      waitlisted: "On the waitlist",
      awaiting_payment: "Eligibility approved",
      rejected: "Application rejected",
      cancelled: "Application cancelled",
      confirmed: "Registration confirmed",
      payment_submitted: "Payment under review",
      payment_changes_required: "Payment correction requested",
    })) {
      registration.data.application.state = state;
      if (
        state === "changes_required" ||
        state === "payment_changes_required"
      ) {
        registration.data.notices = [
          {
            id: randomUUID(),
            code: state,
            at: new Date().toISOString(),
            member: state === "changes_required" ? "Amina Example" : null,
            reason: "Correct the synthetic entry.",
          },
        ];
        await p.getByRole("button", { name: "Refresh status" }).click();
      } else if (state === "under_review")
        await p.evaluate(() => window.dispatchEvent(new Event("focus")));
      else await p.reload();
      await p.locator(".state-label").filter({ hasText: label }).waitFor();
      if (state.includes("changes_required")) {
        await p
          .locator(".correction")
          .getByText(/Correct the synthetic entry/)
          .waitFor();
        for (const width of [390, 1440]) {
          await p.setViewportSize({ width, height: 900 });
          assert(
            await p.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          );
          const result = await new AxeBuilder({ page: p })
            .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
            .analyze();
          assert.deepEqual(
            result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
            [],
          );
        }
      }
      if (
        [
          "awaiting_payment",
          "payment_submitted",
          "payment_changes_required",
          "confirmed",
        ].includes(state)
      ) {
        if (["confirmed", "payment_submitted"].includes(state))
          await p.getByText("Bank transfer details", { exact: true }).click();
        await p.getByText("Synthetic bank instructions").waitFor();
      } else
        assert.equal(
          await p.getByText("Synthetic bank instructions").count(),
          0,
        );
    }
    registration.data.application.state = "cancelled";
    registration.data.remaining = 3;
    registration.data.needsApproval = true;
    await p.reload();
    await p.getByText("3 attempts remaining").waitFor();
    const retry = p.getByRole("button", { name: "Register Again" });
    assert(await retry.isDisabled());
    registration.data.needsApproval = false;
    await p.reload();
    await retry.click();
    assert.equal(await p.getByLabel("Team name").inputValue(), "");
    assert.equal(registration.data.remaining, 2);
    registration.data.application.state = "submitted";
  }
  await p.reload();
  await p.getByRole("button", { name: "Sign out" }).waitFor();
  await p.goto(origin + "/admin/");
  await p.getByText("This account has no staff assignment.").waitFor();
  needsEnrollment = true;
  await p.reload();
  await p
    .getByRole("button", { name: "Set up or verify authenticator" })
    .click();
  await p.getByLabel("Six-digit code").waitFor();
  await p.getByText("Enter the setup key manually").click();
  await p.getByText("TESTONLY").waitFor();
  needsEnrollment = false;
  staff = true;
  await p.reload();
  await p
    .getByText("Staff authorization verified.", { exact: false })
    .waitFor();
  officer = true;
  await p.setViewportSize({ width: 390, height: 844 });
  await p.reload();
  await p.getByRole("button", { name: "Mobile fixture" }).waitFor();
  await p.getByRole("button", { name: "More filters" }).click();
  assert(await p.getByRole("combobox", { name: /^Pricing/ }).isVisible());
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const duplicateMessage = await p.evaluate(async () => {
    const { finance } = await import("/src/auth/Payment.tsx");
    return finance("approve").then(() => "", error => error.message);
  });
  assert.match(duplicateMessage, /bank transaction reference has already been verified/);
  await p.getByLabel("Dashboard section").selectOption("claimed");
  await p.getByRole("heading", { name: "My claimed teams" }).waitFor();
  await checkAcademics(p, api, origin);
  if(process.argv.includes("--event-day")){
    const {checkEventDayUI}=await import("./event-day-browser.mjs");
    await checkEventDayUI(p,api,origin);
  }
  await p.getByRole("button", { name: "Sign out" }).click();
  await p.waitForURL(origin + "/login/?next=" + encodeURIComponent("/admin/"));
  await p.goto(origin + "/portal/");
  await p.waitForURL("**/login/?next=*");
  await p.getByRole("button", { name: "Continue with Google" }).click();
  await p.waitForURL(api + "/auth/v1/authorize**");
  await p.goto(origin + "/auth/callback/?code=synthetic");
  await p.waitForURL(origin + "/portal/");
  await p.getByText("You are signed in.", { exact: false }).waitFor();
  expired = true;
  await p.reload();
  await p.waitForURL("**/login/?next=*");
  await p.getByRole("button", { name: "Continue with Google" }).waitFor();
  await p.goto(origin + "/auth/callback/?error=denied");
  await p
    .getByText("The sign-in link is invalid or expired.", { exact: false })
    .waitFor();
  assert(!p.url().includes("?"));
  assert.deepEqual(errors, []);
  console.log(
    "PKCE, fixed destinations, refresh, expiry, role guards and logout passed using loopback API fixtures.",
  );
} finally {
  await browser?.close();
  await server.close();
}
