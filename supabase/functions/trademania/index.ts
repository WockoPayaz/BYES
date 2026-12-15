// Production activation is separate from the public, offline training room.
import { match } from "../_shared/match.mjs";

Deno.serve(async req=>{
 const url=Deno.env.get("SUPABASE_URL")!;
 const production=url==="https://rhmekfoitvdvsceffano.supabase.co";
 const allowed=production?["https://www.balochistanyes.site"]:["http://localhost:5174","http://127.0.0.1:5174"];
 const origin=req.headers.get("origin")||"";
 if(!allowed.includes(origin))return new Response("Origin not allowed",{status:403});
 const headers={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin","Cache-Control":"private, no-store"};
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 const reply=(body:unknown,status=200)=>Response.json(body,{headers,status});
 const token=req.headers.get("Authorization")||"";
 if(req.method!=="POST"||!token.startsWith("Bearer "))return reply({error:"Sign in first."},401);
 const service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
 async function rpc(name:string,args:object,identity=false){
  const res=await fetch(url+"/rest/v1/rpc/"+name,{method:"POST",headers:{
   apikey:identity?Deno.env.get("SUPABASE_ANON_KEY")!:service,
   Authorization:identity?token:"Bearer "+service,"Content-Type":"application/json"
  },body:JSON.stringify(args)});
  if(!res.ok)throw Error(identity?"Verify your BYES access.":"Market record changed or unavailable. Refresh and check your receipt.");
  return res.json();
 }
 try{
  const raw=await req.text();
  if(raw.length>55000)return reply({error:"Request too large."},413);
  const cmd=JSON.parse(raw);
  const id=await rpc("tm_identity",{staff:cmd.role!=="team"},true);
  if(!id?.actor)return reply({error:"Confirmed team or authorized officer required."},403);
  // PostgREST verifies the user's token for tm_identity. The service key never leaves this function.
  const db=(op:string,body:object={})=>rpc("tm_storage",{op,body:{...body,actor:id.actor,operator:id.uid}});
  const snapshot=await match({
   actor:id.actor,read:()=>db("read"),roster:()=>db("roster"),
   save:(c:any,order:object)=>db("order",{session:c.session,version:c.version,previous:c.previous,order}),
   commit:(old:any,state:object,serial:number)=>db("commit",{session:old?.id,version:old?.version,serial,state})
  },cmd);
  return reply(snapshot);
 }catch(err){
  return reply({error:err instanceof Error&&!/TypeError|JSON|undefined|https:|fetch/i.test(err.message)?err.message:"Check your request and connection."},409);
 }
});
