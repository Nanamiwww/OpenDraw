// Real DOM parsing and the application's document/import paths. The fake
// clipboard returns only local fixture bytes, never touches the OS clipboard.
const assert=require('node:assert/strict');
require('./browser-local.cjs')(async({p})=>{
  const result=await p.evaluate(async()=>{
    const {cdxmlToCdx,cdxToCdxml}=await import('./js/cdx.js');
    const {cdxmlDrawing}=await import('./js/cdxml-reader.js');
    const {documentText}=await import('./js/backend.js');
    const {catalogFile}=await import('./js/library-data.js');
    const {mountManual}=await import('./guide/reader.js');
    const {prepareChemFile}=await import('./js/inchi-input.js');
    const fail=async f=>{try{await f();return '';}catch(e){return e.message;}};
    const need=(v,msg)=>{if(!v)throw Error(msg);};
    const body='<CDXML><page id="1"><t id="2" p="2 4"><s font="1">ab</s><s font="2">cd</s></t></page></CDXML>';
    const xml='<?xml version="1.0"?>\n<!DOCTYPE CDXML SYSTEM "http://example.invalid/cdxml.dtd">\n'+body;
    const b=cdxmlToCdx(xml);
    const parsed=new DOMParser().parseFromString(body,'application/xml');
    need(cdxToCdxml(cdxmlToCdx(parsed))===cdxToCdxml(b),'XMLDocument mismatch');
    for(const s of ['<!DOCTYPE CDXML [<!ENTITY label "abc">]>'+body,'<?meta v?>'+body,
      body.replace('<CDXML>','<CDXML xmlns="urn:test">'), body.replace('<page','<script/><page'),
      '<CDXML><page><n id="3"/><n id="3"/></page></CDXML>',
      '<CDXML>'+'<group>'.repeat(25)+'</group>'.repeat(25)+'</CDXML>']){
      const one=await fail(()=>cdxmlToCdx(s)),two=await fail(()=>cdxmlDrawing(s));
      need(one && one===two,'inconsistent XML checks');
    }
    need(await fail(()=>cdxmlToCdx(body.replace('ab','x'.repeat(65536)))),'16 bit offset wrapped');
    need(await fail(()=>cdxmlDrawing(body,{limits:{entities:2}})),'ignored CDXML limit');
    const view=new DataView(b.buffer),u16=at=>view.getUint16(at,true);
    let changed=false;
    for(let i=22;i+26<b.length;i++)if(u16(i)===1801&&u16(i+4)===2){
      view.setUint16(i+6,3,true); // 3,2, both in range but out of order
      changed=true;break;
    }
    need(changed,'missing fixture');
    a.history.run(()=>a.doc.addAtom(0,0));
    const original=JSON.stringify(a.doc.toJSON()),undo=a.history.undoStack.length,tabs=a.tabs.items.length;
    const message=await fail(()=>documentText(b,'test.cdx'));
    need(message&&await fail(()=>catalogFile(new File([b],'test.cdx')))===message,'file / library errors');
    let clip={CDX:btoa(String.fromCharCode(...b))};
    const saved=window.go;
    try{
      window.go={main:{App:{ReadClipboard:async()=>clip}}};
      need(await fail(()=>be.paste())===message,'clipboard error');
      clip.Text='CCO';
      const fallback=await be.paste();
      need(fallback.damaged && fallback.text==='CCO' && !fallback.cdxml,'missing fallback');
      clip.Fragment=original;clip.Text='';
      need((await be.paste()).fragment===original,'fragment lost');
    } finally {window.go=saved;}
    const host=document.createElement('div');
    mountManual(host,'# Guide\nstray\n### Early\nmore\n## Group\norphan\n### Legal\nmember\n## Group2\noutside\n### Last\nend',()=>null);
    const pages=[...host.querySelectorAll('article')].map(a=>a.textContent);
    need(pages.length===2 && pages[0].includes('member') && !pages.join('').match(/outside|orphan|Early/),'orphan guide text');
    const text=['','OpenDraw','','  0  0  0     0  0            999 V3000','M  V30 BEGIN CTAB',
      'M  V30 COUNTS 1 0 0 0 0','M  V30 BEGIN ATOM','M  V30 1 C 0 0 0 0','M  V30 END ATOM',
      'M  V30 END CTAB','M  END','$$$$',''].join('\n').repeat(900);
    const c=new AbortController();
    let yielded=false;
    setTimeout(()=>{yielded=true;c.abort();},0);
    const abort=await fail(()=>prepareChemFile({Name:'cancel.sdf',Text:text},c.signal));
    need(yielded&&abort,'SDF did not yield to cancellation');
    setTimeout(()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'})),0);
    need(await fail(()=>prepareChemFile({Name:'escape.sdf',Text:text}))===abort,'Escape did not cancel SDF');
    need(JSON.stringify(a.doc.toJSON())===original&&a.tabs.items.length===tabs&&undo===a.history.undoStack.length,'lost document or undo');
    return {undo,damaged:true};
  });
  assert.ok(result.undo>0 && result.damaged);
  console.log('Shared CDXML guards, CDX export bounds and clipboard fallback, guide structure, cancellable SDF and unchanged tab/undo passed.');
});
