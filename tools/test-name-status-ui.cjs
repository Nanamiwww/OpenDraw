// Copy is a temporary action in the status bar. It must coexist with
// import warnings, zoom and the current tool in every shipped locale.
const assert=require('node:assert/strict');
require('./browser-local.cjs')(async({p,frame})=>{
  const all=await p.evaluate(async()=>{window.lang=await import('./js/i18n.js');return Object.keys(lang.languages);});
  let checked=0;
  for(const width of [1280,820,560,410]){
    await p.setViewportSize({width,height:700});await frame();
    for(const code of all){
      const results=await p.evaluate(async code=>{
        await lang.useLanguage(code,false);
        const {tr}=lang,ui=a.ui;
        const checks=document.querySelector('#sbChecks');
        checks.hidden=false;
        checks.textContent=tr('导入待核对 {0}',3);
        document.querySelector('#sbHint').textContent=tr('选择');
        const rows=[];
        for(const key of ['zh','en']){
          ui.offerNameCopy('sample',key,'sample');
          const bar=document.getElementById('statusbar'),copy=bar.querySelector('.sb-name-action');
          const row=[...bar.children].map(e=>e.getBoundingClientRect()).filter(r=>r.width>0&&r.height>0);
          const label=copy.querySelector('span');
          const expected=key==='zh'?tr('复制中文名称'):tr('复制英文名称');
          const short=key==='zh'?'ZH':'EN';
          rows.push({name:label.textContent,expected,short,tooltip:copy.title,truncated:label.scrollWidth>label.clientWidth+1,
            title:copy.getAttribute('aria-label'),ok:bar.scrollWidth<=bar.clientWidth+1&&copy.clientHeight>=18&&
            checks.clientWidth>0&&row.every((r,i)=>r.left>=0&&r.right<=innerWidth+1&&(!i||r.left>=row[i-1].right-1))});
          ui.nameAction.retire();
        }
        return rows;
      },code);
      for(const row of results){
        assert(row.ok&&row.title===row.expected&&!row.truncated,JSON.stringify({width,code,row}));
        if(width>=820)assert.equal(row.name,row.expected);
        if(row.name!==row.expected)assert(row.tooltip===row.expected&&
          (row.name===row.short||!row.name&&width<560),JSON.stringify({width,code,row}));
        checked++;
      }
    }
  }
  console.log(checked,'status actions with concurrent import check, zoom, tool and multilingual labels.');
},{width:1280,height:720,scale:1.5});
