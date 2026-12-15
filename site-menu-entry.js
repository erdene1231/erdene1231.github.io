import {siteText, onSiteLanguage} from './site-i18n.js?v=165';
import {setupSiteMenu} from './site-menu.js?v=1';
import {setupMobileDrawers} from './site-mobile-drawers.js?v=1';

const menu = document.getElementById('site-menu');
const updateMenu = setupSiteMenu(menu, {siteText});
const updateDrawers = setupMobileDrawers({menu, detail: document.getElementById('detail'), siteText});
onSiteLanguage(() => { updateMenu?.(); updateDrawers?.(); });

