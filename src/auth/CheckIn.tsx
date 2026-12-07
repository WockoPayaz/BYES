import {useEffect,useRef,useState} from "react";
import {client} from "./config";
import {price} from "../event";

type Team={registration:string;team:string;fee:number;members:{id:string;name:string;leader:boolean;arrived:string|null;collected:string|null}[]};
const time=(value:string)=>new Date(value).toLocaleString("en-GB",{timeZone:"Asia/Karachi",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});

function Camera({finish}:{finish:(token:string)=>void}){
 const video=useRef<HTMLVideoElement>(null);
 const [error,setError]=useState("");
 useEffect(()=>{
  let closed=false,stream:MediaStream|undefined,timer:number;
  const stop=()=>{stream?.getTracks().forEach(t=>t.stop());window.clearTimeout(timer)};
  const fail=()=>{stop();setError("Camera unavailable. Allow camera access or enter the registration ID.")};
  async function start(){
   const {default:decode}=await import("jsqr");
   if(closed)return;
   stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});
   if(closed){stop();return}
   const v=video.current!;v.srcObject=stream;await v.play();
   const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d",{willReadFrequently:true})!;
   function tick(){
    if(closed)return;
    try{
     if(v.readyState>=2&&v.videoWidth){
      const side=Math.min(v.videoWidth,v.videoHeight);
      const n=canvas.width=canvas.height=Math.min(side,720);
      ctx.drawImage(v,(v.videoWidth-side)/2,(v.videoHeight-side)/2,side,side,0,0,n,n);
      const code=decode(ctx.getImageData(0,0,n,n).data,n,n,{inversionAttempts:"dontInvert"});
      if(code){
        if(!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(code.data)){setError("Not a BYES QR code. Centre the pass code in the frame.");}
        else {stop();finish(code.data);return}
      }
     }
     timer=window.setTimeout(tick,180);
    }catch{fail()}
   }
   tick();
  }
  void start().catch(fail);
  return ()=>{closed=true;stop()};
 },[finish]);
 return <div><video ref={video} muted playsInline aria-label="Centre the pass QR code in the camera frame"/>{error&&<p role="alert">{error}</p>}</div>
}

export function CheckIn(){
 const [serial,setSerial]=useState(""),[team,setTeam]=useState<Team|null>(null),[scan,setScan]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
 const lock=useRef(false);
 async function run(operation:string,lookup:string,member_id?:string){
  if(lock.current)return;
  lock.current=true;setBusy(true);setScan(false);setError("");setMessage("");
  if(!member_id)setTeam(null);
  try{
   const {data,error}=await client!.rpc("admission",{operation,lookup,member_id});
   if(error||!data)throw Error();
   const next=data as unknown as Team;
   setTeam(next);setSerial(next.registration);
   const person=next.members.find(m=>m.id===member_id);
   if(person)setMessage(person.name+(operation==="attend"?" checked in.":" · ID card collection recorded."));
  }catch{
   setTeam(null);
   setError(member_id?"Action not confirmed. Search again to check the current record before handing out a card.":"Unable to verify this pass. Check the ID, payment status, connection and staff access.");
  }finally{lock.current=false;setBusy(false)}
 }
 const finish=useRef((token:string)=>void run("scan",token));
 return <section className="check-in">
 <h2>Check-in</h2>
 <button className="primary" disabled={busy} onClick={()=>{setScan(!scan);setTeam(null);setMessage("");setError("");setSerial("")}}>{scan?"Stop camera":"Scan pass QR"}</button>
 {scan&&<Camera finish={finish.current}/>}
 <form onSubmit={e=>{e.preventDefault();void run("search",serial.trim().toUpperCase())}}>
 <label>Registration ID<input required disabled={busy} maxLength={100} placeholder="BYES26-0001" autoComplete="off" value={serial} onChange={e=>{setSerial(e.target.value);setTeam(null);setMessage("");setScan(false)}}/></label>
 <button disabled={busy||!serial.trim()}>Search</button></form>
 <p role="status">{busy?"Verifying…":message}</p>{error&&<p role="alert">{error}</p>}
 {team&&<><h3>{team.team} · {team.registration}</h3><p>Confirmed · {price(team.fee)} verified · Times in PKT</p>
 {team.members.map(m=><article key={m.id}>
 <div><strong>{m.name}</strong>{m.leader&&" · Leader"}
 {m.arrived&&<div>Checked in · {time(m.arrived)}</div>}
 {m.collected&&<div>ID card collected · {time(m.collected)}</div>}</div>
 {!m.arrived?<button disabled={busy} onClick={()=>void run("attend",team.registration,m.id)}>Check in</button>:!m.collected&&<button className="primary" disabled={busy} onClick={()=>{if(window.confirm("Record ID card collection for "+m.name+"?"))void run("collect",team.registration,m.id)}}>Record ID collection</button>}
 </article>)}</>}
 </section>
}
