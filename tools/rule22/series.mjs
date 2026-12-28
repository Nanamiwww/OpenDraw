// Structurally generated inputs, independent of the production recognisers.
// The generator intentionally includes overlapping routes and reversals.
// Canonical deduplication takes place before counting a structure.
export function * series() {
  // C–Se or C–Te is part of a carbon acid substituent. Include isomers
  // with the same composition but different attachment and oxidation state.
  for(const X of ['[Se]','[Te]'])for(const o of ['(=O)O','(=O)(=O)O']){
    const group=X+o;
    for(let n=3;n<=12;n++){
      for(let k=1;k<=Math.ceil(n/2);k++){
        const r='C'.repeat(k)+'('+group+')'+'C'.repeat(n-k);
        yield ['chalcogen',r];
        if(k===1)yield ['chalcogen',r+group];
        if(k>1)for(const tail of ['Cl','O','F','Br','C(=O)O'])yield ['chalcogen',r+tail];
      }
    }
    for(const r of ['C1CCC1','C1CCCC1','C1CCCCC1','C1CCCCCC1','c1ccncc1','c1cccnc1','n1ccccc1',
                    'C=C(C)C','C[C@H](CO)C','C[C@@H](CO)C','CNCC','OCC','OC(=O)CC'])yield ['chalcogen',r+group];
    for(const x of ['F','Cl','Br','I','CO','C','CC','N','O','N#C','O=C(O)','[O-][N+](=O)'])
      for(const ring of ['c1ccc(@)cc1','c1cc(@)ccc1','c1ccccc1@'])yield ['chalcogen',x+ring.replace('@',group)];
  }
  // Multiple separate esters versus condensed phosphates. A free
  // hydroxy site and a charged acid end must survive independently.
  for(const [a,b] of [['O=P(O)(O)O','OP(=O)(O)O'],['O=S(=O)(O)O','OS(=O)(=O)O'],
      ['O=S(=O)([O-])O','OS(=O)(=O)[O-]']]){
    for(const r of ['c1ccc(@)cc1','c1cc(@)ccc1','c1ccccc1@','C1CCC(@)CC1','CC(O)C@',
      'C[C@@H](O)C@','CC(@)CO','C[C@H](@)CO','C[C@@H](@)CO','C1C(O)C(@)C(O)C(O)C1O'])
      yield ['separate',a+r.replace(/@(?=\)|$)/,b)];
    for(let n=2;n<=10;n++){
      yield ['separate',a+'C'.repeat(n)+b];
      for(let k=1;k<n;k++){
        yield ['separate',a+'C'.repeat(k)+'('+b+')'+'C'.repeat(n-k)+'O'];
        yield ['separate',a+'C'.repeat(k)+'(O)'+'C'.repeat(n-k)+b];
      }
    }
  }
  for(const end of ['O','[O-]'])for(const r of ['C','CC','CCC','CCCC','CO','CCO','c1ccccc1','Cc1ccc(Cl)cc1','CC(C)C','c1ccc(F)cc1']){
    for(const pre of ['/','\\',''])for(const w of ['C','CC','CCC','CC(C)C','c1ccccc1']){
      yield ['sulfates',(r==='CO'?'OC':r==='CCO'?'OCC':r)+'C(=N'+pre+'OS(=O)(=O)'+end+')'+(pre?'/':'')+'S'+w];
    }
    yield ['sulfates','O=S(=O)('+end+')O'+r];
  }
  for(const r of ['C','CC','CCC','CCCC','CC(C)C','CCCCCC','CCCCCCC','CCCCCCCC','CCCCCCCCC','CCCCCCCCCC','C'.repeat(15),'C'.repeat(17),'c1ccccc1']){
    for(const mid of ['C(O)C','C(CO)','[C@H](CO)','[C@@H](CO)','CC(O)C','[C@H](O)CC','[C@@H](O)CC']){
      yield ['polyols',r+'C(=O)OC'+mid+'OC(=O)'+r];
    }
  }
  for(const core of ['C','CC','C(C)C','Cc1ccccc1','Cc1ccc(Cl)nc1','CC1CCOC1','CCO','CC(C)O']){
    for(const side of ['C','CC','CCC','CCCC','CC(C)C']){
      for(const pre of ['/','\\',''])
        yield ['nitrogen',side+'N'+pre+'C(=N'+(pre?'/':'')+'[N+](=O)[O-])N'+core];
      yield ['nitrogen',side+'N([N+](=O)[O-])'+core];
    }
    yield ['nitrogen','O=[N+]([O-])O'+core];
    yield ['nitrogen','O=[N+]([O-])N=C1NCCN1'+core];
  }
  for(const s of ['O=[N+]([O-])NCO','O=[N+]([O-])N=CN','N=C(N)N[N+](=O)[O-]',
    'O=[N+]([O-])N=C1NCCN1Cc1ccc(Cl)nc1',
    'N=C(NCCC[C@H](N)C(=O)O)N[N+](=O)[O-]','O=[N+]([O-])NCN[N+](=O)[O-]',
    'C[C@H](O)CO[N+](=O)[O-]','O=[N+]([O-])OCC(O)CO[N+](=O)[O-]'])
      yield ['nitrogen',s];
  // Mono-, di- and triphosphate esters. Sites are slots on a
  // specific phosphorus, not merely the total number of OR groups.
  for(const [p,slots] of [[2,4],[3,5]]) for(const free of ['O','[O-]']) {
    const molecule=xs=>xs[0].replace(/^O(.+)$/,'O($1)')+'P(=O)('+xs[1]+')O'+
      (p===3?'P(=O)('+xs[4]+')O':'')+'P(=O)('+xs[2]+')'+xs[3];
    for(const a of ['C','CC','C(C)C','CCC','CCO','CCN','c1ccccc1','c1ccc(F)cc1']){
      for(const b of ['C','CC','C(C)C','CCO','CCN','c1ccccc1','c1ccc(F)cc1']){
        for(let i=0;i<slots;i++) for(let j=i+1;j<slots;j++){
          const v=Array(slots).fill(free);v[i]='O'+a;v[j]='O'+b;
          yield ['phosphates',molecule(v)];
        }
        for(const mask of p===2?[7,11,15]:[7,19,21,15,23,31]){
          const v=Array.from({length:slots},(_,i)=>(mask>>i)&1?'O'+(i<2?a:b):free);
          yield ['phosphates',molecule(v)];
        }
      }
    }
  }
  for(const s of ['COP(=O)(OC)OP(=O)([O-])[O-].[Na+].[Na+]',
    'Nc1ncnc2c1ncn2[C@@H]1O[C@H](COP(=O)(O)OP(=O)(O)OCCN)[C@@H](O)[C@H]1O',
    'COP(O)OP(O)OCC','CCOP(O)OP(O)(OCC)','COP(=O)(O)OP(=O)(OC)OP(=O)(O)O'])
    yield ['phosphates',s];
  for(const s of ['OB(O)c1ccccc1','CC(=O)c1cccc(B(O)O)c1','CCB(O)O','COB(O)O',
    'CC(C)C[C@H](NC(=O)CNC(=O)c1cc(Cl)ccc1Cl)B(O)O','COB(OC)c1ccccc1','OB(O)O','B(O)(O)c1cccnc1',
    '[2H]OC(=O)C([2H])([2H])N([2H])[2H]','O=C(O)C(O)C(C[PH](=O)O)C(=O)O',
    'O=C(O)C(=O)C[PH](=O)O','CNC(=O)Oc1cccc(N=CN(C)C)c1'])
    yield ['connectivity',s];
  // The N of a ring bears an exocyclic -N=C unit. Preserve that
  // attachment order even when a carbonyl outranks this nitrogen.
  for(const parent of ['O=C1CN(@)C(=O)N1','O=C1N(@)CCC1','O=C1N(@)CCCC1','O=C1N(@)CCC1=O','O=C1N(@)C(=O)c2ccccc21']){
    for(const r of ['C','CC','CCC','CCCC','CC(C)C','c3ccccc3','c3ccc(F)cc3','c3ccc(Cl)cc3','c3ccc(Br)cc3',
      'c3ccc(C)cc3','c3ccc(OC)cc3','c3ccc([N+](=O)[O-])cc3','c3ccco3','c3cccs3','c3cccnc3','c3ccncc3']){
      for(const b of ['N=C','/N=C/','/N=C\\'])yield ['ylidene',parent.replace('@',b+r)];
    }
    for(const group of ['C(C)C','C(CC)CC','C3CCCCC3','C3CCCC3','C3CCOCC3','C3SCCS3','C3OCCO3'])
      yield ['ylidene',parent.replace('@','N='+group)];
  }
  for(const g of ['C','CC','CCC','C(C)C','O','Cl','F','Br','c1ccccc1']){
    yield ['ylidene','O=C(O)C(=O)C('+g+')C(=O)O'];
    for(const k of ['@','@@'])yield ['ylidene','O=C(O)C(=O)[C'+k+'H]('+g+')C(=O)O'];
  }
  // Explicit charged hydrides. Vary both the number and identity
  // of attached groups, maintaining the same valence for every centre.
  const branches=['C','CC','CCC','CCCC','C1CCCCC1','c1ccccc1','c1ccc(F)cc1','c1ccc(Cl)cc1','c1ccc(C)cc1'];
  for(const [els,slots] of [[['Cl','Br','I'],2],[['O','S','Se','Te'],3],[['P','As','Sb','Bi'],4]])
    for(const el of els)for(let k=1;k<=slots;k++)for(const group of branches){
      const h=slots-k,atom='['+el+(h?'H'+(h===1?'':h):'')+'+]';
      yield ['ions',atom+('('+group+')').repeat(k-1)+group];
      if(k===slots&&group!=='C')yield ['ions',atom+'(C)'+('('+group+')').repeat(k-2)+group];
    }
  for(const m of ['I','Br','Cl'])for(const r of branches)
    yield ['ions','['+m+'+]('+r+')c1ccccc1.F[B-](F)(F)F'];
  for(const r of branches){
    for(const suffix of ['[C+]=O','[S+](=O)=O','[CH2+]','[CH2-]','[CH-]C','[CH+]C'])
      yield ['ions',suffix==='[C+]=O'?'O=[C+]'+r:suffix==='[S+](=O)=O'?'O=[S+](=O)'+r:
        suffix.endsWith(']')?suffix+r:'C'+suffix.slice(0,-1)+r];
    yield ['ions',r+'[N+](C)(C)[N-]C'];
    for(const [a,b,c] of [[2,1,1],[2,2,1],[2,2,2],[3,2,2],[3,3,1],[3,3,2],[4,3,1],[4,3,2]]){
      const chain=n=>'C'.repeat(n);
      yield ['ions','[N+]12('+r.replaceAll('1','3')+')'+chain(a)+'C('+chain(b)+'1)'+chain(c)+'2'];
    }
  }
  for(const x of ['O','S','Se','Te']){
    const ion='['+x+'-]';
    for(let n=2;n<=10;n++)yield ['ions',ion+'C'.repeat(n)+ion];
    for(const ring of ['c1ccccc1','c1cc(#)ccc1','c1ccc(#)cc1']){
      const s=ion+(ring.includes('#')?ring.replace('#',ion):ring+ion);
      yield ['ions',s];yield ['ions',s+'.[Na+].[Na+]'];
    }
  }
  const aryl=['F','Cl','Br','I','C','CC','CCC','CC(C)C','C(C)(C)C','C(F)(F)F',
    'OC','OCC','OCCC','C#N','N','N(C)C','OC(F)(F)F','-c3ccccc3','[N+](=O)[O-]'];
  for(const tip of ['N=[N+]=[N-]','I=O','I(=O)=O']){
    for(const side of aryl)for(const ring of ['c(*)cccc1','cc(*)ccc1','ccc(*)cc1'])
      yield ['prefix',tip[0]==='N'?'[N-]=[N+]=Nc1'+ring.replace('*',side):
        (tip==='I=O'?'O=I':'O=I(=O)')+'c1'+ring.replace('*',side)];
  }
  const stems=['C','CC','CCC','CCCC','CCCCC','CCCCCC','CCCCCCC','CCCCCCCC','CCCCCCCCC','CCCCCCCCCC',
     'ClC','FC','BrC','ICC','c1ccccc1','c1ccc(F)cc1','c1ccc(Cl)cc1'];
  for(const [i,a] of stems.entries())for(const b of stems.slice(i)){
    const rb=b.startsWith('c')?b:[...b.match(/Cl|Br|\w/g)].reverse().join('');
    for(const pattern of ['C(=O)SC(=O)','C(=S)OC(=S)','C(=S)SC(=S)','C(=S)OC(=O)','C(=O)SC(=S)']){
      yield ['anhydride',a+pattern+rb];
    }
  }
  for(const tip of ['C=S','C=[Se]','C=[Te]','[SeH]','[TeH]','[N+]#[C-]','C#[N+][O-]',
    'N=C=O','N=C=S','N=C=[Se]','[Se]C#N','[Te]C#N']) {
    for(const side of aryl){
      for(const s of ['c1c(*)cccc1','c1cc(*)ccc1','c1ccc(*)cc1']) {
        yield ['hetero-end',s.replace('c1','c1('+tip+')').replace('*',side)];
      }
    }
    for(const n of [1,2,3,4,5,6,8,10,11,12,16,18]){
      const left='C'.repeat(n);
      yield ['hetero-end',left+tip];
      yield ['hetero-end','Br'+left+tip];
      yield ['hetero-end','O=C(O)'+left+tip];
    }
  }
  for(const X of ['S','[Se]','[Te]']){
    for(const x of ['C','CC','CCC','CCCC','CC(C)','c1ccccc1','c1ccncc1']){
      for(const y of ['C','CC','CCC','CCCC','C(C)C','c1ccccc1','c1ccc(Cl)cc1']){
        yield ['chalcogen',x+'C(='+X+')'+y];
        for(let n=3;n<=6;n++)yield ['chalcogen',x+X.repeat(n)+y];
      }
    }
    for(let n=2;n<=16;n++){
      yield ['chalcogen',X+'='+'C'.repeat(n)+'='+X];
      yield ['chalcogen','O=C'+'C'.repeat(n-1)+'='+X];
    }
  }
  for(const X of ['[SiH2]','[GeH2]','[SnH2]','[PbH2]']) {
    for(const Y of ['O','S','[Se]','[Te]','N']){
      for(let n=2;n<=7;n++){
        yield ['alternating',X.replace('H2','H3')+(Y+X).repeat(n-2)+Y+X.replace('H2','H3')];
        for (const R of ['C','CC','F','Cl','c2ccccc2']) {
          yield ['alternating',R+X+(Y+X).repeat(n-1)+R];
          if(n>=3)yield ['alternating',R+X.replace('H2','H')+'1'+(Y+X).repeat(n-1)+Y+'1'];
        }
      }
    }
  }
  for(const X of ['O','N','S','[Se]','[Te]'])for(const Y of ['O','S','[Se]','[Te]']) {
    for(const n of [2,3,4,5,6,7,8])for(const m of ['','F','O','N','Cl']){
      if(n<4&&X==='O'&&Y==='O')continue;
      const main='CC'+(X+'CC').repeat(n-1)+Y+'CC';
      yield ['polyether',m+main+'O'];
      yield ['polyether',m+main+'N'];
      yield ['polyether',m+main+'C'];
    }
  }
  const cores=['O','S','[Se]'];
  for(const X of cores){
    for(const R of ['C','CC','CCC','CCCC','c1ccccc1','c1ccc(F)cc1','c1ccc(Br)cc1']) {
      for(const T of ['','C','CC','CCC','c1ccccc1','c1ccc(Cl)cc1']){
        yield ['nitrogen',R+'NC(='+X+')N'+T];
        yield ['nitrogen',R+'C=NNC(='+X+')N'+T];
        yield ['nitrogen',R+'C(C)=NNC(='+X+')N'+T];
      }
    }
  }
  const arom=['c1ccccc1','c1ccc(Cl)cc1','c1ccc(C)cc1','c1ccc(Br)cc1','c1ccc(OC)cc1'];
  for(const R of arom)for(const T of arom)for(const U of arom){
    yield ['formazan', R+'N=NC(=NN'+T+')'+U];
  }
  const centres=['C','CC','CCC','CCCC','C(C)C','c1ccccc1','c1ccc(Br)cc1'];
  for(const R of centres){
    for (const n of [0,1,2,3,4,5,6,7,8,10,12]){
      const acid='O=C(O)'+'C'.repeat(n)+'C(=O)O';
      yield ['partial-diester',acid+R];
      for(const m of ['[Na+]','[K+]','[Li+]'])if(R==='C')
        yield ['partial-diacid-salt',acid.slice(0,-1)+'[O-].'+m];
    }
  }
  // CCS §§2.2.8.1–3. Include unlike locants and differently substituted
  // copies, not only compounds with an exact mirror plane.
  for(const P of ['C(=O)O','C=O','C(=O)N','S(=O)(=O)O','S(=O)(=O)N','C#N','N','O']){
    for(const link of ['O','N','S','SS','S(=O)','S(=O)(=O)','C(=O)','C','CC','CCC','C(C)(C)','N=N','OCO', '/N=N/','/N=N\\']){
      if(link==='C(=O)'&&(P==='N'||P==='O'))continue;
      for(const [left,right] of [['ccc','ccc'],['cc','c'],['cc(Br)c','cc(Cl)c'],['c','cc(OC)c'],['ccc','cc'],['c','c']]){
        const ring=(start,tag)=>start+'('+P+')'+'c'.repeat(6-start.replace(/\(\w+\)/g,'').length)+tag;
        const arm=(word,tag)=>ring(word,tag).replace('c','c'+tag);
        yield ['multiplicative',arm(left,1)+link+'c2'+ring(right,'').slice(0,-1)+'2'];
      }
    }
    for(const X of ['F','Cl','Br','C','O','OC','[N+](=O)[O-]']){
      if(X===P||X==='O'&&P==='N')continue;
      const arm='c1cc('+X+')c('+P+')cc1',other='c1ccc('+P+')cc1';
      yield ['multiplicative','N('+arm+')('+other+')'+arm];
    }
  }
  for(let n=1;n<=9;n++)for(const link of ['O','S','SS','S(=O)','S(=O)(=O)','N','OCO']){
    for(const X of ['','(Cl)','(F)']){
      const R='C'+X+'C'.repeat(n-1)+'C(=O)O';
      yield ['multiplicative',link.replace(/^([ONS])/,m=>m+'('+R+')')+R];
      if(link==='N')yield ['multiplicative','N('+R+')('+R+')'+R];
    }
  }
  // §5.3.3. Include chains on ring C/N, direct and O-mediated
  // attachment, two identical ends, and branches on the carbon chain.
  for (const [size,ring] of [
    [3,'C1CO1'],[3,'C1CN1'],[4,'N1CCC1'],[4,'C1COC1'],[5,'C1CCCO1'],
    [5,'N1CCCC1'],[5,'c1cccs1'],[5,'c1ccoc1'],[5,'n1ccnc1'],[5,'n1cccc1'],
    [6,'c1ccccn1'],[6,'c1cccnc1'],[6,'c1ccncc1'],[6,'N1CCOCC1'],[6,'N1CCCCC1'],
    [6,'c1nccnc1'],[6,'C1CCOCC1'],[7,'N1CCCCCC1'],[9,'n1ccc2ccccc21'],
    [10,'c1ccc2cccnc2c1'],[13,'n1c2ccccc2c2ccccc21']
  ]) {
    for (let n=size+1;n<=20;n++) {
      const linear='C'.repeat(n);
      for(const group of ['','F','Cl','Br'])yield ['ringChain',group+linear+ring];
      yield ['ringChain','CC(C)'+'C'.repeat(n-2)+ring];
      yield ['ringChain','C('+ring+')'+'C'.repeat(n-1)+ring];
      if(ring[0]==='c')yield ['ringChain',linear+'O'+ring];
    }
  }
  // CCS 2017 pp. 197, 233–234. Do not confuse one S(=O)2 with
  // S(=O) ... S(=O), or a terminal P=O with a P–O–C ring bond.
  for(const ox of ['(=O)','(=O)(=O)']){
    for (let n=3;n<=7;n++)for(const link of ['C','O','N','S','S(=O)','S(=O)(=O)']){
      if(link.startsWith('S')){
        for(let a=1;a<n;a++)yield ['ringOxide','S1'+ox+'C'.repeat(a)+link+'C'.repeat(n-a)+'1'];
      }else for(const group of ['C','F','CC','Br','C#N','O','OC']){
        yield ['ringOxide','S1'+ox+link+'C'.repeat(n-1)+'C1'+group];
      }
    }
    for(const x of ['','F','Cl','Br','C','CC','CO','OC','N#C','O=C(O)','CNC(=O)','O=C(N)','NS(=O)(=O)']){
      const head=x+'c1ccc2c(c1)S'+ox;
      for(const tail of ['NC(=O)2','N=CC2','OCC2','NCN2','NC=N2','NCC2','OC2','CCC2','NCC=C2','N(C)CC2'])yield ['ringOxide',head+tail];
    }
  }
  // Separate a positive carbon–nitrogen centre from the anion.
  // The amino acid enantiomers must retain the same protonation pattern.
  for(let n=1;n<=10;n++)for(const cap of ['[NH2+]=CN','NC(=[NH2+])N','CNC(=[NH2+])N','CN(C)C(=[NH2+])N']){
    const head=cap+'C'.repeat(n);
    for(const end of ['C(=O)[O-]','S(=O)(=O)[O-]','[C@H]([NH3+])C(=O)[O-]','[C@@H]([NH3+])C(=O)[O-]','[C@H](O)C(=O)[O-]','[C@@H](O)C(=O)[O-]'])
      yield ['ionSites',head+end];
  }
  // IUPAC table 7.5. Compare 1- and 2-benzo series, free cations
  // and salts, and the face opposite the chalcogen (C-9) in xanthylium.
  for(const E of ['O','S','Se','Te']){
    const h='['+E+'+]';
    yield ['ionDye',h+'1=CC=CC=C1'];
    yield ['ionDye',h+'1=CC=CC2=C1C=CC=C2'];
    yield ['ionDye','C1='+h+'C=CC2=C1C=CC=C2'];
    yield ['ionDye','C1=CC=CC2='+h+'C3=CC=CC=C3C=C12'];
    // Independent anions, first in the benzoate and sulfonate arms,
    // then on the conjugated ring and on the benzenoid portion.
    for(const A of ['O','OC','N','NC','N(C)C','N(CC)CC','N3CCOCC3','F','C','N3CCCC3']){
      const g='('+A+')';
      for(const acid of ['C(=O)[O-]','S(=O)(=O)[O-]'])for(let loc=2;loc<=4;loc++){
        const arm='c3'+'c'.repeat(loc-1)+'('+acid+')'+'c'.repeat(6-loc)+'3';
        yield ['dyeAnion','C1=C'+g+'C=CC2='+h+'C4=CC'+g+'=CC=C4C('+arm+')=C12'];
      }
      const x=h+'1=C'+g+'C([O-])=CC2=C1C=C(O)C=C2';
      for(const end of ['O','[O-]','[O-].[Na+]','[O-].[K+]'])yield ['dyeAnion',x+end];
      yield ['dyeAnion',h+'1=C'+g+'C(O)=CC2=C1C=C(O)C=C2[O-]'];
      yield ['dyeAnion',h+'1=C'+g+'C(O)=CC2=C1C=C([O-])C=C2[O-]'];
      yield ['dyeAnion',h+'1=C'+g+'C([O-])=CC2=C1C=C([O-])C=C2[O-]'];
    }
    for(const A of ['C','F','Cl','N','O','OC','OCC','C#N','C(=O)O','N(C)C','N(CC)CC','N3CCOCC3','c3ccccc3','c3cc(O)c(O)cc3']){
      const g='('+A+')';
      for(const s of [h+'1=C'+g+'C=CC=C1',h+'1=CC=C'+g+'C=C1',h+'1=CC'+g+'=CC2=C1C=CC=C2',
        'C1='+h+'C=CC2=C1C=C'+g+'C=C2','C1='+h+'C'+g+'=CC2=C1C=CC=C2']){
        yield ['ionDye',s];yield ['ionDye',s+'.[Cl-]'];
      }
      for(const w of ['','(O)','(OC)'])for(const p of ['','(O)','(OC)']){
        yield ['ionDye',h+'1=C'+g+'C'+w+'=CC2=C1C=C'+p+'C=C2O'];
      }
      for(const arm of ['','(C)','(c3ccccc3)','(c3ccccc3C(=O)O)','(c3ccc(OC)cc3)']){
        const core='C1=C'+g+'C=CC2='+h+'C4=CC'+g+'=CC=C4C'+arm+'=C12';
        yield ['ionDye',core];yield ['ionDye',core+'.[Cl-]'];
      }
    }
  }
  // Dynamic oxindole, acridine and diaryl spiro components.
  for(const x of ['','F','Br','Cl','I','C','CC','CO','CCO','N#C','N','FC(F)(F)','COC','c3ccccc3-']){
    for(const y of ['F','Br','Cl','C','CC','OC','C#N','N','COC']){
      for(const z of ['O','S','N','[Se]','-']){
        yield ['spiro',x+'c1ccc2c(c1)'+z+'c1ccccc1C21c2ccccc2-c2cc('+ y +')ccc21'];
        yield ['spiro',x+'c1ccc2c(c1)'+z+'c1ccccc1C21c2cc('+y+')ccc2NC1=O'];
      }
    }
  }
  // CCS 2017 pp.152,192,240,284. Both configurations at S, both
  // geometries of C=N, and the intentionally unspecified structures.
  yield* substitutedChalcogens();
  yield* acylSulfiliminesAndNLinks();
  yield* heterocyclicSeries();
  yield* innerRimBoron();
}

