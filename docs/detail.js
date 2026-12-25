// Panel detail satu kendaraan: harga per tahun, cek penawaran, cicilan, daftar cek dan sumber.
import {S,read,write,markets,modelOf,refFor,usedRef,availableYears,yearOf,newPrice,nameOf,customKey,itemPrice,local,toMarket,mid,fmt,rangeText,newText,dateVal,monthVal,versusNew,percent,installment,isEV,NEW_YEAR} from './data.js'
import {$,icon,esc,modal,toast,moneyField,moneyValue,symbol,rangeChart,seg} from './ui.js'

// Diisi app.js supaya modul ini tidak perlu tahu soal kamera dan riwayat.
export const hooks={changed(){},edit(){},remove(){},market(){},compareChanged(){}}

export const plate=(text,year,ev,cls='')=>'<span class="plate '+(ev?'ev ':'')+cls+'"><b>'+text+'</b><i>'+year+'</i></span>'

/* Banding dan pantauan memakai nama model, jadi tetap benar walau daftar katalog bertambah. */
export const inCompare=(name,year)=>S.compare.some(x=>x.name===name&&x.year===year)
export function toggleCompare(name,year){
 if(inCompare(name,year))S.compare=S.compare.filter(x=>!(x.name===name&&x.year===year))
 else{
  if(S.compare.length>=3){toast('Paling banyak tiga kendaraan. Keluarkan satu dari Banding dulu.');return false}
  S.compare=[...S.compare,{name,year}]
 }
 write('compare',S.compare);hooks.compareChanged();return true
}
export function toggleFav(name){
 S.fav=S.fav.includes(name)?S.fav.filter(n=>n!==name):[...S.fav,name]
 write('fav',S.fav)
}

export function verdict(v,ref){
 let lo=local(ref.low),hi=local(ref.high)
 const m=(lo+hi)/2
 if(lo===hi){lo*=.95;hi*=1.05}
 const gap=v-m,diff=Math.abs(gap)<1?'Sama dengan titik tengah acuan':fmt(Math.abs(gap))+' '+(gap<0?'di bawah':'di atas')+' titik tengah acuan ('+percent(Math.round(gap/m*100))+')'
 if(v<lo*.85)return {tone:'bad',ico:'CircleAlert',title:'Jauh di bawah acuan',text:diff+'. Cek surat, nomor rangka, bekas banjir dan tabrakan sebelum membayar.',lo,hi}
 if(v<lo)return {tone:'warn',ico:'Info',title:'Di bawah acuan',text:diff+'. Bisa jadi harga bagus. Tanyakan alasannya dan cek kondisinya.',lo,hi}
 if(v<=hi)return {tone:'good',ico:'CircleCheck',title:'Dalam kisaran acuan',text:diff+'.',lo,hi}
 if(v<=hi*1.1)return {tone:'warn',ico:'Info',title:'Sedikit di atas acuan',text:diff+'. Masih ada ruang menawar.',lo,hi}
 return {tone:'bad',ico:'CircleAlert',title:'Jauh di atas acuan',text:diff+'. Bandingkan dengan unit lain dulu.',lo,hi}
}

const carChecks=['Nomor rangka dan mesin sama dengan STNK dan BPKB','Pajak tahunan masih hidup, denda sudah dihitung','Tidak ada karat atau lumpur di rel jok dan bawah karpet','Celah pintu, kap dan bagasi rata, tidak ada bekas las di pilar','Mesin dingin mudah hidup, asap knalpot tidak putih atau biru','Perpindahan transmisi halus saat maju dan mundur','Tidak ada bunyi dari kaki-kaki di jalan bergelombang','AC, kaca, lampu dan panel instrumen berfungsi','Odometer cocok dengan buku servis, setir dan pedal']
const bikeChecks=['Nomor rangka dan mesin sama dengan STNK dan BPKB','Pajak tahunan masih hidup, denda sudah dihitung','Rangka lurus, tidak ada bekas las atau cat ulang','Mesin dingin mudah hidup, asap knalpot tidak putih atau biru','Tarikan halus, CVT atau kopling tidak selip','Rem, garpu depan dan suspensi belakang tidak bocor','Setang lurus saat dilepas pelan di jalan rata','Lampu, klakson, starter dan speedometer berfungsi','Kunci asli dan cadangan lengkap']
const evCheck='Hasil cek kesehatan baterai dan sisa garansinya ada'
let checks=read('checks',{})

