// Local preview server with clean-URL support: node serve.mjs [port]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve('public'); const port = process.argv[2] || 3000;
const types = {'.html':'text/html','.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.xml':'application/xml','.txt':'text/plain','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
http.createServer((req,res)=>{
  let p = decodeURIComponent(req.url.split('?')[0]); let f = path.join(root,p);
  if(!f.startsWith(root)){res.writeHead(403);return res.end()}
  const cands=[f,f+'.html',path.join(f,'index.html')];
  const hit=cands.find(c=>fs.existsSync(c)&&fs.statSync(c).isFile());
  if(!hit){res.writeHead(404,{'Content-Type':'text/html'});return res.end(fs.readFileSync(path.join(root,'404.html')))}
  res.writeHead(200,{'Content-Type':types[path.extname(hit)]||'application/octet-stream'});fs.createReadStream(hit).pipe(res);
}).listen(port,()=>console.log('http://localhost:'+port));
