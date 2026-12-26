// Gambar untuk dibagikan, ekspor CSV, dan cadangan data. Semua dibuat di perangkat.
import {S,read,write,modelOf,refFor,nameOf,yearOf,yearLabel,priceRange,isEV,markets,fmt,itemPrice,dateVal} from './data.js'
import {saveFile} from './ui.js'
import {cleanSamples} from './belajar.js'

const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
const F='Barlow,system-ui,sans-serif',SC='"Barlow Semi Condensed",Barlow,system-ui,sans-serif'

export async function shareImage(source,size,boxes,colors){
 await Promise.all(['600 40px '+SC,'500 24px Barlow','400 24px Barlow','600 24px Barlow'].map(f=>document.fonts.load(f).catch(()=>{})))
 const [sw,sh]=size,W=1080,H=Math.round(Math.min(W*sh/sw,1200)),row=96,pad=48
 const c=document.createElement('canvas'),g=c.getContext('2d'),list=boxes.filter(b=>modelOf(b.model))
 c.width=W;c.height=H+pad+list.length*row+(list.length>1?100:24)+76
 g.fillStyle='#121314';g.fillRect(0,0,W,c.height)
 // Foto memenuhi lebar. Foto tegak dipotong rata dari atas dan bawah.
 const scale=W/sw,cut=(sh*scale-H)/2
 g.drawImage(source,0,-cut,W,sh*scale)
 const rects=[]
 list.forEach(b=>{
  const x=(b.x+b.w*.49)*W,y=(b.y+b.h*.38)*sh*scale-cut,price=priceRange(b),name=nameOf(modelOf(b.model)),ev=isEV(modelOf(b.model))
  g.font='600 38px '+SC;const pw=g.measureText(price).width
  g.font='500 22px '+F;const w=Math.max(pw,g.measureText(name).width)+44,h=118
  let l=Math.max(12,Math.min(W-w-12,x-w/2)),t=Math.max(12,b.y*sh*scale-cut-h-26)
  for(let k=0;k<12&&rects.some(r=>l<r.l+r.w+10&&l+w+10>r.l&&t<r.t+r.h+10&&t+h+10>r.t);k++)t=Math.max(12,Math.min(H-h-12,t+(k%2?1:-1)*(k+1)*46))
  rects.push({l,t,w,h})
  g.strokeStyle=colors[b.color];g.lineWidth=4;g.lineCap='round'
  g.beginPath();g.moveTo(Math.max(l+20,Math.min(l+w-20,x)),t>y?t:t+h);g.lineTo(x,y);g.stroke()
  g.fillStyle=colors[b.color];g.strokeStyle='#121314';g.beginPath();g.arc(x,y,11,0,7);g.fill();g.stroke()
  g.fillStyle='#fbfbf8';g.beginPath();g.roundRect(l,t,w,h,12);g.fill()
  if(ev){g.save();g.clip();g.fillStyle='#1d5fbf';g.fillRect(l,t+h-34,w,34);g.restore()}
  g.strokeStyle='#161815';g.lineWidth=2;g.beginPath();g.roundRect(l+5,t+5,w-10,h-10,8);g.stroke()
  g.textAlign='center';g.fillStyle='#161815'
  g.font='500 22px '+F;g.fillText(name,l+w/2,t+32)
  g.font='600 38px '+SC;g.fillText(price,l+w/2,t+72)
  g.fillStyle=ev?'#fff':'#3c4038';g.font='500 20px '+F;g.fillText(yearOf(b),l+w/2,t+h-13)
 })
 let y=H+pad+18,total=0,n=0
 for(const b of list){
  const m=modelOf(b.model),v=itemPrice(b)
  if(v!=null){total+=Math.round(v);n++}
  g.fillStyle=colors[b.color];g.beginPath();g.arc(pad+10,y+18,9,0,7);g.fill()
  g.textAlign='left';g.fillStyle='#eef0ec';g.font='600 32px '+F;g.fillText(nameOf(m),pad+40,y+16)
  g.fillStyle='#a9ada6';g.font='400 25px '+F;g.fillText(yearLabel(b)+', '+m.type,pad+40,y+50)
  g.textAlign='right';g.fillStyle='#eef0ec';g.font='600 36px '+SC;g.fillText(priceRange(b),W-pad,y+32)
  y+=row
 }
 if(list.length>1){
  g.fillStyle='rgba(238,240,236,.16)';g.fillRect(pad,y-22,W-pad*2,2)
  g.textAlign='left';g.fillStyle='#a9ada6';g.font='400 27px '+F;g.fillText(n===list.length?'Total estimasi':'Total '+n+' unit',pad,y+36)
  g.textAlign='right';g.fillStyle='#c0f759';g.font='600 42px '+SC;g.fillText(n?fmt(total):'Belum tersedia',W-pad,y+38)
  y+=100
 }
 g.textAlign='left';g.fillStyle='#8a8f87';g.font='400 22px '+F
 g.fillText('OtoLens, '+dateVal(today())+'. Estimasi harga iklan '+markets[S.market].name+', bukan harga transaksi.',pad,c.height-36)
 const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.9))
 if(!blob)throw Error('gambar')
 return saveFile(blob,'OtoLens_'+today()+'.jpg','Hasil pindai OtoLens')
}

