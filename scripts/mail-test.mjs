import assert from "node:assert/strict";
import {
  renderMail,
  resendAdapter,
  deliverOne,
} from "./transactional-mail.mjs";
const portal = "https://byes.example.invalid/portal/";
const job = {
  id: "synthetic",
  lease: "fixture",
  email: "fixture@example.invalid",
  kind: "confirmed",
};
for (const kind of [
  "submitted",
  "under_review",
  "changes_required",
  "awaiting_payment",
  "rejected",
  "payment_rejected",
  "payment_submitted",
  "payment_changes_required",
  "confirmed",
  "cancelled",
  "waitlisted",
  "promoted",
  "refund",
  "announcement",
]) {
  const message = renderMail(kind, portal);
  assert(message.html.includes(portal));
  assert(message.text.includes(portal));
  assert(!message.html.includes(job.email));
}
assert.throws(() => renderMail("confirmed", "http://example.invalid"));
for (const [code, expected] of [
  [200, "accepted"],
  [429, "retry"],
  [503, "retry"],
  [403, "failed"],
]) {
  const send = resendAdapter(
    "fixture",
    "fixture@example.invalid",
    async (url, options) => {
      assert.equal(options.headers["Idempotency-Key"], "byes-synthetic");
      return new Response(null, {
        status: code,
        headers: { "Retry-After": "90" },
      });
    },
  );
  const calls = [];
  await deliverOne(
    async (op, args) => {
      calls.push([op, args]);
      return job;
    },
    send,
    portal,
  );
  assert.equal(calls[1][0], expected);
  assert.equal(calls[1][1].lease, "fixture");
  if (code === 429) assert.equal(calls[1][1].delay, 90);
}
const hugeDelay = resendAdapter(
  "fixture",
  "fixture@example.invalid",
  async () =>
    new Response(null, {
      status: 429,
      headers: { "Retry-After": "999999999999" },
    }),
);
assert.equal(
  (await hugeDelay(job, renderMail("submitted", portal))).delay,
  86400,
);
console.log(
  "14 branded templates, accepted delivery, retry, rate limit, permanent failure and stable provider key passed with mocked transport.",
);