// λ⁴-sulfane hydrides with stereospecific, mixed nitrogen and carbon
// substitution. Also exercise non-ring N–N links between heterocycles.
function* acylSulfiliminesAndNLinks(){
 const acyl=['C','CC','C(C)(C)C','[C@H](F)C','[C@@H](F)C','c1ccccc1','c1ccc(Br)cc1','c1ccncc1','C(=O)OC','CC(=O)O','c1ccc(C(=O)OCC)cc1','C(=C)C'];
 for(const a of acyl)for(const [b,c] of [['C','CC'],['C','c1ccc(Cl)cc1'],['c1cccc(Cl)c1','N1CCOCC1'],['c1ccccc1','c1ccc(C)cc1'],['c1ccncc1','c1ccc(OC)cc1'],['C','c1ccc(C(=O)OC)cc1'],['C','N1CCC(C(=O)OCC)CC1']]){
  for(const mark of ['S','[S@]','[S@@]'])yield ['acylSulfilimine','O=C(N='+mark+'('+b+')'+c+')'+a];
 }
 const ringN=['N1CCCC1','N1CCC1','N1CCCCC1','N1CCOCC1','N1CCNCC1','N1CCSCC1','n1cccc1','n1nccc1','n1cncc1','n1ccc2ccccc21','n1c2ccccc2c2ccccc21','N1CC(C)CC1','N1CCC(C(=O)O)CC1','N1CCC(C(=O)OC)CC1'];
 for(const [i,a] of ringN.entries())for(const b of ringN.slice(i))yield ['ringNLinks',a.slice(0,2)+'(-'+b.replaceAll('1','3').replaceAll('2','4')+')'+a.slice(2)];
}

