// Fictional training market. The organizer supplies a different, private deck for scored play.
export const companies = [
 ["Apple","APL","Phones & watches","Sells devices. It can lose customers if a rival has stock and it cannot ship.","#262c39"],
 ["Samsung","SAM","Devices & chips","Sells finished devices and parts. A large chip order can leave fewer chips for its own products.","#3651c4"],
 ["Toyota","TYT","Cars & vans","Sells and rents vehicles. Check whether it can deliver in time to get paid.","#c8453e"],
 ["Amazon","AMZ","Online shopping","Earns on completed orders. It can also pay for shipping, refunds and discounts.","#b46614"],
 ["DHL","DHL","Delivery","Gets paid for trips or boxes. Check who pays for fuel, delays and returns.","#c32d26"],
 ["Nike","NKE","Sportswear","Sells shoes and clothing. A refund or free replacement can wipe out a sale.","#167763"]
];
const card=(title,news,moves,why,update="",quiz=null)=>({title,news,moves,why,update,quiz});
export const rehearsal=[
 [
 card("The stadium sells out","Fans order Nike shirts through Amazon. Nike makes money on each shirt and Amazon earns a smaller sales fee. The stadium collects the boxes.",[0,0,0,3,0,6],"Nike sold the shirts and Amazon earned a fee on each sale. The stadium collected the boxes itself."),
 card("Rain stops play","The final is cancelled. Nike refunds the shirts, Amazon gives back its fees and a sponsor pays DHL to collect the returns.",[0,0,0,-3,6,-6],"Nike and Amazon give money back. DHL gets a new paid job collecting the shirts.")
 ],
 [
 card("The first 10,000 runners","A night race buys 10,000 pairs of Nike shoes through Amazon. Nike earns a big profit. Amazon earns a smaller fee. No other company is involved.",[0,0,0,3,0,6],"Nike made money on every pair. Amazon earned a smaller fee for selling them. The other four prices stayed the same."),
 card("A second starting line","The race adds a second city. Nike sells another batch through Amazon. Amazon promises free delivery. It earns 2 credits per box and pays DHL 5. DHL can deliver each box for 3.",[0,0,0,-6,6,3],"Amazon loses 3 per extra box. DHL keeps 2 after costs. Nike sells more shoes without paying for delivery.","",["Which change would stop Amazon losing money on each extra box?",["DHL cuts its own costs to 2","The race pays Amazon 3 per box","Nike makes twice as many shoes"],1]),
 card("The van shortage","DHL needs more vans to reach the second city. Toyota can supply them today using chips from Samsung. DHL saves more on overtime than it spends on the vans. Amazon keeps the same delivery deal.",[0,3,6,0,3,0],"Toyota gets a full fleet order. Samsung earns on the chips. DHL saves money on its routes. Amazon’s bill per box has not changed."),
 card("The watch swap","Samsung used its spare chips in Toyota’s vans. It now misses a large race-watch order. Apple fills that order through Amazon. The race pays for shipping this time, and DHL gets a small delivery fee.",[6,-6,0,3,3,0],"Apple replaces Samsung. Amazon keeps its sales fee because the race covers delivery. DHL earns on the extra boxes.","",["Why can Amazon earn on these watches after losing on the second batch of shoes?",["Apple charges more per watch","DHL already owns the vans","The race covers delivery this time"],2]),
 card("Wrong sizes, full vans","Many shoes in the second city are the wrong size. Nike pays for free replacements and both DHL trips. Amazon keeps its original fee. DHL rents more vans from Toyota. Those vans come with fuel included, and fuel now costs Toyota more than the rent.",[0,0,-3,0,6,-6],"Nike pays twice for transport but gets no second sale. DHL earns on both trips. Toyota loses on the fuel it promised to include."),
 card("The race ends online","The race covers Toyota’s extra fuel bill and extends the van rental at a profit. Runners buy Nike finishers’ shirts and newly restocked Samsung watches through Amazon. Samsung takes sales from Apple. Runners pick up their purchases at the finish line.",[-6,6,3,3,0,6],"Samsung wins back watch buyers. Nike sells shirts, Amazon earns fees and Toyota gets a profitable extension. Pickup leaves DHL with no extra trips.","",["Which company earns from both kinds of merchandise without making either product?",["Amazon","DHL","Toyota"],0])
 ],
 [
 card("The island route","DHL buys 100 vans from Toyota for a new island route. Toyota earns a profit on the sale. DHL saves money by ending expensive rentals. Both benefit. The other four companies are unchanged.",[0,0,6,0,6,0],"Toyota earns on the vans. DHL cuts its costs. Both gain immediately."),
 card("A ferry full of phones","The new vans bring Apple and Samsung phones to the ferry. Amazon earns a fee only on orders that arrive this week.",[9,-6,0,3,-3,0],"Apple wins extra orders and Samsung loses buyers. Amazon earns on the completed sales. DHL pays to store the delayed boxes.","The ferry has room for one brand. Apple booked first. Samsung buyers switch to Apple on Amazon. DHL must store the stranded Samsung boxes at its own cost.",["Which extra cost falls on the company moving the boxes?",["Holding the delayed stock","Making the phones","Refunding Samsung’s factory costs"],0]),
 card("A way around the queue","Nike needs to get shoes to the island. It offers to share a second ferry with Samsung. Amazon lists both products.",[-6,9,0,3,6,3],"Samsung clears its backlog and wins customers back from Apple. Nike reaches new buyers. Amazon earns sales fees and DHL earns a rush fee while ending storage costs.","Nike and Samsung split the fare and both sell at a profit. Phone buyers switch back from Apple. DHL clears its storage bill and earns a rush fee on both loads."),
 card("The flooded road","Water blocks the road from the dock. DHL’s vans cannot reach the shops. Amazon customers can cancel anything that arrives late.",[0,0,6,3,-9,-6],"Toyota earns on emergency rentals. Amazon keeps fees on the phones. Nike pays for missed shoe deliveries. DHL’s rental bill outweighs what it earns.","Toyota rents high-clearance vans to DHL. DHL pays 8 credits to earn 5 per trip. The phones get through and Amazon keeps its fee. The shoe boxes miss the deadline and Nike must pay a penalty.",["If twice as many trips run at those same prices, what happens to DHL?",["It breaks even","Its loss doubles","It makes twice the profit"],1]),
 card("Who pays for the rescue?","The road reopens. Nike wants to sell the late shoes at a discount. Amazon wants shoppers back. Toyota expects to keep renting its emergency vans.",[0,0,-6,-6,3,9],"Nike sells the delayed stock at full income. Amazon pays more than it earns. DHL picks up extra work and Toyota loses expected rental income.","Amazon funds the entire discount of 7 per pair and earns only 3 in fees. Nike receives its full price and sells out. DHL makes a small profit delivering the shoes and returns the rented vans early."),
 card("The last sailing","A final ferry can take one shipment. Apple and Samsung both want space for phones. The island also wants to buy Toyota’s emergency vans, which need Samsung chips.",[9,3,6,3,-6,0],"Apple wins the phone sale. Samsung still earns more from Toyota’s chips than it loses on phones. Toyota sells the vans. Amazon keeps its fee while DHL pays for the lost booking.","Apple secures the ferry and sells through Amazon. Samsung loses 4 credits on phones but earns 7 supplying the Toyota order. Toyota delivers the vans. DHL must refund Samsung for the cancelled phone shipment.",["Why can Samsung benefit even after Apple wins the ferry space?",["DHL sells more phones","The ferry carries both brands","The chip order earns more than the phone loss"],2])
 ]
];

// These suggested picks belong to the public exercise only. Opponents never inspect price moves.
const ideas=[
 [[5,3],[4]],
 [[5,3],[4,5],[2,1,4],[0,3,4],[4],[5,1,3,2]],
 [[2,4],[0,3],[1,4,5,3],[2,3],[5,4],[0,2,1,3]]
];
export function trainingRoster(deck,teams){
 const training=JSON.stringify(deck)===JSON.stringify(rehearsal);
 let k=0;
 return teams.map(team=>{
  if(!team.bot||!training)return team;
  const i=k++,size=[35,30,40,25,40,20][i%6];
  const answers=["120012","110112","020012","121200","220110","102012"][i%6];
  // Different readers favour the main firm, suppliers, or a spread of names.
  const plays=ideas.map((round,r)=>round.map((picks,j)=>{
   const choices=picks.slice();
   if(i%3===1)choices.reverse();
   if(i%3===2)choices.splice(1);
   if(i%6===0&&j%2)choices.splice(2);
   const quiz=r>0&&j%2===1;
   return {choices,size,answer:quiz?Number(answers[(r-1)*3+(j-1)/2]):null};
  }));
  return {...team,plays};
 });
}
