import { spawn } from "node:child_process";
import { createHmac, randomBytes } from "node:crypto";
import { once } from "node:events";
import assert from "node:assert/strict";
import { localRegistration } from "./local-registration-e2e.mjs";

export async function checkDataAPI({
  binary,
  dbPort,
  httpPort,
  password,
  ids,
  teams,
  query,edgePort,
}) {
  const signingKey = randomBytes(32).toString("hex");
  const proc = spawn(binary, [], {
    stdio: ["ignore", "ignore", "pipe"],
    windowsHide: true,
    env: {
      ...process.env,
      PGRST_DB_URI:
        "postgres://postgres:" +
        password +
        "@127.0.0.1:" +
        dbPort +
        "/postgres",
      PGRST_DB_SCHEMAS: "public",
      PGRST_DB_ANON_ROLE: "anon",
      PGRST_JWT_SECRET: signingKey,
      PGRST_SERVER_HOST: "127.0.0.1",
      PGRST_SERVER_PORT: String(httpPort),
      PGRST_DB_CONFIG: "false",
    },
  });
  let diagnostics = "";
  proc.stderr.on("data", (chunk) => {
    diagnostics = (
      diagnostics +
      chunk
        .toString()
        .replaceAll(password, "[redacted]")
        .replaceAll(signingKey, "[redacted]")
    ).slice(-2000);
  });
  const stopped = once(proc, "exit");
  function token(user,role="authenticated") {
    const base = (obj) =>
      Buffer.from(JSON.stringify(obj)).toString("base64url");
    const body =
      base({ alg: "HS256", typ: "JWT" }) +
      "." +
      base({
        role,
        sub: user,
        aal: "aal2",
        exp: Math.floor(Date.now() / 1000) + 3600,
      });
    return (
      body +
      "." +
      createHmac("sha256", signingKey).update(body).digest("base64url")
    );
  }
  const endpoint = "http://127.0.0.1:" + httpPort + "/";
  const request = (path, user, options = {}) =>
    fetch(endpoint + path, {
      ...options,
      headers: {
        ...(user ? { Authorization: "Bearer " + token(user) } : {}),
        "Content-Type": "application/json",
      },
    });
  try {
    let ready = false;
    for (let i = 0; i < 100 && !ready; i++) {
      try {
        ready = (await request("events?select=id")).ok;
      } catch {
        /* Database schema cache is starting. */
      }
      if (!ready) await new Promise((r) => setTimeout(r, 100));
    }
    assert(ready, "PostgREST startup failed: " + diagnostics);
    assert([401, 403].includes((await request("applications")).status));
    for (let i = 0; i < ids.length; i++) {
      const r = await request("applications?select=id", ids[i]);
      assert.equal(r.status, 200);
      const rows = await r.json();
      assert.equal(rows.length, i < 2 ? 1 : i === 4 ? 2 : 0);
      if (i < 2) assert.equal(rows[0].id, teams[i]);
      const roster = await request("participants?select=id", ids[i]);
      assert.equal((await roster.json()).length, i < 2 ? 3 : i === 4 ? 6 : 0);
      const edit = await request("applications?id=eq." + teams[0], ids[i], {
        method: "PATCH",
        body: JSON.stringify({ unit_pkr: 1, state: "confirmed" }),
      });
      assert.equal(edit.status, 403);
      const roles = await request("roles", ids[i], {
        method: "POST",
        body: JSON.stringify({ user_id: ids[i], role: "super_admin" }),
      });
      assert.equal(roles.status, 404);
    }
    console.log("Direct PostgREST HTTP checks passed for six identities.");
    if(process.env.BYES_DENO) await localRegistration({query,token,endpoint,edgePort});
  } finally {
    if (proc.exitCode === null) {
      proc.kill();
      await stopped;
    }
  }
}
