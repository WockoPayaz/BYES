import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { chromium } from "playwright";
import { createServer as vite } from "vite";
import assert from "node:assert/strict";
import { checkWizard } from "./registration-browser.mjs";
import { checkPayments } from "./payment-browser.mjs";
import { checkAdmin } from "./admin-browser.mjs";

// Disposable Auth and Storage contracts. PostgREST, the migration, the Edge
// handler, the image codecs, the browser client and the HTTP transfers are real.
export async function localRegistration({ query, token, endpoint, edgePort }) {
  const id = randomUUID(),
    email = "fixture@example.invalid";
  const reviewer = randomUUID();
  await query(
    "insert into auth.users(id,email) values($1,'reviewer@example.invalid')",
    [reviewer],
  );
  await query(
    "insert into byes_private.roles(user_id,role) values($1,'registration_officer')",
    [reviewer],
  );
  const reviewToken = token(reviewer);
  await query("insert into auth.users(id,email) values($1,$2)", [id, email]);
  await query(
    "update public.events set registration_enabled=true,early_until=now()+interval '1 day',closes_at=now()+interval '2 days',capacity=100 where edition=2026",
  );
  const access = token(id),
    secret = token(randomUUID(), "service_role"),
    objects = new Map();
  const user = {
    id,
    email,
    email_confirmed_at: new Date().toISOString(),
    aud: "authenticated",
    app_metadata: { provider: "google" },
    user_metadata: {},
    created_at: new Date().toISOString(),
  };
  const edgeURL = "http://127.0.0.1:" + edgePort;
  let failSave = false,
    failUpload = true;
  const gateway = createServer(async (req, res) => {
    try {
      const path = new URL(req.url, "http://localhost").pathname;
      res.setHeader("Access-Control-Allow-Origin", "http://127.0.0.1:5174");
      res.setHeader(
        "Access-Control-Allow-Headers",
        req.headers["access-control-request-headers"] || "*",
      );
      res.setHeader("Access-Control-Allow-Methods", "POST,GET,DELETE,OPTIONS");
      const send = (status, data) => {
        res.writeHead(status, { "Content-Type": "application/json" });
        res.end(JSON.stringify(data));
      };
      if (req.method === "OPTIONS") return send(200, {});
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const bytes = Buffer.concat(chunks);
      if (path === "/auth/v1/user")
        return req.headers.authorization === "Bearer " + reviewToken
          ? send(200, {
              ...user,
              id: reviewer,
              email: "reviewer@example.invalid",
            })
          : req.headers.authorization === "Bearer " + access
            ? send(200, user)
            : send(401, {});
      if (path.startsWith("/storage/v1/object/")) {
        if (req.headers.authorization !== "Bearer " + secret)
          return send(403, {});
        const parts = path
          .slice("/storage/v1/object/".length)
          .replace(/^authenticated\//, "")
          .split("/");
        if (!["byes-age-proofs","byes-payment-receipts"].includes(parts[0])) return send(404, {});
        const key = parts[1];
        if (req.method === "POST") {
          await query(
            "insert into storage.objects(bucket_id,name) values($2,$1)",
            [key,parts[0]],
          );
          objects.set(key, bytes);
          return send(200, { Key: parts.join("/") });
        }
        if (req.method === "GET" && objects.has(key)) {
          res.writeHead(200, { "Content-Type": "image/jpeg" });
          res.end(objects.get(key));
          return;
        }
        if (req.method === "DELETE") {
          for (const removed of JSON.parse(bytes).prefixes) {
            objects.delete(removed);
            await query(
              "delete from storage.objects where bucket_id=$2 and name=$1",
              [removed,parts[0]],
            );
          }
          return send(200, []);
        }
        return send(404, {});
      }
      const edge = path === "/functions/v1/registration-proof";
      if (!edge && !path.startsWith("/rest/v1/")) return send(404, {});
      if (edge && failUpload && req.headers["x-operation"] === "upload") {
        failUpload = false;
        return send(503, {});
      }
      if (
        !edge &&
        failSave &&
        path.endsWith("/registration") &&
        JSON.parse(bytes).action === "save"
      ) {
        failSave = false;
        return send(503, { message: "Fixture network interruption" });
      }
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers))
        if (
          !["host", "connection", "content-length", "accept-encoding"].includes(
            k,
          ) &&
          typeof v === "string"
        )
          headers.set(k, v);
      const upstream = await fetch(
        edge ? edgeURL : endpoint + req.url.slice("/rest/v1/".length),
        { method: req.method, headers, body: bytes.length ? bytes : undefined },
      );
      res.writeHead(upstream.status, {
        "Content-Type":
          upstream.headers.get("content-type") || "application/json",
      });
      res.end(Buffer.from(await upstream.arrayBuffer()));
    } catch {
      if (!res.headersSent) res.writeHead(503);
      res.end();
    }
  });
  await new Promise((resolve) => gateway.listen(0, "127.0.0.1", resolve));
  const api = "http://127.0.0.1:" + gateway.address().port;
  const worker = spawn(
    process.env.BYES_DENO,
    [
      "eval",
      "--no-lock",
      "--node-modules-dir=none",
      "const serve=Deno.serve; Deno.serve=(handler)=>serve({hostname:'127.0.0.1',port:" +
        edgePort +
        "},handler); await import('./supabase/functions/registration-proof/index.ts')",
    ],
    {
      env: {
        ...process.env,
        SUPABASE_URL: api,
        SUPABASE_SERVICE_ROLE_KEY: secret,
        SUPABASE_ANON_KEY: "sb_publishable_fixture",
      },
      windowsHide: true,
      stdio: ["ignore", "ignore", "pipe"],
    },
  );
  let workerExit = false;
  worker.on("exit", () => {
    workerExit = true;
  });
  worker.stderr.resume();
  let server, browser;
  try {
    let ready = false;
    for (let i = 0; i < 240 && !workerExit; i++) {
      try {
        ready = (await fetch(edgeURL, { method: "OPTIONS" })).ok;
      } catch {
        /* Cold runtime. */
      }
      if (ready) break;
      await new Promise((r) => setTimeout(r, 250));
    }
    assert(ready, "Local Deno worker startup failed");
    assert.equal(
      (
        await fetch(edgeURL, {
          method: "POST",
          body: Buffer.alloc(2 * 1024 * 1024 + 1),
        })
      ).status,
      413,
    );
    server = await vite({
      server: { port: 5174, host: "127.0.0.1", strictPort: true },
      define: {
        "import.meta.env.VITE_DEV_AUTH": JSON.stringify("true"),
        "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(api),
        "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(
          "sb_publishable_fixture",
        ),
      },
    });
    await server.listen();
    const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
    browser = await chromium.launch({
      executablePath:
        process.env.BYES_BROWSER || (existsSync(chrome) ? chrome : undefined),
    });
    const page = await browser.newPage();
    const session = {
      access_token: access,
      refresh_token: randomUUID(),
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      token_type: "bearer",
      user,
    };
    await page.addInitScript((s) => {
      if (!localStorage.getItem("sb-127-auth-token"))
        localStorage.setItem("sb-127-auth-token", JSON.stringify(s));
    }, session);
    await page.goto("http://127.0.0.1:5174/portal/");
    await checkWizard(page, {
      interrupt() {
        failSave = true;
      },
    });
    const {
      rows: [row],
    } = await query(
      "select state,reserved,total_pkr from public.applications where leader_id=$1",
      [id],
    );
    assert.deepEqual(row, {
      state: "submitted",
      reserved: 3,
      total_pkr: "7500",
    });
    assert.equal(objects.size, 3);
    const staffPage = await browser.newPage();
    await staffPage.addInitScript(
      (s) => localStorage.setItem("sb-127-auth-token", JSON.stringify(s)),
      {
        ...session,
        access_token: reviewToken,
        user: { ...user, id: reviewer, email: "reviewer@example.invalid" },
      },
    );
    const team = (
      await query("select id from public.applications where leader_id=$1", [id])
    ).rows[0].id;
    await checkAdmin({
      page: staffPage,
      leaderPage: page,
      team,
      endpoint,
      access: reviewToken,
    });
    await query("insert into byes_private.roles(user_id,role) values($1,'super_admin')",[reviewer]);
    const admission=async (jwt,operation,lookup,member_id)=>fetch(endpoint+"rpc/admission",{method:"POST",headers:{Authorization:"Bearer "+jwt,"Content-Type":"application/json"},body:JSON.stringify({operation,lookup,member_id})});
    assert(!(await admission(access,"pass",team)).ok);
    await checkPayments(staffPage,page);
    const pass=await (await admission(access,"pass",team)).json();
    assert.equal(pass.members.length,3);
    assert.deepEqual(Object.keys(pass.members[0]).sort(),["leader","name"]);
    assert(!(await admission(reviewToken,"pass",team)).ok);
    assert(!(await admission(reviewToken,"scan",pass.token)).ok);
    await query("insert into byes_private.roles(user_id,role) values($1,'check_in_officer')",[reviewer]);
    assert(!(await admission(reviewToken,"scan",randomUUID())).ok);
    const found=await (await admission(reviewToken,"scan",pass.token)).json();
    assert.equal(found.registration,pass.registration);
    const act=(op,member=found.members[0].id)=>admission(reviewToken,op,pass.registration,member);
    assert(!(await act("attend",randomUUID())).ok);
    assert(!(await act("collect")).ok);
    for(const op of ["attend","collect"]){
      const results=await Promise.all([act(op),act(op)]);
      assert.equal(results.filter(r=>r.ok).length,1);
    }
    const record=(await query("select * from byes_private.arrivals where member=$1",[found.members[0].id])).rows[0];
    assert.equal(record.arrived_by,reviewer);assert.equal(record.collected_by,reviewer);
    assert(record.arrived_at && record.collected_at);
    await staffPage.reload();
    await staffPage.getByRole("button",{name:"Check-in",exact:true}).click();
    await staffPage.getByLabel("Registration ID").fill(pass.registration);
    await staffPage.getByRole("button",{name:"Search",exact:true}).click();
    await staffPage.getByText(/ID card collected/).waitFor();
    assert.equal(await staffPage.getByRole("button",{name:"Check in",exact:true}).count(),2);
    console.log("Admission authorization, opaque QR, serial search and concurrent attendance/card writes passed.");
    console.log(
      "Full browser flow passed through real local PostgREST, PostgreSQL and Deno proof processing with synthetic Auth/Storage contracts.",
    );
  } finally {
    await browser?.close();
    await server?.close();
    if (worker.exitCode === null && !workerExit) {
      const stopped = once(worker, "exit");
      worker.kill();
      await stopped;
    }
    gateway.closeAllConnections();
    await new Promise((r) => gateway.close(r));
  }
}
