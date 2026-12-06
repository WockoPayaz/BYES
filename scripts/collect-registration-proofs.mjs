import { createClient } from "@supabase/supabase-js";

// Run in a trusted operator environment to drain overdue abandoned uploads
// even when no participants are using the development portal.
const production = process.argv.includes("--production");
const secret = production
  ? process.env.SUPABASE_SERVICE_ROLE_KEY
  : process.env.BYES_DEV_STORAGE_SECRET;
if (!secret)
  throw new Error(
    "Provide the appropriate storage credential to the operator process.",
  );
const client = createClient(
  production
    ? "https://rhmekfoitvdvsceffano.supabase.co"
    : "https://vtzhmwkhysgnrkhfbsug.supabase.co",
  secret,
  { auth: { persistSession: false, autoRefreshToken: false } },
);
for (const receipt of [false, true]) {
  let count = 0;
  for (;;) {
    const batch = receipt
      ? await client.rpc("receipt_cleanup")
      : await client.rpc("proof_operation", { operation: "garbage" });
    if (batch.error) throw new Error("Could not claim pending cleanup.");
    if (!batch.data.length) break;
    const removal = await client.storage
      .from(receipt ? "byes-payment-receipts" : "byes-age-proofs")
      .remove(batch.data);
    if (removal.error) throw new Error("Storage cleanup will need a retry.");
    for (const key of batch.data) {
      const result = receipt
        ? await client.rpc("receipt_cleanup", { removed: key })
        : await client.rpc("proof_operation", {
            operation: "collected",
            object_key: key,
          });
      if (result.error)
        throw new Error("Could not acknowledge storage cleanup.");
    }
    count += batch.data.length;
  }
  console.log(
    receipt ? "Processed overdue receipts" : "Processed overdue proofs",
    count,
  );
}
