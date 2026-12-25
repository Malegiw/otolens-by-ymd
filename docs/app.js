import {S,read,write,cars,autos,motorcycles,extras,modelOf,allIds,markets,refFor,availableYears,hasPrice,typeOf,nameOf,rate,fmt,itemPrice,priceRange,yearLabel,yearOf,dateVal,isEV,newPrice,newText,newRefs} from './data.js'
import {$,icon,esc,flag,kindIcon,toast,modal,option,seg} from './ui.js'
import {detail as showDetail,hooks,plate,toggleCompare,inCompare} from './detail.js'
import {renderCatalog,search} from './katalog.js'
import {renderCompare,compareHooks} from './banding.js'
import {shareImage,exportCSV,exportBackup,readBackup,applyBackup} from './bagikan.js'
import {parkir} from './parkir.js'

document.querySelectorAll('[data-ico]').forEach(b=>{b.insertAdjacentHTML('afterbegin',icon(b.dataset.ico));if(b.title)b.setAttribute('aria-label',b.title)})
const colors=['#c0fb58','#63e5ff','#ffce60','#fca6de','#c5b4ff']
const matchesFilter=b=>filter==='all'||typeOf(b)===filter
const shown=()=>boxes.filter(matchesFilter)
let filter='all',view='pindai'
const filters=[...$('filters').querySelectorAll('button')]
for(const btn of filters)btn.onclick=()=>{
 const prev=filter
 filter=btn.dataset.filter
 if(prev===filter)return
 saved=null
 if(placing)cancelMark()
 if(kind==='demo'&&(prev==='car'||filter==='car')){demo();return}
 paint()
}

