// Local inference only. Model cards and licenses are listed in licenses/index.txt.
import { InferenceSession, Tensor, env } from './assets/ort.wasm.min.mjs'
env.wasm.wasmPaths=new URL('./assets/',self.location.href).href
env.wasm.numThreads=1
env.wasm.proxy=false
const options={executionProviders:['wasm'],graphOptimizationLevel:'all',enableCpuMemArena:false}
const PARTS=6,SIZE=90473712,DIM=512
let detector, encoder, names, current, pending
async function download(file){
 const response=await fetch('./assets/'+file,{cache:file==='kenal.bin'?'no-cache':'force-cache'})
 if(!response.ok)throw Error(file+' '+response.status)
 return response.arrayBuffer()
}
async function loadDetector(){
 if(detector)return
 postMessage({stamp:current.stamp,status:'Menyiapkan deteksi kendaraan…'})
 detector=await InferenceSession.create(new Uint8Array(await download('detect.bin')),options)
}
async function loadClassifier(){
 if(encoder)return
 names=new Float32Array(await download('kenal.bin'))
 const buf=new Uint8Array(SIZE)
 let offset=0
 for(let i=0;i<PARTS;i++){
  postMessage({stamp:current.stamp,status:'Memuat pengenal model · '+Math.round(offset/1e6)+' / '+Math.round(SIZE/1e6)+' MB'})
  const v=await download('kenal-0'+i+'.bin')
  buf.set(new Uint8Array(v),offset)
  offset+=v.byteLength
 }
 if(offset!==SIZE)throw Error('Model belum lengkap')
 postMessage({stamp:current.stamp,status:'Menyiapkan pengenal model…'})
 encoder=await InferenceSession.create(buf,options)
}
const limit=x=>Math.min(1,Math.max(0,x))
function overlap(a,b){
 let w=Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))
 let h=Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y))
 return w*h/(a.w*a.h+b.w*b.h-w*h)
}
function decode(raw,W,H,preferred){
 const proposals=[]
 let j=0
 for(let stride of [8,16,32]){
  let n=416/stride
  for(let y=0;y<n;y++)for(let x=0;x<n;x++,j+=85){
   const confidence=raw[j+4]
   const car=confidence*Math.max(raw[j+7],raw[j+12])
   const motor=confidence*raw[j+8]
   const vehicle=motor>car?'motor':'car'
   const score=Math.max(motor,car)
   if(score<(vehicle==='motor'?.33:.40))continue
   const cx=(raw[j]+x)*stride/W,cy=(raw[j+1]+y)*stride/H
   const w=Math.exp(raw[j+2])*stride/W,h=Math.exp(raw[j+3])*stride/H
   let a=limit(cx-w/2),b=limit(cy-h/2),dx=limit(cx+w/2)-a,dy=limit(cy+h/2)-b
   if(dx<(vehicle==="motor"?.035:.065)||dy<.055||dx*dy<(vehicle==="motor"?.004:.008))continue
   proposals.push({x:a,y:b,w:dx,h:dy,vehicle,score})
  }
 }
 const out=[]
 for(const p of proposals.sort((a,b)=>b.score-a.score)){
  if(out.every(o=>overlap(o,p)<.45))out.push(p)
 }
 return out.sort((a,b)=>Number(b.vehicle===preferred)-Number(a.vehicle===preferred)||b.w*b.h-a.w*a.h).slice(0,5).sort((a,b)=>a.x+a.w*.5-b.x-b.w*.5)
}
// Memperkecil dengan saringan segitiga supaya tulisan kecil di badan kendaraan tidak pecah.
function weights(from,span,n,max){
 const scale=span/n,reach=Math.max(1,scale),out=[]
 for(let i=0;i<n;i++){
  const mid=from+(i+.5)*scale
  const a=Math.max(0,Math.floor(mid-reach)),z=Math.min(max,Math.ceil(mid+reach)),w=[]
  let sum=0
  for(let j=a;j<z;j++){const v=Math.max(0,1-Math.abs(j+.5-mid)/reach);w.push(v);sum+=v}
  out.push([a,sum?w.map(v=>v/sum):[1]])
 }
 return out
}
function resample({width:W,height:H,data},x,y,sw,sh,w,h){
 const cols=weights(x,sw,w,W),rows=weights(y,sh,h,H)
 const top=rows[0][0],end=Math.min(H,Math.max(...rows.map(r=>r[0]+r[1].length)))
 const lines=new Float32Array((end-top)*w*3),out=new Float32Array(w*h*3)
 for(let r=top;r<end;r++)for(let i=0,k=(r-top)*w*3;i<w;i++,k+=3){
  const [a,ws]=cols[i]
  let p=(r*W+a)*4,R=0,G=0,B=0
  for(let j=0;j<ws.length;j++,p+=4){const v=ws[j];R+=data[p]*v;G+=data[p+1]*v;B+=data[p+2]*v}
  lines[k]=R;lines[k+1]=G;lines[k+2]=B
 }
 for(let i=0;i<h;i++){
  const [a,ws]=rows[i],k=i*w*3
  for(let j=0;j<ws.length;j++){
   const v=ws[j],from=(Math.min(a+j,end-1)-top)*w*3
   for(let c=0;c<w*3;c++)out[k+c]+=lines[from+c]*v
  }
 }
 return out
}
function scene(frame){
 const {width:W,height:H}=frame,ratio=416/Math.max(W,H),w=Math.round(W*ratio),h=Math.round(H*ratio)
 const rgb=resample(frame,0,0,W,H,w,h),n=416*416,pix=new Float32Array(3*n).fill(114)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let c=0;c<3;c++)pix[(2-c)*n+y*416+x]=rgb[(y*w+x)*3+c]
 return {w,h,input:new Tensor('float32',pix,[1,3,416,416])}
}
const MEAN=[.48145466,.4578275,.40821073],SD=[.26862954,.26130258,.27577711]
/* Kendaraan digambar pada kisi 14x14 petak menurut perbandingan sisinya. Petak kosong di tepi
   tidak dikirim, jadi pengenalan lebih cepat dan bentuk kendaraan tidak berubah. */