function* substitutedChalcogens(){
  const aryl=['c1ccccc1','c1ccccc1Cl','c1cccc(Br)c1','c1ccc(F)cc1','c1ccc(OC)cc1','c1ccc(C#N)cc1','c1ccc([N+](=O)[O-])cc1','c1ccc(C(F)(F)F)cc1','c1ccc(C)cc1','c1ccncc1','c1cccs1','c1ccc2ccccc2c1'];
  for(const a of aryl)for(const b of ['C','CC','CC(C)(C)','c1ccccc1','c1ccc(C)cc1']){
    for(const sense of ['','/','\\']){
      const left=sense?'/':'';
      yield ['sulfonyl',b.startsWith('c')?'O=S(=O)('+b+')'+left+'N=C'+sense+a:b+'S(=O)(=O)'+left+'N=C'+sense+a];
      if(b==='C'||b==='CC(C)(C)')for(const tag of ['@','@@'])
        yield ['sulfinyl',b+'[S'+tag+'](=O)'+left+'N=C'+sense+a];
    }
  }
  for(const a of aryl)for(const atom of ['Se','Te'])for(const head of ['O=C(O)C','COC(=O)C','NC(=O)CC','N#CC','CC(=O)C','CCOC(=O)[C@H](C)','CCOC(=O)[C@@H](C)','CC(C)(C)OC(=O)/C(=C\\C)','O=C(O)c1ccc(*)cc1']){
    const group='['+atom+']'+a;
    yield ['organylSeTe',head.includes('*')?head.replace('*',group.replaceAll('1','3')):head+group];
  }
  for(const a of ['C','CC','CCC','c1ccccc1'])for(const atom of ['Se','Te'])for(const terminal of ['CC(=O)O','CC(=O)NC','CCC#N','C[C@H](N)C(=O)O','C[C@@H](N)C(=O)O']){
    yield ['organylSeTe',a+'['+atom+']'+terminal];
  }
}