let records=read('records',[]),saved=null
const photo=$('photo'),video=$('video'),freeze=$('freeze'),screen=$('screen'),sheet=$('sheet'),stage=$('stage')
let kind='demo',boxes=[],objectURL=null,live=false,display=true,expanded=false,placing=false,stamp=0,worker,ongoing=false,warning='',lastTick=0
let runTimer,requesting=0
const example=()=>filter!=='car'?[
 {x:.085,y:.55,w:.145,h:.29,vehicle:'motor',model:autos.length+1,color:0,mixed:true},
 {x:.35,y:.382,w:.278,h:.335,vehicle:'car',model:0,color:1,mixed:true},
 {x:.747,y:.54,w:.179,h:.32,vehicle:'motor',model:autos.length+2,color:2,mixed:true}
]:[{x:.057,y:.406,w:.217,h:.242,model:0,color:0},{x:.32,y:.404,w:.43,h:.447,model:1,color:1},{x:.754,y:.448,w:.215,h:.213,model:2,color:2}]
const source=()=>!freeze.hidden?freeze:!video.hidden?video:photo
const dims=s=>[s.naturalWidth||s.videoWidth||s.width,s.naturalHeight||s.videoHeight||s.height]
function thumb(b,width=180,aspect=1.34){
 const s=source(),[w,h]=dims(s),can=document.createElement('canvas')
 if(!w||!h)return ''
 const sw=Math.min(w,Math.max(w*b.w,h*b.h*aspect)*1.08),sh=Math.min(h,sw/aspect)
 const left=Math.min(w-sw,Math.max(0,w*(b.x+b.w/2)-sw/2))
 const top=Math.min(h-sh,Math.max(0,h*(b.y+b.h/2)-sh/2))
 can.width=width;can.height=Math.round(width*sh/sw)
 can.getContext('2d').drawImage(s,left,top,sw,sh,0,0,width,can.height)
 return can.toDataURL('image/jpeg',.88)
}
function busy(t,spin=true){$('busy').hidden=!t;$('busy').innerHTML=t?(spin?icon('LoaderCircle','spin'):'')+'<span>'+t+'</span>':'';screen.classList.toggle('scanning',!!t&&spin&&ongoing)}
function prefs(){
 filters.forEach(b=>b.setAttribute('aria-pressed',b.dataset.filter===filter))
 $('market').innerHTML=flag(S.market)+'<span class="country">'+markets[S.market].name+'</span>'+icon('ChevronDown')
 $('market').setAttribute('aria-label','Pasar '+markets[S.market].name)
 for(const c of ['IDR','USD'])$(c.toLowerCase()).setAttribute('aria-pressed',c===S.currency)
 $('fx').innerHTML=icon('ArrowRightLeft')+'1 USD = '+fmt(rate(),'IDR')+(S.manual?', manual':'')+icon('ChevronDown')
 $('cmpBadge').hidden=!S.compare.length;$('cmpBadge').textContent=S.compare.length
}
function layout(){
 if($('scans').hidden)return
 const [w,h]=dims(source()),W=screen.clientWidth,H=screen.clientHeight
 if(!w||!h||!W||!H)return
 let a=w/h
 const demo=kind==='demo'&&!expanded
 const fill=demo&&W/H>=1.49&&W/H<=1.81
 if(demo){stage.style.width=stage.style.height='100%'}
 else{stage.style.width=Math.min(W,H*a)+'px';stage.style.height=Math.min(H,W/a)+'px'}
 photo.style.objectFit=fill?'cover':'fill'
 const width=stage.clientWidth,height=stage.clientHeight
 let mw=width,mh=height
 if(fill){const scale=Math.max(width/w,height/h);mw=w*scale;mh=h*scale}
 if(!display||placing){$('markers').innerHTML='';return}
 let lines='',dots='',rects=[]
 const panel=$('markers')
 const selected=shown()
 panel.innerHTML=selected.map(b=>{
  const i=boxes.indexOf(b)
  const c=modelOf(b.model),n=itemPrice(b)
  const name=c?(esc(nameOf(c))+(kind!=='demo'&&!b.manual&&!b.example?'?':'')):(typeOf(b)==='motor'?'Motor ':'Mobil ')+(i+1)
  const price=c?priceRange(b):b.alt||!ongoing?'Pilih model':'Memindai…'
  return '<button class="plate tag'+(isEV(c)?' ev':'')+'" data-i="'+i+'" style="--c:'+colors[b.color]+'"><span class="n">'+name+'</span><b class="'+(n==null?'na':'')+'">'+price+'</b>'+(c?'<i>'+yearLabel(b)+'</i>':'')+'</button>'
 }).join('')
 const collides=(l,t,w,h)=>rects.some(r=>l<r.l+r.w+5&&l+w+5>r.l&&t<r.t+r.h+5&&t+h+5>r.t)
 const clip=(n,max,min=5)=>Math.max(min,Math.min(n,max))
 const isSmall=width<570
 panel.classList.toggle('tight',isSmall)
 const topBound=stage.offsetTop>60?5:(isSmall?49:68)
 const bottom=height-($('stream').hidden?6:64)
 const tagElements=[...panel.children]
 selected.forEach((b,k)=>{
  const i=boxes.indexOf(b)
  const col=colors[b.color],tag=tagElements[k],tw=tag.offsetWidth,th=tag.offsetHeight
  let x=clip((b.x+b.w*.49)*mw+(width-mw)/2,width-10,10),y=clip((b.y+b.h*.38)*mh+(height-mh)/2,height-10,10)
  let top=(b.y*mh+(height-mh)/2)-th-(isSmall?13:22)
  if((kind==='demo'||b.example)&&b.color<=2)top=height*((b.mixed?(width<570?[.37,.26,.37]:[.32,.235,.32]):width<570?[.428,.28,.453]:[.37,.245,.395])[b.color]||.32)-th
  let left=clip(x-tw/2,width-tw-6,6)
  top=clip(top,bottom-th,topBound)
  let best=null
  for(let t of [top,topBound,y+20,(b.y+b.h)*mh+(height-mh)/2+9,top-th-9,bottom-th,top+th+9]){
   t=clip(t,bottom-th,topBound)
   for(let dx of [0,-.18,.18,-.38,.38,-.6,.6,-1,1]){
    const l=clip(left+dx*tw,width-tw-6,6)
    if(!collides(l,t,tw,th)&&!(x>l-8&&x<l+tw+8&&y>t-14&&y<t+th+14)&&t+th<=bottom+1){
     best={l,t,w:tw,h:th};break
    }
   }
   if(best)break
  }
  if(!best){tag.hidden=true}else{
   const {l,t}=best
   rects.push(best)
   tag.style.left=l+'px';tag.style.top=t+'px'
   let xx=clip(x,l+tw-16,l+16),yy=t>y?t:t+th
   const mid=yy+(y-yy)*.55
   lines+='<path d="M'+xx+' '+yy+' V'+mid+' L'+x+' '+y+'" fill="none" stroke="'+col+'" stroke-width="1.6" stroke-linecap="round" style="filter:drop-shadow(0 1px 2px #0008)"/>'
  }
  dots+='<button aria-label="Detail kendaraan '+(i+1)+'" data-i="'+i+'" class="mark '+(best?'':'numbered')+'" style="--c:'+col+';left:'+x+'px;top:'+y+'px">'+(best?'':i+1)+'</button>'
 })
 panel.insertAdjacentHTML('afterbegin','<svg aria-hidden="true">'+lines+'</svg>')
 panel.insertAdjacentHTML('beforeend',dots)
}
function results(){
 const results=$('rows'), selected=shown()
 $('count').textContent=selected.length
 $('add').hidden=live||kind==='demo'||ongoing||boxes.length>=5
 $('sum').hidden=$('resultacts').hidden=!selected.length
 $('save').disabled=$('share').disabled=(!live&&ongoing)||!selected.length
 $('cmpAll').disabled=$('save').disabled||!selected.some(b=>modelOf(b.model))
 $('save').classList.toggle('saved',!!saved)
 $('save').innerHTML=saved?icon('BookmarkCheck')+'Tersimpan':icon('Bookmark')+'Simpan hasil'
 results.classList.toggle('long',selected.length>3)
 if(!selected.length){
  const msg=warning||(boxes.length?'Pilih Semua untuk melihat kendaraan lain.':'')||(ongoing?'Memeriksa gambar…':live?'Arahkan kamera ke kendaraan atau jeda di bagian yang jelas.':'Pastikan kendaraan terlihat jelas. Anda juga bisa menandainya sendiri.')
  results.innerHTML='<div class="empty">'+icon(ongoing||live?'ScanLine':filter==='motor'?'Motorbike':'Car')+'<h3>'+(ongoing?'Sedang memindai':warning?'Pindai manual':'Belum ada kendaraan')+'</h3><p>'+msg+'</p>'+(!live&&!ongoing&&boxes.length<5&&kind!=='demo'?'<button class="btn" id="manualAdd">'+icon('Plus')+'Tandai kendaraan</button>':'')+(warning?'<button class="linkbtn" id="retry">Coba pindai lagi</button>':'')+'</div>'
  return
 }
 let total=0,n=0
 results.innerHTML=selected.map(b=>{
  const i=boxes.indexOf(b)
  let c=modelOf(b.model),price=itemPrice(b)
  if(price!=null){total+=Math.round(price);n++}
  let preview=b.thumb||thumb(b,230)
  if(!live)b.thumb=preview
  return '<button class="car" data-i="'+i+'" style="--c:'+colors[b.color]+'"><img alt="" class="thumb" src="'+preview+'"><span class="desc"><b>'+(c?esc(nameOf(c)):(typeOf(b)==='motor'?'Motor ':'Mobil ')+(i+1))+'</b><span>'+(c?yearLabel(b)+', '+c.type+(kind!=='demo'&&!b.manual&&!b.example?', dugaan':''):b.alt?'Perlu konfirmasi':'Model belum dipilih')+'</span><strong>'+(price!=null?priceRange(b):c?(newPrice(c)?'Baru '+newText(newPrice(c)):'Belum ada harga'):ongoing&&!b.alt?'Memindai…':'Pilih model')+'</strong></span>'+icon('ChevronRight')+'</button>'
 }).join('')
 if(warning)results.insertAdjacentHTML('beforeend','<p class="hint">'+warning+'</p>')
 $('sum').innerHTML='<span>'+(n===selected.length?'Total estimasi':n?'Total '+n+' unit':'Harga acuan')+'</span><strong class="money">'+(n?fmt(total):'Belum tersedia')+'</strong>'
}
function paint(){
 prefs()
 const name=({demo:'Mode contoh',photo:'Foto',video:live?'Video':'Video dijeda',camera:live?'Kamera':'Foto kamera',history:'Tersimpan'})[kind]
 $('camera').innerHTML=icon('Camera')+(kind==='camera'?(live?'Jeda kamera':'Lanjut kamera'):'Buka kamera')
 $('mode').innerHTML=icon(({demo:'Image',photo:'Image',video:'Video',camera:'Camera',history:'Bookmark'})[kind])+name
 $('restore').hidden=kind==='demo'
 $('stream').hidden=kind!=='video'&&kind!=='camera'
 $('flip').hidden=kind!=='camera'
 $('torch').hidden=!torchTrack()||!live
 $('time').hidden=$('position').hidden=kind!=='video'
 $('play').innerHTML=icon(live?'Pause':'Play')+(kind==='camera'?(live?'Jeda':'Lanjut'):'')
 $('play').title=live?'Jeda':'Lanjut'
 $('play').setAttribute('aria-label',$('play').title)
 screen.classList.toggle('custom',kind!=='demo')
 const [w,h]=dims(source())
 screen.style.setProperty('--ar',w&&h?Math.max(.78,Math.min(1.5,w/h)):1.26)
 results();layout()
 if(view==='katalog')renderCatalog()
 if(view==='banding')renderCompare()
 if(view==='riwayat')renderHistory()
}
function setCurrency(c){if(c!==S.currency)saved=null;S.currency=c;write('currency',c);paint()}
$('idr').onclick=()=>setCurrency('IDR')
$('usd').onclick=()=>setCurrency('USD')
function toggleExpand(force){
 expanded=force??!expanded
 screen.classList.toggle('expanded',expanded)
 $('expand').innerHTML=icon(expanded?'Minimize':'Maximize')
 $('expand').title=expanded?'Perkecil':'Perbesar'
 $('expand').setAttribute('aria-label',$('expand').title)
 layout()
}
function showTags(v){
 display=v;$('eye').innerHTML=icon(v?'Eye':'EyeOff')
 $('eye').title=v?'Sembunyikan label':'Tampilkan label'
 $('eye').setAttribute('aria-label',$('eye').title)
 layout()
}
$('eye').onclick=()=>showTags(!display)
$('expand').onclick=()=>toggleExpand()
new ResizeObserver(layout).observe(screen)
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!sheet.open){if(placing)cancelMark();else if(expanded)toggleExpand(false)}})
function chooseMarket(){
 modal('Pasar harga','<div class="stack">'+Object.entries(markets).map(([m,v])=>option('choose-'+m,flag(m),v.name,allIds.filter(id=>modelOf(id).kind!=='motor'&&hasPrice(modelOf(id),m)).length+' mobil, '+allIds.filter(id=>modelOf(id).kind==='motor'&&hasPrice(modelOf(id),m)).length+' motor',m===S.market)).join('')+'</div><p>Pasar menentukan sumber harga. Rupiah dan dolar AS bisa dipakai di semua pasar.</p>')
 for(const m of Object.keys(markets))$('choose-'+m).onclick=()=>{
  if(m!==S.market){S.market=m;write('market',m);saved=null}
  sheet.close();paint()
 }
}
$('market').onclick=chooseMarket
$('settings').onclick=()=>settings()

