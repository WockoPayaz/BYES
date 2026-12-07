// Explicitly targets the known development project. Keys and session tokens
// stay in memory; only opaque synthetic fixture IDs enter SQL.
import { execFile, execFileSync } from "node:child_process";
import { promisify } from "node:util";
import { randomUUID, randomInt } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import assert from "node:assert/strict";
import { checkHostedAdmin } from "./hosted-admin-test.mjs";

const ref = "vtzhmwkhysgnrkhfbsug",
  remote = "--remote=" + ref;
const url = "https://" + ref + ".supabase.co";
const exe = process.env.BYES_SUPABASE_CLI || "supabase";
function cli(...args) {
  return JSON.parse(
    execFileSync(exe, args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    }),
  );
}
assert(
  cli("projects", "list", "-o", "json").some(
    (p) => p.id === ref && p.name === "byes-2026-dev",
  ),
);
const keys = cli("projects", "api-keys", remote, "--reveal", "-o", "json");
const secret = keys.find((k) => k.name === "service_role")?.api_key;
const publish =
  keys.find((k) => k.type === "publishable")?.api_key ||
  keys.find((k) => k.name === "anon")?.api_key;
assert(secret && publish, "Development test credentials unavailable");
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(url, secret, options);
const ownerUsers = [];
const fixture = randomUUID(),
  team = randomUUID(),
  person = randomUUID(),
  otherTeam = randomUUID();
const members = [person, ...Array.from({ length: 5 }, () => randomUUID())];
const sql = (s, readonly = false) =>
  cli("db", "query", remote, readonly ? "--read-only" : "--yes", s).rows;
function checked(result, operation) {
  if (result.error)
    throw new Error(
      operation +
        " failed (" +
        (result.error.code || result.error.status || "service error") +
        ")",
    );
  return result.data;
}
async function account() {
  const email = "byes-pass4-" + randomUUID() + "@example.com";
  const user = checked(
    await admin.auth.admin.createUser({ email, email_confirm: true }),
    "Create synthetic user",
  ).user;
  ownerUsers.push(user.id);
  // Admin-generated one-time link is consumed in memory. No mail is sent and
  // the Google-only provider configuration stays in place.
  const link = checked(
    await admin.auth.admin.generateLink({ type: "magiclink", email }),
    "Generate synthetic session",
  );
  const client = createClient(url, publish, options);
  const signed = checked(
    await client.auth.verifyOtp({
      type: "magiclink",
      token_hash: link.properties.hashed_token,
    }),
    "Verify synthetic session",
  );
  return { id: user.id, client, token: signed.session.access_token };
}
const proof = (account, op, rev, body, member = person, headers = {}) =>
  fetch(url + "/functions/v1/registration-proof", {
    method: "POST",
    headers: {
      apikey: publish,
      Authorization: "Bearer " + account.token,
      "x-member": member,
      "x-operation": op,
      "x-revision": String(rev),
      "x-document-type": "passport",
      "Content-Type": "image/jpeg",
      ...headers,
    },
    body,
  });
