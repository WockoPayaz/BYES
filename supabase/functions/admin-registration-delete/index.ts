import { createClient } from "npm:@supabase/supabase-js@2.120.0";

const url = Deno.env.get("SUPABASE_URL")!;
const service = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const allowedOrigins = url === "https://rhmekfoitvdvsceffano.supabase.co"
  ? ["https://www.balochistanyes.site"]
  : ["http://127.0.0.1:5174", "http://localhost:5174"];
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const allowedErrors = new Set([
  "Super Admin with MFA required", "Test record attestation and reason required",
  "Application unavailable", "Confirmation ID does not match",
  "Application changed; reload", "An upload may still be active; retry after it expires",
  "A notification is being processed; retry later",
]);

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  const headers = new Headers({
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    Vary: "Origin",
    "X-Content-Type-Options": "nosniff",
    "Access-Control-Allow-Headers": "authorization,apikey,content-type,x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  });
  const reply = (status: number, value: unknown) => new Response(JSON.stringify(value), {status,headers});
  if (origin && !allowedOrigins.includes(origin)) return reply(403,{error:"Unavailable"});
  if (origin) headers.set("Access-Control-Allow-Origin",origin);
  if (req.method === "OPTIONS") return new Response(null,{status:204,headers});
  if (req.method !== "POST") return reply(405,{error:"Unavailable"});
  const bearer = /^Bearer (.+)$/i.exec(req.headers.get("Authorization") || "")?.[1];
  if (!bearer) return reply(401,{error:"Sign in again"});
  try {
    const {data:{user},error:authError} = await service.auth.getUser(bearer);
    if (authError || !user?.email_confirmed_at) return reply(401,{error:"Sign in again"});
    const caller = createClient(url,Deno.env.get("SUPABASE_ANON_KEY")!,{
      global:{headers:{Authorization:"Bearer "+bearer}},
      auth:{persistSession:false,autoRefreshToken:false},
    });
    const raw = await req.text();
    if(raw.length > 4096) return reply(413,{error:"Request too large"});
    const body = JSON.parse(raw);
    if (body.operation !== "delete" && body.operation !== "cleanup") return reply(400,{error:"Unknown action"});
    const team = body.operation === "delete" ? String(body.team || "") : null;
    if(team !== null && !uuid.test(team)) return reply(400,{error:"Invalid team"});
    let deleted = false;
    if(body.operation === "delete"){
      const {error} = await caller.rpc("admin_test_purge",{
        operation:"delete",params:{team,version:body.version,confirmation:body.confirmation,test_only:body.test_only,reason:body.reason},
      });
      if(error) return reply(200,{error:allowedErrors.has(error.message)?error.message:"Deletion was not verified. Refresh the application."});
      deleted = true;
    }
    // Database supplies all file identifiers after authorization. Never accept paths from clients.
    const {data:files,error:listError} = await caller.rpc("admin_test_purge",{operation:"cleanup",params:{team}});
    if(listError) return reply(200,{deleted,pending:null,error:deleted?undefined:"Cleanup unavailable. Verify your administrator session."});
    for(const bucket of ["byes-age-proofs","byes-payment-receipts"]){
      const keys = (files as {bucket:string;key:string}[]).filter(f=>f.bucket===bucket && uuid.test(f.key)).map(f=>f.key);
      if(keys.length) await service.storage.from(bucket).remove(keys);
    }
    const {data:result,error:completeError} = await caller.rpc("admin_test_purge",{operation:"complete",params:{team}});
    return reply(200,{deleted,pending:completeError?null:result.pending});
  } catch {
    return reply(503,{error:"Request outcome uncertain. Refresh the applications and retry file cleanup before attempting another deletion."});
  }
});
