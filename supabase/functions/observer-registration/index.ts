import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { handle } from "./handler.ts";

const url = Deno.env.get("SUPABASE_URL")!;
const service = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const origins = url === "https://rhmekfoitvdvsceffano.supabase.co"
  ? ["https://www.balochistanyes.site"]
  : ["http://127.0.0.1:5174", "http://localhost:5174"];

Deno.serve((req) =>
  handle(req, origins, async (body) => {
    const { data, error } = await service.rpc("register_observer", body);
    return error ? null : data;
  })
);
