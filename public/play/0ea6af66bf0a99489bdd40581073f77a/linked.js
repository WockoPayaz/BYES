// The two runs change *only* the early terms of the deals and their consequences.
// Keep the old JSON shape so the same decks also import in the V3 organizer.
import {rehearsal,trainingRoster} from "./rehearsal.js";
const card=(title,news,moves,why,update="",quiz=null)=>({title,news,moves,why,update,quiz});
function linked(b){
 const pays=b?"Amazon":"Nike",keeps=b?"Nike":"Amazon";
 const scan=b?"Samsung":"Apple",tap=b?"Apple":"Samsung";
 const fuel=b?"DHL":"Toyota",fixed=b?"Toyota":"DHL";
 const express=b?"Apple":"Nike",later=b?"Nike":"Apple";
 return [rehearsal[0],[
  card("The sneaker fair","A sneaker fair sells 10,000 pairs of Nike shoes through Amazon. Nike earns a big profit and Amazon keeps a smaller sales fee. No other company is involved.",
   [0,0,0,3,0,6],"Nike earns on the shoes. Amazon earns on the orders. Both gain, and the other four prices stay flat."),
  card("Free size swaps","For every new pair sold, Nike and Amazon each earn 2 credits. For the rest of the fair, "+pays+" alone pays DHL 5 credits for each size swap. Today’s batch sells out and every pair fits.",
   [0,0,0,3,0,3],"Both keep their full 2 credits on each sale today. "+pays+" will only pay DHL if someone swaps a pair.","",
   ["When does DHL earn its first swap fee?",["When the next order is placed","When a customer exchanges a pair","When a pair sells out"],1]),
  card("The labels are backwards","The next batch sells out on the same terms. Every box has the wrong size inside. Each buyer swaps once and keeps the replacement. DHL makes a profit on every swap and rents extra vans from Toyota.",
   b?[0,0,3,-6,6,3]:[0,0,3,3,6,-6],
   "Under the deal in Event 2, "+pays+" earns 2 but pays 5 per pair. "+keeps+" keeps its 2. DHL gets the extra work and Toyota earns rent."),
  card("Two ways to check your size","The fair opens two fitting lanes. "+scan+" runs Scan and "+tap+" runs Tap. Both earn the same fee per fitting and get equal traffic today. Swaps drop to zero. DHL returns Toyota’s extra vans.",
   b?[3,3,-3,6,-3,0]:[3,3,-3,0,-3,6],
   pays+" stops paying the swap fees. "+keeps+" was already keeping its 2. Both fitting companies earn fees. DHL loses trips and Toyota loses rental income.","",
   ["Whose bill for size swaps just disappeared?",["Nike","DHL","Amazon"],b?2:0]),
  card("One lane goes dark","The Scan cameras stop working. Everyone moves to Tap. Each operator still earns only per completed fitting. Amazon makes a small extra fee by booking Tap appointments. No extra shoes are sold.",
   b?[6,-6,0,3,0,0]:[-6,6,0,3,0,0],
   "Event 4 put "+tap+" on Tap. It now earns both lanes’ traffic. "+scan+" loses its fitting fees. Amazon earns on bookings."),
  card("The last delivery","Scan is fixed. Tap goes offline and all paid fittings move to Scan. Separately, a new online batch sells out under the original size-swap deal. Every online pair is exchanged once. DHL earns on the swaps using its own vans.",
   b?[-6,6,0,-6,6,3]:[6,-6,0,3,6,-6],
   scan+" has all the fitting income. "+tap+" loses it. The original deal leaves "+pays+" paying 5 after earning 2, while "+keeps+" keeps its 2. DHL gains. Toyota gets no rental.","",
   ["Who earns the fitting fees and who pays for the swaps?",["Apple earns, Nike pays","Samsung earns, Amazon pays","DHL earns, Toyota pays"],b?1:0])
 ],[
  card("The concert convoy","DHL buys a fleet of Toyota vans for a concert tour. Toyota makes a profit on the sale. DHL immediately saves money by ending expensive rentals. Both gain. The other four companies are unchanged.",
   [0,0,6,0,6,0],"Toyota gains from the sale and DHL saves on rent. Both benefit."),
  card("The tour signs a fuel deal","The tour wants one steady price for moving stage equipment. Toyota offers to supply the fuel for DHL’s new vans.",
   [0,0,3,0,3,0],"Both companies gain work. If fuel costs change later, "+fuel+" takes the loss or keeps the saving. "+fixed+" has a fixed profit per trip.",
   "Both win profitable contracts. For the whole tour, "+fuel+" covers every rise in fuel costs and keeps every saving. "+fixed+" always earns the same profit per trip. Fuel prices stay flat today.",
   ["If the fuel price moves, what else matters to the company with a fixed profit per trip?",["The number of trips","Which driver fills the tank","The time the fuel price changes"],0]),
  card("A detour in the mountains","A tunnel closes before the next concert. The convoy has the same number of trips booked as yesterday.",
   b?[0,0,0,3,-9,6]:[0,0,-9,3,0,6],
   fuel+" takes the extra fuel cost under Event 2. "+fixed+" keeps the same income because trip count is unchanged. Nike sells extra shirts and Amazon earns a fee.",
   "Each trip now burns twice as much fuel. The tour’s original deal still applies. Fans waiting for the convoy buy extra Nike shirts through Amazon at full price."),
  card("One priority pass","The tunnel reopens. Apple and Nike also book space on the tour’s cargo plane. One brand gets priority for the rest of the tour.",
   b?[3,0,0,0,6,3]:[3,0,6,0,0,3],
   fuel+" keeps the new fuel savings. Both brands deliver and earn equal fees today. "+express+" gets first choice only if the plane runs short of space.",
   "Fuel costs fall below their original level. Trip count stays the same. "+express+" gets the priority pass. Today there is room for both brands, and both make equally profitable deliveries.",
   ["Who benefits directly from the drop in fuel costs?",["Amazon","Toyota","DHL"],b?2:1]),
  card("Half a plane","The next venue needs Apple watches and Nike shirts before the doors open. Both brands have enough stock. Amazon collects a fee on each order it completes.",
   b?[9,0,0,-3,0,-6]:[-6,0,0,-3,0,9],
   express+" has the pass from Event 4 and earns the rush bonus. "+later+" misses the deadline. Amazon loses half of its expected fees.",
   "The plane loses half its cargo space. Only the brand with the priority pass flies. It earns a rush bonus. The other order is cancelled and Amazon loses the fee on it."),
  card("The encore","The crowd demands an extra concert. Both brands need the plane again. Samsung offers to sell screens for a second stage.",
   b?[9,6,0,-3,-6,-6]:[-6,6,-6,-3,0,9],
   express+" keeps priority. "+later+" misses another sale and Amazon loses its fee. Samsung sells screens. "+fuel+" covers the fuel increase, while "+fixed+" keeps the same profit.",
   "Only the priority shipment fits again. The other sale and its Amazon fee are lost. Samsung wins the screen deal. Fuel costs jump on the same number of trips. Both earlier agreements still apply.",
   ["Which pair loses income because of the flight and fuel deals respectively?",["Nike and DHL","Apple and Toyota","Samsung and Amazon"],b?0:1])
 ]];
}
export const decks={a:linked(false),b:linked(true),classic:rehearsal};
export const deckID=deck=>Object.keys(decks).find(k=>JSON.stringify(decks[k])===JSON.stringify(deck))||"custom";
export const deckTitle={a:"Linked stories A",b:"Linked stories B",classic:"Original V3",custom:"Imported deck"};
export function players(deck,names){
 const id=deckID(deck);
 if(id!=="a"&&id!=="b")return trainingRoster(deck,names);
 const b=id==="b";
 // Fixed training strategies, based on the public stories, never on future prices.
 const views=[[[5,3],[4]],
 [[5,3],[5,3],[4,b?5:3,2],[b?3:5,0,1],[b?0:1,3],[b?1:0,4,b?5:3]],
 [[2,4],[4,2],[5,3],[b?4:2,0,5],[b?0:5],[b?0:5,1]]];
 const guesses=b?["120020","120110","121020","000111","220010","100012"]:["100011","101010","100002","201011","020012","110002"];
 let n=0;
 return names.map(t=>{
  if(!t.bot)return t;
  const i=(n++)%6;
  const plays=views.map((round,r)=>round.map((p,j)=>{
   const choices=p.slice();
   if(i%3===1)choices.reverse();
   if(i%3===2)choices.splice(1);
   if(i===0&&j%2)choices.splice(2);
   return {choices,size:[35,30,40,25,40,20][i],answer:r&&j%2?Number(guesses[i][(r-1)*3+(j-1)/2]):null};
  }));
  return {...t,plays};
 });
}
