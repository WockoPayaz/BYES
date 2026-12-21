import "@fontsource/barlow-condensed/latin-700.css";
import QRCode from "qrcode";
import { read } from "./adminData";

// Keep the export independent of the current table page and filters.
async function roster(progress) {
  let total, page = 0;
  const teams = new Map(), cards = [];
  do {
    const result = await read("list", {state:"confirmed", sort:"oldest", page:page++});
    if (total === undefined) total = result.total;
    if (total !== result.total || (!result.rows.length && teams.size < total))
      throw Error("The confirmed list changed. Please retry.");
    for (const team of result.rows) {
      if (teams.has(team.id)) throw Error("Team order changed. Please retry.");
      teams.set(team.id, team);
    }
  } while (teams.size < total);
  const current = [...teams.values()].filter(t => t.state === "confirmed" && !t.historical);
  for (let i=0; i<current.length; i+=4) {
    progress("Reading confirmed teams "+(i+1)+"–"+Math.min(i+4,current.length)+" of "+current.length);
    const details = await Promise.all(current.slice(i,i+4).map(t => read("detail",{team:t.id})));
    for (const team of details) {
      if (team.state !== "confirmed" || team.historical || !team.code ||
          !team.members?.length || team.members.length !== team.size)
        throw Error("A confirmed roster changed or is incomplete. Refresh and retry.");
      team.members.forEach((member,index) => {
        const name = member.name?.trim();
        if (!name) throw Error("Missing member name on "+team.code+". Check this team and retry.");
        cards.push({name, team:team.name, school:member.institution?.trim() || "—",
          id:team.code+"-"+String(index+1).padStart(2,"0")});
      });
    }
  }
  return cards;
}

let font;
async function artwork(observer) {
  const image = async src => { const im = new Image(); im.src = src; await im.decode(); return im; };
  font ??= new FontFace("BadgeMontserrat","url(/brand/badge.woff)");
  const [ridge, logo, face] = await Promise.all([
    image("/brand/card-ridge.webp"), image("/brand/byes-cream.png"), font.load(),
    document.fonts.load('700 110px "Barlow Condensed"')
  ]);
  document.fonts.add(face);
  const qr = document.createElement("canvas");
  await QRCode.toCanvas(qr, "https://www.balochistanyes.site", {margin:4,scale:6});
  const canvas = document.createElement("canvas");
  canvas.width=1080; canvas.height=1560;
  const ctx=canvas.getContext("2d",{alpha:false});
  ctx.scale(1.2,1.2);
  const ink="#0d1c34", cream="#fff9ed", copper="#f0b283", rust="#854327";
  const tall='700 SIZEpx "Barlow Condensed"', bold='SIZEpx BadgeMontserrat';
  function box(x,y,w,h,color) {ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
  function label(s,x,y,w,h,type=bold,color=ink,tracking=0) {
    ctx.fillStyle=color;
    ctx.letterSpacing=tracking+"px";
    ctx.font=type.replace("SIZE",h);
    const size=Math.min(h,h*w/Math.max(1,ctx.measureText(s).width));
    ctx.font=type.replace("SIZE",size);
    ctx.fillText(s,x,y,w);
  }
  function person(name) {
    ctx.font=tall.replace("SIZE",110); ctx.letterSpacing="0px";
    const width=s=>ctx.measureText(s).width;
    if(width(name)<=920 || !name.includes(" ")) return label(name,52,797,796,116,tall);
    const words=name.split(/\s+/);
    let best=Infinity, first,last;
    for(let i=1;i<words.length;i++){
      const a=words.slice(0,i).join(" "), b=words.slice(i).join(" ");
      const score=Math.max(width(a),width(b));
      if(score<best){best=score;first=a;last=b}
    }
    label(first,52,716,796,88,tall);label(last,52,807,796,88,tall);
  }
  return async ({name,team,school,id})=>{
    box(0,0,900,1300,cream);
    ctx.drawImage(ridge,0,0,900,450);
    ctx.drawImage(logo,52,95,402,104);
    ["Balochistan Youth","Entrepreneurship","Summit"].forEach((s,i)=>label(s,512,112+i*38,350,27,bold,cream));
    label("QUETTA  /  2026",54,286,530,31,bold,copper,4);
    label("BUITEMS · Takatu Campus",54,339,550,31,bold,cream);
    box(0,450,900,150,observer ? "#89d6c7" : copper);
    label(observer ? "OBSERVER" : "PARTICIPANT",52,565,790,112,tall,ink,4);
    person(name);
    if (observer) {
      box(52,838,796,2,"#bba992");
      label("OBSERVER ID",54,927,790,30,bold,"#176257",4);
      label(id,52,1042,796,78,bold,ink);
      box(0,1120,900,180,ink);
      label("@balochistanyes",54,1197,610,42,bold,"#89d6c7");
      label("www.balochistanyes.site",54,1254,610,35,bold,cream);
    } else {
      for(const y of [838,973]) box(52,y,796,2,"#bba992");
      label("TEAM",54,888,790,26,bold,rust,4);
      label(team,52,952,796,56);
      label("INSTITUTION",54,1021,790,26,bold,rust,4);
      label(school,52,1081,796,45);
      box(0,1120,900,180,ink);
      label("PARTICIPANT ID",54,1181,596,26,bold,copper,4);
      label(id,52,1256,590,55,bold,cream);
    }
    ctx.drawImage(qr,699,1136,148,148);
    const png=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));
    if(!png) throw Error("PNG rendering failed. Retry in Chrome or Edge.");
    return printScale(new Uint8Array(await png.arrayBuffer()));
  };
}

