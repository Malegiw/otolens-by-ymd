// Capacitor creates the public tree during sync. Modify only this generated copy.
import {readFileSync,writeFileSync,renameSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('../ios/App/App/public/',import.meta.url)))
const edit=(file,changes)=>{
 let text=readFileSync(file,'utf8')
 for(const [old,replacement] of changes){
  if(!text.includes(old))throw new Error('Periksa penyesuaian iOS di '+file+' untuk '+old)
  text=text.replaceAll(old,replacement)
 }
 writeFileSync(file,text)
}
// The iOS runtime must serve both modules with a JavaScript media type.
for(const f of ['ort.wasm.min','ort-wasm-simd-threaded'])renameSync('assets/'+f+'.mjs','assets/'+f+'.js')
edit('vision.js',[
 ["'./assets/ort.wasm.min.mjs'","'./assets/ort.wasm.min.js'"],
 ["env.wasm.wasmPaths=new URL('./assets/',self.location.href).href",
  "env.wasm.wasmPaths={mjs:new URL('./assets/ort-wasm-simd-threaded.js',import.meta.url).href,wasm:new URL('./assets/ort-wasm-simd-threaded.wasm',import.meta.url).href}"],
 ["fetch('./assets/'+file,", "fetch(new URL('./assets/'+file,import.meta.url),"],
 ['postMessage({','emit({'],
 ['self.onmessage=async({data})=>{','let emit\nexport async function analyze(data,send){\n emit=send']
])
writeFileSync('vision.js',"\nif(typeof document==='undefined'&&typeof self!=='undefined')self.onmessage=({data})=>analyze(data,msg=>self.postMessage(msg))\n",{flag:'a'})
const workerStart=` // Fall back to inline processing if WebKit rejects a worker under the app URL scheme.
 const retry=()=>{
  worker?.terminate()
  worker=undefined
  if(!inlineMode){inlineMode=true;if(ongoing){ongoing=false;scanFrame()}}
  else if(ongoing)failModel()
 }
 if(!inlineMode){
  try{worker=new Worker(new URL('vision.js',import.meta.url),{type:'module'})}
  catch{inlineMode=true}
 }
 if(inlineMode){
  worker={
   terminate(){},
   postMessage(frame){
    const target=this
    import('./vision.js').then(({analyze})=>analyze(frame,d=>{
     const snapshot=structuredClone(d)
     queueMicrotask(()=>target.onmessage({data:snapshot}))
    })).catch(retry)
   }
  }
 }
 worker.onerror=retry`
edit('app.js',[
 [" worker=new Worker(new URL('vision.js',import.meta.url),{type:'module'})\n worker.onerror=()=>{worker?.terminate();worker=null;if(ongoing)failModel()}",workerStart],
 ["function engine(){","let inlineMode=false\nfunction engine(){"],
 ["if(d.phase==='error'){\n   warning","if(d.phase==='error'){\n   if(!inlineMode){retry();return}\n   warning"],
 ["Unduhan awal model sekitar 106 MB.","Model pengenal disertakan di dalam aplikasi."],
 ["'Simpan untuk offline'","'Akses offline'"],
 ["const swReady='serviceWorker' in navigator?", "const swReady=location.protocol==='https:'&&'serviceWorker' in navigator?"],
 ["async function offlineSetup(){",`async function offlineSetup(){
 if(location.protocol==='capacitor:'){
  if(live)pause(false)
  modal('Akses offline','<p>Katalog harga dan model kamera sudah tersedia di aplikasi ini. Pembaruan kurs otomatis dan tautan sumber memerlukan internet. Anda bisa mengatur kurs manual di Pengaturan.</p>')
  return
 }`]
])
writeFileSync('style.css',readFileSync(new URL('./ios.css',import.meta.url),'utf8'),{flag:'a'})
