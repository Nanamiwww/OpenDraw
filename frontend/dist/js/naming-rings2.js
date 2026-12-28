// Ring systems beyond naming-rings.js (1.0.25): fused parents built by
// fusion nomenclature (naming-fusion.js: pyrene, fluoranthene, cyclopenta[a]-
// phenanthrene for steroids, fused heterocycles outside the fixed list),
// von Baeyer systems of three or more rings and polyspiro systems of
// monocycles (naming-vb.js). describeRing2 tries describeRing first and
// these only for the systems it does not name; the result has the shape of
// describeRing's, so the engine numbers and names it the same way.
// (A module of its own: naming-fusion.js imports naming-rings.js.)

import { describeRing, matchTemplate, RingRefusal, bk, boundedFusedPB } from './naming-rings.js';
import { fusionTemplate, interiorLocants } from './naming-fusion.js';
import { vonBaeyer, polySpiro } from './naming-vb.js';
import { compositeSpiro, shortBridgedFused } from './naming-rings-major.js';
import { chargedFused } from './naming-charged-rings.js';

const MORE = /三个及以上环|未知的稠环|多螺环/;

export function describeRing2(sys, ctx) {
  const ionic=chargedFused(sys,ctx);if(ionic)return ionic;
  try {
    return describeRing(sys, ctx);
  } catch (e) {
    if (!(e instanceof RingRefusal) || !MORE.test(e.message)) throw e;
    const r = extended(sys, ctx);
    if (r && r.refuse) throw new RingRefusal(r.refuse);
    if (!r) throw e;
    return r;
  }
}

function extended(sys, ctx) {
  const { at, el } = ctx;
  const atoms = sys.atoms, set = sys.set;
  const rnb = new Map(atoms.map((a) => [a, at[a].nb.filter((x) => set.has(x.to) && ctx.ringBond.has(bk(a, x.to))).map((x) => x.to)]));
  const ordR = (i, j) => { for (const x of at[i].nb) if (x.to === j) return x.o; return 0; };
  const k = atoms.length;
  const hetero = atoms.some((a) => el(a) !== 'C');
  const rs = { atoms, set, rnb, k, hetero, nRings: sys.nRings };
  const allSingle = atoms.every((a) => rnb.get(a).every((b) => ordR(a, b) === 1));
  const ext = atoms.some((a) => !['C', 'N', 'O', 'S', 'Se', 'Te'].includes(el(a)));
  // (a spiro atom joins the blocks: polyspiro of monocycles, P-24.2.2)
  const spiroAtoms = atoms.filter((a) => rnb.get(a).length === 4 && isSpiro(a, rnb));
  if (spiroAtoms.length) {
    if (spiroAtoms.some((a) => el(a) !== 'C')) return { refuse: '螺原子是杂原子，当前命名规则暂不支持' };
    const composite = compositeSpiro(sys, ctx, describeRing2);
    if (composite) return composite;
    const r = polySpiro(atoms, rnb, el);
    if (!r) return { refuse: '螺环的组分是稠环或桥环（如 spiro[环己烷-1,1′-茚]），当前命名规则暂不支持' };
    if (r.refuse) return r;
    return { ...rs, kind: 'spiro', style: 'ene', repl: hetero, spiro: r.spiro, stem: r.stem, numberings: r.numberings, zv: true };
  }
  // fused (ortho- and peri-fused) by fusion nomenclature
  const pbFused=boundedFusedPB(sys,at);
  if (!ext || pbFused) {
    const raw = fusionTemplate(atoms, rnb, el, ctx.legacyConnections);
    const T = !ctx.legacyConnections && raw&&!raw.refuse ? interiorLocants(raw) : raw;
    if (T && !T.refuse) {
      const maps = matchTemplate(T, atoms, rnb, el);
      if (maps.length) {
        const numberings = maps.map((key) => ({ order: [...key.entries()].sort((x, y) => x[1] - y[1]).map(([a]) => a), key }));
        return { ...rs, kind: 'fused', style: 'mancude', numberings, T, pbFused, base: { en: T.en, zh: T.zh, zhWeak: T.zhWeak } };
      }
    }
  }
  // bridged: von Baeyer (P-23.2); an ortho-fused pair of rings that is
  // not saturated would be named by fusion nomenclature – refused
  const bridgedFused = shortBridgedFused(sys, ctx);
  if (bridgedFused) return bridgedFused;
  const V = vonBaeyer(atoms, rnb, el);
  if (V && !V.refuse && V.kind === 'vb') {
    // (a bridged system with isolated double bonds keeps its von Baeyer name
    // with ene endings – tricyclo[5.2.1.0²,⁶]deca-3,8-diene; one with a
    // benzene ring is a bridged fused system, P-25.4 – not here)
    if (V.fusedPair && !allSingle && hasBenzene(atoms, rnb, ordR)) {
      const extended=!ctx.legacyConnections&&shortBridgedFused(sys,ctx,true);
      if(extended)return extended;
      return { refuse: '含苯环的桥连稠环（如三蝶烯、吗啡烷骨架，需桥连稠环命名法），当前命名规则暂不支持' };
    }
    if (atoms.some((a) => rnb.get(a).some((b) => ordR(a, b) === 3))) return { refuse: '环内含叁键，当前命名规则暂不支持' };
    const retainedStem = V.retained?.en === 'cubane' && allSingle ? { en: 'cub', zh: '立方' } : null;
    return { ...rs, kind: 'vb', style: 'ene', repl: hetero, stem: V.stem, numberings: V.numberings, zv: true, retainedStem };
  }
  if (V && V.refuse) return V;
  return null;
}

// an atom whose four ring bonds go into two rings that share only it
function isSpiro(a, rnb) {
  const nb = rnb.get(a);
  // the neighbours fall into two groups not connected without a
  const seen = new Set([a, nb[0]]);
  const st = [nb[0]];
  while (st.length) { const i = st.pop(); for (const j of rnb.get(i)) if (!seen.has(j)) { seen.add(j); st.push(j); } }
  return nb.some((x) => !seen.has(x));
}

// a six-membered ring of alternating double and single bonds
function hasBenzene(atoms, rnb, ordR) {
  for (const s of atoms) {
    const walk = (path) => {
      const cur = path[path.length - 1];
      if (path.length === 6) return rnb.get(cur).includes(s) && ordR(cur, s) === 1;
      const want = path.length % 2 ? 2 : 1;
      for (const nx of rnb.get(cur)) if (!path.includes(nx) && ordR(cur, nx) === want && walk([...path, nx])) return true;
      return false;
    };
    if (walk([s])) return true;
  }
  return false;
}
