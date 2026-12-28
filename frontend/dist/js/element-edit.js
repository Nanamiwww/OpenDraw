import { forgetEnds } from './label-ends.js';

// A change of element is not a request to neutralise the atom. Keep its
// charge, radical, links to records, coordinates and placement. A mass number,
// label attachments and imported H / element constraints describe the old
// element. Reapplying a palette element is harmless; the explicit label
// shortcut can also clear an isotope, forced C display or a fixed H count.
export function replaceElement(doc, atom, el, options) {
  return replaceElements(doc,[atom],el,options);
}

export function replaceElements(doc,atoms,el,{reset=false}={}){
  let changed=false;
  for(const atom of atoms)if(setElement(doc,atom,el,reset))changed=true;
  if(changed)doc.touch();
  return changed;
}

function setElement(doc,atom,el,reset){
  if (!atom.label && atom.el === el && !reset) return false;
  Object.assign(atom, { el, label: null, iso: 0, hc: null });
  delete atom.cdElements;
  delete atom.cdAutoH;
  delete atom.valenceH;
  delete atom.cshow;
  delete atom.nick;
  forgetEnds(doc, atom.id);
  return true;
}
