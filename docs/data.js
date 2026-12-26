// Katalog, acuan harga, kurs dan format angka. Tidak menyentuh tampilan.
export const read=(key,def)=>{try{return JSON.parse(localStorage.getItem('oto1.'+key))??def}catch{return def}}
export function write(key,v){try{localStorage.setItem('oto1.'+key,JSON.stringify(v));return true}catch{return false}}

export const [autos,motorcycles,yearRefs,extras,newRefs]=await Promise.all(['cars.json','motor.json','years.json','katalog.json','baru.json'].map(f=>fetch(f).then(r=>{if(!r.ok)throw Error(f);return r.json()})))

// Urutan cars sama dengan urutan kelas pengenal dan dipakai riwayat lama. Jangan diubah.
export const cars=[...autos,...motorcycles]
// Model tambahan di katalog.json bernomor mulai dari 1000 agar tidak bertabrakan dengan daftar lama.
export const EXTRA=1000
export const modelOf=id=>id==null?undefined:id>=EXTRA?extras[id-EXTRA]:cars[id]
export const allIds=[...cars.keys(),...extras.map((_,i)=>EXTRA+i)]
const idByName=new Map(allIds.map(id=>[modelOf(id).name,id]))
export const idOf=name=>idByName.get(name)
const EV=new Set(['Hyundai Ioniq 5','Wuling Air EV','Tesla Model 3','Tesla Model Y'])
export const isEV=c=>!!c&&(c.ev===true||EV.has(c.name))

export const markets={id:{name:'Indonesia',source:'Mobil123',code:'IDR'},my:{name:'Malaysia',source:'Carlist.my',code:'MYR'},us:{name:'Amerika Serikat',source:'CARFAX',code:'USD'}}
// Tahun kendaraan baru pada daftar harga OTR di baru.json.
export const NEW_YEAR=2026

export const S={
 market:read('market','id'),
 currency:read('currency','IDR'),
 rates:read('rates',{IDR:18431,MYR:4.174,date:'2026-12-23',myDate:'2026-12-24'}),
 manual:read('manual',0),
 custom:read('custom',{}),
 fav:read('fav',[]),
 compare:read('compare',[]),
 credit:read('credit',{dp:30,tenor:48,rate:6})
}
if(!Object.hasOwn(markets,S.market))S.market='id'

const newByName=new Map(newRefs.map(r=>[r.name,r]))
export const newPrice=(c,m=S.market)=>c&&m==='id'?newByName.get(c.name)||null:null
export const yearOf=b=>b?.year??modelOf(b?.model)?.year
export const customKey=(c,year,m=S.market)=>c.name+'|'+m+'|'+year

// Acuan harga bekas bawaan: baris per tahun lebih dulu, lalu tahun acuan katalog.
export const usedRef=(c,year,m=S.market)=>yearRefs.find(r=>r.name===c.name&&r.market===m&&r.year===year)||(year===c.year?c.markets[m]:null)||null
export const refFor=(b,m=S.market)=>{
 const c=modelOf(b?.model);if(!c)return null
 const year=yearOf(b),own=S.custom[customKey(c,year,m)]
 if(own)return {...own,kind:'own'}
 const used=usedRef(c,year,m)
 if(used)return used
 const fresh=newPrice(c,m)
 return fresh&&year===NEW_YEAR?{...fresh,kind:'new'}:null
}
export const usedYears=(c,m=S.market)=>{
 const own=Object.keys(S.custom).filter(k=>k.startsWith(c.name+'|'+m+'|')).map(k=>Number(k.split('|')[2]))
 return [...new Set([...(c.markets[m]?[c.year]:[]),...yearRefs.filter(r=>r.name===c.name&&r.market===m).map(r=>r.year),...own])].sort((a,b)=>b-a)
}
export const availableYears=(c,m=S.market)=>[...new Set([...(newPrice(c,m)?[NEW_YEAR]:[]),...usedYears(c,m)])].sort((a,b)=>b-a)
export const hasPrice=(c,m)=>availableYears(c,m).length>0

