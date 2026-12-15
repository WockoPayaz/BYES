// Public training stories. The live game takes a separate organizer-supplied deck.
export const companies = [
 ["Apple","APL","Phones & devices","Earns when phones ship. A launch delay can send customers to Samsung.","#262c39"],
 ["Samsung","SAM","Phones & chips","Sells phones and makes chips. A busy factory can run out of space for new orders.","#3651c4"],
 ["Toyota","TYT","Vehicles","Needs chips and parts to finish cars. A signed order helps only if cars can ship.","#c8453e"],
 ["Amazon","AMZ","Online retail","Earns on completed orders. Cancelled orders and high delivery costs hurt.","#b46614"],
 ["DHL","DHL","Freight","Earns on delivered parcels. Fuel, route closures and spare capacity matter.","#c32d26"],
 ["Nike","NKE","Sportswear","Needs shoes in stock when customers want them. Returns eat into sales.","#167763"]
];
const card=(title,news,moves,why,update="",quiz=null)=>({title,news,moves,why,update,quiz});
export const rehearsal=[
 [
 card("The stadium sells out","Fans order thousands of Nike shirts through Amazon. Both companies have enough stock. Which businesses will make more sales?",[0,0,0,3,0,6],"Nike sold the shirts. Amazon earned a fee on each order. The stadium arranged its own pickup."),
 card("Rain stops play","The final is postponed. Fans return shirts to Nike. A new sponsor pays DHL to handle every return.",[0,0,0,-3,6,-6],"Nike refunds customers and Amazon loses sales fees. DHL earns money for moving the returns.")
 ],
 [
 card("A launch on hold","Apple delays its new phone by a month. Shops say customers who need a phone today are choosing Samsung instead.",[-6,6,0,0,0,0],"Apple lost this month’s sales. Samsung had phones available immediately."),
 card("One million parcels","Amazon sells a record number of household items. DHL signs a contract to deliver the extra parcels at a profit.",[0,0,0,6,3,0],"Amazon earns on sales and DHL gains a new delivery contract.","",["Which fact matters most to DHL?",["The colour of the boxes","The profitable delivery contract","The time shops open"],1]),
 card("A factory runs short","A Malaysian plant stops shipping parts to Toyota. Finished vehicles cannot leave the factory until those parts arrive.",[0,0,-6,0,0,0],"Toyota has buyers waiting, but cannot complete the vehicles."),
 card("A running craze","A televised marathon sends shoppers to Nike stores. Nike orders extra same-day deliveries from DHL.",[0,0,0,0,3,6],"Nike sells more shoes. DHL earns extra delivery fees.","",["What could stop Nike benefiting from the rush?",["Having too few shoes in stock","Extra opening hours","Cheaper shipping"],0]),
 card("A second supplier","Toyota secures the missing parts. Its factory ships delayed cars and places a new chip order with Samsung.",[0,3,6,0,0,0],"Toyota can deliver again. Samsung wins an extra order."),
 card("The repair weekend","Apple fills its backlog of phone orders. A separate checkout fault at Amazon forces the store to cancel a weekend sale.",[6,0,0,-6,0,0],"Apple earns on completed orders. Amazon loses the planned sales.","",["What is the strongest evidence of Apple’s recovery?",["A rumour","An ad","Completed shipments"],2])
 ],
 [
 card("A city wants electric cars","A city announces a major electric vehicle order. Toyota is the only bidder.",[0,6,3,0,0,0],"Toyota wins a small trial. Samsung secures the much larger charging contract.","The city orders just 40 trial cars but awards Samsung a major contract for charging equipment.",["Which order is confirmed at full scale?",["Toyota cars","Samsung equipment","Neither"],1]),
 card("The cost of fuel","Fuel prices rise sharply. Amazon and DHL both operate large delivery networks.",[0,0,0,3,-9,0],"DHL must absorb higher costs. Amazon wins extra orders while using its fixed-rate contract.","Amazon has locked in low delivery rates and wins extra orders. DHL has fixed what it charges customers but must pay more for fuel."),
 card("A festival of sport","Nike announces a major tournament sponsorship. Thousands of visitors need shoes.",[0,0,0,6,0,-6],"Nike misses the sales window. Amazon has other brands ready to sell.","Nike’s shipment is late. Fans are buying rival shoes already in Amazon warehouses.",["Which fact changed the picture for Nike?",["The tournament date is public","The size of the crowd","The stock will arrive too late"],2]),
 card("A race for chips","Apple and Toyota request new chips. Samsung offers to supply both.",[6,3,-6,0,0,0],"Apple gets the chips and Samsung makes a sale. Toyota must stop a production line.","Samsung has capacity for only one extra order. Apple signs first and Toyota pauses a production line."),
 card("The long route home","A storm closes the main cargo hub. DHL has no flights on that route.",[0,0,0,0,9,3],"DHL wins profitable emergency work. Nike’s new stock arrives just in time.","DHL opens a profitable backup route. Nike pays to get its delayed stock to shops before the final.",["What makes this route useful to Nike?",["The shoes arrive before the final","The route is longer","The storm has a name"],0]),
 card("The last big order","A school network announces a tablet deal. Samsung was expected to win.",[9,-6,3,0,0,0],"Apple wins the signed order. Samsung loses the sale. Toyota receives the chips it needed.","The signed contract goes to Apple. Samsung loses the order but frees enough chip capacity to restart Toyota’s paused line.")
 ]
];
