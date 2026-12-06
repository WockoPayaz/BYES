import { createClient } from "@supabase/supabase-js";
import { pathToFileURL } from "node:url";

const subjects = {
  submitted: "Application submitted",
  under_review: "Eligibility review started",
  changes_required: "Eligibility corrections requested",
  awaiting_payment: "Eligibility approved",
  rejected: "Eligibility decision",
  payment_rejected: "Payment submission rejected",
  payment_submitted: "Payment receipt submitted",
  payment_changes_required: "Payment corrections requested",
  confirmed: "Registration confirmed",
  cancelled: "Application cancelled",
  waitlisted: "Waitlist status updated",
  promoted: "Application promoted from the waitlist",
  refund: "Exceptional refund update",
  announcement: "New organizer announcement",
};
const guidance = {
  submitted:
    "Your team is in the eligibility queue. You can follow the review in the portal.",
  under_review: "The registration team has started reviewing your application.",
  changes_required:
    "Open the correction request in your portal, update the requested information and resubmit.",
  awaiting_payment:
    "Open the portal for your team's locked fee and the organizer's combined transfer instructions.",
  rejected: "Open the portal to read the organizer's eligibility decision.",
  payment_rejected:
    "Read the finance decision in your portal before taking any further action.",
  payment_submitted:
    "Finance will check your receipt against bank records. You can track the review in the portal.",
  payment_changes_required:
    "Read the finance officer's request before resubmitting your transfer details.",
  confirmed:
    "Your team can now download its registration confirmation from the portal.",
  cancelled:
    "Your application is closed. The portal contains your application history.",
  waitlisted:
    "Your team is on the waitlist. Check the portal for changes to your place.",
  promoted:
    "A place has become available for your team. Follow your application in the portal.",
  refund:
    "The organizer recorded an exceptional refund update. Sign in to review it.",
  announcement:
    "A new organizer message is available in your notification centre.",
};
export function renderMail(kind, portal) {
  const url = new URL(portal);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== "/portal/"
  )
    throw Error("Configure the approved HTTPS portal URL");
  const subject = subjects[kind] || "Application update";
  const body = guidance[kind] || "Sign in to review your application.";
  return {
    subject: "BYES · " + subject,
    text: subject + ". " + body + " " + url.href,
    html:
      '<main style="font-family:Arial;color:#162934;background:#eee8db;padding:24px"><p>Balochistan Youth Entrepreneurship Summit</p><h1>' +
      subject +
      "</h1><p>" +
      body +
      '</p><a href="' +
      url.href.replaceAll("&", "&amp;").replaceAll('"', "&quot;") +
      '">Open participant portal</a></main>',
  };
}
export function resendAdapter(key, from, request = fetch) {
  return async (job, message) => {
    const response = await request("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(15000),
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
        "Idempotency-Key": "byes-" + job.id,
      },
      body: JSON.stringify({ from, to: [job.email], ...message }),
    });
    if (response.ok) return { operation: "accepted" };
    const after = response.headers.get("retry-after");
    const delay = after
      ? Number.isFinite(Number(after))
        ? Number(after)
        : Math.ceil((Date.parse(after) - Date.now()) / 1000)
      : 0;
    return {
      operation:
        [408, 409, 429].includes(response.status) || response.status >= 500
          ? "retry"
          : "failed",
      delay: Number.isFinite(delay)
        ? Math.min(86400, Math.max(0, Math.ceil(delay)))
        : 0,
    };
  };
}
export async function deliverOne(rpc, send, portal) {
  const job = await rpc("claim", {});
  if (!job) return false;
  let result;
  try {
    result = await send(job, renderMail(job.kind, portal));
  } catch {
    result = { operation: "retry" };
  }
  await rpc(result.operation, {
    id: job.id,
    lease: job.lease,
    delay: result.delay || 0,
  });
  return result.operation !== "retry";
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const env = process.env;
  if (env.BYES_MAIL_ENABLED !== "true")
    console.log("External email delivery disabled.");
  else {
    for (const name of [
      "SUPABASE_URL",
      "SUPABASE_SERVICE_ROLE_KEY",
      "BYES_MAIL_FROM",
      "RESEND_API_KEY",
      "BYES_PORTAL_URL",
    ])
      if (!env[name]) throw Error("Missing " + name);
    renderMail("submitted", env.BYES_PORTAL_URL);
    const db = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const rpc = async (operation, args) => {
      const r = await db.rpc("mail_job", { operation, args });
      if (r.error) throw Error("Mail queue unavailable");
      return r.data;
    };
    const send = resendAdapter(env.RESEND_API_KEY, env.BYES_MAIL_FROM);
    for (let i = 0; i < 20; i++) {
      if (!(await deliverOne(rpc, send, env.BYES_PORTAL_URL))) break;
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
}
