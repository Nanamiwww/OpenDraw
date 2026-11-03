import fs from'node:fs';import path from'node:path';import{createHash}from'node:crypto';
export function productHashes(root){const js=path.join(root,'frontend/dist/js'),files=fs.readdirSync(js).filter(x=>x.endsWith('.js')).map(x=>'js/'+x).concat(['lib/RDKit_minimal.js','lib/RDKit_minimal.wasm']);return Object.fromEntries(files.sort().map(f=>[f,createHash('sha256').update(fs.readFileSync(path.join(root,'frontend/dist',f))).digest('hex')]));}
export const sourceChanges=(before,after)=>[...new Set([...Object.keys(before),...Object.keys(after)])].filter(k=>before[k]!==after[k]);
