// MDL search templates are constraints, never concrete molecules. Keep
// them outside Doc, formulae, chemical naming and the reaction atom map.
// Conversion runs in a disposable worker. Only SMARTS leaves the reader.
const reject=()=>{throw new Error('MDL query');};
const valid=s=>s?.length>0&&s.length<=512&&!/[^\x21-\x7e]|[|>"\\]/.test(s);
const recordLimit=64;
function blocks(text){
  if(typeof text!=='string'||text.length>2*1024*1024||text.includes('\0'))reject();
  const records=text.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n').split(/^\$\$\$\$[ \t]*(?:\n|$)/m);
  if(!records.at(-1)?.trim())records.pop();
  if(!records.length||records.length>recordLimit)reject();
  return records.map(record=>{
    // The first three lines are free text, even if a title is "M  END".
    const terminator=/^M  END *$/gm;
    terminator.lastIndex=record.split('\n',3).join('\n').length+1;
    const end=terminator.exec(record);
    if(!end||end.index>128*1024)reject();
    const block=record.slice(0,end.index)+'M  END\n';
    if(!/^ *\d+ *\d+.*V[23]000 *$/.test(block.split('\n',4)[3]||''))reject();
    // SDF user fields and the file header must never be echoed on export.
    const data=record.slice(end.index+end[0].length).trimStart();
    if(data&&!data.startsWith('>'))reject();
    return block;
  });
}
function isQuery(block){
  const lines=block.split('\n');
  if(lines[0]==='OpenDraw Query'&&/V3000/.test(lines[3])&&!/^  OpenDraw\d{10}2D/.test(lines[1]))return true;
  if(/V3000/.test(lines[3])){
    const s=lines.slice(4).join('\n').replace(/-\nM  V30 /g,'');
    // Values such as FIELDDATA="Note HCOUNT=1" are not constraints.
    const tokens=s.replace(/"(?:[^"\n]|"")*"/g,'""');
    if(/(?:^|\s)(?:QUERYTYPE|HCOUNT|UNSAT|RBCNT|SUBST|TOPO)=/m.test(tokens))return true;
    const part=(mode)=>s.split('BEGIN '+mode+'\n')[1]?.split('M  V30 END '+mode)[0]||'';
    return /^M  V30 +\d+ +(?:[AQX](?:H)?\s|"?(?:NOT +)?\[)/m.test(part('ATOM'))||
      /^M  V30 +\d+ +[5-8]\s/m.test(part('BOND'));
  }
  const na=+lines[3].slice(0,3),nb=+lines[3].slice(3,6);
  return /^M  (?:ALS|SUB|UNS|RBC)\s/m.test(lines.slice(4).join('\n'))||
    lines.slice(4,4+na).some(l=>/^(?:L|A|Q|X|AH|QH|XH)$/.test(l.slice(31,34).trim())||+l.slice(42,45)>0)||
    lines.slice(4+na,4+na+nb).some(l=>[5,6,7,8].includes(+l.slice(6,9))||+l.slice(15,18)>0);
}
export function queryFileOnly(file){
  if(!/\.(?:mol|mdl|sd|sdf)$/i.test(file?.Name||''))return false;
  try{return blocks(file.Text).every(isQuery);}catch{return false;}
}

// RDKit accepts some unknown attributes, dropping them without an error.
// Reject conditions that this search window cannot preserve before calling
// it. Keep the grammar narrow for SMARTSQ groups to avoid displaying a
// less restrictive query than the file describes.
function checkV30(body,counts){
  let mode='',ctab=0,ended=false;
  const seen=new Set(),atoms=new Set(),bonds=new Set(),groups=new Set(),targets=new Set();
  for(const line of body.trimEnd().split('\n')){
    if(line==='M  END'&&ended)continue;
    if(!/^M  V30 +/.test(line)||ended)reject();
    const s=line.replace(/^M  V30 +/,'').trimEnd();
    if(s==='BEGIN CTAB'){if(ctab)reject();ctab=1;continue;}
    if(ctab!==1)reject();
    if(s==='END CTAB'&&!mode){ended=true;continue;}
    if(!mode&&/^COUNTS \d+ +\d+ +\d+ +0 +[01]$/.test(s)&&!seen.has('counts')){seen.add('counts');continue;}
    if(/^BEGIN (ATOM|BOND|SGROUP)$/.test(s)){
      if(mode||!seen.has('counts')||seen.has(s))reject();
      mode=s.slice(6);seen.add(s);continue;
    }
    if(mode&&s==='END '+mode){mode='';continue;}
    if(!mode)reject();
    const cols=s.replace(/^(\d+ +)NOT +\[/,'$1NOT[').replace(/^(\d+ +)"(NOT )?(\[[^\]"]+\])"/,(_,n,not,list)=>n+(not?'NOT':'')+list).split(/ +/);
    const id=+cols[0];
    if(!/^[1-9]\d{0,8}$/.test(cols[0]))reject();
    if(mode==='SGROUP'){
      const row=/^\d+ +DAT +\d+ +ATOMS=\(1 +(\d+)\) +QUERYTYPE=SMARTSQ +QUERYOP== +FIELDDATA="([^"]+)"$/.exec(s);
      if(!row||!valid(row[2])||!atoms.has(+row[1])||targets.has(+row[1])||groups.has(id))reject();
      targets.add(+row[1]);groups.add(id);continue;
    }
    const isAtom=mode==='ATOM',ids=isAtom?atoms:bonds;
    if(ids.has(id))reject();ids.add(id);
    if(isAtom){
      if(cols.length<6||!cols.slice(2,5).every(x=>Number.isFinite(+x))||!/^\d+$/.test(cols[5])||
        !/^(?:[A-Z][a-z]?|[AQX]H|\*|(?:NOT)?\[[A-Z][a-z]?(?:,[A-Z][a-z]?)*\])$/.test(cols[1]))reject();
    }else if(!/^[1-8]$/.test(cols[1])||!atoms.has(+cols[2])||!atoms.has(+cols[3])||+cols[2]===+cols[3])reject();
    const keys=new Set();
    for(const attr of cols.slice(isAtom?6:4)){
      const parts=attr.split('=');
      const [key,value]=parts;
      if(parts.length!==2||!(/^-?\d+$/.test(value))||keys.has(key))reject();
      keys.add(key);
      if(isAtom?!['HCOUNT','SUBST','UNSAT','RBCNT','MASS','CHG'].includes(key):key!=='TOPO')reject();
      const v=Number(value);
      if(!Number.isSafeInteger(v)||Math.abs(v)>1000||key==='TOPO'&&![0,1,2].includes(v)||
         key==='HCOUNT'&&(v< -1||v>99)||key==='UNSAT'&&![0,1].includes(v)||
         ['SUBST','RBCNT'].includes(key)&&(v< -2||v>128)||key==='MASS'&&v<1)reject();
    }
  }
  if(!ended||atoms.size!==+counts[1]||bonds.size!==+counts[2]||groups.size!==+counts[3])reject();
}

