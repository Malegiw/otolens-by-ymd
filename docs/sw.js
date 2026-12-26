// Penyimpanan offline atas pilihan pengguna. Hanya aset statis milik aplikasi, tanpa foto atau data pribadi.
const CACHE='otolens-v5-offline',OLD=['otolens-v4-offline','otolens-v3-offline']
const core=['./','./index.html','./style.css','./app.js','./data.js','./ui.js','./detail.js','./katalog.js','./banding.js','./bagikan.js','./parkir.js','./belajar.js','./hairline.js','./icons.js','./cars.json','./motor.json','./years.json','./katalog.json','./baru.json','./kenal.json','./logo.svg','./logo-192.png','./manifest.webmanifest','./assets/barlow-400.woff2','./assets/barlow-500.woff2','./assets/barlow-600.woff2','./assets/barlow-sc-600.woff2','./assets/jakarta.jpg','./assets/traffic.jpg']
const vision=['./vision.js','./assets/ort.wasm.min.mjs','./assets/ort-wasm-simd-threaded.mjs','./assets/ort-wasm-simd-threaded.wasm','./assets/detect.bin','./assets/kenal.bin','./assets/kenal-00.bin','./assets/kenal-01.bin','./assets/kenal-02.bin','./assets/kenal-03.bin','./assets/kenal-04.bin','./assets/kenal-05.bin']
const abs=p=>new URL(p,self.registration.scope).href
const allowed=new Set([...core,...vision].map(abs))
async function store(cache,x){
 const res=await fetch(abs(x),{cache:'reload',credentials:'same-origin'})
 if(!res.ok||res.redirected)throw Error('Unduhan gagal: '+x+' ('+res.status+')')
 const type=res.headers.get('content-type')||''
 if(!x.endsWith('/')&&!x.endsWith('.html')&&type.includes('text/html'))throw Error('Akses ke aset gagal: '+x)
 await cache.put(abs(x),res)
}
// Pengguna lama yang sudah menyimpan offline: berkas yang tidak berubah dipindahkan. Model pengenal baru
// sekitar 90 MB tidak diunduh di sini supaya aplikasi tidak tertahan, cukup dari Pengaturan.
async function migrate(){
 const keys=await caches.keys()
 for(const name of OLD)if(keys.includes(name)){
  const old=await caches.open(name),now=await caches.open(CACHE)
  for(const x of vision.filter(x=>x!=='./vision.js'&&x!=='./assets/kenal.bin')){const hit=await old.match(abs(x));if(hit&&!await now.match(abs(x)))await now.put(abs(x),hit)}
  for(const x of core)await store(now,x)
  await caches.delete(name)
 }
}
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
self.addEventListener('activate',e=>e.waitUntil(migrate().catch(()=>{}).then(()=>self.clients.claim())))
self.addEventListener('message',e=>{
 const port=e.ports[0];if(!port)return
 e.waitUntil((async()=>{
  const cache=await caches.open(CACHE)
  try{
   if(e.data.type==='status'){
    const all=await Promise.all([...core,...vision].map(x=>cache.match(abs(x))))
    port.postMessage({done:true,text:all.every(Boolean)?'Katalog dan model kamera sudah tersimpan. Uji mode pesawat.':all.slice(0,core.length).every(Boolean)?'Katalog sudah tersimpan. Model kamera versi terbaru belum tersimpan.':'Belum tersimpan untuk offline.'});return
   }
   const files=e.data.type==='full'?[...core,...vision]:core
   let n=0
   for(const x of files){
    // Katalog selalu diambil ulang supaya harga terbaru ikut tersimpan. Model cukup sekali.
    if(core.includes(x)||!await cache.match(abs(x)))await store(cache,x)
    port.postMessage({text:'Menyimpan '+(++n)+' dari '+files.length+' berkas…'})
   }
   port.postMessage({done:true,text:'Tersimpan. Uji dengan mode pesawat sebelum mengandalkan akses offline.'})
  }catch(err){port.postMessage({done:true,text:'Belum semua berkas tersimpan: '+String(err.message||err)+'. Coba ulang saat online.'})}
 })())
})
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return
 if(e.request.mode==='navigate'){
   e.respondWith(fetch(e.request).catch(async()=>await caches.match(abs('./index.html'),{cacheName:CACHE})||new Response('OtoLens belum tersimpan untuk offline.',{status:503})));return
 }
 if(!allowed.has(e.request.url))return
 e.respondWith((async()=>{const cached=await caches.match(e.request,{cacheName:CACHE});if(cached&&vision.some(x=>abs(x)===e.request.url)&&new URL(e.request.url).pathname.includes('/assets/'))return cached;try{return await fetch(e.request)}catch{return cached||new Response('',{status:503})}})())
})
