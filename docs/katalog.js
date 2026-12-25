// Halaman katalog: cari, saring menurut budget, urutkan, pantau, dan pilih untuk dibandingkan.
import {S,allIds,modelOf,hasPrice,usedYears,refFor,newPrice,nameOf,isEV,toIDR,local,rangeText,newText,versusNew,percent,approx,markets,NEW_YEAR,rate} from './data.js'
import {$,icon,esc,kindIcon,seg} from './ui.js'
import {detail,toggleFav,toggleCompare,inCompare} from './detail.js'

// Batas budget dalam juta rupiah. Rapat di harga motor, renggang di harga mobil.
const EDGES=[5,8,10,12,14,16,18,20,25,30,40,50,75,100,125,150,175,200,225,250,300,350,400,500,600,800,1000,2000,10000].map(n=>n*1e6)
const LAST=EDGES.length-1
const start=()=>({q:'',kind:'all',body:'',basis:'used',lo:0,hi:LAST,sort:'name',fav:false})
let f=start()
const clean=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'')
const names=id=>{const c=modelOf(id);return clean(c.name+Object.values(c.markets).map(m=>m.alias||'').join(''))}
export const search=(q,kind)=>allIds.filter(id=>(kind==='all'||(modelOf(id).kind||'car')===kind)&&names(id).includes(clean(q)))

const middle=r=>toIDR((r.low+r.high)/2)
const points=id=>{
 const c=modelOf(id)
 if(f.basis==='new'){const n=newPrice(c);return n?[{year:NEW_YEAR,ref:n,v:middle(n)}]:[]}
 return usedYears(c).map(year=>{const ref=refFor({model:id,year});return {year,ref,v:middle(ref)}})
}
const limited=()=>f.lo>0||f.hi<LAST
const inside=v=>(f.lo===0||v>=EDGES[f.lo])&&(f.hi===LAST||v<=EDGES[f.hi])
const base=()=>search(f.q,f.kind).filter(id=>(!f.body||modelOf(id).type===f.body)&&(!f.fav||S.fav.includes(modelOf(id).name)))
const edgeText=i=>i===LAST?'tanpa batas':approx(EDGES[i]/(S.currency==='USD'?rate():1))