function readBlock(rd,block){
  const lines=block.split('\n');
  if(lines.length>4096||lines.some(l=>l.length>4096))reject();
  const v3=lines[3].includes('V3000'),body=lines.slice(4).join('\n').replace(/-\nM  V30 /g,'');
  const counts=v3?/^M  V30 +COUNTS +(\d+) +(\d+) +(\d+)\b/m.exec(body):
    [null,lines[3].slice(0,3),lines[3].slice(3,6)];
  if(!counts||!(+counts[1]>=1&&+counts[1]<=128&&+counts[2]>=0&&+counts[2]<=256))reject();
  if(v3){
    checkV30(body,counts);
  }else{
    if(/^M  (?!ALS |SUB |UNS |RBC |ISO |CHG |END\b)|^[AV]  /m.test(body))reject();
  }
  const clean=['OpenDraw Query','  OpenDraw','',...lines.slice(3)].join('\n');
  let q,again;
  try{
    q=rd.get_qmol(clean);
    if(!q?.is_valid()||q.get_num_atoms()!==+counts[1]||q.get_num_bonds()!==+counts[2])reject();
    const smarts=q.get_smarts();
    if(!valid(smarts))reject();
    again=rd.get_qmol(smarts);
    if(!again?.is_valid()||again.get_num_atoms()!==q.get_num_atoms()||again.get_num_bonds()!==q.get_num_bonds())reject();
    const result=again.get_smarts();
    if(!valid(result))reject();
    return result;
  }finally{q?.delete();again?.delete();}
}
export function queryRecords(rd,text){
  return blocks(text).map(block=>readBlock(rd,block));
}

function atomsInOrder(s){
  const out=[];
  for(let i=0;i<s.length;){
    const index=i,c=s[i++];
    if(c==='['){
      let level=1;
      while(i<s.length&&level){
        const t=s[i++];if(t==='[')level++;else if(t===']')level--;
      }
      if(level)reject();
      out.push(s.slice(index,i));
    }else if(/[A-Za-z*]/.test(c)){
      if(c==='B'&&s[i]==='r'||c==='C'&&s[i]==='l')i++;
      out.push(s.slice(index,i));
    }
  }
  return out;
}
function v30(text){
  const chunks=[];
  while(text.length>72){chunks.push('M  V30 '+text.slice(0,71)+'-');text=text.slice(71);}
  chunks.push('M  V30 '+text);
  return chunks.join('\n');
}

// Ordinary CTAB carbon is an atomic-number constraint. SMARTS c or C is
// stricter. Preserve such atom expressions using V3000 SMARTSQ data groups
// when the default writer would widen them. Test the resulting search again.
function exactAtomQueries(data,smarts,n){
  const atoms=atomsInOrder(smarts);
  if(atoms.length!==n)reject();
  const groups=atoms.map((s,i)=>v30((i+1)+' DAT 0 ATOMS=(1 '+(i+1)+') QUERYTYPE=SMARTSQ QUERYOP== FIELDDATA="'+s+'"'));
  return data.replace(/^M  V30 BEGIN SGROUP\n[\s\S]*?^M  V30 END SGROUP\n/m,'')
    .replace(/^(M  V30 COUNTS \d+ \d+ )\d+/m,(_,head)=>head+groups.length)
    .replace(/^M  V30 END CTAB/m,()=>['M  V30 BEGIN SGROUP',...groups,'M  V30 END SGROUP','M  V30 END CTAB'].join('\n'));
}
function writeOne(rd,text){
  if(!valid(text))reject();
  let q;
  try{
    q=rd.get_qmol(text);
    if(!q?.is_valid()||q.get_num_atoms()<1||q.get_num_atoms()>128||q.get_num_bonds()>256)reject();
    const expected=q.get_smarts();
    const out=q.get_v3Kmolblock().replace(/^[^\n]*/,'OpenDraw Query');
    try{if(readBlock(rd,out)===expected)return out;}catch{ /* try lossless atom expressions */ }
    const exact=exactAtomQueries(out,text,q.get_num_atoms());
    if(readBlock(rd,exact)!==expected)reject();
    return exact;
  }finally{q?.delete();}
}
export function writeQueries(rd,queries){
  if(!Array.isArray(queries)||!queries.length||queries.length>recordLimit)reject();
  const blocks=queries.map(q=>writeOne(rd,q));
  const out=blocks.length===1?blocks[0]:blocks.map(b=>b+'$$$$\n').join('');
  if(out.length>2*1024*1024)reject();
  return out;
}