// Store PNGs without recompression. The pHYs chunk sets a 90 × 130 mm print size.
const crcTable=Uint32Array.from({length:256},(_,v)=>{for(let j=0;j<8;j++)v=(v>>>1)^((v&1)?0xedb88320:0);return v})
function crc(bytes){let c=-1;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^-1)>>>0}
function header(...values){let b=new Uint8Array(values.length*2),v=new DataView(b.buffer);values.forEach((n,i)=>v.setUint16(i*2,n,true));return b}
const u32=n=>[n&65535,n>>>16]
function archive(){
 let files=[],directory=[],offset=0,count=0
 return {
 add(name,png){
 let n=new TextEncoder().encode(name),size=png.length,base=[20,2048,0,0,33,...u32(crc(png)),...u32(size),...u32(size),n.length,0]
 let local=header(0x4b50,0x0403,...base)
 directory.push(header(0x4b50,0x0201,20,...base,0,0,0,0,0,...u32(offset)),n)
 files.push(local,n,new Blob([png]));offset+=local.length+n.length+size;count++
 },
 end(){let len=directory.reduce((v,b)=>v+b.length,0);return new Blob([...files,...directory,header(0x4b50,0x0605,0,0,count,count,...u32(len),...u32(offset),0)],{type:'application/zip'})}}
}
function printScale(bytes){
 const v=new DataView(bytes.buffer),parts=[bytes.slice(0,8)]
 for(let i=8;i<bytes.length;){let end=i+12+v.getUint32(i),kind=String.fromCharCode(...bytes.slice(i+4,i+8))
 if(kind!=='pHYs')parts.push(bytes.subarray(i,end))
 if(kind==='IHDR'){let p=new Uint8Array(21),d=new DataView(p.buffer);d.setUint32(0,9);p.set([112,72,89,115],4);d.setUint32(8,12000);d.setUint32(12,12000);p[16]=1;d.setUint32(17,crc(p.subarray(4,17)));parts.push(p)}
 i=end}
 return new Blob(parts,{type:'image/png'})
}

export async function exportFronts(progress, certificates=false) {
  const cards=await roster(progress);
  if (!cards.length) return "No confirmed participants found.";
  return downloadCards(cards,progress,false,certificates);
}

// The pass delivery flag is unrelated to eligibility for a wearable badge.
export async function exportObserverFronts(progress, listPage, certificates=false) {
  const cards=[], seen=new Set();
  let page=0, total;
  do {
    const result=await listPage(page++);
    if(total===undefined) total=result.total;
    if(result.total!==total || (!result.rows.length && seen.size<total))
      throw Error("Observer registrations changed. Please retry.");
    for(const row of result.rows){
      if(!row.code || seen.has(row.code)) throw Error("Check observer IDs and retry.");
      seen.add(row.code);
      if(!row.verified_at) continue;
      const name=row.full_name?.trim();
      if(!name) throw Error("Missing observer name for "+row.code+". Please check the registration.");
      cards.push({id:row.code,name});
    }
    progress("Checked "+seen.size+" of "+total+" observers.");
  } while(seen.size<total);
  if(!cards.length) return "No payment-verified observers found.";
  return downloadCards(cards,progress,true,certificates);
}

async function downloadCards(cards,progress,observer,certificates){
  const paint=certificates ? await certificateArtwork(observer) : await artwork(observer), zip=archive();
  for(const [i,card] of cards.entries()){
    progress((certificates ? "Generating certificate " : "Generating card ")+(i+1)+" of "+cards.length+"…");
    const key=(card.id+"-"+card.name).replace(/[^\p{L}\p{N}\p{M}_-]+/gu,"-").slice(0,120);
    const output=await paint(card);
    if(certificates) zip.add(key+".pdf",output);
    else zip.add(key+".png",new Uint8Array(await output.arrayBuffer()));
  }
  const a=document.createElement("a");
  a.href=URL.createObjectURL(zip.end());
  const role=observer?"Observer":"Participant";
  a.download=certificates ? "BYES-"+role+"-Certificates-"+cards.length+".zip" : (observer ? "BYES-Observer-Fronts-" : "BYES-confirmed-fronts-")+cards.length+".zip";
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),90000);
  if(certificates) return cards.length+" "+role.toLowerCase()+" certificates exported.";
  return cards.length+(observer ? " verified observer fronts exported." : " confirmed participant fronts exported.");
}

