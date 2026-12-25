/* Lahan parkir isometrik untuk halaman yang masih kosong. Mobil yang terparkir sama
   dengan kendaraan yang sudah dipilih, petak putus-putus adalah tempat yang tersisa.
   Digambar dengan kernel Hairline karya Lucas Marques, MIT, lihat licenses/hairline.txt. */
import HL from './hairline.js'
const {Cam,fit,proj,facing,rrect,rings,ringAt,run,hull,poly,open,prism,solid,put,mk,tween,tset,tval,tdone,register,pointer,disposer,inject}=HL
const W=46,D=104,STOP=6

export function parkir(stage,{bays=3,filled=0,names=[],read}){
 inject(document)
 stage.setAttribute('data-hairline','')
 const svg=mk('svg',{viewBox:'0 0 400 320','aria-hidden':'true'},stage)
 const bag=disposer(),C=Cam(45,.5,bays>3?1.5:1.95),EXT=bays*W
 fit(C,[[-6,-6,-5],[EXT+6,D+6,-5],[EXT+6,-6,-5],[-6,D+6,-5],[0,20,30]],200,166)
 const P=proj(C),front=facing(C),g=mk('g',{},svg)
 const [pr,pi]=rings(-6,-6,EXT+6,D+6,9,2.2)
 put(solid(g),prism(P,front,pr,pi,-5,0))
 for(let i=0;i<=bays;i++)mk('path',{d:open([P(i*W,4,0),P(i*W,D-4,0)]),class:'nf lo'},g)

 // Satu mobil: badan membulat, kabin menyempit ke atas, dua roda di sisi yang terlihat.
 const lathe=(foot,top,b,z0,z1)=>({sil:poly(hull(ringAt(P,foot,z0).concat(ringAt(P,top,z1)))),crease:open(ringAt(P,run(b,front),z1))})
 function car(i,ghost){
  const el=mk('g',{},g),wheels=[0,1].map(()=>mk('path',{class:ghost?'nf dash':''},el))
  const parts=ghost?[mk('path',{class:'nf dash'},el),mk('path',{class:'nf dash'},el)]:[solid(el),solid(el)]
  const lamps=ghost?[]:[0,1].map(()=>mk('path',{class:'nf'},el))
  const draw=dy=>{
   const x0=i*W+8,x1=(i+1)*W-8,y0=16+dy,y1=y0+70
   const [r,ri]=rings(x0,y0,x1,y1,8,1.4)
   const foot=rrect(x0+2,y0+8,x1-2,y1-22,7,4),roof=rrect(x0+5,y0+15,x1-5,y1-33,6,4),in2=rrect(x0+6.4,y0+16.4,x1-6.4,y1-34.4,4.8,4)
   const body=prism(P,front,r,ri,3,15),cabin=lathe(foot,roof,in2,15,27)
   if(ghost){parts[0].setAttribute('d',body.sil);parts[1].setAttribute('d',cabin.sil)}
   else{put(parts[0],body);put(parts[1],cabin)}
   ;[y0+15,y1-14].forEach((cy,k)=>wheels[k].setAttribute('d',poly(Array.from({length:20},(_,a)=>P(x1+.4,cy+6*Math.cos(a/10*Math.PI),6+6*Math.sin(a/10*Math.PI))))))
   lamps.forEach((l,k)=>l.setAttribute('d',open([P(k?x1-10:x0+4,y1,11),P(k?x1-4:x0+10,y1,11)])))
   // Roda digambar di atas badan karena menempel di sisi yang menghadap ke kita.
   wheels.forEach(w=>el.append(w))
  }
  draw(0)
  return {i,ghost,el,draw,tw:tween(0),last:0,edge:ghost?parts:[parts[1].sil]}
 }
 const cars=[]
 for(let i=0;i<bays;i++){
  const [a,b]=rings(i*W+12,STOP,(i+1)*W-12,STOP+4,1.8,.7)
  put(solid(g),prism(P,front,a,b,0,4))
  cars.push(car(i,i>=filled))
 }
 const restMark=cars.find(c=>c.ghost)||cars[bays-1]
 const light=c=>cars.forEach(x=>x.edge.forEach(e=>e.classList.toggle('hi',x===c)))
 light(restMark)
 const loop=register(stage,(dt,now)=>{
  let busy=false
  for(const c of cars){
   const v=tval(c.tw,now)
   if(v!==c.last){c.last=v;c.draw(v)}
   if(!tdone(c.tw,now))busy=true
  }
  return busy
 })
 bag.add(loop.unregister)
 // Titik uji memakai posisi parkir, bukan mobil yang sedang bergerak.
 const centers=cars.map(c=>P((c.i+.5)*W,50,8)[0])
 const aim=hit=>{
  const now=performance.now()
  cars.forEach(c=>tset(c.tw,c===hit&&!c.ghost?12:0,now,hit?Math.abs(c.i-hit.i)*40:0))
  light(hit||restMark)
  if(read)read.textContent=hit?(names[hit.i]||'Petak '+(hit.i+1)+' kosong'):read.dataset.rest
  loop.wake()
 }
 bag.add(pointer(stage,{move:p=>aim(cars[centers.reduce((b,x,k)=>Math.abs(x-p[0])<Math.abs(centers[b]-p[0])?k:b,0)]),leave:()=>aim(null)}))
 return ()=>{bag.dispose();svg.remove()}
}