let ctx=null
export function detail(b,opt={}){
 const c=modelOf(b.model)
 ctx={b,c,opt,offer:null,creditOpen:false,checkOpen:false,ownOpen:false}
 modal(esc(nameOf(c)),'',true)
 render()
}
function set(year){
 ctx.b.year=year;ctx.b.yearConfirmed=true;ctx.ownOpen=false
 hooks.changed(ctx.b,ctx.opt.index);render('[data-row="'+year+'"]')
}
function sources(c,ref){
 const out=[],m=markets[S.market]
 if(ref&&ref.kind!=='own'&&ref.kind!=='new'){
  const name=ref.source||m.source
  out.push('<li><span>'+(ref.basis||'Kisaran iklan bekas')+'. '+(ref.asOf?'Data '+monthVal(ref.asOf)+', diakses ':'Diakses ')+dateVal(ref.date||'2026-12-24')+'.</span><span class="links"><a href="'+ref.url+'" target="_blank" rel="noreferrer">'+name+(ref.more?' 1':'')+'</a>'+(ref.more?'<a href="'+ref.more+'" target="_blank" rel="noreferrer">'+name+' 2</a>':'')+'</span></li>')
 }
 const n=newPrice(c)
 if(n)out.push('<li><span>Harga baru '+n.region+'. Data '+monthVal(n.asOf)+', diakses '+dateVal(n.date)+'.</span><span class="links"><a href="'+n.url+'" target="_blank" rel="noreferrer">'+n.source+'</a></span></li>')
 return out.length?'<section><h3>Sumber</h3><ul class="sources">'+out.join('')+'</ul></section>':''
}
function render(focus){
 const {b,c,opt}=ctx,box=$('sheet').querySelector('.content'),top=box.scrollTop
 const year=yearOf(b),ref=refFor(b),m=markets[S.market],n=newPrice(c),years=availableYears(c),ev=isEV(c)
 const vs=versusNew(c,ref),inBox=opt.index!=null
 const others=Array.from({length:year?57:0},(_,k)=>NEW_YEAR-k).filter(y=>!years.includes(y))
 const kindText=ref?.kind==='own'?'Harga yang Anda isi':ref?.kind==='new'?'Harga baru '+n.region:'Kisaran harga iklan bekas di '+m.name
 const rows=years.map(y=>{
  const r=refFor({model:b.model,year:y})
  return {id:y,label:r.kind==='new'?'Baru':y,low:local(r.low),high:local(r.high),text:newText(r),cls:r.kind==='new'?'new':r.kind==='own'?'own':'',pressed:y===year}
 })
 const list=(c.kind==='motor'?bikeChecks:carChecks).concat(ev?evCheck:[]),done=checks[c.name]||[]
 const alt=opt.alt?.length?'<section><h3>Bukan ini? Pilih model yang mirip</h3><div class="chips">'+opt.alt.map(id=>'<button class="chip" data-model="'+id+'">'+esc(nameOf(modelOf(id)))+'</button>').join('')+'</div></section>':''

 box.innerHTML=
 (opt.photo?'<img class="detailPhoto" src="'+opt.photo+'" alt="Kendaraan yang dipilih">':'')+
 '<div class="lead">'+plate(ref?rangeText(ref):'Belum ada harga',year,ev,'big')+'<p>'+(ref?kindText+(ref.variant?', '+ref.variant:''):'Belum ada acuan '+m.name+' untuk tahun '+year)+'</p></div>'+
 (opt.note?'<p class="hint">'+opt.note+'</p>':'')+
 alt+
 (ref||n?'<dl class="stats"><div><dt>Titik tengah</dt><dd>'+(ref?fmt(mid(ref)):'Belum ada')+'</dd></div><div><dt>Harga baru</dt><dd>'+newText(n)+'</dd></div><div><dt>Dibanding baru</dt><dd>'+(vs==null?'Belum ada':percent(vs))+'</dd></div></dl>':'')+
 '<section><h3>Harga per tahun</h3>'+(rows.length?'<p class="hint">Pilih tahun sesuai STNK</p>'+rangeChart(rows,'Kisaran harga per tahun'):'<p class="hint">Model ini belum punya acuan di '+m.name+'</p>')+
 '<div class="pair"><label class="field"><span>Tahun lain</span><select id="yearSelect"><option value="">'+(years.includes(year)?'Pilih tahun':year)+'</option>'+others.map(y=>'<option value="'+y+'">'+y+'</option>').join('')+'</select></label><button class="btn" id="ownOpen" aria-expanded="'+ctx.ownOpen+'">'+icon('Pencil')+(ref?.kind==='own'?'Ubah harga Anda':'Isi harga sendiri')+'</button></div>'+
 (ctx.ownOpen?ownForm(c,year,ref):'')+
 (!rows.length?'<button class="btn" id="otherMarket">'+icon('Globe')+'Pilih pasar lain</button>':'')+'</section>'+
 (ref?'<section><h3>Cek harga penawaran</h3><label class="field"><span>Harga dari penjual untuk '+esc(nameOf(c))+' '+year+'</span><span class="money"><em>'+symbol()+'</em><input id="offer" placeholder="'+moneyValue(mid(ref))+'" value="'+moneyValue(ctx.offer)+'"></span></label><div id="verdict" aria-live="polite"></div></section>':'')+
 (ref?'<details id="creditBox" '+(ctx.creditOpen?'open':'')+'><summary>'+icon('Calculator')+'Simulasi cicilan'+icon('ChevronDown')+'</summary><div class="fold">'+creditForm()+'</div></details>':'')+
 '<details id="checkBox" '+(ctx.checkOpen?'open':'')+'><summary>'+icon('Checklist')+'<span>Daftar cek sebelum beli</span><small id="checkCount">'+done.length+' dari '+list.length+'</small>'+icon('ChevronDown')+'</summary><div class="fold checks">'+list.map((t,k)=>'<label><input type="checkbox" value="'+k+'" '+(done.includes(k)?'checked':'')+'><span>'+t+'</span></label>').join('')+'</div></details>'+
 sources(c,ref)+
 '<div class="actions"><button class="btn" id="toCompare" aria-pressed="'+inCompare(c.name,year)+'">'+icon('Compare')+(inCompare(c.name,year)?'Ada di Banding':'Bandingkan')+'</button><button class="btn" id="toFav" aria-pressed="'+S.fav.includes(c.name)+'">'+icon(S.fav.includes(c.name)?'BookmarkCheck':'Bookmark')+(S.fav.includes(c.name)?'Dipantau':'Pantau')+'</button>'+
 (inBox?'<button class="btn" id="edit">'+icon('Pencil')+'Ubah model</button><button id="deleteCar" class="btn danger">'+icon('Trash2')+'Hapus label</button>':'')+'</div>'
 box.scrollTop=top

 box.querySelectorAll('[data-row]').forEach(el=>el.onclick=()=>set(Number(el.dataset.row)))
 box.querySelectorAll('[data-model]').forEach(el=>el.onclick=()=>opt.pick(Number(el.dataset.model)))
 $('yearSelect').onchange=e=>{if(e.target.value)set(Number(e.target.value))}
 $('ownOpen').onclick=()=>{ctx.ownOpen=!ctx.ownOpen;render(ctx.ownOpen?'#ownLow':'#ownOpen')}
 if($('otherMarket'))$('otherMarket').onclick=hooks.market
 if(ctx.ownOpen)bindOwn(c,year)
 if(ref){
  moneyField($('offer'),v=>{ctx.offer=v;showVerdict(ref);if($('creditPrice')&&!ctx.priceEdited){$('creditPrice').value=moneyValue(v||mid(ref));showCredit()}})
  showVerdict(ref);bindCredit(ref)
  $('creditBox').ontoggle=e=>ctx.creditOpen=e.target.open
 }
 $('checkBox').ontoggle=e=>ctx.checkOpen=e.target.open
 box.querySelector('.checks').onchange=()=>{
  const on=[...box.querySelectorAll('.checks input:checked')].map(i=>Number(i.value))
  checks={...checks,[c.name]:on};if(!on.length)delete checks[c.name]
  write('checks',checks);$('checkCount').textContent=on.length+' dari '+list.length
 }
 $('toCompare').onclick=()=>{if(toggleCompare(c.name,year))render('#toCompare')}
 $('toFav').onclick=()=>{toggleFav(c.name);hooks.changed(b,opt.index);render('#toFav')}
 if(inBox){$('edit').onclick=()=>hooks.edit(opt.index);$('deleteCar').onclick=()=>hooks.remove(opt.index)}
 if(focus)box.querySelector(focus)?.focus({preventScroll:true})
}

