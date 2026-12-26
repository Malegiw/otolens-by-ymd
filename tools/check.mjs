import assert from 'node:assert/strict'
import {readFileSync,statSync,existsSync,readdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const read=p=>readFileSync(p,'utf8')
const json=p=>JSON.parse(read(p))
const c=json('docs/cars.json'),b=json('docs/motor.json')
const manifest=json('docs/manifest.webmanifest')
assert.equal(manifest.start_url,'./')
assert.equal(manifest.scope,'./')
assert.equal(manifest.display,'standalone')
assert.equal(json('capacitor.config.json').webDir,'docs')
for (const file of readdirSync('docs').filter(f=>f.endsWith('.js')))execFileSync(process.execPath,['--check','docs/'+file])
const icon=(p,n)=>{
 const bytes=readFileSync(p)
 assert.equal(bytes.toString('ascii',1,4),'PNG')
 for (const i of [16,20])assert.equal(bytes.readUInt32BE(i),n)
 if (p.startsWith('ios')) assert.equal(bytes[25],2,'RGB required for '+p)
}
for(const x of manifest.icons)icon('docs/'+x.src,parseInt(x.sizes))
icon('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png',1024)
const plist=read('ios/App/App/Info.plist')
for(const name of ['NSCameraUsageDescription','NSPhotoLibraryUsageDescription'])assert(plist.includes('<key>'+name+'</key>'))
assert(read('ios/App/App.xcodeproj/project.pbxproj').includes('TARGETED_DEVICE_FAMILY = "1,2";'))
const paths = [...read('docs/index.html').matchAll(/(?:href|src)="([^"]+)"/g)].map(x=>x[1])
for(const file of paths)assert(existsSync('docs/'+file),file)
const sw=read('docs/sw.js')
for(const file of readdirSync('docs'))if(/\.(js|json|css|html|svg)$/.test(file)&&file!=='sw.js')assert(sw.includes("'./"+file+"'"),file+' belum ada di daftar cache')
for(const path of readdirSync('docs/assets')){
 const name='assets/'+path
 assert(sw.includes("'./"+name+"'"),name+' not in cache map')
 assert(statSync('docs/'+name).size<25*1024*1024,'File size for upload')
}
for(const r of [...c,...b]){
 assert(r.name&&r.year&&r.markets)
 for(const v of Object.values(r.markets)){
  assert(v.low>0&&v.high>=v.low,r.name)
  assert.equal(new URL(v.url).protocol,'https:')
 }
}
assert.equal(statSync('docs/assets/detect.bin').size,3659407)
console.log('Berkas web, ikon, konfigurasi iOS dan aset AI lolos pemeriksaan. Katalog berisi '+c.length+' mobil dan '+b.length+' motor.')
const years=json('docs/years.json'), keys=new Set()
for(const row of years){
 assert([...c,...b,...json('docs/katalog.json')].some(x=>x.name===row.name),row.name)
 assert(row.low>0&&row.high>=row.low&&Number.isInteger(row.year))
 assert.equal(new URL(row.url).protocol,'https:')
 const key=[row.name,row.market,row.year].join('/')
 assert(!keys.has(key),key);keys.add(key)
}
for(const [,relative] of sw.matchAll(/'(\.\/[^']*?)'/g))assert(existsSync('docs/'+relative),relative)
console.log('Acuan tambahan berdasarkan tahun lulus pemeriksaan ('+years.length+').')

// Model khusus katalog dan harga baru
const extra=json('docs/katalog.json'),fresh=json('docs/baru.json'),names=new Set([...c,...b,...extra].map(x=>x.name))
assert.equal(names.size,c.length+b.length+extra.length,'Nama model harus unik di semua daftar')
for(const x of extra)assert(x.type&&Number.isInteger(x.year)&&x.markets,x.name)
const seen=new Set()
for(const r of fresh){
 assert(names.has(r.name),r.name+' tidak ada di katalog');assert(!seen.has(r.name),r.name);seen.add(r.name)
 assert(r.low>0&&r.high>=r.low&&r.source&&r.region,r.name)
 assert(/^\d{4}-\d\d$/.test(r.asOf)&&/^\d{4}-\d\d-\d\d$/.test(r.date),r.name)
 assert.equal(new URL(r.url).protocol,'https:')
}
const bare=extra.filter(x=>!seen.has(x.name)&&!years.some(y=>y.name===x.name)).map(x=>x.name)
if(bare.length)console.log(bare.length+' model belum punya acuan harga dan tampil kosong: '+bare.join(', '))
// Pengenal: urutan barisnya mengikuti cars.json, motor.json, lalu katalog.json
const known=json('docs/kenal.json'),rows=readFileSync('docs/assets/kenal.bin'),order=[...c,...b,...extra].map(x=>x.name)
assert.equal(rows.length,known.nama.length*513*4,'Ukuran kenal.bin')
assert(new Float32Array(rows.buffer.slice(rows.byteOffset,rows.byteOffset+rows.length)).every(Number.isFinite))
assert.deepEqual(known.nama,order.slice(0,known.nama.length),'Urutan nama berubah. Jalankan tools/pengenal/buat.py')
if(known.nama.length<order.length)console.log('Belum dikenal pemindai: '+order.slice(known.nama.length).join(', ')+'. Jalankan tools/pengenal/buat.py')
const parts=readdirSync('docs/assets').filter(f=>/^kenal-\d\d\.bin$/.test(f)),vision=read('docs/vision.js')
assert.equal(parts.reduce((n,f)=>n+statSync('docs/assets/'+f).size,0),known.ukuran)
assert(vision.includes('PARTS='+parts.length+',SIZE='+known.ukuran+','),'PARTS dan SIZE di vision.js')
// Setiap ikon yang disebut di kode harus ada
const {icons}=await import('../docs/icons.js')
for(const f of readdirSync('docs').filter(f=>/^(app|ui|detail|katalog|banding|bagikan)\.js$|^index\.html$/.test(f)))for(const [,a,d] of read('docs/'+f).matchAll(/icon\('([A-Za-z0-9]+)'|data-ico="([A-Za-z0-9]+)"/g))assert(icons[a||d],'Ikon '+(a||d)+' di '+f)
console.log('Harga baru untuk '+fresh.length+' model dan '+extra.length+' model khusus katalog lolos pemeriksaan.')