// Render at 300 dpi in the browser, including names outside the PDF base fonts.
let certificateFonts;
async function certificateArtwork(observer) {
  certificateFonts ??= Promise.all([
    ["BYESBodoni","bodoni-moda"],["BYESCormorant","cormorant-garamond"]
  ].map(async ([family,file])=>{
    const face=new FontFace(family, 'url("/brand/'+file+'.woff")');
    await face.load();
    document.fonts.add(face);
  })).catch(error=>{certificateFonts=undefined; throw error});
  const sans='"DM Sans Variable", sans-serif';
  const [{ PDFDocument, PageSizes }, [logo, government, smo, bboit, ridge]] = await Promise.all([
    import("pdf-lib"),
    Promise.all(["byes-ink.png","cert-government.svg","cert-smo.png","cert-bboit.png","mountains.webp"].map(async file=>{
      const img=new Image();
      img.src="/brand/"+file;
      await img.decode();
      return img;
    })),
    certificateFonts,
    ...[400,800].map(weight=>document.fonts.load(weight+' 40px "DM Sans Variable"'))
  ]);
  const canvas=document.createElement("canvas");
  canvas.width=3508;
  canvas.height=2480;
  const c=canvas.getContext("2d",{alpha:false});
  c.scale(canvas.width/1060,canvas.height/750);
  c.textAlign="center";
  const ink="#06152b", paper="#fdf7ed", copper="#ae501c";
  function line(value,y,size,font,maxWidth=980,color=ink,spacing=0,weight="") {
    c.font=weight+size+"px "+font;
    c.letterSpacing=spacing+"px";
    const scale=Math.min(1,maxWidth/Math.max(1,c.measureText(value).width));
    c.font=weight+(size*scale)+"px "+font;
    c.fillStyle=color;
    c.fillText(value,530,y,maxWidth);
  }
  function recipient(name) {
    const type="BYESCormorant, serif";
    c.font="100px "+type;
    c.letterSpacing="0px";
    const width=s=>c.measureText(s).width;
    const parts=name.split(/\s+/);
    const size=Math.min(100,93000/Math.max(1,width(name)));
    if(size>=61 || parts.length===1)
      return line(name,410+size*0.35,100,type,930,copper);
    let lines,best=Infinity;
    for(let i=1;i<parts.length;i++) {
      const pair=[parts.slice(0,i).join(" "),parts.slice(i).join(" ")];
      const longest=Math.max(...pair.map(width));
      if(longest<best){best=longest;lines=pair}
    }
    const fit=Math.min(62,93000/best);
    lines.forEach((value,i)=>line(value,405+i*56,fit,type,930,copper));
  }
  return async ({name})=>{
    c.fillStyle=paper;
    c.fillRect(0,0,1060,750);
    c.drawImage(ridge,2,0,1056,115,0,635,1060,115);
    const fade=c.createLinearGradient(0,634,0,650);
    fade.addColorStop(0,paper);
    fade.addColorStop(1,"rgba(253,247,237,0)");
    c.fillStyle=fade;
    c.fillRect(0,634,1060,16);
    c.drawImage(government,56,36,88,73);
    c.drawImage(smo,150,24,110,97);
    c.drawImage(logo,400,39,260,67);
    c.drawImage(bboit,784,29,230,90);
    line(observer?"OBSERVER":"PARTICIPANT",234,114,"BYESBodoni, serif",940,ink,-3);
    line("Certificate of Participation",306,48,"BYESBodoni, serif",945);
    line("Presented to",353,31,sans);
    recipient(name);
    line(observer?"for attending the":"for competing in the",508,31,sans);
    line("Balochistan Youth Entrepreneurship Summit",565,39,sans,959,ink,0,"800 ");
    line("22–23 December 2026  •  BUITEMS, Quetta",618,29,sans);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",0.98));
    if(!blob) throw Error("Certificate rendering failed. Please retry.");
    const doc=await PDFDocument.create();
    doc.setTitle("BYES 2026 – Certificate of Participation – "+name);
    doc.setAuthor("Balochistan Youth Entrepreneurship Summit");
    const [height,width]=PageSizes.A4;
    const page=doc.addPage([width,height]);
    page.drawImage(await doc.embedJpg(await blob.arrayBuffer()),{x:0,y:0,width,height});
    return doc.save();
  };
}
