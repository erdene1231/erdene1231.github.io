import {siteText, onSiteLanguage} from './site-i18n.js?v=165';
import {setupSiteMenu} from './site-menu.js?v=2';
import {setupMobileDrawers} from './site-mobile-drawers.js?v=1';

const menu = document.getElementById('site-menu');
const rail = window.matchMedia('(min-width: 1200px)');
const updateMenu = setupSiteMenu(menu, {siteText, docked: () => rail.matches});
const updateDrawers = setupMobileDrawers({menu, detail: document.getElementById('detail'), siteText});
onSiteLanguage(() => { updateMenu?.(); updateDrawers?.(); });