function ownForm(c,year,ref){
 const own=S.custom[customKey(c,year)]
 return '<form id="ownForm" class="well"><p class="hint">Harga ini dipakai di label kamera, katalog dan banding untuk '+esc(nameOf(c))+' '+year+'. Hanya tersimpan di perangkat ini.</p><div class="pair"><label class="field"><span>Terendah</span><span class="money"><em>'+symbol()+'</em><input id="ownLow" value="'+moneyValue(own?local(own.low):null)+'"></span></label><label class="field"><span>Tertinggi</span><span class="money"><em>'+symbol()+'</em><input id="ownHigh" value="'+moneyValue(own?local(own.high):null)+'"></span></label></div><p class="error" id="ownError" role="alert" hidden></p><div class="hrow"><button class="btn primary">Simpan harga</button>'+(own?'<button type="button" class="btn danger" id="ownRemove">Hapus harga Anda</button>':'')+'</div></form>'
}
function bindOwn(c,year){
 const v={low:null,high:null},key=customKey(c,year),own=S.custom[key]
 if(own){v.low=local(own.low);v.high=local(own.high)}
 moneyField($('ownLow'),x=>v.low=x);moneyField($('ownHigh'),x=>v.high=x)
 const save=next=>{S.custom=next;if(!write('custom',next))toast('Penyimpanan penuh. Harga hanya berlaku sampai aplikasi ditutup.');ctx.ownOpen=false;hooks.changed(ctx.b,ctx.opt.index);render('#ownOpen')}
 $('ownForm').onsubmit=e=>{
  e.preventDefault()
  const low=v.low,high=v.high||v.low
  if(!low||high<low){$('ownError').hidden=false;$('ownError').textContent=low?'Harga tertinggi harus sama atau lebih besar dari terendah.':'Isi harga terendah dulu.';return}
  const d=new Date(),date=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')
  save({...S.custom,[key]:{low:Math.round(toMarket(low)),high:Math.round(toMarket(high)),date}})
 }
 if($('ownRemove'))$('ownRemove').onclick=()=>{const next={...S.custom};delete next[key];save(next)}
}

