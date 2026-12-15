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

export function setupMobileDrawers({
  menu, detail, siteText, win = window, doc = document,
}) {
  const summary = menu?.querySelector('summary');
  const sidebar = detail?.querySelector('.problem-page-sidebar');
  const row = detail?.querySelector('.problem-page-title-row');
  const detailBody = detail?.querySelector('#problem-detail-body');
  if (!menu || !summary || !sidebar || !row || !detailBody) return;

  const mql = win.matchMedia('(max-width: 760px)');
  const html = doc.documentElement;
  const action = doc.createElement('button'), closeButton = doc.createElement('button');
  for (const button of [action, closeButton]) button.type = 'button';
  action.className = 'mobile-problem-drawer-toggle';
  action.dataset.siteNoTranslate = '';
  closeButton.className = 'mobile-problem-drawer-close';
  closeButton.dataset.siteNoTranslate = '';
  action.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M14 4v16m4-11h-1m1 3h-1m1 3h-1"/></svg>';
  closeButton.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg>';
  sidebar.id ||= 'mobile-problem-tools';
  action.setAttribute('aria-controls', sidebar.id);
  action.setAttribute('aria-expanded', 'false');
  action.hidden = detailBody.hidden;
  row.append(action);
  sidebar.prepend(closeButton);

  const backdrop = doc.createElement('div');
  backdrop.className = 'mobile-drawer-backdrop';
  backdrop.hidden = true;
  backdrop.setAttribute('aria-hidden', 'true');
  doc.body.append(backdrop);
  html.classList.add('has-mobile-drawers');

  let rightOpen = false;
  const rightAvailable = () => mql.matches && !detail.hidden && !detailBody.hidden;
  const modalOpen = () => !!doc.querySelector('dialog[open],[role="dialog"][aria-modal="true"]:not([hidden])');
  const sync = () => {
    const leftOpen = mql.matches && menu.open;
    backdrop.hidden = !leftOpen && !rightOpen;
    html.classList.toggle('mobile-left-drawer-open', leftOpen);
    html.classList.toggle('mobile-right-drawer-open', rightOpen);
    action.setAttribute('aria-expanded', String(rightOpen));
    action.hidden = detailBody.hidden;
  };
  const closeLeft = (restore = false) => {
    if (!menu.open) return;
    if (restore) summary.focus({preventScroll:true});
    menu.open = false;
    sync();
  };
  const closeRight = (restore = false) => {
    if (!rightOpen) return;
    // Mark closed before moving focus to guard against nested focusin events.
    rightOpen = false;
    if (restore) {
      if (rightAvailable()) action.focus({preventScroll:true});
      else if (mql.matches) summary.focus({preventScroll:true});
    }
    sync();
  };
  const openRight = () => {
    if (!rightAvailable() || modalOpen()) return;
    closeLeft();
    rightOpen = true;
    sync();
    closeButton.focus({preventScroll:true});
  };
  const openLeft = () => {
    closeRight();
    menu.open = true;
    sync();
    summary.focus({preventScroll:true});
  };
  const update = () => {
    const label = siteText('Бодлогын хэрэгслүүд', 'Problem tools');
    action.setAttribute('aria-label', label);
    action.title = label;
    sidebar.setAttribute('aria-label', label);
    const close = siteText('Бодлогын хэрэгслүүдийг хаах', 'Close problem tools');
    closeButton.setAttribute('aria-label', close);
    closeButton.title = close;
  };

  action.addEventListener('click', () => rightOpen ? closeRight(true) : openRight());
  closeButton.addEventListener('click', () => closeRight(true));
  menu.addEventListener('toggle', () => {
    if (mql.matches && menu.open) closeRight(sidebar.contains(doc.activeElement));
    sync();
  });
  backdrop.addEventListener('click', () => {
    if (rightOpen) closeRight(true);
    else closeLeft(true);
  });
  doc.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.key !== 'Escape' || !rightOpen || modalOpen()) return;
    event.preventDefault();
    closeRight(true);
  });
  doc.addEventListener('focusin', event => {
    if (rightOpen && !sidebar.contains(event.target) && event.target !== action) closeRight();
    if (mql.matches && menu.open && !menu.contains(event.target)) closeLeft();
  });
  const routeChange = () => {
    if (!rightAvailable()) closeRight(sidebar.contains(doc.activeElement));
    sync();
  };
  mql.addEventListener('change', routeChange);
  const observer = new win.MutationObserver(routeChange);
  for (const element of [detail, detailBody]) {
    observer.observe(element,{attributes:true,attributeFilter:['hidden']});
  }
  win.addEventListener('popstate', () => closeRight(sidebar.contains(doc.activeElement)));
  win.addEventListener('hashchange', () => closeRight(sidebar.contains(doc.activeElement)));

  let start = null;
  doc.addEventListener('touchstart', event => {
    if (!mql.matches || modalOpen() || event.touches.length !== 1 ||
        (win.visualViewport?.scale ?? 1) > 1.05 || !eligibleSwipeOrigin(event.target, win)) {
      start = null;
      return;
    }
    const touch = event.touches[0], x = touch.clientX, y = touch.clientY;
    const width = doc.documentElement.clientWidth;
    const side = x <= EDGE ? 'left' : x >= width - EDGE ? 'right' : null;
    if (!side || (side === 'right' && !rightAvailable() && !menu.open)) { start = null; return; }
    start = {x,y,id:touch.identifier,side};
  }, {passive:true});
  doc.addEventListener('touchmove', event => {
    if (!start) return;
    const touch = event.touches[0];
    if (event.touches.length !== 1 || touch.identifier !== start.id ||
        Math.abs(touch.clientY - start.y) > Math.max(18, Math.abs(touch.clientX - start.x))) {
      start = null;
    }
  }, {passive:true});
  doc.addEventListener('touchcancel', () => { start = null; }, {passive:true});
  doc.addEventListener('touchend', event => {
    const candidate = start;
    start = null;
    if (!candidate || event.touches.length || modalOpen()) return;
    const touch = Array.from(event.changedTouches).find(t => t.identifier === candidate.id);
    if (!touch) return;
    const direction = edgeSwipe(candidate,touch);
    if (candidate.side === 'left' && direction === 'right') {
      // The opposing edge dismisses the open drawer first instead of stacking.
      if (rightOpen) closeRight(true);
      else openLeft();
    } else if (candidate.side === 'right' && direction === 'left') {
      if (menu.open) closeLeft(true);
      else openRight();
    }
  }, {passive:true});

  update();
  sync();
  return update;
}

