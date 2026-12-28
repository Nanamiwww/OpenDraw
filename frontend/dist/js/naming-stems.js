// Shared by the forward and inverse naming rules.
// P-16.3.6: bis(sulfanyl) denotes two –SH groups. The unbracketed
// disulfanyl denotes a single –S–SH group; the distinction matters
// even if a particular structure has only one possible reading.
const distinctSites=new Set(['sulfanyl','selanyl','tellanyl','phosphanyl','boranyl','azaniumyl','disulfanyl']);
export function requiresBis(word) {return distinctSites.has(word);}
const EN_STEM = { 1: 'meth', 2: 'eth', 3: 'prop', 4: 'but', 5: 'pent', 6: 'hex', 7: 'hept', 8: 'oct', 9: 'non', 10: 'dec', 11: 'undec', 20: 'icos' };
const EN_UNIT = ['', 'hen', 'do', 'tri', 'tetra', 'penta', 'hexa', 'hepta', 'octa', 'nona'];
const EN_TENS = ['', '', '', 'triacont', 'tetracont', 'pentacont', 'hexacont', 'heptacont', 'octacont', 'nonacont'];
export function chainStem(n) {
  if (EN_STEM[n]) return EN_STEM[n];
  if (!Number.isInteger(n) || n < 1 || n > 99) return null;
  const t = Math.floor(n / 10), u = n % 10;
  if (t === 1) return EN_UNIT[u] + 'dec';
  if (t === 2) return u === 1 ? 'henicos' : EN_UNIT[u] + 'cos';
  return EN_UNIT[u] + EN_TENS[t];
}
const ZH_DIGIT = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
export function zhNum(n) {
  if (n < 10) return ZH_DIGIT[n];
  if (n === 10) return '十';
  if (n < 20) return '十' + ZH_DIGIT[n - 10];
  return ZH_DIGIT[Math.floor(n / 10)] + '十' + ZH_DIGIT[n % 10];
}
const ZH_STEM = ['', '甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
export const zhStem = (n) => (n <= 10 ? ZH_STEM[n] : zhNum(n));
