// The in-app reader and the portable HTML share this small Markdown subset.
// Insert only text nodes and bundled figures. No HTML or remote images.
export function mountManual(host, source, imageURL, copyText = value => navigator.clipboard.writeText(value)) {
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
    for (const part of text.split(/(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\(#guide-\d{2}\)|\bUTF-(?:8|16)\b)/)) {
      if (part.startsWith('`')) node.append(el('code', part.slice(1,-1)));
      else if (/^UTF-(?:8|16)$/.test(part)) node.append(el('span', part, 'od-token'));
      else if (part.startsWith('**')) node.append(el('strong', part.slice(2,-2)));
      else if (/^\[.+\]\(#guide-\d{2}\)$/.test(part)) {
        const link = el('a',part.slice(1,part.indexOf(']')));
        const target = part.slice(-9,-1);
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
      else node.append(part);
    }
    return node;
  };
  const nav = el('nav'), find = el('input'), list = el('div', '', 'od-index');
  const panel = el('div', '', 'od-panel'), content = el('div', '', 'od-pages');
  const status = el('span'), tools = el('div', '', 'od-controls');
  const contents = el('div', '', 'od-contents');
  const book = source.split(/\r?\n/);
  const title = book.shift().replace(/^# /, '');
  contents.append(el('h1', title), el('div'));
  find.type = 'search';
  find.placeholder = '搜索操作、格式或快捷键';
  find.setAttribute('aria-label', '搜索手册');
  status.setAttribute('role', 'status');
  content.tabIndex = 0;
  const pages = [], trail = [];
  const returnToLink = button('返回', () => {
    const prev = trail.pop();
    if (!prev) return;
    find.value = prev.query;
    filter(prev.index);
    content.scrollTop = prev.offset;
    prev.link.focus({preventScroll:true});
  });
  returnToLink.title = '返回跳转前的章节';
  const feedback = el('div', '', 'od-notice');
  feedback.setAttribute('role','status');
  let noticeTimer;
  function copyButton(code) {
    const value = code.textContent;
    const trigger = button('复制', async () => {
      try {
        await copyText(value);
        feedback.textContent = '已复制 ' + value;
      } catch {
        if (!host.isConnected || !code.getClientRects().length) return;
        const range = document.createRange();
        range.selectNodeContents(code);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        feedback.textContent = '未能写入剪贴板。已选中内容，请手动复制。';
      }
      clearTimeout(noticeTimer);
      noticeTimer = setTimeout(() => { feedback.textContent = ''; }, 2600);
    });
    trigger.className = 'od-copy';
    trigger.setAttribute('aria-label','复制 ' + value);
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
    const close = button('关闭大图  Esc', closeZoom);
    const full = img.cloneNode();
    full.title = '点击切换原图与适合窗口';
    full.onclick = () => {
      full.classList.toggle('od-full');
      close.focus({preventScroll:true});
    };
    const frame = el('div');
    frame.tabIndex = -1;
    frame.append(full);
    zoom.append(close, frame);
    zoom.onkeydown = e => {
      if (e.key === 'Escape' || e.key === 'Tab') {
        e.preventDefault();
        e.stopPropagation();
        if (e.key === 'Escape') closeZoom();
      }
    };
    nav.inert = panel.inert = true;
    host.append(zoom);
    close.focus();
  }
  const back = button('上一节', () => select(current-1));
  const next = button('下一节', () => select(current+1));
  const groups = [];
  for (const raw of book) {
    const line = raw.trim();
    if (!line) continue;
    if (last === 'pre' && line !== '```') {
      block.textContent += raw + '\n';
      continue;
    }
    if (/^<a id="guide-\d{2}"><\/a>$/.test(line)) continue;
    if (line.startsWith('## ')) {
      group = line.slice(3);
      menu = el('section');
      menu.append(el('h3', group));
      list.append(menu);
      groups.push(menu);
      links = el('section');
      links.append(el('h3', group));
      contents.lastChild.append(links);
      last = '';
      continue;
    }
    if (line.startsWith('### ')) {
      const heading = line.slice(4);
      const n = String(pages.length+1).padStart(2, '0');
      const article = el('article'), head = el('header');
      article.id = 'guide-' + n;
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
    const art = page.article;
    const pic = line.match(/^!\[(.+?)\]\(figs\/([a-zA-Z0-9-]+)\.png\)$/);
    if (pic) {
      if (last !== 'figures') {
        block = el('div', '', 'od-figures');
        art.append(block);
      }
      last = 'figures';
      const fig = el('figure'), img = el('img');
      img.alt = pic[1];
      img.dataset.figure = pic[2];
      img.src = imageURL('figs/' + pic[2] + '.png');
      const open = button('', () => showZoom(img,open));
      open.title = '查看大图';
      open.append(img);
      const caption = el('figcaption');
      for (const label of pic[1].split('　')) caption.append(el('span',label));
      fig.append(open, caption);
      block.append(fig);
      if (['file','chem','name','details','view','atom','editor','export','saveTpl','sdf','office','context','record','check','viewdata','files','import','help','lookup'].includes(pic[2])) block.classList.add('od-side');
      if (block.children.length > 1) block.classList.remove('od-side');
      continue;
    }
    if (line.startsWith('```')) {
      if (last === 'pre') last = '';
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
        const names = row.lastChild;
        names.replaceChildren(...names.textContent.match(/[^、]+、?/g).map(name => el('span',name,'od-template')));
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
    else if (line.startsWith('> ')) art.append(rich('aside',line.slice(2)));
    else art.append(rich('p',line));
  }
  const norm = s => s.toLowerCase().replace(/\s+/g,'');
  for (const p of pages) p.search = norm(p.article.textContent);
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
    status.textContent = active ? (find.value ? '匹配 ' : '章节 ') + (index+1)+' / '+matches.length : '未找到相关章节，请换个关键词';
    content.scrollTop = 0;
    if (active) active.item.scrollIntoView({block:'nearest'});
  }
  function filter(index = 0) {
    const words = find.value.trim().toLowerCase().split(/\s+/);
    matches = pages.filter(p => words.every(w => p.search.includes(w)));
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
