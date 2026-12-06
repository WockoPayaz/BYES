import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { limit, normalize } from "./image.ts";

const url = Deno.env.get("SUPABASE_URL")!;
const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const service = createClient(url, secret, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const bucket = service.storage.from("byes-age-proofs");
const allowedOrigins = url === "https://rhmekfoitvdvsceffano.supabase.co"
  ? ["https://byes-website-25.vercel.app"]
  : ["http://127.0.0.1:5174", "http://localhost:5174"];
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

async function collect() {
  const { data, error } = await service.rpc("proof_operation", {
    operation: "garbage",
  });
  if (error || !data?.length) return;
  const removed = await bucket.remove(data);
  if (!removed.error)
    for (const key of data)
      await service.rpc("proof_operation", {
        operation: "collected",
        object_key: key,
      });
}

async function readImage(req: Request) {
  if (Number(req.headers.get("content-length")) > limit || !req.body)
    throw new Error("Size");
  const reader = req.body.getReader();
  const bytes = new Uint8Array(limit);
  let length = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    if (length + value.length > limit) {
      void reader.cancel().catch(() => {});
      throw new Error("Size");
    }
    bytes.set(value, length);
    length += value.length;
  }
  return normalize(bytes.subarray(0, length));
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  const headers = new Headers({
    "Cache-Control": "no-store",
    Vary: "Origin",
    "X-Content-Type-Options": "nosniff",
  });
  const reply = (status: number, message: string) =>
    new Response(message, { status, headers });
  if (origin && !allowedOrigins.includes(origin))
    return reply(403, "Unavailable");
  if (origin) headers.set("Access-Control-Allow-Origin", origin);
  headers.set(
    "Access-Control-Allow-Headers",
    "authorization,apikey,content-type,x-operation,x-member,x-revision,x-document-type,x-bank-version,x-application-version,x-payment",
  );
  headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  if (req.method === "OPTIONS") return reply(200, "");
  if (req.method !== "POST") return reply(405, "Unavailable");
  if (Number(req.headers.get("content-length")) > limit)
    return reply(413, "Choose a smaller image");
  try {
    const bearer = /^Bearer (.+)$/i.exec(
      req.headers.get("Authorization") || "",
    )?.[1];
    if (!bearer) return reply(401, "Sign in again");
    const {
      data: { user },
      error,
    } = await service.auth.getUser(bearer);
    if (error || !user?.email_confirmed_at) return reply(401, "Sign in again");
    const person = req.headers.get("x-member") || "";
    const op = req.headers.get("x-operation");
    const expected = Number(req.headers.get("x-revision"));
    const kind = req.headers.get("x-document-type");
    if (op === "receipt-upload" || op === "receipt-preview") {
      if (!uuid.test(person)) return reply(400, "Invalid team");
      const caller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
        global: { headers: { Authorization: "Bearer " + bearer } },
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const receipts = service.storage.from("byes-payment-receipts");
      const { data: key, error } = await caller.rpc("finance_action", {
        operation: op === "receipt-preview" ? "preview" : "prepare",
        params: {
          team: person,
          payment: req.headers.get("x-payment"),
          version: req.headers.get("x-application-version"),
          bank: req.headers.get("x-bank-version"),
        },
      });
      if (error)
        return reply(403, "Receipt unavailable. Refresh your application.");
      if (op === "receipt-preview") {
        const file = await receipts.download(key);
        if (file.error) return reply(404, "Receipt unavailable");
        headers.set("Content-Type", "image/jpeg");
        return new Response(file.data, { headers });
      }
      let image;
      try {
        image = await readImage(req);
      } catch {
        return reply(
          422,
          "Choose a readable JPEG or PNG within the size limit",
        );
      }
      const written = await receipts.upload(key, image, {
        contentType: "image/jpeg",
        upsert: false,
        cacheControl: "0",
      });
      if (written.error) return reply(503, "Receipt upload interrupted");
      return reply(200, JSON.stringify(key));
    }
    if (
      !uuid.test(person) ||
      !Number.isSafeInteger(expected) ||
      !["upload", "preview", "review-preview", "remove"].includes(op || "")
    )
      return reply(400, "Invalid document request");
    const call = (operation: string, extra: Record<string, unknown> = {}) =>
      service.rpc("proof_operation", {
        operation,
        person,
        owner_id: user.id,
        expected,
        ...extra,
      });
    if (op === "preview" || op === "review-preview") {
      // getUser above validated this exact bearer with Auth. Read assurance
      // only from its signed payload, never user metadata or request headers.
      const claims = JSON.parse(
        atob(bearer.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
      );
      const { data: key, error } =
        op === "preview"
          ? await call("preview")
          : await service.rpc("review_proof", {
              person,
              verified_actor: user.id,
              verified_aal: claims.aal ?? "",
            });
      if (error) return reply(403, "Document unavailable");
      const file = await bucket.download(key);
      if (file.error || !file.data) return reply(404, "Document unavailable");
      headers.set(
        "Content-Type",
        file.data.type === "image/png" ? "image/png" : "image/jpeg",
      );
      return new Response(file.data, { headers });
    }
    if (op === "remove") {
      const result = await call("remove");
      if (result.error) return reply(409, "Reload your application");
      await collect();
      return reply(200, JSON.stringify(result.data));
    }
    if (!["CNIC", "B-form", "passport"].includes(kind || ""))
      return reply(400, "Choose a document type");
    if ((await call("check")).error)
      return reply(409, "Reload your application");
    let image;
    try {
      image = await readImage(req);
    } catch {
      return reply(422, "Choose a readable JPEG or PNG within the size limit");
    }
    const prepared = await call("prepare");
    if (prepared.error) return reply(409, "Reload your application");
    const key = prepared.data;
    const written = await bucket.upload(key, image, {
      contentType: "image/jpeg",
      upsert: false,
      cacheControl: "0",
    });
    if (written.error) return reply(503, "Upload interrupted");
    const result = await call("finish", { object_key: key, doc_kind: kind });
    // A lost RPC response might follow a successful commit. Only the database
    // queue may decide which objects can be deleted.
    await collect();
    return result.error
      ? reply(409, "Reload your application")
      : reply(200, JSON.stringify(result.data));
  } catch {
    return reply(503, "Document service unavailable");
  }
});