function vehicle(frame,b){
 const {width:W,height:H}=frame
 const x=limit(b.x-b.w*.055)*W,y=limit(b.y-b.h*.07)*H,sw=limit(b.x+b.w*1.055)*W-x,sh=limit(b.y+b.h*1.07)*H-y
 const fit=n=>Math.max(5,Math.min(14,Math.round(n*14/Math.max(sw,sh)))),cols=fit(sw),rows=fit(sh)
 const w=cols*16,h=rows*16,rgb=resample(frame,x,y,sw,sh,w,h),pix=new Float32Array(3*w*h),keep=[0n]
 for(let c=0;c<3;c++)for(let i=0;i<w*h;i++)pix[c*w*h+i]=(rgb[i*3+c]/255-MEAN[c])/SD[c]
 for(let i=0;i<rows;i++)for(let j=0;j<cols;j++)keep.push(BigInt(1+(i+((14-rows)>>1))*14+j+((14-cols)>>1)))
 return {pixel_values:new Tensor('float32',pix,[1,3,h,w]),keep:new Tensor('int64',BigInt64Array.from(keep),[keep.length])}
}
async function embed(frame,box){
 const {image_embeds}=await encoder.run(vehicle(frame,box)),v=Float32Array.from(image_embeds.data),n=Math.hypot(...v)
 for(let k=0;k<DIM;k++)v[k]/=n
 if(!box.emb)return v
 // Saat kamera bergerak, bidikan sebelumnya ikut dihitung supaya dugaan tidak berganti-ganti.
 const m=Math.hypot(...box.emb)
 for(let k=0;k<DIM;k++)v[k]+=box.emb[k]/m*.8
 const t=Math.hypot(...v)
 return v.map(x=>x/t)
}
// Disimpan 512 byte per kendaraan, dipakai untuk mengingat koreksi pengguna.
function pack(v){let top=0;for(const x of v)top=Math.max(top,Math.abs(x));return Int8Array.from(v,x=>Math.round(x*127/top))}
/* Skor = kemiripan dengan nama model + bobot kelaziman + koreksi pengguna yang mirip.
   Hanya model dalam data.pick yang ikut dinilai. Nama tidak diberikan bila peluangnya rendah. */
