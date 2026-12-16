import {uiIcon} from './ui-icons.js?v=1';
import {siteText, onSiteLanguage} from './site-i18n.js?v=165';
import {setupSiteMenu} from './site-menu.js?v=3';
import {setupMobileDrawers} from './site-mobile-drawers.js?v=1';

// Render the static shell once. Only replace the decorative SVG, so native
// links, keyboard focus, labels and listeners stay on their original nodes.
for (const slot of document.querySelectorAll('svg[data-ui-icon]')) {
  const icon = uiIcon(slot.dataset.uiIcon, Number(slot.getAttribute('width')));
  for (const cls of slot.classList) icon.classList.add(cls);
  if (slot.id) icon.id = slot.id;
  slot.replaceWith(icon);
}

const menu = document.getElementById('site-menu');
const rail = window.matchMedia('(min-width: 1200px)');
const updateMenu = setupSiteMenu(menu, {siteText, rail});
const updateDrawers = setupMobileDrawers({menu, detail: document.getElementById('detail'), siteText});
onSiteLanguage(() => { updateMenu?.(); updateDrawers?.(); });