let seeded = false;
try {
  assert.equal(
    sql(
      "select registration_enabled from public.events where edition=2026",
      true,
    )[0].registration_enabled,
    false,
  );
  const owner = await account(),
    other = await account();
  for (const account of [owner, other]) {
    const view = checked(
      await account.client.rpc("registration", { action: "read" }),
      "Read own application",
    );
    assert.equal(view.application, null);
    assert.equal(view.open, false);
    assert(
      (await account.client.rpc("registration", { action: "start" })).error,
    );
    assert(
      (await account.client.rpc("proof_operation", { operation: "garbage" }))
        .error,
    );
  }
  // A separate fixture edition has no participant start route. Edition 2026
  // remains closed to everyone throughout the real Storage HTTP checks.
  sql(`begin;
    insert into public.events(id,edition,name,registration_enabled,early_until,closes_at,early_pkr,regular_pkr,capacity,min_team,max_team,max_age,timezone)
    values('${fixture}',${-randomInt(1, 2000000000)},'Synthetic storage fixture',true,now()+interval '1 hour',now()+interval '2 hours',2500,3000,3,3,5,19,'Asia/Karachi');
    insert into byes_private.event_settings(event_id) values('${fixture}');
    insert into public.applications(id,event_id,leader_id) values('${team}','${fixture}','${owner.id}');
    insert into byes_private.registration_details(team) values('${team}');
    insert into public.participants(id,application_id,position,is_leader) values('${person}','${team}',1,true);commit;`);
  seeded = true;
  const png = await readFile("public/brand/byes-ink.png");
  const foreign = await proof(other, "upload", 0, png);
  assert(
    [403, 409].includes(foreign.status),
    "Cross-team upload status " + foreign.status,
  );
  const invalid = await proof(
    owner,
    "upload",
    0,
    Buffer.from("synthetic invalid image"),
  );
  assert.equal(invalid.status, 422, "Content validation");
  const upload = await proof(owner, "upload", 0, png);
  assert.equal(upload.status, 200, "Valid PNG upload");
  assert.equal(await upload.json(), 1);
  const preview = await proof(owner, "preview", 1);
  assert.equal(preview.status, 200);
  assert.equal(preview.headers.get("cache-control"), "no-store");
  const jpeg = Buffer.from(await preview.arrayBuffer());
  assert.equal(jpeg.readUInt16BE(), 0xffd8);
  console.log(
    "Hosted owner PNG upload, normalized JPEG preview and cross-team upload denial passed.",
  );
  const key = sql(
    `select object_id from byes_private.eligibility_documents where participant_id='${person}'`,
    true,
  )[0].object_id;
  for (const client of [
    owner.client,
    other.client,
    createClient(url, publish, options),
  ]) {
    const b = client.storage.from("byes-age-proofs");
    assert((await b.download(key)).error);
    assert((await b.createSignedUrl(key, 60)).error);
    assert(
      (await b.upload(randomUUID(), png, { contentType: "image/png" })).error,
    );
  }
  assert.equal((await proof(other, "preview", 1)).status, 403);
  assert.equal(
    (
      await proof(
        owner,
        "upload",
        1,
        jpeg.subarray(0, Math.floor(jpeg.length / 2)),
      )
    ).status,
    422,
  );
  const oversized = await proof(
    owner,
    "upload",
    1,
    Buffer.alloc(2 * 1024 * 1024 + 1),
  );
  assert(
    [413, 422, 503].includes(oversized.status),
    "Oversized image response " + oversized.status,
  );
  console.log(
    "Oversized body rejected with HTTP " +
      oversized.status +
      ". Checking that the saved document and revision survived.",
  );
  assert.equal(
    sql(
      `select revision from byes_private.registration_details where team='${team}'`,
      true,
    )[0].revision,
    1,
  );
  assert.equal(
    sql(
      `select object_id from byes_private.eligibility_documents where participant_id='${person}'`,
      true,
    )[0].object_id,
    key,
  );
  assert.equal((await proof(owner, "upload", 1, jpeg)).status, 200);
  assert((await admin.storage.from("byes-age-proofs").download(key)).error);
  assert.equal((await proof(owner, "remove", 2)).status, 200);
  assert.equal((await proof(owner, "preview", 3)).status, 403);
  const expired = await proof(
    { token: "expired-synthetic-session" },
    "preview",
    3,
  );
  assert.equal(expired.status, 401);
  assert.equal(
    (await other.client.from("participants").select("id").eq("id", person)).data
      ?.length,
    0,
  );
  assert(
    (
      await owner.client
        .from("applications")
        .update({ unit_pkr: 1, state: "confirmed" })
        .eq("id", team)
    ).error,
  );
  sql(`begin;
    insert into public.applications(id,event_id,leader_id) values('${otherTeam}','${fixture}','${other.id}');
    insert into byes_private.registration_details(team) values('${otherTeam}');
    update public.participants set full_name='Synthetic leader',birth_date=current_date-interval '18 years' where id='${person}';
    insert into public.participants(id,application_id,position,is_leader,full_name,birth_date) values
      ${members
        .slice(1)
        .map(
          (id, i) =>
            `('${id}','${i < 2 ? team : otherTeam}',${((i + 1) % 3) + 1},${i === 2},'Synthetic member',current_date-interval '18 years')`,
        )
        .join(",")};commit;`);
  await Promise.all(
    [owner, other].map(async (account, i) => {
      for (let j = 0; j < 3; j++)
        assert.equal(
          (
            await proof(
              account,
              "upload",
              (i === 0 ? 3 : 0) + j,
              jpeg,
              members[i * 3 + j],
            )
          ).status,
          200,
        );
    }),
  );
  const run = promisify(execFile);
  const submits = await Promise.allSettled(
    [owner, other].map((account, i) =>
      run(
        exe,
        [
          "db",
          "query",
          remote,
          "--yes",
          `begin;select set_config('request.jwt.claims','{"sub":"${account.id}","aal":"aal1"}',true);select byes_private.submit('${i === 0 ? team : otherTeam}');commit;`,
        ],
        { windowsHide: true },
      ),
    ),
  );
  assert.equal(submits.filter((r) => r.status === "fulfilled").length, 1);
  const loser = submits.find((r) => r.status === "rejected");
  assert.match(loser.reason.stderr + loser.reason.stdout, /Capacity reached/);
  assert.equal(
    Number(
      sql(
        `select sum(reserved) as seats from public.applications where event_id='${fixture}'`,
        true,
      )[0].seats,
    ),
    3,
  );
  console.log(
    "Hosted competing transactions for the final three seats produced one complete reservation and one capacity rejection.",
  );
  console.log(
    "Hosted direct API passed: closed edition, synthetic sessions, PNG/JPEG validation, private preview, malformed/truncated/oversize rejection, cross-team isolation, replacement, removal, expired session and denied protected writes.",
  );
  if (process.argv.includes("--admin"))
    await checkHostedAdmin({
      account,
      owner,
      other,
      checked,
      sql,
      proof,
      fixture,
      teams: [team, otherTeam],
      png,
    });
} finally {
  if (seeded) {
    // Remove any remaining fixture bytes via Storage before releasing their references.
    const memberIds = members.map((id) => "'" + id + "'").join(",");
    const teamIds = "'" + team + "','" + otherTeam + "'";
    const objects = sql(
      `select object_id from byes_private.eligibility_documents where participant_id in (${memberIds}) and object_id is not null union select object_id from byes_private.proof_queue where member in (${memberIds})`,
      true,
    );
    const receipts = sql(
      `select receipt_id as id from byes_private.payments where application_id in (${teamIds}) union select id from byes_private.receipt_uploads where team in (${teamIds})`,
      true,
    );
    if (receipts.length)
      checked(
        await admin.storage
          .from("byes-payment-receipts")
          .remove(receipts.map((r) => r.id)),
        "Clean fixture receipts",
      );
    if (objects.length)
      checked(
        await admin.storage
          .from("byes-age-proofs")
          .remove(objects.map((x) => x.object_id)),
        "Clean fixture objects",
      );
    sql(`begin;
      update public.applications set state='draft',reserved=0 where id in (${teamIds}) and event_id='${fixture}';
      delete from byes_private.receipt_uploads where team in (${teamIds});
      delete from byes_private.payments where application_id in (${teamIds});
      delete from byes_private.bank_versions where event_id='${fixture}';
      delete from byes_private.eligibility_documents where participant_id in (${memberIds});
      delete from byes_private.proof_queue where member in (${memberIds});
      delete from public.participants where id in (${memberIds}) and application_id in (${teamIds});
      delete from byes_private.registration_details where team in (${teamIds});
      delete from public.status_history where application_id in (${teamIds});
      delete from public.notifications where application_id in (${teamIds});
      delete from public.applications where id in (${teamIds}) and event_id='${fixture}';
      delete from byes_private.event_settings where event_id='${fixture}';
      delete from public.events where id='${fixture}' and edition<0;commit;`);
  }
  for (const id of ownerUsers)
    checked(await admin.auth.admin.deleteUser(id), "Clean synthetic identity");
  assert.equal(
    sql(
      "select registration_enabled from public.events where edition=2026",
      true,
    )[0].registration_enabled,
    false,
  );
  console.log(
    "Cleaned this run's fixtures and verified 2026 registration is closed.",
  );
}
