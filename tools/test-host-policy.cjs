// Test both page modes using only local browser routes and mock release actions.
// No shell/clipboard/OS permission is requested.
const probe=require('./browser-local.cjs'),assert=require('node:assert/strict');
probe(async({p,context})=>{
 const view=await p.evaluate(async()=>{
  const csp=document.querySelector('meta[http-equiv="Content-Security-Policy"]').content;
  const {backend}=await import('./js/backend.js'),m=await import('./js/main.js');
  const opened=[],native=[];
  window.open=(...args)=>opened.push(args);
  await backend.openReleases('unused');
  window.go={main:{App:{OpenReleases(...args){native.push(args);}}}};
  try{await backend.openReleases('unused');}finally{delete window.go;}
  return {csp,opened,native,generic:typeof backend.openURL,app:'app' in m,fixture:!!window.__app};
 });
 assert(view.fixture);assert(!view.app);assert.equal(view.generic,'undefined');
 assert.deepEqual(view.opened,[['https://github.com/Nanamiwww/OpenDraw/releases','_blank','noopener,noreferrer']]);
 assert.deepEqual(view.native,[[]]);
 assert(!view.csp.includes("'unsafe-eval'"));
 for(const s of ["script-src 'self' 'wasm-unsafe-eval'","worker-src 'self'","object-src 'none'","frame-src 'self'","base-uri 'none'","form-action 'none'"])assert(view.csp.includes(s));
 const desktop=await context.newPage();
 try{
  await desktop.addInitScript(()=>{Object.defineProperty(window.chrome,'webview',{value:{}});});
  await desktop.goto(p.url());await desktop.locator('#menubar button').first().waitFor({state:'attached'});
  assert.equal(await desktop.evaluate(()=>Object.hasOwn(window,'__app')),false);
 }finally{await desktop.close();}
 console.log('Release destination, CSP, WebView test hook and module boundary passed.');
}).catch(e=>{console.error(e);process.exitCode=1;});