export const typeOf=b=>modelOf(b.model)?.kind||(modelOf(b.model)?'car':b.vehicle||'car')
export const nameOf=(c,m=S.market)=>c.markets[m]?.alias||c.name

export const rate=()=>S.manual||S.rates.IDR
export function fmt(n,c=S.currency){
 return (c==='USD'?'$':c==='IDR'?'Rp ':'RM ')+Math.round(n).toLocaleString(c==='USD'||c==='MYR'?'en-US':'id-ID')
}
// Nilai dalam mata uang pasar menjadi mata uang tampilan.
export const local=(n,m=S.market)=>markets[m].code===S.currency?n:n/(m==='id'?rate():m==='my'?S.rates.MYR:1)*(S.currency==='IDR'?rate():1)
// Nilai tampilan kembali ke mata uang pasar, untuk harga yang diisi sendiri.
export const toMarket=(n,m=S.market)=>markets[m].code===S.currency?n:n/(S.currency==='IDR'?rate():1)*(m==='id'?rate():m==='my'?S.rates.MYR:1)
export const mid=r=>local((r.low+r.high)/2)
export function itemPrice(b){
 const ref=refFor(b)
 return ref?mid(ref):null
}
const dec=(n,d)=>n.toLocaleString('id-ID',{maximumFractionDigits:d})
export const approx=n=>n==null?'Tanpa acuan':S.currency==='USD'?fmt(n):'Rp '+(n>=1e9?dec(n/1e9,2)+' M':dec(n/1e6,1)+' jt')
export function rangeText(r){
 if(!r)return 'Belum ada harga'
 const a=local(r.low),z=local(r.high)
 if(a===z)return approx(a)
 if(S.currency==='USD')return '$'+Math.round(a).toLocaleString('en-US')+'–'+Math.round(z).toLocaleString('en-US')
 if(a>=1e9)return 'Rp '+dec(a/1e9,2)+'–'+dec(z/1e9,2)+' M'
 if(z>=1e9)return approx(a)+'–'+dec(z/1e9,2)+' M'
 return 'Rp '+dec(a/1e6,1)+'–'+dec(z/1e6,1)+' jt'
}
export const priceRange=b=>rangeText(refFor(b))
export const newText=r=>r?(r.from?'Mulai ':'')+rangeText(r):'Belum ada'
export const yearLabel=b=>{
 const y=yearOf(b)
 if(!y)return 'Tahun belum diketahui'
 if(!b.yearConfirmed&&b.year==null&&!availableYears(modelOf(b.model)).length)return 'Tahun belum dipilih'
 return (refFor(b)?.kind==='new'?'Baru ':b.yearConfirmed?'Tahun ':'Acuan ')+y
}
export const dateVal=d=>new Date(d+'T12:00:00').toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric'})
export const monthVal=d=>new Date(d+'-15T12:00:00').toLocaleDateString('id-ID',{month:'short',year:'numeric'})

// Titik tengah bekas dibanding titik tengah harga baru, dalam persen.
export function versusNew(c,ref){
 const n=newPrice(c)
 if(!ref||ref.kind==='new'||!n)return null
 return Math.round(((ref.low+ref.high)/(n.low+n.high)-1)*100)
}
export const percent=p=>p==null?'':(p>0?'+':p<0?'−':'')+Math.abs(p)+'%'

// Bunga flat: pokok dan bunga dibagi rata sepanjang tenor.
export function installment(price,{dp,tenor,rate:r}=S.credit){
 const down=price*dp/100,principal=price-down,interest=principal*r/100*tenor/12
 return {down,principal,interest,monthly:(principal+interest)/tenor,total:price+interest}
}

// Tahun terbaru yang titik tengahnya masuk budget (rupiah).
export const toIDR=(n,m=S.market)=>m==='id'?n:n/(m==='my'?S.rates.MYR:1)*rate()
