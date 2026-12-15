import {create, submit, control, project, check} from "./trademania.mjs";

// The store resolves identity from a verified session independently of the request.
export async function match(store,cmd){
 const actor=store.actor;
 check(["team","screen","host"].includes(cmd.role),"Choose a view.");
 check(actor==="host"||cmd.role==="team","Staff only.");
 const who=cmd.role==="screen"?"screen":actor;
 check(actor!=="host"||cmd.role!=="team","Use the control room.");
 const snap=await store.read();
 const s=snap.state;
 if(cmd.action==="start"){
  check(who==="host"&&(!s||s.phase==="final"||s.round===0),"Finish the current scored session first.");
  check(!s||s.id===cmd.session&&s.version===cmd.version,"Session changed.");
  check([0,1].includes(cmd.round),"Start with practice or Day 1.");
  const teams=await store.roster();
  const fresh=create(cmd.deck,teams,cmd.round,snap.now,cmd.seconds);
  await store.commit(s,fresh,snap.serial);
  return project(fresh,who,snap.now);
 }
 if(!s)return {empty:true};
 const me=s.teams.find(t=>t.id===actor);
 if(cmd.action==="submit"){
  check(who!=="host"&&who!=="screen"&&me,"Team only.");
  const prior=me.order?.ref;
  const order=submit(s,me,cmd,snap.now);
  if(order.ref!==prior)await store.save(cmd,order);
 }else if(cmd.action!=="read"){
  check(who==="host","Staff only.");
  const old={id:s.id,version:s.version};
  control(s,cmd,snap.now);
  await store.commit(old,s,snap.serial);
 }
 return project(s,who,snap.now);
}
