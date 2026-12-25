// Local inference only. Model cards and licenses are listed in licenses/index.txt.
import { InferenceSession, Tensor, env } from './assets/ort.wasm.min.mjs'
env.wasm.wasmPaths=new URL('./assets/',self.location.href).href
env.wasm.numThreads=1
env.wasm.proxy=false
const options={executionProviders:['wasm'],graphOptimizationLevel:'all',enableCpuMemArena:false}
let detector, encoder, vectors, hybrid, bikeVectors, bikeHybrid, current, pending
async function download(file){
 const response=await fetch('./assets/'+file,{cache:'force-cache'})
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
 hybrid=new Float32Array(await download('hybrid.bin'))
 vectors=new Float32Array(await download('models.bin'))
 bikeVectors=new Float32Array(await download('motor-text.bin'))
 bikeHybrid=new Float32Array(await download('motor-visual.bin'))
 const size=63642858
 let buf=new Uint8Array(size), offset=0
 for(let i=0;i<4;i++){
  postMessage({stamp:current.stamp,status:'Memuat pengenal model · '+Math.round(offset/1e6)+' / 64 MB'})
  let v=await download('clip-0'+i+'.bin')
  buf.set(new Uint8Array(v),offset)
  offset+=v.byteLength
 }
 if(offset!==size)throw Error('Model belum lengkap')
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
function makePixels(frame,area){
 const {width:W,height:H,data}=frame
 const side=area?224:416,n=side*side,ratio=side/Math.max(W,H)
 const w=area?side:Math.round(W*ratio),h=area?side:Math.round(H*ratio)
 const pix=new Float32Array(3*n)
 if(!area)pix.fill(114)
 let sx=0,sy=0,sw=W,sh=H
 if(area){
  sx=limit(area.x-area.w*.055)*W;sy=limit(area.y-area.h*.07)*H
  sw=limit(area.x+area.w*1.055)*W-sx;sh=limit(area.y+area.h*1.07)*H-sy
 }
 // Bilinear sampling into planar BGR for YOLOX and normalized RGB for CLIP.
 for(let y=0;y<h;y++){
  const v=Math.max(0,sy+(y+.5)*sh/h-.5),iy=Math.floor(v),fy=v-iy
  for(let x=0;x<w;x++){
   let u=Math.max(0,sx+(x+.5)*sw/w-.5),ix=Math.floor(u),fx=u-ix
   const a=(iy*W+ix)*4,b=ix<W-1?a+4:a,dy=iy<H-1?W*4:0,k=y*side+x
   for(let c=0;c<3;c++){
    let p=(data[a+c]*(1-fx)+data[b+c]*fx)*(1-fy)+(data[a+dy+c]*(1-fx)+data[b+dy+c]*fx)*fy
    if(area)pix[k+c*n]=(p/255-[.48145466,.4578275,.40821073][c])/[.26862954,.26130258,.27577711][c]
    else pix[k+(2-c)*n]=p
   }
  }
 }
 return {w,h,input:new Tensor('float32',pix,[1,3,side,side])}
}
async function classify(frame,box,active){
 const {input}=makePixels(frame,box)
 const {image_embeds}=await encoder.run({pixel_values:input})
 const v=image_embeds.data, length=Math.hypot(...v),scores=[]
 const moto=box.vehicle==='motor'
 const names=moto?bikeVectors:vectors, weights=moto?bikeHybrid:hybrid
 const offset=moto?vectors.length/512:0
 for(let i=0;i<names.length/512;i++){
  let score=0,raw=0
  for(let k=0;k<512;k++){
   raw+=v[k]*names[512*i+k]
   score+=v[k]*weights[513*i+k]
  }
  const bonus=active.includes(i+offset)?.021:0
  scores.push({id:i+offset,score:score/length+weights[513*i+512]+bonus,raw:raw/length+bonus})
 }
 scores.sort((a,b)=>b.score-a.score)
 const shortlist=scores.slice(0,5)
 const textual=[...scores].sort((a,b)=>b.raw-a.raw)
 const alt=[...new Set([...shortlist,...textual.slice(0,3)].map(t=>t.id))]
 return {alt,model:scores[0].score<.205?null:alt[0]}
}
async function processFrame(data){
 const {frame,active,previous,live,stamp}=data
 let boxes=[]
 try{
  await loadDetector()
  const {input,w,h}=makePixels(frame)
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
    Object.assign(box,{color:match.color,alt:match.alt,model:match.model,seen:match.seen,year:match.year,yearConfirmed:match.yearConfirmed,manual:match.manual})
   }
  }
  for(const box of boxes)if(box.color===undefined){
   box.color=[0,1,2,3,4].find(i=>!used.has(i));used.add(box.color)
  }
  if(boxes.length){
   postMessage({boxes,stamp,phase:'detect'})
   await loadClassifier()
   const order=boxes.filter(b=>!b.manual&&(!b.alt||(Date.now()-b.seen)>4500)).sort((a,b)=>Number(b.vehicle===data.preferred)-Number(a.vehicle===data.preferred)||Number(!!a.alt)-Number(!!b.alt)||b.w*b.h-a.w*a.h)
   for(const b of order){
    if(!live)postMessage({stamp:current.stamp,status:'Mengenali kendaraan '+(order.indexOf(b)+1)+' dari '+order.length+'…'})
    const result=await classify(frame,b,active);if(b.model!==result.model){delete b.year;delete b.yearConfirmed}Object.assign(b,result,{seen:Date.now()})
    if(live)break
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
