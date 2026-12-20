import {preview,total,remaining} from "./engine.js";
import {companies} from "./companies.js";
const mode=document.body.dataset.role,local=false,owner=false;
const rootEl=document.getElementById("app");
let token=mode==="team"?localStorage.getItem("frame99seat")||"":location.hash.slice(1);
let device=localStorage.getItem("frame99device")||crypto.randomUUID();
localStorage.setItem("frame99device",device);
async function transport(cmd){
 const r=await fetch("https://rhmekfoitvdvsceffano.supabase.co/rest/v1/rpc/byes_frame99",{method:"POST",cache:"no-store",signal:AbortSignal.timeout(9000),headers:{apikey:"sb_publishable_2QyCh20cPlJg1o_pa4FUGA_CLKxf9Oq","Content-Type":"application/json"},body:JSON.stringify({token,device_id:device,cmd})});
 const d=await r.json();
 if(!r.ok)throw Error(d.message||"Connection failed");
 if(mode==="host"&&!d.teams||mode==="team"&&!d.me||mode==="screen"&&(d.me||d.teams))throw Error("Wrong access link");
 return d
}
function login(msg=""){
 rootEl.innerHTML=`<main class="welcome"><section class="news"><div><div class="kicker">BYES / Live market</div><h1>Tradesmania</h1><p>Use one device per team. Keep your code private.</p></div></section><form class="paper pad"><label>Team code<input required autocomplete="off" id="pin" maxlength="18"></label><button class="primary wide">Join the market</button><p id="message" role="alert"></p></form></main>`;
 document.querySelector("#message").textContent=msg;
 document.querySelector("form").onsubmit=async e=>{
 e.preventDefault();token=document.querySelector("#pin").value.trim().toUpperCase();
 try{const d=await transport({action:"join"});localStorage.setItem("frame99seat",token);start(d)}catch(e){login(e.message)}
 };
}
async function boot(){
 if(!token)return mode==="team"?login():rootEl.textContent="Open the complete access link.";
 try{start(await transport({action:"read"}))}
 catch(e){if(mode==="team")login(e.message);else rootEl.textContent="Unable to connect. Check the complete link and refresh."}
}
function start(first){
 const $=q=>document.querySelector(q), root=$("#app"), dialog=$("#sheet");
 const fmt=n=>n.toLocaleString("en-US"), signed=n=>n===0?"0":(n>0?"+":"−")+fmt(Math.abs(n));
 const esc=t=>String(t??"").replace(/[&<>"']/g,a=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[a]));
 const button=(act,label,cls="",disabled=false)=>`<button type="button" data-act="${act}" class="${cls}" ${disabled?"disabled":""}>${label}</button>`;
 const money=n=>`<span class="${n>0?"green":n<0?"red":"muted"}">${signed(n)}</span>`;
 const logo=i=>`<span class="logo l${i}" style="--ink:${companies[i][4]}">${["A","S","T","a","DHL","N"][i]}</span>`;
 const paths={
 market:"M3 20V4M3 20H21M7 14L11 9L15 12L21 5M16 5H21V10",
 wallet:"M20 8H5C2 8 2 4 5 4H18V8M3 6V18Q3 20 5 20H21V8M21 12H15V16H21",
 podium:"M3 20V11H9V20M9 20V4H15V20M15 20V8H21V20Z",
 history:"M3 12A9 9 0 1 0 6 5L3 8M3 3V8H8M12 7V12L16 14",
 help:"M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M9 9A3 3 0 1 1 13 12Q12 12 12 15M12 18H12.1",
 clock:"M21 13A9 9 0 1 1 3 13A9 9 0 1 1 21 13M12 8V14L15 15M9 1H15",
 broadcast:"M12 10V14M8 7Q3 12 8 17M16 7Q21 12 16 17M5 4Q-2 12 5 20M19 4Q26 12 19 20",
 right:"M4 12H20M14 6L20 12L14 18",close:"M6 6L18 18M18 6L6 18"
 };
 const icon=k=>`<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`;
 const brand=`<div class="brand"><b>B<span class="tie">Y</span>ES</b><i></i>Tradesmania</div>`;
 let sound=null, lastChime="";
 let role=mode,person="T1",tab="market",data,state,draft,answer,last="",drift=0,noticeTimer,pending=false,edit=null,deck=null,persist=true,refreshing=false,epoch=0;
 const now=()=>Date.now()+drift;
 const phase=()=>data.phase==="open"&&!remaining(data,now())?"locked":data.phase;
 const label=r=>["Practice","Round 1","Round 2"][r];
 const nextText=()=>data.turn+1<(data.round?6:2)?"Next event":data.round===0?"Start Round 1":data.round===1?"Start Round 2":"Publish final results";
 const active=()=>phase()==="open";
 const done=()=>["result","final"].includes(phase());
 function notify(s){if(dialog.open){let msg=dialog.querySelector(".error");if(!msg){msg=document.createElement("p");msg.className="error red";dialog.append(msg)}msg.textContent=s;return}$("#toast").textContent=s;$("#toast").className="on";clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$("#toast").className="",4400)}
 function modal(title,content){
  dialog.innerHTML=`<div class="split"><h2>${title}</h2>${button("cancel",icon("close")+"<span class='sr'>Close</span>","icon")}</div>${content}`;
  if(!dialog.open)dialog.showModal();
 }
 function accept(d,force=false){
  
  drift=d.now-Date.now();
  const next=[d.id,d.attempt,d.round,d.turn,d.me?.id,d.me?.order?.ref].join("-");
  const changed=role==="screen"&&JSON.stringify(data?.board)!==JSON.stringify(d.board)||role!=="team"&&data?.online!==d.online||role!=="team"&&data?.saved!==d.saved||data?.count!==d.count||next!==last||data?.version!==d.version||data?.audit?.length!==d.audit?.length||data?.teams?.filter(t=>t.order).length!==d.teams?.filter(t=>t.order).length;
  if(next!==last||force||!["open","paused","locked"].includes(d.phase)){
   draft=(d.me?.order?.h||d.me?.h||[]).slice();answer=["result","final"].includes(d.phase)?d.me?.ledger.at(-1)?.answer??null:d.me?.order?.answer??null;
  }
  if(data&&(d.attempt!==data.attempt||d.id!==data.id||d.turn!==data.turn||d.round!==data.round||d.phase!==data.phase&&["open","result","final"].includes(d.phase))){
   tab="market";globalThis.scrollTo?.(0,0);
  }
  if(changed||force){if(force||data?.version!==d.version||next!==last)dialog.close();data=d;last=next;render()}
 }
 async function refresh(force=false){
  if(pending||refreshing)return;refreshing=true;
  const ticket=epoch;
  try{
   const d=local?reload():await transport({action:"read",role});
   if(ticket===epoch){accept(d,force);document.body.classList.remove("disconnected")}
  }catch(e){
   if(e.message.includes("Device locked")||e.message.includes("Invalid team code")){localStorage.removeItem("frame99seat");location.reload();return}if(!data)root.innerHTML=`<main>${brand}<h1>Market unavailable</h1><p>${esc(e.message)}</p>${button("refresh","Retry","primary")}</main>`;
   else document.body.classList.add("disconnected");
  }finally{refreshing=false}
 }
 async function send(action,extras={}){
  if(pending)return;
  pending=true;epoch++;document.body.setAttribute("aria-busy","true");
  const cmd={role,action,session:data?.id,version:data?.version,...extras};
  try{
   let d;
   d=await transport(cmd);
   dialog.close();accept(d,!["pause","resume","close"].includes(action));
   if(action==="submit")notify("Order saved · "+cmd.ref.slice(0,8).toUpperCase());
   if(action==="sync")notify("Confirmed teams refreshed");if(action==="start")notify("Market ready");
   document.body.classList.remove("disconnected");
  }catch(e){dialog.close();notify(e.message);setTimeout(()=>refresh(),100)}
  finally{pending=false;document.body.removeAttribute("aria-busy")}
 }
 function controls(compact=false){
  const p=phase(),btn=(act,txt)=>button(act,txt+" "+icon("right"),"primary");
  if(p==="final")return button("results","Export standings","primary");
  if(p==="result")return btn("next",nextText());
  if(p==="brief")return btn("bulletin","Release breaking news");
  if(p==="locked")return btn("reveal","Reveal prices");
  if(p==="paused")return btn("resume","Resume timer");
  return button("pause","Pause","quiet")+btn(compact?"fast":"close",compact?"Reveal prices":"Close trading");
 }

 function navbar(){
 return `<header><div class="wrap split">${brand}<b>${role==="team"?esc(data.me.name):role==="host"?"Organizer":"Live market"}</b>
 ${role==="screen"?button("full","Full screen","quiet"):button("help","How to play","quiet")}</div></header>
 <div id="lost">Reconnecting. Refresh if this persists. Check your order receipt.</div>`
 }
 function ribbon(){return `<div class="ribbon split"><span class="badge">Frame 99 · ${data.count} teams</span>
 ${role!=="team"?`<strong>${data.online} online · ${data.saved} orders saved</strong>`:"<span>One device per team · No AI</span>"}</div>`}
 function hero(){
  const c=data.card,p=phase(),status={lobby:"Waiting",open:"Trading open",paused:"Paused",locked:"Trading closed",brief:"Watch for update",result:"Prices revealed",final:"Final standings"}[p];
  const text=p==="final"?"Both rounds complete":c.update?"Breaking news":p==="result"?"Market report":"Market news";
  return `<section class="news"><div class="copy"><div class="kicker">${icon("broadcast")} ${text}<span> / </span>Frame 99<span> / </span>${label(data.round)} · ${String(data.turn+1).padStart(2,"0")} of 0${data.round?6:2}</div>
   <h1>${esc(p==="final"?"The closing bell":c.title)}</h1><p>${esc(p==="final"?"Rankings include both closing values and decision points.":c.news)}</p>
   ${c.update&&p!=="final"?`<p class="bullet"><strong>Update</strong> ${esc(c.update)}</p>`:""}
   ${data.round&&data.turn>=2&&role==="team"&&!done()?`<button class="recall" data-act="recall">Check earlier deals</button>`:""}
   ${p==="result"?`<p class="bullet"><strong>What changed</strong> ${esc(c.why)}</p>`:""}</div>
   <div class="clock"><small class="${active()?"go":""}"><i></i>${status}</small>
   ${done()?`<strong>${p==="final"?"FINAL":"CLOSED"}</strong>`:`<div class="digits" id="clock"></div>`}
   <div class="steps">${Array.from({length:data.round?6:2},(_,i)=>`<i class="${i<=data.turn?"lit":""}"></i>`).join("")}</div>
   </div></section>`
 }
 function tile(name,value,cls=""){return `<div><small>${name}</small><strong class="${cls}">${value}</strong></div>`}
 function team(){
  const t=data.me,worth=t.cash+total(t.h,data.prices);
  return `<div class="stats">${tile("Cash available",fmt(t.cash))}${tile("Shares worth",fmt(worth-t.cash))}${tile("Team value",fmt(worth))}${tile("Profit / loss",money(worth-10000))}${tile("Bonus points",fmt(t.bonus+t.priorBonus))}</div>
  <nav>${["market","wallet","podium","history"].map((a,i)=>button("tab-"+a,icon(a)+["Market","Portfolio","Rankings","History"][i],a===tab?"chosen":"")).join("")}</nav>
  ${tab==="market"?`<div class="columns"><div>${market()}${challenge()}</div>${ticket()}</div>`:tab==="wallet"?wallet():tab==="podium"?standings():historyView()}`;
 }
 function spark(i){
  const seq=[100,...data.history.filter(c=>c.round===data.round).map(c=>c.prices[i])];
  const pts=seq.map((v,j)=>[3+84*j/Math.max(1,seq.length-1),15-(v-100)*12/Math.max(10,...seq.map(x=>Math.abs(x-100)))]);
  return `<svg class="spark" viewBox="0 0 90 30" aria-label="Price history ${seq.join(", ")}"><path d="M3 15H87" stroke="#b9c1c9" stroke-dasharray="3 3"/><polyline points="${pts.join(" ")}" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="${pts.at(-1)[0]}" cy="${pts.at(-1)[1]}" r="3" fill="currentColor"/></svg>`
 }
 function market(){
  const rows=companies.map(([name,,field],i)=>{
   const delta=data.history.filter(c=>c.round===data.round).at(-1)?.moves[i]||0, held=data.me.h[i], diff=draft[i]-held;
   return `<div class="stock"><button class="info" data-act="info-${i}">${logo(i)}<span><b>${name}</b><small>${field}</small></span></button>
    <span class="graph ${delta>0?"green":delta<0?"red":"muted"}">${spark(i)}</span>
    <b class="num">${data.prices[i]}</b><span class="num shift">${money(delta)}</span>
    <span class="num">${held}${diff?` <em>${money(diff)}</em>`:""}</span>
    ${button("trade-"+i,!active()?"View":diff?"Edit":"Trade",diff?"edit":"trade")}</div>`
  }).join("");
  return `<section class="paper"><div class="bar split"><h2>Companies</h2><small>Prices in credits</small></div>
  <div class="rules"><b>Trade any of the six companies</b><span>Up to 40 shares each</span></div>
  <div class="stock labels"><span>Company</span><span class="graph">Trend</span><span>Price</span><span class="shift">Move</span><span>Owned</span><span></span></div>${rows}</section>`
 }
 function challenge(){
  const q=data.card.quiz;
  if(!q)return "";
  return `<section class="paper pad challenge"><div class="split"><h2>Decision challenge</h2><b class="reward">+100 pts</b></div>
  <p>${esc(q[0])}</p>${q[1].map((txt,i)=>button("answer-"+i,`<b>${"ABC"[i]}</b> ${esc(txt)} ${done()&&q[2]===i?" ✓":""}`,answer===i?"selected":"",!active())).join("")}
  <small>${done()?"Correct answer · "+esc(q[1][q[2]]):"Save your answer with your order, even if you hold."}</small></section>`
 }

 function tradeLines(changes,prices){
  return changes.map((x,i)=>x?`<div class="split row"><span>${x>0?"Buy":"Sell"} ${Math.abs(x)} ${companies[i][0]} × ${prices[i]}</span><b>${money(-x*prices[i])}</b></div>`:"").join("")||'<p class="muted">Hold all current shares</p>';
 }
 function ticket(){
  const t=data.me, o=t.order;
  if(done()){
   const rec=t.ledger.at(-1);
   const difference=total(rec.changes,rec.after)-total(rec.changes,rec.prices);
   const impact=!rec.changes.some(Boolean)?"You kept your holdings unchanged.":!difference?"Your trades had the same result as holding.":"Your trades left you "+fmt(Math.abs(difference))+" credits "+(difference>0?"ahead of":"behind")+(data.turn?" where you would be if you had kept your shares.":" a team that kept all its cash.");
   const lines=rec.h.map((held,i)=>({i,impact:held*(rec.after[i]-rec.prices[i])})).filter(x=>x.impact!==0).sort((a,b)=>Math.abs(b.impact)-Math.abs(a.impact));
   return `<section class="paper pad"><small>After the bell</small><h2>${phase()==="final"?"Final score":"Turn complete"}</h2><div class="big">${fmt(t.first+rec.value+t.bonus+t.priorBonus)}</div>
   <p>${rec.ref?"Order "+esc(rec.ref.slice(0,8))+" settled.":"No order saved. Holdings unchanged."}</p>
   <div class="bill">${lines.map(x=>`<div class="split"><span>${esc(companies[x.i][0])}</span>${money(x.impact)}</div>`).join("")}<div class="split"><b>Event profit / loss</b><b>${money(total(rec.h,rec.after)-total(rec.h,rec.prices))}</b></div></div>
   <p>${impact}</p>${data.card.quiz?`<p>Challenge points · +${rec.gain}</p>`:""}
   <details><summary>Your trades</summary>${tradeLines(rec.changes,rec.prices)}</details>
   ${button("tab-podium","View rankings","primary wide")}</section>`;
  }
  const {cash,changes}=preview(t,draft,data.prices);
  const changed=changes.some(Boolean),dirty=(o?.h||t.h).some((x,i)=>x!==draft[i])||answer!==(o?.answer??null);
  return `<section class="paper pad ticket"><div class="split"><h2>Your order</h2>${button("undo","Undo edits","mutelink",!dirty)}</div>
   ${o?`<div class="saved">Saved · ${esc(o.ref.slice(0,8).toUpperCase())}${dirty?" · Changes pending":""}</div>`:""}
   ${changed?tradeLines(changes,data.prices):`<p class="hint">${phase()==="brief"?"Read the headline together. Trading opens with the update.":"Choose Trade to buy or sell. You can use money from sales in this same order."}</p>`}
   ${active()&&t.h.some(Boolean)&&draft.some(Boolean)?button("liquidate","Draft a sale of all shares","quiet wide"):""}
   <div class="bill"><div class="split"><span>Cash now</span><b>${fmt(t.cash)}</b></div><div class="split"><span>Order change</span>${money(cash-t.cash)}</div><div class="split"><b>Cash left</b><b>${fmt(cash)}</b></div></div>
   ${data.card.quiz?`<p>Challenge · ${answer===null?"Unanswered":"Option "+"ABC"[answer]}</p>`:""}
   ${button("review",active()?o&&!dirty?"Order saved ✓":o?"Review changes":changed?"Review order":"Review hold":"Trading closed","primary wide",!active()||(o&&!dirty))}
   <p class="foot">Edit as often as you like before the bell. Only your last saved order counts.</p>
   </section>`;
 }
 function wallet(){
  return `<section class="paper pad"><h2>Your investments</h2><p>Each share counts at the current price. Unsold shares still count at the close.</p>
  ${companies.map(([name],i)=>`<div class="split row"><div class="line">${logo(i)}<b>${name}</b></div><span>${data.me.h[i]} × ${data.prices[i]}</span><b>${fmt(data.me.h[i]*data.prices[i])}</b></div>`).join("")}
  ${data.round===2?`<p>Day 1 closing value · ${fmt(data.me.first)} plus ${data.me.priorBonus} points</p>`:""}</section>`
 }
 function standings(limit=150){
  return `<section class="paper pad"><div class="split"><h2>${phase()==="final"?"Final standings":"Leaderboard"}</h2><small>${!data.round?"Unscored practice":"Includes bonuses"}</small></div>
   ${!data.board.length?(data.phase==="lobby"?"<p>Waiting for the opening bell.</p>":"<p>Standings are hidden until the final reveal.</p>"):data.board.slice(0,limit).map(t=>`<div class="split row rank ${t.id===data.me?.id?"mine":""}"><div class="line"><b class="pos">${t.rank}</b><strong>${esc(t.name)} ${t.id===data.me?.id?"· You":""}</strong></div><span>${fmt(t.score)}</span></div>`).join("")}
   ${phase()==="final"&&data.board.some((x,i)=>i&&x.rank===data.board[i-1].rank)?"<p>Tied ranks share a place pending the judges’ case.</p>":""}
   </section>`
 }
 function historyView(){
  const items=data.me.ledger;
  return `<section class="paper pad"><h2>Trade history</h2>${!items.length?"<p>Settled orders will appear here after each price reveal.</p>":""}
  ${items.map((r,j)=>`<details><summary>${label(r.round)} · Event ${r.turn+1} · ${esc(data.history[j].title)} · ${fmt(r.value)}</summary>
    <p>${esc(data.history[j].news)} ${esc(data.history[j].update)}</p>
    ${tradeLines(r.changes,r.prices)}
    <p>${esc(data.history[j].why)}</p><small>${esc(r.ref||"Automatic hold")} · Bonus +${r.gain}</small></details>`).reverse().join("")}</section>`;
 }
 function csv(rows,file){
  const link=document.createElement("a");
  const cell=v=>'"'+String(v??"").replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"';
  const u=URL.createObjectURL(new Blob(["\ufeff"+rows.map(r=>r.map(cell).join(",")).join("\r\n")],{type:"text/csv"}));
  link.href=u;link.download=file+".csv";link.click();setTimeout(()=>URL.revokeObjectURL(u),5000);
 }

 function host(){
 const restart=data.round?button("restart_round","Restart Round "+data.round,"quiet"):
   button("skip_practice","Skip practice","quiet")+(data.phase==="lobby"?"":button("restart_practice","Restart practice","quiet"));
 const lobby=data.phase==="lobby",prep=data.round===0||(data.round===1&&data.turn===0&&active());
 return `<div class="tools split"><h2>Market controls</h2><div class="line">${lobby?button("begin","Start practice","primary"):controls()}${restart}</div></div>
 ${data.round===1&&data.turn===5&&done()?"<p class='saved'>Day 1 complete. Export the records below. Keep this session for Day 2. You may close this tab.</p>":""}
 <div class="columns"><div class="paper pad"><h2>Team desk</h2><p>Share each code only with its own team. Select a team for its portfolio.</p>
 ${data.teams.map((t,i)=>`<div class="split seat"><button data-act="check-${i}">${esc(t.name)}</button><span>${t.order?"Saved":t.connected?"Online":t.bound?"Away":"Waiting"}</span><code>${esc(t.code)}</code>
 ${t.bound?button("unlock-"+i,"Release device","quiet"):lobby?button("remove-"+i,"Remove","quiet"):""}</div>`).join("")}</div>
 <div class="paper pad"><h2>Organizer tools</h2>
 ${prep?button("sync","Add newly confirmed teams","quiet wide")+button("add","Add team manually","quiet wide"):""}
 ${button("codes","Private codes CSV","quiet wide")+button("results","Standings CSV","quiet wide")+button("ledger","Transactions CSV","quiet wide")+button("audit","Audit CSV","quiet wide")}
 ${!lobby?button("reset_lobby","Reset to lobby","quiet wide"):""}
 <p>Round 2 events 2–6 wait for Release breaking news. The six minutes start then.</p></div></div>`
 }
 function screen(){
  return `${data.card.quiz?`<div class="paper pad"><b>${esc(data.card.quiz[0])}</b><p>${data.card.quiz[1].map((v,i)=>"ABC"[i]+" · "+esc(v)).join("　 /　 ")}</p></div>`:""}<div class="columns hall"><section class="paper pad"><h2>Market prices</h2>${companies.map(([name],i)=>`<div class="row split"><div class="line">${logo(i)}${name}</div><div class="line">${spark(i)}<b>${data.prices[i]}</b> ${money(data.history.filter(e=>e.round===data.round).at(-1)?.moves[i]||0)}</div></div>`).join("")}</section>${projectorBoard()}</div>`
 }
 function projectorBoard(){
  if(!data.board.length)return standings();
  const board=data.board, pages=Math.ceil(board.length/18);
  const tied=i=>board[i-1]?.rank===board[i].rank||board[i+1]?.rank===board[i].rank;
  const rows=board.map((t,i)=>`<div class="rank${t.rank===1?" leader":""}">
    <span class="place">${tied(i)?"T":""}${t.rank}</span><strong>${esc(t.name)}</strong><span class="points">${fmt(t.score)}</span></div>`);
  return `<section class="paper pad standings"><div class="split"><h2>${phase()==="final"?"Final standings":"Leaderboard"}</h2>
   <small>${data.round?"Includes bonuses":"Unscored practice"}${board.some((_,i)=>tied(i))?" · T = tied":""}${pages>1?' · <span id="pageNo"></span>':""}</small></div>
   ${Array.from({length:pages},(_,i)=>{
    const group=rows.slice(i*18,i*18+18),cut=Math.ceil(group.length/2);
    return `<div class="scorePage" ${i?"hidden":""}>${[group.slice(0,cut),group.slice(cut)].filter(col=>col.length).map(col=>`<div class="scoreList"><div class="rankLabels"><span>Rank</span><span>Team</span><span>Score</span></div>${col.join("")}</div>`).join("")}</div>`;
   }).join("")}</section>`
 }
 let pageStart=0,boardKey="";
 function rotate(){
  if(role!=="screen")return;
  const pages=root.querySelectorAll(".scorePage");
  if(pages.length<2)return;
  const key=[data.id,data.version,data.board.length].join("-");
  if(boardKey!==key){boardKey=key;pageStart=Date.now()}
  const page=Math.floor((Date.now()-pageStart)/12000)%pages.length;
  pages.forEach((el,i)=>el.hidden=i!==page);
  $("#pageNo").textContent=`Page ${page+1} of ${pages.length}`;
 }
 function fitScreen(){
  if(role!=="screen")return;
  const hall=$(".hall");
  if(!hall)return;
  document.body.style.zoom="";
  if(innerWidth<980)return;
  const height=hall.getBoundingClientRect().bottom+12;
  if(height>innerHeight)document.body.style.zoom=String(Math.max(.68,innerHeight/height));
 }
 if(role==="screen")window.addEventListener("resize",fitScreen);
function render(){
  root.innerHTML=navbar()+`<main class="wrap ${role}">${ribbon()}${hero()}${role==="team"&&data.phase==="lobby"?"":role==="team"?team():role==="host"?host():screen()}<footer class="split"><span>BYES · Balochistan Youth Entrepreneurship Summit</span><span>Fictional news & prices · No real money</span></footer>${persist?"":"<p>Browser storage unavailable. Keep this page open.</p>"}</main>`;
  rotate();tick();fitScreen();
 }
 function chime(frequency){
  if(!sound||role!=="screen")return;
  const tone=sound.createOscillator(),gain=sound.createGain();
  tone.frequency.value=frequency;gain.gain.setValueAtTime(.12,sound.currentTime);
  gain.gain.exponentialRampToValueAtTime(.001,sound.currentTime+.65);
  tone.connect(gain).connect(sound.destination);tone.start();tone.stop(sound.currentTime+.7);
 }
 function tick(){
  const el=$("#clock");if(!el||!data)return;
  const n=Math.ceil(remaining(data,now())/1000);
  const tag=[data.id,data.version,n].join("-");
  if(data.phase==="open"&&[60,15,0].includes(n)&&tag!==lastChime){lastChime=tag;chime(n?660:330)}
  if(!n&&data.phase==="open"&&$(".clock .go")){dialog.close();render();return}
  el.textContent=["brief","lobby"].includes(data.phase)?"WAIT":String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0");
  el.classList.toggle("warning",n<=15&&data.phase==="open");
 }
 function stockInfo(i,trade){
  const [name,,field,guide]=companies[i],p=data.prices[i],owned=data.me.h[i];
  edit=i;
  modal(logo(i)+" "+name,`<p>${guide}</p><div class="split bill"><span>Price <b>${p}</b></span><span>You own <b>${owned}</b></span></div>
   <p class="trail">Prices · ${[100,...data.history.filter(c=>c.round===data.round).map(c=>c.prices[i])].join(" → ")}</p>
   ${active()?`<div class="sides">${button("buy","Buy",draft[i]>=owned?"selected":"") + button("sell","Sell",draft[i]<owned?"selected":"",!owned)}</div>
   <label>Number of shares<input type="number" min="0" max="40" id="qty" value="${Math.abs(draft[i]-owned)||(trade?10:0)}" step="1" inputmode="numeric"></label>
   <div class="quick">${[0,5,10,20,40].map(n=>button("qty-"+n,n===40?"Max":n===0?"Clear":n,"quiet")).join("")}</div>
   <p id="math"></p>${button("apply","Update order","primary wide")}`:"<p>Trading is closed.</p>"}`);
  math();
 }
 function proposed(){
  const h=draft.slice(),n=$("#qty").valueAsNumber;
  if(!Number.isInteger(n)||n<0||n>40)throw Error("Enter a whole number from 0 to 40.");
  h[edit]=data.me.h[edit]+($('[data-act="sell"]').classList.contains("selected")?-n:n);
  return h;
 }
 function math(){
  if(!$("#qty"))return;
  const btn=$('[data-act="apply"]');
  try{
   const h=proposed(),v=preview(data.me,h,data.prices);
   $("#math").textContent="You’ll own "+h[edit]+" shares · "+fmt(v.cash)+" credits left";btn.disabled=false;
  }catch(e){$("#math").textContent=e.message;btn.disabled=true}
 }

 document.addEventListener("input",e=>{if(e.target.id==="qty")math()});
 document.addEventListener("click",async e=>{
  const act=e.target.closest("[data-act]")?.dataset.act;if(!act||pending)return;
  const [op,arg]=act.split("-"),i=Number(arg);
  try{
   if(op==="cancel")return dialog.close();
   if(op==="audio"){
    if(sound){await sound.close();sound=null}else{sound=new AudioContext();await sound.resume();chime(560)}
    e.target.closest("button").textContent=sound?"Sound on":"Sound off";return;
   }
   if(op==="help")return modal("How to play",`<p>Start with <b>10,000 credits</b>. A share is one piece of a company. Buy when you expect its price to rise. Sell if you think it will fall.</p><ol>
   <li>Read the news. Tap a company for clues. Select Check earlier deals to reread the exact terms.</li><li>Choose <b>Trade</b>, set the number and update your order. Answer a challenge if one appears.</li>
   <li>Review and save before time runs out. You can replace your saved order while trading is open.</li>
   <li>${local?"Press Reveal prices to skip the wait. Switch to Organizer for full controls.":owner?"When everyone has saved, select Reveal prices.":"The organizer controls the clock and reveals prices."}</li></ol>
   <p>Trade <b>any or all six companies</b> each event. Own up to <b>40 shares per company</b>. Sell shares to fund purchases in the same order. A draft sale of all shares lets you start your order from cash. You still need to save it.</p><p>Both rounds begin with one simple story. On Day 2, events 2–6 have an update before trading. You can change your answers and trades until time runs out. No order means hold. Practice resets. Each day starts fresh.</p><p>Both closing values count, plus 100 per correct answer. Ties favour more correct answers, then the stronger lower day. All news is fictional.</p>${button("cancel","Got it","primary wide")}`);
   if(op==="recall"){
     const earlier=data.history.filter(c=>c.round===data.round);
     const blocks=earlier.map((c,i)=>true?`<h3>Event ${i+1} · ${esc(c.title)}</h3><p>${esc(c.news)} ${esc(c.update)}</p>`:"").join("");
     return modal("Earlier deals",blocks+button("cancel","Back to the market","primary wide"));
   }

   if(role==="host"){
    if(op==="begin"&&confirm("Open practice for all teams now?"))return send("start");
    if(op==="skip_practice"||op==="restart_practice"||op==="restart_round"){
     const promptText=op==="skip_practice"?"Skip practice and start Round 1? Any practice progress will be cleared.":
      op==="restart_practice"?"Restart practice from event 1? All practice orders and scores will be cleared.":
      `Restart Round ${data.round} from event 1? All teams will lose this round’s trades, scores and bonuses.${data.round===2?" Round 1 results will be kept.":""}${data.phase==="final"?" This will reopen published results.":""}`;
     if(confirm(promptText+" The six-minute timer starts immediately."))return send(op);
     return;
    }
    if(op==="sync")return send("sync");
    if(op==="add"){const name=prompt("Team ID (letters, digits, spaces or dashes)");if(name)return send("add",{name});return}
    if(op==="codes")return csv([["Team","Private code"],...data.teams.map(t=>[t.name,t.code])],"Private-team-codes");
    if(op==="reset_lobby"&&confirm("Return to the Start practice lobby? This stops the timer and clears all trades, scores and results from practice and both rounds. Team codes and device links stay the same. This cannot be undone."))return send("reset_lobby");
    if(["unlock","remove"].includes(op)){
      const name=data.teams[i].name;
      if(confirm((op==="remove"?"Remove from market only: ":"Disconnect device and issue a new code for ")+name+"?"))return send(op,{name});return
    }
    if(op==="next"&&data.turn===5&&data.round===1&&!confirm("Start Day 2 NOW? This starts the first six-minute timer."))return;
    if(op==="next"&&!data.round&&data.turn===1&&!confirm("Start scored Round 1 now? The roster locks after its first close."))return;
   }
   if(op==="tab"){tab=arg;render();$("nav")?.scrollIntoView({block:"nearest"});return}
   if(op==="full")return document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
   if(op==="info"||op==="trade")return stockInfo(i,op==="trade");
   if(op==="buy"||op==="sell"){
    for(const a of ["buy","sell"])$('[data-act="'+a+'"]').classList.toggle("selected",a===op);
    if(op==="sell")$("#qty").value=Math.min(+$("#qty").value,data.me.h[edit]);
    return math()
   }
   if(op==="qty"){
    $("#qty").value=i;
    if(i===40)while(+$("#qty").value>0){try{preview(data.me,proposed(),data.prices);break}catch{$("#qty").value--}}
    return math()
   }
   if(op==="apply"){const next=proposed();preview(data.me,next,data.prices);draft=next;dialog.close();render();if(globalThis.innerWidth<791)$(".ticket")?.scrollIntoView({block:"nearest"});notify("Draft updated. Review and save your order.");return}
   if(op==="answer"){answer=i;render();if(globalThis.innerWidth<791)$(".ticket")?.scrollIntoView({block:"nearest"});return}
   if(op==="liquidate"&&active()){
    draft=data.me.h.map(()=>0);render();notify("Draft only. Choose new shares or use Undo edits.");return;
   }
   if(op==="undo"){draft=(data.me.order?.h||data.me.h).slice();answer=data.me.order?.answer??null;render();return}
   if(op==="review"){
    const {changes,cash}=preview(data.me,draft,data.prices);
    return modal("Review order",tradeLines(changes,data.prices)+`<p>Cash after trades · ${fmt(cash)} credits</p>
    ${data.card.quiz?`<p>${answer===null?"No answer selected. This earns zero bonus.":"Answer · "+esc(data.card.quiz[1][answer])}</p>`:""}
    <p>This replaces any earlier order for this event.</p>${button("submit","Save order","primary wide")}`)
   }
   if(op==="submit")return send("submit",{h:draft,answer,previous:data.me.order?.ref||"",ref:typeof crypto.randomUUID==="function"?crypto.randomUUID():Array.from(crypto.getRandomValues(new Uint8Array(18)),b=>b.toString(16).padStart(2,"0")).join("")});
   if(op==="fast"||op==="close"){
    return modal("Close trading now?",`<p>${owner?transport.saved()+" of "+transport.total()+" orders saved. ":""}Only saved orders count. Any pending edits will be lost.${op==="fast"?" Prices will be revealed immediately.":""}</p>${button(op==="fast"?"skip":"lock","Close trading","primary wide")}`);
   }
   if(op==="skip"){await send("close");if(data.phase==="locked")await send("reveal");return}
   if(op==="lock")return send("close");
   if(["next","pause","resume","reveal","bulletin"].includes(op))return send(op);
   if(op==="check"&&role==="host"){
    const t=data.teams[i];
    return modal(esc(t.name),`<p>Cash · ${fmt(t.cash)} credits</p><p>${t.h.map((n,i)=>companies[i][0]+" "+n).join(" · ")}</p><h3>Pending order</h3>${t.order?tradeLines(preview(t,t.order.h,data.prices).changes,data.prices)+`<small>${esc(t.order.ref)}</small>`:"No order"}`)
   }
   if(op==="results"&&role==="host")csv([["Rank","Team","Current value","Previous day","Bonus","Score"],...data.board.map(t=>[t.rank,t.name,t.value,t.first,t.bonus,t.score])],"BYES-standings");
   if(op==="audit"&&role==="host")csv([["Time UTC","Action","Round","Event","Team","Ref","Target shares","Answer"],...data.audit.map(r=>[new Date(r.time).toISOString(),r.action,r.round,r.turn+1,r.team,r.ref,r.h,r.answer])],"BYES-audit");
   if(op==="ledger"&&role==="host")csv([["Team","Round","Event","Receipt","Time","Cash","Total","Bonus",...companies.map(c=>c[0]+" change"),...companies.map(c=>c[0]+" price"),...companies.map(c=>c[0]+" owned")],...data.teams.flatMap(t=>t.ledger.map(r=>[t.name,r.round,r.turn+1,r.ref,r.time?new Date(r.time).toISOString():"",r.cash,r.value,r.gain,...r.changes,...r.prices,...r.h]))],"BYES-transactions");
  }catch(err){notify(err.message)}
 });

 accept(first,true);
 setInterval(tick,250);if(role==="screen")setInterval(rotate,1000);
 setInterval(()=>refresh(),role==="team"?3000:2000);
 window.addEventListener("focus",()=>refresh());
}
boot();
