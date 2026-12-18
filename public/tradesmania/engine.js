// Shared arithmetic. In a hosted match only the server writes authoritative state.
export const zeros=()=>Array(6).fill(0);
export const total=(shares,prices)=>shares.reduce((n,x,i)=>n+x*prices[i],0);
export const remaining=(s,now)=>s.phase==="paused"?s.left:Math.max(0,s.deadline-now);
export function check(ok,message){if(!ok) throw Error(message)}
export function validateDeck(d){
 check(Array.isArray(d)&&d.length===3,"Choose a Tradesmania deck with practice and two rounds.");
 d.forEach((round,r)=>{
  check(Array.isArray(round)&&round.length===(r?6:2),"Use two practice events and six events per round.");
  check(round.filter(c=>c.quiz).length===(r?3:0),"Three challenges are required on each scored day.");
  round.forEach((c,i)=>{
   check([c.title,c.news,c.why,c.update].every(x=>typeof x==="string"&&x.length<600)&&c.title.trim()&&c.news.trim()&&c.why.trim()&&(r===2?i===0||!!c.update.trim():!c.update.trim()),"Check the text, explanation and second bulletin.");
   check(Array.isArray(c.moves)&&c.moves.length===6&&c.moves.every(x=>Number.isInteger(x)&&x%3===0&&Math.abs(x)<=(r===2?9:6)),"Use six price changes in steps of three.");
   if(c.quiz)check(Array.isArray(c.quiz)&&c.quiz.length===3&&typeof c.quiz[0]==="string"&&Array.isArray(c.quiz[1])&&c.quiz[1].length===3&&c.quiz[1].every(x=>typeof x==="string"&&x.trim())&&[0,1,2].includes(c.quiz[2]),"Check the challenge and its three choices.");
  });
 });
 return d;
}
export function preview(t,h,p){
 check(Array.isArray(h)&&h.length===6&&h.every(x=>Number.isInteger(x)&&x>=0&&x<=40),"Keep between 0 and 40 whole shares of each company.");
 const changes=h.map((x,i)=>x-t.h[i]);
 const cash=t.cash-total(changes,p);
 check(cash>=0,"You need "+(-cash)+" more credits. Reduce a purchase or sell shares.");
 return {cash,changes};
}
export function rank(s){
 const rows=s.teams.map(t=>{
  const value=t.cash+total(t.h,s.prices), bonus=t.bonus+t.priorBonus;
  return {id:t.id,name:t.name,value,first:t.first,bonus,score:value+t.first+bonus,low:s.round===2?Math.min(t.first,value):value};
 });
 const cmp=(a,b)=>b.score-a.score||b.bonus-a.bonus||b.low-a.low;
 rows.sort(cmp);
 rows.forEach((t,i)=>{t.rank=i&&cmp(t,rows[i-1])===0?rows[i-1].rank:i+1});
 return rows;
}
export function create(deck,names,round=0,now=Date.now(),seconds=360){
 validateDeck(deck);
 check(names.length>0&&names.length<=150&&new Set(names.map(t=>t.id)).size===names.length,"Choose 1 to 150 different teams.");
 check([0,1,2].includes(round)&&[30,60,120,360].includes(seconds),"Invalid session settings.");
 const s={id:crypto.randomUUID(),version:1,deck,round,turn:0,seconds,prices:zeros().fill(100),history:[],audit:[],teams:names.map(({id,name,bot,plays})=>({id,name,bot:!!bot,...(bot&&plays?{plays}:{}),h:zeros(),cash:10000,bonus:0,first:0,priorBonus:0,ledger:[],order:null}))};
 begin(s,now);
 s.audit.push({time:now,action:"Start",round,turn:0});
 return s;
}
function begin(s,now){
 s.phase=s.round===2&&s.deck[2][s.turn].update.trim()?"brief":"open";
 s.deadline=s.phase==="open"?now+s.seconds*1000:0;
 s.left=0;
}
export function submit(s,t,cmd,now){
 check(s.phase==="open"&&now<s.deadline,"Trading is closed. Your last saved order stands.");
 check(t&&cmd.session===s.id&&s.version===cmd.version,"Market changed. Refresh the page.");
 const card=s.deck[s.round][s.turn];
 const prev=t.order;
 if(prev&&cmd.ref===prev.ref)return prev;
 check(cmd.previous===(prev?.ref||""),"Another order was saved. Refresh and review it.");
 check(typeof cmd.ref==="string"&&/^[a-f0-9-]{36}$/.test(cmd.ref),"Invalid order reference.");
 check(cmd.answer===null||(!!card.quiz&&[0,1,2].includes(cmd.answer)),"Choose an available answer.");
 preview(t,cmd.h,s.prices);
 return t.order={ref:cmd.ref,h:[...cmd.h],answer:cmd.answer,time:now};
}
function auto(s,t,i){
 const strategy=t.plays?.[s.round]?.[s.turn];
 if(strategy){
  let cash=t.cash+total(t.h,s.prices);
  const h=zeros();
  for(const j of strategy.choices){
   h[j]=Math.min(strategy.size,Math.floor(cash/s.prices[j]));
   cash-=h[j]*s.prices[j];
  }
  return {ref:crypto.randomUUID(),h,answer:strategy.answer,time:s.deadline-1};
 }
 const h=t.h.slice(),j=(i*3+s.turn)%6;
 h[j]=s.turn&&h[j]?0:10+i%4*5;
 if(s.turn)h[(j+3)%6]=0;
 try{preview(t,h,s.prices)}catch{return null}
 return {ref:crypto.randomUUID(),h,answer:s.deck[s.round][s.turn].quiz?i%3:null,time:s.deadline-1};
}
export function control(s,cmd,now){
 check(cmd.session===s.id&&cmd.version===s.version,"The market changed. Refresh before continuing.");
 const card=s.deck[s.round][s.turn];
 const act=cmd.action;
 const log={time:now,action:act,round:s.round,turn:s.turn};
 if(act==="pause"&&s.phase==="open"&&now<s.deadline){
  s.left=remaining(s,now);s.phase="paused";
 }else if(act==="resume"&&s.phase==="paused"){
  s.deadline=now+s.left;s.phase="open";
 }else if(act==="bulletin"&&s.phase==="brief"){
  s.deadline=now+s.seconds*1000;s.phase="open";
 }else if(act==="close"&&s.phase==="open"){
  s.phase="locked";s.deadline=Math.min(s.deadline,now);
 }else if(act==="reveal"&&(s.phase==="locked"||(s.phase==="open"&&now>=s.deadline))){
  const prices=s.prices.map((p,i)=>p+card.moves[i]);
  s.teams.forEach((t,i)=>{
   const o=t.order||(t.bot?auto(s,t,i):null);
   const h=o?.h||t.h, {cash,changes}=preview(t,h,s.prices);
   const gain=card.quiz&&o?.answer===card.quiz[2]?100:0;
   const value=cash+total(h,prices);
   t.ledger.push({round:s.round,turn:s.turn,ref:o?.ref||"",time:o?.time||null,answer:o?.answer??null,changes,cash,h,prices:s.prices,after:prices,gain,value});
   Object.assign(t,{cash,h,bonus:t.bonus+gain,order:null});
  });
  s.prices=prices;s.phase="result";
  s.history.push({round:s.round,turn:s.turn,prices,...card});
 }else if(act==="next"&&s.phase==="result"){
  if(s.turn+1<s.deck[s.round].length){s.turn++;begin(s,now)}
  else if(s.round<2){
   s.teams.forEach(t=>Object.assign(t,{first:s.round?t.cash+total(t.h,s.prices):0,priorBonus:s.round?t.bonus:0,bonus:0,h:zeros(),cash:10000,order:null}));
   s.round++;s.turn=0;s.prices=zeros().fill(100);begin(s,now);
  }else s.phase="final";
 }else throw Error("This control is unavailable in the current phase.");
 s.version++;s.audit.push(log);
 return s;
}
export function project(s,actor,now){
 const {id,version,round,turn,seconds,prices,history,phase,deadline,left}=s;
 const finished=phase==="result"||phase==="final";
 const c=s.deck[round][turn];
 const card={title:c.title,news:c.news,update:phase==="brief"?"":c.update,quiz:phase==="brief"?null:c.quiz?.slice(0,2)};
 if(finished)Object.assign(card,c);
 const host=actor==="host";
 const me=s.teams.find(t=>t.id===actor);
 check(me||host||actor==="screen","No access to this session.");
 return {id,version,round,turn,seconds,prices,history,phase,deadline,left,card,now,
 board:round===2&&turn===5&&phase!=="final"&&!host?[]:rank(s),
 me:me||undefined,teams:host?s.teams:undefined,audit:host?s.audit:undefined};
}
