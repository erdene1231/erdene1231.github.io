const EDGE = 24;
const SWIPE = 56;
const INTERACTIVE = 'input,select,textarea,button,a,summary,[contenteditable]:not([contenteditable="false"]),[role="slider"],[role="textbox"],[data-no-edge-swipe]';

export function edgeSwipe(start, end) {
  const dx = end.clientX - start.x, dy = end.clientY - start.y;
  if (Math.abs(dx) < SWIPE || Math.abs(dx) < 1.5 * Math.abs(dy)) return null;
  return dx > 0 ? 'right' : 'left';
}

export function eligibleSwipeOrigin(target, win) {
  if (!target?.closest || target.closest(INTERACTIVE)) return false;
  for (let node = target; node && node !== win.document.body; node = node.parentElement) {
    if (node.scrollWidth > node.clientWidth + 2 &&
        /^(auto|scroll|overlay)$/.test(win.getComputedStyle(node).overflowX)) return false;
  }
  return true;
}

export function setupMobileDrawers({menu, detail, siteText, win = window, doc = document}) {
  const summary = menu?.querySelector('summary'), nav = menu?.querySelector('nav');
  const sidebar = detail?.querySelector('.problem-page-sidebar');
  const detailBody = detail?.querySelector('#problem-detail-body');
  if (!menu || !summary || !nav || !sidebar || !detailBody) return;
  const phone = win.matchMedia('(max-width: 760px)'), html = doc.documentElement;
  sidebar.id ||= 'mobile-problem-tools';
  const create = (tag, cls) => {
    const node = doc.createElement(tag);
    node.className = cls; node.dataset.siteNoTranslate = '';
    return node;
  };
  const heading = tools => {
    const head = create('div', 'problem-drawer-header'), selected = create('span', 'problem-drawer-current');
    const switcher = create('button', 'problem-drawer-switch'), exit = create('button', 'mobile-problem-drawer-close');
    switcher.type = exit.type = 'button'; exit.textContent = '×';
    switcher.setAttribute('aria-controls', tools ? nav.id : sidebar.id);
    head.append(...(tools ? [selected, switcher] : [switcher, selected]), exit);
    return {head, selected, switcher, exit};
  };
  const toolsHead = heading(true), siteHead = heading(false);
  const intro = create('div', 'problem-drawer-intro'), title = create('strong', ''), source = create('span', '');
  intro.append(source, title); sidebar.prepend(toolsHead.head, intro); nav.prepend(siteHead.head);
  const backdrop = create('div', 'mobile-drawer-backdrop');
  backdrop.hidden = true; backdrop.setAttribute('aria-hidden', 'true'); doc.body.append(backdrop);
  html.classList.add('has-mobile-drawers');
  let pane = null;
  const available = () => phone.matches && !detail.hidden && !detailBody.hidden;
  const nestedModal = () => [...doc.querySelectorAll('dialog[open],[role="dialog"][aria-modal="true"]:not([hidden])')]
    .some(node => node !== sidebar && node !== nav);
  const focus = node => node.focus({preventScroll:true});
  const sync = () => {
    const active = available(), problem = active && pane === 'problem', site = phone.matches && menu.open;
    html.classList.toggle('mobile-problem-reader', active);
    html.classList.toggle('mobile-problem-drawer-open', problem);
    html.classList.toggle('mobile-left-drawer-open', site);
    backdrop.hidden = !problem && !site; siteHead.head.hidden = !active;
    sidebar.inert = active && !problem;
    for (const [node, open] of [[sidebar, problem], [nav, active && site]]) {
      if (open) { node.setAttribute('role', 'dialog'); node.setAttribute('aria-modal', 'true'); }
      else { node.removeAttribute('role'); node.removeAttribute('aria-modal'); }
    }
    if (active) summary.setAttribute('aria-expanded', String(problem || site));
    else if (!win.matchMedia('(min-width: 1200px)').matches) summary.removeAttribute('aria-expanded');
    summary.setAttribute('aria-controls', active ? sidebar.id + ' ' + nav.id : nav.id);
  };
  const close = (restore = true) => {
    pane = null; if (phone.matches) menu.open = false; sync();
    if (restore && phone.matches) focus(summary);
  };
  const open = next => {
    if (!phone.matches || nestedModal() || (next === 'problem' && !available())) return;
    pane = next; menu.open = next === 'site'; sync();
    focus(next === 'problem' ? toolsHead.exit : available() ? siteHead.exit : summary);
  };
  const update = () => {
    const problem = siteText('Бодлого', 'Problem'), site = siteText('Сайтын цэс', 'Site menu');
    toolsHead.selected.textContent = siteHead.switcher.textContent = problem;
    siteHead.selected.textContent = toolsHead.switcher.textContent = site;
    for (const exit of [toolsHead.exit, siteHead.exit]) {
      exit.setAttribute('aria-label', siteText('Цэс хаах', 'Close menu')); exit.title = exit.getAttribute('aria-label');
    }
    sidebar.setAttribute('aria-label', siteText('Бодлогын хэрэгслүүд', 'Problem tools'));
    nav.setAttribute('aria-label', site);
    if (available() || !win.matchMedia('(min-width: 1200px)').matches) {
      summary.title = available() ? siteText('Бодлогын болон сайтын цэс', 'Problem and site menu') : site;
      summary.setAttribute('aria-label', summary.title);
    }
    title.textContent = detail.querySelector('#detail-title')?.textContent.trim() || '';
    source.textContent = detail.querySelector('#detail-source')?.textContent.trim() || '';
    sync();
  };
  summary.addEventListener('click', event => {
    if (!available()) return;
    event.preventDefault(); if (pane || menu.open) close(); else open('problem');
  });
  toolsHead.switcher.addEventListener('click', event => {
    // The switch lives outside <details>; don't let its document outside-click
    // handler dismiss the site pane that this same event just opened.
    event.stopPropagation(); open('site');
  });
  siteHead.switcher.addEventListener('click', () => open('problem'));
  toolsHead.exit.addEventListener('click', () => close()); siteHead.exit.addEventListener('click', () => close());
  backdrop.addEventListener('click', () => close());
  menu.addEventListener('toggle', () => {
    if (phone.matches && menu.open) pane = 'site'; else if (pane === 'site') pane = null;
    sync();
  });
  doc.addEventListener('focusin', event => {
    // Reading actions deliberately focus the revealed hint/editorial. A nested
    // solver/profile dialog instead keeps its originating tools pane intact.
    if (pane === 'problem' && !sidebar.contains(event.target) &&
        event.target !== summary && !nestedModal()) close(false);
  });
  doc.addEventListener('keydown', event => {
    if (!phone.matches || event.defaultPrevented || nestedModal()) return;
    const root = pane === 'problem' ? sidebar : menu.open ? (available() ? nav : menu) : null;
    if (!root) return;
    if (event.key === 'Escape') { event.preventDefault(); close(); }
    else if (event.key === 'Tab') {
      const order = [...root.querySelectorAll('button,summary,a[href],input,textarea,select,[tabindex]')]
        .filter(node => node.tabIndex >= 0 && !node.disabled && node.getClientRects().length);
      if (!order.length) return;
      const first = order[0], last = order.at(-1);
      if (!root.contains(doc.activeElement) || doc.activeElement === (event.shiftKey ? first : last)) {
        event.preventDefault(); focus(event.shiftKey ? last : first);
      }
    }
  });
  const routeChange = () => { close(false); update(); };
  phone.addEventListener('change', routeChange);
  const observer = new win.MutationObserver(() => {
    if (!available() && pane === 'problem') close(false);
    update();
  });
  for (const node of [detail, detailBody]) observer.observe(node, {attributes:true, attributeFilter:['hidden']});
  for (const node of [detail.querySelector('#detail-title'), detail.querySelector('#detail-source')])
    if (node) observer.observe(node, {childList:true, characterData:true, subtree:true});
  win.addEventListener('popstate', routeChange); win.addEventListener('hashchange', routeChange);
  let start = null;
  doc.addEventListener('touchstart', event => {
    if (!phone.matches || nestedModal() || event.touches.length !== 1 ||
        (win.visualViewport?.scale ?? 1) > 1.05 || !eligibleSwipeOrigin(event.target, win)) { start = null; return; }
    const touch = event.touches[0], width = html.clientWidth;
    const side = touch.clientX <= EDGE ? 'left' : touch.clientX >= width - EDGE ? 'right' : null;
    start = side ? {x:touch.clientX, y:touch.clientY, id:touch.identifier, side} : null;
  }, {passive:true});
  doc.addEventListener('touchmove', event => {
    if (!start) return;
    const touch = event.touches[0];
    if (event.touches.length !== 1 || touch.identifier !== start.id ||
        Math.abs(touch.clientY - start.y) > Math.max(18, Math.abs(touch.clientX - start.x))) start = null;
  }, {passive:true});
  doc.addEventListener('touchcancel', () => { start = null; }, {passive:true});
  doc.addEventListener('touchend', event => {
    const candidate = start; start = null;
    if (!candidate || event.touches.length || nestedModal()) return;
    const touch = [...event.changedTouches].find(t => t.identifier === candidate.id);
    if (!touch) return;
    const direction = edgeSwipe(candidate, touch);
    if (candidate.side === 'left' && direction === 'right' && !pane && !menu.open) open(available() ? 'problem' : 'site');
    else if (candidate.side === 'right' && direction === 'left') {
      if (pane || menu.open) close(); else if (available()) open('problem');
    }
  }, {passive:true});
  update();
  return update;
}
