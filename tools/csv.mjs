// Menulis ulang salinan CSV katalog Indonesia dari JSON yang dipakai aplikasi.
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const json=f=>JSON.parse(readFileSync('docs/'+f,'utf8'))
const all=[...json('cars.json'),...json('motor.json'),...json('katalog.json')],years=json('years.json'),fresh=json('baru.json')
const rows=[['jenis','model','bodi','kondisi','tahun','mata_uang','terendah','tertinggi','harga_mulai','varian','sumber','url','url_2','data_per','diakses','dasar']]
const cell=v=>{const s=String(v??'');return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}
for(const c of [...all].sort((a,b)=>(a.kind||'car').localeCompare(b.kind||'car')||a.name.localeCompare(b.name))){
 const add=(kondisi,year,r,src)=>rows.push([c.kind==='motor'?'motor':'mobil',c.name,c.type,kondisi,year,'IDR',r.low,r.high,r.from?'ya':'',r.variant,r.source||src,r.url,r.more,r.asOf,r.date||'2026-12-24',r.basis||(kondisi==='baru'?r.region:'Kisaran iklan, acuan katalog v2')])
 const used=[...(c.markets.id?[[c.year,c.markets.id]]:[]),...years.filter(y=>y.market==='id'&&y.name===c.name&&!(c.markets.id&&y.year===c.year)).map(y=>[y.year,y])].sort((a,b)=>b[0]-a[0])
 const n=fresh.find(x=>x.name===c.name)
 if(n)add('baru',2026,n)
 for(const [y,r] of used)add('bekas',y,r,'Mobil123')
}
const out='data/OtoLens_Katalog_Indonesia_2026-12-25.csv'
writeFileSync(out,'\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n')+'\r\n')
console.log(out+': '+(rows.length-1)+' baris')
