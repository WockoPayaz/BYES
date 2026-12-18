export const companies = [
 ["Apple","APL","Phones & watches","Sells devices. It can lose customers if a rival has stock and it cannot ship.","#262c39"],
 ["Samsung","SAM","Devices & chips","Sells finished devices and parts. A large chip order can leave fewer chips for its own products.","#3651c4"],
 ["Toyota","TYT","Cars & vans","Sells and rents vehicles. Check whether it can deliver in time to get paid.","#c8453e"],
 ["Amazon","AMZ","Online shopping","Earns on completed orders. It can also pay for shipping, refunds and discounts.","#b46614"],
 ["DHL","DHL","Delivery","Gets paid for trips or boxes. Check who pays for fuel, delays and returns.","#c32d26"],
 ["Nike","NKE","Sportswear","Sells shoes and clothing. A refund or free replacement can wipe out a sale.","#167763"]
];
const card=(title,news,moves,why,update="",quiz=null)=>({title,news,moves,why,update,quiz});

// Each list of changes follows the company order above. Only demo stories live here.
const opening = [
 card("A sellout in Quetta", "Quetta’s new cycling festival orders 5,000 jerseys directly from Nike. Nike makes a big profit. None of the other five companies is involved.",
 [0,0,0,0,0,6], "Nike gained 6 credits per share. If you owned 10 shares, you made 60 credits. The other prices stayed the same."),

 card("The fan shop opens", "Fans order extra jerseys from Nike through Amazon. Amazon earns a fee per jersey. DHL earns a profit per box, with one jersey in each box. DHL rents Toyota vans for a single flat fee covering the whole festival.",
 [0,0,3,3,6,6], "Nike sells more jerseys. Amazon earns fees, DHL delivers thousands of boxes and Toyota earns the van rental fee.", "",
 ["If fans buy the same number of jerseys in fewer boxes, whose income falls?",["Amazon’s","DHL’s","Toyota’s"],1]),

 card("One box per club", "Clubs buy exactly as many jerseys as yesterday, at the same prices. This time, ten jerseys share one box. The fan shop keeps yesterday’s payment terms.",
 [0,0,0,0,-6,0], "DHL gets paid for one box instead of ten. Nike and Amazon still earn on every jersey. Toyota’s van fee stays fixed."),

 card("A race against the clock", "The festival rents out Apple and Samsung watches to time riders. Each brand earns a fee only when a rider collects its watch. Both counters rent out 500 watches today. Riders can switch brands for free.",
 [3,3,0,0,0,0], "Both brands earn new fees. A reservation alone earns nothing. The rider has to collect a watch.", "",
 ["What makes a watch company money at this festival?",["A reservation","A faster finish","A rider collecting its watch"],2]),

 card("The queue changes sides", "The same 1,000 riders return. Apple’s counter cannot open. Samsung has enough watches for everyone, and all the riders switch. The rental deal still applies.",
 [-6,6,0,0,0,0], "Apple loses its 500 rentals. Samsung serves all 1,000 riders and doubles its rental income."),

 card("The final sprint", "Apple reopens. Half of yesterday’s riders return to Apple and the rest stay with Samsung. Meanwhile the same number of jerseys sell through the fan shop, but every jersey now ships in its own box again. The original fees still apply.",
 [6,-6,0,0,6,0], "Apple regains half the riders and Samsung loses half. DHL earns more per batch because it handles more boxes. The jersey count and Toyota’s rental fee stay the same.", "",
 ["Which two companies earn more than yesterday?",["Apple and DHL","Samsung and Nike","Amazon and Toyota"],0])
];

