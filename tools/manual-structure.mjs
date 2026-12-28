// Validate the reader's Markdown subset before generating an offline manual.
// A missing chapter must fail the build, not append its text to another page.
export function checkManualStructure(source, lang, expected) {
  const lines = source.replace(/\r\n?/g,'\n').split('\n');
  const ids = new Set(), order = new Map(), chapters = [], links = [];
  let group = 0, page = false, anchor = '', code = false, line = 1;
  const fail = what => { throw Error(lang + ' manual, line ' + line + ' — ' + what); };
  if (!/^# \S/.test(lines[0] || '')) fail('missing title');
  for (line = 2; line <= lines.length; line++) {
    const text = lines[line - 1].trim();
    if (!text) continue;
    if (code) { if (text === '```') code = false; continue; }
    if (/^## \S/.test(text)) {
      if (anchor || group && !page) fail('empty group or unpaired anchor');
      group++;
      page = false;
      continue;
    }
    const tag = text.match(/^<a id="(guide-\d{2,3})"><\/a>$/);
    if (tag) {
      if (!group || anchor || ids.has(tag[1])) fail('misplaced or duplicate anchor');
      anchor = tag[1]; ids.add(anchor);
      continue;
    }
    if (/^### \S/.test(text)) {
      if (!group || !anchor) fail('chapter needs a group and an anchor');
      chapters.push(group + '/' + anchor);
      order.set(anchor, chapters.length);
      page = true; anchor = '';
      continue;
    }
    if (!page || anchor || /^#{1,3}(?:\s|$)/.test(text) || text.startsWith('<a id=')) fail('text outside a chapter');
    if (text.startsWith('```')) code = true;
    for (const m of text.matchAll(/\]\(#(guide-\d{2,3})\)/g)) {
      // The anchor is stable across editions, the printed section number is not.
      const label = text.slice(text.lastIndexOf('[', m.index) + 1, m.index).trim();
      const number = label.match(/^(?:第\s*(\d{1,3})\s*[节節]|(?:Abschnitt|section|sección|seção|раздел)\s*(\d{1,3})\b|(\d{1,3})\s*(?:절|·))/iu);
      links.push({ id:m[1], line, section:number && Number(number[1] || number[2] || number[3]) });
    }
  }
  if (!page || anchor || code || !chapters.length) fail('incomplete chapter or code block');
  for (const link of links) {
    line = link.line;
    if (!ids.has(link.id)) fail('unresolved link to ' + link.id);
    if (link.section != null && order.get(link.id) !== link.section)
      fail('section ' + link.section + ' points to ' + link.id + ', expected ' + order.get(link.id));
  }
  if (expected && chapters.join(',') !== expected.join(',')) fail('chapter order differs from the other languages');
  return chapters;
}