export function renderCatalog(){
 if(S.market!=='id')f.basis='used'
 $('catalog').innerHTML=
 '<div class="pagehead"><h1>Katalog harga</h1><p>'+allIds.filter(id=>hasPrice(modelOf(id),S.market)).length+' model punya acuan di '+markets[S.market].name+(S.market==='id'?', termasuk harga baru OTR Jakarta':'')+'</p></div>'+
 '<div class="catgrid"><aside class="filters" aria-label="Saringan katalog">'+
 '<label class="searchbox">'+icon('Search')+'<input id="catSearch" type="search" placeholder="Cari merek atau model" aria-label="Cari merek atau model" value="'+esc(f.q)+'"></label>'+
 seg('catKind','Jenis kendaraan',[['all','Semua'],['car','Mobil','Car'],['motor','Motor','Motorbike']],f.kind)+
 '<div class="chips scroll" id="catBody" role="group" aria-label="Bodi"></div>'+
 '<details class="budget" '+(!matchMedia('(max-width:760px)').matches||limited()?'open':'')+'><summary><span>Budget</span><span id="budgetText"></span>'+icon('ChevronDown')+'</summary>'+
 (S.market==='id'?seg('catBasis','Dasar budget',[['used','Harga bekas'],['new','Harga baru']],f.basis):'')+
 '<div class="histo"><div id="bars" aria-hidden="true"></div><div class="dual"><span id="fill" aria-hidden="true"></span><input id="budLo" type="range" min="0" max="'+LAST+'" value="'+f.lo+'" aria-label="Budget terendah"><input id="budHi" type="range" min="0" max="'+LAST+'" value="'+f.hi+'" aria-label="Budget tertinggi"></div></div></details>'+
 '</aside><section class="catmain"><div class="listbar"><span id="catCount" role="status"></span><button class="chip" id="catFav" aria-pressed="'+f.fav+'">'+icon('Bookmark')+'Dipantau</button><button class="linkbtn" id="catReset" hidden>Hapus saringan</button><label class="sort"><span>Urutkan</span><select id="catSort"><option value="name">Nama</option><option value="low">Termurah</option><option value="high">Termahal</option><option value="keep">Paling bertahan harganya</option></select></label></div><div id="catList"></div></section></div>'
 $('catSort').value=f.sort
 $('catSearch').oninput=e=>{f.q=e.target.value;draw()}
 const press=(id,key,after)=>{if($(id))$(id).onclick=e=>{const b=e.target.closest('button');if(!b)return;f[key]=b.dataset.v;$(id).querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));after?.();draw()}}
 press('catKind','kind',()=>{f.body='';bodies()})
 press('catBasis','basis')
 $('catBody').onclick=e=>{const b=e.target.closest('button');if(!b)return;f.body=f.body===b.dataset.v?'':b.dataset.v;bodies();draw()}
 $('budLo').oninput=e=>{f.lo=Math.min(Number(e.target.value),f.hi-1);e.target.value=f.lo;draw()}
 $('budHi').oninput=e=>{f.hi=Math.max(Number(e.target.value),f.lo+1);e.target.value=f.hi;draw()}
 $('catFav').onclick=()=>{f.fav=!f.fav;$('catFav').setAttribute('aria-pressed',f.fav);draw()}
 $('catSort').onchange=e=>{f.sort=e.target.value;draw()}
 $('catReset').onclick=()=>{const sort=f.sort;f={...start(),sort};renderCatalog()}
 $('catList').onclick=e=>{
  const b=e.target.closest('button');if(!b)return
  if(b.dataset.reset!=null){$('catReset').click();return}
  const id=Number(b.closest('[data-id]').dataset.id),year=Number(b.closest('[data-id]').dataset.year),name=modelOf(id).name
  if(b.dataset.act==='fav'){toggleFav(name);draw();$('catList').querySelector('[data-id="'+id+'"] [data-act=fav]')?.focus()}
  else if(b.dataset.act==='cmp'){toggleCompare(name,year);b.setAttribute('aria-pressed',inCompare(name,year))}
  else detail({model:id,year})
 }
 bodies();draw()
}
function bodies(){
 const count={}
 for(const id of search('',f.kind))count[modelOf(id).type]=(count[modelOf(id).type]||0)+1
 $('catBody').innerHTML=Object.entries(count).sort((a,b)=>b[1]-a[1]).map(([t,n])=>'<button class="chip" data-v="'+t+'" aria-pressed="'+(t===f.body)+'">'+t+'<small>'+n+'</small></button>').join('')
}
function draw(){
 const ids=base(),pts=new Map(ids.map(id=>[id,points(id)]))
 // Histogram menghitung semua acuan, supaya bentuknya tidak berubah saat batas digeser.
 const bins=Array(LAST).fill(0)
 for(const p of pts.values())for(const {v} of p){let i=EDGES.findIndex(e=>v<e)-1;if(i===-2)i=LAST-1;bins[Math.max(0,i)]++}
 const top=Math.max(1,...bins)
 $('bars').innerHTML=bins.map((n,i)=>'<i class="'+(i>=f.lo&&i<f.hi?'on':'')+'" style="height:'+(n?Math.max(6,n/top*100):2).toFixed(0)+'%"></i>').join('')
 $('fill').style.left=f.lo/LAST*100+'%';$('fill').style.right=(1-f.hi/LAST)*100+'%'
 $('budgetText').textContent=limited()?(f.lo?edgeText(f.lo):S.currency==='USD'?'$0':'Rp 0')+' sampai '+edgeText(f.hi):'Semua harga'
 $('budLo').setAttribute('aria-valuetext',edgeText(f.lo));$('budHi').setAttribute('aria-valuetext',edgeText(f.hi))

 let rows=ids.map(id=>{
  const c=modelOf(id),p=pts.get(id)
  if(limited()){
   const ok=p.filter(x=>inside(x.v));if(!ok.length)return null
   // Tahun termuda yang masuk budget.
   const best=ok.reduce((a,b)=>b.year>a.year?b:a)
   return {id,c,...best,more:ok.length-1}
  }
  const own=p.find(x=>x.year===c.year)||p[0]
  return own?{id,c,...own}:{id,c,year:c.year,ref:null,v:null}
 }).filter(Boolean)
 const keep=r=>r.ref&&f.basis==='used'?versusNew(r.c,r.ref):null
 const order={
  name:(a,b)=>nameOf(a.c).localeCompare(nameOf(b.c)),
  low:(a,b)=>(a.v??Infinity)-(b.v??Infinity),high:(a,b)=>(b.v??-1)-(a.v??-1),
  keep:(a,b)=>(keep(b)??-999)-(keep(a)??-999)
 }[f.sort]
 rows.sort((a,b)=>f.sort==='name'?(!!b.ref-!!a.ref)||order(a,b):order(a,b)||a.c.name.localeCompare(b.c.name))
 $('catCount').textContent=rows.length+' model'
 $('catReset').hidden=!(f.q||f.body||f.fav||f.kind!=='all'||limited())
 $('catList').innerHTML=rows.length?'<div class="listhead" aria-hidden="true"><span>Kendaraan</span><span>'+(f.basis==='new'?'Harga baru':'Acuan bekas')+'</span><span>'+(f.basis==='new'?'':'Harga baru')+'</span><span>'+(f.basis==='new'||S.market!=='id'?'':'Dibanding baru')+'</span></div><ul class="list">'+rows.map(row).join('')+'</ul>'
 :'<div class="empty">'+icon(f.fav?'Bookmark':'Search')+'<h3>'+(f.fav&&!S.fav.length?'Belum ada yang dipantau':'Tidak ada yang cocok')+'</h3><p>'+(f.fav&&!S.fav.length?'Ketuk ikon penanda pada model yang ingin Anda ikuti harganya.':'Lebarkan budget atau kurangi saringan.')+'</p><button class="btn" data-reset>Hapus saringan</button></div>'
}
function row(r){
 const {c,id}=r,n=newPrice(c),vs=f.basis==='used'?versusNew(c,r.ref):null,fav=S.fav.includes(c.name),name=esc(nameOf(c))
 return '<li data-id="'+id+'" data-year="'+r.year+'"><button class="lrow"><span class="lname">'+kindIcon(c)+'<span><b>'+name+'</b><small>'+c.type+(isEV(c)?', listrik':'')+(r.more>0?', '+r.more+' tahun lain masuk budget':'')+'</small></span></span>'+
 '<span class="lprice"><b>'+(r.ref?(f.basis==='new'?newText(r.ref):rangeText(r.ref)):'Belum ada')+'</b><small>'+(r.ref?(f.basis==='new'?'Baru ':'')+r.year:S.market==='id'?'Belum ada acuan bekas':'Belum ada acuan')+'</small></span>'+
 '<span class="lnew">'+(f.basis==='used'&&n?'<em>Baru </em>'+newText(n):'')+'</span><span class="lvs">'+percent(vs)+'</span></button>'+
 '<span class="lacts"><button class="iconbtn" data-act="cmp" aria-pressed="'+inCompare(c.name,r.year)+'" aria-label="Bandingkan '+name+'">'+icon('Compare')+'</button><button class="iconbtn" data-act="fav" aria-pressed="'+fav+'" aria-label="Pantau '+name+'">'+icon(fav?'BookmarkCheck':'Bookmark')+'</button></span></li>'
}