function showVerdict(ref){
 const out=$('verdict'),v=ctx.offer
 if(!v){out.innerHTML='';return}
 const r=verdict(v,ref),a=Math.min(r.lo*.7,v*.95),z=Math.max(r.hi*1.3,v*1.05),at=x=>((x-a)/(z-a)*100).toFixed(2)
 out.innerHTML='<div class="gauge" aria-hidden="true"><i class="zone" style="left:'+at(r.lo)+'%;width:'+(at(r.hi)-at(r.lo)).toFixed(2)+'%"></i><b class="'+r.tone+'" style="left:'+at(v)+'%"></b></div><p class="verdict '+r.tone+'">'+icon(r.ico)+'<span><strong>'+r.title+'</strong>'+r.text+'</span></p>'
}

function creditForm(){
 const k=S.credit
 return '<label class="field"><span>Harga kendaraan</span><span class="money"><em>'+symbol()+'</em><input id="creditPrice"></span></label><label class="field"><span class="between">Uang muka<output id="dpOut"></output></span><input id="dp" type="range" min="10" max="70" step="5" value="'+k.dp+'"></label><div class="field"><span>Tenor</span>'+seg('tenor','Tenor',[12,24,36,48,60].map(t=>[t,t/12+' th']),k.tenor)+'</div><label class="field"><span>Bunga flat per tahun (%)</span><input id="rate" type="number" inputmode="decimal" min="0" max="60" step="0.1" value="'+k.rate+'"></label><div class="monthly"><span>Cicilan per bulan</span><strong id="monthly"></strong></div><dl class="stats two"><div><dt>Total bunga</dt><dd id="interest"></dd></div><div><dt>Total dibayar</dt><dd id="totalPay"></dd></div></dl><p class="hint">Bunga 6% hanya contoh. Ganti dengan angka dari leasing. Belum termasuk asuransi, provisi dan biaya admin.</p>'
}
let creditPrice=0
function bindCredit(ref){
 creditPrice=ctx.offer||mid(ref)
 $('creditPrice').value=moneyValue(creditPrice)
 moneyField($('creditPrice'),v=>{ctx.priceEdited=true;creditPrice=v||0;paintCredit()})
 const save=()=>{write('credit',S.credit);paintCredit()}
 $('dp').oninput=e=>{S.credit={...S.credit,dp:Number(e.target.value)};save()}
 $('tenor').onclick=e=>{
  const t=e.target.closest('button');if(!t)return
  S.credit={...S.credit,tenor:Number(t.dataset.v)}
  $('tenor').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===t));save()
 }
 $('rate').oninput=e=>{const n=Number(e.target.value);if(e.target.value===''||!(n>=0&&n<=60))return;S.credit={...S.credit,rate:n};save()}
 paintCredit()
}
function showCredit(){creditPrice=Number($('creditPrice').value.replace(/\D/g,''));paintCredit()}
function paintCredit(){
 const r=installment(creditPrice)
 $('dpOut').textContent=S.credit.dp+'%, '+fmt(r.down)
 $('monthly').textContent=fmt(r.monthly)
 $('interest').textContent=fmt(r.interest);$('totalPay').textContent=fmt(r.total)
}
export {itemPrice,usedRef}
