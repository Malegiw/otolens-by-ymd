// Banding sampai tiga kendaraan pada satu skala harga.
import {S,write,idOf,modelOf,refFor,newPrice,nameOf,isEV,local,mid,fmt,rangeText,newText,versusNew,percent,installment,markets} from './data.js'
import {$,icon,esc,rangeChart} from './ui.js'
import {detail,plate} from './detail.js'
import {parkir} from './parkir.js'
let clear=null
export const compareHooks={pick(){}}

export function renderCompare(){
 clear?.();clear=null
 const items=S.compare.map(x=>({...x,id:idOf(x.name)})).filter(x=>x.id!=null).map(x=>{const b={model:x.id,year:x.year},c=modelOf(x.id);return {...x,b,c,ref:refFor(b),fresh:newPrice(c)}})
 const box=$('compare')
 const head='<div class="pagehead row"><div><h1>Banding</h1><p>Sampai tiga kendaraan pada satu skala harga, pasar '+markets[S.market].name+'</p></div>'+(items.length&&items.length<3?'<button class="btn primary" id="cmpAdd">'+icon('Plus')+'Tambah kendaraan</button>':'')+'</div>'
 if(items.length<2){
  const names=items.map(x=>nameOf(x.c)+' '+x.year),rest=items.length?names[0]+' sudah masuk. Tambah satu lagi untuk mulai membandingkan.':'Pilih dua atau tiga kendaraan yang sedang Anda pertimbangkan.'
  box.innerHTML=head+'<div class="empty figure"><div id="lot"></div><p id="lotRead" data-rest="'+esc(rest)+'">'+esc(rest)+'</p><div class="hrow">'+(items.length?'<button class="btn" id="cmpClear">Kosongkan</button>':'<button class="btn primary" id="cmpAdd2">'+icon('Plus')+'Pilih kendaraan</button>')+'</div></div>'
  clear=parkir($('lot'),{bays:3,filled:items.length,names,read:$('lotRead')})
 }else{
  const cheap=items.filter(x=>x.ref).reduce((a,b)=>!a||mid(b.ref)<mid(a.ref)?b:a,null)
  const rows=items.flatMap((x,k)=>[
   ...(x.ref?[{id:k,label:esc(nameOf(x.c))+'<small>'+(x.ref.kind==='new'?'Baru':x.year)+'</small>',low:local(x.ref.low),high:local(x.ref.high),text:rangeText(x.ref),cls:(x===cheap?'best':'')}]:[]),
   ...(x.fresh&&x.ref?.kind!=='new'?[{id:k+'n',label:'<small>Harga baru</small>',low:local(x.fresh.low),high:local(x.fresh.high),text:newText(x.fresh),cls:'new'}]:[])
  ])
  const line=(title,fn)=>'<tr><th scope="row">'+title+'</th>'+items.map(x=>'<td>'+fn(x)+'</td>').join('')+'</tr>'
  const k=S.credit
  box.innerHTML=head+(rows.length?'<section class="card">'+rangeChart(rows,'Kisaran harga kendaraan yang dibandingkan')+'</section>':'')+
  '<section class="card cmpwrap"><table class="cmp"><thead><tr><td></td>'+items.map((x,i)=>'<th scope="col"><button class="cmpname" data-open="'+i+'">'+plate(x.ref?rangeText(x.ref):'Belum ada',x.year,isEV(x.c))+'<span>'+esc(nameOf(x.c))+'</span></button><button class="iconbtn" data-drop="'+i+'" aria-label="Keluarkan '+esc(nameOf(x.c))+'">'+icon('X')+'</button></th>').join('')+'</tr></thead><tbody>'+
  line('Jenis',x=>x.c.type+(isEV(x.c)?', listrik':''))+
  line('Titik tengah',x=>x.ref?fmt(mid(x.ref))+(x===cheap?'<small>Terendah</small>':''):'Belum ada')+
  line('Harga baru',x=>newText(x.fresh))+
  line('Dibanding baru',x=>{const v=versusNew(x.c,x.ref);return v==null?'Belum ada':percent(v)})+
  line('Uang muka '+k.dp+'%',x=>x.ref?fmt(installment(mid(x.ref)).down):'Belum ada')+
  line('Cicilan '+k.tenor/12+' tahun',x=>x.ref?fmt(installment(mid(x.ref)).monthly)+'<small>per bulan</small>':'Belum ada')+
  '</tbody></table></section><p class="hint">Cicilan memakai bunga flat '+String(k.rate).replace('.',',')+'% per tahun dari simulasi terakhir Anda. Ubah lewat detail kendaraan.</p><button class="linkbtn" id="cmpClear">Kosongkan Banding</button>'
 }
 for(const id of ['cmpAdd','cmpAdd2'])if($(id))$(id).onclick=()=>compareHooks.pick()
 const save=list=>{S.compare=list;write('compare',list);compareHooks.changed?.();renderCompare()}
 if($('cmpClear'))$('cmpClear').onclick=()=>save([])
 box.querySelectorAll('[data-drop]').forEach(b=>b.onclick=()=>save(S.compare.filter(x=>!(x.name===items[+b.dataset.drop].name&&x.year===items[+b.dataset.drop].year))))
 box.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{const x=items[+b.dataset.open];detail({...x.b},{compare:x})})
}
