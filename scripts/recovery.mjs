import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { mkdir, writeFile, readFile, realpath } from "node:fs/promises";
import { join, resolve, relative, isAbsolute } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import pg from "pg";
import { createClient } from "@supabase/supabase-js";

const ref = "rhmekfoitvdvsceffano";
const identifiers = /^[a-z_][a-z0-9_]*$/;
const buckets = ["byes-age-proofs", "byes-payment-receipts", "byes-study-pdfs"];

async function seal(dir, name, bytes, key) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(name));
  const data = Buffer.concat([
    iv,
    cipher.update(bytes),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
  await writeFile(join(dir, name + ".byes"), data, { flag: "wx", mode: 0o600 });
}
async function open(dir, name, key) {
  const data = await readFile(join(dir, name + ".byes"));
  const cipher = createDecipheriv("aes-256-gcm", key, data.subarray(0, 12));
  cipher.setAAD(Buffer.from(name));
  cipher.setAuthTag(data.subarray(-16));
  return Buffer.concat([cipher.update(data.subarray(12, -16)), cipher.final()]);
}
export async function backup(db, storage, dir, key, previous) {
  await mkdir(dir, { mode: 0o700 });
  await db.query("begin isolation level repeatable read read only");
  try {
    const snapshotAt = (await db.query("select statement_timestamp() as at")).rows[0].at;
    const tables = (
      await db.query(`select schemaname as schema,tablename as name from pg_tables
      where schemaname in ('public','byes_private') or (schemaname='auth' and tablename in ('users','identities','mfa_factors')) order by 1,2`)
    ).rows;
    for (const { schema, name } of tables) {
      if (!identifiers.test(name)) throw Error("Unexpected relation");
      const { rows } = await db.query(
        "select coalesce(json_agg(t),'[]')::text as data from \"" +
          schema +
          '"."' +
          name +
          '" t',
      );
      await seal(dir, schema + "." + name, rows[0].data, key);
    }
    const sequences = (
      await db.query(
        "select sequencename,last_value::text from pg_sequences where schemaname='byes_private'",
      )
    ).rows;
    const objects = (
      await db.query(
        "select id,bucket_id,name from storage.objects where bucket_id=any($1) order by 1,2",
        [buckets],
      )
    ).rows;
    await db.query("commit");
    // The worker never overwrites an object. A replacement gets a fresh UUID.
    const cached = new Map();
    if (previous) {
      const prior = JSON.parse(
        await open(previous.dir, "manifest", previous.key),
      );
      if (prior.ref !== ref) throw Error("Previous project mismatch");
      prior.objects.forEach((object, index) =>
        cached.set(object.id, { object, index }),
      );
    }
    for (const [i, item] of objects.entries()) {
      const hit = cached.get(item.id);
      if (
        hit &&
        hit.object.bucket_id === item.bucket_id &&
        hit.object.name === item.name
      ) {
        const bytes = await open(
          previous.dir,
          "object-" + hit.index,
          previous.key,
        );
        await seal(dir, "object-" + i, bytes, key);
        continue;
      }
      const { data, error } = await storage
        .from(item.bucket_id)
        .download(item.name);
      if (error) throw Error("Object unavailable");
      await seal(
        dir,
        "object-" + i,
        Buffer.from(await data.arrayBuffer()),
        key,
      );
    }
    await seal(
      dir,
      "manifest",
      JSON.stringify({
        ref,
        tables,
        sequences,
        objects,
        snapshotAt,
        completed: new Date(),
      }),
      key,
    );
  } catch (error) {
    await db.query("rollback");
    throw error;
  }
}

// Restore to a fresh staging schema on an isolated migrated database only.
// Importing into live tables requires reconciliation of Auth and finance records.
export async function restore(db, dir, key, writeObject) {
  const manifest = JSON.parse(await open(dir, "manifest", key));
  if (manifest.ref !== ref) throw Error("Archive mismatch");
  await db.query("begin");
  try {
    await db.query("create schema byes_recovery");
    for (const { schema, name } of manifest.tables) {
      if (!identifiers.test(schema) || !identifiers.test(name))
        throw Error("Unexpected relation");
      const target = 'byes_recovery."' + schema + "_" + name + '"';
      const source = '"' + schema + '"."' + name + '"';
      const data = await open(dir, schema + "." + name, key);
      await db.query(
        "create table " +
          target +
          " as select * from " +
          source +
          " with no data",
      );
      await db.query(
        "insert into " +
          target +
          " select * from json_populate_recordset(null::" +
          source +
          ",$1::json)",
        [data.toString()],
      );
    }
    await db.query(
      "create table byes_recovery.sequences as select * from json_to_recordset($1::json) as s(sequencename text,last_value bigint)",
      [JSON.stringify(manifest.sequences)],
    );
    for (const [i, item] of manifest.objects.entries()) {
      const validName = item.bucket_id === "byes-study-pdfs"
        ? /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.pdf$/.test(item.name)
        : /^[a-z0-9-]+$/i.test(item.name);
      if (!buckets.includes(item.bucket_id) || !validName)
        throw Error("Unexpected object");
      await writeObject(item, await open(dir, "object-" + i, key));
    }
    await db.query("commit");
  } catch (error) {
    await db.query("rollback");
    throw error;
  }
}

async function main() {
  const env = process.env;
  const key = Buffer.from(env.BYES_BACKUP_KEY || "", "base64");
  const [mode, location] = process.argv.slice(2);
  if (key.length !== 32 || !location || !isAbsolute(location))
    throw Error("Archive path and key required");
  const dir = resolve(location);
  const rel = relative(
    await realpath(fileURLToPath(new URL("../", import.meta.url))),
    await realpath(resolve(dir, "..")),
  );
  if (
    !isAbsolute(rel) &&
    rel !== ".." &&
    !rel.startsWith("../") &&
    !rel.startsWith("..\\")
  )
    throw Error("Use an external backup volume");
  if (mode === "verify") {
    const manifest = JSON.parse(await open(dir, "manifest", key));
    if (manifest.ref !== ref) throw Error("Archive mismatch");
    for (const { schema, name } of manifest.tables) {
      if (!identifiers.test(schema) || !identifiers.test(name)) throw Error("Unexpected relation");
      const rows = JSON.parse(await open(dir, schema + "." + name, key));
      if (!Array.isArray(rows)) throw Error("Invalid table archive");
    }
    for (const index of manifest.objects.keys()) await open(dir, "object-" + index, key);
    console.log("Archive verified.");
    return;
  }
  const saving = mode === "backup";
  if (saving) {
    if (
      env.PGHOST !== "db." + ref + ".supabase.co" &&
      !(
        env.PGHOST?.endsWith(".pooler.supabase.com") &&
        env.PGUSER === "postgres." + ref
      )
    )
      throw Error("Check database host");
  } else if (mode !== "restore" || env.PGHOST !== "127.0.0.1")
    throw Error("Local restore only");
  const db = new pg.Client({
    ssl: saving ? { rejectUnauthorized: true } : false,
  });
  await db.connect();
  try {
    if (saving) {
      const client = createClient(
        "https://" + ref + ".supabase.co",
        env.SUPABASE_SERVICE_ROLE_KEY,
        { auth: { persistSession: false, autoRefreshToken: false } },
      );
      const previous = env.BYES_PREVIOUS_ARCHIVE
        ? {
            dir: env.BYES_PREVIOUS_ARCHIVE,
            key: Buffer.from(env.BYES_PREVIOUS_KEY || "", "base64"),
          }
        : undefined;
      await backup(db, client.storage, dir, key, previous);
    } else {
      const out = dir + "-recovered";
      await mkdir(out, { mode: 0o700 });
      await restore(db, dir, key, ({ bucket_id, name }, bytes) =>
        writeFile(join(out, bucket_id + "_" + name), bytes, {
          flag: "wx",
          mode: 0o600,
        }),
      );
    }
    console.log("Recovery operation completed.");
  } finally {
    await db.end();
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main().catch(() => {
    console.error(
      "Recovery operation failed. Check credentials, archive integrity and destination. Discard incomplete output.",
    );
    process.exitCode = 1;
  });
