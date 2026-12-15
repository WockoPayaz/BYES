import { Buffer } from "node:buffer";
import { limit, normalize } from "../registration-proof/image.ts";

const maxBody = 4 * Math.ceil(limit / 3) + 8192;

// Short-lived, per-worker burst guard before allocating image buffers.
const attempts = new Map<string, number>();
let minute = 0;
function tooMany(req: Request) {
  const now = Math.floor(Date.now() / 60000);
  if (now !== minute) {
    attempts.clear();
    minute = now;
  }
  const key = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ??
    "local";
  if (attempts.size >= 4096) return true;
  const count = (attempts.get(key) ?? 0) + 1;
  attempts.set(key, count);
  return count > 20;
}

async function readBody(req: Request) {
  if (!req.body || Number(req.headers.get("content-length")) > maxBody) {
    throw Error();
  }
  const reader = req.body.getReader();
  const bytes = new Uint8Array(maxBody);
  let offset = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    if (offset + value.length > maxBody) {
      void reader.cancel().catch(() => {});
      throw Error();
    }
    bytes.set(value, offset);
    offset += value.length;
  }
  const body = JSON.parse(new TextDecoder().decode(bytes.subarray(0, offset)));
  if (!body || typeof body !== "object" || Array.isArray(body)) throw Error();
  return body;
}

export async function handle(
  req: Request,
  origins: string[],
  save: (body: Record<string, string | null>) => Promise<string | null>,
) {
  const origin = req.headers.get("origin");
  const headers = new Headers({
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Access-Control-Allow-Headers": "apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  });
  const reply = (message: string, status = 200) =>
    Response.json(message, { status, headers });
  if (origin && !origins.includes(origin)) return reply("invalid", 403);
  if (origin) headers.set("Access-Control-Allow-Origin", origin);
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }
  if (req.method !== "POST") return reply("invalid", 405);
  if (tooMany(req)) return reply("busy", 429);
  if (req.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return reply("invalid", 415);
  }

  // Never log or return request data, filenames or database error details.
  const body = await readBody(req).catch(() => null);
  if (!body) return reply("invalid");
  const {
    full_name,
    email,
    phone,
    document_type,
    photo,
    birth_date,
    institution = null,
    completion_token = null,
  } = body;
  if (
    ![full_name, email, phone, birth_date].every((s) =>
      typeof s === "string" && s.length <= 254
    ) ||
    !["CNIC", "Passport", "B-form"].includes(document_type) ||
    (institution !== null &&
      (typeof institution !== "string" || institution.length > 160)) ||
    (completion_token !== null &&
      (typeof completion_token !== "string" || completion_token.length !== 36))
  ) return reply("invalid");

  let cleaned: string;
  try {
    if (
      typeof photo !== "string" || !photo.startsWith("/9j/") ||
      photo.length > 4 * Math.ceil(limit / 3)
    ) return reply("invalid_photo");
    const bytes = Buffer.from(photo, "base64");
    if (bytes.toString("base64") !== photo) return reply("invalid_photo");
    cleaned = Buffer.from(normalize(bytes)).toString("base64");
  } catch {
    return reply("invalid_photo");
  }

  const data = await save({
    full_name,
    email,
    phone,
    document_type,
    photo: cleaned,
    birth_date,
    institution,
    completion_token,
  }).catch(() => null);
  if (
    !data || !["received", "invalid", "closed", "link_invalid"].includes(data)
  ) {
    return reply("unavailable", 503);
  }
  return reply(data);
}
