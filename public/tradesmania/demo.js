import {create,preview,total,control,submit,project,remaining} from "./engine.js";
import {companies,deck,roster} from "./deck.js";

const key="byes-tradesmania-public-v1";
let state,data,draft,answer,edit,noticeTimer,tab="market",persist=true;
const now=()=>Date.now();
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
 const phase=()=>data.phase==="open"&&!remaining(data,now())?"locked":data.phase;
 const label=r=>["Practice","Round 1","Round 2"][r];
 const active=()=>phase()==="open";
 const done=()=>["result","final"].includes(phase());
 function notify(s){if(dialog.open){let msg=dialog.querySelector(".error");if(!msg){msg=document.createElement("p");msg.className="error red";dialog.append(msg)}msg.textContent=s;return}$("#toast").textContent=s;$("#toast").className="on";clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$("#toast").className="",4400)}
 function modal(title,content){
  dialog.innerHTML=`<div class="split"><h2>${title}</h2>${button("cancel",icon("close")+"<span class='sr'>Close</span>","icon")}</div>${content}`;
  if(!dialog.open)dialog.showModal();
 }

function save(){
 try {sessionStorage.setItem(key,JSON.stringify(state))} catch {persist=false}
}
function sync(reset=true){
 data=project(state,"T1",now());
 if(reset){
  tab="market";
  draft=(data.me.order?.h||data.me.h).slice();
  answer=done()?data.me.ledger.at(-1)?.answer??null:data.me.order?.answer??null;
 }
 dialog.close();
 render();
}
function play(){
 state=create(deck,roster(),1,now(),360);
 save(); sync(); window.scrollTo(0,0);
}
function send(action,extras={}){
 const cmd={action,session:data.id,version:data.version,...extras};
 if(action==="submit")submit(state,state.teams[0],cmd,now());
 else control(state,cmd,now());
 save();sync(!["pause","resume"].includes(action));
 if(action==="submit"){
  $(".ticket")?.scrollIntoView({block:"nearest"});
  notify("Order saved. Reveal prices when you’re ready.");
 }else window.scrollTo(0,0);
}
function advance(){
 const p=phase();
 if(p==="final")return button("play","Play again","primary");
 if(p==="result")return button("next",(data.turn<5?"Next event":data.round===1?"Start Round 2":"See final scores")+" →","primary");
 if(p==="brief")return button("bulletin","Read update & trade →","primary");
 if(p==="paused")return button("resume","Resume timer","primary");
 if(p==="locked")return button("reveal","Reveal prices","primary");
 return button("pause","Pause","quiet")+button("fast","Reveal prices",data.me.order?"reveal-ready":"primary");
}
function navbar(){
 return `<header><div class="wrap split">
 <a class="brand" href="/#modules" aria-label="Return to BYES"><b>B<span class="tie">Y</span>ES</b><i></i>Tradesmania</a>
 ${button("help",icon("help")+" How to play","quiet help")}</div></header>
 <main class="wrap"><div class="ribbon split"><div class="line"><span class="badge">Solo demo</span><span class="mode">Phoenix · You vs 7 simulated teams</span></div>
 <div class="line">${phase()==="final"?"":button("restart","Restart","quiet")}${advance()}</div></div>`;
}
 function hero(){
  const c=data.card,p=phase(),status={open:"Trading open",paused:"Paused",locked:"Trading closed",brief:"Watch for update",result:"Prices revealed",final:"Final standings"}[p];
  const text=p==="final"?"Both rounds complete":c.update?"Breaking news":p==="result"?"Market report":"Market news";
  return `<section class="news"><div class="copy"><div class="kicker">${icon("broadcast")} ${text}<span> / </span>${data.round===1?"Cycling festival":"Night ride"}<span> / </span>${label(data.round)} · ${String(data.turn+1).padStart(2,"0")} of 0${data.round?6:2}</div>
   <h1>${esc(p==="final"?"The closing bell":c.title)}</h1><p>${esc(p==="final"?"Rankings include both closing values and decision points.":c.news)}</p>
   ${c.update&&p!=="final"?`<p class="bullet"><strong>Update</strong> ${esc(c.update)}</p>`:""}
   ${data.turn>=2&&!done()?`<button class="recall" data-act="recall">Check earlier deals</button>`:""}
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
  ${tab==="market"?`<div class="columns"><div>${data.card.quiz&&!done()?button("question","Decision challenge below · 100 points ↓","question-link"):""}${market()}${challenge()}</div>${ticket()}</div>`:tab==="wallet"?wallet():tab==="podium"?standings():historyView()}`;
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
   return `<section class="paper pad"><small>After the bell</small><h2>${phase()==="final"?"Final score":"Score so far"}</h2><div class="big">${fmt(t.first+rec.value+t.bonus+t.priorBonus)}</div>
   <p>${rec.ref?"Order "+esc(rec.ref.slice(0,8))+" settled.":"No order saved. Holdings unchanged."}</p>
   <div class="bill">${lines.map(x=>`<div class="split"><span>${esc(companies[x.i][0])}</span>${money(x.impact)}</div>`).join("")}<div class="split"><b>Event profit / loss</b><b>${money(total(rec.h,rec.after)-total(rec.h,rec.prices))}</b></div></div>
   <p>${impact}</p>${data.card.quiz?`<p>Challenge points · +${rec.gain}</p>`:""}
   <details><summary>Your trades</summary>${tradeLines(rec.changes,rec.prices)}</details>
   ${phase()==="result"?advance():""} ${button("tab-podium","View rankings","quiet wide")}</section>`;
  }
  const {cash,changes}=preview(t,draft,data.prices);
  const changed=changes.some(Boolean),dirty=(o?.h||t.h).some((x,i)=>x!==draft[i])||answer!==(o?.answer??null);
  return `<section class="paper pad ticket"><div class="split"><h2>Your order</h2>${button("undo","Undo edits","mutelink",!dirty)}</div>
   ${o?`<div class="saved">Saved · ${esc(o.ref.slice(0,8).toUpperCase())}${dirty?" · Changes pending":""}</div>`:""}
   ${changed?tradeLines(changes,data.prices):`<p class="hint">${phase()==="brief"?"Trading opens when you read the update.":"Choose Trade to buy or sell. You can use money from sales in this same order."}</p>`}
   ${active()&&t.h.some(Boolean)&&draft.some(Boolean)?button("liquidate","Draft a sale of all shares","quiet wide"):""}
   <div class="bill"><div class="split"><span>Cash now</span><b>${fmt(t.cash)}</b></div><div class="split"><span>Order change</span>${money(cash-t.cash)}</div><div class="split"><b>Cash left</b><b>${fmt(cash)}</b></div></div>
   ${data.card.quiz?`<p>Challenge · ${answer===null?"Unanswered":"Option "+"ABC"[answer]}</p>`:""}
   ${button("review",active()?o&&!dirty?"Order saved ✓":o?"Review changes":changed?"Review order":"Review hold":"Trading closed","primary wide",!active()||(o&&!dirty))}
   ${o&&!dirty&&active()?button("fast","Reveal prices →","wide reveal-ready"):""}<p class="foot">Edit as often as you like before the bell. Only your last saved order counts.</p>
   </section>`;
 }
 function wallet(){
  return `<section class="paper pad"><h2>Your investments</h2><p>Each share counts at the current price. Unsold shares still count at the close.</p>
  ${companies.map(([name],i)=>`<div class="split row"><div class="line">${logo(i)}<b>${name}</b></div><span>${data.me.h[i]} × ${data.prices[i]}</span><b>${fmt(data.me.h[i]*data.prices[i])}</b></div>`).join("")}
  ${data.round===2?`<p>Day 1 closing value · ${fmt(data.me.first)} plus ${data.me.priorBonus} points</p>`:""}</section>`
 }
 function standings(limit=150){
  return `<section class="paper pad"><div class="split"><h2>${phase()==="final"?"Final standings":"Leaderboard"}</h2><small>${!data.round?"Unscored practice":"Includes bonuses"}</small></div>
   ${!data.board.length?"<p>Standings are hidden until the final reveal.</p>":data.board.slice(0,limit).map(t=>`<div class="split row rank ${t.id===data.me?.id?"mine":""}"><div class="line"><b class="pos">${t.rank}</b><strong>${esc(t.name)} ${t.id===data.me?.id?"· You":""}</strong></div><span>${fmt(t.score)}</span></div>`).join("")}
   ${phase()==="final"&&data.board.some((x,i)=>i&&x.rank===data.board[i-1].rank)?"<p>Tied teams share their place in this demo.</p>":""}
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

function guide(){
 if(phase()==="brief")return "Select <b>Read update &amp; trade</b> above to see the full story and start the clock.";
 if(phase()==="paused")return "Trading is paused. Select <b>Resume timer</b> to continue.";
 if(phase()==="locked")return "Time is up. Your last saved order counts. Select <b>Reveal prices</b>.";
 if(phase()==="final"){
  const me=data.board.find(t=>t.id==="T1");
  return `<b>You placed #${me.rank} of 8</b> · Round 1 (${fmt(me.first)}) + Round 2 (${fmt(me.value)}) + bonus (${fmt(me.bonus)}) = <b>${fmt(me.score)} points</b>.`;
 }
 if(phase()==="result"&&data.round===1&&data.turn===5)return `<b>Round 1 complete · ${fmt(data.me.cash+total(data.me.h,data.prices)+data.me.bonus)} points.</b> You can stop here or try the night ride. Round 2 starts with fresh credits and adds breaking news. Your first score still counts.`;
 if(data.turn===0&&data.round===1&&active()&&!data.me.order)return "Try buying 10 Nike shares. Select <b>Trade</b> beside Nike, then <b>Update order</b>. Review and save it before revealing prices.";
 return "";
}
function render(){
 const hint=guide();
 root.innerHTML=navbar()+hero()+(hint?`<p class="note">${hint}</p>`:"")+team()+`<footer class="split"><a href="/#modules">← Back to BYES</a><span>Fictional news and prices · No real money</span></footer>${persist?"":"<p>Browser storage unavailable. Keep this page open.</p>"}</main>`;
 tick();
}
 function tick(){
  const el=$("#clock");if(!el||!data)return;
  const n=Math.ceil(remaining(data,now())/1000);
  if(!n&&data.phase==="open"&&$(".clock .go")){dialog.close();render();return}
  el.textContent=data.phase==="brief"?"WAIT":String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0");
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
  const act=e.target.closest("[data-act]")?.dataset.act;if(!act)return;
  const [op,arg]=act.split("-"),i=Number(arg);
  try{
   if(op==="cancel")return dialog.close();

   if(op==="play")return play();
   if(op==="restart")return modal("Restart demo?",`<p>This clears your demo score and returns you to the first trade.</p>${button("play","Restart demo","primary wide")}${button("cancel","Keep playing","quiet wide")}`);
   if(op==="question")return $(".challenge").scrollIntoView({block:"center"});
   if(op==="help")return modal("How to play",`<p>Start with <b>10,000 credits</b>. A share is one piece of a company. Buy when you expect its price to rise. Sell if you think it will fall.</p><ol>
   <li>Read the news. Tap a company for clues. Select Check earlier deals to reread the exact terms.</li><li>Choose <b>Trade</b>, set the number and update your order. Answer a challenge if one appears.</li>
   <li>Review and save before time runs out. You can replace your saved order while trading is open.</li>
   <li>Choose <b>Reveal prices</b> to finish an event early. Read what changed, then select <b>Next event</b>.</li></ol>
   <p>Trade <b>any or all six companies</b> each event. Own up to <b>40 shares per company</b>. Sell shares to fund purchases in the same order. A draft sale of all shares lets you start your order from cash. You still need to save it.</p><p>Both rounds begin with one simple story. On Day 2, events 2–6 have an update before trading. You can change your answers and trades until time runs out. No order means hold. Each day starts fresh.</p><p>Both closing values count, plus 100 per correct answer. Ties favour more correct answers, then the stronger lower day. All news is fictional.</p>${button("cancel","Got it","primary wide")}`);
   if(op==="recall"){
     const earlier=data.history.filter(c=>c.round===data.round);
     const blocks=earlier.map((c,i)=>i===1||i===3?`<h3>Event ${i+1} · ${esc(c.title)}</h3><p>${esc(c.news)} ${esc(c.update)}</p>`:"").join("");
     return modal("Earlier deals",blocks+button("cancel","Back to the market","primary wide"));
   }
   if(op==="tab"){tab=arg;render();$("nav")?.scrollIntoView({block:"nearest"});return}
   if(op==="info"||op==="trade")return stockInfo(i,op==="trade");
   if(op==="buy"||op==="sell"){
    for(const a of ["buy","sell"])$('[data-act="'+a+'"]').classList.toggle("selected",a===op);
    if(op==="sell")$("#qty").value=Math.min(+$("#qty").value,data.me.h[edit]);
    return math()
   }
   if(op==="qty"){
    $("#qty").value=i;
    if(i===40&&$('[data-act="sell"]').classList.contains("selected"))$("#qty").value=data.me.h[edit];
    if(i===40)while(+$("#qty").value>0){try{preview(data.me,proposed(),data.prices);break}catch{$("#qty").value--}}
    return math()
   }
   if(op==="apply"&&!active())throw Error("Trading has closed.");
   if(op==="apply"){const next=proposed();preview(data.me,next,data.prices);draft=next;dialog.close();render();if(globalThis.innerWidth<791)$(".ticket")?.scrollIntoView({block:"nearest"});notify(data.card.quiz&&answer===null?"Draft updated. Check the challenge before saving.":"Draft updated. Review and save your order.");return}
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

   if(op==="fast"){
    const o=data.me.order;
    const changed=(o?.h||data.me.h).some((v,j)=>draft[j]!==v)||answer!==(o?.answer??null);
    if(changed||!o)return modal(changed?"Leave edits unsaved?":"Hold your shares?",`<p>${changed?"You have unsaved changes. Go back to review and save them, or continue with your last saved order.":"You have no saved order. You’ll keep your current shares."}${!o?" Any unanswered challenge earns zero points.":""}</p>${button("cancel","Back to my order","primary wide")}${button("skip","Reveal prices anyway","quiet wide")}`);
   }
   if(op==="fast"||op==="skip"){send("close");send("reveal");return}
   if(["next","pause","resume","reveal","bulletin"].includes(op))return send(op);
  }catch(err){notify(err.message)}
});
try {
 const saved=JSON.parse(sessionStorage.getItem(key));
 if(saved?.id&&JSON.stringify(saved.deck)===JSON.stringify(deck)){state=saved;sync()}
}catch{persist=false}
setInterval(tick,250);
