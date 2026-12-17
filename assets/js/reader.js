(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
  const save = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
  const root = document.documentElement;
  const column = $('.paper');
  const text = $('.article-body');
  const sidebar = $('#contents');
  const scroller = $('.toc-scroll');
  const filter = $('#toc-filter');
  const mobile = matchMedia('(max-width: 930px)');
  const menu = $('.mobile-menu');
  const dismiss = $('.close-contents');
  const backdrop = $('.contents-backdrop');
  const progressKey = 'ai-learning-position:' + document.body.dataset.article;
  const stored = read(progressKey);
  const resume = $('#resume');
  const bar = $('#reading-bar');
  const topbar = $('.topbar');
  const smaller = $('#font-smaller');
  const larger = $('#font-larger');

  // Markdown tables need the same local scroll area as hand-authored ones.
  for (const table of text.querySelectorAll('table')) {
    if (table.closest('.table-wrap')) continue;
    const wrapper = document.createElement('div');
    wrapper.className = 'table-wrap';
    table.replaceWith(wrapper);
    wrapper.append(table);
  }

  // Native MathML does not reliably create its own scrollport on iOS.
  for (const math of text.querySelectorAll('math[display=block]')) {
    const line = math.parentElement;
    if (line.tagName === 'P' && line.childNodes.length === 1) line.classList.add('math-line');
  }
  const longMath = [...text.querySelectorAll('math[display=inline], mjx-container:not([display])')]
    .filter(el => el.getBoundingClientRect().width > 155);
  for (const math of longMath) {
    const wrapper = document.createElement('span');
    wrapper.className = 'inline-math';
    math.replaceWith(wrapper);
    wrapper.append(math);
  }

  // Generated notes may supply a curated outline. Plain HTML / Markdown needs only headings.
  const list = $('.toc-list');
  if (!list.childElementCount) {
    text.querySelectorAll('h2').forEach((heading, i) => {
      if (!heading.id) heading.id = 'part-' + (i + 1);
      const row = document.createElement('li');
      row.className = 'toc-chapter';
      row.innerHTML = '<div class="toc-row"><a></a></div>';
      const link = row.querySelector('a');
      link.href = '#' + encodeURIComponent(heading.id);
      link.textContent = heading.textContent;
      list.append(row);
    });
  }
  const chapters = $$('.toc-chapter');
  const locations = $$('.toc-scroll a').map(link => ({
    link, chapter: link.closest('.toc-chapter'),
    target: document.getElementById(decodeURIComponent(link.hash.slice(1)))
  })).filter(item => item.target);
  const hasOutline = locations.length > 0;
  if (!hasOutline) {
    sidebar.hidden = true;
    $('.layout').classList.add('no-toc');
  }
  menu.hidden = dismiss.hidden = !hasOutline;
  filter.closest('label').hidden = locations.length < 8;

  function expand(chapter, open) {
    const sub = chapter.querySelector('.toc-children');
    if (!sub) return;
    sub.hidden = !open;
    chapter.querySelector('.toc-toggle').setAttribute('aria-expanded', String(open));
  }
  for (const toggle of $$('.toc-toggle')) {
    toggle.hidden = false;
    toggle.addEventListener('click', () => {
      expand(toggle.closest('.toc-chapter'), toggle.getAttribute('aria-expanded') !== 'true');
    });
  }

  let current, positions = [], scheduled = false, measureNeeded = true;
  const headerHeight = () => topbar.offsetHeight;
  function showInOutline(item) {
    if (!item || !scroller.clientHeight) return;
    const box = item.link.getBoundingClientRect(), frame = scroller.getBoundingClientRect();
    if (box.top < frame.top + 4) scroller.scrollTop += box.top - frame.top - 4;
    if (box.bottom > frame.bottom - 18) scroller.scrollTop += box.bottom - frame.bottom + 18;
  }
  function mark(item) {
    if (!item || current === item) return;
    current?.link.removeAttribute('aria-current');
    item.link.setAttribute('aria-current', 'location');
    if (current?.chapter !== item.chapter) {
      current?.chapter.classList.remove('is-current');
      item.chapter.classList.add('is-current');
      if (!filter.value) {
        if (current) expand(current.chapter, false);
        expand(item.chapter, true);
      }
    }
    current = item;
    if (!filter.value && !mobile.matches && !scroller.matches(':hover,:focus-within')) showInOutline(item);
  }
  function progress() {
    return Math.min(1, Math.max(0, scrollY / Math.max(1, root.scrollHeight - innerHeight)));
  }
  function update() {
    scheduled = false;
    if (measureNeeded) {
      positions = locations.map(({ target }) => target.getBoundingClientRect().top + scrollY);
      measureNeeded = false;
    }
    const offset = scrollY + headerHeight() + 42;
    let index = 0;
    while (index + 1 < positions.length && positions[index + 1] <= offset) index++;
    const pct = progress();
    if (pct >= .999) index = locations.length - 1;
    mark(locations[index]);
    bar.style.transform = 'scaleX(' + pct + ')';
    const label = $('#reading-label');
    const next = pct > .001 ? Math.round(pct * 100) + '%' : '';
    if (label.textContent !== next) label.textContent = next;
  }
  function schedule(measure = false) {
    measureNeeded ||= measure;
    if (!scheduled) { scheduled = true; requestAnimationFrame(update); }
  }

  // A drawer on narrow screens, a persistent column on wider ones.
  function drawer(open, returnFocus = true) {
    document.body.classList.toggle('toc-open', open);
    sidebar.classList.toggle('drawer', open);
    menu.setAttribute('aria-expanded', String(open));
    backdrop.hidden = !open;
    column.inert = topbar.inert = open;
    if (open) {
      sidebar.setAttribute('role', 'dialog');
      sidebar.setAttribute('aria-modal', 'true');
      dismiss.focus({ preventScroll: true });
      showInOutline(current);
    } else {
      sidebar.removeAttribute('role');
      sidebar.removeAttribute('aria-modal');
      if (returnFocus) menu.focus({ preventScroll: true });
    }
  }
  menu.addEventListener('click', () => drawer(true));
  dismiss.addEventListener('click', () => drawer(false));
  backdrop.addEventListener('click', () => drawer(false));
  mobile.addEventListener('change', () => {
    drawer(false, false);
    if (!mobile.matches) showInOutline(current);
  });
  sidebar.addEventListener('keydown', event => {
    if (backdrop.hidden) return;
    if (event.key === 'Escape') {
      if (event.target === filter && filter.value) return;
      event.preventDefault();
      drawer(false);
    }
    if (event.key === 'Tab') {
      const focusable = [...sidebar.querySelectorAll('button, a, input')].filter(el => el.getClientRects().length);
      const first = focusable[0], last = focusable.at(-1);
      if (event.shiftKey && event.target === first) { event.preventDefault(); last.focus(); }
      if (!event.shiftKey && event.target === last) { event.preventDefault(); first.focus(); }
    }
  });
  function filterOutline() {
    const query = filter.value.trim().toLowerCase();
    for (const chapter of chapters) {
      const link = chapter.querySelector('.toc-row a');
      const any = (link.textContent + ' ' + link.title).toLowerCase().includes(query);
      let childFound = false;
      for (const child of chapter.querySelectorAll('.toc-children li')) {
        const match = any || child.textContent.toLowerCase().includes(query);
        child.hidden = !match;
        childFound ||= match;
      }
      chapter.hidden = !any && !childFound;
      expand(chapter, !!query || current?.chapter === chapter);
    }
    let visible = false;
    for (const row of [...list.children].reverse()) {
      if (row.classList.contains('toc-group-label')) { row.hidden = !visible; visible = false; }
      else visible ||= !row.hidden;
    }
    $('.no-results').hidden = chapters.some(chapter => !chapter.hidden);
    if (!query) showInOutline(current);
  }
  filter.addEventListener('input', filterOutline);
  scroller.addEventListener('click', event => {
    const a = event.target.closest('a');
    if (!a || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (mobile.matches) drawer(false, false);
    if (filter.value) { filter.value = ''; filterOutline(); }
    const dest = document.getElementById(decodeURIComponent(a.hash.slice(1)));
    if (dest) {
      dest.tabIndex = -1;
      dest.focus({preventScroll: true});
    }
  });

  // Locate the first visible block even if the line below the toolbar is a margin.
  // Scrolling the document ourselves avoids counting browser scroll anchoring twice.
  const blocks = [...text.querySelectorAll('h2,h3,h4,p,pre,li,figure,.table-wrap,mjx-container[display=true]')];
  function firstVisibleBlock() {
    const edge = headerHeight() + 25;
    let lo = 0, hi = blocks.length;
    while (lo < hi) {
      const mid = Math.floor((hi + lo) / 2);
      if (blocks[mid].getBoundingClientRect().top <= edge) lo = mid + 1;
      else hi = mid;
    }
    const prev = blocks[lo - 1];
    return prev && prev.getBoundingClientRect().bottom > edge ? prev : blocks[lo] || prev;
  }
  function fontSize() { return parseFloat(getComputedStyle(text).fontSize); }
  function setFont(size) {
    if (size) root.style.setProperty('--body-size', Math.min(23, Math.max(15, size)) + 'px');
    smaller.disabled = fontSize() <= 15;
    larger.disabled = fontSize() >= 23;
    schedule(true);
  }
  function changeSize(delta) {
    const anchor = scrollY > 0 ? firstVisibleBlock() : null;
    const oldY = anchor?.getBoundingClientRect().top;
    root.style.overflowAnchor = 'none';
    setFont(fontSize() + delta);
    save('ai-learning-font-size', fontSize());
    if (anchor) {
      const shift = anchor.getBoundingClientRect().top - oldY;
      window.scrollTo({ top:scrollY + shift, behavior:'instant' });
    }
    root.style.removeProperty('overflow-anchor');
  }
  smaller.addEventListener('click', () => changeSize(-1));
  larger.addEventListener('click', () => changeSize(1));
  setFont(Number(read('ai-learning-font-size')));

  // Keep compatibility with older saved positions containing only a heading id.
  let resumePending = false;
  if (!location.hash && stored?.progress > 0 && stored.progress < 99 && document.getElementById(stored.id)) {
    resume.hidden = false;
    resumePending = true;
    resume.addEventListener('click', () => {
      const target = document.getElementById(stored.id);
      const block = blocks[stored.block] || target;
      resumePending = false;
      resume.hidden = true;
      block.scrollIntoView({ block:'start' });
    });
  }
  function savePosition() {
    const pct = Math.round(progress()*1000)/10;
    if (!current || !backdrop.hidden || (resumePending && scrollY < innerHeight * .5)) return;
    if (scrollY >= innerHeight * .5) { resumePending = false; resume.hidden = true; }
    const block = blocks.indexOf(firstVisibleBlock());
    save(progressKey, { id:current.target.id, progress:scrollY > innerHeight * .5 ? pct : 0, block });
  }
  let timer;
  addEventListener('scroll', () => {
    schedule(); clearTimeout(timer); timer = setTimeout(savePosition, 450);
  }, { passive:true });
  addEventListener('pagehide', savePosition);
  document.addEventListener('visibilitychange', () => { if (document.hidden) savePosition(); });
  addEventListener('resize', () => schedule(true));
  addEventListener('pageshow', () => schedule(true));
  new ResizeObserver(() => schedule(true)).observe(column);
  update();

  const viewer = $('.viewer');
  const viewport = $('.zoom-viewport');
  const zoomSize = $('#zoom-size');
  const large = new Image();
  viewport.append(large);
  function zoom(original) {
    viewport.classList.toggle('original', original);
    zoomSize.textContent = original ? '适应窗口' : '原图尺寸';
    zoomSize.setAttribute('aria-pressed', String(original));
  }
  const toggleZoom = () => zoom(!viewport.classList.contains('original'));
  zoomSize.addEventListener('click', toggleZoom);
  large.addEventListener('click', toggleZoom);
  $('#zoom-close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', event => {
    if (event.target === viewer) viewer.close();
  });
  for (const image of text.querySelectorAll('img')) {
    if (image.closest('a,button') || !viewer.showModal) continue;
    image.tabIndex = 0;
    image.setAttribute('role','button');
    image.setAttribute('aria-label','放大查看' + (image.alt ? ' ' + image.alt : '配图'));
    function openImage() {
      zoom(false);
      large.src = image.currentSrc || image.src;
      large.alt = image.alt;
      viewer.querySelector('p').textContent = image.alt;
      viewer.showModal();
      $('#zoom-close').focus({preventScroll:true});
    }
    image.addEventListener('click', openImage);
    image.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openImage(); }
    });
  }
  // Long equations and tables can be panned by touch, mouse or keyboard.
  const scrollAreas = text.querySelectorAll('pre,.table-wrap,.math-line,.inline-math,mjx-container[display=true]');
  function showEdges(node) {
    const end = node.scrollWidth - node.clientWidth;
    node.classList.toggle('more-left', node.scrollLeft > 1);
    node.classList.toggle('more-right', end - node.scrollLeft > 1);
  }
  for (const area of scrollAreas) {
    area.addEventListener('scroll', () => showEdges(area), {passive:true});
  }
  new ResizeObserver(() => {
    for (const area of scrollAreas) {
      if (area.scrollWidth > area.clientWidth + 1) area.tabIndex = 0;
      else area.removeAttribute('tabindex');
      showEdges(area);
    }
  }).observe(text);
  $('#print').addEventListener('click', () => window.print());
  let collapsed = [];
  addEventListener('beforeprint', () => {
    collapsed = $$('details:not([open])');
    for (const el of collapsed) el.open = true;
  });
  addEventListener('afterprint', () => {
    for (const el of collapsed) el.open = false;
    schedule(true);
  });
})();