let theme=read('theme','auto')
const lightNow=matchMedia('(prefers-color-scheme:light)')
function applyTheme(){
 if(theme==='auto')delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=theme
 document.querySelector('meta[name=theme-color]').content=(theme==='auto'?lightNow.matches:theme==='light')?'#f6f7f4':'#121314'
}
lightNow.addEventListener('change',applyTheme);applyTheme()

function settings(){
 modal('Pengaturan','<div class="field"><span>Tampilan</span>'+seg('themeSeg','Tampilan',[['auto','Otomatis','Auto'],['light','Terang','Sun'],['dark','Gelap','Moon']],theme)+'</div><div class="stack">'+option('country',icon('Globe'),'Pasar harga',markets[S.market].name)+option('exchange',icon('ArrowRightLeft'),'Kurs mata uang',fmt(rate(),'IDR')+' per USD, '+(S.manual?'manual':dateVal(S.rates.date)))+option('offline',icon('Offline'),'Simpan untuk offline','Katalog dan model lokal')+option('backup',icon('Archive'),'Cadangkan dan pulihkan','Pindahkan riwayat dan harga Anda ke perangkat lain')+option('method',icon('Info'),'Tentang OtoLens','Cara kerja dan sumber harga')+'</div>')
 $('themeSeg').onclick=e=>{const b=e.target.closest('button');if(!b)return;theme=b.dataset.v;write('theme',theme);applyTheme();$('themeSeg').querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b))}
 $('country').onclick=chooseMarket;$('exchange').onclick=exchange;$('method').onclick=method;$('offline').onclick=offlineSetup;$('backup').onclick=backup
}
function backup(){
 const own=Object.keys(S.custom).length
 modal('Cadangkan dan pulihkan','<p>Satu berkas berisi '+records.length+' riwayat, '+own+' harga yang Anda isi, '+S.fav.length+' model yang dipantau dan pilihan tampilan. Simpan berkasnya, lalu pulihkan di iPad, iPhone atau komputer lain.</p><div class="stack gap"><button class="btn primary" id="makeBackup">'+icon('Download')+'Buat berkas cadangan</button><button class="btn" id="loadBackup">'+icon('Upload')+'Pulihkan dari berkas</button></div><p id="backupMsg" class="hint" role="status">Riwayat yang sudah ada tidak dihapus saat memulihkan.</p>')
 $('makeBackup').onclick=async()=>{const r=await exportBackup();if(r!=='cancel'&&$('backupMsg'))$('backupMsg').textContent='Berkas cadangan dibuat.'}
 $('loadBackup').onclick=()=>$('restoreFile').click()
}
$('restoreFile').onchange=async e=>{
 const file=e.target.files[0];e.target.value=''
 if(!file)return
 const say=t=>{if($('backupMsg'))$('backupMsg').textContent=t;else toast(t)}
 let d
 try{d=readBackup(await file.text())}catch(err){say(err instanceof SyntaxError?'Berkas ini bukan cadangan OtoLens.':err.message);return}
 if(!applyBackup(d)){say('Penyimpanan penuh. Hapus sebagian riwayat lalu coba lagi.');return}
 location.reload()
}
function method(){
 modal('Tentang OtoLens','<h3>Cara memindai</h3><p>Buka kamera atau pilih foto maupun video. Pilih Semua untuk mendeteksi mobil dan motor sekaligus, atau pilih satu jenis. Arahkan kamera ke kendaraan yang tampak jelas. Video beresolusi rendah dapat menghasilkan dugaan yang keliru. Jeda pada gambar yang tajam, lalu ketuk label untuk memperbaiki model. Gunakan saat berhenti atau sebagai penumpang.</p><h3>Model dan tahun</h3><p>Label pada mode contoh sudah disiapkan. Tanda tanya pada label berarti dugaan. Media dipindai di perangkat dengan YOLOX dan CLIP, hasilnya dugaan dari '+cars.length+' model. '+extras.length+' model lain di katalog belum dikenal pemindai, tetapi bisa dipilih sendiri. Tahun yang muncul otomatis adalah tahun acuan harga, bukan tahun produksi. Ketuk label dan pilih tahun sesuai STNK.</p><h3>Harga bekas</h3><p>Dikumpulkan 24 sampai 25 Desember 2026 dari iklan dan pantauan Mobil123, OLX, Moladin, Bisnis.com, VIVA, Suara.com, Otosia, Carlist.my, Mudah.my, CARFAX dan Autotrader. Angkanya harga penawaran, sebagian bisa berupa harga kredit. Kondisi, lokasi, tipe dan jarak tempuh mengubah nilainya. Jika tahun tidak ada di data, harga dikosongkan. Anda bisa mengisinya sendiri.</p><h3>Harga baru</h3><p>'+newRefs.length+' model punya harga OTR Jakarta dari daftar yang terbit sampai Desember 2026. Tanggal tiap daftar tertulis di bagian Sumber. Harga tidak diperbarui otomatis.</p><h3>Privasi</h3><p>Foto dan video diproses di browser. Unduhan awal model sekitar 79 MB. Hanya hasil yang Anda simpan yang masuk ke riwayat lokal. Permintaan kurs ke Frankfurter tidak menyertakan foto.</p><button class="btn" id="testCar">Pindai ulang foto contoh dengan AI</button><p class="links"><a href="licenses/index.txt" target="_blank" rel="noopener">Komponen dan lisensi</a><a href="licenses/references.txt" target="_blank" rel="noopener">Referensi visual mobil</a><a href="licenses/motor.txt" target="_blank" rel="noopener">Referensi visual motor</a></p>',true)
}
sheet.addEventListener("click",async e=>{if(e.target.id==="testCar"){sheet.close();go('pindai');await demo();kind="photo";scanFrame()}})
$('info').onclick=method
async function refreshRates(){
 const ctrl=new AbortController(),limit=setTimeout(()=>ctrl.abort(),9000),rates=S.rates
 try{
  let rs=await Promise.all(['IDR','MYR'].map(c=>fetch('https://api.frankfurter.dev/v2/rate/USD/'+c,{signal:ctrl.signal}).then(r=>r.json())))
  if(rs.some((d,i)=>d.base!=='USD'||d.quote!==['IDR','MYR'][i]||!Number.isFinite(d.rate)||d.rate<=0||!/^\d{4}-\d\d-\d\d$/.test(d.date)))return false
  if(rs[0].date>=rates.date){rates.IDR=rs[0].rate;rates.date=rs[0].date}
  if(rs[1].date>=rates.myDate){rates.MYR=rs[1].rate;rates.myDate=rs[1].date}
  write('rates',rates);if(view==='pindai')paint();else prefs();return true
 }catch{return false}finally{clearTimeout(limit)}
}
function exchange(){
 modal('Kurs mata uang','<div class="well"><div class="between"><strong>1 USD</strong><b>'+fmt(rate(),'IDR')+'</b></div><p class="hint">'+(S.manual?'Kurs manual':'Frankfurter, '+dateVal(S.rates.date))+'. Pasar Malaysia memakai USD 1 = RM '+S.rates.MYR.toLocaleString('id-ID',{maximumFractionDigits:5})+', '+dateVal(S.rates.myDate)+'.</p></div><label class="field"><span>Kurs manual (Rp per USD)</span><input id="inputRate" type="number" min="1" max="1000000" inputmode="numeric" value="'+Math.round(rate())+'"></label><span id="msg" class="hint" role="status">Konversi tidak mengubah pasar harga</span><div class="stack gap"><button id="change" class="btn primary">Pakai kurs manual</button><button id="refresh" class="btn">'+icon('RefreshCw')+'Gunakan kurs otomatis</button></div>')
 $('change').onclick=()=>{
  const n=Number($('inputRate').value)
  if(!Number.isInteger(n)||n<1||n>1000000){$('msg').textContent='Masukkan 1 sampai 1.000.000 tanpa titik atau koma.';return}
  saved=null;S.manual=n;write('manual',n);paint();sheet.close();toast('Kurs manual tersimpan.')
 }
 $('refresh').onclick=async()=>{
  const b=$('refresh');b.disabled=true;b.textContent='Memperbarui kurs…'
  const ok=await refreshRates()
  if(!sheet.open||!b.isConnected)return
  saved=null;S.manual=0;write('manual',0);sheet.close();paint();toast(ok?'Kurs otomatis aktif.':'Pembaruan gagal. Memakai kurs tersimpan '+dateVal(S.rates.date)+'.')
 }
}
$('fx').onclick=exchange
function openBox(i){
 if(live)pause(false)
 const b=boxes[i];if(!b)return
 if(!modelOf(b.model))return picker(i)
 const desc=(kind==='demo'||b.example)&&!b.manual?'Label contoh.':b.manual?'Model Anda pilih sendiri.':'Dugaan AI. Periksa lagi modelnya.'
 showDetail(b,{index:i,photo:thumb(b,680,1.85),note:desc+' Cocokkan tahun dan varian dengan STNK.',
  alt:b.alt&&!b.manual?b.alt.filter(id=>id!==b.model).sort((p,q)=>hasPrice(modelOf(q),S.market)-hasPrice(modelOf(p),S.market)).slice(0,7):[],
  pick:id=>{b.model=id;delete b.year;delete b.yearConfirmed;b.manual=true;saved=null;paint();openBox(i)}})
}
hooks.changed=()=>{saved=null;paint()}
hooks.edit=i=>picker(i)
hooks.remove=i=>{const gone=boxes.splice(i,1)[0];saved=null;sheet.close();paint();toast('Label dihapus.','Urungkan',()=>{boxes.splice(i,0,gone);paint()})}
hooks.market=chooseMarket
hooks.compareChanged=prefs
compareHooks.changed=prefs
compareHooks.pick=()=>picker(null,null,id=>{const c=modelOf(id),year=yearOf({model:id});if(!inCompare(c.name,year))toggleCompare(c.name,year);renderCompare()})
/* Tiga pemakaian: ubah model sebuah label (i), beri model untuk tanda baru (newBox), atau pilih untuk Banding (pick). */
function picker(i=null,newBox=null,pick=null){
 const b=boxes[i]
 let category=b?typeOf(b):pick?'all':filter
 modal('Pilih model',seg('kinds','Jenis kendaraan',[['all','Semua'],['car','Mobil','Car'],['motor','Motor','Motorbike']],category)+'<label class="searchbox">'+icon('Search')+'<input id="search" type="search" placeholder="Cari merek atau model" aria-label="Cari merek atau model"></label><div id="choose" class="selectlist"></div>',true)
 const render=()=>{
  $('kinds').querySelectorAll('button').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.v===category))
  const q=$('search').value.trim()
  const matches=search(q,category).sort((a,d)=>Number(hasPrice(modelOf(d),S.market))-Number(hasPrice(modelOf(a),S.market))||modelOf(a).name.localeCompare(modelOf(d).name))
  const alt=!q&&b?.alt&&!b.manual?b.alt.filter(id=>matches.includes(id)):[]
  const row=id=>{
   const c=modelOf(id),p=itemPrice({model:id}),n=newPrice(c)
   return option('model-'+id,kindIcon(c),esc(nameOf(c)),p?priceRange({model:id})+', '+yearLabel({model:id}).toLowerCase():n?'Baru '+newText(n):availableYears(c).length?'Pilih tahun':'Belum ada acuan',b?.model===id)
  }
  $('choose').innerHTML=(alt.length?'<h3>Model yang mirip</h3>'+alt.map(row).join('')+'<h3>Semua model</h3>':'')+(matches.filter(id=>!alt.includes(id)).map(row).join('')||'<p class="hint">Model belum ada di katalog.</p>')
 }
 $('kinds').onclick=e=>{const btn=e.target.closest('button');if(btn){category=btn.dataset.v;render()}}
 $('search').oninput=render;render()
 $('choose').onclick=e=>{
  const key=e.target.closest('button')?.id
  if(!key)return
  const id=Number(key.slice(6))
  if(pick){sheet.close();pick(id);return}
  if(filter!=='all'&&filter!==(modelOf(id).kind||'car'))filter='all'
  if(newBox)boxes.push({...newBox,model:id,manual:true})
  else {if(b.model!==id){delete b.year;delete b.yearConfirmed}Object.assign(b,{model:id,manual:true})}
  saved=null;sheet.close();showTags(true);paint()
 }
}
function cancelMark(){placing=false;stage.style.cursor='';busy('');layout()}
function add(){
 if(placing){cancelMark();return}
 if(live||boxes.length>=5||ongoing)return
 placing=true;stage.style.cursor='crosshair';busy('Ketuk posisi kendaraan. Ketuk + lagi untuk batal.',false);layout()
}
$('add').onclick=add
stage.onclick=e=>{
 if(!placing)return
 const r=stage.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height
 const w=.25,h=Math.min(.32,w*r.width/r.height*.73)
 cancelMark()
 picker(null,{x:Math.min(1-w,Math.max(0,x-w/2)),y:Math.min(1-h,Math.max(0,y-h/2)),w,h,color:colors.findIndex((_,index)=>boxes.every(t=>t.color!==index))})
}
for(const el of [$('rows'),$('markers')]){
 el.onclick=e=>{
  if(e.target.closest('#manualAdd'))return add()
  if(e.target.closest('#retry'))return scanFrame()
  const target=e.target.closest('[data-i]')
  if(!target||placing)return
  if(ongoing&&!live){toast('Tunggu sampai pemindaian selesai.');return}
  openBox(+target.dataset.i)
 }
 el.onpointerover=e=>{
  const id=e.target.closest('[data-i]')?.dataset.i
  if(id!=null)document.querySelectorAll('[data-i]').forEach(t=>t.classList.toggle('hot',t.dataset.i===id))
 }
 el.onpointerleave=()=>document.querySelectorAll('.hot').forEach(t=>t.classList.remove('hot'))
}
function invalidate(){
 stamp++;ongoing=false;lastTick=0;clearTimeout(runTimer);busy('')
}
function stop(){
 invalidate();requesting++;placing=false;stage.style.cursor=''
 live=false;warning='';saved=null;boxes=[];showTags(true)
 video.pause()
 if(video.srcObject)video.srcObject.getTracks().forEach(t=>t.stop())
 video.srcObject=null
 video.onloadedmetadata=video.onloadeddata=video.onerror=null
 video.removeAttribute('src');video.load()
 video.hidden=true;freeze.hidden=true;photo.hidden=false
 if(objectURL){URL.revokeObjectURL(objectURL);objectURL=null}
}
async function demo(){
 stop();kind='demo'
 photo.src=filter==='car'?'assets/jakarta.jpg':'assets/traffic.jpg';photo.alt=filter==='car'?'Tiga mobil di jalan Jakarta':'Dua motor dan satu mobil di jalan Jakarta'
 boxes=example()
 await photo.decode().catch(()=>{})
 if(kind==='demo')paint()
}
const frameCanvas=document.createElement('canvas'),frameCtx=frameCanvas.getContext('2d',{willReadFrequently:true})
function capture(c,s,max){
 const [w,h]=dims(s)
 if(!(w&&h))return false
 const scale=Math.min(1,max/Math.max(w,h))
 c.width=Math.round(w*scale);c.height=Math.round(h*scale)
 c.getContext('2d').drawImage(s,0,0,c.width,c.height)
 return true
}
function failModel(){
 warning='Pengenal otomatis tidak tersedia. Tandai kendaraan dan pilih model secara manual.'
 busy('');ongoing=false
 if(live)pause(false)
 paint()
}
function engine(){
 if(worker)return worker
 worker=new Worker(new URL('vision.js',import.meta.url),{type:'module'})
 worker.onerror=()=>{worker?.terminate();worker=null;if(ongoing)failModel()}
 worker.onmessage=({data:d})=>{
  if(d.stamp!==undefined&&d.stamp!==stamp||!ongoing)return
  if(d.status){busy(d.status);return}
  boxes=d.boxes
  if(d.phase==='error'){
   warning=d.reason==='classifier'?'Model AI gagal dimuat. Ketuk kendaraan untuk memilih model.':'Deteksi gagal dimuat. Anda bisa menandai kendaraan secara manual.'
   if(live)pause(false)
   busy('');ongoing=false;paint();return
  }
  if(d.phase==='done'){
   busy('');ongoing=false
   if(live)runTimer=setTimeout(scanFrame,Math.max(65,340-(performance.now()-lastTick)))
  }
  results();layout()
 }
 return worker
}
function scanFrame(){
 if(ongoing||placing||kind==='demo'||kind==='history')return
 const s=source()
 if((s===video&&video.readyState<2)||!capture(frameCanvas,s,live?1280:1450)){
  if(live)runTimer=setTimeout(scanFrame,170)
  return
 }
 ongoing=true;warning='';lastTick=performance.now()
 if(!live){saved=null;boxes=[];busy('Mencari kendaraan…');paint()}
 const frame=frameCtx.getImageData(0,0,frameCanvas.width,frameCanvas.height)
 const active=cars.map((c,i)=>c.markets[S.market]?i:null).filter(i=>i!=null)
 const previous=boxes.map(({x,y,w,h,alt,model,color,seen,vehicle,year,yearConfirmed,manual})=>({x,y,w,h,alt,model,color,seen,vehicle,year,yearConfirmed,manual}))
 try{engine().postMessage({frame,active,previous,live,stamp,preferred:filter},[frame.data.buffer])}catch{failModel()}
}
function pause(analyze=true){
 if(!live)return
 invalidate();live=false;video.pause()
 if(capture(freeze,video,1650)){freeze.hidden=false;video.hidden=true}
 paint()
 if(analyze)scanFrame()
}
async function resume(){
 if(kind!=='camera'&&kind!=='video')return
 invalidate();cancelMark();saved=null;warning='';if(video.ended)boxes=[]
 if(video.ended)video.currentTime=0
 freeze.hidden=true;video.hidden=false
 try{const current=stamp;await video.play();if(current!==stamp)return;live=true;paint();scanFrame()}catch{live=false;paint();toast('Ketuk tombol putar untuk melanjutkan.')}
}
$('play').onclick=()=>live?pause():resume()
video.onended=()=>pause()
video.ontimeupdate=()=>{
 if(kind!=='video'||!Number.isFinite(video.duration))return
 $('time').max=video.duration;$('time').value=video.currentTime
 const clock=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
 $('position').textContent=clock(video.currentTime)+' / '+clock(video.duration)
}
$('time').oninput=e=>{
 if(live)pause(false)
 invalidate();saved=null;boxes=[]
 video.currentTime=+e.target.value
}
video.onseeked=()=>{
 if(kind==='video'&&!live&&video.paused&&!video.ended){
  capture(freeze,video,1650);freeze.hidden=false;video.hidden=true
  clearTimeout(runTimer);runTimer=setTimeout(scanFrame,200)
 }
}
function mediaError(){
 demo()
 modal('Media tidak dapat dibuka','<p>Format ini tidak terbaca di browser Anda. Coba foto JPEG atau PNG, atau video MP4 yang dapat diputar di perangkat ini.</p><button id="again" class="btn primary">Pilih media lain</button>')
 $('again').onclick=()=>{sheet.close();$('file').click()}
}
async function openFile(file){
 if(!file)return
 const isVideo=file.type.startsWith('video/')||/\.(mp4|mov|webm|m4v)$/i.test(file.name)
 if(!isVideo&&!file.type.startsWith('image/')&&!/\.(jpe?g|png|webp|heic|avif)$/i.test(file.name)){mediaError();return}
 stop()
 const cur=stamp
 objectURL=URL.createObjectURL(file)
 if(isVideo){
  kind='video';video.hidden=false;photo.hidden=true
  video.onerror=()=>{if(kind==='video')mediaError()}
  video.onloadeddata=()=>{if(kind==='video'&&cur===stamp){video.onloadeddata=null;resume()}}
  video.src=objectURL;video.load();paint();busy('Membuka video…')
 }else{
  kind='photo';photo.alt='Foto pilihan Anda';photo.src=objectURL
  try{await photo.decode();if(cur!==stamp)return;paint();scanFrame()}catch{if(cur===stamp)mediaError()}
 }
}
for(const name of ['file','snap'])$(name).onchange=e=>{const f=e.target.files[0];e.target.value='';openFile(f)}
$('import').onclick=()=>$('file').click()
$('restore').onclick=()=>demo()
screen.ondragover=e=>{e.preventDefault();$('drop').hidden=false}
screen.ondragleave=e=>{if(!screen.contains(e.relatedTarget))$('drop').hidden=true}
screen.ondrop=e=>{e.preventDefault();$('drop').hidden=true;openFile(e.dataTransfer.files[0])}
let facing='environment'
function cameraError(){
 modal('Kamera belum bisa dibuka','<p>Izinkan akses kamera di pengaturan browser. Jika Anda memakai pratinjau dalam aplikasi, buka tautan di Safari atau Chrome.</p><div class="stack"><button class="btn primary" id="native">'+icon('Camera')+'Ambil foto</button><button id="chooseFile" class="btn">'+icon('Images')+'Pilih dari galeri</button></div>')
 $('native').onclick=()=>{sheet.close();$('snap').click()}
 $('chooseFile').onclick=()=>{sheet.close();$('file').click()}
}
async function startCamera(){
 if(!navigator.mediaDevices?.getUserMedia){cameraError();return}
 if(kind==='camera'){await demo()}
 const ticket=++requesting
 busy('Menunggu izin kamera…')
 try{
  const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:facing},width:{ideal:1280},height:{ideal:720}}})
  if(ticket!==requesting){stream.getTracks().forEach(t=>t.stop());return}
  stop();kind='camera';photo.hidden=true;video.hidden=false
  video.srcObject=stream
  await resume()
  if(kind==='camera')toast('Gunakan saat berhenti atau sebagai penumpang.')
 }catch{if(ticket===requesting){busy('');if(kind==='demo'&&!boxes.length)demo();cameraError()}}
}
$('flip').onclick=()=>{facing=facing==='environment'?'user':'environment';startCamera()}
$('camera').onclick=()=>{if(kind==='camera'){if(live)pause();else resume()}else startCamera()}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&live)pause(false)
 if(document.hidden&&kind==='camera'&&video.srcObject){
  video.srcObject.getTracks().forEach(t=>t.stop());video.srcObject=null
  if(!freeze.hidden){kind='photo';paint()}else demo()
 }
})
window.addEventListener('pagehide',()=>video.srcObject?.getTracks().forEach(t=>t.stop()))
// Senter hanya muncul bila kamera dan browser mendukungnya.
let torchOn=false
const torchTrack=()=>{const t=kind==='camera'&&video.srcObject?.getVideoTracks()[0];return t&&t.getCapabilities?.().torch?t:null}
$('torch').onclick=async()=>{
 const t=torchTrack();if(!t)return
 try{await t.applyConstraints({advanced:[{torch:!torchOn}]});torchOn=!torchOn}catch{toast('Senter tidak bisa dinyalakan di kamera ini.')}
 $('torch').innerHTML=icon(torchOn?'TorchOff':'Torch');$('torch').title=torchOn?'Matikan senter':'Nyalakan senter';$('torch').setAttribute('aria-label',$('torch').title)
}