// R/S at a ring heteroatom and on the carbon of a strained amide are
// independent. Keep the explicit stereoisomer pairs in this test set.
function* heterocyclicSeries(){
  const arom=['c1ccccc1','c1ccc(F)cc1','c1cccc(Cl)c1','c1ccccc1Br','c1ccc(C)cc1','c1ccc(OC)cc1','c1ccc(C(F)(F)F)cc1','c1ccc2ccccc2c1'];
  for(const arm of ['C','CC','C(C)C','C1CCCCC1',...arom]){
    for(const group of ['CO','CCO','CC(C)(C)O','c1ccccc1CO'])for(const tag of ['@','@@'])
      yield ['aziridine',group+'C(=O)N1C[C'+tag+'H]1'+arm];
    for(const acyl of ['NC','N(C)C','N(C)CC','NC(C)C','NCCOC','NCC','NCc1ccccc1',...arom.map(s=>'N'+s)]) {
      for(const [oxo,link] of [['O','S'],['S','O'],['S','S']])
        yield ['thiocarbamate',oxo+'=C('+link+arm+')'+acyl];
    }
    for(const tag of ['@','@@']){
      for(const ring of ['N1CCC1','N1CCCC1','N1CCCCC1','N1CCOCC1','N1CCN(C)CC1','N1CCCCCC1'])
        yield ['sulfinylRing','O=[S'+tag+']('+ring+')'+arm];
      for(const core of ['CC(C)CC1','CC(C)CCC1','CC(CC)CCC1','CCCCc2ccccc21','CCCc2ccccc21','CCc2ccccc21'])
        yield ['cyclicP','O=[P'+tag+']1('+arm.replaceAll('1','4')+')'+core];
      for(const core of ['CC(*)CC1','C(*)CCC1','CC(*)CCC1','CC(*)CCCC1'])
        yield ['cyclicS','O=[S'+tag+']1'+core.replace('*',arm.replaceAll('1','4'))];
    }
  }
  for(let n=11;n<=20;n++)for(const ring of ['O','N','S']){
    for(const fragment of ['C#C','C#CC#C','C#CCC#C']){
      for(const shift of [2,3]){
        const rest='C'.repeat(n-1-shift-fragment.replaceAll('#','').length);
        yield ['macroalkyne',ring+'1'+'C'.repeat(shift)+fragment+rest+'1'];
        if(ring!=='S')yield ['macroalkyne','O=C1'+'C'.repeat(shift-1)+fragment+rest+ring+'1'];
      }
    }
  }
}