const cell=v=>{const s=String(v??'');return /[",\n;]/.test(s)||/^[=+\-@]/.test(s)?'"'+(/^[=+\-@]/.test(s)?"'":'')+s.replace(/"/g,'""')+'"':s}
export function exportCSV(records){
 const rows=[['tanggal','pasar','kendaraan','tahun','tahun_dikonfirmasi','jenis','harga_terendah','harga_tertinggi','mata_uang','sumber','catatan']]
 for(const r of records)for(const b of r.boxes){
  const c=modelOf(b.model),ref=refFor(b,r.market)
  rows.push([new Date(r.id).toLocaleString('sv-SE'),markets[r.market].name,c?nameOf(c,r.market):b.vehicle==='motor'?'Motor':'Mobil',c?yearOf(b):'',b.yearConfirmed?'ya':'belum',c?.type,ref?.low,ref?.high,markets[r.market].code,ref?.kind==='own'?'Harga sendiri':ref?.source||(ref?markets[r.market].source:''),r.note])
 }
 return saveFile(new Blob(['\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv'}),'OtoLens_Riwayat_'+today()+'.csv','Riwayat OtoLens')
}

const KEYS=['market','currency','manual','records','custom','fav','compare','credit','checks','theme','scope','learn']
export function exportBackup(){
 const data=Object.fromEntries(KEYS.map(k=>[k,read(k,null)]).filter(([,v])=>v!=null))
 return saveFile(new Blob([JSON.stringify({app:'OtoLens',versi:4,dibuat:new Date().toISOString(),data})],{type:'application/json'}),'OtoLens_Cadangan_'+today()+'.json','Cadangan OtoLens')
}

const num=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b
const text=(v,n)=>typeof v==='string'&&v.length<=n
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)
const isYear=v=>Number.isInteger(v)&&v>1950&&v<2100
function cleanBox(b){
 if(!obj(b)||![b.x,b.y,b.w,b.h].every(v=>num(v,0,1)))return null
 const o={x:b.x,y:b.y,w:b.w,h:b.h,color:Number.isInteger(b.color)&&num(b.color,0,4)?b.color:0,model:modelOf(b.model)?b.model:null,vehicle:b.vehicle==='motor'?'motor':'car'}
 if(isYear(b.year))o.year=b.year
 for(const k of ['yearConfirmed','manual','example','mixed'])if(b[k]===true)o[k]=true
 if(Array.isArray(b.alt))o.alt=b.alt.filter(id=>modelOf(id)).slice(0,8)
 return o
}
/* Berkas cadangan bisa berasal dari mana saja, jadi setiap bagian diperiksa sebelum dipakai. */
export function readBackup(raw){
 const file=JSON.parse(raw)
 if(!obj(file)||file.app!=='OtoLens'||!obj(file.data))throw Error('Bukan berkas cadangan OtoLens.')
 const d=file.data,out={}
 if(Object.hasOwn(markets,d.market))out.market=d.market
 if(['IDR','USD'].includes(d.currency))out.currency=d.currency
 if(num(d.manual,0,1e6))out.manual=d.manual
 if(['auto','light','dark'].includes(d.theme))out.theme=d.theme
 if(['id','all'].includes(d.scope))out.scope=d.scope
 if(cleanSamples(d.learn))out.learn=cleanSamples(d.learn)
 if(Array.isArray(d.records))out.records=d.records.filter(r=>obj(r)&&Number.isInteger(r.id)&&Object.hasOwn(markets,r.market)&&typeof r.image==='string'&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(r.image)&&Array.isArray(r.boxes)).map(r=>({id:r.id,image:r.image,boxes:r.boxes.slice(0,5).map(cleanBox).filter(Boolean),market:r.market,currency:r.currency==='USD'?'USD':'IDR',total:text(r.total,40)?r.total:'',...(text(r.note,500)&&r.note?{note:r.note}:{})}))
 if(obj(d.custom))out.custom=Object.fromEntries(Object.entries(d.custom).filter(([k,v])=>text(k,90)&&/^[^|]+\|(id|my|us)\|\d{4}$/.test(k)&&obj(v)&&num(v.low,1,1e13)&&num(v.high,v.low,1e13)).map(([k,v])=>[k,{low:v.low,high:v.high,date:/^\d{4}-\d\d-\d\d$/.test(v.date)?v.date:today()}]))
 if(Array.isArray(d.fav))out.fav=d.fav.filter(n=>text(n,60))
 if(Array.isArray(d.compare))out.compare=d.compare.filter(x=>obj(x)&&text(x.name,60)&&isYear(x.year)).map(x=>({name:x.name,year:x.year})).slice(0,3)
 if(obj(d.credit)&&num(d.credit.dp,10,70)&&num(d.credit.tenor,12,60)&&num(d.credit.rate,0,60))out.credit={dp:d.credit.dp,tenor:d.credit.tenor,rate:d.credit.rate}
 if(obj(d.checks))out.checks=Object.fromEntries(Object.entries(d.checks).filter(([k,v])=>text(k,60)&&Array.isArray(v)).map(([k,v])=>[k,v.filter(n=>Number.isInteger(n)&&n>=0&&n<12)]))
 return out
}
export function applyBackup(d){
 // Riwayat digabung menurut waktu simpan. Bagian lain memakai isi cadangan.
 const next={...d}
 if(d.records)next.records=[...new Map([...read('records',[]),...d.records].map(r=>[r.id,r])).values()].sort((a,b)=>b.id-a.id)
 if(d.custom)next.custom={...read('custom',{}),...d.custom}
 if(d.checks)next.checks={...read('checks',{}),...d.checks}
 if(d.learn){const seen=new Set();next.learn=[...read('learn',[]),...d.learn].filter(r=>!seen.has(r.v)&&seen.add(r.v)).slice(0,150)}
 if(d.fav)next.fav=[...new Set([...read('fav',[]),...d.fav])]
 return Object.entries(next).every(([k,v])=>write(k,v))
}