let clearLot=null
function renderHistory(){
 clearLot?.();clearLot=null
 const box=$('history')
 if(!records.length){
  box.innerHTML='<div class="pagehead"><h1>Riwayat</h1><p>Hasil yang Anda simpan di perangkat ini</p></div><div class="empty figure"><div id="lot"></div><p id="lotRead" data-rest="Belum ada hasil tersimpan. Pindai kendaraan, lalu ketuk Simpan hasil.">Belum ada hasil tersimpan. Pindai kendaraan, lalu ketuk Simpan hasil.</p><button id="first" class="btn primary">'+icon('ScanLine')+'Buka pemindai</button></div>'
  clearLot=parkir($('lot'),{bays:3,filled:0,read:$('lotRead')})
  $('first').onclick=()=>go('pindai');return
 }
 box.innerHTML='<div class="pagehead row"><div><h1>Riwayat</h1><p>'+records.length+' hasil tersimpan di perangkat ini</p></div><div class="hrow"><button class="btn" id="csv">'+icon('Sheet')+'Ekspor CSV</button><button class="btn" id="hbackup">'+icon('Archive')+'Cadangkan</button></div></div><div class="records">'+records.map((r,i)=>{
  const labels=r.boxes.map(b=>modelOf(b.model)?esc(nameOf(modelOf(b.model),r.market)):b.vehicle==='motor'?'Motor':'Mobil').join(', ')
  return '<article class="record"><button data-record="'+i+'"><img alt="" loading="lazy" src="'+r.image+'"><b>'+labels+'</b></button><div class="between"><span class="hint">'+markets[r.market].name+', '+new Date(r.id).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'})+'</span><strong>'+esc(r.total)+'</strong></div>'+(r.note?'<p class="rnote">'+esc(r.note)+'</p>':'')+'<div class="recacts"><button class="linkbtn" data-note="'+i+'">'+icon('Note')+(r.note?'Ubah catatan':'Tambah catatan')+'</button><button class="iconbtn" data-remove="'+i+'" aria-label="Hapus riwayat '+labels+'">'+icon('Trash2')+'</button></div></article>'
 }).join('')+'</div>'
 $('csv').onclick=()=>exportCSV(records);$('hbackup').onclick=backup
}