// The same N–B–N core as JACS 2024, 146, 22600, compounds 6 and 7.
// Mix peripheral and heteroatom substitution. These are generated graphs,
// including the replacement analogues, not literature test samples.
function* innerRimBoron(){
  const systems=[['N','N'],['O','O'],['S','S'],['[Se]','[Se]'],['O','S'],['O','N'],['S','N'],
    ['N(C)','N'],['N(C)','N(c5ccccc5)'],['N(CC)','N(CC)'],['O','N(c5ccccc5)'],['S','N(C)']];
  const bpin='B5OC(C)(C)C(C)(C)O5';
  for(const [a,b] of systems)for(const x of ['','CO','CC(C)(C)','Cl','N#C','FC(F)(F)','c5ccccc5-']){
    for(const [z,y] of [['',''],['Cl','Cl'],['Br','F'],['F','Br'],['OC','C'],['C','OC'],['C#N','Cl'],
      ['c5ccccc5','c5ccccc5'],[bpin,bpin],['Br',bpin],['I','I']]){
      const branch=g=>g?'('+g+')':'';
      yield ['innerBoron',x+'c1cc2c3c(c1)-c1cccc'+branch(z)+'c1'+a+'B3'+b+'c1c'+branch(y)+'cccc1-2'];
    }
  }
}