const night = [
 card("Lights on the trail", "Quetta adds a night ride. The organizers buy thousands of lights from Samsung and pay Toyota to supply support vans. Both make a profit. The other companies are unaffected.",
 [0,6,6,0,0,0], "Samsung sells the lights and Toyota supplies the vans. Both gain 6 credits per share."),

 card("Who pays for the detour?", "DHL will deliver the lights to checkpoints. Toyota supplies its vans. Both sign profitable contracts. One detail about fuel is still being negotiated.",
 [0,0,3,0,6,0], "DHL earns delivery fees and Toyota earns rental income. Under the new deal, only Toyota’s profit changes when the same trips use more or less fuel.",
 "Toyota agrees to pay the entire fuel bill for the rest of the ride. DHL keeps a fixed profit per trip. Fuel use stays normal today.",
 ["If a trip gets longer, who pays for the extra fuel?",["Toyota","DHL","Samsung"],0]),

 card("The bridge is closed", "The bridge to the last checkpoint closes. DHL can take a longer road or cancel the final delivery. Samsung gets paid for its extra lights only if they arrive by sunset.",
 [0,6,-6,0,0,0], "Toyota pays for twice as much fuel. DHL makes the same number of trips and keeps its fixed profit. Samsung meets the deadline and earns the extra sale.",
 "DHL takes the long road. It makes the usual number of trips but burns twice the fuel. The extra lights arrive ten minutes before sunset."),

 card("A single gold tent", "Apple and Nike open stalls at the finish line. Each pays Amazon the same fee per completed sale. For the rest of the ride, only one stall has a covered space if it rains.",
 [3,0,6,6,0,3], "Both stalls sell and Amazon earns fees from both. Toyota benefits from the shorter route. Nike’s shelter matters only if rain arrives.",
 "Nike gets the covered tent. Tonight stays dry and both stalls sell equally well. The bridge reopens, so fuel use returns to normal on the same number of trips.",
 ["Which business saves money when the bridge reopens?",["DHL","Toyota","Amazon"],1]),

 card("Rain at the finish", "Heavy rain forces the uncovered stall to close. The other stall can stay open. There is no online shop tonight.",
 [-6,0,0,-3,0,6], "Nike’s tent keeps trading. Apple loses all its sales. Amazon gets fees on 700 sales instead of 1,000, so its income falls even though Nike has a good night.",
 "Each stall made 500 sales yesterday. The covered stall makes 700 sales today. The closed stall makes none."),

 card("One more lap", "The rain continues. Only the covered stall can trade. The bridge shuts again and an extra lap needs more Samsung lights. The original fuel and sales deals still apply.",
 [0,6,-9,3,0,6], "Nike sells 200 more items and Amazon earns 200 more fees. Apple remains closed, so it loses no further sales. Samsung earns the extra order. Toyota covers the fuel increase. DHL still makes the same number of trips.",
 "The open stall sells 900 items, up from 700. DHL delivers the extra lights on its usual trips. The longer route triples fuel use.",
 ["Who earns more from the stall and who pays for the extra fuel?",["Apple earns and DHL pays","Amazon earns and DHL pays","Amazon earns and Toyota pays"],2])
];

// The first two slots keep the shared engine’s practice format. The demo starts in Round 1.
export const deck = [opening.slice(0,2).map(c=>({...c,quiz:null})),opening,night];

// Fixed practice opponents follow different approaches to the same public news.
export function roster(){
 const plans = [
  ["Falcons",30,["5","534","53","01","1","04","12","42","1","035","5","513"],"120012"],
  ["Orbits",40,["5","54","5","0","1","0","2","4","4","3","5","5"],"100210"],
  ["Atlas",25,["53","5324","534","01","01","01","12","24","21","213","53","531"],"021112"],
  ["Pioneers",20,["5","45","45","10","10","04","1","24","14","02","53","31"],"020102"],
  ["Mavericks",40,["3","34","54","01","0","41","1","2","1","5","3","13"],"212001"],
  ["Venture",35,["5","35","3","1","1","4","2","4","1","2","5","1"],"110012"],
  ["Summit",20,["5","35","35","01","1","04","12","42","1","23","5","51"],"120212"]
 ];
 return [{id:"T1",name:"Phoenix"},...plans.map(([name,size,picks,answers],i)=>({
  id:"T"+(i+2),name,bot:true,
  plays:deck.map((round,r)=>round.map((c,j)=>({
   choices:[...picks[(Math.max(r,1)-1)*6+j]].map(Number),size,
   answer:c.quiz?Number(answers[(r-1)*3+Math.floor(j/2)]):null
  })))
 }))];
}