const views={pindai:'scans',katalog:'catalog',banding:'compare',riwayat:'history'}
function go(next,push=true){
 if(!views[next])next='pindai'
 if(next!=='pindai'){
  if(live)pause(false)
  if(kind==='camera'&&video.srcObject){
   video.srcObject.getTracks().forEach(t=>t.stop());video.srcObject=null
   if(!freeze.hidden)kind='photo';else demo()
  }
  requesting++
 }
 const moved=view!==next
 view=next
 for(const [k,id] of Object.entries(views)){
  $(id).hidden=k!==next
  if(k===next)$('nav-'+k).setAttribute('aria-current','page');else $('nav-'+k).removeAttribute('aria-current')
 }
 if(push&&moved)history.pushState(null,'',next==='pindai'?location.pathname+location.search:'#'+next)
 paint()
 if(moved)window.scrollTo(0,0)
}
document.querySelectorAll('nav [data-view]').forEach(b=>b.onclick=()=>go(b.dataset.view))
addEventListener('popstate',()=>{if(sheet.open)sheet.close();go(location.hash.slice(1)||'pindai',false)})
$('home').onclick=()=>{go('pindai');demo()}
$('save').onclick=()=>{
 if(saved){go('riwayat');return}
 if(live)pause(false)
 if(!shown().length||ongoing)return
 const c=document.createElement('canvas')
 if(!capture(c,source(),850))return
 let id=Date.now()
 const r={id,image:c.toDataURL('image/jpeg',.8),boxes:shown().map(({thumb,...b})=>({...b,example:kind==='demo'||!!b.example})),market:S.market,currency:S.currency,total:$('sum').querySelector('strong').textContent}
 const rs=[r,...records]
 if(!write('records',rs)){toast('Penyimpanan penuh atau dibatasi. Hapus sebagian riwayat lalu coba lagi.');return}
 records=rs;saved=id;results();toast('Tersimpan di Riwayat pada perangkat ini.')
}
$('share').onclick=async()=>{
 if(live)pause(false)
 if(!shown().some(b=>modelOf(b.model))){toast('Pilih model kendaraan dulu, lalu bagikan.');return}
 const s=source()
 try{const r=await shareImage(s,dims(s),shown(),colors);if(r==='saved')toast('Gambar tersimpan di folder unduhan.')}catch{toast('Gambar tidak bisa dibuat. Coba foto lain.')}
}
$('cmpAll').onclick=()=>{
 if(live)pause(false)
 let n=0
 for(const b of shown()){const c=modelOf(b.model),y=yearOf(b);if(c&&!inCompare(c.name,y)&&S.compare.length<3&&toggleCompare(c.name,y))n++}
 go('banding')
 if(!n&&S.compare.length>=3)toast('Banding sudah berisi tiga kendaraan.')
}
$('history').onclick=async e=>{
 const key=e.target.closest('button')?.dataset
 if(!key)return
 if(key.remove!=null){
  // Hapus langsung, bisa diurungkan.
  const at=+key.remove,gone=records[at],rs=records.filter((r,i)=>i!==at)
  if(!write('records',rs)){toast('Perubahan tidak bisa disimpan.');return}
  if(saved===gone.id)saved=null
  records=rs;renderHistory()
  toast('Riwayat dihapus.','Urungkan',()=>{const back=[...records];back.splice(at,0,gone);if(write('records',back)){records=back;if(view==='riwayat')renderHistory()}})
 }else if(key.note!=null){
  const r=records[+key.note]
  modal('Catatan','<form id="noteForm"><label class="field"><span>Misalnya nama penjual, lokasi atau harga tawar</span><textarea id="noteText" rows="4" maxlength="500">'+esc(r.note||'')+'</textarea></label><button class="btn primary">Simpan catatan</button></form>')
  $('noteText').focus()
  $('noteForm').onsubmit=ev=>{
   ev.preventDefault()
   const note=$('noteText').value.trim(),rs=records.map(x=>{if(x!==r)return x;const {note:_,...o}=x;return note?{...o,note}:o})
   if(write('records',rs)){records=rs;sheet.close();renderHistory()}else toast('Perubahan tidak bisa disimpan.')
  }
 }else if(key.record!=null){
  const r=records[+key.record]
  stop();filter='all';kind='history';photo.src=r.image;photo.alt='Hasil tersimpan'
  await photo.decode().catch(()=>{});boxes=structuredClone(r.boxes);S.market=r.market;S.currency=r.currency;saved=r.id
  go('pindai')
  toast('Harga ditampilkan dengan kurs aktif.')
 }
}
prefs()
await demo()
if(location.hash)go(location.hash.slice(1),false)
refreshRates()

