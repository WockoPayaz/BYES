import assert from "node:assert/strict";
import { createHmac } from "node:crypto";

// Synthetic TOTP secrets and verified sessions live in this test process only.
async function verifyTotp(account, checked) {
  const mfa = account.client.auth.mfa;
  const factor = checked(
    await mfa.enroll({ factorType: "totp" }),
    "Enroll synthetic authenticator",
  );
  const bits = [...factor.totp.secret.replace(/=+$/, "")]
    .map((ch) =>
      "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"
        .indexOf(ch.toUpperCase())
        .toString(2)
        .padStart(5, "0"),
    )
    .join("");
  const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const hash = createHmac("sha1", key).update(counter).digest();
  const otp = ((hash.readUInt32BE(hash[19] & 15) & 0x7fffffff) % 1000000)
    .toString()
    .padStart(6, "0");
  const verified = checked(
    await mfa.challengeAndVerify({ factorId: factor.id, code: otp }),
    "Verify synthetic authenticator",
  );
  account.token = verified.access_token;
}
export async function checkHostedAdmin({
  account,
  owner,
  other,
  checked,
  sql,
  proof,
  fixture,
  teams,
  png,
}) {
  const chief = await account(),
    officer = await account(),
    finance = await account();
  sql(
    `insert into byes_private.roles(user_id,role) values('${chief.id}','super_admin')`,
  );
  const rpc = (who, op, params = {}) =>
    who.client.rpc("admin_read", { operation: op, params });
  assert((await rpc(owner, "summary")).error);
  assert((await rpc(chief, "staff")).error);
  await verifyTotp(chief, checked);
  const assign = (who, role, enabled, expected) =>
    chief.client.rpc("admin_role", {
      target: who.id,
      assignment: role,
      enabled,
      expected,
      reason: "Synthetic authorization test",
      confirmed: true,
    });
  assert((await assign(chief, "super_admin", false, ["super_admin"])).error);
  checked(
    await assign(officer, "registration_officer", true, []),
    "Grant test review role",
  );
  checked(
    await assign(finance, "finance_officer", true, []),
    "Grant test finance role",
  );
  assert((await rpc(officer, "summary")).error);
  await verifyTotp(officer, checked);
  await verifyTotp(finance, checked);
  const baseline = checked(
    await rpc(chief, "summary"),
    "Summary before fixture",
  );
  const winner = sql(
    `select id,leader_id from public.applications where event_id='${fixture}' and state='submitted'`,
    true,
  )[0];
  assert(teams.includes(winner.id));
  const team = winner.id,
    leader = winner.leader_id === owner.id ? owner : other;
  assert.equal(winner.leader_id, leader.id);
  // Only a fixture created by this run is attached to the closed edition.
  sql(`update public.applications set event_id=(select id from public.events where edition=2026 and not registration_enabled)
    where id='${team}' and event_id='${fixture}' and leader_id='${leader.id}'`);
  try {
    const summary = checked(
      await rpc(chief, "summary"),
      "Summary with fixture",
    );
    assert.equal(summary.reserved, baseline.reserved + 3);
    assert.equal(summary.available, baseline.available - 3);
    const d = checked(await rpc(officer, "detail", { team }), "Officer detail");
    const row = checked(
      await rpc(officer, "export", {
        q: team,
        pricing: d.pricing,
        state: d.state,
        size: "3",
      }),
      "Scoped export",
    );
    assert.equal(row.total, 1);
    assert.deepEqual(
      Object.keys(row.rows[0]).sort(),
      ["code", "name", "pricing", "size", "state", "submitted_at"].sort(),
    );
    assert((await rpc(finance, "detail", { team })).error);
    const member = d.members[0].id;
    const preview = await proof(
      officer,
      "review-preview",
      0,
      undefined,
      member,
    );
    assert.equal(preview.status, 200);
    assert.equal(preview.headers.get("cache-control"), "no-store");
    assert.equal(
      Buffer.from(await preview.arrayBuffer()).readUInt16BE(),
      0xffd8,
    );
    assert.equal(
      (await proof(finance, "review-preview", 0, undefined, member)).status,
      403,
    );
    assert(
      (
        await officer.client.rpc("review_proof", {
          person: member,
          verified_actor: officer.id,
          verified_aal: "aal2",
        })
      ).error,
    );
    const decide = (who, operation, version, member) =>
      who.client.rpc("admin_decide", {
        operation,
        params: {
          team,
          version,
          member,
          confirm: true,
          reason: "Synthetic eligibility decision",
        },
      });
    assert((await decide(finance, "approved", d.version, member)).error);
    assert((await decide(officer, "approve_team", d.version)).error);
    const race = await Promise.all(
      [chief, officer].map((who) => decide(who, "approved", d.version, member)),
    );
    assert.equal(race.filter((r) => !r.error).length, 1);
    assert.equal(
      race.find((r) => r.error).error.message,
      "Application changed",
    );
    for (const p of d.members.slice(1)) {
      const current = checked(
        await rpc(officer, "detail", { team }),
        "Reload review",
      );
      checked(
        await decide(officer, "approved", current.version, p.id),
        "Approve fixture participant",
      );
    }
    const current = checked(
      await rpc(officer, "detail", { team }),
      "Final review",
    );
    checked(
      await decide(officer, "approve_team", current.version),
      "Approve fixture team",
    );
    assert.equal(
      (await proof(officer, "review-preview", 0, undefined, member)).status,
      403,
    );
    assert.deepEqual(
      checked(await rpc(finance, "detail", { team }), "Finance-stage detail")
        .members,
      [],
    );
    const portal = checked(
      await leader.client.rpc("registration", { action: "read" }),
      "Leader notices",
    );
    assert.equal(portal.application.state, "awaiting_payment");
    assert(portal.notices.some((n) => n.code === "awaiting_payment"));
    // Return this run's application to its isolated edition before introducing test instructions.
    sql(`update public.applications set event_id='${fixture}' where id='${team}' and leader_id='${leader.id}';
      insert into byes_private.bank_versions(event_id,bank,holder,iban,instructions)
      values('${fixture}','Fixture bank','Synthetic account','PK00TEST0000000000000000','Fixture only')`);
    const action = (who, operation, params = {}) =>
      who.client.rpc("finance_action", {
        operation,
        params: { team, ...params },
      });
    const pay = checked(await action(leader, "detail"), "Payment instructions");
    const headers = {
      "x-bank-version": pay.bank.id,
      "x-application-version": pay.version,
    };
    assert.equal(
      (
        await proof(
          leader === owner ? other : owner,
          "receipt-upload",
          0,
          png,
          team,
          headers,
        )
      ).status,
      403,
    );
    assert.equal(
      (
        await proof(
          leader,
          "receipt-upload",
          0,
          Buffer.from("invalid synthetic receipt"),
          team,
          headers,
        )
      ).status,
      422,
    );
    const uploaded = await proof(
      leader,
      "receipt-upload",
      0,
      png,
      team,
      headers,
    );
    assert.equal(uploaded.status, 200);
    const receipt = await uploaded.json();
    checked(
      await action(leader, "submit", {
        bank: pay.bank.id,
        version: pay.version,
        receipt,
        reference: "Synthetic-" + team,
        amount: pay.total - 5,
        date: "2026-12-01",
        method: "Easypaisa",
      }),
      "Submit team transfer",
    );
    const pending = checked(await action(finance, "detail"), "Finance review");
    const payment = pending.history[0].id,
      previewHeaders = { "x-payment": payment };
    assert.equal(
      (
        await proof(
          officer,
          "receipt-preview",
          0,
          undefined,
          team,
          previewHeaders,
        )
      ).status,
      403,
    );
    const privatePreview = await proof(
      finance,
      "receipt-preview",
      0,
      undefined,
      team,
      previewHeaders,
    );
    assert.equal(privatePreview.status, 200);
    assert.equal(privatePreview.headers.get("cache-control"), "no-store");
    const args = {
      payment,
      version: pending.version,
      reason: "Synthetic bank verification",
      checked: true,
      amount: pay.total,
      reference: "Fixture credit " + team,
    };
    assert((await action(leader, "approve", args)).error);
    const decisions = await Promise.all(
      [finance, chief].map((who) => action(who, "approve", args)),
    );
    assert.equal(decisions.filter((r) => !r.error).length, 1);
    checked(
      await action(decisions[0].error ? chief : finance, "approve", args),
      "Retry committed confirmation",
    );
    const verified = checked(
      await action(leader, "detail"),
      "Confirmed payment",
    );
    assert.equal(verified.state, "confirmed");
    assert.equal(verified.history[0].verified, pay.total);
    console.log(
      "Hosted receipt validation, role isolation, private preview, bank-record confirmation, concurrent reviewers and idempotent retry passed.",
    );
    checked(
      await assign(officer, "registration_officer", false, [
        "registration_officer",
      ]),
      "Revoke test role",
    );
    assert((await rpc(officer, "summary")).error);
    console.log(
      "Hosted real TOTP, role grant and revocation, scoped stats/export, finance isolation, private JPEG preview, simultaneous reviews, approval and leader notification passed.",
    );
  } finally {
    sql(`begin;delete from byes_private.member_reviews where member in (select id from public.participants where application_id='${team}');
      delete from byes_private.reviews where application_id='${team}';
      update public.applications set event_id='${fixture}' where id='${team}' and leader_id='${leader.id}';commit;`);
  }
}
