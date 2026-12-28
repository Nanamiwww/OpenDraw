import { composition, formulaText, analyze } from './chem.js';
import { unreadableWedges } from './stereo-export.js';
import { docToMolfile,completeGraph } from './io.js';
import { withMol } from './rdkit.js';
import { comparisonSmiles } from './comparison-smiles.js';
import { recordSolvate } from './solvate.js';
import {declarationSignature} from './record-declarations.js';
import {axisSites} from './axis-paint.js';
import {ptGeometryAt} from './pt-geometry.js';

export function claimKey(doc,ids){
  const claim=declarationSignature(doc,ids);
  const geometry=[...new Set(ids.map(id=>ptGeometryAt(doc,id)).filter(Boolean).map(s=>['cis','trans'].includes(s)?'square-'+s:s))].sort();
  if(claim?.includes('invalid')||geometry.some(s=>s==='invalid'||s==='mixed'))return {invalid:true};
  return {
    stereo:[...(claim||'').split(';').filter(v=>/^OPENDRAW_(AXIAL_STEREO|PLANAR_STEREO|HELICITY)=/.test(v)),
      ...geometry.map(g=>'OPENDRAW_COORD_GEOMETRY='+g)].join(';'),
    other:(claim||'').split(';').filter(v=>v&&!/^OPENDRAW_(AXIAL_STEREO|PLANAR_STEREO|HELICITY)=/.test(v)).join(';')
  };
}

// A SMILES must not stand in for a record declaration in search, 3D
// generation or storage. The comparison path carries declarations separately.
export function chemicalIndex(doc,entry,{compare=false,verifyStoredReaction=false}={}){
  const ids=entry.atoms,c=composition(doc,ids),an=analyze(doc);
  if(c.unknown.length||ids.length>400||ids.some(i=>{
    const a=doc.atoms.get(i);
    return an.info.get(i)?.err||a.mdlRelative||a.chk&&!doc.checks.get(a.chk)?.done||recordSolvate(doc.records.get(a.rec));
  }))return null;
  try{
    const claims=claimKey(doc,ids);
    if(claims.invalid)return null;
    const field=claims.stereo.split('=')[0];
    if(field&&field!=='OPENDRAW_COORD_GEOMETRY'){
      const axis=axisSites(doc,an,ids);
      if(!axis||axis.field!==field)return null;
      claims.atomIds=axis.atomIds;
    }
    const {molblock,graph}=docToMolfile(doc,ids,{geometryInRecord:compare});
    if(!completeGraph(graph))return null;
    // A stored reaction can carry the actual wedges in RXN. Its old
    // search key is used only to verify the original record on recovery.
    const ambiguous=!!unreadableWedges(graph,molblock)?.length;
    if(ambiguous&&!verifyStoredReaction)return null;
    // Match the SMILES query reader. Remove ordinary redundant hydrogens
    // only. RDKit retains labeled, standalone and chemically essential H.
    return withMol(molblock,m=>{
      const smiles=comparisonSmiles(m);
      if(!smiles||smiles.includes('*'))return null;
      const isomers='{"doIsomericSmiles":false}';
      // Turning off isomeric SMILES alone would leave a D or T as a
      // separate [H] node. Strip isotope labels in a scratch molecule
      // before comparing connectivity; retain label sites for classification.
      const natural=smiles.replace(/\[\d+(?=[a-z])/gi,'['),labeled=natural!==smiles;
      const plain=labeled?withMol(natural,p=>{
        comparisonSmiles(p);
        return p.get_smiles(isomers);
      },{removeHs:true}):m.get_smiles(isomers);
      if(!plain)return null;
      const labels=graph.atoms.filter(a=>a.iso).map(a=>a.iso+a.el).sort().join(',');
      const stripped=smiles.replace(/@@?|[\\/]/g,'');
      const sites=labeled&&stripped!==smiles?withMol(stripped,p=>p.get_smiles(),{removeHs:true}):smiles;
      const parts=smiles.split('.');
      const uncertain=m.get_stereo_tags().includes('?')||doc.bondsWithin(new Set(ids)).some(b=>['either','wavy'].includes(b.stereo));
      return {smiles,plain,labels,sites,parts,gross:formulaText(c),uncertain,claims,...(ambiguous?{unreadableWedge:true}:{})};
    },{removeHs:true});
  }catch{return null;}
}
