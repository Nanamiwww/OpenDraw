// Follow local ES module imports. The worker entry and the CommonJS/WASM
// RDKit loader are separate runtime entry points in the Windows packager.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const pending = ['mcp/server.mjs','mcp/worker.mjs','mcp/config.mjs'];
const files = new Set();
while (pending.length) {
  const name = pending.pop();
  if (files.has(name)) continue;
  if (!/^(?:mcp\/|frontend\/dist\/js\/)[\w./-]+\.m?js$/.test(name)) throw Error('Unexpected module: '+name);
  files.add(name);
  const source = fs.readFileSync(path.join(root,name),'utf8');
  const imports = /(?:^\s*(?:import|export)\s+(?:[^'";]*?\sfrom\s*)?|\bimport\(\s*)['"](\.[^'"]+)['"]/gm;
  for (const [,relative] of source.matchAll(imports)) pending.push(path.posix.join(path.posix.dirname(name),relative));
}
console.log([...files].sort().join('\n'));
