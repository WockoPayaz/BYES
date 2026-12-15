const endpoint="wss://rhmekfoitvdvsceffano.supabase.co/realtime/v1/websocket?apikey=sb_publishable_2QyCh20cPlJg1o_pa4FUGA_CLKxf9Oq&vsn=1.0.0";
import {start} from "./ui.js";
import {create,control,submit,project} from "./engine.js";
import {rehearsal,trainingRoster} from "./rehearsal.js";

const el=id=>document.getElementById(id);
const base=location.origin+location.pathname;
const hex=buf=>Array.from(new Uint8Array(buf),x=>x.toString(16).padStart(2,"0")).join("");
const enc=new TextEncoder(),dec=new TextDecoder();
const hash=async str=>hex(await crypto.subtle.digest("SHA-256",enc.encode(str)));
const unhex=s=>new Uint8Array(s.match(/../g).map(x=>parseInt(x,16)));
function navigate(fragment){
 history.replaceState(null,"",base+fragment);location.reload();
}
el("solo").onclick=()=>navigate("#solo");
el("create").onclick=()=>navigate("#room="+hex(crypto.getRandomValues(new Uint8Array(24))));
el("leave").onclick=()=>navigate("");
function status(t,good=false){
 el("status").textContent=t;
 el("status").classList.toggle("good",good);
}
const match=/^#(room|join)=([a-f0-9]{48})$/.exec(location.hash);
if(location.hash==="#solo"){
 el("lobby").hidden=true;start(null);
}else if(match){
 el("options").hidden=true;el("waiting").hidden=false;
 const host=match[1]==="room";
 el("self").textContent=host?"Phoenix · Host":"Falcons · Guest";
 el("roomTitle").textContent=host?"Your room":"Join the game";
 const open=()=>connect(host,match[2]).catch(()=>status("Can’t open this room. Try reloading in a regular browser window."));
 if(host&&navigator.locks){
  navigator.locks.request("tm-owner-"+match[2],{ifAvailable:true},async lock=>{
   if(!lock){status("This room is already open in another tab. Close it there and reload here.");return}
   await open();await new Promise(resolve=>addEventListener("pagehide",resolve,{once:true}));
  });
 }else open();
}else if(location.hash){
 el("options").hidden=true;el("waiting").hidden=false;
 status("This invitation is incomplete. Ask your friend to copy the full link again.");
}
addEventListener("pageshow",e=>{if(e.persisted)location.reload()});
addEventListener("hashchange",()=>location.reload());