// Beri tahu bila versi baru sudah terpasang di belakang layar.
function watchUpdate(reg){
 const had=!!navigator.serviceWorker.controller
 reg.addEventListener('updatefound',()=>{const w=reg.installing;w?.addEventListener('statechange',()=>{if(w.state==='activated'&&had)toast('Versi baru OtoLens siap.','Muat ulang',()=>location.reload())})})
 return reg
}
const swReady='serviceWorker' in navigator?navigator.serviceWorker.register('./sw.js').then(watchUpdate).then(()=>navigator.serviceWorker.ready).catch(()=>null):Promise.resolve(null)
async function offlineSetup(){
 if(live)pause(false)
 modal('Gunakan offline','<p>Simpan katalog dan halaman terlebih dahulu. Untuk kamera offline, simpan model pengenal sekitar 79 MB juga. Penyimpanan dapat dibersihkan oleh iOS.</p><div id="offlineStatus" role="status" class="well">Memeriksa penyimpanan…</div><div class="stack gap"><button id="saveCatalog" class="btn primary">Simpan katalog</button><button id="saveVision" class="btn">Simpan katalog dan model kamera</button></div>')
 const status=$('offlineStatus'),reg=await swReady
 if(!reg||!reg.active){status.textContent='Penyimpanan offline tidak tersedia pada browser ini. Buka di Safari.';return}
 const cacheTask=async(full)=>{
  const port=new MessageChannel()
  $('saveCatalog').disabled=$('saveVision').disabled=true
  port.port1.onmessage=({data:d})=>{if(!status.isConnected)return;status.textContent=d.text;if(d.done){$('saveCatalog').disabled=$('saveVision').disabled=false;port.port1.close()}}
  reg.active.postMessage({type:full?'full':'catalog'},[port.port2])
 }
 const port=new MessageChannel()
 port.port1.onmessage=({data:d})=>{if(status.isConnected)status.textContent=d.text;port.port1.close()}
 reg.active.postMessage({type:'status'},[port.port2])
 $('saveCatalog').onclick=()=>cacheTask(false);$('saveVision').onclick=()=>cacheTask(true)
}
