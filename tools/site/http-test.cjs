// Ephemeral loopback server for the Pages subdirectory smoke test.
// Serve only generated public site files and, when requested by the local site,
// five named candidate assets. Nothing outside those paths can be requested.
'use strict';
const fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {randomBytes}=require('node:crypto');
const {pipeline}=require('node:stream');
const {once}=require('node:events');
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8',
 '.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.txt':'text/plain; charset=utf-8',
 '.chemdoc':'application/octet-stream','.tsv':'text/tab-separated-values','.zip':'application/zip','.exe':'application/octet-stream'};
module.exports=async function start(root){
 const dir='/'+randomBytes(12).toString('hex')+'/',prefix=dir+'OpenDraw/';
 const routes=new Map();
 const add=(file,key)=>{
   if(fs.lstatSync(file).isFile()&&Object.hasOwn(types,path.extname(file)))routes.set(key,file);
 };
 for(const rel of fs.readdirSync(root,{recursive:true})){
   if(!/^(?:[a-z-]+\.html|(?:assets|examples|manual)\/[a-z0-9-./]+)$/i.test(rel.split(path.sep).join('/')))continue;
   const p=path.join(root,rel),real=fs.realpathSync(p);
   if(!real.startsWith(fs.realpathSync(root)+path.sep))throw Error('External site member');
   add(p,prefix+rel.split(path.sep).join('/'));
 }
 if(fs.readFileSync(path.join(root,'index.html'),'utf8').includes('../packages/')){
  const files=['SHA256SUMS.txt','OpenDraw-2.0.0-source.zip',...(await import('./content.mjs')).packages.map(p=>p[1])];
  const folder=path.join(root,'../packages');
  if(!fs.lstatSync(folder).isDirectory())throw Error('A regular package folder is required');
  for(const n of files)add(path.join(folder,n),dir+'packages/'+n);
 }
 const server=http.createServer((req,res)=>{
   const file=routes.get(req.url);
   if(!file||req.method!=='GET'||req.headers.host!=='127.0.0.1:'+server.address().port){
     res.writeHead(404);return res.end();
   }
   res.writeHead(200,{'Content-Type':types[path.extname(file)],'Content-Length':fs.statSync(file).size,
        'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
   pipeline(fs.createReadStream(file),res,()=>{});
 });
 server.listen(0,'127.0.0.1');
 await once(server,'listening');
 const origin='http://127.0.0.1:'+server.address().port;
 return {origin,prefix:origin+prefix,local:url=>routes.get(url.pathname),close:()=>{server.close();server.closeAllConnections();}};
};
