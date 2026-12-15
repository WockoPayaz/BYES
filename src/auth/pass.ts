import {PDFDocument,PageSizes} from "pdf-lib";
import QRCode from "qrcode";
import {client} from "./config";
import {price,summit} from "../event";

export type Pass = {observer?:boolean;team:string;registration:string;fee:number;confirmed:string;token:string;members:{name:string;leader:boolean}[]};

export async function renderPass(d:Pass){
 const pdf=await PDFDocument.create();
 const page=pdf.addPage(PageSizes.A4);
 const [w,h]=PageSizes.A4;
 const sheet=document.createElement("canvas");
 sheet.width=Math.round(w*3);sheet.height=Math.round(h*3);
 const c=sheet.getContext("2d")!;
 c.scale(3,3);
 const ink="#152731",paper="#f9f5ed",copper="#e4bb92",red="#a62f25";
 const logo=new Image();logo.src="/brand/byes-cream.png";
 const sans='"DM Sans Variable", sans-serif', serif='"Instrument Serif", serif', mono='"IBM Plex Mono", monospace';
 await Promise.all([logo.decode(),... [sans,serif,mono].map(f=>document.fonts.load("16px "+f))]);
 function rect(x:number,y:number,width:number,height:number,color:string){c.fillStyle=color;c.fillRect(x,y,width,height)}
 function line(text:string,x:number,y:number,size:number,font=sans,color=ink,limit=511){
  c.fillStyle=color;c.font=size+"px "+font;c.fillText(text,x,y,limit);
 }
 // Wrap by measured glyph width, including unbroken names and non-Latin scripts.
 function name(text:string,x:number,y:number,width:number,size:number){
  const chars=Array.from(text.trim().replace(/\s+/g," "));
  c.font=size+"px "+sans;
  if(c.measureText(chars.join("")).width<=width){line(chars.join(""),x,y,size,sans,ink,width);return}
  let mid=Math.floor(chars.length/2);
  const space=chars.lastIndexOf(" ",mid);
  if(space>mid*.78)mid=space;
  const parts=[chars.slice(0,mid).join(""),chars.slice(mid).join("").trim()];
  const fit=Math.min(size,Math.max(10,width*size/Math.max(...parts.map(p=>c.measureText(p).width))));
  parts.forEach((p,i)=>line(p,x,y+(i-.5)*fit*1.15,fit,sans,ink,width));
 }
 rect(0,0,w,h,paper);rect(0,0,w,150,ink);rect(0,150,w,4,red);
 const scale=Math.min(84/logo.width,60/logo.height);
 c.drawImage(logo,40,23,logo.width*scale,logo.height*scale);
 line("BALOCHISTAN YOUTH ENTREPRENEURSHIP SUMMIT",151,52,10,mono,copper);
 line(d.observer?"Solo observer pass":"Official admission pass",40,126,46,serif,paper);
 line("REGISTRATION ID",40,188,10,mono,red);
 line(d.registration,40,216,22,mono);
 line(d.observer?"OBSERVER":"TEAM",40,251,10,mono,red);
 name(d.observer?d.members[0].name:d.team,40,282,350,20);
 const qr=await QRCode.toCanvas(d.token,{margin:4,scale:12,errorCorrectionLevel:"M"});
 c.imageSmoothingEnabled=false;c.drawImage(qr,408,171,145,145);c.imageSmoothingEnabled=true;
 rect(40,329,515,1,ink);
 if(d.observer){
  line("ADMISSION FOR ONE",40,371,11,mono,red);
  line("Balochistan Youth",40,446,46,serif);
  line("Entrepreneurship Summit",40,500,46,serif);
  line("Quetta · "+summit.year,40,551,18);
 } else {
 line("REGISTERED PARTICIPANTS",40,354,10,mono,red);
 d.members.forEach((m,i)=>{
  const y=389+i*45;
  line("0"+(i+1),40,y,11,mono,red);
  name(m.name,71,y,411,15);
  if(m.leader)line("LEADER",504,y,10,mono,red);
  rect(40,y+19,515,.55,"#bcae9b");
 });
 }
 rect(40,612,515,57,ink);
 line("PAYMENT VERIFIED",55,634,10,mono,copper);
 line(price(d.fee),55,657,16,sans,paper);
 line("CONFIRMED · PKT",321,634,10,mono,copper);
 line(new Intl.DateTimeFormat("en-GB",{dateStyle:"long",timeZone:summit.timeZone}).format(new Date(d.confirmed)),321,657,16,sans,paper);
 line(summit.eventDates!,40,713,24,serif);
 if (summit.venue) line(summit.venue,310,713,23,serif,ink,245);
 rect(40,736,515,1,ink);
 line("Present this pass on your phone or in print at the registration desk",40,765,13);
 line(d.observer?"for observer check-in. Keep your QR code private.":"when collecting participant ID cards. Keep your team’s QR code private.",40,785,13);
 rect(0,h-9,w,9,red);
 const image=await pdf.embedJpg(sheet.toDataURL("image/jpeg",.97));
 page.drawImage(image,{x:0,y:0,width:w,height:h});
 pdf.setTitle("BYES · Official admission pass · "+d.registration);
 return new Blob([new Uint8Array(await pdf.save())],{type:"application/pdf"});
}

export async function downloadPass(team:string){
 const {data,error}=await client!.rpc("admission",{operation:"pass",lookup:team});
 if(error||!data)throw Error("Pass unavailable");
 return savePass(data as unknown as Pass);
}

export async function savePass(pass:Pass){
 const link=document.createElement("a");
 link.href=URL.createObjectURL(await renderPass(pass));
 link.download=pass.registration+"-admission.pdf";link.click();
 setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
