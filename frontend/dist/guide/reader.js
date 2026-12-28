// The in-app reader and the portable HTML share this small Markdown subset.
// Insert only text nodes and bundled figures. No HTML or remote images.
export function mountManual(host, source, imageURL, copyText = value => navigator.clipboard.writeText(value),tr=value=>value) {
  const el = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const button = (label, action) => {
    const b = el('button', label);
    b.type = 'button';
    b.onclick = action;
    return b;
  };
  const rich = (tag, text) => {
    const node = el(tag);
    for (const part of text.split(/(`[^`]+`|\*\*[^*]+\*\*|(?<![A-Za-z0-9_*\x60])\*(?![\s*])[^*\x60\n]{1,160}(?<!\s)\*(?![*A-Za-z0-9_])|\[[^\]]+\]\(#guide-\d{2,3}\)|\bUTF-(?:8|16)\b)/)) {
      if (part.length>2 && part.startsWith('`') && part.endsWith('`')) node.append(el('code', part.slice(1,-1)));
      else if (/^UTF-(?:8|16)$/.test(part)) node.append(el('span', part, 'od-token'));
      else if (part.length>4 && part.startsWith('**') && part.endsWith('**')) node.append(el('strong', part.slice(2,-2)));
      else if (/^\*[^*]+\*$/.test(part)) node.append(el('em',part.slice(1,-1)));
      else if (/^\[.+\]\(#guide-\d{2,3}\)$/.test(part)) {
        const link = el('a',part.slice(1,part.indexOf(']')));
        const target = part.slice(part.lastIndexOf('#')+1,-1);
        link.href = '#' + target;
        link.onclick = e => {
          e.preventDefault();
          const dest = pages.findIndex(p => p.article.id === target);
          if (dest < 0) return;
          trail.push({query:find.value, index:current, offset:content.scrollTop, link});
          find.value = '';
          filter(dest);
          content.focus({preventScroll:true});
        };
        node.append(link);
      }
      else {
        // Plain text stays searchable and copyable as KSV / kq. No embedded
        // HTML is parsed, including in code examples and figure captions.
        for (const token of part.split(/(?<![A-Za-z0-9_])(KSV|kq)(?![A-Za-z0-9_])/)) {
          if (token === 'KSV' || token === 'kq') {
            const symbol = el('span', '', 'od-token');
            symbol.append(el('em', token[0]), el('sub', token.slice(1)));
            node.append(symbol);
          } else if (token) node.append(token);
        }
      }
    }
    return node;
  };
  const nav = el('nav'), find = el('input'), list = el('div', '', 'od-index');
  const panel = el('div', '', 'od-panel'), content = el('div', '', 'od-pages');
  const status = el('span'), tools = el('div', '', 'od-controls');
  const contents = el('div', '', 'od-contents');
  // In the Markdown files an alert marker occupies its own quoted line.
  // Older single-line markers also work in the offline and desktop readers.
  const book = source.replace(/^(> \[!(?:TIP|NOTE|WARNING)\])\r?\n> (?=\S)/gm,'$1 ').split(/\r?\n/);
  const title = book.shift().replace(/^# /, '');
  const printGroups = [];
  find.type = 'search';
  find.placeholder = tr('搜索手册');
  find.title = tr('搜索操作、格式或快捷键');
  find.setAttribute('aria-label', tr('搜索手册'));
  status.setAttribute('role', 'status');
  content.tabIndex = 0;
  const pages = [], trail = [];
  const returnToLink = button(tr('返回'), () => {
    const prev = trail.pop();
    if (!prev) return;
    find.value = prev.query;
    filter(prev.index);
    content.scrollTop = prev.offset;
    prev.link.focus({preventScroll:true});
  });
  returnToLink.title = tr('返回跳转前的章节');
  const feedback = el('div', '', 'od-notice');
  feedback.setAttribute('role','status');
  let noticeTimer;
  function copyButton(code,example=false) {
    const value = example ? code.textContent.trimEnd() : code.textContent;
    const label = example ? code.closest('article').querySelector('h2').textContent : value;
    const trigger = button(tr('复制'), async () => {
      try {
        await copyText(value);
        feedback.textContent = example ? tr('已复制') : tr('已复制 ') + value;
      } catch {
        if (!host.isConnected || !code.getClientRects().length) return;
        const range = document.createRange();
        range.selectNodeContents(code);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        feedback.textContent = tr('未能写入剪贴板。已选中内容，请手动复制。');
      }
      clearTimeout(noticeTimer);
      noticeTimer = setTimeout(() => { feedback.textContent = ''; }, 2600);
    });
    trigger.className = 'od-copy';
    trigger.setAttribute('aria-label',tr('复制 ') + label);
    return trigger;
  }
  let current, group, menu, links, page, last, block, zoom, opener;
  function closeZoom() {
    if (!zoom) return;
    zoom.remove();
    zoom = null;
    nav.inert = panel.inert = false;
    opener.focus({preventScroll:true});
  }
  function showZoom(img, trigger) {
    opener = trigger;
    zoom = el('div', '', 'od-zoom');
    zoom.tabIndex = -1;
    zoom.setAttribute('role','dialog');
    zoom.setAttribute('aria-label',img.alt);
    const close = button(tr('关闭大图  Esc'), closeZoom);
    const full = img.cloneNode();
    full.title = tr('点击切换原图与适合窗口');
    full.tabIndex = 0;
    full.setAttribute('role','button');
    full.setAttribute('aria-label',tr('适合窗口 / 实际大小'));
    full.setAttribute('aria-pressed','false');
    const toggle = () => {
      full.setAttribute('aria-pressed',String(full.classList.toggle('od-full')));
      full.focus({preventScroll:true});
    };
    full.onclick = toggle;
    const frame = el('div');
    frame.tabIndex = -1;
    frame.append(full);
    zoom.append(close, frame);
    zoom.onkeydown = e => {
      if (e.key === 'Escape' || e.key === 'Tab') {
        e.preventDefault();
        e.stopPropagation();
        if (e.key === 'Escape') closeZoom();
        else (document.activeElement===close?full:close).focus({preventScroll:true});
      } else if (e.target===full && (e.key==='Enter'||e.key===' ')) {
        e.preventDefault();
        e.stopPropagation();
        if(!e.repeat)toggle();
      }
    };
    nav.inert = panel.inert = true;
    host.append(zoom);
    close.focus();
  }
  const back = button(tr('上一节'), () => select(current-1));
  const next = button(tr('下一节'), () => select(current+1));
  const groups = [];
  let anchor;
  for (const raw of book) {
    const line = raw.trim();
    if (!line) continue;
    if (last === 'pre' && line !== '```') {
      block.textContent += raw + '\n';
      continue;
    }
    // Permalinks belong to topics. Running numbers follow the reading order.
    const tag = line.match(/^<a id="(guide-\d{2,3})"><\/a>$/);
    if (tag) { anchor = tag[1]; continue; }
    if (line.startsWith('## ')) {
      page = null;
      anchor = null;
      group = line.slice(3);
      menu = el('section');
      menu.append(el('h3', group));
      list.append(menu);
      groups.push(menu);
      links = el('section');
      links.append(el('h3', group));
      printGroups.push(links);
      last = '';
      continue;
    }
    if (line.startsWith('### ')) {
      if (!menu || !links) { anchor = null; continue; }
      const heading = line.slice(4);
      const n = String(pages.length+1).padStart(2, '0');
      const article = el('article'), head = el('header');
      article.id = anchor || 'guide-' + n;
      anchor = null;
      head.append(el('span','OpenDraw   /   ' + group),el('b',n));
      article.append(head, el('h2', heading));
      content.append(article);
      const item = button('', () => select(matches.indexOf(entry)));
      item.append(el('span',n),heading);
      menu.append(item);
      const link = el('a');
      link.href = '#' + article.id;
      link.append(heading,el('b',n));
      links.append(link);
      const entry = { article, item, heading };
      pages.push(entry);
      page = entry;
      last = '';
      continue;
    }
    if (!page) continue;
    const art = page.article;
    const pic = line.match(/^!\[(.+?)\]\(figs\/((?:[a-z]{2}(?:-[A-Z]{2})?\/)?)([a-zA-Z0-9-]+)\.webp\)$/);
    if (pic) {
      if (last !== 'figures') {
        block = el('div', '', 'od-figures');
        art.append(block);
      }
      last = 'figures';
      const fig = el('figure'), img = el('img');
      img.alt = pic[1];
      img.dataset.figure = pic[3];
      img.src = imageURL('figs/' + pic[2] + pic[3] + '.webp');
      const open = button('', () => showZoom(img,open));
      open.title = tr('查看大图');
      open.append(img);
      const caption = el('figcaption');
      for (const label of pic[1].split('　')) {
        // Keep plain alternative text and the original label boundaries.
        const item = el('span');
        for (const part of label.split(/(\bm\/z\b)/)) {
          if (part) item.append(part === 'm/z' ? el('em',part) : part);
        }
        caption.append(item);
      }
      fig.append(open, caption);
      block.append(fig);
      if (['file','chem','name','details','view','atom','editor','export','saveTpl','sdf','office','context','record','check','viewdata','files','import','help','lookup','objmenu','nick','guide-q-formats','guide-q-units'].includes(pic[3])) block.classList.add('od-side');
      if (block.children.length > 1) block.classList.remove('od-side');
      continue;
    }
    if (line.startsWith('```')) {
      if (last === 'pre') {
        last = '';
        const example=el('div','','od-snippet');
        block.before(example);
        example.append(block,copyButton(block,true));
      }
      else { last = 'pre'; block = el('pre'); art.append(block); }
      continue;
    }
    if (line.startsWith('|')) {
      if (/^\|[ \-:|]+\|$/.test(line)) continue;
      const first = last !== 'table';
      if (first) { block = el('table'); art.append(block); }
      last = 'table';
      const row = el('tr');
      for (const cell of line.slice(1,-1).split('|')) row.append(rich(first?'th':'td',cell.trim()));
      // Break the template index between names, keeping each locant and
      // abbreviation with its compound. The punctuation remains copyable.
      if (!first && art.id === 'guide-16') {
        const cell = row.lastChild;
        // A space after a comma separates entries. The commas in locants
        // such as 1,2,3-triazole are part of the name.
        const names = cell.textContent.match(/.+?(?:、|, |$)/g) || [];
        cell.replaceChildren();
        for (const name of names) {
          cell.append(el('span',name.trimEnd(),'od-template'));
          if (name.endsWith(' ')) cell.append(' ');
        }
      }
      const code = row.firstChild.querySelector('code:only-child');
      if (code && /^opendraw_\w+$/i.test(code.textContent)) {
        block.classList.add('od-identifiers');
        const field = el('div','','od-identifier');
        row.firstChild.append(field);
        field.append(code,copyButton(code));
      }
      block.append(row);
      continue;
    }
    const li = line.match(/^(\d+\.|-) (.*)$/);
    if (li) {
      const type = li[1] === '-' ? 'ul' : 'ol';
      if (last !== type) {
        block = el(type);
        if (type === 'ol') block.start = parseInt(li[1],10);
        art.append(block);
      }
      last = type;
      block.append(rich('li',li[2]));
      continue;
    }
    last = '';
    if (line.startsWith('#### ')) art.append(rich('h3',line.slice(5)));
    else if (line.startsWith('> ')) {
      const mark=line.match(/^> \[!(TIP|NOTE|WARNING)\] /);
      const aside=rich('aside',line.slice(mark?mark[0].length:2));
      aside.setAttribute('role','note');
      if(mark){
        const level=mark[1].toLowerCase();
        const lead=level==='warning'?tr('注意'):level==='tip'?tr('技巧'):tr('说明');
        aside.classList.add('od-'+level);
        aside.prepend(el('strong',lead,'od-level'));
      }
      art.append(aside);
    }
    else art.append(rich('p',line));
  }
  // Keep each topic together on the two printed contents pages. The ranges
  // use the same section numbers as the running headers and PDF links.
  let start = 0, end = 0, sheet = [];
  for (const [i, section] of printGroups.entries()) {
    sheet.push(section);
    end += section.childElementCount - 1;
    // Choose the whole-topic boundary nearest the midpoint. Waiting until
    // after a long group can leave too little space on the first sheet.
    const nextSize = (printGroups[i + 1]?.childElementCount ?? 1) - 1;
    if (end < pages.length && (start || 2 * end + nextSize < pages.length)) continue;
    const index = el('div', '', 'od-directory');
    const heading = el(start ? 'p' : 'h1', title, 'od-directory-title');
    heading.append(el('b', String(start + 1).padStart(2,'0') + '–' + end));
    const columns = el('div');
    columns.append(...sheet);
    index.append(heading, columns);
    contents.append(index);
    start = end;
    sheet = [];
  }
  const norm = s => s.toLowerCase().replace(/\s+/g,'');
  for (const p of pages) p.search = norm(p.article.id + " " + p.article.textContent);
  let matches;
  function select(index) {
    current = index;
    returnToLink.hidden = !trail.length;
    feedback.textContent = '';
    const active = matches[index];
    for (const p of pages) {
      p.article.hidden = p !== active;
      if (p === active) p.item.setAttribute('aria-current','page');
      else p.item.removeAttribute('aria-current');
    }
    back.disabled = index < 1;
    next.disabled = index >= matches.length-1;
    status.textContent = active ? (find.value ? tr('匹配 ') : tr('章节 ')) + (index+1)+' / '+matches.length : tr('未找到相关章节，请换个关键词');
    content.scrollTop = 0;
    if (active) active.item.scrollIntoView({block:'nearest'});
  }
  function filter(index) {
    const words = find.value.trim().toLowerCase().split(/\s+/);
    matches = pages.filter(p => words.every(w => p.search.includes(w)));
    // Open the phrase if it occurs as a whole (e.g. "Set rotation center").
    // Keep partial matches and chapter order for navigation and Back.
    if (index == null) {
      const phrase = words.join('');
      index = words.length > 1 ? Math.max(0, matches.findIndex(p => p.search.includes(phrase))) : 0;
    }
    for (const p of pages) p.item.hidden = !matches.includes(p);
    for (const section of groups) section.hidden = !section.querySelector('button:not([hidden])');
    select(index);
  }
  find.oninput = () => filter();
  find.onkeydown = e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      if (matches.length) select(e.shiftKey ? (current+matches.length-1)%matches.length : (current+1)%matches.length);
    }
    if (e.key === 'Escape' && find.value) {
      e.preventDefault();
      e.stopPropagation();
      find.value = '';
      filter();
    }
  };
  nav.append(el('strong',title), find, list);
  tools.append(returnToLink,status,back,next);
  panel.append(tools,content);
  host.replaceChildren(contents,nav,panel,feedback);
  filter();
}
