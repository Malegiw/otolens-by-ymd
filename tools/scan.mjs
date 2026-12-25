// Optional integration test. Uses FFmpeg only to decode the included JPEG into RGBA.
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const base=resolve(process.argv.includes('--ios')?'ios/App/App/public':'docs')
const file=name=>resolve(base,name)
const cars=['cars','motor'].flatMap(s=>JSON.parse(readFileSync(file(s+'.json'))))
const active=cars.flatMap((c,i)=>c.markets.id?[i]:[])
const photo=file('assets/traffic.jpg')
const [width,height]=execFileSync('ffprobe',['-v','error','-show_entries','stream=width,height','-of','csv=p=0',photo]).toString().trim().split(',').map(Number)
const raw=execFileSync('ffmpeg',['-v','error','-i',photo,'-f','rawvideo','-pix_fmt','rgba','pipe:1'],{maxBuffer:width*height*5})
assert.equal(raw.length,width*height*4)
const frame={width,height,data:new Uint8ClampedArray(raw)}
const moduleURL=pathToFileURL(file('vision.js'))
let result
globalThis.self={location:moduleURL}
self.postMessage=globalThis.postMessage=msg=>{result=msg}
globalThis.fetch=async src=>{
 const u=new URL(src,moduleURL)
 if(u.protocol!=='file:')throw Error('Uji lokal tidak boleh menghubungi jaringan.')
 return new Response(readFileSync(u),{headers:{'Content-Type':u.pathname.endsWith('.wasm')?'application/wasm':'application/octet-stream'}})
}
await import(moduleURL)
await self.onmessage({data:{frame,previous:[],stamp:1,preferred:'all',active,live:false}})
assert.equal(result.phase,'done')
for(const v of ['motor','car'])assert.equal(result.boxes.filter(b=>b.vehicle===v).length,v==='motor'?2:1)
for(const b of result.boxes)assert(b.alt?.length&&b.alt.every(id=>cars[id]&&(cars[id].kind||'car')===b.vehicle))
console.log('Uji foto lokal berhasil. Dua motor dan satu mobil terdeteksi. Ketepatan merek, tipe dan tahun perlu diperiksa terpisah.')
