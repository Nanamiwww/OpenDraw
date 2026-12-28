// Single-MO captions cannot be disambiguated by checking an energy vector.
// Verify the data returned to the menu and the CUBE exported by the worker.
import assert from 'node:assert/strict';
import {readMolden} from '../frontend/dist/js/orbital-import.js';
const input=(caption,ene)=>['[Molden Format]','[Title]',caption,'[Atoms] Angs',
  'H 1 1 0 0 0','[GTO]','1 0','s 1 1.0','1D0 1.0','[MO]','Sym= 1a',
  'Ene= '+ene,'Spin= Alpha','Occup= 1.0','1 1.0',''].join('\n');
const alternate=['Molecular orbitals (eV)','MO (eV)','Orbital levels (eV)','Units: eV','MOs in eV','Unit = meV',
  'MO (cm⁻¹)','Orbital levels / kJ mol⁻¹','Unit: Ry','Levels (mHartree)','MO / μeV','MO (electron-volts)'];
const uncertain=[...alternate,'Natural spin orbitals','Natural_transition_orbitals','NTO','Ene = occupation numbers',
  'Ene = occupancies','Ene = electron occupations','Occupation numbers stored in Ene',
  'Ene contains MO occupations','Ene values are occupation numbers','Ene (eV)','Ene = kJ/mol',
  'Ene in Rydberg','MO energies\nin eV','Energy (cm⁻¹)','Ene = singular values','Ene is not an energy',
  'Ene = orbital index','Ene = occupation number; total energy in Eh'];
const regular=[['Canonical orbitals',-.25],['MO energies (Hartree)',.4],['Ene = a.u.',1],
  ['Ene (Eh), Occup (electrons)',-.5],['Orbital energies (a.u.) and occupations',.125]];
for(const title of uncertain){
  const file=readMolden(input(title,1));
  assert.equal(file.ambiguousEnergy,true,title);
  assert.equal(file.entries[0].energy,null,title);assert.equal(file.entries[0].eneRaw,1);
}
for(const [title,x] of regular){
  const file=readMolden(input(title,x));
  assert.equal(file.ambiguousEnergy,false,title);
  assert.equal(file.entries[0].energy,x*27.211386245988);
}
const oldSelf=globalThis.self;
let reply,id=0;
globalThis.self={postMessage:v=>{reply=v;}};
const ask=async data=>{
  reply=null;await self.onmessage({data:{id:++id,...data}});
  assert.equal(reply?.id,id);assert(!reply.error,reply.error);return reply;
};
try{
  await import('../frontend/dist/js/orbital-file-worker.js');
  for(const [title,x] of [['Ene = occupancies',1],['MO energies in eV',-6.8],...alternate.map(s=>[s,-6.8]),...regular]){
    const raw=input(title,x),unclear=alternate.includes(title)||title==='Ene = occupancies'||title==='MO energies in eV';
    const {meta}=await ask({bytes:new TextEncoder().encode(raw),cube:false});
    assert.equal(meta.ambiguousEnergy,unclear);
    assert.equal(meta.entries[0].energy,unclear?null:x*27.211386245988);
    assert.equal(meta.entries[0].eneRaw,x);
    const {bytes}=await ask({index:0,level:.03,exportCube:true,fine:true});
    const header=new TextDecoder().decode(bytes.subarray(0,180)).split('\n',1)[0];
    if(unclear){
      assert(header.includes('Ene='+x+' (unverified)'));assert(!header.includes('eV'));
    }else assert(header.includes((x*27.211386245988).toFixed(6)+' eV'));
  }
}finally{
  if(oldSelf===undefined)delete globalThis.self;else globalThis.self=oldSelf;
}
console.log('Molden unit declarations verified in the parser, menu metadata and CUBE headers.');
