import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import jpeg from "npm:jpeg-js@0.4.4";
import { handle } from "./handler.ts";

const origin = "http://localhost:5174";
const bytes = jpeg.encode({
  width: 1560,
  height: 980,
  data: Buffer.alloc(1560 * 980 * 4, 128),
}, 90).data;
const withComment = Buffer.concat([
  bytes.subarray(0, 2),
  Buffer.from([255, 254, 0, 8]),
  Buffer.from("secret"),
  bytes.subarray(2),
]);
const valid = {
  full_name: "Sample Observer",
  email: "sample@example.invalid",
  phone: "03000000000",
  birth_date: "2006-01-01",
  document_type: "CNIC",
  photo: withComment.toString("base64"),
};
function request(data: object, source = origin, method = "POST") {
  return new Request(origin + "/observer-registration", {
    method,
    headers: { origin: source, "Content-Type": "application/json" },
    body: method === "POST" ? JSON.stringify(data) : undefined,
  });
}

Deno.test("Each document choice produces a clean JPEG, with no embedded comments or extra fields", async () => {
  for (const document_type of ["CNIC", "Passport", "B-form"]) {
    let record: Record<string, string | null> = {};
    const response = await handle(
      request({ ...valid, document_type, verified: true }),
      [origin],
      async (fields) => {
        record = fields;
        return "received";
      },
    );
    assert.equal(await response.json(), "received");
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(response.headers.get("access-control-allow-origin"), origin);
    assert.equal(record.document_type, document_type);
    assert.equal(record.verified, undefined);
    const image = Buffer.from(record.photo!, "base64");
    assert.equal(image.includes("secret"), false);
    const { width, height } = jpeg.decode(image);
    assert.equal(width, 1560);
    assert.equal(height, 980);
  }
});

Deno.test("Rejects missing, invalid, truncated, appended and oversized uploads before DB access", async () => {
  let writes = 0;
  const save = async () => {
    writes++;
    return "received";
  };
  for (
    const photo of [
      undefined,
      "fake",
      "/9j/AA==",
      bytes.subarray(0, -2).toString("base64"),
      Buffer.concat([bytes, bytes]).toString("base64"),
    ]
  ) {
    const response = await handle(request({ ...valid, photo }), [origin], save);
    assert.equal(await response.json(), "invalid_photo");
  }
  for (
    const data of [{ ...valid, photo: "x".repeat(3_000_000) }, {
      ...valid,
      document_type: "other",
    }]
  ) {
    const response = await handle(request(data), [origin], save);
    assert.equal(await response.json(), "invalid");
  }
  assert.equal(
    (await handle(request({}, "https://other.invalid"), [origin], save)).status,
    403,
  );
  assert.equal(
    (await handle(request({}, origin, "OPTIONS"), [origin], save)).status,
    204,
  );
  assert.equal(writes, 0);
  const error = await handle(request(valid), [origin], async () => {
    throw Error("private");
  });
  assert.equal(error.status, 503);
  assert.equal(await error.json(), "unavailable");
});
