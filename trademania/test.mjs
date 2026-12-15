import {create,submit,preview,control,rank,project,remaining,validateDeck} from "../supabase/functions/_shared/trademania.mjs";
import {match} from "../supabase/functions/_shared/match.mjs";
import {rehearsal} from "./rehearsal.mjs";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const deck=process.argv[2]?JSON.parse(readFileSync(process.argv[2],"utf8")):rehearsal;
validateDeck(deck);
const live=Array.from({length:100},(_,i)=>({name:"Test "+i,id:"T"+i}));
const time=1789000000000;
const test=create(deck,live,0,time);
const t=test.teams[0];
for (const h of [[-1,0,0,0,0,0],[41,0,0,0,0,0],[40,40,21,0,0,0],[1.1,0,0,0,0,0],[],["1",0,0,0,0,0]])assert.throws(()=>preview(t,h,test.prices,0));
assert.throws(()=>preview(t,[1,1,1,0,0,0],test.prices,1));
const cmd=(s,action)=>({session:s.id,version:s.version,action});
const o={...cmd(test,"submit"),previous:"",ref:crypto.randomUUID(),answer:null,h:[0,0,0,0,0,10]};
assert.throws(()=>submit(test,t,o,test.deadline));
assert.deepEqual(submit(test,t,o,time),submit(test,t,o,time+1));
assert.throws(()=>submit(test,t,{...o,ref:crypto.randomUUID()},time+1));
submit(test,t,{...o,previous:o.ref,ref:crypto.randomUUID(),h:[0,0,0,0,0,20]},time+2);
control(test,cmd(test,"pause"),time+100);
assert.equal(remaining(test,time+700000),359900);
assert.throws(()=>submit(test,t,o,time+105));
control(test,cmd(test,"resume"),time+200);
assert.equal(test.deadline,time+360100);
assert.throws(()=>control(test,cmd(test,"reveal"),time+210));
const close=cmd(test,"close");
control(test,close,time+300);assert.throws(()=>control(test,close,time+301));
control(test,cmd(test,"reveal"),time+400);
assert.equal(t.cash,8000);assert.equal(t.h[5],20);
assert.equal(t.ledger[0].value,10000+20*deck[0][0].moves[5]);
assert.ok(!("me" in JSON.parse(JSON.stringify(project(test,"screen",time)))));
assert.ok(!JSON.stringify(project(test,"T2",time)).includes(t.ledger[0].ref));
assert.ok(!JSON.stringify(project(test,"T2",time)).includes(deck[1][1].title));
let s=null,serial=0,clock=time;
function store(actor){return {actor,read:async()=>({state:structuredClone(s),serial,now:clock}),roster:async()=>live,
 commit:async(old,fresh,expected)=>{assert.equal(serial,expected);s=fresh;serial++},
 save:async(c,order)=>{const current=s.teams.find(t=>t.id===actor);assert.equal(c.previous,current.order?.ref||"");current.order=order;serial++}}}
const action=(a,extra={})=>match(store("host"),{role:"host",...cmd(s||{},a),...extra});
await action("start",{deck,seconds:360,round:0});
await assert.rejects(match(store("T1"),{role:"host",...cmd(s,"close")}));
await assert.rejects(match(store("T1"),{role:"team",...cmd(s,"reveal")}));
await assert.rejects(match(store("host"),{role:"screen",...cmd(s,"pause")}));
for(let step=0;step<14;step++){
 if(s.round===2){
  const view=project(s,"T1",time);
  assert.equal(view.card.update,"");assert.equal(view.card.quiz,null);await action("bulletin");
 }
 const c=s.deck[s.round][s.turn];
 assert.ok(!JSON.stringify(project(s,"T1",time).card).includes("moves"));
 const bets=live.map(({id},i)=>match(store(id),{role:"team",...cmd(s,"submit"),h:[0,0,0,0,0,i%3?0:10],previous:"",ref:crypto.randomUUID(),answer:c.quiz?c.quiz[2]:null}));
 await Promise.all(bets);
 assert.equal(s.teams.filter(t=>t.order).length,100);
 await action("close");await action("reveal");
 if(step===13)assert.deepEqual(project(s,"screen",clock).board,[]);
 await action("next");
 if(step===1||step===7)assert.ok(s.teams.every(t=>t.cash===10000&&t.bonus===0&&t.h.every(x=>!x)));
}
assert.equal(s.phase,"final");assert.equal(s.teams[0].ledger.length,14);
assert.equal(rank(s).find(r=>r.id==="T1").score,20600);
assert.ok(rank(s).filter(r=>r.score===20600).every(t=>t.rank===rank(s).find(r=>r.id==="T1").rank));
console.log("PASS: order constraints, revision, pause, privacy, 14 events × 100 synthetic teams in memory, six bonuses, ties, reset and results");
