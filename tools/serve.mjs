import http from 'node:http'
import {createReadStream} from 'node:fs'
import {realpath,stat} from 'node:fs/promises'
import {extname,resolve,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
const root=await realpath(fileURLToPath(new URL('../docs/',import.meta.url)))
const port=Number(process.env.PORT||4173)
const types={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png','.json':'application/json','.webmanifest':'application/manifest+json','.woff2':'font/woff2','.wasm':'application/wasm','.txt':'text/plain; charset=utf-8'}
const app=http.createServer(async(req,res)=>{
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return}
 try{
  let route=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
  if(route==='/')route='/index.html'
  const p=await realpath(resolve(root,'.'+route))
  if(!p.startsWith(root+sep))throw Error('path')
  const f=await stat(p)
  if(!f.isFile())throw Error('file')
  res.writeHead(200,{'Content-Type':types[extname(p)]||'application/octet-stream','Content-Length':f.size,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'})
  if(req.method==='HEAD')res.end()
  else createReadStream(p).on('error',()=>res.destroy()).pipe(res)
 }catch{res.writeHead(404);res.end('Tidak ditemukan')}
})
app.listen(port,'127.0.0.1',()=>console.log('OtoLens  http://127.0.0.1:'+app.address().port+'/'))