function rank(v,ids,base,learned){
 const total=names.length/(DIM+1),scores=[]
 for(const id of ids){
  const row=id<1000?id:base+id-1000
  if(row>=total)continue
  let s=names[row*(DIM+1)+DIM]
  for(let k=0;k<DIM;k++)s+=v[k]*names[row*(DIM+1)+k]
  scores.push({id,s})
 }
 for(const l of learned){
  const hit=scores.find(t=>t.id===l.id)
  if(!hit)continue
  let near=0
  for(let k=0;k<DIM;k++)near+=v[k]*l.v[k]
  near/=Math.hypot(...l.v)
  hit.add=Math.max(hit.add||0,Math.min(.12,(near-.8)*.8))
 }
 for(const t of scores)t.s+=t.add||0
 scores.sort((a,b)=>b.s-a.s)
 const sum=scores.reduce((n,t)=>n+Math.exp(100*(t.s-scores[0].s)),0),sure=1/sum
 return {alt:scores.slice(0,8).map(t=>t.id),odds:scores.slice(0,8).map(t=>Math.exp(100*(t.s-scores[0].s))/sum),sure,model:sure<.55?null:scores[0].id}
}
async function processFrame(data){
 const {frame,pick,previous,live,stamp}=data
 let boxes=[]
 try{
  await loadDetector()
  const {input,w,h}=scene(frame)
  const {output}=await detector.run({images:input})
  boxes=decode(output.data,w,h,data.preferred)
  const taken=new Set(),used=new Set()
  if(live)for(const box of boxes){
   let best=.35,match
   for(const old of previous){
    if(box.vehicle!==old.vehicle)continue
    const iou=overlap(box,old)
    if(iou>best&&!taken.has(old)){match=old;best=iou}
   }
   if(match){
    taken.add(match);used.add(match.color)
    const {x,y,w:bw,h:bh,...rest}=match
    Object.assign(box,rest)
   }
  }
  for(const box of boxes)if(box.color===undefined){
   box.color=[0,1,2,3,4].find(i=>!used.has(i));used.add(box.color)
  }
  if(boxes.length){
   postMessage({boxes,stamp,phase:'detect'})
   await loadClassifier()
   // Dugaan yang sudah yakin cukup dicek ulang sesekali, supaya label tetap mengikuti kendaraan.
   const due=b=>!b.alt||Date.now()-b.seen>(b.sure>.8?20000:6000)
   const order=boxes.filter(b=>!b.manual&&due(b)).sort((a,b)=>Number(b.vehicle===data.preferred)-Number(a.vehicle===data.preferred)||Number(!!a.alt)-Number(!!b.alt)||b.w*b.h-a.w*a.h)
   for(const b of order){
    if(!live)postMessage({stamp:current.stamp,status:'Mengenali kendaraan '+(order.indexOf(b)+1)+' dari '+order.length+'…'})
    const v=await embed(frame,b)
    const result=rank(v,pick[b.vehicle],data.base,data.learned.filter(l=>l.kind===b.vehicle))
    if(b.model!==result.model){delete b.year;delete b.yearConfirmed}
    Object.assign(b,result,{emb:pack(v),seen:Date.now()})
    if(live)break
    postMessage({boxes,stamp,phase:'detect'})
   }
  }
  postMessage({boxes,stamp,phase:'done'})
 }catch(e){
  console.warn('OtoLens',String(e))
  postMessage({stamp,boxes,phase:'error',reason:boxes.length?'classifier':'detection'})
 }
}

self.onmessage=async({data})=>{
 if(current){pending=data;return}
 current=data
 while(current){await processFrame(current);current=pending;pending=null}
}
