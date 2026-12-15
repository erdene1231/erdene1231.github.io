export function setupSiteMenu(menu, {
  doc = document,
  rail,
  siteText = (mn) => mn,
} = {}) {
  const trigger = menu?.querySelector('summary');
  const nav = menu?.querySelector('nav');
  if (!trigger || !nav) return;

  let expanded=false, savedMobileOpen=menu.open;
  const docked=()=>rail?.matches===true;
  const updateLabel = () => {
    const label = !docked()?siteText('Сайтын цэс', 'Site menu'):
      expanded?siteText('Сайтын цэсийг хураах','Collapse site menu'):siteText('Сайтын цэсийг дэлгэх','Expand site menu');
    trigger.setAttribute('aria-label', label);
    trigger.title = label;
    if(docked())trigger.setAttribute('aria-expanded',String(expanded));
    else trigger.removeAttribute?.('aria-expanded');
  };
  const renderRail = () => {
    if(!rail)return;
    menu.toggleAttribute('data-compact',docked()&&!expanded);
    updateLabel();
  };
  if(rail){
    if(docked())menu.open=true;
    rail.addEventListener('change',()=>{
      if(docked()){savedMobileOpen=menu.open;menu.open=true;}
      else menu.open=savedMobileOpen;
      renderRail();
    });
    trigger.addEventListener('click',event=>{
      if(!docked())return;
      event.preventDefault();expanded=!expanded;renderRail();
    });
    renderRail();
  }
  const close = (restore = false) => {
    if (!menu.open || (docked()&&!expanded)) return;
    if (restore) trigger.focus({preventScroll: true});
    if(docked()){expanded=false;renderRail();}
    else menu.open = false;
  };

  menu.addEventListener('toggle', () => {
    if (!menu.open) return;
    const current = nav.querySelector('a[aria-current="page"]:not([hidden])');
    if (!current) return;
    // Scroll only the panel, not the page. Keep focus where the user opened it.
    const item = current.getBoundingClientRect();
    const panel = nav.getBoundingClientRect();
    if (item.top < panel.top) nav.scrollTop += item.top - panel.top;
    else if (item.bottom > panel.bottom) nav.scrollTop += item.bottom - panel.bottom;
  });
  doc.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.key !== 'Escape' || !menu.open || (docked()&&!expanded)) return;
    // Do not consume Escape from another widget or a modal elsewhere.
    if (!menu.contains(doc.activeElement)) return;
    event.preventDefault();
    close(true);
  });
  doc.addEventListener('click', event => {
    if (!menu.open || event.button !== 0) return;
    if (docked()) return; // A docked rail stays open while navigating or reading.
    if (!menu.contains(event.target)) {
      close(menu.contains(doc.activeElement));
      return;
    }
    const link = event.target.closest?.('a[href]');
    if (!link || !nav.contains(link) || link.hidden || event.altKey ||
        event.ctrlKey || event.metaKey || event.shiftKey) return;
    // Do not intercept navigation (including native modifier/right clicks).
    close(nav.contains(doc.activeElement));
  });
  updateLabel();
  return updateLabel;
}
