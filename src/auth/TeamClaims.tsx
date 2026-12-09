import { useEffect, useState } from "react";
import { client } from "./config";
import type { Json } from "./database.types";
import { states } from "./registration";
import type { State } from "./adminData";

export type TeamContact = { team:string; code:string|null; name:string; state:State; owner:string|null; ownerLabel:string|null; version:string|null; claimedAt:string|null; canClaim:boolean; phone:string|null };
type Staff = { id:string; label:string };
async function contact<T>(operation:string, params:Json = {}):Promise<T> {
  const {data,error}=await client!.rpc("team_contact",{operation,params});
  if(error) {
    const messages=["Assignment changed; refresh","Team already claimed","Closed team cannot be claimed","Cannot claim your own application","Only the owner or Super Admin can release","Choose authorized staff","Team unavailable","Authorized staff with MFA required","Super Admin required"];
    throw Error(messages.includes(error.message)?error.message:"Could not verify contact assignment. Refresh and try again.");
  }
  return data as T;
}
export function useTeamContacts(ids:string[], mine=false, enabled=true) {
  const key=ids.join(",");
  const [rows,setRows]=useState<TeamContact[]>([]);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(true);
  const [revision,reload]=useState(0);
  useEffect(()=>{
    let active=true;
    if(!enabled || (!mine&&!key)){setRows([]);setLoading(false);setError("");return;}
    setRows([]);setLoading(true);setError("");
    contact<TeamContact[]>(mine?"mine":"list",mine?{}:{ids:key.split(",")}).then(r=>{if(active)setRows(r);}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[key,mine,enabled,revision]);
  return {rows,error,loading,refresh:()=>reload(n=>n+1)};
}

export function ClaimControl({row,userId,admin,onChange}:{row:TeamContact;userId:string;admin:boolean;onChange:()=>void}) {
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [assign,setAssign]=useState(false);
  const [staff,setStaff]=useState<Staff[]>([]);
  const [next,setNext]=useState("");
  const mine=row.owner===userId;
  async function run(operation:string,owner?:string){
    if(busy)return;
    setBusy(true);setError("");
    try{
      await contact(operation,{team:row.team,version:row.version,...(owner?{owner}:{})});
      setAssign(false);onChange();
    }catch(e){setError((e as Error).message);}
    finally{setBusy(false);}
  }
  async function openAssign(){
    setBusy(true);setError("");
    try{setStaff(await contact<Staff[]>("staff"));setNext(row.owner||"");setAssign(true);}
    catch(e){setError((e as Error).message);}
    finally{setBusy(false);}
  }
  return <div className="team-claim">
    <small className="claim-label">{row.owner?(mine?"Claimed by you":"Claimed by "+(row.ownerLabel||"staff")):"Unclaimed"}</small>
    <div className="action-strip">
      {!row.owner&&row.canClaim&&<button className="queue-action" disabled={busy} onClick={()=>void run("claim")}>Claim team</button>}
      {row.owner&&(mine||admin)&&<button className="quiet" disabled={busy} onClick={()=>void run("release")}>Release</button>}
      {admin&&row.canClaim&&!assign&&<button className="quiet" disabled={busy} onClick={()=>void openAssign()}>{row.owner?"Reassign":"Assign"}</button>}
    </div>
    {assign&&<div className="claim-assign">
      <label>Communication owner<select value={next} disabled={busy} onChange={e=>setNext(e.target.value)}><option value="">Select staff</option>{staff.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</select></label>
      <button disabled={busy||!next||next===row.owner} onClick={()=>void run("assign",next)}>Save assignment</button>
      <button className="quiet" disabled={busy} onClick={()=>setAssign(false)}>Cancel</button>
    </div>}
    {error&&<p role="alert">{error} <button className="quiet" onClick={onChange}>Refresh</button></p>}
  </div>;
}

export function MyClaimedTeams({userId,admin}:{userId:string;admin:boolean}){
  const {rows,error,loading,refresh}=useTeamContacts([],true);
  return <section>
    <div className="case-heading"><h2>My claimed teams</h2><button className="quiet" onClick={refresh}>Refresh</button></div>
    <p>You are the designated communication contact for these teams. Coordinate outreach with their leader and avoid duplicate messages. Official eligibility and finance notices still work independently.</p>
    {error&&<p role="alert">{error}</p>}
    {loading?<p role="status">Loading claimed teams…</p>:!rows.length?<p>No claimed teams yet. Claim a team from Applications.</p>:rows.map(row=><article className="proof" key={row.team}>
      <h3>{row.name} · {row.code||"Draft"}</h3><p>{states[row.state][0]}</p>
      <p>{row.phone?"Team leader phone: "+row.phone:"Team leader contact not available."}</p>
      <ClaimControl row={row} userId={userId} admin={admin} onChange={refresh}/>
    </article>)}
  </section>;
}

export function TeamClaimDetail({team,userId,admin}:{team:string;userId:string;admin:boolean}){
  const {rows,error,loading,refresh}=useTeamContacts([team]);
  const row=rows.find(r=>r.team===team);
  return <section className="proof"><h3>Communication owner</h3>{error?<p role="alert">{error} <button className="quiet" onClick={refresh}>Refresh</button></p>:loading?<p>Loading assignment…</p>:row?<><ClaimControl row={row} userId={userId} admin={admin} onChange={refresh}/>{row.phone&&<p>Team leader phone: {row.phone}</p>}</>:<p>Assignment unavailable.</p>}</section>;
}
