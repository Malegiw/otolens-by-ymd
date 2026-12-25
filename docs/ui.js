// Potongan antarmuka yang dipakai semua halaman.
import {icons} from './icons.js'
import {fmt,S} from './data.js'
export const $=id=>document.getElementById(id)
export const icon=(n,c='')=>'<svg class="'+c+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[n]+'</svg>'
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
export const kindIcon=c=>icon(c?.kind==='motor'?'Motorbike':'Car')
export const flag=m=>'<span class="flag '+m+'" aria-hidden="true">'+(m==='id'?'':'<svg viewBox="0 0 24 16" preserveAspectRatio="none"><rect width="24" height="16" fill="white"/><path stroke="#e23242" stroke-width="1.25" d="M0 .6H24 M0 3H24 M0 5.4H24 M0 7.8H24 M0 10.2H24 M0 12.6H24 M0 15H24"/><rect width="12" height="9" fill="#203d88"/>'+(m==='my'?'<circle cx="5" cy="4.5" r="3" fill="#fcde45"/><circle cx="6" cy="4.5" r="2.6" fill="#203d88"/><circle cx="8" cy="4.5" r="1.6" fill="#fcde45"/>':'<path stroke="white" stroke-width="1.1" stroke-dasharray="1.1 1.2" d="M1 1.6H12 M2 3.5H12 M1 5.4H12 M2 7.3H12"/>')+'</svg>')+'</span>'

let toastTimer
export function toast(text,action,run){
 clearTimeout(toastTimer)
 const n=$('note')
 n.hidden=false;n.textContent=text
 if(action){
  const b=document.createElement('button')
  b.textContent=action;b.onclick=()=>{n.hidden=true;run()}
  n.append(b)
 }
 toastTimer=setTimeout(()=>n.hidden=true,action?7000:3700)
}

const sheet=$('sheet')
/* wide: panel samping di layar lebar. Tanpa wide: dialog kecil. Di ponsel keduanya menjadi lembar bawah. */
export function modal(title,body,wide=false){
 sheet.classList.toggle('panel',wide)
 sheet.innerHTML='<div class="dialogHead"><span class="grab" aria-hidden="true"></span><h2 id="heading">'+title+'</h2><button class="iconbtn" aria-label="Tutup" id="close">'+icon('X')+'</button></div><div class="content">'+body+'</div>'
 if(!sheet.open)sheet.showModal()
 sheet.querySelector('.content').scrollTop=0
 $('close').onclick=()=>sheet.close()
}
sheet.addEventListener('click',e=>{
 const r=sheet.getBoundingClientRect()
 if(e.target===sheet&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))sheet.close()
})
// Lembar bawah bisa ditarik turun dari kepalanya untuk ditutup.
let drag=null
const phone=matchMedia('(max-width:760px)')
sheet.addEventListener('pointerdown',e=>{
 if(!phone.matches||!e.target.closest('.dialogHead')||e.target.closest('button'))return
 drag={y:e.clientY,t:e.timeStamp,d:0}
 e.target.closest('.dialogHead').setPointerCapture(e.pointerId)
 sheet.style.transition='none'
})
sheet.addEventListener('pointermove',e=>{if(drag){drag.d=Math.max(0,e.clientY-drag.y);sheet.style.transform='translateY('+drag.d+'px)'}})
for(const type of ['pointerup','pointercancel'])sheet.addEventListener(type,e=>{
 if(!drag)return
 const {d,t}=drag;drag=null
 sheet.style.transition=sheet.style.transform=''
 if(type==='pointerup'&&(d>120||d/(e.timeStamp-t)>.8&&d>30))sheet.close()
})

export function option(id,ico,title,desc,selected=false){
 return '<button id="'+id+'" class="option '+(selected?'selected':'')+'">'+ico+'<span class="desc"><b>'+title+'</b><span>'+desc+'</span></span>'+icon(selected?'Check':'ChevronRight')+'</button>'
}
export const seg=(id,label,items,value)=>'<div class="seg" id="'+id+'" role="group" aria-label="'+label+'">'+items.map(([v,t,ico])=>'<button data-v="'+v+'" aria-pressed="'+(String(v)===String(value))+'">'+(ico?icon(ico):'')+'<span>'+t+'</span></button>').join('')+'</div>'

// Kolom uang: titik ribuan muncul saat mengetik, kursor tetap di belakang angka yang sama.
export function moneyField(input,onChange){
 const sep=S.currency==='USD'?'en-US':'id-ID'
 const digits=s=>s.replace(/\D/g,'').slice(0,13)
 input.inputMode='numeric';input.autocomplete='off'
 input.addEventListener('input',()=>{
  const after=digits(input.value.slice(input.selectionStart)).length,d=digits(input.value)
  input.value=d?Number(d).toLocaleString(sep):''
  let p=input.value.length,k=after
  while(k>0&&p>0){p--;if(/\d/.test(input.value[p]))k--}
  input.setSelectionRange(p,p)
  onChange(d?Number(d):null)
 })
}
export const moneyValue=n=>n?Math.round(n).toLocaleString(S.currency==='USD'?'en-US':'id-ID'):''
export const symbol=()=>S.currency==='USD'?'$':'Rp'

/* Grafik rentang harga. rows: {id,label,low,high,text,cls,pressed}. Semua baris memakai satu skala. */
export function rangeChart(rows,label){
 const lo=Math.min(...rows.map(r=>r.low)),hi=Math.max(...rows.map(r=>r.high))
 const pad=(hi-lo||hi)*.08,a=Math.max(0,lo-pad),span=hi+pad-a
 return '<div class="chart" role="group" aria-label="'+label+'">'+rows.map(r=>{
  const tag=r.pressed===undefined?'div':'button'
  return '<'+tag+' class="crow '+(r.cls||'')+'"'+(tag==='button'?' data-row="'+r.id+'" aria-pressed="'+r.pressed+'"':'')+'><span class="cl">'+r.label+'</span><span class="ct" aria-hidden="true"><i style="left:'+((r.low-a)/span*100).toFixed(2)+'%;width:'+Math.max(1.6,(r.high-r.low)/span*100).toFixed(2)+'%"></i></span><span class="cv">'+r.text+'</span></'+tag+'>'
 }).join('')+'</div>'
}

// Simpan berkas: lembar bagikan di ponsel, unduhan biasa di komputer.
export async function saveFile(blob,name,title){
 const file=new File([blob],name,{type:blob.type})
 if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[file]})){
  try{await navigator.share({files:[file],title});return 'shared'}catch(e){if(e.name==='AbortError')return 'cancel'}
 }
 const a=document.createElement('a')
 a.href=URL.createObjectURL(blob);a.download=name
 document.body.append(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(a.href),20000)
 return 'saved'
}
export {fmt}
