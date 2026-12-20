// Presentation metadata belongs to the HTML projection, never the saved grid.
export function prepareReadingTable(table) {
  const columns = Math.max(...[...table.rows].map(row =>
    [...row.cells].reduce((count, cell) => count + cell.colSpan, 0)), 1);
  table.style.setProperty('--reader-columns', columns);
  for (const cell of table.querySelectorAll('th[style],.grid-text-line > span[style]')) {
    if (cell.style.fontSize) cell.style.setProperty('--reader-font', cell.style.fontSize);
  }
}

export function readingTableWrap(table, className, lang = 'mn') {
  const wrap = document.createElement('div');
  wrap.className = className;
  wrap.append(table);
  const update = () => {
    const scrollable = wrap.clientWidth > 0 && wrap.scrollWidth > wrap.clientWidth + 1;
    wrap.toggleAttribute('data-table-scroll', scrollable);
    if (scrollable) {
      wrap.tabIndex = 0;
      wrap.setAttribute('role', 'region');
      wrap.setAttribute('aria-label', lang === 'en' ? 'Scrollable table' : 'Гүйлгэж харах хүснэгт');
    } else {
      wrap.removeAttribute('tabindex');
      wrap.removeAttribute('role');
      wrap.removeAttribute('aria-label');
    }
  };
  // Covers fonts/MathJax, sidebars and Studio splitters without changing geometry
  // in the document model. Unobserve discarded previews/readers on removal.
  if (typeof ResizeObserver === 'function') {
    const observer = new ResizeObserver(() => {
      if (!wrap.isConnected) { observer.disconnect(); return; }
      update();
    });
    observer.observe(wrap);
    observer.observe(table);
  }
  queueMicrotask(update);
  return wrap;
}
