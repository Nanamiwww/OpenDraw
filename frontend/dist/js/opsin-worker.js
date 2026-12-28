// Reads chemical names off the page's thread (see opsin.js).
// A classic worker supports the RDKit UMD loader for CIP validation.
const api=import('./opsin.js');
api.then(m=>m.loadOpsin()).catch(() => {}); // ready by the time a name is typed
globalThis.onmessage = async ({ data: { id, name } }) => {
  let result;
  try { result = await (await api).readName(name); } catch (e) { result = { smiles: '', failed: true, message: String(e?.message || e) }; }
  postMessage({ id, result });
};