async function connect(owner,seed){
 const invite=owner?(await hash("invite@byes/"+seed)).slice(0,48):seed;
 const topic="realtime:tm-"+await hash("channel@byes/"+invite);
 const key=await crypto.subtle.importKey("raw",unhex(await hash("data@byes/"+invite)),"AES-GCM",false,["encrypt","decrypt"]);
 const url=base+"#join="+invite;
 const record="byes:test:"+seed;
 const roster=trainingRoster(rehearsal,["Phoenix","Falcons","Orbits","Atlas","Pioneers","Mavericks","Venture","Summit"].map((name,i)=>({name,id:"T"+(i+1),bot:i>1})));
 let game=null,revision=0,latest=null,watcher=null,playing=false,peerSeen=0,count=0,progress=null;
 let ws,joined=false,ref=0,sent=0,heard=0,attempt=0,waiting=null,retry;
 if(owner){
  el("invitearea").hidden=false;el("invite").value=url;
  el("invite").onclick=()=>el("invite").select();
  for(const id of ["copy","again"])el(id).onclick=async()=>{
   try{await navigator.clipboard.writeText(url);el(id).textContent="Copied!";setTimeout(()=>el(id).textContent="Copy invite",2000)}
   catch{if(id==="copy"){el("invite").focus();el("invite").select();status("Select and copy the entire invitation above.")}else prompt("Copy this invitation",url)}
  };
  try{
   const stored=JSON.parse(localStorage.getItem(record));
   if(stored&&Number.isSafeInteger(stored.revision)){game=stored.game;revision=stored.revision}
  }catch{}
  el("begin").onclick=()=>{
   if(!connected()||game)return;
   game=create(rehearsal,roster,Number(el("stage").value),Date.now(),Number(el("window").value));
   commit();
  };
  el("restart").onclick=()=>{
   if(!confirm("Start a new session with the same friend? This clears the current test scores."))return;
   game=null;commit();location.reload();
  };
 }else el("pairActions").hidden=true;
 function connected(){return joined&&Date.now()-peerSeen<15500}
 function playerStatus(){
  const n=owner?game?.teams.slice(0,2).filter(t=>t.order).length:count;
  const phase=owner?game?.phase:latest?.phase;
  return (owner?"Falcons":"Phoenix")+" connected"+(phase==="open"||phase==="paused"?" · "+n+" / 2 orders saved":"");
 }
 function paint(){
  if(!playing){
   let msg=!joined?(attempt?"Reconnecting…":"Connecting…"):connected()?(owner?"Falcons joined. You can start now.":"You’re in. Waiting for Phoenix to start the game."):(owner?"Waiting for your friend to open the invitation…":"Waiting for the host. Ask them to keep their tab open.");
   if(!joined&&attempt>=3)msg="Can’t reach the game room. Check your connection or try another network.";
   status(msg,connected());el("begin").disabled=!connected();
  }else{
   el("presence").textContent=connected()?playerStatus():!joined?"Reconnecting to the room…":owner?"Waiting for Falcons to reconnect…":"Waiting for the host to reconnect…";
   document.body.classList.toggle("disconnected",!owner&&!connected());
  }
 }
 // Only the host settles orders. A guest gets their own view, never the host’s order.
 function snapshot(){
  const d=project(game,"T2",Date.now());
  delete d.card;
  d.history=d.history.map(({round,turn,prices})=>({round,turn,prices}));
  return d;
 }
 function valid(v,depth=0){
  if(depth>9)return false;
  if(v===null||typeof v==="boolean")return true;
  if(typeof v==="string")return /^[a-zA-Z0-9 -]{0,80}$/.test(v);
  if(typeof v==="number")return Number.isSafeInteger(v);
  return typeof v==="object"&&Object.entries(v).every(([k,x])=>/^[a-zA-Z0-9]{1,32}$/.test(k)&&valid(x,depth+1));
 }
 function restore(d){
  if(!valid(d)||d.me?.id!=="T2"||!Array.isArray(d.history)||d.history.length>14||!Array.isArray(d.board)||!rehearsal[d.round]?.[d.turn])throw Error();
  d.history=d.history.map(h=>({...rehearsal[h.round][h.turn],...h}));
  const card=rehearsal[d.round][d.turn];
  d.card=["result","final"].includes(d.phase)?card:{title:card.title,news:card.news,update:d.phase==="brief"?"":card.update,quiz:d.phase==="brief"?null:card.quiz?.slice(0,2)};
  return d;
 }
 function deliver(){
  if(!latest)return;
  paint();
  if(!playing){
   playing=true;el("lobby").hidden=true;el("pair").hidden=false;
   start(transport);paint();
  }else watcher?.(latest);
 }
 function commit(){
  revision++;
  try{localStorage.setItem(record,JSON.stringify({game,revision}))}catch{}
  if(game){latest=project(game,"T1",Date.now());deliver()}
  pushState();
 }
 function pushState(ack,problem){
  send({type:"state",revision,ack,problem,count:game?.teams.slice(0,2).filter(t=>t.order).length||0,view:game?snapshot():null});
 }
 function order(actor,c){
  const team=game.teams[actor];
  const cmd={h:c.h,ref:c.ref,session:c.session,version:c.version,previous:c.previous,answer:c.answer};
  if(!Array.isArray(cmd.h)||cmd.h.length!==6||typeof cmd.ref!=="string"||typeof cmd.previous!=="string")throw Error("Invalid order.");
  submit(game,team,cmd,Date.now());
 }
 async function transport(cmd){
  if(cmd.action==="read")return latest;
  if(owner){
   if(cmd.action==="submit")order(0,cmd);
   else control(game,cmd,Date.now());
   commit();return latest;
  }
  if(cmd.action!=="submit")throw Error("Only the host can change the market.");
  if(!connected())throw Error("Waiting for the host. Try saving again when connected.");
  return new Promise((resolve,reject)=>{
   waiting={ref:cmd.ref,cmd,resolve,reject,time:Date.now()};
   send({type:"trade",cmd});
  });
 }
 transport.owner=owner;transport.watch=fn=>watcher=fn;
 transport.saved=()=>game?.teams.slice(0,2).filter(t=>t.order).length||0;
 function handle(m){
  if(owner){
   if(m.type==="hello"){
    peerSeen=Date.now();
    if(!game||m.revision!==revision||!m.ready)pushState();else send({type:"ok",revision});
   }else if(m.type==="trade"&&game&&typeof m.cmd?.ref==="string"){
    peerSeen=Date.now();
    try{order(1,m.cmd);commit()}
    catch{pushState(m.cmd.ref,true)}
   }else return;
  }else if(m.type==="state"&&Number.isSafeInteger(m.revision)&&m.revision>=revision){
   peerSeen=Date.now();
   if(!m.view){
    if(playing){location.reload();return}
    revision=m.revision;
   }else{
    latest=restore(m.view);revision=m.revision;count=Number(m.count)||0;
    const w=waiting;
    if(w&&(latest.me.order?.ref===w.ref||m.ack===w.ref||latest.version!==w.cmd.version||latest.id!==w.cmd.session)){
     waiting=null;
     if(latest.me.order?.ref===w.ref)w.resolve(latest);
     else w.reject(Error("Could not save. Check the latest market and order receipt."));
    }
    deliver();
   }
  }else if(!owner&&m.type==="ok")peerSeen=Date.now();
  paint();
 }
 function wire(event,payload,channel=topic){
  if(ws?.readyState!==1)return;
  ws.send(JSON.stringify({join_ref:"1",ref:String(++ref),topic:channel,event,payload}));
 }
 async function send(m){
  if(!joined)return;
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const packet=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,enc.encode(JSON.stringify(m)));
  wire("broadcast",{event:"duo",type:"broadcast",payload:{iv:hex(iv),body:btoa(String.fromCharCode(...new Uint8Array(packet)))}});
 }
 function hello(){if(!owner)send({type:"hello",revision,ready:!!latest})}
 function startSocket(){
  clearTimeout(retry);joined=false;ref=0;heard=sent=Date.now();
  const sock=ws=new WebSocket(endpoint);
  sock.onopen=()=>{if(ws===sock)wire("phx_join",{config:{broadcast:{self:false,ack:false},presence:{enabled:false},postgres_changes:[],private:false}})};
  sock.onmessage=async({data})=>{
   if(ws!==sock||typeof data!=="string"||data.length>85000)return;
   heard=Date.now();
   try{
    const p=JSON.parse(data);
    if(p.event==="phx_reply"&&p.ref==="1"){
     if(p.payload.status!=="ok"){sock.close();return}
     joined=true;attempt=0;paint();if(owner)pushState();else hello();
    }else if(["phx_error","phx_close"].includes(p.event))sock.close();
    else if(p.topic===topic&&p.event==="broadcast"&&p.payload?.event==="duo"){
     const {iv,body}=p.payload.payload;
     if(!/^[a-f0-9]{24}$/.test(iv))return;
     const bytes=Uint8Array.from(atob(body),c=>c.charCodeAt(0));
     const decoded=await crypto.subtle.decrypt({name:"AES-GCM",iv:unhex(iv)},key,bytes);
     if(ws===sock)handle(JSON.parse(dec.decode(decoded)));
    }
   }catch{}
  };
  sock.onclose=()=>{
   if(sock!==ws)return;
   joined=false;peerSeen=0;attempt++;paint();retry=setTimeout(startSocket,Math.min(8000,1000*attempt));
  };
  sock.onerror=()=>sock.close();
 }
 let pulse=0;
 if(game){latest=project(game,"T1",Date.now());deliver()}
 startSocket();
 setInterval(()=>{
  const now=Date.now();
  if(joined&&now-sent>20000){wire("heartbeat",{},"phoenix");sent=now}
  if((!joined&&now-heard>12000||now-heard>42000)&&ws.readyState<=1)ws.close();
  if(now-pulse>(connected()?5000:1800)){hello();pulse=now}
  if(waiting&&now-waiting.time>8500){const w=waiting;waiting=null;w.reject(Error("No receipt yet. Check your order before retrying."))}
  else if(waiting&&now-waiting.time>2200&&!waiting.retried){waiting.retried=true;send({type:"trade",cmd:waiting.cmd})}
  paint();
 },900);
 document.addEventListener("visibilitychange",()=>{
  if(!document.hidden){if(!joined&&ws.readyState===3)startSocket();else if(owner)pushState();else hello()}
 });
}
