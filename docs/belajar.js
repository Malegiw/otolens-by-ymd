// Mengingat koreksi model di perangkat ini. Yang disimpan ciri gambar 512 angka, bukan fotonya.
import {read,write,modelOf} from './data.js'
const MAX=150,PER=10
const pack=v=>btoa(String.fromCharCode(...new Uint8Array(v.buffer,v.byteOffset,v.length)))
const unpack=s=>Int8Array.from(atob(s),c=>c.charCodeAt(0)<<24>>24)
const valid=r=>r&&modelOf(r.id)&&typeof r.v==='string'&&/^[A-Za-z0-9+/]{683}=$/.test(r.v)
let list=load()
function load(){const l=read('learn',[]);return Array.isArray(l)?l.filter(valid).map(r=>({id:r.id,kind:modelOf(r.id).kind||'car',v:unpack(r.v)})):[]}
const near=(a,b)=>{let d=0,p=0,q=0;for(let k=0;k<a.length;k++){d+=a[k]*b[k];p+=a[k]*a[k];q+=b[k]*b[k]}return d/Math.sqrt(p*q)}
const store=()=>write('learn',list.map(r=>({id:r.id,v:pack(r.v)})))
export const samples=()=>list
export const reload=()=>{list=load()}
export function remember(v,id){
 // Kendaraan yang sama dikoreksi lagi: pilihan terakhir yang berlaku.
 const rest=list.filter(r=>near(r.v,v)<.985),same=rest.filter(r=>r.id===id)
 const drop=same.length>=PER?same[PER-1]:null
 const before=list
 list=[{id,kind:modelOf(id).kind||'car',v},...rest.filter(r=>r!==drop)].slice(0,MAX)
 if(store())return true
 list=before;return false
}
export function forget(){list=[];store()}
export const cleanSamples=l=>Array.isArray(l)?l.filter(valid).slice(0,MAX).map(r=>({id:r.id,v:r.v})):undefined
