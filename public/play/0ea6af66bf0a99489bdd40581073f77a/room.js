export const endpoint="wss://rhmekfoitvdvsceffano.supabase.co/realtime/v1/websocket?apikey=sb_publishable_2QyCh20cPlJg1o_pa4FUGA_CLKxf9Oq&vsn=1.0.0";
import {start} from "./ui.js";
import {create,control,submit,project} from "./engine.js";
import {decks,players,deckTitle} from "./linked.js";
const el=id=>document.getElementById(id);
const base=location.origin+location.pathname;
const hex=buf=>Array.from(new Uint8Array(buf),x=>x.toString(16).padStart(2,"0")).join("");
const enc=new TextEncoder(),dec=new TextDecoder();
const hash=async str=>hex(await crypto.subtle.digest("SHA-256",enc.encode(str)));
const unhex=s=>new Uint8Array(s.match(/../g).map(x=>parseInt(x,16)));
const labels=["Phoenix","Falcons","Orbits","Atlas","Pioneers","Mavericks","Venture","Summit"];
const random=()=>hex(crypto.getRandomValues(new Uint8Array(24)));
const isToken=t=>/^[a-f0-9]{48}$/.test(t);
function navigate(fragment){history.replaceState(null,"",base+fragment);location.reload()}
el("solo").onclick=()=>navigate("#solo-"+el("soloSet").value);
el("create").onclick=()=>navigate("#room="+random());
el("leave").onclick=()=>navigate("");
function status(text,good=false){
 el("status").textContent=text;
 el("status").classList.toggle("good",good);
}
const match=/^#(room|join)=([a-f0-9]{48})$/.exec(location.hash);
const solo=/^#solo(?:-(a|b|classic))?$/.exec(location.hash);
if(solo){
 el("lobby").hidden=true;start(null,solo[1]||"classic");
}else if(match){
 el("options").hidden=true;el("waiting").hidden=false;
 const host=match[1]==="room";
 el("self").textContent=host?"Phoenix · Host":"Guest";
 el("roomTitle").textContent=host?"Your room":"Join the game";
 const open=()=>connect(host,match[2]).catch(()=>status("Can’t open this room. Try reloading in a regular browser window."));
 if(host&&navigator.locks){
  navigator.locks.request("tm-owner-"+match[2],{ifAvailable:true},async lock=>{
   if(!lock){status("This room is already open in another tab. Close it there and reload here.");return}
   await open();await new Promise(resolve=>addEventListener("pagehide",resolve,{once:true}));
  });
 }else open();
}else if(location.hash){
 el("options").hidden=true;el("waiting").hidden=false;status("This invitation is incomplete. Ask your friend for the full link.");
}
addEventListener("pageshow",e=>{if(e.persisted)location.reload()});
addEventListener("hashchange",()=>location.reload());
async function connect(owner,seed){
 const record="byes:test:"+seed,peers=new Map();
 let game=null,revision=0,latest=null,watcher=null,playing=false,count=0,population=2,story="a",ownSeat=0;
 let ws,ref=0,sent=0,heard=0,attempt=0,waiting=null,retry,updateTimer,adding=false;
 let old;
 if(owner){
  try{old=JSON.parse(localStorage.getItem(record))}catch{}
  if(old&&Number.isSafeInteger(old.revision)){game=old.game;revision=old.revision;story=old.story||(game?"classic":"a")}
  el("story").value=story;
  if(old?.stage!==undefined)el("stage").value=old.stage;
  if(old?.seconds!==undefined)el("window").value=old.seconds;
 }
 function save(){
  if(!owner)return;
  const seats=Array.from(peers.values(),p=>({i:p.i,token:p.token}));
  const stage=el("stage").value,seconds=el("window").value;
  try{localStorage.setItem(record,JSON.stringify({game,revision,seats,story,stage,seconds}))}catch{}
 }
 async function register(i,token){
  const topic="realtime:tm-"+await hash("channel@byes/"+token);
  const key=await crypto.subtle.importKey("raw",unhex(await hash("data@byes/"+token)),"AES-GCM",false,["encrypt","decrypt"]);
  const p={i,token,topic,key,seen:0,ready:false};
  peers.set(topic,p);
  if(ws?.readyState===1)join(p);
 }
 function connected(p){return p.ready&&Date.now()-p.seen<21000}
 const online=()=>[...peers.values()].filter(connected).length;
 const saved=()=>game?.teams.filter(t=>!t.bot&&t.order).length||0;
 function seats(){
  population=peers.size+1;
  for(const section of ["invites","roster"]){
   const list=el(section);list.replaceChildren();
   for(const p of peers.values()){
    const node=document.createElement("div");node.className="seat";
    node.innerHTML='<div class="who"><b>'+labels[p.i]+'</b><small></small></div><button class="primary copy">Copy invite</button>';
    const copy=node.querySelector(".copy"),url=base+"#join="+p.token;
    copy.dataset.seat=p.i;copy.setAttribute("aria-label","Copy invite for "+labels[p.i]);
    copy.onclick=async()=>{
     try{await navigator.clipboard.writeText(url);copy.textContent="Copied!";setTimeout(()=>copy.textContent="Copy invite",1800)}
     catch{prompt("Copy this invitation for "+labels[p.i],url)}
    };
    if(section==="invites"&&peers.size>1){
     const remove=document.createElement("button");remove.textContent="×";remove.className="minus";
     remove.setAttribute("aria-label","Remove "+labels[p.i]);
     remove.onclick=()=>{
      if(game||adding||connected(p)&&!confirm("Remove "+labels[p.i]+" from this lobby?"))return;
      if(p.ready)wire(p,"phx_leave",{});
      peers.delete(p.topic);seats();save();paint();
     };
     node.append(remove);
    }
    list.append(node);p[section]=node.querySelector("small");
   }
  }
 }
 if(owner){
  const initial=old?.seats?.length?old.seats:[{i:1,token:(await hash("invite@byes/"+seed)).slice(0,48)}];
  for(const {i,token} of initial)if(i>=1&&i<8&&isToken(token))await register(i,token);
  seats();el("invitearea").hidden=false;
  el("add").onclick=async()=>{
   if(game||peers.size>=7||adding)return;
   adding=true;paint();
   try{
    const used=new Set([...peers.values()].map(p=>p.i));
    const i=labels.findIndex((_,i)=>i>0&&!used.has(i));
    await register(i,random());seats();save();
   }finally{adding=false;paint()}
  };
  const config=()=>{
   story=el("story").value;
   el("deckInfo").textContent=story==="classic"?"The original night race and island route.":"Same rules. Earlier deals matter. Use Check earlier deals to reread the news.";
   save();paint();
  };
  for(const id of ["story","stage","window"])el(id).onchange=config;
  config();
  el("begin").onclick=()=>{
   if(online()!==peers.size||game||adding)return;
   const humans=new Set([0,...[...peers.values()].map(p=>p.i)]);
   const roster=players(decks[story],labels.map((name,i)=>({name,id:"T"+(i+1),bot:!humans.has(i)})));
   game=create(decks[story],roster,Number(el("stage").value),Date.now(),Number(el("window").value));
   commit();
  };
  el("again").onclick=()=>el("people").showModal();
  el("dismiss").onclick=()=>el("people").close();
  el("restart").onclick=()=>{
   if(!confirm("Return everyone to the lobby? This clears the current test scores."))return;
   game=null;revision++;save();publish();
   setTimeout(()=>location.reload(),180);
  };
 }else{
  el("pairActions").hidden=true;
  await register(0,seed);
 }
 function paint(){
  const n=online(),total=peers.size,ready=n===total&&total>0,phase=owner?game?.phase:latest?.phase;
  const joined=[...peers.values()].some(p=>p.ready);
  if(owner){
   for(const p of peers.values()){
    const on=connected(p);
    for(const k of ["invites","roster"]){
     p[k].classList.toggle("online",on);
     p[k].textContent=on?(game?.teams[p.i]?.order?"Order saved":"Connected"):p.seen?"Reconnecting…":"Waiting to join";
    }
   }
   el("add").disabled=adding||total>=7;el("roomCount").textContent=population+" players including you";
  }
  if(!playing){
   let msg=!joined?(attempt?"Reconnecting…":"Connecting…"):ready?(owner?"Everyone is here. Start when you’re ready.":"You’re in. Waiting for Phoenix to start the game."):(owner?n+" of "+total+" friends connected. Send one link per person.":"Waiting for the host. Ask them to keep their tab open.");
   if(!joined&&attempt>=3)msg="Can’t reach the game room. Check your connection or try another network.";
   status(msg,ready);el("begin").disabled=!ready||adding;
  }else{
   const hint=owner?n+" / "+total+" friends connected":ready?"Phoenix connected":"Waiting for the host to reconnect…";
   el("presence").textContent=hint+(phase==="open"||phase==="paused"?" · "+(owner?saved():count)+" / "+population+" orders saved":"");
   document.body.classList.toggle("disconnected",!owner&&!ready);
  }
 }
 function snapshot(p){
  const d=project(game,"T"+(p.i+1),Date.now());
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
  const deck=decks[story];
  if(!valid(d)||d.me?.id!=="T"+(ownSeat+1)||!Array.isArray(d.history)||d.history.length>14||!Array.isArray(d.board)||!deck[d.round]?.[d.turn])throw Error();
  d.history=d.history.map(h=>({...deck[h.round][h.turn],round:h.round,turn:h.turn,prices:h.prices}));
  const card=deck[d.round][d.turn];
  d.card=["result","final"].includes(d.phase)?card:{title:card.title,news:card.news,update:d.phase==="brief"?"":card.update,quiz:d.phase==="brief"?null:card.quiz?.slice(0,2)};
  return d;
 }
 function deliver(){
  if(!latest)return;
  if(!playing){playing=true;el("lobby").hidden=true;el("pair").hidden=false;start(transport)}
  else watcher?.(latest);
  paint();
 }
 function commit(batch=false){
  revision++;save();
  if(game){latest=project(game,"T1",Date.now());deliver()}
  clearTimeout(updateTimer);
  if(batch)updateTimer=setTimeout(publish,90);else publish();
 }
 function publish(){for(const p of peers.values())push(p)}
 function push(p,ack){
  if(p.ready)send(p,{type:"state",revision,ack,seat:p.i,population,story,count:saved(),view:game?snapshot(p):null});
 }
 function order(actor,c){
  const team=game.teams[actor];
  const cmd={h:c.h,ref:c.ref,session:c.session,version:c.version,previous:c.previous,answer:c.answer};
  if(!team||team.bot||!Array.isArray(cmd.h)||cmd.h.length!==6||typeof cmd.ref!=="string"||typeof cmd.previous!=="string")throw Error("Invalid order.");
  submit(game,team,cmd,Date.now());
 }
 async function transport(cmd){
  if(cmd.action==="read")return latest;
  if(owner){
   if(cmd.action==="submit")order(0,cmd);
   else control(game,cmd,Date.now());
   commit(cmd.action==="submit");return latest;
  }
  if(cmd.action!=="submit")throw Error("Only the host can change the market.");
  if(!online())throw Error("Waiting for the host. Try saving again when connected.");
  return new Promise((resolve,reject)=>{
   waiting={ref:cmd.ref,cmd,resolve,reject,time:Date.now()};guestSend({type:"trade",cmd});
  });
 }
 transport.owner=owner;transport.watch=fn=>watcher=fn;
 transport.saved=saved;transport.total=()=>population;transport.story=()=>story;
 function handle(p,m){
  if(owner){
   if(m.type==="hello"){
    p.seen=Date.now();
    if(!game||m.revision!==revision||!m.ready)push(p);else send(p,{type:"ok",revision});
   }else if(m.type==="trade"&&game&&typeof m.cmd?.ref==="string"){
    p.seen=Date.now();
    try{order(p.i,m.cmd);commit(true)}
    catch{push(p,m.cmd.ref)}
   }else return;
  }else if(m.type==="state"&&Number.isSafeInteger(m.revision)&&m.revision>=revision){
   if(!Object.hasOwn(decks,m.story)||!Number.isInteger(m.seat)||m.seat<1||m.seat>7||!Number.isInteger(m.population)||m.population<2||m.population>8)return;
   ownSeat=m.seat;population=m.population;story=m.story;
   el("self").textContent=labels[ownSeat]+" · Guest";
   p.seen=Date.now();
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
  }else if(!owner&&m.type==="ok")p.seen=Date.now();
  paint();
 }
 function wire(p,event,payload){
  if(ws?.readyState!==1)return;
  const id=String(++ref);
  if(event==="phx_join")p.joinRef=id;
  ws.send(JSON.stringify({join_ref:p?.joinRef||null,ref:id,topic:p?.topic||"phoenix",event,payload}));
 }
 function join(p){
  p.ready=false;p.joinedAt=Date.now();
  wire(p,"phx_join",{config:{broadcast:{self:false,ack:false},presence:{enabled:false},postgres_changes:[],private:false}});
 }
 async function send(p,m){
  if(!p?.ready)return;
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const packet=await crypto.subtle.encrypt({name:"AES-GCM",iv},p.key,enc.encode(JSON.stringify(m)));
  if(p.ready&&peers.has(p.topic))wire(p,"broadcast",{event:"duo",type:"broadcast",payload:{iv:hex(iv),body:btoa(String.fromCharCode(...new Uint8Array(packet)))}});
 }
 function guestSend(m){if(!owner)send(peers.values().next().value,m)}
 function hello(){guestSend({type:"hello",revision,ready:!!latest})}
 function startSocket(){
  clearTimeout(retry);ref=0;heard=sent=Date.now();
  const sock=ws=new WebSocket(endpoint);
  sock.onopen=()=>{if(ws===sock)for(const p of peers.values())join(p)};
  sock.onmessage=async({data})=>{
   if(ws!==sock||typeof data!=="string"||data.length>85000)return;
   heard=Date.now();
   try{
    const msg=JSON.parse(data),p=peers.get(msg.topic);
    if(!p)return;
    if(msg.event==="phx_reply"&&msg.ref===p.joinRef){
     if(msg.payload.status!=="ok"){sock.close();return}
     p.ready=true;attempt=0;paint();if(owner)push(p);else hello();
    }else if(["phx_error","phx_close"].includes(msg.event))sock.close();
    else if(msg.event==="broadcast"&&msg.payload?.event==="duo"){
     const {iv,body}=msg.payload.payload;
     if(!/^[a-f0-9]{24}$/.test(iv))return;
     const bytes=Uint8Array.from(atob(body),c=>c.charCodeAt(0));
     const decoded=await crypto.subtle.decrypt({name:"AES-GCM",iv:unhex(iv)},p.key,bytes);
     if(ws===sock&&peers.has(msg.topic))handle(p,JSON.parse(dec.decode(decoded)));
    }
   }catch{}
  };
  sock.onclose=()=>{
   if(sock!==ws)return;
   for(const p of peers.values()){p.ready=false;p.seen=0}
   attempt++;paint();retry=setTimeout(startSocket,Math.min(8000,1000*attempt));
  };
  sock.onerror=()=>sock.close();
 }
 let pulse=0;
 if(game){latest=project(game,"T1",Date.now());deliver()}
 startSocket();
 setInterval(()=>{
  const now=Date.now();
  if(ws.readyState===1&&now-sent>18000){wire(null,"heartbeat",{});sent=now}
  if(ws.readyState<=1&&(now-heard>42000||[...peers.values()].some(p=>!p.ready&&ws.readyState===1&&now-p.joinedAt>15000)))ws.close();
  if(!owner&&now-pulse>(online()?5000:1600)){hello();pulse=now}
  if(waiting&&now-waiting.time>8500){const w=waiting;waiting=null;w.reject(Error("No receipt yet. Check the latest saved order before retrying."))}
  else if(waiting&&now-waiting.time>2600&&!waiting.retried){waiting.retried=true;guestSend({type:"trade",cmd:waiting.cmd})}
  paint();
 },850);
 document.addEventListener("visibilitychange",()=>{
  if(!document.hidden){if(ws.readyState===3)startSocket();else if(owner)publish();else hello()}
 });
}
